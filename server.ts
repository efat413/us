import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import express, { type Request as ExpressRequest, type Response as ExpressResponse } from 'express';
import { createServer as createViteServer } from 'vite';
import {
  handleApiRequest,
  handleSeoRequest,
  type D1DatabaseLike,
  type D1PreparedStatement,
  type D1Result,
  type EnvBindings,
} from './shared/backend/d1Handler.ts';
import { injectSeoIntoTemplate, resolveSeoPage } from './shared/backend/seoRenderer.ts';

function isHtmlPageRoute(pathname: string): boolean {
  if (
    pathname === '/api' ||
    pathname.startsWith('/api/') ||
    pathname.startsWith('/@') ||
    pathname.startsWith('/src/') ||
    pathname.startsWith('/node_modules/') ||
    pathname.startsWith('/assets/') ||
    pathname.startsWith('/__vite')
  ) {
    return false;
  }
  if (/\.html$/i.test(pathname)) {
    return true;
  }
  const lastSegment = pathname.split('/').filter(Boolean).pop() || '';
  if (lastSegment.includes('.')) {
    return false;
  }
  return true;
}

function toSqlParams(values: unknown[]): SQLInputValue[] {
  return values.map((v) => {
    if (v === undefined || v === null) return null;
    if (typeof v === 'string' || typeof v === 'number' || typeof v === 'bigint') return v;
    if (v instanceof Uint8Array) return v;
    if (typeof v === 'boolean') return v ? 1 : 0;
    return String(v);
  });
}

function createLocalSqliteD1Adapter(): D1DatabaseLike {
  const dataDir = path.join(process.cwd(), '.data');
  fs.mkdirSync(dataDir, { recursive: true });
  const dbPath = path.join(dataDir, 'local-d1.sqlite');
  const sqlite = new DatabaseSync(dbPath);
  sqlite.exec('PRAGMA journal_mode = WAL;');

  const makeStatement = (query: string, boundValues: unknown[] = []): D1PreparedStatement => {
    return {
      bind(...values: unknown[]) {
        return makeStatement(query, values);
      },
      async first<T = Record<string, unknown>>(colName?: string): Promise<T | null> {
        const stmt = sqlite.prepare(query);
        const row = stmt.get(...toSqlParams(boundValues)) as Record<string, unknown> | undefined;
        if (!row) return null;
        if (colName) {
          return (row[colName] as T) ?? null;
        }
        return row as T;
      },
      async all<T = Record<string, unknown>>(): Promise<D1Result<T>> {
        const stmt = sqlite.prepare(query);
        const results = stmt.all(...toSqlParams(boundValues)) as T[];
        return { results, success: true, meta: { changes: 0 } };
      },
      async run(): Promise<D1Result> {
        const stmt = sqlite.prepare(query);
        const info = stmt.run(...toSqlParams(boundValues));
        return {
          results: [],
          success: true,
          meta: {
            changes: Number(info.changes ?? 0),
            last_row_id: Number(info.lastInsertRowid ?? 0),
          },
        };
      },
    };
  };

  return {
    prepare(query: string) {
      return makeStatement(query);
    },
    async batch<T = Record<string, unknown>>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
      sqlite.exec('BEGIN');
      try {
        const results: D1Result<T>[] = [];
        for (const stmt of statements) {
          const res = await stmt.all<T>().catch(async () => (await stmt.run()) as D1Result<T>);
          results.push(res);
        }
        sqlite.exec('COMMIT');
        return results;
      } catch (err) {
        sqlite.exec('ROLLBACK');
        throw err;
      }
    },
  };
}

function createRemoteCloudflareD1Adapter(
  accountId: string,
  apiToken: string,
  databaseId: string,
): D1DatabaseLike {
  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/d1/database/${encodeURIComponent(databaseId)}/query`;

  const executeSql = async <T = Record<string, unknown>>(
    sql: string,
    params: unknown[],
  ): Promise<D1Result<T>> => {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ sql, params }),
    });

    const payload = (await response.json()) as {
      success?: boolean;
      errors?: Array<{ message?: string }>;
      result?: Array<D1Result<T>>;
    };

    if (!response.ok || !payload.success || !payload.result?.[0]) {
      const msg = payload.errors?.[0]?.message || `Cloudflare D1 API error (${response.status})`;
      throw new Error(msg);
    }
    return payload.result[0];
  };

  interface RemoteStmt extends D1PreparedStatement {
    _sql: string;
    _params: unknown[];
  }

  const makeStatement = (sql: string, params: unknown[] = []): RemoteStmt => ({
    _sql: sql,
    _params: params,
    bind(...values: unknown[]) {
      return makeStatement(sql, values);
    },
    async first<T = Record<string, unknown>>(colName?: string): Promise<T | null> {
      const res = await executeSql<T>(sql, params);
      const row = res.results?.[0] as Record<string, unknown> | undefined;
      if (!row) return null;
      if (colName) return (row[colName] as T) ?? null;
      return row as T;
    },
    async all<T = Record<string, unknown>>(): Promise<D1Result<T>> {
      return executeSql<T>(sql, params);
    },
    async run(): Promise<D1Result> {
      return executeSql(sql, params);
    },
  });

  return {
    prepare(query: string) {
      return makeStatement(query);
    },
    async batch<T = Record<string, unknown>>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
      const results: D1Result<T>[] = [];
      for (const stmt of statements) {
        const remote = stmt as RemoteStmt;
        results.push(await executeSql<T>(remote._sql, remote._params));
      }
      return results;
    },
  };
}

function createD1Database(): { db: D1DatabaseLike; mode: 'cloudflare-d1' | 'local-sqlite' } {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
  const databaseId = process.env.CLOUDFLARE_D1_DATABASE_ID?.trim();

  if (accountId && apiToken && databaseId) {
    return {
      db: createRemoteCloudflareD1Adapter(accountId, apiToken, databaseId),
      mode: 'cloudflare-d1',
    };
  }
  console.info(
    '[D1] CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN, or CLOUDFLARE_D1_DATABASE_ID is not set. Using local SQLite fallback (.data/local-d1.sqlite).',
  );
  return {
    db: createLocalSqliteD1Adapter(),
    mode: 'local-sqlite',
  };
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT || 3000);
  const { db, mode: dbMode } = createD1Database();

  const extraGeminiEnv: Record<string, string | undefined> = {};
  for (const [envName, envValue] of Object.entries(process.env)) {
    if (/^GEMINI_API_KEY(?:_?\d+|S)?$/i.test(envName) && envValue) {
      extraGeminiEnv[envName] = envValue;
    }
  }

  const envBindings: EnvBindings = {
    ...extraGeminiEnv,
    DB: db,
    DB_MODE: dbMode,
    AUTH_SECRET: process.env.AUTH_SECRET,
    ADMIN_EMAIL: process.env.ADMIN_EMAIL,
    ADMIN_PASSCODE: process.env.ADMIN_PASSCODE,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    RESEND_FROM_EMAIL: process.env.RESEND_FROM_EMAIL,
    APP_URL: process.env.APP_URL,
    GOOGLE_SITE_VERIFICATION: process.env.GOOGLE_SITE_VERIFICATION,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    GEMINI_API_KEYS: process.env.GEMINI_API_KEYS,
    GROK_API_KEY: process.env.GROK_API_KEY,
    XAI_API_KEY: process.env.XAI_API_KEY,
    GROK_MODEL: process.env.GROK_MODEL,
    CLAUDE_API_KEY: process.env.CLAUDE_API_KEY,
    ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
    CLAUDE_MODEL: process.env.CLAUDE_MODEL,
    OPENAI_API_KEY: process.env.OPENAI_API_KEY,
    CHATGPT_API_KEY: process.env.CHATGPT_API_KEY,
    OPENAI_MODEL: process.env.OPENAI_MODEL,
  };

  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    const proto = req.headers['x-forwarded-proto'];
    if (proto === 'https' || req.secure) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  app.all('/api/*', express.raw({ type: '*/*', limit: '2mb' }), async (req: ExpressRequest, res: ExpressResponse) => {
    try {
      const host = req.headers.host || `localhost:${port}`;
      const protocol = req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
      const targetUrl = new URL(req.originalUrl, `${protocol}://${host}`);

      const headers = new Headers();
      for (const [key, value] of Object.entries(req.headers)) {
        if (typeof value === 'string') {
          headers.set(key, value);
        } else if (Array.isArray(value)) {
          for (const item of value) headers.append(key, item);
        }
      }

      const method = req.method.toUpperCase();
      const hasBody = method !== 'GET' && method !== 'HEAD';
      const bodyBytes = hasBody && Buffer.isBuffer(req.body) && req.body.length > 0
        ? new Uint8Array(req.body)
        : undefined;

      const webRequest = new Request(targetUrl.toString(), {
        method,
        headers,
        body: bodyBytes,
      });

      const apiResponse = await handleApiRequest(webRequest, envBindings);
      res.status(apiResponse.status);
      apiResponse.headers.forEach((value, key) => {
        res.setHeader(key, value);
      });
      const buf = Buffer.from(await apiResponse.arrayBuffer());
      res.send(buf);
    } catch (err) {
      console.error('API request error:', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  app.get(
    [
      '/robots.txt',
      '/sitemap.xml',
      '/site.webmanifest',
      '/favicon.ico',
      '/favicon.svg',
      '/favicon-48x48.png',
      '/favicon-192x192.png',
      '/favicon-512x512.png',
      '/apple-touch-icon.png',
    ],
    async (req: ExpressRequest, res: ExpressResponse, next) => {
    try {
      const host = req.headers.host || `localhost:${port}`;
      const protocol = req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
      const targetUrl = new URL(req.originalUrl, `${protocol}://${host}`);
      const webRequest = new Request(targetUrl.toString(), { method: req.method.toUpperCase() });
      const seoResponse = await handleSeoRequest(webRequest, envBindings);
      if (!seoResponse) {
        next();
        return;
      }
      res.status(seoResponse.status);
      seoResponse.headers.forEach((value, key) => {
        res.setHeader(key, value);
      });
      const buf = Buffer.from(await seoResponse.arrayBuffer());
      res.send(buf);
    } catch (err) {
      console.error('SEO route error:', err);
      next();
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });

    app.use(async (req: ExpressRequest, res: ExpressResponse, next) => {
      const method = req.method.toUpperCase();
      if (method !== 'GET' && method !== 'HEAD') {
        next();
        return;
      }
      const host = req.headers.host || `localhost:${port}`;
      const protocol = req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
      const targetUrl = new URL(req.originalUrl, `${protocol}://${host}`);
      if (!isHtmlPageRoute(targetUrl.pathname)) {
        next();
        return;
      }

      try {
        const seo = await resolveSeoPage(targetUrl, envBindings);
        if (seo.redirectLocation) {
          res.redirect(seo.status || 301, seo.redirectLocation);
          return;
        }
        const indexPath = path.join(process.cwd(), 'index.html');
        const rawTemplate = fs.readFileSync(indexPath, 'utf-8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawTemplate);
        const finalHtml = injectSeoIntoTemplate(transformed, seo);
        res.status(seo.status);
        res.removeHeader('ETag');
        res.removeHeader('Last-Modified');
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
        res.setHeader('CDN-Cache-Control', 'no-store');
        res.setHeader('Cloudflare-CDN-Cache-Control', 'no-store');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
        res.end(method === 'HEAD' ? undefined : finalHtml);
      } catch (err) {
        console.error('Dev SSR error:', err);
        next();
      }
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.join(process.cwd(), 'dist');
    const distIndexPath = path.join(distDir, 'index.html');
    app.use(
      express.static(distDir, {
        index: false,
        setHeaders(res, filePath) {
          if (filePath.endsWith('.html')) {
            res.removeHeader('ETag');
            res.removeHeader('Last-Modified');
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
            res.setHeader('CDN-Cache-Control', 'no-store');
            res.setHeader('Cloudflare-CDN-Cache-Control', 'no-store');
            res.setHeader('Pragma', 'no-cache');
            res.setHeader('Expires', '0');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else if (/\.(?:ico|png|svg|webmanifest)$/i.test(filePath)) {
            res.setHeader('Cache-Control', 'public, max-age=86400');
          }
        },
      }),
    );
    app.get('*', async (req: ExpressRequest, res: ExpressResponse) => {
      try {
        const host = req.headers.host || `localhost:${port}`;
        const protocol = req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
        const targetUrl = new URL(req.originalUrl, `${protocol}://${host}`);
        const seo = await resolveSeoPage(targetUrl, envBindings);
        if (seo.redirectLocation) {
          res.redirect(seo.status || 301, seo.redirectLocation);
          return;
        }
        const rawTemplate = fs.readFileSync(distIndexPath, 'utf-8');
        const finalHtml = injectSeoIntoTemplate(rawTemplate, seo);
        res.status(seo.status);
        res.removeHeader('ETag');
        res.removeHeader('Last-Modified');
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
        res.setHeader('CDN-Cache-Control', 'no-store');
        res.setHeader('Cloudflare-CDN-Cache-Control', 'no-store');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
        res.send(finalHtml);
      } catch (err) {
        console.error('Prod SSR error:', err);
        res.removeHeader('ETag');
        res.removeHeader('Last-Modified');
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
        res.setHeader('CDN-Cache-Control', 'no-store');
        res.setHeader('Cloudflare-CDN-Cache-Control', 'no-store');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
        res.sendFile(distIndexPath);
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

void startServer();
