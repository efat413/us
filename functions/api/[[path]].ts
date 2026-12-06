import { handleApiRequest, type D1DatabaseLike } from '../../shared/backend/d1Handler.ts';

interface PagesEnv {
  DB?: D1DatabaseLike;
  AUTH_SECRET?: string;
  ADMIN_EMAIL?: string;
  ADMIN_PASSCODE?: string;
  RESEND_API_KEY?: string;
  RESEND_FROM_EMAIL?: string;
  APP_URL?: string;
}

interface PagesFunctionContext {
  request: Request;
  env: PagesEnv;
}

export async function onRequest(context: PagesFunctionContext): Promise<Response> {
  return handleApiRequest(context.request, context.env);
}
