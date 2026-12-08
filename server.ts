import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import express, { type Request as ExpressRequest, type Response as ExpressResponse } from 'express';
import { createServer as createViteServer } from 'vite';
import {
  NOINDEX_HEADER_VALUE,
  PreviewIsolationError,
  authenticatePreviewAdmin,
  handleApiRequest,
  handleSeoRequest,
  isPreviewAppEnv,
  isPreviewRoutePath,
  type D1DatabaseLike,
  type D1PreparedStatement,
  type D1Result,
  type EnvBindings,
  type R2BucketLike,
  type R2ObjectLike,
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

function toWebHeaders(expressHeaders: ExpressRequest['headers']): Headers {
  const headers = new Headers();
  for (const [key, value] of Object.entries(expressHeaders)) {
    if (typeof value === 'string') {
      headers.set(key, value);
    } else if (Array.isArray(value)) {
      for (const item of value) headers.append(key, item);
    }
  }
  return headers;
}

function createLocalSqliteD1Adapter(filename: string): D1DatabaseLike {
  const dataDir = path.join(process.cwd(), '.data');
  fs.mkdirSync(dataDir, { recursive: true });
  const dbPath = path.join(dataDir, filename);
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

function createLocalR2BucketAdapter(subdir: 'r2-prod' | 'r2-preview'): R2BucketLike {
  const baseDir = path.resolve(process.cwd(), '.data', subdir);
  fs.mkdirSync(baseDir, { recursive: true });

  const resolveSafePaths = (rawKey: string) => {
    const safeKey = rawKey.replace(/[^a-zA-Z0-9._/-]/g, '');
    if (!safeKey || safeKey.includes('..') || safeKey.startsWith('/')) {
      throw new Error('Invalid R2 object key');
    }
    const dataPath = path.resolve(baseDir, safeKey);
    const metaPath = path.resolve(baseDir, `${safeKey}.meta.json`);
    if (
      !dataPath.startsWith(baseDir + path.sep) ||
      !metaPath.startsWith(baseDir + path.sep)
    ) {
      throw new Error('Path traversal blocked');
    }
    return { dataPath, metaPath };
  };

  return {
    async get(key: string): Promise<R2ObjectLike | null> {
      const { dataPath, metaPath } = resolveSafePaths(key);
      if (!fs.existsSync(dataPath)) return null;
      const buf = fs.readFileSync(dataPath);
      let contentType = 'application/octet-stream';
      if (fs.existsSync(metaPath)) {
        try {
          const parsed = JSON.parse(fs.readFileSync(metaPath, 'utf-8')) as {
            contentType?: string;
          };
          if (parsed.contentType) contentType = parsed.contentType;
        } catch {
          // Ignore malformed metadata sidecar
        }
      }
      return {
        httpMetadata: { contentType },
        async arrayBuffer() {
          return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
        },
      };
    },
    async put(
      key: string,
      value: ArrayBuffer | Uint8Array | string,
      options?: { httpMetadata?: { contentType?: string } },
    ): Promise<void> {
      const { dataPath, metaPath } = resolveSafePaths(key);
      fs.mkdirSync(path.dirname(dataPath), { recursive: true });
      const bytes =
        typeof value === 'string'
          ? Buffer.from(value, 'utf-8')
          : value instanceof Uint8Array
            ? Buffer.from(value)
            : Buffer.from(new Uint8Array(value));
      fs.writeFileSync(dataPath, bytes);
      fs.writeFileSync(
        metaPath,
        JSON.stringify({ contentType: options?.httpMetadata?.contentType || 'application/octet-stream' }),
        'utf-8',
      );
    },
    async delete(key: string): Promise<void> {
      const { dataPath, metaPath } = resolveSafePaths(key);
      if (fs.existsSync(dataPath)) fs.unlinkSync(dataPath);
      if (fs.existsSync(metaPath)) fs.unlinkSync(metaPath);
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

function createD1Databases(): {
  db: D1DatabaseLike;
  previewDb?: D1DatabaseLike;
  mode: 'cloudflare-d1' | 'local-sqlite';
} {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
  const databaseId = process.env.CLOUDFLARE_D1_DATABASE_ID?.trim();
  const previewDatabaseId = process.env.CLOUDFLARE_PREVIEW_D1_DATABASE_ID?.trim();

  if (accountId && apiToken && databaseId) {
    const db = createRemoteCloudflareD1Adapter(accountId, apiToken, databaseId);
    // Fail-closed: only bind PREVIEW_DB when explicitly set and distinct from Prod DB ID
    const previewDb =
      previewDatabaseId && previewDatabaseId !== databaseId
        ? createRemoteCloudflareD1Adapter(accountId, apiToken, previewDatabaseId)
        : undefined;
    return {
      db,
      previewDb,
      mode: 'cloudflare-d1',
    };
  }
  console.info(
    '[D1] CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN, or CLOUDFLARE_D1_DATABASE_ID is not set. Using isolated local SQLite databases (.data/local-d1.sqlite & .data/local-preview-d1.sqlite).',
  );
  return {
    db: createLocalSqliteD1Adapter('local-d1.sqlite'),
    previewDb: createLocalSqliteD1Adapter('local-preview-d1.sqlite'),
    mode: 'local-sqlite',
  };
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT || 3000);
  const { db, previewDb, mode: dbMode } = createD1Databases();
  const prodMediaBucket = createLocalR2BucketAdapter('r2-prod');
  const previewMediaBucket = createLocalR2BucketAdapter('r2-preview');

  const envBindings: EnvBindings = {
    APP_ENV: process.env.APP_ENV,
    DB: db,
    PREVIEW_DB: previewDb,
    MEDIA_BUCKET: prodMediaBucket,
    PREVIEW_MEDIA_BUCKET: previewMediaBucket,
    DB_MODE: dbMode,
    CLOUDFLARE_D1_DATABASE_ID: process.env.CLOUDFLARE_D1_DATABASE_ID,
    CLOUDFLARE_PREVIEW_D1_DATABASE_ID: process.env.CLOUDFLARE_PREVIEW_D1_DATABASE_ID,
    AUTH_SECRET: process.env.AUTH_SECRET,
    ADMIN_EMAIL: process.env.ADMIN_EMAIL,
    ADMIN_PASSCODE: process.env.ADMIN_PASSCODE,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    RESEND_FROM_EMAIL: process.env.RESEND_FROM_EMAIL,
    APP_URL: process.env.APP_URL,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
  };

  app.all('/api/*', express.raw({ type: '*/*', limit: '2mb' }), async (req: ExpressRequest, res: ExpressResponse) => {
    try {
      const host = req.headers.host || `localhost:${port}`;
      const protocol = req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
      const targetUrl = new URL(req.originalUrl, `${protocol}://${host}`);
      const headers = toWebHeaders(req.headers);

      const method = req.method.toUpperCase();
      const hasBody = method !== 'GET' && method !== 'HEAD';
      const bodyBytes =
        hasBody && Buffer.isBuffer(req.body) && req.body.length > 0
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
    ['/robots.txt', '/sitemap.xml', '/preview/robots.txt', '/preview/sitemap.xml'],
    async (req: ExpressRequest, res: ExpressResponse, next) => {
      try {
        const host = req.headers.host || `localhost:${port}`;
        const protocol = req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
        const targetUrl = new URL(req.originalUrl, `${protocol}://${host}`);
        const webRequest = new Request(targetUrl.toString(), {
          method: req.method.toUpperCase(),
          headers: toWebHeaders(req.headers),
        });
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
    },
  );

  const handleHtmlSsr = async (
    req: ExpressRequest,
    res: ExpressResponse,
    targetUrl: URL,
    renderTemplate: (template: string) => Promise<string>,
  ) => {
    const method = req.method.toUpperCase();
    const isPreview = isPreviewAppEnv(envBindings) || isPreviewRoutePath(targetUrl.pathname);

    if (isPreview) {
      const webRequest = new Request(targetUrl.toString(), {
        method,
        headers: toWebHeaders(req.headers),
      });
      const admin = await authenticatePreviewAdmin(webRequest, envBindings);
      if (!admin) {
        res.status(401);
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        res.setHeader('X-Robots-Tag', NOINDEX_HEADER_VALUE);
        res.end(
          method === 'HEAD'
            ? undefined
            : '<!DOCTYPE html><html><head><meta name="robots" content="noindex, nofollow" /></head><body><h1>401 Unauthorized</h1><p>Admin authentication is required to access Preview URLs.</p></body></html>',
        );
        return;
      }
    }

    const seo = await resolveSeoPage(targetUrl, envBindings, { previewMode: isPreview });
    if (seo.redirectLocation) {
      if (isPreview) {
        res.setHeader('X-Robots-Tag', NOINDEX_HEADER_VALUE);
      }
      res.redirect(seo.status || 301, seo.redirectLocation);
      return;
    }

    const rawTemplate = fs.readFileSync(
      path.join(process.cwd(), process.env.NODE_ENV === 'production' ? 'dist/index.html' : 'index.html'),
      'utf-8',
    );
    const transformed = await renderTemplate(rawTemplate);
    const finalHtml = injectSeoIntoTemplate(transformed, seo);
    res.status(seo.status);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    if (isPreview || seo.robots.toLowerCase().includes('noindex')) {
      res.setHeader('X-Robots-Tag', isPreview ? NOINDEX_HEADER_VALUE : seo.robots);
    }
    res.end(method === 'HEAD' ? undefined : finalHtml);
  };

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
        await handleHtmlSsr(req, res, targetUrl, (rawTemplate) =>
          vite.transformIndexHtml(req.originalUrl, rawTemplate),
        );
      } catch (err) {
        if (err instanceof PreviewIsolationError) {
          res.status(503);
          res.setHeader('Content-Type', 'text/plain; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          res.setHeader('X-Robots-Tag', NOINDEX_HEADER_VALUE);
          res.end(method === 'HEAD' ? undefined : err.message);
          return;
        }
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
          if (isPreviewAppEnv(envBindings)) {
            res.setHeader('X-Robots-Tag', NOINDEX_HEADER_VALUE);
          }
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
            res.setHeader('Pragma', 'no-cache');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else if (/\.(?:ico|png|svg|webmanifest)$/i.test(filePath)) {
            res.setHeader('Cache-Control', 'public, max-age=86400');
          }
        },
      }),
    );
    app.get('*', async (req: ExpressRequest, res: ExpressResponse) => {
      const method = req.method.toUpperCase();
      try {
        const host = req.headers.host || `localhost:${port}`;
        const protocol = req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
        const targetUrl = new URL(req.originalUrl, `${protocol}://${host}`);
        await handleHtmlSsr(req, res, targetUrl, async (rawTemplate) => rawTemplate);
      } catch (err) {
        if (err instanceof PreviewIsolationError) {
          res.status(503);
          res.setHeader('Content-Type', 'text/plain; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          res.setHeader('X-Robots-Tag', NOINDEX_HEADER_VALUE);
          res.end(method === 'HEAD' ? undefined : err.message);
          return;
        }
        console.error('Prod SSR error:', err);
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.sendFile(distIndexPath);
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

void startServer();
