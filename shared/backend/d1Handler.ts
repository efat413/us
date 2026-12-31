import { GoogleGenAI, Type } from '@google/genai';
import {
  BLUEPRINT_LIMITS,
  DEFAULT_OFFER_CATEGORY,
  OFFER_CATEGORIES,
  buildOfferSlugMaps,
  getActiveCategories,
  sanitizeFaq,
  sanitizeOffer,
  sanitizeReview,
  sanitizeSiteConfig,
  sanitizeWinner,
  type FaqItem,
  type OfferItem,
  type ReviewItem,
  type SiteConfig,
  type WinnerItem,
  type WinnerStatus,
} from '../../src/types/cms.ts';
import {
  DEFAULT_SEED_FAQS,
  DEFAULT_SEED_OFFERS,
  DEFAULT_SEED_REVIEWS,
  DEFAULT_SEED_SITE_CONFIG,
  DEFAULT_SEED_WINNERS,
} from './defaultSeed.ts';
import {
  RESERVED_ROOT_SEGMENTS,
  sanitizeGoogleVerificationCode,
} from '../../src/types/cms.ts';
import {
  DEFAULT_SEO_SETTINGS,
  SEO_STATIC_PAGES,
  buildDefaultRobotsTxt,
  detectWholeSiteRobotsBlock,
  isValidGaMeasurementId,
  normalizeRedirectPath,
  sanitizeGaMeasurementId,
  sanitizeRedirectDestination,
  sanitizeSeoImageUrl,
  sanitizeSeoPageOverride,
  sanitizeSeoPageSlug,
  validateRedirectNoLoop,
  validateSeoSchema,
  type SeoPageOverride,
  type SeoRedirect,
  type SeoSchemaConfig,
  type SeoSettings,
} from '../../src/types/seo.ts';
import {
  buildAllSeoPages,
  buildDynamicSitemapXml,
  buildSeededSeoSettings,
  findActiveRedirectForPath,
  loadSeoRedirectsFromDb,
  loadSeoSettingsFromDb,
  renderEffectiveRobotsTxt,
  runSeoHealthAudit,
  saveSeoSettingsToDb,
} from './seoManager.ts';

export interface D1Meta {
  changes?: number;
  last_row_id?: number;
}

export interface D1Result<T = Record<string, unknown>> {
  results: T[];
  success: boolean;
  meta?: D1Meta;
}

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  run(): Promise<D1Result>;
}

export interface D1DatabaseLike {
  prepare(query: string): D1PreparedStatement;
  batch<T = Record<string, unknown>>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]>;
}

export interface EnvBindings {
  DB?: D1DatabaseLike;
  DB_MODE?: 'cloudflare-d1' | 'local-sqlite';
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

type KeyCooldownReason = 'rate_limit' | 'invalid' | 'transient';

interface KeyCooldownEntry {
  reason: KeyCooldownReason;
  until: number;
}

const GEMINI_RATE_LIMIT_COOLDOWN_MS = 60_000;
const GEMINI_INVALID_KEY_COOLDOWN_MS = 10 * 60_000;
const GEMINI_TRANSIENT_COOLDOWN_MS = 20_000;
const geminiKeyCooldowns = new Map<string, KeyCooldownEntry>();

function parseApiKeyList(raw: unknown): string[] {
  if (typeof raw !== 'string') return [];
  return raw
    .split(/[,;\r\n]+/)
    .map((part) => part.trim().replace(/^['"]+|['"]+$/g, '').trim())
    .filter(Boolean);
}

export interface ResolvedApiKeyEntry {
  key: string;
  envName: string;
  slot: number;
}

export function resolveGeminiApiKeyEntries(env: EnvBindings): ResolvedApiKeyEntry[] {
  const ordered: ResolvedApiKeyEntry[] = [];
  const seen = new Set<string>();

  const pushUnique = (raw: unknown, envName: string) => {
    const parsed = parseApiKeyList(raw);
    parsed.forEach((key, idx) => {
      if (!seen.has(key)) {
        seen.add(key);
        ordered.push({
          key,
          envName: parsed.length > 1 ? `${envName} #${idx + 1}` : envName,
          slot: ordered.length + 1,
        });
      }
    });
  };

  pushUnique(env.GEMINI_API_KEY, 'GEMINI_API_KEY');

  const numberedEntries: Array<{ envName: string; index: number; value: unknown }> = [];
  for (const [envName, envValue] of Object.entries(env as Record<string, unknown>)) {
    const match = envName.match(/^GEMINI_API_KEY_?(\d+)$/i);
    if (match) {
      numberedEntries.push({ envName, index: Number.parseInt(match[1], 10), value: envValue });
    }
  }
  numberedEntries.sort((a, b) => a.index - b.index);
  for (const entry of numberedEntries) {
    pushUnique(entry.value, entry.envName);
  }

  pushUnique(env.GEMINI_API_KEYS, 'GEMINI_API_KEYS');
  return ordered;
}

export function resolveGeminiApiKeys(env: EnvBindings): string[] {
  return resolveGeminiApiKeyEntries(env).map((entry) => entry.key);
}

function maskApiKey(key: string): string {
  const trimmed = key.trim();
  if (trimmed.length <= 10) return '••••';
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}

function fingerprintApiKey(key: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 5381;
  for (let i = 0; i < key.length; i++) {
    const c = key.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 = Math.imul(h2, 33) ^ c;
  }
  return `${(h1 >>> 0).toString(16)}:${(h2 >>> 0).toString(16)}:${key.length}`;
}

function orderGeminiKeysForAttempt(keys: string[]): Array<{ key: string; slot: number; fp: string }> {
  const now = Date.now();
  const healthy: Array<{ key: string; slot: number; fp: string }> = [];
  const rateLimited: Array<{ key: string; slot: number; fp: string }> = [];
  const invalid: Array<{ key: string; slot: number; fp: string }> = [];

  for (const [fp, entry] of geminiKeyCooldowns.entries()) {
    if (entry.until <= now) {
      geminiKeyCooldowns.delete(fp);
    }
  }

  keys.forEach((key, idx) => {
    const fp = fingerprintApiKey(key);
    const candidate = { key, slot: idx + 1, fp };
    const cooldown = geminiKeyCooldowns.get(fp);
    if (!cooldown || cooldown.until <= now) {
      healthy.push(candidate);
    } else if (cooldown.reason === 'invalid') {
      invalid.push(candidate);
    } else {
      rateLimited.push(candidate);
    }
  });

  if (healthy.length > 0 || rateLimited.length > 0) {
    return [...healthy, ...rateLimited];
  }
  return invalid;
}

function classifyGeminiFailure(err: unknown): {
  reason: KeyCooldownReason | 'fatal';
  status: number;
  message: string;
} {
  const errObj = err as { status?: unknown; code?: unknown; message?: unknown } | null;
  const rawMessage =
    err instanceof Error
      ? err.message
      : typeof errObj?.message === 'string'
        ? errObj.message
        : String(err ?? 'Unknown Gemini error');
  const numericStatus =
    typeof errObj?.status === 'number'
      ? errObj.status
      : typeof errObj?.code === 'number'
        ? errObj.code
        : 0;

  if (
    numericStatus === 429 ||
    /RESOURCE_EXHAUSTED|quota|rate.?limit|too many requests|\b429\b/i.test(rawMessage)
  ) {
    return { reason: 'rate_limit', status: 429, message: rawMessage };
  }

  if (
    numericStatus === 401 ||
    numericStatus === 403 ||
    /API_KEY_INVALID|API key not valid|PERMISSION_DENIED|UNAUTHENTICATED|API_KEY_HTTP_REFERRER_BLOCKED|\b401\b|\b403\b/i.test(
      rawMessage,
    )
  ) {
    return { reason: 'invalid', status: 403, message: rawMessage };
  }

  if (
    (numericStatus >= 500 && numericStatus < 600) ||
    /UNAVAILABLE|DEADLINE_EXCEEDED|INTERNAL|overloaded|fetch failed|network|timeout|ECONNRESET|\b500\b|\b502\b|\b503\b|\b504\b/i.test(
      rawMessage,
    )
  ) {
    return { reason: 'transient', status: 503, message: rawMessage };
  }

  return { reason: 'fatal', status: 502, message: rawMessage };
}

function isD1DatabaseLike(candidate: unknown): candidate is D1DatabaseLike {
  if (!candidate || typeof candidate !== 'object') return false;
  const obj = candidate as Partial<D1DatabaseLike>;
  return typeof obj.prepare === 'function' && typeof obj.batch === 'function';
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

const remoteD1AdapterCache = new Map<string, D1DatabaseLike>();

function withResolvedDatabase(rawEnv?: EnvBindings): EnvBindings {
  const env = rawEnv || {};
  if (isD1DatabaseLike(env.DB)) {
    return env;
  }

  for (const value of Object.values(env as Record<string, unknown>)) {
    if (isD1DatabaseLike(value)) {
      return {
        ...env,
        DB: value,
        DB_MODE: env.DB_MODE || 'cloudflare-d1',
      };
    }
  }

  const accountId = env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const apiToken = env.CLOUDFLARE_API_TOKEN?.trim();
  const databaseId = env.CLOUDFLARE_D1_DATABASE_ID?.trim();
  if (accountId && apiToken && databaseId) {
    const cacheKey = `${accountId}:${databaseId}:${apiToken}`;
    let adapter = remoteD1AdapterCache.get(cacheKey);
    if (!adapter) {
      adapter = createRemoteCloudflareD1Adapter(accountId, apiToken, databaseId);
      remoteD1AdapterCache.set(cacheKey, adapter);
    }
    return {
      ...env,
      DB: adapter,
      DB_MODE: 'cloudflare-d1',
    };
  }

  return env;
}

export type UserRole = 'user' | 'admin';

export interface AuthUserPayload {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
}

interface TokenClaims {
  sub: string;
  email: string;
  displayName: string;
  role: UserRole;
  iat: number;
  exp: number;
}

interface UserRow {
  id: string;
  email: string;
  display_name: string;
  password_hash: string;
  role: string;
}

interface OfferRow {
  id: string;
  name: string;
  brand: string;
  url: string;
  amount: string;
  color: string;
  image: string;
  desc: string;
  claimed: string;
  badge_text: string;
  button_text?: string;
  slug?: string;
  category?: string;
  meta_description?: string;
  details?: string;
  eligibility?: string;
  how_it_works?: string;
  terms?: string;
  verified_source?: string;
  last_verified_at?: string;
  active: number;
  sort_order: number;
}

interface WinnerRow {
  id: string;
  name: string;
  location: string;
  item: string;
  status: string;
  avatar_url: string;
  sort_order: number;
}

interface ReviewRow {
  id: string;
  name: string;
  city: string;
  comment: string;
  rating: number;
  approved: number;
  author_id: string;
}

interface FaqRow {
  id: string;
  question: string;
  answer: string;
  active: number;
  sort_order: number;
}

const DEFAULT_ADMIN_EMAIL = 'adnan76541ashik@gmail.com';
const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const PBKDF2_ITERATIONS = 100000;

let fallbackSecretHex: string | null = null;
const persistedSecretByDb = new WeakMap<object, string>();
const initializedDbs = new WeakSet<object>();
const initializingDbs = new WeakMap<object, Promise<void>>();

async function getAuthSecret(env: EnvBindings): Promise<string> {
  const configured = env.AUTH_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }

  if (env.DB) {
    const cached = persistedSecretByDb.get(env.DB);
    if (cached) {
      return cached;
    }

    try {
      const existing = await env.DB
        .prepare('SELECT value FROM app_secrets WHERE key = ? LIMIT 1')
        .bind('auth_secret')
        .first<{ value: string }>();

      if (existing?.value && existing.value.length >= 32) {
        persistedSecretByDb.set(env.DB, existing.value);
        return existing.value;
      }

      const bytes = new Uint8Array(32);
      crypto.getRandomValues(bytes);
      const generated = bytesToHex(bytes);
      const now = new Date().toISOString();

      await env.DB
        .prepare('INSERT OR IGNORE INTO app_secrets (key, value, updated_at) VALUES (?, ?, ?)')
        .bind('auth_secret', generated, now)
        .run();

      const stored = await env.DB
        .prepare('SELECT value FROM app_secrets WHERE key = ? LIMIT 1')
        .bind('auth_secret')
        .first<{ value: string }>();

      const finalSecret = stored?.value && stored.value.length >= 32 ? stored.value : generated;
      persistedSecretByDb.set(env.DB, finalSecret);
      return finalSecret;
    } catch {
      // Fall through to in-memory secret if app_secrets is unavailable
    }
  }

  if (!fallbackSecretHex) {
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    fallbackSecretHex = bytesToHex(bytes);
  }
  return fallbackSecretHex;
}

function getConfiguredAdminEmail(env: EnvBindings): string {
  return (env.ADMIN_EMAIL?.trim() || DEFAULT_ADMIN_EMAIL).toLowerCase();
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
      'CDN-Cache-Control': 'no-store',
      'Cloudflare-CDN-Cache-Control': 'no-store',
      Pragma: 'no-cache',
      Expires: '0',
    },
  });
}

function errorResponse(message: string, status = 400): Response {
  return jsonResponse({ error: message }, status);
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  if (hex.length % 2 !== 0) return new Uint8Array(0);
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (input.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function decodeStandardBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function constantTimeStringEqual(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(a)),
    crypto.subtle.digest('SHA-256', enc.encode(b)),
  ]);
  return timingSafeEqualBytes(new Uint8Array(hashA), new Uint8Array(hashB));
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return bytesToHex(new Uint8Array(digest));
}

function generateSixDigitCode(): string {
  const arr = new Uint32Array(1);
  // Rejection sampling to avoid modulo bias (4294000000 is divisible by 1000000)
  let val = 0xffffffff;
  while (val >= 4294000000) {
    crypto.getRandomValues(arr);
    val = arr[0];
  }
  return String(val % 1000000).padStart(6, '0');
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function resolvePublicAppOrigin(request: Request, env: EnvBindings): string {
  const configured = env.APP_URL?.trim();
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.origin;
      }
    } catch {
      // Fall back to request origin
    }
  }
  return new URL(request.url).origin;
}

async function sendResetEmailViaResend(params: {
  apiKey: string;
  fromEmail: string;
  toEmail: string;
  displayName: string;
  code: string;
  resetUrl: string;
}): Promise<{ ok: boolean; status: number; detail?: string }> {
  const safeName = escapeHtml(params.displayName || 'there');
  const safeCode = escapeHtml(params.code);
  const safeUrl = escapeHtml(params.resetUrl);

  const html = `
    <div style="font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #0f172a; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px;">
      <h2 style="margin: 0 0 12px; color: #002868; font-size: 20px;">Password Reset Request</h2>
      <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.6; color: #334155;">
        Hi ${safeName}, use the verification code below or click the button to reset your Reward Radar US password. This request expires in 15 minutes.
      </p>
      <div style="margin: 20px 0; padding: 16px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 10px; text-align: center;">
        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.1em; color: #64748b; margin-bottom: 6px;">Verification Code</div>
        <div style="font-size: 28px; font-weight: 800; letter-spacing: 0.25em; color: #002868; font-family: monospace;">${safeCode}</div>
      </div>
      <div style="text-align: center; margin: 20px 0;">
        <a href="${safeUrl}" style="display: inline-block; padding: 12px 24px; background: #002868; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 14px; border-radius: 8px;">Reset Password</a>
      </div>
      <p style="margin: 16px 0 0; font-size: 12px; color: #64748b; line-height: 1.5;">
        If you did not request a password reset, you can safely ignore this email.
      </p>
    </div>
  `;

  const text = `Hi ${params.displayName || 'there'},\n\nYour Reward Radar US password reset code is: ${params.code}\n\nOr open this link to reset your password (valid for 15 minutes):\n${params.resetUrl}\n\nIf you did not request this, you can safely ignore this email.`;

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: params.fromEmail,
      to: [params.toEmail],
      subject: 'Your Reward Radar US password reset code',
      html,
      text,
    }),
  });

  if (!res.ok) {
    const bodyText = await res.text().catch(() => '');
    return { ok: false, status: res.status, detail: bodyText.slice(0, 300) };
  }
  return { ok: true, status: res.status };
}

async function hashPassword(password: string): Promise<string> {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const derived = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256,
  );
  return `pbkdf2_sha256$${PBKDF2_ITERATIONS}$${bytesToHex(salt)}$${bytesToHex(new Uint8Array(derived))}`;
}

async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2_sha256') {
    return false;
  }
  const iterations = Number.parseInt(parts[1], 10);
  if (!Number.isFinite(iterations) || iterations < 10000 || iterations > 500000) {
    return false;
  }
  const salt = hexToBytes(parts[2]);
  const expected = hexToBytes(parts[3]);
  if (salt.length < 8 || expected.length !== 32) {
    return false;
  }
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const derived = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    256,
  );
  return timingSafeEqualBytes(new Uint8Array(derived), expected);
}

async function importHmacKey(secret: string, usages: ('sign' | 'verify')[]): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    usages,
  );
}

async function signAuthToken(user: AuthUserPayload, env: EnvBindings): Promise<string> {
  const now = Date.now();
  const claims: TokenClaims = {
    sub: user.id,
    email: user.email,
    displayName: user.displayName,
    role: user.role,
    iat: now,
    exp: now + TOKEN_TTL_MS,
  };
  const payloadBytes = new TextEncoder().encode(JSON.stringify(claims));
  const payloadPart = toBase64Url(payloadBytes);
  const secret = await getAuthSecret(env);
  const key = await importHmacKey(secret, ['sign']);
  const sigBuf = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payloadPart));
  const sigPart = toBase64Url(new Uint8Array(sigBuf));
  return `${payloadPart}.${sigPart}`;
}

async function verifyAuthToken(token: string, env: EnvBindings): Promise<AuthUserPayload | null> {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadPart, sigPart] = parts;
  if (!payloadPart || !sigPart) return null;

  try {
    const sigBytes = fromBase64Url(sigPart);
    const secret = await getAuthSecret(env);
    const key = await importHmacKey(secret, ['verify']);
    const ok = await crypto.subtle.verify('HMAC', key, sigBytes, new TextEncoder().encode(payloadPart));
    if (!ok) return null;

    const claims = JSON.parse(new TextDecoder().decode(fromBase64Url(payloadPart))) as Partial<TokenClaims>;
    if (
      !claims.sub ||
      !claims.email ||
      typeof claims.exp !== 'number' ||
      claims.exp <= Date.now()
    ) {
      return null;
    }

    const role: UserRole = claims.role === 'admin' ? 'admin' : 'user';
    return {
      id: String(claims.sub),
      email: String(claims.email),
      displayName: String(claims.displayName || claims.email),
      role,
    };
  } catch {
    return null;
  }
}

export function sanitizeSafeMediaUrl(raw: unknown, maxLen = BLUEPRINT_LIMITS.imageUrlMax): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, maxLen);
  if (!trimmed) return '';
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  if (/^data:image\/(png|jpe?g|webp|avif|gif|x-icon|vnd\.microsoft\.icon);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  return '';
}

function sanitizeSiteConfigServer(input: unknown, preserveEmptyMedia = false): SiteConfig {
  const raw = (typeof input === 'object' && input !== null ? input : {}) as Partial<SiteConfig>;
  const base = preserveEmptyMedia
    ? { ...DEFAULT_SEED_SITE_CONFIG, logoUrl: '', faviconUrl: '', footerIconUrl: '', heroImageUrl: '' }
    : DEFAULT_SEED_SITE_CONFIG;
  const merged = sanitizeSiteConfig({ ...base, ...raw });
  return {
    ...merged,
    logoUrl: sanitizeSafeMediaUrl(merged.logoUrl, BLUEPRINT_LIMITS.imageUrlMax),
    faviconUrl: sanitizeSafeMediaUrl(merged.faviconUrl, BLUEPRINT_LIMITS.imageUrlMax),
    footerIconUrl: sanitizeSafeMediaUrl(merged.footerIconUrl, BLUEPRINT_LIMITS.imageUrlMax),
    heroImageUrl: sanitizeSafeMediaUrl(merged.heroImageUrl, BLUEPRINT_LIMITS.imageUrlMax),
  };
}

function sanitizeOfferServer(input: unknown): Omit<OfferItem, 'id'> {
  const raw = (typeof input === 'object' && input !== null ? input : {}) as Partial<OfferItem>;
  const clean = sanitizeOffer({
    name: String(raw.name ?? ''),
    brand: String(raw.brand ?? ''),
    url: String(raw.url ?? 'https://example.com'),
    amount: String(raw.amount ?? '$100'),
    color: String(raw.color ?? '#002868'),
    image: sanitizeSafeMediaUrl(raw.image, BLUEPRINT_LIMITS.imageUrlMax),
    desc: String(raw.desc ?? ''),
    claimed: String(raw.claimed ?? ''),
    badgeText: String(raw.badgeText ?? ''),
    buttonText: String(raw.buttonText ?? ''),
    slug: String(raw.slug ?? ''),
    category: String(raw.category ?? DEFAULT_OFFER_CATEGORY),
    metaDescription: String(raw.metaDescription ?? ''),
    details: String(raw.details ?? ''),
    eligibility: String(raw.eligibility ?? ''),
    howItWorks: String(raw.howItWorks ?? ''),
    terms: String(raw.terms ?? ''),
    verifiedSource: String(raw.verifiedSource ?? ''),
    lastVerifiedAt: String(raw.lastVerifiedAt ?? ''),
    active: raw.active !== undefined ? Boolean(raw.active) : true,
    sortOrder: Number(raw.sortOrder ?? 100),
  });
  return {
    ...clean,
    image: sanitizeSafeMediaUrl(clean.image, BLUEPRINT_LIMITS.imageUrlMax),
  };
}

function sanitizeWinnerServer(input: unknown): Omit<WinnerItem, 'id'> {
  const raw = (typeof input === 'object' && input !== null ? input : {}) as Partial<WinnerItem>;
  const clean = sanitizeWinner({
    name: String(raw.name ?? ''),
    location: String(raw.location ?? ''),
    item: String(raw.item ?? ''),
    status: (raw.status as WinnerStatus) ?? 'Verified',
    avatarUrl: sanitizeSafeMediaUrl(raw.avatarUrl, BLUEPRINT_LIMITS.imageUrlMax),
    sortOrder: Number(raw.sortOrder ?? 100),
  });
  return {
    ...clean,
    avatarUrl: sanitizeSafeMediaUrl(clean.avatarUrl, BLUEPRINT_LIMITS.imageUrlMax),
  };
}

function sanitizeReviewServer(input: unknown, authorId: string, forceApproved?: boolean): Omit<ReviewItem, 'id'> {
  const raw = (typeof input === 'object' && input !== null ? input : {}) as Partial<ReviewItem>;
  return sanitizeReview({
    name: String(raw.name ?? ''),
    city: String(raw.city ?? ''),
    comment: String(raw.comment ?? ''),
    rating: Number(raw.rating ?? 5),
    approved: forceApproved !== undefined ? forceApproved : Boolean(raw.approved),
    authorId,
  });
}

function sanitizeFaqServer(input: unknown): Omit<FaqItem, 'id'> {
  const raw = (typeof input === 'object' && input !== null ? input : {}) as Partial<FaqItem>;
  return sanitizeFaq({
    question: String(raw.question ?? ''),
    answer: String(raw.answer ?? ''),
    active: raw.active !== undefined ? Boolean(raw.active) : true,
    sortOrder: Number(raw.sortOrder ?? 100),
  });
}

function makeId(prefix: string): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return `${prefix}-${Date.now().toString(36)}-${bytesToHex(bytes)}`;
}

function normalizeId(rawId: unknown, prefix: string): string {
  if (typeof rawId === 'string') {
    const trimmed = rawId.trim().slice(0, 128);
    if (trimmed && BLUEPRINT_LIMITS.idRegex.test(trimmed)) {
      return trimmed;
    }
  }
  return makeId(prefix);
}

async function seedDefaultRowsIfEmpty(db: D1DatabaseLike): Promise<void> {
  const existingConfig = await db
    .prepare('SELECT id FROM site_config WHERE id = ?')
    .bind('main')
    .first<{ id: string }>();
  const offerCount = await db
    .prepare('SELECT COUNT(*) AS cnt FROM offers')
    .first<{ cnt: number }>();

  if (existingConfig || Number(offerCount?.cnt ?? 0) > 0) {
    return;
  }

  const now = new Date().toISOString();
  const statements: D1PreparedStatement[] = [
    db
      .prepare('INSERT OR IGNORE INTO site_config (id, config_json, updated_at, updated_by) VALUES (?, ?, ?, ?)')
      .bind('main', JSON.stringify(DEFAULT_SEED_SITE_CONFIG), now, 'seed'),
  ];

  for (const offer of DEFAULT_SEED_OFFERS) {
    statements.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO offers (
             id, name, brand, url, amount, color, image, desc, claimed, badge_text, button_text, slug,
             category, meta_description, details, eligibility, how_it_works, terms, verified_source, last_verified_at,
             active, sort_order, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          offer.id,
          offer.name,
          offer.brand,
          offer.url,
          offer.amount,
          offer.color,
          offer.image,
          offer.desc,
          offer.claimed,
          offer.badgeText,
          offer.buttonText,
          offer.slug,
          offer.category,
          offer.metaDescription,
          offer.details,
          offer.eligibility,
          offer.howItWorks,
          offer.terms,
          offer.verifiedSource,
          offer.lastVerifiedAt,
          offer.active ? 1 : 0,
          offer.sortOrder,
          now,
          now,
        ),
    );
  }

  for (const winner of DEFAULT_SEED_WINNERS) {
    statements.push(
      db
        .prepare(
          'INSERT OR IGNORE INTO winners (id, name, location, item, status, avatar_url, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        )
        .bind(
          winner.id,
          winner.name,
          winner.location,
          winner.item,
          winner.status,
          winner.avatarUrl,
          winner.sortOrder,
          now,
          now,
        ),
    );
  }

  for (const rev of DEFAULT_SEED_REVIEWS) {
    statements.push(
      db
        .prepare(
          'INSERT OR IGNORE INTO reviews (id, name, city, comment, rating, approved, author_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        )
        .bind(
          rev.id,
          rev.name,
          rev.city,
          rev.comment,
          rev.rating,
          rev.approved ? 1 : 0,
          rev.authorId,
          now,
          now,
        ),
    );
  }

  for (const faq of DEFAULT_SEED_FAQS) {
    statements.push(
      db
        .prepare(
          'INSERT OR IGNORE INTO faqs (id, question, answer, active, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        )
        .bind(
          faq.id,
          faq.question,
          faq.answer,
          faq.active ? 1 : 0,
          faq.sortOrder,
          now,
          now,
        ),
    );
  }

  await db.batch(statements);
}

async function ensureInitialized(db: D1DatabaseLike): Promise<void> {
  if (initializedDbs.has(db)) {
    return;
  }
  const inFlight = initializingDbs.get(db);
  if (inFlight) {
    return inFlight;
  }

  const runInit = runEnsureInitialized(db).finally(() => {
    initializingDbs.delete(db);
  });
  initializingDbs.set(db, runInit);
  return runInit;
}

async function runEnsureInitialized(db: D1DatabaseLike): Promise<void> {
  if (initializedDbs.has(db)) {
    return;
  }

  const ddlStatements = [
    `CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS site_config (
      id TEXT PRIMARY KEY,
      config_json TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      updated_by TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS offers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      brand TEXT NOT NULL,
      url TEXT NOT NULL,
      amount TEXT NOT NULL,
      color TEXT NOT NULL,
      image TEXT NOT NULL,
      desc TEXT NOT NULL,
      claimed TEXT NOT NULL,
      badge_text TEXT NOT NULL,
      button_text TEXT NOT NULL DEFAULT '',
      slug TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'Gift Cards',
      meta_description TEXT NOT NULL DEFAULT '',
      details TEXT NOT NULL DEFAULT '',
      eligibility TEXT NOT NULL DEFAULT '',
      how_it_works TEXT NOT NULL DEFAULT '',
      terms TEXT NOT NULL DEFAULT '',
      verified_source TEXT NOT NULL DEFAULT '',
      last_verified_at TEXT NOT NULL DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 100,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS winners (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      location TEXT NOT NULL,
      item TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Verified',
      avatar_url TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 100,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS reviews (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      city TEXT NOT NULL,
      comment TEXT NOT NULL,
      rating INTEGER NOT NULL DEFAULT 5,
      approved INTEGER NOT NULL DEFAULT 0,
      author_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS faqs (
      id TEXT PRIMARY KEY,
      question TEXT NOT NULL,
      answer TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 100,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS password_resets (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      email TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      token_hash TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS media_assets (
      id TEXT PRIMARY KEY,
      mime_type TEXT NOT NULL,
      data_base64 TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS app_secrets (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS seo_settings (
      id TEXT PRIMARY KEY,
      settings_json TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      updated_by TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS seo_redirects (
      id TEXT PRIMARY KEY,
      source_path TEXT UNIQUE NOT NULL,
      destination_url TEXT NOT NULL,
      status_code INTEGER NOT NULL DEFAULT 301,
      active INTEGER NOT NULL DEFAULT 1,
      hit_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS idx_offers_active_sort ON offers (active, sort_order)`,
    `CREATE INDEX IF NOT EXISTS idx_winners_status_sort ON winners (status, sort_order)`,
    `CREATE INDEX IF NOT EXISTS idx_reviews_approved ON reviews (approved, created_at)`,
    `CREATE INDEX IF NOT EXISTS idx_faqs_active_sort ON faqs (active, sort_order)`,
    `CREATE INDEX IF NOT EXISTS idx_password_resets_email_created ON password_resets (email, created_at)`,
    `CREATE INDEX IF NOT EXISTS idx_password_resets_token_hash ON password_resets (token_hash)`,
    `CREATE INDEX IF NOT EXISTS idx_seo_redirects_active_source ON seo_redirects (active, source_path)`,
  ];

  await db.batch(ddlStatements.map((sql) => db.prepare(sql)));
  const offerColumns = await db.prepare('PRAGMA table_info(offers)').all<{ name: string }>();
  const offerColumnNames = new Set((offerColumns.results ?? []).map((col) => col.name));
  const isSeoUpgrade = !offerColumnNames.has('details');

  const missingOfferColumns: Array<[string, string]> = [
    ['button_text', "TEXT NOT NULL DEFAULT ''"],
    ['slug', "TEXT NOT NULL DEFAULT ''"],
    ['category', "TEXT NOT NULL DEFAULT 'Gift Cards'"],
    ['meta_description', "TEXT NOT NULL DEFAULT ''"],
    ['details', "TEXT NOT NULL DEFAULT ''"],
    ['eligibility', "TEXT NOT NULL DEFAULT ''"],
    ['how_it_works', "TEXT NOT NULL DEFAULT ''"],
    ['terms', "TEXT NOT NULL DEFAULT ''"],
    ['verified_source', "TEXT NOT NULL DEFAULT ''"],
    ['last_verified_at', "TEXT NOT NULL DEFAULT ''"],
  ];

  for (const [colName, colDef] of missingOfferColumns) {
    if (!offerColumnNames.has(colName)) {
      await db.prepare(`ALTER TABLE offers ADD COLUMN ${colName} ${colDef}`).run();
    }
  }

  await seedDefaultRowsIfEmpty(db);

  if (isSeoUpgrade) {
    const existingConfigRow = await db
      .prepare('SELECT config_json FROM site_config WHERE id = ?')
      .bind('main')
      .first<{ config_json: string }>();
    if (existingConfigRow?.config_json) {
      try {
        const parsed = JSON.parse(existingConfigRow.config_json) as Partial<SiteConfig>;
        const upgraded = sanitizeSiteConfigServer(
          {
            ...parsed,
            bannerAnnouncements: [],
            ratingScore: '',
            totalReviewsText: '',
            privacyPolicyUrl: parsed.privacyPolicyUrl || '/privacy-policy',
            termsOfServiceUrl: parsed.termsOfServiceUrl || '/terms',
            editorialName: parsed.editorialName || DEFAULT_SEED_SITE_CONFIG.editorialName,
            editorialRole: parsed.editorialRole || DEFAULT_SEED_SITE_CONFIG.editorialRole,
            editorialNote: parsed.editorialNote || DEFAULT_SEED_SITE_CONFIG.editorialNote,
            contactEmail: parsed.contactEmail || DEFAULT_SEED_SITE_CONFIG.contactEmail,
            contactLocation: parsed.contactLocation || DEFAULT_SEED_SITE_CONFIG.contactLocation,
            aboutFullContent: parsed.aboutFullContent || DEFAULT_SEED_SITE_CONFIG.aboutFullContent,
          },
          true,
        );
        await db
          .prepare('UPDATE site_config SET config_json = ?, updated_at = ? WHERE id = ?')
          .bind(JSON.stringify(upgraded), new Date().toISOString(), 'main')
          .run();
      } catch {
        // Ignore malformed legacy config during upgrade
      }
    }
  }

  await db
    .prepare(
      `UPDATE offers
       SET verified_source = ?
       WHERE verified_source IN (?, ?)`,
    )
    .bind(
      'External Partner Portal',
      'Partner Promotional Portal',
      'Partner Promotional Portal (Manual URL & Terms Check)',
    )
    .run();

  const currentConfigRow = await db
    .prepare('SELECT config_json FROM site_config WHERE id = ?')
    .bind('main')
    .first<{ config_json: string }>();
  if (currentConfigRow?.config_json) {
    try {
      const parsedConfig = JSON.parse(currentConfigRow.config_json) as Partial<SiteConfig>;
      const lc = parsedConfig.landingCopy;
      if (lc && typeof lc === 'object') {
        let changed = false;
        const nextLc = { ...lc };
        if (nextLc.metricCostLabel === 'Cost to start') {
          nextLc.metricCostLabel = 'Entry Fee';
          changed = true;
        }
        if (nextLc.metricCostValue === '$0 Free') {
          nextLc.metricCostValue = 'No Fee to Access the Offer';
          changed = true;
        }
        if (nextLc.factStatusActive === 'Active & Verified') {
          nextLc.factStatusActive = 'Partner Link Reviewed';
          changed = true;
        }
        if (nextLc.tableSourceLabel === 'Verified Source') {
          nextLc.tableSourceLabel = 'Offer Destination';
          changed = true;
        }
        if (nextLc.tableSourceFallback === 'Partner Promotional Portal') {
          nextLc.tableSourceFallback = 'External Partner Portal';
          changed = true;
        }
        if (changed) {
          const updatedConfig = sanitizeSiteConfigServer(
            { ...parsedConfig, landingCopy: nextLc },
            true,
          );
          await db
            .prepare('UPDATE site_config SET config_json = ?, updated_at = ? WHERE id = ?')
            .bind(JSON.stringify(updatedConfig), new Date().toISOString(), 'main')
            .run();
        }
      }
    } catch {
      // Ignore malformed config JSON
    }
  }

  initializedDbs.add(db);
}

async function getNeedsAdminSetup(db: D1DatabaseLike, env: EnvBindings): Promise<boolean> {
  if (env.ADMIN_PASSCODE?.trim()) {
    return false;
  }
  const row = await db
    .prepare('SELECT COUNT(*) AS cnt FROM users WHERE role = ?')
    .bind('admin')
    .first<{ cnt: number }>();
  return Number(row?.cnt ?? 0) === 0;
}

async function authenticateRequest(request: Request, env: EnvBindings): Promise<AuthUserPayload | null> {
  const authHeader = request.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  if (!token) return null;

  const tokenUser = await verifyAuthToken(token, env);
  if (!tokenUser) return null;

  if (!env.DB) return null;

  const dbUser = await env.DB
    .prepare('SELECT id, email, display_name, role FROM users WHERE id = ?')
    .bind(tokenUser.id)
    .first<{ id: string; email: string; display_name: string; role: string }>();

  if (!dbUser) {
    return null;
  }

  return {
    id: dbUser.id,
    email: dbUser.email,
    displayName: dbUser.display_name,
    role: dbUser.role === 'admin' ? 'admin' : 'user',
  };
}

async function parseJsonBody<T>(request: Request): Promise<T | null> {
  try {
    const parsed = (await request.json()) as unknown;
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return null;
    }
    return parsed as T;
  } catch {
    return null;
  }
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 160;
}

function mapOfferRow(row: OfferRow): OfferItem {
  return {
    id: row.id,
    name: row.name,
    brand: row.brand,
    url: row.url,
    amount: row.amount,
    color: row.color,
    image: row.image,
    desc: row.desc,
    claimed: row.claimed,
    badgeText: row.badge_text,
    buttonText: row.button_text ?? '',
    slug: row.slug ?? '',
    category: row.category || DEFAULT_OFFER_CATEGORY,
    metaDescription: row.meta_description ?? '',
    details: row.details ?? '',
    eligibility: row.eligibility ?? '',
    howItWorks: row.how_it_works ?? '',
    terms: row.terms ?? '',
    verifiedSource: row.verified_source ?? '',
    lastVerifiedAt: row.last_verified_at ?? '',
    active: Boolean(row.active),
    sortOrder: Number(row.sort_order ?? 100),
  };
}

function mapWinnerRow(row: WinnerRow): WinnerItem {
  const status: WinnerStatus = ['Verified', 'Dispatched', 'Pending'].includes(row.status)
    ? (row.status as WinnerStatus)
    : 'Verified';
  return {
    id: row.id,
    name: row.name,
    location: row.location,
    item: row.item,
    status,
    avatarUrl: row.avatar_url,
    sortOrder: Number(row.sort_order ?? 100),
  };
}

function mapReviewRow(row: ReviewRow): ReviewItem {
  return {
    id: row.id,
    name: row.name,
    city: row.city,
    comment: row.comment,
    rating: Number(row.rating ?? 5),
    approved: Boolean(row.approved),
    authorId: row.author_id,
  };
}

function mapFaqRow(row: FaqRow): FaqItem {
  return {
    id: row.id,
    question: row.question,
    answer: row.answer,
    active: Boolean(row.active),
    sortOrder: Number(row.sort_order ?? 100),
  };
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function resolveCanonicalOrigin(requestUrl: URL, env: EnvBindings): string {
  const normalizeOrigin = (rawUrl: URL): string => {
    const host = rawUrl.hostname.toLowerCase();
    const isLocal =
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.endsWith('.local');
    if (!isLocal && rawUrl.protocol === 'http:') {
      return `https://${rawUrl.host}`;
    }
    return rawUrl.origin;
  };

  const configured = env.APP_URL?.trim();
  if (configured) {
    try {
      return normalizeOrigin(new URL(configured));
    } catch {
      // Fallback to incoming request origin
    }
  }
  return normalizeOrigin(requestUrl);
}

export async function loadPublicSeoState(rawEnv: EnvBindings): Promise<{
  siteConfig: SiteConfig;
  seoSettings: SeoSettings;
  allOffers: OfferItem[];
  faqs: FaqItem[];
  isDatabaseSeeded: boolean;
  fromDatabase: boolean;
}> {
  const env = withResolvedDatabase(rawEnv);
  const emptyConfig = sanitizeSiteConfigServer(
    {
      brandName: 'Reward Radar US',
      brandAccent: 'US',
      brandTagline: 'Verified US Rewards Directory',
    },
    true,
  );
  if (!env?.DB) {
    return {
      siteConfig: emptyConfig,
      seoSettings: buildSeededSeoSettings(emptyConfig),
      allOffers: [],
      faqs: [],
      isDatabaseSeeded: false,
      fromDatabase: false,
    };
  }

  try {
    await ensureInitialized(env.DB);
    const [configRow, offersRes, faqsRes] = await Promise.all([
      env.DB.prepare('SELECT config_json FROM site_config WHERE id = ?')
        .bind('main')
        .first<{ config_json: string }>(),
      env.DB.prepare(
        `SELECT id, name, brand, url, amount, color, image, desc, claimed, badge_text, button_text, slug,
                category, meta_description, details, eligibility, how_it_works, terms, verified_source, last_verified_at,
                active, sort_order
         FROM offers ORDER BY sort_order ASC, created_at ASC LIMIT 200`,
      ).all<OfferRow>(),
      env.DB.prepare(
        'SELECT id, question, answer, active, sort_order FROM faqs WHERE active = 1 ORDER BY sort_order ASC, created_at ASC LIMIT 100',
      ).all<FaqRow>(),
    ]);

    let siteConfig = emptyConfig;
    if (configRow?.config_json) {
      try {
        siteConfig = sanitizeSiteConfigServer(JSON.parse(configRow.config_json), true);
      } catch {
        siteConfig = emptyConfig;
      }
    }

    const seoSettings = await loadSeoSettingsFromDb(env.DB, siteConfig);

    return {
      siteConfig,
      seoSettings,
      allOffers: (offersRes.results ?? []).map(mapOfferRow),
      faqs: (faqsRes.results ?? []).map(mapFaqRow),
      isDatabaseSeeded: Boolean(configRow),
      fromDatabase: true,
    };
  } catch (err) {
    console.error('loadPublicSeoState D1 read error:', err);
    return {
      siteConfig: emptyConfig,
      seoSettings: buildSeededSeoSettings(emptyConfig),
      allOffers: [],
      faqs: [],
      isDatabaseSeeded: false,
      fromDatabase: false,
    };
  }
}

export { findActiveRedirectForPath };

const DYNAMIC_FAVICON_PATHS = new Set([
  '/favicon.ico',
  '/favicon.svg',
  '/favicon-48x48.png',
  '/favicon-192x192.png',
  '/favicon-512x512.png',
  '/apple-touch-icon.png',
]);

function inferMimeFromUrl(rawUrl: string): string {
  const lower = rawUrl.toLowerCase();
  if (lower.startsWith('data:image/')) {
    const match = lower.match(/^data:(image\/[a-z0-9.+-]+);/i);
    if (match) return match[1];
  }
  if (/\.svg(\?|#|$)/i.test(lower)) return 'image/svg+xml';
  if (/\.png(\?|#|$)/i.test(lower)) return 'image/png';
  if (/\.ico(\?|#|$)/i.test(lower)) return 'image/x-icon';
  if (/\.webp(\?|#|$)/i.test(lower)) return 'image/webp';
  if (/\.jpe?g(\?|#|$)/i.test(lower)) return 'image/jpeg';
  if (/\.gif(\?|#|$)/i.test(lower)) return 'image/gif';
  return 'image/png';
}

function extractLocalMediaAssetId(rawUrl: string, origin: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.startsWith('data:')) return null;
  try {
    const parsed = new URL(trimmed, origin);
    if (parsed.origin !== origin && !trimmed.startsWith('/')) {
      return null;
    }
    if (parsed.pathname.startsWith('/api/media/')) {
      const id = parsed.pathname.slice('/api/media/'.length);
      if (id && BLUEPRINT_LIMITS.idRegex.test(id)) {
        return id;
      }
    }
  } catch {
    return null;
  }
  return null;
}

async function loadSiteConfigForSeo(env: EnvBindings): Promise<SiteConfig | null> {
  if (!env?.DB) return null;
  try {
    await ensureInitialized(env.DB);
    const configRow = await env.DB
      .prepare('SELECT config_json FROM site_config WHERE id = ?')
      .bind('main')
      .first<{ config_json: string }>();
    if (!configRow?.config_json) return null;
    return sanitizeSiteConfigServer(JSON.parse(configRow.config_json), true);
  } catch {
    return null;
  }
}

export async function handleSeoRequest(request: Request, rawEnv: EnvBindings): Promise<Response | null> {
  const env = withResolvedDatabase(rawEnv);
  const method = request.method.toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') return null;

  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const isFaviconPath = DYNAMIC_FAVICON_PATHS.has(path);
  if (
    path !== '/robots.txt' &&
    path !== '/sitemap.xml' &&
    path !== '/site.webmanifest' &&
    !isFaviconPath
  ) {
    return null;
  }

  const origin = resolveCanonicalOrigin(url, env);

  if (path === '/robots.txt') {
    let body = buildDefaultRobotsTxt(origin);
    if (env?.DB) {
      try {
        await ensureInitialized(env.DB);
        const siteConfig = await loadSiteConfigForSeo(env);
        const seoSettings = await loadSeoSettingsFromDb(env.DB, siteConfig);
        body = renderEffectiveRobotsTxt(seoSettings, origin);
      } catch (err) {
        console.error('Dynamic robots.txt read error:', err);
      }
    }
    return new Response(method === 'HEAD' ? null : body, {
      status: 200,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
        'Pragma': 'no-cache',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  if (path === '/site.webmanifest') {
    const siteConfig = await loadSiteConfigForSeo(env);
    if (!siteConfig) {
      return null;
    }
    const brandName = siteConfig.brandName || 'Reward Radar US';
    const shortName =
      brandName.length <= 16
        ? brandName
        : brandName.replace(/\s+US$/i, '').trim() || brandName.slice(0, 16);
    const description =
      siteConfig.brandTagline ||
      `${brandName} helps US residents discover verified rewards, gift cards, and promotional offers safely online.`;
    const configuredFavicon = (siteConfig.faviconUrl ?? '').trim();

    let icons: Array<Record<string, string>>;
    if (configuredFavicon) {
      let resolvedMime = inferMimeFromUrl(configuredFavicon);
      const mediaId = extractLocalMediaAssetId(configuredFavicon, origin);
      if (mediaId && env.DB) {
        try {
          const mediaMeta = await env.DB
            .prepare('SELECT mime_type FROM media_assets WHERE id = ? LIMIT 1')
            .bind(mediaId)
            .first<{ mime_type: string }>();
          if (mediaMeta?.mime_type) {
            resolvedMime = mediaMeta.mime_type;
          }
        } catch {
          // Keep inferred MIME
        }
      }
      if (resolvedMime === 'image/svg+xml') {
        icons = [
          { src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: '/favicon-192x192.png', sizes: '192x192', type: 'image/svg+xml', purpose: 'any' },
          { src: '/favicon-512x512.png', sizes: '512x512', type: 'image/svg+xml', purpose: 'any' },
        ];
      } else {
        icons = [
          { src: '/favicon-48x48.png', sizes: '48x48', type: resolvedMime },
          { src: '/favicon-192x192.png', sizes: '192x192', type: resolvedMime, purpose: 'any maskable' },
          { src: '/favicon-512x512.png', sizes: '512x512', type: resolvedMime, purpose: 'any maskable' },
          { src: '/favicon.ico', sizes: '16x16 32x32 48x48', type: resolvedMime },
        ];
      }
    } else {
      icons = [
        { src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        { src: '/favicon-48x48.png', sizes: '48x48', type: 'image/png' },
        { src: '/favicon-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
        { src: '/favicon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        { src: '/favicon.ico', sizes: '16x16 32x32 48x48', type: 'image/x-icon' },
      ];
    }

    const manifestJson = JSON.stringify(
      {
        name: brandName,
        short_name: shortName,
        description,
        start_url: '/',
        display: 'standalone',
        background_color: '#F3F4F6',
        theme_color: '#002868',
        lang: 'en-US',
        icons,
      },
      null,
      2,
    );

    return new Response(method === 'HEAD' ? null : manifestJson, {
      status: 200,
      headers: {
        'Content-Type': 'application/manifest+json; charset=utf-8',
        'Cache-Control': 'public, max-age=300, must-revalidate',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  if (isFaviconPath) {
    const siteConfig = await loadSiteConfigForSeo(env);
    const configuredFavicon = (siteConfig?.faviconUrl ?? '').trim();
    if (!configuredFavicon) {
      return null;
    }

    // 1. Local uploaded media asset (/api/media/:id)
    const mediaId = extractLocalMediaAssetId(configuredFavicon, origin);
    if (mediaId && env.DB) {
      try {
        const mediaRow = await env.DB
          .prepare('SELECT mime_type, data_base64 FROM media_assets WHERE id = ? LIMIT 1')
          .bind(mediaId)
          .first<{ mime_type: string; data_base64: string }>();
        if (mediaRow) {
          const bytes = decodeStandardBase64(mediaRow.data_base64);
          const bodyBuffer = bytes.slice().buffer;
          return new Response(method === 'HEAD' ? null : bodyBuffer, {
            status: 200,
            headers: {
              'Content-Type': mediaRow.mime_type,
              'Cache-Control': 'public, max-age=300, must-revalidate',
              'X-Content-Type-Options': 'nosniff',
            },
          });
        }
      } catch (err) {
        console.error('Dynamic favicon DB read failed:', err);
      }
    }

    // 2. Embedded data:image/*;base64 URI
    const dataMatch = configuredFavicon.match(
      /^data:(image\/(?:png|jpe?g|webp|avif|gif|x-icon|vnd\.microsoft\.icon|svg\+xml));base64,([A-Za-z0-9+/=]+)$/i,
    );
    if (dataMatch) {
      try {
        const mimeType = dataMatch[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : dataMatch[1].toLowerCase();
        const bytes = decodeStandardBase64(dataMatch[2]);
        const bodyBuffer = bytes.slice().buffer;
        return new Response(method === 'HEAD' ? null : bodyBuffer, {
          status: 200,
          headers: {
            'Content-Type': mimeType,
            'Cache-Control': 'public, max-age=300, must-revalidate',
            'X-Content-Type-Options': 'nosniff',
          },
        });
      } catch (err) {
        console.error('Dynamic favicon data URI decode failed:', err);
      }
    }

    // 3. External HTTP(S) URL or custom relative path (avoid self-recursion on favicon paths)
    try {
      const targetUrl = new URL(configuredFavicon, origin);
      const targetPath = targetUrl.pathname.replace(/\/+$/, '') || '/';
      if (targetUrl.origin === origin && DYNAMIC_FAVICON_PATHS.has(targetPath)) {
        return null;
      }
      if (targetUrl.protocol === 'http:' || targetUrl.protocol === 'https:') {
        try {
          const upstream = await fetch(targetUrl.toString(), { redirect: 'follow' });
          const upstreamType = (upstream.headers.get('content-type') || '').toLowerCase();
          if (upstream.ok && upstreamType.startsWith('image/')) {
            const buf = await upstream.arrayBuffer();
            return new Response(method === 'HEAD' ? null : buf, {
              status: 200,
              headers: {
                'Content-Type': upstreamType.split(';')[0] || inferMimeFromUrl(targetUrl.toString()),
                'Cache-Control': 'public, max-age=300, must-revalidate',
                'X-Content-Type-Options': 'nosniff',
              },
            });
          }
        } catch {
          // Fall back to 302 redirect if upstream fetch fails
        }
        return Response.redirect(targetUrl.toString(), 302);
      }
    } catch {
      return null;
    }

    return null;
  }

  let homeLastMod = '';
  let siteConfigForSitemap = DEFAULT_SEED_SITE_CONFIG;
  let seoSettingsForSitemap = DEFAULT_SEO_SETTINGS;
  let allOffersForSitemap: OfferItem[] = [];

  if (env?.DB) {
    try {
      await ensureInitialized(env.DB);
      const [configRow, offersRes] = await Promise.all([
        env.DB.prepare('SELECT config_json, updated_at FROM site_config WHERE id = ?')
          .bind('main')
          .first<{ config_json?: string; updated_at?: string }>(),
        env.DB.prepare(
          `SELECT id, name, brand, url, amount, color, image, desc, claimed, badge_text, button_text, slug,
                  category, meta_description, details, eligibility, how_it_works, terms, verified_source, last_verified_at,
                  active, sort_order
           FROM offers ORDER BY sort_order ASC, created_at ASC LIMIT 200`,
        ).all<OfferRow>(),
      ]);

      if (configRow?.updated_at) {
        homeLastMod = configRow.updated_at.slice(0, 10);
      }
      if (configRow?.config_json) {
        try {
          siteConfigForSitemap = sanitizeSiteConfigServer(JSON.parse(configRow.config_json), true);
        } catch {
          siteConfigForSitemap = DEFAULT_SEED_SITE_CONFIG;
        }
      }
      seoSettingsForSitemap = await loadSeoSettingsFromDb(env.DB, siteConfigForSitemap);
      const seoDates = [
        homeLastMod,
        seoSettingsForSitemap.sitemapLastGeneratedAt?.slice(0, 10) || '',
        seoSettingsForSitemap.updatedAt?.slice(0, 10) || '',
      ].filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d));
      if (seoDates.length > 0) {
        seoDates.sort();
        homeLastMod = seoDates[seoDates.length - 1];
      }
      allOffersForSitemap = (offersRes.results ?? []).map(mapOfferRow);
    } catch (err) {
      console.error('Sitemap generation D1 read failed:', err);
    }
  }

  const { xml } = buildDynamicSitemapXml({
    origin,
    siteConfig: siteConfigForSitemap,
    seoSettings: seoSettingsForSitemap,
    allOffers: allOffersForSitemap,
    homeLastMod,
  });

  return new Response(method === 'HEAD' ? null : xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
      'Pragma': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export async function handleApiRequest(request: Request, rawEnv: EnvBindings): Promise<Response> {
  const env = withResolvedDatabase(rawEnv);
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const method = request.method.toUpperCase();

  if (!env?.DB) {
    if (method === 'GET' && path === '/api/health') {
      return jsonResponse({ ok: false, database: 'unconfigured' }, 503);
    }
    if (method === 'GET' && path === '/api/auth/me') {
      return jsonResponse({
        user: null,
        needsAdminSetup: false,
        ownerEmailHint: getConfiguredAdminEmail(env),
        passwordResetConfigured: false,
        databaseConfigured: false,
        databaseMode: env.DB_MODE || 'cloudflare-d1',
      });
    }
    if (method === 'GET' && path === '/api/content') {
      return errorResponse(
        'Database binding "DB" is not connected. Live content could not be loaded from Cloudflare D1.',
        503,
      );
    }
    return errorResponse(
      'Database binding "DB" is not configured. Bind a Cloudflare D1 database named "DB" (or configure CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN, and CLOUDFLARE_D1_DATABASE_ID) to enable authentication and CMS changes.',
      503,
    );
  }

  const db = env.DB;

  try {
    await ensureInitialized(db);
  } catch (err) {
    console.error('D1 initialization error:', err);
    return errorResponse('Database initialization failed.', 500);
  }

  // Health Check
  if (method === 'GET' && path === '/api/health') {
    return jsonResponse({ ok: true, database: env.DB_MODE || 'cloudflare-d1' });
  }

  // Auth Status
  if (method === 'GET' && path === '/api/auth/me') {
    const [user, needsAdminSetup] = await Promise.all([
      authenticateRequest(request, env),
      getNeedsAdminSetup(env.DB, env),
    ]);
    return jsonResponse({
      user,
      needsAdminSetup,
      ownerEmailHint: getConfiguredAdminEmail(env),
      passwordResetConfigured: Boolean(env.RESEND_API_KEY?.trim()),
      databaseMode: env.DB_MODE || 'cloudflare-d1',
    });
  }

  // First-Run Owner Claim (Atomic; only succeeds when no admin exists and ADMIN_PASSCODE is unset)
  if (method === 'POST' && path === '/api/auth/setup-owner') {
    if (env.ADMIN_PASSCODE?.trim()) {
      return errorResponse('Owner setup is managed via server environment configuration.', 403);
    }

    const body = await parseJsonBody<{ email?: string; password?: string; displayName?: string }>(request);
    if (!body) return errorResponse('Invalid request payload.');

    const configuredAdminEmail = getConfiguredAdminEmail(env);
    const email = (body.email ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');
    const displayName = (body.displayName ?? 'Site Owner').trim().slice(0, 80) || 'Site Owner';

    if (!isValidEmail(email)) {
      return errorResponse('Please provide a valid email address.');
    }
    if (email !== configuredAdminEmail) {
      return errorResponse(`Initial owner setup must use the configured owner email (${configuredAdminEmail}).`, 403);
    }
    if (password.length < 8 || password.length > 128) {
      return errorResponse('Owner password must be between 8 and 128 characters.');
    }

    const existingEmail = await env.DB
      .prepare('SELECT id FROM users WHERE email = ?')
      .bind(email)
      .first<{ id: string }>();

    if (existingEmail) {
      return errorResponse('An account with this email already exists.', 409);
    }

    const id = makeId('usr');
    const now = new Date().toISOString();
    const passwordHash = await hashPassword(password);

    const insertResult = await env.DB
      .prepare(
        `INSERT INTO users (id, email, display_name, password_hash, role, created_at, updated_at)
         SELECT ?, ?, ?, ?, 'admin', ?, ?
         WHERE NOT EXISTS (SELECT 1 FROM users WHERE role = 'admin')`,
      )
      .bind(id, email, displayName, passwordHash, now, now)
      .run();

    if ((insertResult.meta?.changes ?? 0) !== 1) {
      return errorResponse('Owner account is already configured.', 403);
    }

    const user: AuthUserPayload = { id, email, displayName, role: 'admin' };
    const token = await signAuthToken(user, env);
    return jsonResponse({ token, user }, 201);
  }

  // Public Registration (Always creates standard 'user' role)
  if (method === 'POST' && path === '/api/auth/register') {
    const body = await parseJsonBody<{ email?: string; password?: string; displayName?: string }>(request);
    if (!body) return errorResponse('Invalid request payload.');

    const email = (body.email ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');
    const displayName = (body.displayName ?? '').trim().slice(0, 80);

    if (!isValidEmail(email)) {
      return errorResponse('Please enter a valid email address.');
    }
    if (!displayName) {
      return errorResponse('Please enter your full name.');
    }
    if (password.length < 6 || password.length > 128) {
      return errorResponse('Password must be between 6 and 128 characters.');
    }

    const existing = await env.DB
      .prepare('SELECT id FROM users WHERE email = ?')
      .bind(email)
      .first<{ id: string }>();

    if (existing) {
      return errorResponse('An account with this email already exists. Switch to Sign In to log in.', 409);
    }

    const id = makeId('usr');
    const now = new Date().toISOString();
    const passwordHash = await hashPassword(password);

    await env.DB
      .prepare(
        'INSERT INTO users (id, email, display_name, password_hash, role, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      )
      .bind(id, email, displayName, passwordHash, 'user', now, now)
      .run();

    const user: AuthUserPayload = { id, email, displayName, role: 'user' };
    const token = await signAuthToken(user, env);
    return jsonResponse({ token, user }, 201);
  }

  // Sign In (Handles both regular users and admin login with their own email & password)
  if (method === 'POST' && path === '/api/auth/login') {
    const body = await parseJsonBody<{ email?: string; password?: string }>(request);
    if (!body) return errorResponse('Invalid request payload.');

    const email = (body.email ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');

    if (!isValidEmail(email) || !password) {
      return errorResponse('Please enter both email and password.', 400);
    }

    const envPasscode = env.ADMIN_PASSCODE?.trim();
    const configuredAdminEmail = getConfiguredAdminEmail(env);

    // Optional env override for admin passcode
    if (envPasscode && email === configuredAdminEmail) {
      const matched = await constantTimeStringEqual(password, envPasscode);
      if (!matched) {
        return errorResponse('Incorrect email or password.', 401);
      }

      const existing = await env.DB
        .prepare('SELECT id, email, display_name, role FROM users WHERE email = ?')
        .bind(email)
        .first<{ id: string; email: string; display_name: string; role: string }>();

      const now = new Date().toISOString();
      let user: AuthUserPayload;
      if (existing) {
        if (existing.role !== 'admin') {
          await env.DB
            .prepare('UPDATE users SET role = ?, updated_at = ? WHERE id = ?')
            .bind('admin', now, existing.id)
            .run();
        }
        user = {
          id: existing.id,
          email: existing.email,
          displayName: existing.display_name,
          role: 'admin',
        };
      } else {
        const id = makeId('usr');
        const placeholderHash = await hashPassword(password);
        await env.DB
          .prepare(
            'INSERT INTO users (id, email, display_name, password_hash, role, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
          )
          .bind(id, email, 'Site Owner', placeholderHash, 'admin', now, now)
          .run();
        user = { id, email, displayName: 'Site Owner', role: 'admin' };
      }

      const token = await signAuthToken(user, env);
      return jsonResponse({ token, user });
    }

    const dbUser = await env.DB
      .prepare('SELECT id, email, display_name, password_hash, role FROM users WHERE email = ?')
      .bind(email)
      .first<UserRow>();

    if (!dbUser) {
      return errorResponse('Incorrect email or password.', 401);
    }

    const passwordOk = await verifyPassword(password, dbUser.password_hash);
    if (!passwordOk) {
      return errorResponse('Incorrect email or password.', 401);
    }

    const user: AuthUserPayload = {
      id: dbUser.id,
      email: dbUser.email,
      displayName: dbUser.display_name,
      role: dbUser.role === 'admin' ? 'admin' : 'user',
    };
    const token = await signAuthToken(user, env);
    return jsonResponse({ token, user });
  }

  // Request Password Reset via Resend
  if (method === 'POST' && path === '/api/auth/forgot-password') {
    const body = await parseJsonBody<{ email?: string }>(request);
    if (!body) return errorResponse('Invalid request payload.');

    const email = (body.email ?? '').trim().toLowerCase();
    if (!isValidEmail(email)) {
      return errorResponse('Please enter a valid email address.');
    }

    const resendApiKey = env.RESEND_API_KEY?.trim();
    if (!resendApiKey) {
      return errorResponse(
        'Password reset email is not configured yet. Add RESEND_API_KEY to your server environment secrets.',
        503,
      );
    }

    const configuredAdminEmail = getConfiguredAdminEmail(env);
    if (env.ADMIN_PASSCODE?.trim() && email === configuredAdminEmail) {
      return errorResponse(
        'This account uses the server ADMIN_PASSCODE environment secret. Update ADMIN_PASSCODE in your deployment settings to change it.',
        400,
      );
    }

    const dbUser = await env.DB
      .prepare('SELECT id, email, display_name FROM users WHERE email = ?')
      .bind(email)
      .first<{ id: string; email: string; display_name: string }>();

    const genericSuccess = {
      ok: true,
      message: 'If an account exists for that email, a password reset code and link have been sent.',
    };

    if (!dbUser) {
      return jsonResponse(genericSuccess);
    }

    const recentReset = await env.DB
      .prepare(
        'SELECT created_at FROM password_resets WHERE user_id = ? AND used_at IS NULL ORDER BY created_at DESC LIMIT 1',
      )
      .bind(dbUser.id)
      .first<{ created_at: string }>();

    if (recentReset?.created_at) {
      const elapsedMs = Date.now() - Date.parse(recentReset.created_at);
      if (Number.isFinite(elapsedMs) && elapsedMs < 45 * 1000) {
        return jsonResponse(genericSuccess);
      }
    }

    const nowIso = new Date().toISOString();
    const expiresIso = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    const resetId = makeId('rst');
    const code = generateSixDigitCode();
    const tokenBytes = new Uint8Array(24);
    crypto.getRandomValues(tokenBytes);
    const rawToken = toBase64Url(tokenBytes);

    const [codeHash, tokenHash] = await Promise.all([
      sha256Hex(`${resetId}:${code}`),
      sha256Hex(rawToken),
    ]);

    await env.DB
      .prepare('UPDATE password_resets SET used_at = ? WHERE user_id = ? AND used_at IS NULL')
      .bind(nowIso, dbUser.id)
      .run();

    await env.DB
      .prepare(
        'INSERT INTO password_resets (id, user_id, email, code_hash, token_hash, attempts, expires_at, used_at, created_at) VALUES (?, ?, ?, ?, ?, 0, ?, NULL, ?)',
      )
      .bind(resetId, dbUser.id, dbUser.email, codeHash, tokenHash, expiresIso, nowIso)
      .run();

    const origin = resolvePublicAppOrigin(request, env);
    const resetUrl = `${origin}/?reset_token=${encodeURIComponent(rawToken)}`;
    const fromEmail = env.RESEND_FROM_EMAIL?.trim() || 'Reward Radar US <onboarding@resend.dev>';

    const sent = await sendResetEmailViaResend({
      apiKey: resendApiKey,
      fromEmail,
      toEmail: dbUser.email,
      displayName: dbUser.display_name,
      code,
      resetUrl,
    });

    if (!sent.ok) {
      console.error('Resend API delivery failed:', sent.status, sent.detail);
      await env.DB
        .prepare('UPDATE password_resets SET used_at = ? WHERE id = ?')
        .bind(nowIso, resetId)
        .run();
      return errorResponse(
        'Unable to send reset email right now. Please verify your RESEND_API_KEY and RESEND_FROM_EMAIL settings.',
        502,
      );
    }

    return jsonResponse(genericSuccess);
  }

  // Complete Password Reset with 6-digit Code or Email Reset Token
  if (method === 'POST' && path === '/api/auth/reset-password') {
    const body = await parseJsonBody<{
      email?: string;
      code?: string;
      token?: string;
      newPassword?: string;
    }>(request);
    if (!body) return errorResponse('Invalid request payload.');

    const newPassword = String(body.newPassword ?? '');
    if (newPassword.length < 6 || newPassword.length > 128) {
      return errorResponse('New password must be between 6 and 128 characters.');
    }

    const rawToken = typeof body.token === 'string' ? body.token.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const code = typeof body.code === 'string' ? body.code.trim() : '';

    interface ResetRow {
      id: string;
      user_id: string;
      email: string;
      code_hash: string;
      expires_at: string;
      used_at: string | null;
      attempts: number;
    }

    let resetRow: ResetRow | null = null;
    if (rawToken) {
      if (rawToken.length < 16 || rawToken.length > 256) {
        return errorResponse('Reset link is invalid or has expired.', 400);
      }
      const tokenHash = await sha256Hex(rawToken);
      resetRow = await env.DB
        .prepare(
          'SELECT id, user_id, email, code_hash, expires_at, used_at, attempts FROM password_resets WHERE token_hash = ? LIMIT 1',
        )
        .bind(tokenHash)
        .first<ResetRow>();
    } else {
      if (!isValidEmail(email) || !/^\d{6}$/.test(code)) {
        return errorResponse('Please enter your email address and the 6-digit verification code.', 400);
      }
      resetRow = await env.DB
        .prepare(
          'SELECT id, user_id, email, code_hash, expires_at, used_at, attempts FROM password_resets WHERE email = ? AND used_at IS NULL ORDER BY created_at DESC LIMIT 1',
        )
        .bind(email)
        .first<ResetRow>();
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();

    if (
      !resetRow ||
      resetRow.used_at !== null ||
      Date.parse(resetRow.expires_at) <= nowMs ||
      Number(resetRow.attempts ?? 0) >= 5
    ) {
      return errorResponse('Reset code or link is invalid or has expired. Please request a new one.', 400);
    }

    if (!rawToken) {
      const candidateHash = await sha256Hex(`${resetRow.id}:${code}`);
      const codeOk = await constantTimeStringEqual(candidateHash, resetRow.code_hash);
      if (!codeOk) {
        await env.DB
          .prepare('UPDATE password_resets SET attempts = attempts + 1 WHERE id = ?')
          .bind(resetRow.id)
          .run();
        return errorResponse('Incorrect verification code. Please check your email and try again.', 400);
      }
    }

    const targetUser = await env.DB
      .prepare('SELECT id, email, display_name, role FROM users WHERE id = ?')
      .bind(resetRow.user_id)
      .first<{ id: string; email: string; display_name: string; role: string }>();

    if (!targetUser) {
      return errorResponse('Account not found.', 404);
    }

    if (targetUser.role === 'admin' && newPassword.length < 8) {
      return errorResponse('Owner password must be at least 8 characters long.');
    }

    const consumeResult = await env.DB
      .prepare('UPDATE password_resets SET used_at = ? WHERE id = ? AND used_at IS NULL')
      .bind(nowIso, resetRow.id)
      .run();

    if ((consumeResult.meta?.changes ?? 0) !== 1) {
      return errorResponse('This reset link or code has already been used.', 400);
    }

    const newHash = await hashPassword(newPassword);
    await env.DB
      .prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?')
      .bind(newHash, nowIso, targetUser.id)
      .run();

    const user: AuthUserPayload = {
      id: targetUser.id,
      email: targetUser.email,
      displayName: targetUser.display_name,
      role: targetUser.role === 'admin' ? 'admin' : 'user',
    };
    const token = await signAuthToken(user, env);
    return jsonResponse({ ok: true, token, user });
  }

  // Public + Admin Content Read
  if (method === 'GET' && path === '/api/content') {
    const authUser = await authenticateRequest(request, env);
    const adminMode = authUser?.role === 'admin';

    const configRow = await env.DB
      .prepare('SELECT config_json FROM site_config WHERE id = ?')
      .bind('main')
      .first<{ config_json: string }>();

    let siteConfig = DEFAULT_SEED_SITE_CONFIG;
    if (configRow?.config_json) {
      try {
        siteConfig = sanitizeSiteConfigServer(JSON.parse(configRow.config_json), true);
      } catch {
        siteConfig = DEFAULT_SEED_SITE_CONFIG;
      }
    }

    const offersResult = adminMode
      ? await env.DB
          .prepare(
            `SELECT id, name, brand, url, amount, color, image, desc, claimed, badge_text, button_text, slug,
                    category, meta_description, details, eligibility, how_it_works, terms, verified_source, last_verified_at,
                    active, sort_order
             FROM offers ORDER BY sort_order ASC, created_at ASC LIMIT 100`,
          )
          .all<OfferRow>()
      : await env.DB
          .prepare(
            `SELECT id, name, brand, url, amount, color, image, desc, claimed, badge_text, button_text, slug,
                    category, meta_description, details, eligibility, how_it_works, terms, verified_source, last_verified_at,
                    active, sort_order
             FROM offers WHERE active = 1 ORDER BY sort_order ASC, created_at ASC LIMIT 100`,
          )
          .all<OfferRow>();

    const winnersResult = adminMode
      ? await env.DB
          .prepare('SELECT id, name, location, item, status, avatar_url, sort_order FROM winners ORDER BY sort_order ASC, created_at ASC LIMIT 100')
          .all<WinnerRow>()
      : await env.DB
          .prepare("SELECT id, name, location, item, status, avatar_url, sort_order FROM winners WHERE status IN ('Verified', 'Dispatched') ORDER BY sort_order ASC, created_at ASC LIMIT 100")
          .all<WinnerRow>();

    const reviewsResult = adminMode
      ? await env.DB
          .prepare('SELECT id, name, city, comment, rating, approved, author_id FROM reviews ORDER BY created_at DESC LIMIT 100')
          .all<ReviewRow>()
      : await env.DB
          .prepare('SELECT id, name, city, comment, rating, approved, author_id FROM reviews WHERE approved = 1 ORDER BY created_at DESC LIMIT 100')
          .all<ReviewRow>();

    const faqsResult = adminMode
      ? await env.DB
          .prepare('SELECT id, question, answer, active, sort_order FROM faqs ORDER BY sort_order ASC, created_at ASC LIMIT 100')
          .all<FaqRow>()
      : await env.DB
          .prepare('SELECT id, question, answer, active, sort_order FROM faqs WHERE active = 1 ORDER BY sort_order ASC, created_at ASC LIMIT 100')
          .all<FaqRow>();

    const seoSettings = await loadSeoSettingsFromDb(env.DB, siteConfig);

    return jsonResponse({
      siteConfig,
      seoSettings,
      offers: (offersResult.results || []).map(mapOfferRow),
      winners: (winnersResult.results || []).map(mapWinnerRow),
      reviews: (reviewsResult.results || []).map(mapReviewRow),
      faqs: (faqsResult.results || []).map(mapFaqRow),
      isDatabaseSeeded: Boolean(configRow),
      fromDatabase: true,
    });
  }

  // Authenticated Review Submission (Regular users create pending reviews; admins can auto-approve)
  if (method === 'POST' && path === '/api/reviews') {
    const authUser = await authenticateRequest(request, env);
    if (!authUser) {
      return errorResponse('Please sign in to submit a review.', 401);
    }

    const body = await parseJsonBody<Partial<ReviewItem>>(request);
    if (!body) return errorResponse('Invalid review payload.');

    const id = makeId('rev');
    const approved = authUser.role === 'admin' ? Boolean(body.approved) : false;
    const sanitized = sanitizeReviewServer(body, authUser.id, approved);
    const now = new Date().toISOString();

    await env.DB
      .prepare(
        'INSERT INTO reviews (id, name, city, comment, rating, approved, author_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .bind(
        id,
        sanitized.name,
        sanitized.city,
        sanitized.comment,
        sanitized.rating,
        sanitized.approved ? 1 : 0,
        authUser.id,
        now,
        now,
      )
      .run();

    return jsonResponse({ review: { ...sanitized, id } }, 201);
  }

  // Public Uploaded Media Asset Serve
  if (method === 'GET' && path.startsWith('/api/media/')) {
    const id = path.slice('/api/media/'.length);
    if (!id || !BLUEPRINT_LIMITS.idRegex.test(id)) {
      return errorResponse('Invalid media asset ID.', 400);
    }

    const mediaRow = await env.DB
      .prepare('SELECT mime_type, data_base64 FROM media_assets WHERE id = ? LIMIT 1')
      .bind(id)
      .first<{ mime_type: string; data_base64: string }>();

    if (!mediaRow) {
      return errorResponse('Media asset not found.', 404);
    }

    try {
      const bytes = decodeStandardBase64(mediaRow.data_base64);
      const bodyBuffer = bytes.slice().buffer;
      return new Response(bodyBuffer, {
        status: 200,
        headers: {
          'Content-Type': mediaRow.mime_type,
          'Cache-Control': 'public, max-age=31536000, immutable',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    } catch {
      return errorResponse('Corrupted media asset.', 500);
    }
  }

  // Admin Guard for all /api/admin/* endpoints
  if (path.startsWith('/api/admin/')) {
    const authUser = await authenticateRequest(request, env);
    if (!authUser) {
      return errorResponse('Authentication required.', 401);
    }
    if (authUser.role !== 'admin') {
      return errorResponse('Forbidden: admin access required.', 403);
    }

    // Upload Image Asset
    if (method === 'POST' && path === '/api/admin/media') {
      const body = await parseJsonBody<{ dataUrl?: string }>(request);
      const dataUrl = typeof body?.dataUrl === 'string' ? body.dataUrl.trim() : '';
      const match = dataUrl.match(
        /^data:(image\/(?:png|jpe?g|webp|avif|gif|x-icon|vnd\.microsoft\.icon));base64,([A-Za-z0-9+/=]+)$/i,
      );

      if (!match) {
        return errorResponse('Please upload a valid PNG, JPG, WebP, AVIF, GIF, or ICO image.');
      }

      const rawMime = match[1].toLowerCase();
      const mimeType = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
      const base64Payload = match[2];

      let bytes: Uint8Array;
      try {
        bytes = decodeStandardBase64(base64Payload);
      } catch {
        return errorResponse('Invalid image encoding.');
      }

      const MAX_UPLOAD_BYTES = 700 * 1024;
      if (bytes.byteLength === 0 || bytes.byteLength > MAX_UPLOAD_BYTES) {
        return errorResponse('Uploaded image must be under 700 KB after optimization.');
      }

      const id = makeId('img');
      const now = new Date().toISOString();
      await env.DB
        .prepare(
          'INSERT INTO media_assets (id, mime_type, data_base64, size_bytes, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        )
        .bind(id, mimeType, base64Payload, bytes.byteLength, authUser.id, now)
        .run();

      return jsonResponse(
        {
          id,
          url: `/api/media/${id}`,
          mimeType,
          sizeBytes: bytes.byteLength,
        },
        201,
      );
    }

    // Update Site Config
    if (method === 'PUT' && path === '/api/admin/site-config') {
      const body = await parseJsonBody<SiteConfig>(request);
      if (!body) return errorResponse('Invalid site configuration payload.');

      let prevConfig: SiteConfig | null = null;
      try {
        const prevRow = await env.DB
          .prepare('SELECT config_json FROM site_config WHERE id = ?')
          .bind('main')
          .first<{ config_json?: string }>();
        if (prevRow?.config_json) {
          prevConfig = sanitizeSiteConfigServer(JSON.parse(prevRow.config_json), true);
        }
      } catch {
        prevConfig = null;
      }

      const sanitized = sanitizeSiteConfigServer(body, true);
      const now = new Date().toISOString();
      await env.DB
        .prepare(
          `INSERT INTO site_config (id, config_json, updated_at, updated_by)
           VALUES (?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET config_json = excluded.config_json, updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
        )
        .bind('main', JSON.stringify(sanitized), now, authUser.id)
        .run();

      // Sync overlapping fields into seo_settings so both panels and Google/SEO files stay consistent
      let syncedSeo: SeoSettings | undefined;
      try {
        const existingSeo = await loadSeoSettingsFromDb(env.DB, sanitized);
        const nextBrand = sanitized.brandName || existingSeo.siteName;
        const shouldSyncSchemaOrgName =
          !existingSeo.schema.orgName ||
          existingSeo.schema.orgName === existingSeo.siteName ||
          (prevConfig?.brandName && existingSeo.schema.orgName === prevConfig.brandName) ||
          existingSeo.schema.orgName === 'Reward Radar US';
        const shouldSyncContactEmail =
          !existingSeo.schema.contactEmail ||
          (prevConfig?.contactEmail &&
            existingSeo.schema.contactEmail === prevConfig.contactEmail);
        const shouldSyncSocialImage =
          !existingSeo.defaultSocialImage ||
          (prevConfig?.heroImageUrl &&
            existingSeo.defaultSocialImage === prevConfig.heroImageUrl);
        syncedSeo = await saveSeoSettingsToDb(
          env.DB,
          {
            ...existingSeo,
            siteName: nextBrand,
            faviconUrl: sanitized.faviconUrl,
            defaultSocialImage: shouldSyncSocialImage
              ? sanitized.heroImageUrl
              : existingSeo.defaultSocialImage,
            googleSiteVerification: sanitizeGoogleVerificationCode(
              sanitized.googleSiteVerification,
            ),
            sitemapLastGeneratedAt: now,
            schema: {
              ...existingSeo.schema,
              ...(shouldSyncSchemaOrgName ? { orgName: nextBrand } : {}),
              ...(shouldSyncContactEmail && sanitized.contactEmail
                ? { contactEmail: sanitized.contactEmail }
                : {}),
            },
          },
          authUser.id,
        );
      } catch (syncErr) {
        console.error('SEO settings sync warning:', syncErr);
      }

      return jsonResponse({
        siteConfig: sanitized,
        ...(syncedSeo ? { seoSettings: syncedSeo } : {}),
      });
    }

    // =========================================================================
    // ADMIN SEO MANAGER ENDPOINTS (/api/admin/seo/*)
    // =========================================================================
    if (path === '/api/admin/seo' || path.startsWith('/api/admin/seo/')) {
      const origin = resolveCanonicalOrigin(url, env);
      const loadSeoBundle = async () => {
        const [configRow, offersRes, redirects] = await Promise.all([
          env.DB!
            .prepare('SELECT config_json, updated_at FROM site_config WHERE id = ?')
            .bind('main')
            .first<{ config_json?: string; updated_at?: string }>(),
          env.DB!
            .prepare(
              `SELECT id, name, brand, url, amount, color, image, desc, claimed, badge_text, button_text, slug,
                      category, meta_description, details, eligibility, how_it_works, terms, verified_source, last_verified_at,
                      active, sort_order
               FROM offers ORDER BY sort_order ASC, created_at ASC LIMIT 200`,
            )
            .all<OfferRow>(),
          loadSeoRedirectsFromDb(env.DB, false),
        ]);
        let siteConfig = DEFAULT_SEED_SITE_CONFIG;
        if (configRow?.config_json) {
          try {
            siteConfig = sanitizeSiteConfigServer(JSON.parse(configRow.config_json), true);
          } catch {
            siteConfig = DEFAULT_SEED_SITE_CONFIG;
          }
        }
        const seoSettings = await loadSeoSettingsFromDb(env.DB, siteConfig);
        const allOffers = (offersRes.results ?? []).map(mapOfferRow);
        const homeLastMod = configRow?.updated_at?.slice(0, 10) || '';
        return { siteConfig, seoSettings, allOffers, redirects, homeLastMod };
      };

      const syncSiteConfigFields = async (patch: Partial<SiteConfig>) => {
        const configRow = await env.DB!
          .prepare('SELECT config_json FROM site_config WHERE id = ?')
          .bind('main')
          .first<{ config_json?: string }>();
        let current = DEFAULT_SEED_SITE_CONFIG;
        if (configRow?.config_json) {
          try {
            current = sanitizeSiteConfigServer(JSON.parse(configRow.config_json), true);
          } catch {
            current = DEFAULT_SEED_SITE_CONFIG;
          }
        }
        const next = sanitizeSiteConfigServer({ ...current, ...patch }, true);
        const now = new Date().toISOString();
        await env.DB!
          .prepare(
            `INSERT INTO site_config (id, config_json, updated_at, updated_by)
             VALUES (?, ?, ?, ?)
             ON CONFLICT(id) DO UPDATE SET config_json = excluded.config_json, updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
          )
          .bind('main', JSON.stringify(next), now, authUser.id)
          .run();
        return next;
      };

      // GET full SEO console payload
      if (method === 'GET' && path === '/api/admin/seo') {
        const { siteConfig, seoSettings, allOffers, redirects, homeLastMod } = await loadSeoBundle();
        const pages = buildAllSeoPages({ siteConfig, seoSettings, allOffers, origin });
        const sitemap = buildDynamicSitemapXml({
          origin,
          siteConfig,
          seoSettings,
          allOffers,
          homeLastMod,
        });
        const health = runSeoHealthAudit({ siteConfig, seoSettings, allOffers, redirects, origin });
        return jsonResponse({
          origin,
          seoSettings,
          pages,
          redirects,
          robotsPreview: renderEffectiveRobotsTxt(seoSettings, origin),
          sitemapPreview: sitemap.xml,
          sitemapUrlCount: sitemap.urlCount,
          health,
        });
      }

      // PUT 1. Global SEO
      if (method === 'PUT' && path === '/api/admin/seo/global') {
        const body = await parseJsonBody<{
          siteName?: string;
          defaultMetaTitle?: string;
          defaultMetaDescription?: string;
          defaultSocialImage?: string;
          faviconUrl?: string;
        }>(request);
        if (!body) return errorResponse('Invalid global SEO payload.');

        const { siteConfig, seoSettings } = await loadSeoBundle();
        const siteName = (body.siteName ?? seoSettings.siteName).trim().slice(0, 60) || siteConfig.brandName;
        const defaultMetaTitle = (body.defaultMetaTitle ?? '').trim().slice(0, 160);
        const defaultMetaDescription = (body.defaultMetaDescription ?? '').trim().slice(0, 320);
        const rawSocialImg = (body.defaultSocialImage ?? '').trim();
        const defaultSocialImage = rawSocialImg ? sanitizeSeoImageUrl(rawSocialImg, 1000) : '';
        if (rawSocialImg && !defaultSocialImage) {
          return errorResponse('Social share image must be uploaded from your device (external image links are disabled).');
        }
        const rawFav = (body.faviconUrl ?? '').trim();
        const faviconUrl = rawFav ? sanitizeSeoImageUrl(rawFav, 1000) : '';
        if (rawFav && !faviconUrl) {
          return errorResponse('Favicon must be uploaded from your device (external image links are disabled).');
        }

        const nextSeo = await saveSeoSettingsToDb(
          env.DB,
          {
            ...seoSettings,
            siteName,
            defaultMetaTitle,
            defaultMetaDescription,
            defaultSocialImage,
            faviconUrl,
          },
          authUser.id,
        );
        const nextSiteConfig = await syncSiteConfigFields({
          brandName: siteName,
          faviconUrl,
        });
        return jsonResponse({ seoSettings: nextSeo, siteConfig: nextSiteConfig });
      }

      // PUT 2. Page SEO Override
      if (method === 'PUT' && path.startsWith('/api/admin/seo/pages/')) {
        const rawKey = path.slice('/api/admin/seo/pages/'.length);
        let pageKey = rawKey;
        try {
          pageKey = decodeURIComponent(rawKey);
        } catch {
          // Keep raw
        }
        if (!pageKey || !/^[a-zA-Z0-9:_-]+$/.test(pageKey)) {
          return errorResponse('Invalid page key.');
        }

        const body = await parseJsonBody<Partial<SeoPageOverride> & { slug?: string }>(request);
        if (!body) return errorResponse('Invalid page SEO payload.');

        const { siteConfig, seoSettings, allOffers } = await loadSeoBundle();
        const existingPages = buildAllSeoPages({ siteConfig, seoSettings, allOffers, origin });
        const targetPage = existingPages.find((p) => p.pageKey === pageKey);
        if (!targetPage) {
          return errorResponse('Page not found.', 404);
        }

        const ownStaticEntry =
          targetPage.kind === 'static'
            ? SEO_STATIC_PAGES.find((sp) => sp.pageKey === pageKey)
            : undefined;
        const ownDefaultSlug = ownStaticEntry
          ? ownStaticEntry.defaultPath.replace(/^\//, '')
          : '';
        const slugWasSent = body.slug !== undefined || body.customSlug !== undefined;
        const requestedSlug = slugWasSent
          ? sanitizeSeoPageSlug(body.slug ?? body.customSlug)
          : targetPage.slug;

        if (targetPage.kind === 'static') {
          if (
            slugWasSent &&
            requestedSlug !== targetPage.slug &&
            requestedSlug !== ownDefaultSlug
          ) {
            return errorResponse('Built-in page slug cannot be changed.');
          }
        } else if (targetPage.pageKey !== 'home' && requestedSlug) {
          if (RESERVED_ROOT_SEGMENTS.has(requestedSlug)) {
            return errorResponse(`Slug "${requestedSlug}" is reserved by the system. Choose a different slug.`);
          }
          const slugConflict = existingPages.find((p) => {
            if (p.pageKey === pageKey) return false;
            if (targetPage.kind === 'category' && p.kind === 'category') {
              return p.slug === requestedSlug;
            }
            if (targetPage.kind !== 'category' && p.kind !== 'category') {
              return p.slug === requestedSlug && p.pageKey !== 'home';
            }
            return false;
          });
          if (slugConflict) {
            return errorResponse(`Slug "${requestedSlug}" is already used by "${slugConflict.label}".`);
          }
        }

        const rawCanonical = (body.canonicalUrl ?? '').trim();
        if (rawCanonical && !rawCanonical.startsWith('/') && !/^https?:\/\/.+/i.test(rawCanonical)) {
          return errorResponse('Canonical URL must start with "/" or "https://".');
        }

        const rawSocialImg = (body.socialImage ?? '').trim();
        if (rawSocialImg && !sanitizeSeoImageUrl(rawSocialImg, 1000)) {
          return errorResponse('Social image must be uploaded from your device (external image links are disabled).');
        }

        const preservedCustomSlug =
          targetPage.kind === 'static'
            ? seoSettings.pageOverrides[pageKey]?.customSlug
            : targetPage.kind === 'home' || targetPage.kind === 'offer'
              ? undefined
              : requestedSlug || undefined;

        const sanitizedOverride = sanitizeSeoPageOverride(pageKey, {
          ...seoSettings.pageOverrides[pageKey],
          ...body,
          customSlug: preservedCustomSlug,
        });

        let updatedOffers = allOffers;
        // If editing an offer page's slug, update the actual offer record in DB
        if (targetPage.kind === 'offer' && targetPage.offerId && requestedSlug && requestedSlug !== targetPage.slug) {
          const now = new Date().toISOString();
          await env.DB
            .prepare('UPDATE offers SET slug = ?, updated_at = ? WHERE id = ?')
            .bind(requestedSlug, now, targetPage.offerId)
            .run();
          updatedOffers = allOffers.map((o) =>
            o.id === targetPage.offerId ? { ...o, slug: requestedSlug } : o,
          );
        }

        const nextOverrides = {
          ...seoSettings.pageOverrides,
          [pageKey]: sanitizedOverride,
        };
        const nextSeo = await saveSeoSettingsToDb(
          env.DB,
          { ...seoSettings, pageOverrides: nextOverrides },
          authUser.id,
        );
        const pages = buildAllSeoPages({ siteConfig, seoSettings: nextSeo, allOffers: updatedOffers, origin });
        const sitemap = buildDynamicSitemapXml({
          origin,
          siteConfig,
          seoSettings: nextSeo,
          allOffers: updatedOffers,
        });
        return jsonResponse({
          seoSettings: nextSeo,
          pages,
          sitemapPreview: sitemap.xml,
          sitemapUrlCount: sitemap.urlCount,
        });
      }

      // PUT 3. robots.txt
      if (method === 'PUT' && path === '/api/admin/seo/robots') {
        const body = await parseJsonBody<{ robotsTxt?: string; confirmBlockAll?: boolean }>(request);
        if (!body || typeof body.robotsTxt !== 'string') {
          return errorResponse('robots.txt content is required.');
        }
        const cleaned = body.robotsTxt.replace(/\r\n/g, '\n').slice(0, 8000);
        if (!cleaned.trim()) {
          return errorResponse('robots.txt cannot be empty. Use "Restore Default" to reset.');
        }
        const blockCheck = detectWholeSiteRobotsBlock(cleaned);
        if (blockCheck.blocked && !body.confirmBlockAll) {
          return jsonResponse(
            {
              error: blockCheck.reason || 'This rule blocks the entire site from search engines.',
              requiresConfirmation: true,
              blockReason: blockCheck.reason,
            },
            409,
          );
        }

        const { seoSettings } = await loadSeoBundle();
        const now = new Date().toISOString();
        const nextSeo = await saveSeoSettingsToDb(
          env.DB,
          { ...seoSettings, robotsTxt: cleaned, robotsTxtUpdatedAt: now },
          authUser.id,
        );
        return jsonResponse({
          seoSettings: nextSeo,
          robotsPreview: renderEffectiveRobotsTxt(nextSeo, origin),
          warning: blockCheck.blocked ? blockCheck.reason : undefined,
        });
      }

      // POST 3b. Restore default robots.txt
      if (method === 'POST' && path === '/api/admin/seo/robots/restore') {
        const { seoSettings } = await loadSeoBundle();
        const defaultTxt = buildDefaultRobotsTxt();
        const now = new Date().toISOString();
        const nextSeo = await saveSeoSettingsToDb(
          env.DB,
          { ...seoSettings, robotsTxt: defaultTxt, robotsTxtUpdatedAt: now },
          authUser.id,
        );
        return jsonResponse({
          seoSettings: nextSeo,
          robotsPreview: renderEffectiveRobotsTxt(nextSeo, origin),
        });
      }

      // POST 4. Regenerate sitemap.xml
      if (method === 'POST' && path === '/api/admin/seo/sitemap/regenerate') {
        const { siteConfig, seoSettings, allOffers } = await loadSeoBundle();
        const now = new Date().toISOString();
        const nextSeo = await saveSeoSettingsToDb(
          env.DB,
          { ...seoSettings, sitemapLastGeneratedAt: now },
          authUser.id,
        );
        const sitemap = buildDynamicSitemapXml({
          origin,
          siteConfig,
          seoSettings: nextSeo,
          allOffers,
          homeLastMod: now.slice(0, 10),
        });
        return jsonResponse({
          seoSettings: nextSeo,
          sitemapPreview: sitemap.xml,
          sitemapUrlCount: sitemap.urlCount,
          urls: sitemap.urls,
          generatedAt: now,
        });
      }

      // PUT 4b. Toggle includeInSitemap for a page
      if (method === 'PUT' && path === '/api/admin/seo/sitemap/page') {
        const body = await parseJsonBody<{ pageKey?: string; includeInSitemap?: boolean }>(request);
        const pageKey = (body?.pageKey ?? '').trim();
        if (!pageKey || typeof body?.includeInSitemap !== 'boolean') {
          return errorResponse('Valid pageKey and includeInSitemap boolean are required.');
        }
        const { siteConfig, seoSettings, allOffers } = await loadSeoBundle();
        const currentOv = seoSettings.pageOverrides[pageKey] ?? { pageKey };
        const nextOverrides = {
          ...seoSettings.pageOverrides,
          [pageKey]: sanitizeSeoPageOverride(pageKey, {
            ...currentOv,
            includeInSitemap: body.includeInSitemap,
          }),
        };
        const now = new Date().toISOString();
        const nextSeo = await saveSeoSettingsToDb(
          env.DB,
          { ...seoSettings, pageOverrides: nextOverrides, sitemapLastGeneratedAt: now },
          authUser.id,
        );
        const pages = buildAllSeoPages({ siteConfig, seoSettings: nextSeo, allOffers, origin });
        const sitemap = buildDynamicSitemapXml({
          origin,
          siteConfig,
          seoSettings: nextSeo,
          allOffers,
          homeLastMod: now.slice(0, 10),
        });
        return jsonResponse({
          seoSettings: nextSeo,
          pages,
          sitemapPreview: sitemap.xml,
          sitemapUrlCount: sitemap.urlCount,
        });
      }

      // 5. 301 Redirects CRUD
      if (method === 'GET' && path === '/api/admin/seo/redirects') {
        const redirects = await loadSeoRedirectsFromDb(env.DB, false);
        return jsonResponse({ redirects });
      }

      if (method === 'POST' && path === '/api/admin/seo/redirects') {
        const body = await parseJsonBody<{
          sourcePath?: string;
          destinationUrl?: string;
          active?: boolean;
        }>(request);
        if (!body) return errorResponse('Invalid redirect payload.');

        const existing = await loadSeoRedirectsFromDb(env.DB, false);
        const active = body.active !== false;
        const check = validateRedirectNoLoop(
          {
            sourcePath: body.sourcePath || '',
            destinationUrl: body.destinationUrl || '',
            active,
          },
          existing,
          origin,
        );
        if (!check.ok) {
          return errorResponse(check.error || 'Invalid redirect rule.', 400);
        }

        const sourcePath = normalizeRedirectPath(body.sourcePath || '');
        const destinationUrl = sanitizeRedirectDestination(body.destinationUrl || '');
        const id = makeId('redir');
        const now = new Date().toISOString();

        await env.DB
          .prepare(
            `INSERT INTO seo_redirects (id, source_path, destination_url, status_code, active, hit_count, created_at, updated_at)
             VALUES (?, ?, ?, 301, ?, 0, ?, ?)`,
          )
          .bind(id, sourcePath, destinationUrl, active ? 1 : 0, now, now)
          .run();

        const redirects = await loadSeoRedirectsFromDb(env.DB, false);
        return jsonResponse(
          {
            redirect: redirects.find((r) => r.id === id),
            redirects,
            warning: check.warning,
          },
          201,
        );
      }

      if (method === 'PUT' && path.startsWith('/api/admin/seo/redirects/')) {
        const id = path.slice('/api/admin/seo/redirects/'.length);
        if (!id || !BLUEPRINT_LIMITS.idRegex.test(id)) {
          return errorResponse('Invalid redirect ID.');
        }
        const body = await parseJsonBody<{
          sourcePath?: string;
          destinationUrl?: string;
          active?: boolean;
        }>(request);
        if (!body) return errorResponse('Invalid redirect payload.');

        const existing = await loadSeoRedirectsFromDb(env.DB, false);
        const target = existing.find((r) => r.id === id);
        if (!target) return errorResponse('Redirect not found.', 404);

        const nextSource = body.sourcePath ?? target.sourcePath;
        const nextDest = body.destinationUrl ?? target.destinationUrl;
        const nextActive = typeof body.active === 'boolean' ? body.active : target.active;
        const check = validateRedirectNoLoop(
          { id, sourcePath: nextSource, destinationUrl: nextDest, active: nextActive },
          existing,
          origin,
        );
        if (!check.ok) {
          return errorResponse(check.error || 'Invalid redirect rule.', 400);
        }

        const sourcePath = normalizeRedirectPath(nextSource);
        const destinationUrl = sanitizeRedirectDestination(nextDest);
        const now = new Date().toISOString();

        await env.DB
          .prepare(
            `UPDATE seo_redirects SET source_path = ?, destination_url = ?, status_code = 301, active = ?, updated_at = ?
             WHERE id = ?`,
          )
          .bind(sourcePath, destinationUrl, nextActive ? 1 : 0, now, id)
          .run();

        const redirects = await loadSeoRedirectsFromDb(env.DB, false);
        return jsonResponse({
          redirect: redirects.find((r) => r.id === id),
          redirects,
          warning: check.warning,
        });
      }

      if (method === 'DELETE' && path.startsWith('/api/admin/seo/redirects/')) {
        const id = path.slice('/api/admin/seo/redirects/'.length);
        if (!id || !BLUEPRINT_LIMITS.idRegex.test(id)) {
          return errorResponse('Invalid redirect ID.');
        }
        await env.DB.prepare('DELETE FROM seo_redirects WHERE id = ?').bind(id).run();
        const redirects = await loadSeoRedirectsFromDb(env.DB, false);
        return jsonResponse({ deleted: id, redirects });
      }

      // PUT 6. Verification & Tracking
      if (method === 'PUT' && path === '/api/admin/seo/tracking') {
        const body = await parseJsonBody<{
          googleSiteVerification?: string;
          googleAnalyticsId?: string;
        }>(request);
        if (!body) return errorResponse('Invalid tracking payload.');

        const rawGa = (body.googleAnalyticsId ?? '').trim();
        if (!isValidGaMeasurementId(rawGa)) {
          return errorResponse(
            'Google Analytics ID must be a valid GA4 Measurement ID (e.g. G-XXXXXXXXXX) or Universal Analytics ID (UA-XXXXXX-X).',
          );
        }
        const googleSiteVerification = sanitizeGoogleVerificationCode(body.googleSiteVerification);
        const googleAnalyticsId = sanitizeGaMeasurementId(rawGa);

        const { seoSettings } = await loadSeoBundle();
        const nextSeo = await saveSeoSettingsToDb(
          env.DB,
          { ...seoSettings, googleSiteVerification, googleAnalyticsId },
          authUser.id,
        );
        const nextSiteConfig = await syncSiteConfigFields({ googleSiteVerification });
        return jsonResponse({ seoSettings: nextSeo, siteConfig: nextSiteConfig });
      }

      // PUT 7. Schema (Structured Data)
      if (method === 'PUT' && path === '/api/admin/seo/schema') {
        const body = await parseJsonBody<Partial<SeoSchemaConfig>>(request);
        if (!body) return errorResponse('Invalid structured data payload.');

        const validation = validateSeoSchema(body);
        if (!validation.ok) {
          const firstErr = Object.values(validation.errors)[0] || 'Structured data validation failed.';
          return jsonResponse({ error: firstErr, fieldErrors: validation.errors }, 400);
        }

        const { seoSettings } = await loadSeoBundle();
        const nextSeo = await saveSeoSettingsToDb(
          env.DB,
          { ...seoSettings, schema: validation.sanitized },
          authUser.id,
        );
        return jsonResponse({ seoSettings: nextSeo });
      }

      // GET 8. SEO Health Audit
      if (method === 'GET' && path === '/api/admin/seo/health') {
        const { siteConfig, seoSettings, allOffers, redirects } = await loadSeoBundle();
        const health = runSeoHealthAudit({ siteConfig, seoSettings, allOffers, redirects, origin });
        return jsonResponse({ health });
      }
    }

    // AI Offer Content Generation (Server-side Gemini, ChatGPT OpenAI, Grok xAI, or Claude Anthropic)
    if (method === 'POST' && path === '/api/admin/offers/generate') {
      type RequestedAiProvider = 'auto' | 'gemini' | 'openai' | 'grok' | 'claude';
      type ResolvedAiProvider = 'gemini' | 'openai' | 'grok' | 'claude';

      const body = await parseJsonBody<{
        name?: string;
        brand?: string;
        amount?: string;
        category?: string;
        url?: string;
        provider?: string;
        instructions?: string;
      }>(request);
      if (!body) return errorResponse('Invalid request payload.');

      const rawName = typeof body.name === 'string' ? body.name.trim().slice(0, BLUEPRINT_LIMITS.offerNameMax) : '';
      if (rawName.length < 2) {
        return errorResponse('Please enter an offer name first so AI can generate the listing details.', 400);
      }

      const rawProvider = typeof body.provider === 'string' ? body.provider.trim().toLowerCase() : 'auto';
      const normalizedProvider = rawProvider === 'chatgpt' ? 'openai' : rawProvider;
      const requestedProvider: RequestedAiProvider =
        normalizedProvider === 'gemini' ||
        normalizedProvider === 'openai' ||
        normalizedProvider === 'grok' ||
        normalizedProvider === 'claude'
          ? normalizedProvider
          : 'auto';

      const geminiKeys = resolveGeminiApiKeys(env);
      const openaiApiKey = env.OPENAI_API_KEY?.trim() || env.CHATGPT_API_KEY?.trim() || '';
      const grokApiKey = env.GROK_API_KEY?.trim() || env.XAI_API_KEY?.trim() || '';
      const claudeApiKey = env.CLAUDE_API_KEY?.trim() || env.ANTHROPIC_API_KEY?.trim() || '';

      const providerQueue: ResolvedAiProvider[] = [];
      if (requestedProvider === 'gemini') {
        if (geminiKeys.length === 0) {
          return errorResponse(
            'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY (or GEMINI_API_KEY_1, GEMINI_API_KEY_2, ... / GEMINI_API_KEYS) in Cloudflare Variables & Secrets or your server environment.',
            503,
          );
        }
        providerQueue.push('gemini');
      } else if (requestedProvider === 'openai') {
        if (!openaiApiKey) {
          return errorResponse(
            'OPENAI_API_KEY (or CHATGPT_API_KEY) is not configured on the server. Add it in Cloudflare Variables & Secrets or your server environment.',
            503,
          );
        }
        providerQueue.push('openai');
      } else if (requestedProvider === 'grok') {
        if (!grokApiKey) {
          return errorResponse(
            'GROK_API_KEY (or XAI_API_KEY) is not configured on the server. Add it in Cloudflare Variables & Secrets or your server environment.',
            503,
          );
        }
        providerQueue.push('grok');
      } else if (requestedProvider === 'claude') {
        if (!claudeApiKey) {
          return errorResponse(
            'CLAUDE_API_KEY (or ANTHROPIC_API_KEY) is not configured on the server. Add it in Cloudflare Variables & Secrets or your server environment.',
            503,
          );
        }
        providerQueue.push('claude');
      } else {
        if (geminiKeys.length > 0) providerQueue.push('gemini');
        if (openaiApiKey) providerQueue.push('openai');
        if (grokApiKey) providerQueue.push('grok');
        if (claudeApiKey) providerQueue.push('claude');
      }

      if (providerQueue.length === 0) {
        return errorResponse(
          'No AI provider key is configured on the server. Add GEMINI_API_KEY (or GEMINI_API_KEY_1..N / GEMINI_API_KEYS), OPENAI_API_KEY, GROK_API_KEY, or CLAUDE_API_KEY in Cloudflare Variables & Secrets or your server environment.',
          503,
        );
      }

      const hintBrand = typeof body.brand === 'string' ? body.brand.trim().slice(0, BLUEPRINT_LIMITS.offerBrandMax) : '';
      const hintAmount = typeof body.amount === 'string' ? body.amount.trim().slice(0, BLUEPRINT_LIMITS.offerAmountMax) : '';
      const hintCategory = typeof body.category === 'string' ? body.category.trim().slice(0, BLUEPRINT_LIMITS.offerCategoryMax) : '';
      const hintUrl = typeof body.url === 'string' ? body.url.trim().slice(0, BLUEPRINT_LIMITS.urlMax) : '';
      const customInstructions =
        typeof body.instructions === 'string' ? body.instructions.trim().slice(0, 1200) : '';

      const validCategoryLabels = OFFER_CATEGORIES.map((c) => c.label);

      const systemInstruction = [
        'You are a senior consumer-finance & promotional editorial writer for Reward Radar US, an independent informational directory covering verified US gift card offers, cash reward promotions, and free US consumer reward campaigns.',
        'Generate realistic, trustworthy, human-sounding, Google Search & Ads policy-compliant copy so readers immediately trust the page and search engines never classify it as spam or deceptive clickbait.',
        'STRICT POLICY RULES:',
        '- NEVER use hype, scammy, or spammy phrases such as: "free money", "instant win", "guaranteed payout", "100% legit", "get rich", "hack", "trick", "unlimited", "act now", "hurry", "no catch", "everyone wins", excessive exclamation marks, or ALL-CAPS shouting.',
        customInstructions
          ? '- When CUSTOM ADMIN INSTRUCTIONS are provided in the prompt, follow them as your top-priority guidance for angle, tone, target keywords, claim steps, eligibility notes, and specific details across all generated fields—while keeping valid JSON structure and avoiding illegal/deceptive guarantees.'
          : '- Accurately describe the standard 3-step US reward claim flow used on this website: (1) click the action button to open the external offer link, (2) answer the short sponsor survey / information steps and submit a valid email address at the end, and (3) selected entrants are contacted via that submitted email address to receive their gift card or reward.',
        '- Be transparent that fulfillment is handled by the participating sponsor for eligible US residents aged 18+, typically limited to one entry per household, and that Reward Radar US is an independent informational directory not affiliated with trademark owners.',
        '- Choose the single best matching category strictly from: Cash Rewards, Gift Cards, Unclaimed Funds, Streaming & Entertainment.',
        '- Keep all strings concise, natural US English, and within their character limits.',
      ].join('\n');

      const promptParts = [
        `Offer Name / Seed Topic: "${rawName}"`,
        hintBrand ? `Brand Hint: "${hintBrand}"` : '',
        hintAmount ? `Reward Value Hint: "${hintAmount}"` : '',
        hintCategory ? `Category Hint: "${hintCategory}"` : '',
        hintUrl && /^https?:\/\/[^/]+/i.test(hintUrl) && !hintUrl.includes('example.com') ? `Destination URL Context: "${hintUrl}"` : '',
        customInstructions
          ? `\nCUSTOM ADMIN INSTRUCTIONS (FOLLOW CLOSELY ACROSS ALL FIELDS):\n"""\n${customInstructions}\n"""`
          : '',
        '',
        'Generate complete, cohesive offer listing fields for this US reward landing page.',
        customInstructions
          ? 'For "howItWorks", provide 3 steps separated by newline (\\n) in "Step Title: Step description" format tailored to the custom instructions (or the standard claim flow if steps were not specified).'
          : 'For "howItWorks", provide exactly 3 steps separated by newline (\\n) in "Step Title: Step description" format:\n1. Opening the offer link using the action button\n2. Completing the short survey questions and submitting a valid email address at the end\n3. Selection notification and gift card or reward delivery via email',
        'For "metaDescription", keep it strictly between 140 and 158 characters.',
      ].filter(Boolean);

      const parseAiJsonObject = (rawText: string): Record<string, unknown> => {
        const stripped = rawText
          .trim()
          .replace(/^```(?:json)?\s*/i, '')
          .replace(/```$/i, '')
          .trim();
        const firstBrace = stripped.indexOf('{');
        const lastBrace = stripped.lastIndexOf('}');
        const candidate = firstBrace >= 0 && lastBrace > firstBrace ? stripped.slice(firstBrace, lastBrace + 1) : stripped;
        const parsed = JSON.parse(candidate) as unknown;
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          throw new Error('AI response was not a JSON object.');
        }
        return parsed as Record<string, unknown>;
      };

      const jsonSchemaInstructions = [
        'Return ONLY a valid JSON object (no markdown fences or commentary) with these exact string keys:',
        '{',
        '  "name": "Clean, trustworthy editorial H1 landing headline (max 85 chars)",',
        '  "brand": "Featured US brand or program name (max 40 chars)",',
        '  "amount": "Stated reward value, e.g. $500 or Free Trial (max 24 chars)",',
        '  "category": "Exact match from: Cash Rewards | Gift Cards | Unclaimed Funds | Streaming & Entertainment",',
        '  "desc": "Clear 1-2 sentence lead description summarizing the US reward program and survey/email entry flow (120-230 chars)",',
        '  "buttonText": "Calm, clear action button label like Open $500 Offer Link or Continue to Offer (max 32 chars)",',
        '  "badgeText": "Short editorial caption like Editorially reviewed US listing (max 34 chars)",',
        '  "metaDescription": "SEO Google snippet meta description (strictly 140-158 chars)",',
        '  "details": "Two concise, informative paragraphs (350-700 chars total) explaining the promotional offer, sponsor survey review, and email contact delivery",',
        '  "howItWorks": "Exactly 3 newline-separated lines in Title: Description format explaining (1) open offer link, (2) complete short survey and submit email, (3) selected entrants contacted via email",',
        '  "eligibility": "Clear US residency (50 states & DC), 18+ age requirement, and valid email requirement (120-260 chars)",',
        '  "terms": "Transparent terms covering one entry per household, sponsor selection rules, and independent directory disclaimer (180-360 chars)",',
        '  "verifiedSource": "Offer destination label such as External Partner Portal or External Partner Campaign Page (max 60 chars)"',
        '}',
      ].join('\n');

      let rawJsonText = '';
      let usedProvider: ResolvedAiProvider | null = null;
      let usedGeminiKeySlot: number | undefined;
      let lastErrorStatus = 502;
      let lastErrorMessage = 'Failed to generate offer content with AI.';

      for (const candidateProvider of providerQueue) {
        if (candidateProvider === 'gemini') {
          const orderedGeminiKeys = orderGeminiKeysForAttempt(geminiKeys);
          for (const candidateKey of orderedGeminiKeys) {
            try {
              const ai = new GoogleGenAI({
                apiKey: candidateKey.key,
                httpOptions: {
                  headers: {
                    'User-Agent': 'aistudio-build',
                  },
                },
              });

              const response = await ai.models.generateContent({
                model: 'gemini-4-hydrogen',
                contents: promptParts.join('\n'),
                config: {
                  systemInstruction,
                  responseMimeType: 'application/json',
                  responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                      name: {
                        type: Type.STRING,
                        description: 'Clean, trustworthy editorial H1 landing headline (max 85 chars, no spam words or exclamation marks).',
                      },
                      brand: {
                        type: Type.STRING,
                        description: 'Featured US brand or program name (max 40 chars).',
                      },
                      amount: {
                        type: Type.STRING,
                        description: 'Stated reward value, e.g. "$500", "$100", or "Free Trial" (max 24 chars).',
                      },
                      category: {
                        type: Type.STRING,
                        description: 'Exact category from: Cash Rewards, Gift Cards, Unclaimed Funds, Streaming & Entertainment.',
                      },
                      desc: {
                        type: Type.STRING,
                        description: 'Clear 1-2 sentence lead description summarizing the US reward program and survey/email entry flow (120-230 chars).',
                      },
                      buttonText: {
                        type: Type.STRING,
                        description: 'Calm, clear action button label like "Open $500 Offer Link" or "Continue to Offer" (max 32 chars).',
                      },
                      badgeText: {
                        type: Type.STRING,
                        description: 'Short editorial caption like "Editorially reviewed US listing" (max 34 chars).',
                      },
                      metaDescription: {
                        type: Type.STRING,
                        description: 'SEO Google snippet meta description (strictly 140-158 chars).',
                      },
                      details: {
                        type: Type.STRING,
                        description: 'Two concise, informative paragraphs (350-700 chars total) explaining the promotional offer, sponsor survey review, and email contact delivery.',
                      },
                      howItWorks: {
                        type: Type.STRING,
                        description: 'Exactly 3 newline-separated lines in "Title: Description" format explaining (1) open offer link, (2) complete short survey and submit email, (3) selected entrants contacted via email.',
                      },
                      eligibility: {
                        type: Type.STRING,
                        description: 'Clear US residency (50 states & DC), 18+ age requirement, and valid email requirement (120-260 chars).',
                      },
                      terms: {
                        type: Type.STRING,
                        description: 'Transparent terms covering one entry per household, sponsor selection rules, and independent directory disclaimer (180-360 chars).',
                      },
                      verifiedSource: {
                        type: Type.STRING,
                        description: 'Offer destination label such as "External Partner Portal" or "External Partner Campaign Page" (max 60 chars).',
                      },
                    },
                    required: [
                      'name',
                      'brand',
                      'amount',
                      'category',
                      'desc',
                      'buttonText',
                      'badgeText',
                      'metaDescription',
                      'details',
                      'howItWorks',
                      'eligibility',
                      'terms',
                      'verifiedSource',
                    ],
                  },
                },
              });

              const candidateText = (response.text ?? '').trim();
              if (!candidateText) {
                lastErrorStatus = 502;
                lastErrorMessage = 'Gemini returned an empty response.';
                continue;
              }

              geminiKeyCooldowns.delete(candidateKey.fp);
              rawJsonText = candidateText;
              usedProvider = 'gemini';
              usedGeminiKeySlot = candidateKey.slot;
              break;
            } catch (err) {
              const classified = classifyGeminiFailure(err);
              const now = Date.now();
              if (classified.reason === 'rate_limit') {
                geminiKeyCooldowns.set(candidateKey.fp, {
                  reason: 'rate_limit',
                  until: now + GEMINI_RATE_LIMIT_COOLDOWN_MS,
                });
                lastErrorStatus = 429;
                lastErrorMessage =
                  geminiKeys.length > 1
                    ? `Rate limit reached across all ${geminiKeys.length} configured Gemini API keys. Please wait a moment and try again.`
                    : 'Gemini API rate limit reached. Please wait a moment and try generating again.';
              } else if (classified.reason === 'invalid') {
                geminiKeyCooldowns.set(candidateKey.fp, {
                  reason: 'invalid',
                  until: now + GEMINI_INVALID_KEY_COOLDOWN_MS,
                });
                lastErrorStatus = 403;
                lastErrorMessage =
                  geminiKeys.length > 1
                    ? `All ${geminiKeys.length} configured Gemini API keys were rejected or inactive. Please check your secrets in Cloudflare Variables & Secrets.`
                    : 'The configured GEMINI_API_KEY was rejected. Please check your secret in Cloudflare Variables & Secrets or your server environment.';
              } else if (classified.reason === 'transient') {
                geminiKeyCooldowns.set(candidateKey.fp, {
                  reason: 'transient',
                  until: now + GEMINI_TRANSIENT_COOLDOWN_MS,
                });
                lastErrorStatus = 503;
                lastErrorMessage = `Gemini service is temporarily unavailable: ${classified.message}`;
              } else {
                lastErrorStatus = classified.status;
                lastErrorMessage = `Gemini generation failed: ${classified.message}`;
                console.warn(`Gemini key #${candidateKey.slot}/${geminiKeys.length} failed (${classified.reason}):`, classified.message);
                break;
              }

              console.warn(
                `Gemini key #${candidateKey.slot}/${geminiKeys.length} failed (${classified.reason}); attempting next key if available.`,
              );
            }
          }

          if (usedProvider) {
            break;
          }
        } else if (candidateProvider === 'openai') {
          try {
            const openaiModel = env.OPENAI_MODEL?.trim() || 'gpt-5-mini';
            const openaiRes = await fetch('https://api.openai.com/v1/chat/completions', {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${openaiApiKey}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                model: openaiModel,
                response_format: { type: 'json_object' },
                messages: [
                  { role: 'system', content: systemInstruction },
                  { role: 'user', content: `${promptParts.join('\n')}\n\n${jsonSchemaInstructions}` },
                ],
              }),
            });

            if (!openaiRes.ok) {
              const errText = await openaiRes.text().catch(() => '');
              if (openaiRes.status === 401 || openaiRes.status === 403) {
                lastErrorStatus = 403;
                lastErrorMessage =
                  'The configured OPENAI_API_KEY was rejected by OpenAI. Please check your key in Cloudflare Variables & Secrets or your server environment.';
              } else if (openaiRes.status === 429) {
                lastErrorStatus = 429;
                lastErrorMessage = 'OpenAI API rate limit reached. Please wait a moment and try again.';
              } else {
                lastErrorStatus = 502;
                lastErrorMessage = `ChatGPT (OpenAI) error (${openaiRes.status}): ${errText.slice(0, 220) || 'Request failed.'}`;
              }
              continue;
            }

            const openaiJson = (await openaiRes.json()) as {
              choices?: Array<{ message?: { content?: string } }>;
            };
            const candidateText = (openaiJson.choices?.[0]?.message?.content ?? '').trim();
            if (!candidateText) {
              lastErrorStatus = 502;
              lastErrorMessage = 'OpenAI returned an empty response. Please try again.';
              continue;
            }
            rawJsonText = candidateText;
            usedProvider = 'openai';
            break;
          } catch (err) {
            lastErrorStatus = 502;
            lastErrorMessage = `OpenAI request failed: ${err instanceof Error ? err.message : String(err)}`;
          }
        } else if (candidateProvider === 'grok') {
          try {
            const grokModel = env.GROK_MODEL?.trim() || 'grok-4.7';
            const grokRes = await fetch('https://api.x.ai/v1/chat/completions', {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${grokApiKey}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                model: grokModel,
                response_format: { type: 'json_object' },
                messages: [
                  { role: 'system', content: systemInstruction },
                  { role: 'user', content: `${promptParts.join('\n')}\n\n${jsonSchemaInstructions}` },
                ],
              }),
            });

            if (!grokRes.ok) {
              const errText = await grokRes.text().catch(() => '');
              if (grokRes.status === 401 || grokRes.status === 403) {
                lastErrorStatus = 403;
                lastErrorMessage =
                  'The configured GROK_API_KEY was rejected by xAI. Please check your key in Cloudflare Variables & Secrets or your server environment.';
              } else if (grokRes.status === 429) {
                lastErrorStatus = 429;
                lastErrorMessage = 'Grok API rate limit reached. Please wait a moment and try again.';
              } else {
                lastErrorStatus = 502;
                lastErrorMessage = `Grok AI error (${grokRes.status}): ${errText.slice(0, 220) || 'Request failed.'}`;
              }
              continue;
            }

            const grokJson = (await grokRes.json()) as {
              choices?: Array<{ message?: { content?: string } }>;
            };
            const candidateText = (grokJson.choices?.[0]?.message?.content ?? '').trim();
            if (!candidateText) {
              lastErrorStatus = 502;
              lastErrorMessage = 'Grok AI returned an empty response. Please try again.';
              continue;
            }
            rawJsonText = candidateText;
            usedProvider = 'grok';
            break;
          } catch (err) {
            lastErrorStatus = 502;
            lastErrorMessage = `Grok AI request failed: ${err instanceof Error ? err.message : String(err)}`;
          }
        } else {
          try {
            const claudeModel = env.CLAUDE_MODEL?.trim() || 'claude-sonnet-5-5';
            const claudeRes = await fetch('https://api.anthropic.com/v1/messages', {
              method: 'POST',
              headers: {
                'x-api-key': claudeApiKey,
                'anthropic-version': '2023-06-01',
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                model: claudeModel,
                max_tokens: 1400,
                system: systemInstruction,
                messages: [
                  {
                    role: 'user',
                    content: `${promptParts.join('\n')}\n\n${jsonSchemaInstructions}`,
                  },
                ],
              }),
            });

            if (!claudeRes.ok) {
              const errText = await claudeRes.text().catch(() => '');
              if (claudeRes.status === 401 || claudeRes.status === 403) {
                lastErrorStatus = 403;
                lastErrorMessage =
                  'The configured CLAUDE_API_KEY was rejected by Anthropic. Please check your key in Cloudflare Variables & Secrets or your server environment.';
              } else if (claudeRes.status === 429) {
                lastErrorStatus = 429;
                lastErrorMessage = 'Claude API rate limit reached. Please wait a moment and try again.';
              } else {
                lastErrorStatus = 502;
                lastErrorMessage = `Claude AI error (${claudeRes.status}): ${errText.slice(0, 220) || 'Request failed.'}`;
              }
              continue;
            }

            const claudeJson = (await claudeRes.json()) as {
              content?: Array<{ type?: string; text?: string }>;
            };
            const candidateText = (claudeJson.content?.find((part) => part.type === 'text')?.text ?? '').trim();
            if (!candidateText) {
              lastErrorStatus = 502;
              lastErrorMessage = 'Claude AI returned an empty response. Please try again.';
              continue;
            }
            rawJsonText = candidateText;
            usedProvider = 'claude';
            break;
          } catch (err) {
            lastErrorStatus = 502;
            lastErrorMessage = `Claude AI request failed: ${err instanceof Error ? err.message : String(err)}`;
          }
        }
      }

      if (!usedProvider || !rawJsonText) {
        return errorResponse(lastErrorMessage, lastErrorStatus);
      }

      let parsed: Record<string, unknown>;
      try {
        parsed = parseAiJsonObject(rawJsonText);
      } catch {
        return errorResponse('AI response could not be parsed as structured offer data. Please try again.', 502);
      }

      const rawCategory = typeof parsed.category === 'string' ? parsed.category.trim().toLowerCase() : '';
      const matchedCategory =
        validCategoryLabels.find((label) => label.toLowerCase() === rawCategory) ||
        (hintCategory && validCategoryLabels.find((label) => label.toLowerCase() === hintCategory.toLowerCase())) ||
        DEFAULT_OFFER_CATEGORY;

      const cleanHowItWorks = String(parsed.howItWorks ?? '')
        .split('\n')
        .map((line) => line.trim().replace(/^\d+[.)]\s*/, '').replace(/^[-*•]\s*/, ''))
        .filter(Boolean)
        .slice(0, 4)
        .join('\n');

      const sanitizedSuggestion = sanitizeOfferServer({
        name: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name : rawName,
        brand: typeof parsed.brand === 'string' && parsed.brand.trim() ? parsed.brand : hintBrand || 'Partner Brand',
        amount: typeof parsed.amount === 'string' && parsed.amount.trim() ? parsed.amount : hintAmount || '$100',
        category: matchedCategory,
        desc: typeof parsed.desc === 'string' ? parsed.desc : '',
        buttonText: typeof parsed.buttonText === 'string' ? parsed.buttonText : '',
        badgeText: typeof parsed.badgeText === 'string' ? parsed.badgeText : 'Editorially reviewed US listing',
        metaDescription: typeof parsed.metaDescription === 'string' ? parsed.metaDescription : '',
        details: typeof parsed.details === 'string' ? parsed.details : '',
        howItWorks: cleanHowItWorks,
        eligibility: typeof parsed.eligibility === 'string' ? parsed.eligibility : '',
        terms: typeof parsed.terms === 'string' ? parsed.terms : '',
        verifiedSource: typeof parsed.verifiedSource === 'string' ? parsed.verifiedSource : 'External Partner Portal',
        url: hintUrl || 'https://example.com',
        active: true,
        sortOrder: 100,
      });

      return jsonResponse({
        providerUsed: usedProvider,
        ...(usedProvider === 'gemini' && usedGeminiKeySlot
          ? { geminiKeySlot: usedGeminiKeySlot, geminiTotalKeys: geminiKeys.length }
          : {}),
        suggestion: {
          name: sanitizedSuggestion.name,
          brand: sanitizedSuggestion.brand,
          amount: sanitizedSuggestion.amount,
          category: sanitizedSuggestion.category,
          desc: sanitizedSuggestion.desc,
          buttonText: sanitizedSuggestion.buttonText,
          badgeText: sanitizedSuggestion.badgeText,
          metaDescription: sanitizedSuggestion.metaDescription,
          details: sanitizedSuggestion.details,
          howItWorks: sanitizedSuggestion.howItWorks,
          eligibility: sanitizedSuggestion.eligibility,
          terms: sanitizedSuggestion.terms,
          verifiedSource: sanitizedSuggestion.verifiedSource,
        },
      });
    }

    // Live Ping Test for all configured AI API keys (Gemini slots + optional OpenAI/Grok/Claude)
    if (method === 'POST' && path === '/api/admin/ai/ping') {
      type PingProviderFilter = 'all' | 'gemini' | 'openai' | 'grok' | 'claude';
      type PingKeyStatus = 'ok' | 'rate_limited' | 'invalid' | 'error';

      interface PingResultItem {
        id: string;
        provider: 'gemini' | 'openai' | 'grok' | 'claude';
        label: string;
        envName: string;
        maskedKey: string;
        status: PingKeyStatus;
        httpStatus: number;
        latencyMs: number;
        cooldownActive: boolean;
        message: string;
      }

      const body = await parseJsonBody<{ provider?: string }>(request).catch(() => null);
      const rawFilter = typeof body?.provider === 'string' ? body.provider.trim().toLowerCase() : 'all';
      const filter: PingProviderFilter =
        rawFilter === 'gemini' ||
        rawFilter === 'openai' ||
        rawFilter === 'grok' ||
        rawFilter === 'claude'
          ? rawFilter
          : 'all';

      const geminiEntries = resolveGeminiApiKeyEntries(env);
      const openaiApiKey = env.OPENAI_API_KEY?.trim() || env.CHATGPT_API_KEY?.trim() || '';
      const openaiEnvName = env.OPENAI_API_KEY?.trim() ? 'OPENAI_API_KEY' : 'CHATGPT_API_KEY';
      const grokApiKey = env.GROK_API_KEY?.trim() || env.XAI_API_KEY?.trim() || '';
      const grokEnvName = env.GROK_API_KEY?.trim() ? 'GROK_API_KEY' : 'XAI_API_KEY';
      const claudeApiKey = env.CLAUDE_API_KEY?.trim() || env.ANTHROPIC_API_KEY?.trim() || '';
      const claudeEnvName = env.CLAUDE_API_KEY?.trim() ? 'CLAUDE_API_KEY' : 'ANTHROPIC_API_KEY';

      const tasks: Array<Promise<PingResultItem>> = [];

      if (filter === 'all' || filter === 'gemini') {
        for (const entry of geminiEntries) {
          tasks.push(
            (async (): Promise<PingResultItem> => {
              const started = Date.now();
              const fp = fingerprintApiKey(entry.key);
              const existingCooldown = geminiKeyCooldowns.get(fp);
              const hadCooldown = Boolean(existingCooldown && existingCooldown.until > started);

              try {
                const ai = new GoogleGenAI({
                  apiKey: entry.key,
                  httpOptions: {
                    headers: {
                      'User-Agent': 'aistudio-build',
                    },
                  },
                });
                const response = await ai.models.generateContent({
                  model: 'gemini-4-hydrogen',
                  contents: 'Reply with OK',
                  config: {
                    maxOutputTokens: 8,
                    temperature: 0,
                  },
                });
                const latencyMs = Math.max(1, Date.now() - started);
                const text = (response.text ?? '').trim();
                geminiKeyCooldowns.delete(fp);
                return {
                  id: `gemini-${entry.slot}`,
                  provider: 'gemini',
                  label: `Gemini Key #${entry.slot}`,
                  envName: entry.envName,
                  maskedKey: maskApiKey(entry.key),
                  status: 'ok',
                  httpStatus: 200,
                  latencyMs,
                  cooldownActive: false,
                  message: text
                    ? 'Working — valid key & quota available.'
                    : 'Connected — key accepted (empty ping reply).',
                };
              } catch (err) {
                const latencyMs = Math.max(1, Date.now() - started);
                const classified = classifyGeminiFailure(err);
                const now = Date.now();

                if (classified.reason === 'rate_limit') {
                  geminiKeyCooldowns.set(fp, {
                    reason: 'rate_limit',
                    until: now + GEMINI_RATE_LIMIT_COOLDOWN_MS,
                  });
                  return {
                    id: `gemini-${entry.slot}`,
                    provider: 'gemini',
                    label: `Gemini Key #${entry.slot}`,
                    envName: entry.envName,
                    maskedKey: maskApiKey(entry.key),
                    status: 'rate_limited',
                    httpStatus: 429,
                    latencyMs,
                    cooldownActive: true,
                    message: 'Rate limit or daily quota reached (429).',
                  };
                }

                if (classified.reason === 'invalid') {
                  geminiKeyCooldowns.set(fp, {
                    reason: 'invalid',
                    until: now + GEMINI_INVALID_KEY_COOLDOWN_MS,
                  });
                  return {
                    id: `gemini-${entry.slot}`,
                    provider: 'gemini',
                    label: `Gemini Key #${entry.slot}`,
                    envName: entry.envName,
                    maskedKey: maskApiKey(entry.key),
                    status: 'invalid',
                    httpStatus: classified.status,
                    latencyMs,
                    cooldownActive: true,
                    message: 'Key rejected or permission denied (401/403). Check secret value.',
                  };
                }

                return {
                  id: `gemini-${entry.slot}`,
                  provider: 'gemini',
                  label: `Gemini Key #${entry.slot}`,
                  envName: entry.envName,
                  maskedKey: maskApiKey(entry.key),
                  status: 'error',
                  httpStatus: classified.status,
                  latencyMs,
                  cooldownActive: hadCooldown,
                  message: classified.message.slice(0, 180),
                };
              }
            })(),
          );
        }
      }

      if ((filter === 'all' || filter === 'openai') && openaiApiKey) {
        tasks.push(
          (async (): Promise<PingResultItem> => {
            const started = Date.now();
            try {
              const openaiModel = env.OPENAI_MODEL?.trim() || 'gpt-5-mini';
              const res = await fetch('https://api.openai.com/v1/chat/completions', {
                method: 'POST',
                headers: {
                  Authorization: `Bearer ${openaiApiKey}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  model: openaiModel,
                  max_completion_tokens: 8,
                  messages: [{ role: 'user', content: 'Reply OK' }],
                }),
              });
              const latencyMs = Math.max(1, Date.now() - started);
              if (res.ok) {
                return {
                  id: 'openai-1',
                  provider: 'openai',
                  label: 'ChatGPT (OpenAI)',
                  envName: openaiEnvName,
                  maskedKey: maskApiKey(openaiApiKey),
                  status: 'ok',
                  httpStatus: res.status,
                  latencyMs,
                  cooldownActive: false,
                  message: `Working (${openaiModel}) — valid key & quota available.`,
                };
              }
              if (res.status === 429) {
                return {
                  id: 'openai-1',
                  provider: 'openai',
                  label: 'ChatGPT (OpenAI)',
                  envName: openaiEnvName,
                  maskedKey: maskApiKey(openaiApiKey),
                  status: 'rate_limited',
                  httpStatus: 429,
                  latencyMs,
                  cooldownActive: false,
                  message: 'OpenAI rate limit or billing quota reached (429).',
                };
              }
              if (res.status === 401 || res.status === 403) {
                return {
                  id: 'openai-1',
                  provider: 'openai',
                  label: 'ChatGPT (OpenAI)',
                  envName: openaiEnvName,
                  maskedKey: maskApiKey(openaiApiKey),
                  status: 'invalid',
                  httpStatus: res.status,
                  latencyMs,
                  cooldownActive: false,
                  message: 'OpenAI API key rejected (401/403).',
                };
              }
              const errText = await res.text().catch(() => '');
              return {
                id: 'openai-1',
                provider: 'openai',
                label: 'ChatGPT (OpenAI)',
                envName: openaiEnvName,
                maskedKey: maskApiKey(openaiApiKey),
                status: 'error',
                httpStatus: res.status,
                latencyMs,
                cooldownActive: false,
                message: errText.slice(0, 160) || `HTTP ${res.status}`,
              };
            } catch (err) {
              return {
                id: 'openai-1',
                provider: 'openai',
                label: 'ChatGPT (OpenAI)',
                envName: openaiEnvName,
                maskedKey: maskApiKey(openaiApiKey),
                status: 'error',
                httpStatus: 502,
                latencyMs: Math.max(1, Date.now() - started),
                cooldownActive: false,
                message: err instanceof Error ? err.message.slice(0, 160) : 'Network error',
              };
            }
          })(),
        );
      }

      if ((filter === 'all' || filter === 'grok') && grokApiKey) {
        tasks.push(
          (async (): Promise<PingResultItem> => {
            const started = Date.now();
            try {
              const grokModel = env.GROK_MODEL?.trim() || 'grok-4.7';
              const res = await fetch('https://api.x.ai/v1/chat/completions', {
                method: 'POST',
                headers: {
                  Authorization: `Bearer ${grokApiKey}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  model: grokModel,
                  max_tokens: 8,
                  messages: [{ role: 'user', content: 'Reply OK' }],
                }),
              });
              const latencyMs = Math.max(1, Date.now() - started);
              if (res.ok) {
                return {
                  id: 'grok-1',
                  provider: 'grok',
                  label: 'Grok AI (xAI)',
                  envName: grokEnvName,
                  maskedKey: maskApiKey(grokApiKey),
                  status: 'ok',
                  httpStatus: res.status,
                  latencyMs,
                  cooldownActive: false,
                  message: `Working (${grokModel}) — valid key & quota available.`,
                };
              }
              if (res.status === 429) {
                return {
                  id: 'grok-1',
                  provider: 'grok',
                  label: 'Grok AI (xAI)',
                  envName: grokEnvName,
                  maskedKey: maskApiKey(grokApiKey),
                  status: 'rate_limited',
                  httpStatus: 429,
                  latencyMs,
                  cooldownActive: false,
                  message: 'Grok rate limit reached (429).',
                };
              }
              if (res.status === 401 || res.status === 403) {
                return {
                  id: 'grok-1',
                  provider: 'grok',
                  label: 'Grok AI (xAI)',
                  envName: grokEnvName,
                  maskedKey: maskApiKey(grokApiKey),
                  status: 'invalid',
                  httpStatus: res.status,
                  latencyMs,
                  cooldownActive: false,
                  message: 'Grok API key rejected (401/403).',
                };
              }
              const errText = await res.text().catch(() => '');
              return {
                id: 'grok-1',
                provider: 'grok',
                label: 'Grok AI (xAI)',
                envName: grokEnvName,
                maskedKey: maskApiKey(grokApiKey),
                status: 'error',
                httpStatus: res.status,
                latencyMs,
                cooldownActive: false,
                message: errText.slice(0, 160) || `HTTP ${res.status}`,
              };
            } catch (err) {
              return {
                id: 'grok-1',
                provider: 'grok',
                label: 'Grok AI (xAI)',
                envName: grokEnvName,
                maskedKey: maskApiKey(grokApiKey),
                status: 'error',
                httpStatus: 502,
                latencyMs: Math.max(1, Date.now() - started),
                cooldownActive: false,
                message: err instanceof Error ? err.message.slice(0, 160) : 'Network error',
              };
            }
          })(),
        );
      }

      if ((filter === 'all' || filter === 'claude') && claudeApiKey) {
        tasks.push(
          (async (): Promise<PingResultItem> => {
            const started = Date.now();
            try {
              const claudeModel = env.CLAUDE_MODEL?.trim() || 'claude-sonnet-5-5';
              const res = await fetch('https://api.anthropic.com/v1/messages', {
                method: 'POST',
                headers: {
                  'x-api-key': claudeApiKey,
                  'anthropic-version': '2023-06-01',
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  model: claudeModel,
                  max_tokens: 8,
                  messages: [{ role: 'user', content: 'Reply OK' }],
                }),
              });
              const latencyMs = Math.max(1, Date.now() - started);
              if (res.ok) {
                return {
                  id: 'claude-1',
                  provider: 'claude',
                  label: 'Claude AI (Anthropic)',
                  envName: claudeEnvName,
                  maskedKey: maskApiKey(claudeApiKey),
                  status: 'ok',
                  httpStatus: res.status,
                  latencyMs,
                  cooldownActive: false,
                  message: `Working (${claudeModel}) — valid key & quota available.`,
                };
              }
              if (res.status === 429) {
                return {
                  id: 'claude-1',
                  provider: 'claude',
                  label: 'Claude AI (Anthropic)',
                  envName: claudeEnvName,
                  maskedKey: maskApiKey(claudeApiKey),
                  status: 'rate_limited',
                  httpStatus: 429,
                  latencyMs,
                  cooldownActive: false,
                  message: 'Claude rate limit reached (429).',
                };
              }
              if (res.status === 401 || res.status === 403) {
                return {
                  id: 'claude-1',
                  provider: 'claude',
                  label: 'Claude AI (Anthropic)',
                  envName: claudeEnvName,
                  maskedKey: maskApiKey(claudeApiKey),
                  status: 'invalid',
                  httpStatus: res.status,
                  latencyMs,
                  cooldownActive: false,
                  message: 'Claude API key rejected (401/403).',
                };
              }
              const errText = await res.text().catch(() => '');
              return {
                id: 'claude-1',
                provider: 'claude',
                label: 'Claude AI (Anthropic)',
                envName: claudeEnvName,
                maskedKey: maskApiKey(claudeApiKey),
                status: 'error',
                httpStatus: res.status,
                latencyMs,
                cooldownActive: false,
                message: errText.slice(0, 160) || `HTTP ${res.status}`,
              };
            } catch (err) {
              return {
                id: 'claude-1',
                provider: 'claude',
                label: 'Claude AI (Anthropic)',
                envName: claudeEnvName,
                maskedKey: maskApiKey(claudeApiKey),
                status: 'error',
                httpStatus: 502,
                latencyMs: Math.max(1, Date.now() - started),
                cooldownActive: false,
                message: err instanceof Error ? err.message.slice(0, 160) : 'Network error',
              };
            }
          })(),
        );
      }

      const results = await Promise.all(tasks);
      const summary = {
        totalConfigured: results.length,
        working: results.filter((r) => r.status === 'ok').length,
        rateLimited: results.filter((r) => r.status === 'rate_limited').length,
        invalid: results.filter((r) => r.status === 'invalid').length,
        error: results.filter((r) => r.status === 'error').length,
        geminiTotal: results.filter((r) => r.provider === 'gemini').length,
        geminiWorking: results.filter((r) => r.provider === 'gemini' && r.status === 'ok').length,
      };

      return jsonResponse({
        checkedAt: new Date().toISOString(),
        summary,
        results,
      });
    }

    // Batch Reorder Offers (Manual Top/Bottom/Drag ordering)
    if (method === 'PUT' && path === '/api/admin/offers/reorder') {
      const body = await parseJsonBody<{ orderedIds?: unknown }>(request);
      const rawIds = Array.isArray(body?.orderedIds) ? body.orderedIds : null;
      if (!rawIds || rawIds.length === 0) {
        return errorResponse('Please provide an ordered list of offer IDs.');
      }

      const requestedIds: string[] = [];
      const seenRequested = new Set<string>();
      for (const candidate of rawIds.slice(0, 200)) {
        if (typeof candidate !== 'string') continue;
        const cleanId = candidate.trim();
        if (!cleanId || !BLUEPRINT_LIMITS.idRegex.test(cleanId) || seenRequested.has(cleanId)) {
          continue;
        }
        seenRequested.add(cleanId);
        requestedIds.push(cleanId);
      }

      if (requestedIds.length === 0) {
        return errorResponse('No valid offer IDs provided for reordering.');
      }

      const existingRows = await env.DB
        .prepare('SELECT id FROM offers ORDER BY sort_order ASC, created_at ASC LIMIT 200')
        .all<{ id: string }>();
      const existingIds = (existingRows.results ?? []).map((row) => row.id);
      const existingSet = new Set(existingIds);

      const finalIds = requestedIds.filter((id) => existingSet.has(id));
      const finalSet = new Set(finalIds);
      for (const id of existingIds) {
        if (!finalSet.has(id)) {
          finalSet.add(id);
          finalIds.push(id);
        }
      }

      if (finalIds.length === 0) {
        return errorResponse('No matching offers found to reorder.', 404);
      }

      const now = new Date().toISOString();
      const statements = finalIds.map((id, idx) =>
        env.DB
          .prepare('UPDATE offers SET sort_order = ?, updated_at = ? WHERE id = ?')
          .bind(idx + 1, now, id),
      );

      await env.DB.batch(statements);
      return jsonResponse({ ok: true, orderedIds: finalIds });
    }

    // Offers CRUD
    if ((method === 'POST' && path === '/api/admin/offers') || (method === 'PUT' && path.startsWith('/api/admin/offers/'))) {
      const body = await parseJsonBody<Partial<OfferItem>>(request);
      if (!body) return errorResponse('Invalid offer payload.');

      let pathId = '';
      if (path.startsWith('/api/admin/offers/')) {
        try {
          pathId = decodeURIComponent(path.slice('/api/admin/offers/'.length));
        } catch {
          return errorResponse('Invalid offer ID.');
        }
        if (!BLUEPRINT_LIMITS.idRegex.test(pathId)) return errorResponse('Invalid offer ID.');
      }
      const id = normalizeId(pathId || body.id, 'offer');
      const sanitized = sanitizeOfferServer(body);
      const now = new Date().toISOString();

      await env.DB
        .prepare(
          `INSERT INTO offers (
             id, name, brand, url, amount, color, image, desc, claimed, badge_text, button_text, slug,
             category, meta_description, details, eligibility, how_it_works, terms, verified_source, last_verified_at,
             active, sort_order, created_at, updated_at
           )
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             name = excluded.name,
             brand = excluded.brand,
             url = excluded.url,
             amount = excluded.amount,
             color = excluded.color,
             image = excluded.image,
             desc = excluded.desc,
             claimed = excluded.claimed,
             badge_text = excluded.badge_text,
             button_text = excluded.button_text,
             slug = excluded.slug,
             category = excluded.category,
             meta_description = excluded.meta_description,
             details = excluded.details,
             eligibility = excluded.eligibility,
             how_it_works = excluded.how_it_works,
             terms = excluded.terms,
             verified_source = excluded.verified_source,
             last_verified_at = excluded.last_verified_at,
             active = excluded.active,
             sort_order = excluded.sort_order,
             updated_at = excluded.updated_at`,
        )
        .bind(
          id,
          sanitized.name,
          sanitized.brand,
          sanitized.url,
          sanitized.amount,
          sanitized.color,
          sanitized.image,
          sanitized.desc,
          sanitized.claimed,
          sanitized.badgeText,
          sanitized.buttonText,
          sanitized.slug,
          sanitized.category,
          sanitized.metaDescription,
          sanitized.details,
          sanitized.eligibility,
          sanitized.howItWorks,
          sanitized.terms,
          sanitized.verifiedSource,
          sanitized.lastVerifiedAt,
          sanitized.active ? 1 : 0,
          sanitized.sortOrder,
          now,
          now,
        )
        .run();

      return jsonResponse({ offer: { ...sanitized, id } });
    }

    if (method === 'DELETE' && path.startsWith('/api/admin/offers/')) {
      let id = '';
      try {
        id = decodeURIComponent(path.slice('/api/admin/offers/'.length));
      } catch {
        return errorResponse('Invalid offer ID.');
      }
      if (!BLUEPRINT_LIMITS.idRegex.test(id)) return errorResponse('Invalid offer ID.');
      await env.DB.prepare('DELETE FROM offers WHERE id = ?').bind(id).run();
      return jsonResponse({ deleted: id });
    }

    // Winners CRUD
    if ((method === 'POST' && path === '/api/admin/winners') || (method === 'PUT' && path.startsWith('/api/admin/winners/'))) {
      const body = await parseJsonBody<Partial<WinnerItem>>(request);
      if (!body) return errorResponse('Invalid winner payload.');

      let pathId = '';
      if (path.startsWith('/api/admin/winners/')) {
        try {
          pathId = decodeURIComponent(path.slice('/api/admin/winners/'.length));
        } catch {
          return errorResponse('Invalid winner ID.');
        }
        if (!BLUEPRINT_LIMITS.idRegex.test(pathId)) return errorResponse('Invalid winner ID.');
      }
      const id = normalizeId(pathId || body.id, 'win');
      const sanitized = sanitizeWinnerServer(body);
      const now = new Date().toISOString();

      await env.DB
        .prepare(
          `INSERT INTO winners (id, name, location, item, status, avatar_url, sort_order, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             name = excluded.name,
             location = excluded.location,
             item = excluded.item,
             status = excluded.status,
             avatar_url = excluded.avatar_url,
             sort_order = excluded.sort_order,
             updated_at = excluded.updated_at`,
        )
        .bind(
          id,
          sanitized.name,
          sanitized.location,
          sanitized.item,
          sanitized.status,
          sanitized.avatarUrl,
          sanitized.sortOrder,
          now,
          now,
        )
        .run();

      return jsonResponse({ winner: { ...sanitized, id } });
    }

    if (method === 'DELETE' && path.startsWith('/api/admin/winners/')) {
      let id = '';
      try {
        id = decodeURIComponent(path.slice('/api/admin/winners/'.length));
      } catch {
        return errorResponse('Invalid winner ID.');
      }
      if (!BLUEPRINT_LIMITS.idRegex.test(id)) return errorResponse('Invalid winner ID.');
      await env.DB.prepare('DELETE FROM winners WHERE id = ?').bind(id).run();
      return jsonResponse({ deleted: id });
    }

    // Reviews Admin CRUD
    if ((method === 'POST' && path === '/api/admin/reviews') || (method === 'PUT' && path.startsWith('/api/admin/reviews/'))) {
      const body = await parseJsonBody<Partial<ReviewItem>>(request);
      if (!body) return errorResponse('Invalid review payload.');

      let pathId = '';
      if (path.startsWith('/api/admin/reviews/')) {
        try {
          pathId = decodeURIComponent(path.slice('/api/admin/reviews/'.length));
        } catch {
          return errorResponse('Invalid review ID.');
        }
        if (!BLUEPRINT_LIMITS.idRegex.test(pathId)) return errorResponse('Invalid review ID.');
      }
      const id = normalizeId(pathId || body.id, 'rev');
      const sanitized = sanitizeReviewServer(body, authUser.id);
      const now = new Date().toISOString();

      await env.DB
        .prepare(
          `INSERT INTO reviews (id, name, city, comment, rating, approved, author_id, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             name = excluded.name,
             city = excluded.city,
             comment = excluded.comment,
             rating = excluded.rating,
             approved = excluded.approved,
             updated_at = excluded.updated_at`,
        )
        .bind(
          id,
          sanitized.name,
          sanitized.city,
          sanitized.comment,
          sanitized.rating,
          sanitized.approved ? 1 : 0,
          sanitized.authorId,
          now,
          now,
        )
        .run();

      return jsonResponse({ review: { ...sanitized, id } });
    }

    if (method === 'DELETE' && path.startsWith('/api/admin/reviews/')) {
      let id = '';
      try {
        id = decodeURIComponent(path.slice('/api/admin/reviews/'.length));
      } catch {
        return errorResponse('Invalid review ID.');
      }
      if (!BLUEPRINT_LIMITS.idRegex.test(id)) return errorResponse('Invalid review ID.');
      await env.DB.prepare('DELETE FROM reviews WHERE id = ?').bind(id).run();
      return jsonResponse({ deleted: id });
    }

    // FAQs CRUD
    if ((method === 'POST' && path === '/api/admin/faqs') || (method === 'PUT' && path.startsWith('/api/admin/faqs/'))) {
      const body = await parseJsonBody<Partial<FaqItem>>(request);
      if (!body) return errorResponse('Invalid FAQ payload.');

      let pathId = '';
      if (path.startsWith('/api/admin/faqs/')) {
        try {
          pathId = decodeURIComponent(path.slice('/api/admin/faqs/'.length));
        } catch {
          return errorResponse('Invalid FAQ ID.');
        }
        if (!BLUEPRINT_LIMITS.idRegex.test(pathId)) return errorResponse('Invalid FAQ ID.');
      }
      const id = normalizeId(pathId || body.id, 'faq');
      const sanitized = sanitizeFaqServer(body);
      const now = new Date().toISOString();

      await env.DB
        .prepare(
          `INSERT INTO faqs (id, question, answer, active, sort_order, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             question = excluded.question,
             answer = excluded.answer,
             active = excluded.active,
             sort_order = excluded.sort_order,
             updated_at = excluded.updated_at`,
        )
        .bind(
          id,
          sanitized.question,
          sanitized.answer,
          sanitized.active ? 1 : 0,
          sanitized.sortOrder,
          now,
          now,
        )
        .run();

      return jsonResponse({ faq: { ...sanitized, id } });
    }

    if (method === 'DELETE' && path.startsWith('/api/admin/faqs/')) {
      let id = '';
      try {
        id = decodeURIComponent(path.slice('/api/admin/faqs/'.length));
      } catch {
        return errorResponse('Invalid FAQ ID.');
      }
      if (!BLUEPRINT_LIMITS.idRegex.test(id)) return errorResponse('Invalid FAQ ID.');
      await env.DB.prepare('DELETE FROM faqs WHERE id = ?').bind(id).run();
      return jsonResponse({ deleted: id });
    }

    // Grant Admin by Email
    if (method === 'POST' && path === '/api/admin/users/grant-admin') {
      const body = await parseJsonBody<{ email?: string }>(request);
      const email = (body?.email ?? '').trim().toLowerCase();
      if (!isValidEmail(email)) {
        return errorResponse('Please enter a valid user email address.');
      }

      const targetUser = await env.DB
        .prepare('SELECT id, email, display_name, role FROM users WHERE email = ?')
        .bind(email)
        .first<{ id: string; email: string; display_name: string; role: string }>();

      if (!targetUser) {
        return errorResponse('No registered account found with that email. Have them register first, then grant admin access.', 404);
      }

      const now = new Date().toISOString();
      await env.DB
        .prepare('UPDATE users SET role = ?, updated_at = ? WHERE id = ?')
        .bind('admin', now, targetUser.id)
        .run();

      return jsonResponse({
        promoted: {
          id: targetUser.id,
          email: targetUser.email,
          displayName: targetUser.display_name,
          role: 'admin',
        },
      });
    }

    // Seed / Sync Snapshot to D1
    if (method === 'POST' && path === '/api/admin/seed') {
      const body = await parseJsonBody<{
        siteConfig?: SiteConfig;
        offers?: OfferItem[];
        winners?: WinnerItem[];
        reviews?: ReviewItem[];
        faqs?: FaqItem[];
      }>(request);

      const now = new Date().toISOString();
      const nextConfig = body?.siteConfig
        ? sanitizeSiteConfigServer(body.siteConfig, true)
        : DEFAULT_SEED_SITE_CONFIG;
      const nextOffers = (Array.isArray(body?.offers) && body.offers.length > 0 ? body.offers : DEFAULT_SEED_OFFERS).slice(0, 50);
      const nextWinners = (Array.isArray(body?.winners) && body.winners.length > 0 ? body.winners : DEFAULT_SEED_WINNERS).slice(0, 50);
      const nextReviews = (Array.isArray(body?.reviews) && body.reviews.length > 0 ? body.reviews : DEFAULT_SEED_REVIEWS).slice(0, 50);
      const nextFaqs = (Array.isArray(body?.faqs) && body.faqs.length > 0 ? body.faqs : DEFAULT_SEED_FAQS).slice(0, 50);

      const statements: D1PreparedStatement[] = [
        env.DB
          .prepare(
            `INSERT INTO site_config (id, config_json, updated_at, updated_by)
             VALUES (?, ?, ?, ?)
             ON CONFLICT(id) DO UPDATE SET config_json = excluded.config_json, updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
          )
          .bind('main', JSON.stringify(nextConfig), now, authUser.id),
      ];

      for (const offer of nextOffers) {
        const id = normalizeId(offer.id, 'offer');
        const s = sanitizeOfferServer(offer);
        statements.push(
          env.DB
            .prepare(
              `INSERT INTO offers (
                 id, name, brand, url, amount, color, image, desc, claimed, badge_text, button_text, slug,
                 category, meta_description, details, eligibility, how_it_works, terms, verified_source, last_verified_at,
                 active, sort_order, created_at, updated_at
               )
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
               ON CONFLICT(id) DO UPDATE SET
                 name = excluded.name, brand = excluded.brand, url = excluded.url, amount = excluded.amount,
                 color = excluded.color, image = excluded.image, desc = excluded.desc, claimed = excluded.claimed,
                 badge_text = excluded.badge_text, button_text = excluded.button_text, slug = excluded.slug,
                 category = excluded.category, meta_description = excluded.meta_description, details = excluded.details,
                 eligibility = excluded.eligibility, how_it_works = excluded.how_it_works, terms = excluded.terms,
                 verified_source = excluded.verified_source, last_verified_at = excluded.last_verified_at,
                 active = excluded.active, sort_order = excluded.sort_order, updated_at = excluded.updated_at`,
            )
            .bind(
              id,
              s.name,
              s.brand,
              s.url,
              s.amount,
              s.color,
              s.image,
              s.desc,
              s.claimed,
              s.badgeText,
              s.buttonText,
              s.slug,
              s.category,
              s.metaDescription,
              s.details,
              s.eligibility,
              s.howItWorks,
              s.terms,
              s.verifiedSource,
              s.lastVerifiedAt,
              s.active ? 1 : 0,
              s.sortOrder,
              now,
              now,
            ),
        );
      }

      for (const winner of nextWinners) {
        const id = normalizeId(winner.id, 'win');
        const s = sanitizeWinnerServer(winner);
        statements.push(
          env.DB
            .prepare(
              `INSERT INTO winners (id, name, location, item, status, avatar_url, sort_order, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
               ON CONFLICT(id) DO UPDATE SET
                 name = excluded.name, location = excluded.location, item = excluded.item,
                 status = excluded.status, avatar_url = excluded.avatar_url, sort_order = excluded.sort_order,
                 updated_at = excluded.updated_at`,
            )
            .bind(id, s.name, s.location, s.item, s.status, s.avatarUrl, s.sortOrder, now, now),
        );
      }

      for (const rev of nextReviews) {
        const id = normalizeId(rev.id, 'rev');
        const s = sanitizeReviewServer(rev, rev.authorId || authUser.id);
        statements.push(
          env.DB
            .prepare(
              `INSERT INTO reviews (id, name, city, comment, rating, approved, author_id, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
               ON CONFLICT(id) DO UPDATE SET
                 name = excluded.name, city = excluded.city, comment = excluded.comment,
                 rating = excluded.rating, approved = excluded.approved, updated_at = excluded.updated_at`,
            )
            .bind(id, s.name, s.city, s.comment, s.rating, s.approved ? 1 : 0, s.authorId, now, now),
        );
      }

      for (const faq of nextFaqs) {
        const id = normalizeId(faq.id, 'faq');
        const s = sanitizeFaqServer(faq);
        statements.push(
          env.DB
            .prepare(
              `INSERT INTO faqs (id, question, answer, active, sort_order, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?)
               ON CONFLICT(id) DO UPDATE SET
                 question = excluded.question, answer = excluded.answer, active = excluded.active,
                 sort_order = excluded.sort_order, updated_at = excluded.updated_at`,
            )
            .bind(id, s.question, s.answer, s.active ? 1 : 0, s.sortOrder, now, now),
        );
      }

      await env.DB.batch(statements);
      return jsonResponse({ ok: true });
    }
  }

  return errorResponse('API endpoint not found.', 404);
}
