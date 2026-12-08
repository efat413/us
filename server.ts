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

const HOP_BY_HOP_HEADERS = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
]);

const HEADER_NAME_REGEX = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

function sanitizeHeaderValue(value: unknown): string {
  return String(value ?? '')
    .replace(/[\r\n\0\x01-\x08\x0b\x0c\x0e-\x1f\x7f]/g, '')
    .replace(/[^\x00-\xff]/g, '')
    .trim();
}

function sanitizeSecretToken(raw: unknown): string {
  return sanitizeHeaderValue(raw)
    .replace(/^bearer\s+/i, '')
    .replace(/\s+/g, '');
}

function toWebHeaders(expressHeaders: ExpressRequest['headers']): Headers {
  const headers = new Headers();
  for (const [key, value] of Object.entries(expressHeaders)) {
    const cleanKey = key.trim();
    if (!cleanKey || cleanKey.startsWith(':') || !HEADER_NAME_REGEX.test(cleanKey)) continue;
    if (HOP_BY_HOP_HEADERS.has(cleanKey.toLowerCase())) continue;
    try {
      if (typeof value === 'string') {
        const cleanVal = sanitizeHeaderValue(value);
        if (cleanVal) headers.set(cleanKey, cleanVal);
      } else if (Array.isArray(value)) {
        for (const item of value) {
          const cleanVal = sanitizeHeaderValue(item);
          if (cleanVal) headers.append(cleanKey, cleanVal);
        }
      }
    } catch {
      // Ignore malformed proxy headers
    }
  }
  return headers;
}

async function sendWebResponse(
  webResponse: Response,
  res: ExpressResponse,
  method = 'GET',
): Promise<void> {
  res.status(webResponse.status);
  const setCookies =
    typeof (webResponse.headers as { getSetCookie?: () => string[] }).getSetCookie === 'function'
      ? (webResponse.headers as { getSetCookie: () => string[] }).getSetCookie()
      : [];

  webResponse.headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (lower === 'set-cookie' || lower === 'content-length' || HOP_BY_HOP_HEADERS.has(lower)) {
      return;
    }
    const cleanVal = sanitizeHeaderValue(value);
    if (!cleanVal) return;
    try {
      res.setHeader(key, cleanVal);
    } catch {
      // Ignore invalid header values
    }
  });

  if (setCookies.length > 0) {
    const cleanCookies = setCookies.map((c) => sanitizeHeaderValue(c)).filter(Boolean);
    if (cleanCookies.length > 0) {
      try {
        res.setHeader('Set-Cookie', cleanCookies);
      } catch {
        // Ignore invalid cookie header
      }
    }
  } else {
    const rawCookie = webResponse.headers.get('set-cookie');
    const cleanCookie = rawCookie ? sanitizeHeaderValue(rawCookie) : '';
    if (cleanCookie) {
      try {
        res.setHeader('Set-Cookie', cleanCookie);
      } catch {
        // Ignore invalid cookie header
      }
    }
  }

  if (method === 'HEAD') {
    res.end();
    return;
  }
  const buf = Buffer.from(await webResponse.arrayBuffer());
  res.send(buf);
}

function resolveRequestProtocol(req: ExpressRequest): 'http' | 'https' {
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  if (forwardedProto === 'https') return 'https';
  return req.secure ? 'https' : 'http';
}

function createLocalSqliteD1Adapter(filename: string): D1DatabaseLike {
  const dataDir = path.join(process.cwd(), '.data');
  fs.mkdirSync(dataDir, { recursive: true });
  const dbPath = path.join(dataDir, filename);
  const sqlite = new DatabaseSync(dbPath);
  sqlite.exec('PRAGMA journal_mode = WAL;');
  sqlite.exec('PRAGMA busy_timeout = 5000;');

  let batchQueue: Promise<void> = Promise.resolve();

  interface LocalStmt extends D1PreparedStatement {
    _query: string;
    _boundValues: unknown[];
  }

  const runStatementSync = <T = Record<string, unknown>>(
    query: string,
    boundValues: unknown[],
  ): D1Result<T> => {
    const stmt = sqlite.prepare(query);
    const params = toSqlParams(boundValues);
    const trimmed = query.trimStart().toUpperCase();
    const isRead =
      trimmed.startsWith('SELECT') ||
      trimmed.startsWith('PRAGMA') ||
      trimmed.startsWith('WITH') ||
      trimmed.includes('RETURNING');
    if (isRead) {
      const results = stmt.all(...params) as T[];
      return { results, success: true, meta: { changes: 0 } };
    }
    const info = stmt.run(...params);
    return {
      results: [],
      success: true,
      meta: {
        changes: Number(info.changes ?? 0),
        last_row_id: Number(info.lastInsertRowid ?? 0),
      },
    };
  };

  const makeStatement = (query: string, boundValues: unknown[] = []): LocalStmt => {
    return {
      _query: query,
      _boundValues: boundValues,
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
      const runBatch = async (): Promise<D1Result<T>[]> => {
        sqlite.exec('BEGIN');
        try {
          const results: D1Result<T>[] = [];
          for (const stmt of statements) {
            const local = stmt as LocalStmt;
            results.push(runStatementSync<T>(local._query, local._boundValues));
          }
          sqlite.exec('COMMIT');
          return results;
        } catch (err) {
          try {
            sqlite.exec('ROLLBACK');
          } catch {
            // Ignore rollback error if transaction was not active
          }
          throw err;
        }
      };

      const queued = batchQueue.then(runBatch, runBatch);
      batchQueue = queued.then(
        () => undefined,
        () => undefined,
      );
      return queued;
    },
  };
}

function createRemoteCloudflareD1Adapter(
  accountId: string,
  apiToken: string,
  databaseId: string,
): D1DatabaseLike {
  const cleanAccountId = sanitizeHeaderValue(accountId).replace(/\s+/g, '');
  const cleanDatabaseId = sanitizeHeaderValue(databaseId).replace(/\s+/g, '');
  const cleanApiToken = sanitizeSecretToken(apiToken);
  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(cleanAccountId)}/d1/database/${encodeURIComponent(cleanDatabaseId)}/query`;

  const executeSql = async <T = Record<string, unknown>>(
    sql: string,
    params: unknown[],
  ): Promise<D1Result<T>> => {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cleanApiToken}`,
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
  const accountId = sanitizeHeaderValue(process.env.CLOUDFLARE_ACCOUNT_ID).replace(/\s+/g, '');
  const apiToken = sanitizeSecretToken(process.env.CLOUDFLARE_API_TOKEN);
  const databaseId = sanitizeHeaderValue(process.env.CLOUDFLARE_D1_DATABASE_ID).replace(/\s+/g, '');
  const previewDatabaseId = sanitizeHeaderValue(process.env.CLOUDFLARE_PREVIEW_D1_DATABASE_ID).replace(/\s+/g, '');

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

  const envBindings: EnvBindings = {
    APP_ENV: process.env.APP_ENV,
    DB: db,
    PREVIEW_DB: previewDb,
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

  app.all('/api/*', express.raw({ type: '*/*', limit: '10mb' }), async (req: ExpressRequest, res: ExpressResponse) => {
    try {
      const host = req.headers.host || `localhost:${port}`;
      const protocol = resolveRequestProtocol(req);
      const targetUrl = new URL(req.originalUrl, `${protocol}://${host}`);
      const headers = toWebHeaders(req.headers);

      const method = req.method.toUpperCase();
      const hasBody = method !== 'GET' && method !== 'HEAD';
      const bodyBytes =
        hasBody && Buffer.isBuffer(req.body) && req.body.length > 0
          ? new Uint8Array(req.body)
          : undefined;

      if (hasBody) {
        headers.delete('content-length');
        headers.delete('content-encoding');
      }

      const webRequest = new Request(targetUrl.toString(), {
        method,
        headers,
        body: bodyBytes,
      });

      const apiResponse = await handleApiRequest(webRequest, envBindings);
      await sendWebResponse(apiResponse, res, method);
    } catch (err) {
      console.error('API request error:', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Internal server error',
      });
    }
  });

  app.use('/api', (err: unknown, _req: ExpressRequest, res: ExpressResponse, _next: express.NextFunction) => {
    console.error('API middleware error:', err);
    const status =
      typeof (err as { status?: number })?.status === 'number'
        ? (err as { status: number }).status
        : typeof (err as { statusCode?: number })?.statusCode === 'number'
          ? (err as { statusCode: number }).statusCode
          : 500;
    const message =
      status === 413
        ? 'Request payload is too large. Please upload a smaller image.'
        : err instanceof Error
          ? err.message
          : 'Internal server error';
    res.status(status).json({ error: message });
  });

  app.get(
    ['/robots.txt', '/sitemap.xml', '/preview/robots.txt', '/preview/sitemap.xml'],
    async (req: ExpressRequest, res: ExpressResponse, next) => {
      try {
        const host = req.headers.host || `localhost:${port}`;
        const protocol = resolveRequestProtocol(req);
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
        await sendWebResponse(seoResponse, res, req.method.toUpperCase());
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
      const safeRedirect = sanitizeHeaderValue(
        new URL(seo.redirectLocation, targetUrl.origin).toString(),
      );
      res.redirect(seo.status || 301, safeRedirect);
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
      const cleanRobots = sanitizeHeaderValue(seo.robots) || NOINDEX_HEADER_VALUE;
      res.setHeader('X-Robots-Tag', isPreview ? NOINDEX_HEADER_VALUE : cleanRobots);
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
      const protocol = resolveRequestProtocol(req);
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
        const protocol = resolveRequestProtocol(req);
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
