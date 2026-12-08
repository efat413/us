import {
  NOINDEX_HEADER_VALUE,
  PreviewIsolationError,
  authenticatePreviewAdmin,
  handleApiRequest,
  handleSeoRequest,
  isPreviewAppEnv,
  isPreviewRoutePath,
  type D1DatabaseLike,
  type R2BucketLike,
} from '../shared/backend/d1Handler.ts';
import { injectSeoIntoTemplate, resolveSeoPage } from '../shared/backend/seoRenderer.ts';

interface AssetsBinding {
  fetch(request: Request | string): Promise<Response>;
}

interface WorkerEnv {
  APP_ENV?: string;
  DB?: D1DatabaseLike;
  PREVIEW_DB?: D1DatabaseLike;
  MEDIA_BUCKET?: R2BucketLike;
  PREVIEW_MEDIA_BUCKET?: R2BucketLike;
  CLOUDFLARE_PREVIEW_D1_DATABASE_ID?: string;
  ASSETS: AssetsBinding;
  CLOUDFLARE_ACCOUNT_ID?: string;
  CLOUDFLARE_API_TOKEN?: string;
  CLOUDFLARE_D1_DATABASE_ID?: string;
  AUTH_SECRET?: string;
  ADMIN_EMAIL?: string;
  ADMIN_PASSCODE?: string;
  RESEND_API_KEY?: string;
  RESEND_FROM_EMAIL?: string;
  APP_URL?: string;
  GEMINI_API_KEY?: string;
}

function isHtmlPageRoute(pathname: string): boolean {
  if (
    pathname === '/api' ||
    pathname.startsWith('/api/') ||
    pathname.startsWith('/assets/')
  ) {
    return false;
  }
  const lastSegment = pathname.split('/').filter(Boolean).pop() || '';
  if (lastSegment.includes('.')) {
    return /\.html$/i.test(lastSegment);
  }
  return true;
}

const HEADER_NAME_REGEX = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

function sanitizeHeaderValue(value: unknown): string {
  return String(value ?? '')
    .replace(/[\r\n\0\x01-\x08\x0b\x0c\x0e-\x1f\x7f]/g, '')
    .replace(/[^\x00-\xff]/g, '')
    .trim();
}

function cloneSafeHeaders(source?: Headers | null): Headers {
  const next = new Headers();
  if (!source) return next;
  source.forEach((value, key) => {
    const cleanKey = key.trim();
    const cleanVal = sanitizeHeaderValue(value);
    if (!HEADER_NAME_REGEX.test(cleanKey) || !cleanVal) return;
    try {
      next.append(cleanKey, cleanVal);
    } catch {
      // Ignore malformed upstream header entries
    }
  });
  return next;
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    const method = request.method.toUpperCase();
    const isPreview = isPreviewAppEnv(env) || isPreviewRoutePath(url.pathname);

    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      return handleApiRequest(request, env);
    }

    const seoResponse = await handleSeoRequest(request, env);
    if (seoResponse) {
      return seoResponse;
    }

    if ((method === 'GET' || method === 'HEAD') && isHtmlPageRoute(url.pathname)) {
      if (isPreview) {
        try {
          const admin = await authenticatePreviewAdmin(request, env);
          if (!admin) {
            return new Response(
              method === 'HEAD'
                ? null
                : '<!DOCTYPE html><html><head><meta name="robots" content="noindex, nofollow" /></head><body><h1>401 Unauthorized</h1><p>Admin authentication is required to access Preview URLs.</p></body></html>',
              {
                status: 401,
                headers: {
                  'Content-Type': 'text/html; charset=utf-8',
                  'Cache-Control': 'no-store, no-cache, must-revalidate',
                  'X-Robots-Tag': NOINDEX_HEADER_VALUE,
                },
              },
            );
          }
        } catch (err) {
          if (err instanceof PreviewIsolationError) {
            return new Response(method === 'HEAD' ? null : err.message, {
              status: 503,
              headers: {
                'Content-Type': 'text/plain; charset=utf-8',
                'Cache-Control': 'no-store, no-cache, must-revalidate',
                'X-Robots-Tag': NOINDEX_HEADER_VALUE,
              },
            });
          }
          throw err;
        }
      }

      try {
        const seo = await resolveSeoPage(url, env, { previewMode: isPreview });
        if (seo.redirectLocation) {
          const safeLocation = sanitizeHeaderValue(
            new URL(seo.redirectLocation, url.origin).toString(),
          );
          const redirectHeaders = new Headers({ Location: safeLocation });
          if (isPreview) {
            redirectHeaders.set('X-Robots-Tag', NOINDEX_HEADER_VALUE);
          }
          return new Response(null, {
            status: seo.status || 301,
            headers: redirectHeaders,
          });
        }
        const indexRequest = new Request(new URL('/index.html', url.origin).toString(), {
          method: 'GET',
          headers: { Accept: 'text/html' },
        });
        const templateRes = await env.ASSETS.fetch(indexRequest);
        if (templateRes.ok) {
          const templateHtml = await templateRes.text();
          const finalHtml = injectSeoIntoTemplate(templateHtml, seo);
          const headers = cloneSafeHeaders(templateRes.headers);
          headers.set('Content-Type', 'text/html; charset=utf-8');
          headers.set('Cache-Control', 'no-store, no-cache, must-revalidate');
          headers.set('Pragma', 'no-cache');
          if (isPreview || seo.robots.toLowerCase().includes('noindex')) {
            headers.set(
              'X-Robots-Tag',
              sanitizeHeaderValue(isPreview ? NOINDEX_HEADER_VALUE : seo.robots) ||
                NOINDEX_HEADER_VALUE,
            );
          }
          return new Response(method === 'HEAD' ? null : finalHtml, {
            status: seo.status,
            headers,
          });
        }
      } catch (err) {
        if (err instanceof PreviewIsolationError) {
          return new Response(method === 'HEAD' ? null : err.message, {
            status: 503,
            headers: {
              'Content-Type': 'text/plain; charset=utf-8',
              'Cache-Control': 'no-store, no-cache, must-revalidate',
              'X-Robots-Tag': NOINDEX_HEADER_VALUE,
            },
          });
        }
        console.error('Worker SSR error:', err);
      }
    }

    const assetRes = await env.ASSETS.fetch(request);
    const contentType = assetRes.headers.get('Content-Type') || '';
    const attachNoIndex = (headers: Headers) => {
      if (isPreview) {
        headers.set('X-Robots-Tag', NOINDEX_HEADER_VALUE);
      }
      return headers;
    };

    if (contentType.includes('text/html')) {
      const headers = attachNoIndex(cloneSafeHeaders(assetRes.headers));
      headers.set('Cache-Control', 'no-store, no-cache, must-revalidate');
      headers.set('Pragma', 'no-cache');
      return new Response(assetRes.body, {
        status: assetRes.status,
        statusText: assetRes.statusText,
        headers,
      });
    }
    if (url.pathname.startsWith('/assets/')) {
      const headers = attachNoIndex(cloneSafeHeaders(assetRes.headers));
      headers.set('Cache-Control', 'public, max-age=31536000, immutable');
      return new Response(assetRes.body, {
        status: assetRes.status,
        statusText: assetRes.statusText,
        headers,
      });
    }
    if (/\.(?:ico|png|svg|webmanifest)$/i.test(url.pathname)) {
      const headers = attachNoIndex(cloneSafeHeaders(assetRes.headers));
      headers.set('Cache-Control', 'public, max-age=86400');
      return new Response(assetRes.body, {
        status: assetRes.status,
        statusText: assetRes.statusText,
        headers,
      });
    }
    if (isPreview) {
      const headers = attachNoIndex(cloneSafeHeaders(assetRes.headers));
      return new Response(assetRes.body, {
        status: assetRes.status,
        statusText: assetRes.statusText,
        headers,
      });
    }
    return assetRes;
  },
};
