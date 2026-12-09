import { handleApiRequest, type D1DatabaseLike } from '../../shared/backend/d1Handler.ts';

interface PagesEnv {
  DB?: D1DatabaseLike;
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

interface PagesFunctionContext {
  request: Request;
  env: PagesEnv;
}

export async function onRequest(context: PagesFunctionContext): Promise<Response> {
  return handleApiRequest(context.request, context.env);
}
