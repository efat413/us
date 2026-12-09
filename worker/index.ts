import { handleApiRequest, handleSeoRequest, type D1DatabaseLike } from '../shared/backend/d1Handler.ts';
import { injectSeoIntoTemplate, resolveSeoPage } from '../shared/backend/seoRenderer.ts';

interface AssetsBinding {
  fetch(request: Request | string): Promise<Response>;
}

interface WorkerEnv {
  DB?: D1DatabaseLike;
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
  GOOGLE_SITE_VERIFICATION?: string;
  GEMINI_API_KEY?: string;
  GEMINI_API_KEYS?: string;
  GROK_API_KEY?: string;
  XAI_API_KEY?: string;
  GROK_MODEL?: string;
  CLAUDE_API_KEY?: string;
  ANTHROPIC_API_KEY?: string;
  CLAUDE_MODEL?: string;
  OPENAI_API_KEY?: string;
  CHATGPT_API_KEY?: string;
  OPENAI_MODEL?: string;
  [key: string]: unknown;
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

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    const method = request.method.toUpperCase();

    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      return handleApiRequest(request, env);
    }

    const seoResponse = await handleSeoRequest(request, env);
    if (seoResponse) {
      return seoResponse;
    }

    const applyNoStoreHtmlHeaders = (headers: Headers) => {
      headers.delete('ETag');
      headers.delete('Last-Modified');
      headers.set('Content-Type', 'text/html; charset=utf-8');
      headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
      headers.set('CDN-Cache-Control', 'no-store');
      headers.set('Cloudflare-CDN-Cache-Control', 'no-store');
      headers.set('Pragma', 'no-cache');
      headers.set('Expires', '0');
      headers.set('X-Content-Type-Options', 'nosniff');
      headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
      if (url.protocol === 'https:') {
        headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
      }
    };

    if ((method === 'GET' || method === 'HEAD') && isHtmlPageRoute(url.pathname)) {
      try {
        const seo = await resolveSeoPage(url, env);
        if (seo.redirectLocation) {
          return Response.redirect(seo.redirectLocation, seo.status || 301);
        }
        // Fetch index.html without client conditional headers (If-None-Match / If-Modified-Since)
        // so ASSETS never returns 304 and skips live D1 SSR injection on browser refresh.
        const indexRequest = new Request(new URL('/index.html', url.origin).toString(), {
          method: 'GET',
        });
        const templateRes = await env.ASSETS.fetch(indexRequest);
        if (templateRes.ok) {
          const templateHtml = await templateRes.text();
          const finalHtml = injectSeoIntoTemplate(templateHtml, seo);
          const headers = new Headers(templateRes.headers);
          applyNoStoreHtmlHeaders(headers);
          return new Response(method === 'HEAD' ? null : finalHtml, {
            status: seo.status,
            headers,
          });
        }
      } catch (err) {
        console.error('Worker SSR error:', err);
      }
    }

    const assetRequest =
      (method === 'GET' || method === 'HEAD') && isHtmlPageRoute(url.pathname)
        ? new Request(url.toString(), { method: 'GET' })
        : request;
    const assetRes = await env.ASSETS.fetch(assetRequest);
    const contentType = assetRes.headers.get('Content-Type') || '';
    if (contentType.includes('text/html')) {
      const headers = new Headers(assetRes.headers);
      applyNoStoreHtmlHeaders(headers);
      return new Response(method === 'HEAD' ? null : assetRes.body, {
        status: assetRes.status,
        statusText: assetRes.statusText,
        headers,
      });
    }
    if (url.pathname.startsWith('/assets/')) {
      const headers = new Headers(assetRes.headers);
      headers.set('Cache-Control', 'public, max-age=31536000, immutable');
      return new Response(assetRes.body, {
        status: assetRes.status,
        statusText: assetRes.statusText,
        headers,
      });
    }
    if (/\.(?:ico|png|svg|webmanifest)$/i.test(url.pathname)) {
      const headers = new Headers(assetRes.headers);
      headers.set('Cache-Control', 'public, max-age=86400');
      return new Response(assetRes.body, {
        status: assetRes.status,
        statusText: assetRes.statusText,
        headers,
      });
    }
    return assetRes;
  },
};
