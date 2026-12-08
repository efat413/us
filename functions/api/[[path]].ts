import {
  handleApiRequest,
  type D1DatabaseLike,
  type R2BucketLike,
} from '../../shared/backend/d1Handler.ts';

interface PagesEnv {
  APP_ENV?: string;
  DB?: D1DatabaseLike;
  PREVIEW_DB?: D1DatabaseLike;
  MEDIA_BUCKET?: R2BucketLike;
  PREVIEW_MEDIA_BUCKET?: R2BucketLike;
  CLOUDFLARE_ACCOUNT_ID?: string;
  CLOUDFLARE_API_TOKEN?: string;
  CLOUDFLARE_D1_DATABASE_ID?: string;
  CLOUDFLARE_PREVIEW_D1_DATABASE_ID?: string;
  AUTH_SECRET?: string;
  ADMIN_EMAIL?: string;
  ADMIN_PASSCODE?: string;
  RESEND_API_KEY?: string;
  RESEND_FROM_EMAIL?: string;
  APP_URL?: string;
  GEMINI_API_KEY?: string;
}

interface PagesFunctionContext {
  request: Request;
  env: PagesEnv;
}

export async function onRequest(context: PagesFunctionContext): Promise<Response> {
  return handleApiRequest(context.request, context.env);
}
