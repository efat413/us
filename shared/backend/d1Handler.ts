import { GoogleGenAI, Type } from '@google/genai';
import {
  BLUEPRINT_LIMITS,
  DEFAULT_OFFER_CATEGORY,
  buildOfferMetaDescription,
  buildOfferMetaTitle,
  buildOfferSlugMaps,
  buildSeoKeywords,
  getActiveCategories,
  getCategoryBySlug,
  getCategorySlug,
  sanitizeFaq,
  sanitizeOffer,
  sanitizeOfferFaqs,
  sanitizeReview,
  sanitizeSiteConfig,
  sanitizeWinner,
  slugifyOfferTitle,
  type FaqItem,
  type OfferItem,
  type OfferSeoSuggestion,
  type OfferWorkflowStatus,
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

export class PreviewIsolationError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode = 503) {
    super(message);
    this.name = 'PreviewIsolationError';
    this.statusCode = statusCode;
  }
}

export interface R2ObjectLike {
  body?: ReadableStream<Uint8Array> | null;
  arrayBuffer(): Promise<ArrayBuffer>;
  httpMetadata?: { contentType?: string };
}

export interface R2BucketLike {
  get(key: string): Promise<R2ObjectLike | null>;
  put(
    key: string,
    value: ArrayBuffer | ArrayBufferView | string | Blob,
    options?: { httpMetadata?: { contentType?: string } },
  ): Promise<unknown>;
  delete?(key: string): Promise<void>;
}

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
  APP_ENV?: 'production' | 'preview' | string;
  DB?: D1DatabaseLike;
  PREVIEW_DB?: D1DatabaseLike;
  MEDIA_BUCKET?: R2BucketLike;
  PREVIEW_MEDIA_BUCKET?: R2BucketLike;
  DB_MODE?: 'cloudflare-d1' | 'local-sqlite';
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

function isD1DatabaseLike(candidate: unknown): candidate is D1DatabaseLike {
  if (!candidate || typeof candidate !== 'object') return false;
  const obj = candidate as Partial<D1DatabaseLike>;
  return typeof obj.prepare === 'function' && typeof obj.batch === 'function';
}

function isR2BucketLike(candidate: unknown): candidate is R2BucketLike {
  if (!candidate || typeof candidate !== 'object') return false;
  const obj = candidate as Partial<R2BucketLike>;
  return typeof obj.get === 'function' && typeof obj.put === 'function';
}

export function isPreviewAppEnv(env?: EnvBindings): boolean {
  return env?.APP_ENV?.trim().toLowerCase() === 'preview';
}

export function isPreviewRoutePath(pathname: string): boolean {
  const clean = pathname.replace(/\/+$/, '') || '/';
  return clean === '/preview' || clean.startsWith('/preview/');
}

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

function sanitizeMimeType(raw: unknown, fallback = 'application/octet-stream'): string {
  const cleaned = sanitizeHeaderValue(raw);
  if (!cleaned) return fallback;
  return cleaned;
}

function sanitizeHeadersRecord(
  extraHeaders?: Record<string, string | undefined>,
): Record<string, string> {
  const out: Record<string, string> = {};
  if (!extraHeaders) return out;
  for (const [key, value] of Object.entries(extraHeaders)) {
    if (value === undefined || value === null) continue;
    const cleanKey = key.trim();
    if (!HEADER_NAME_REGEX.test(cleanKey)) continue;
    const cleanVal = sanitizeHeaderValue(value);
    if (!cleanVal) continue;
    out[cleanKey] = cleanVal;
  }
  return out;
}

function toD1RestParams(values: unknown[]): Array<string | number | null> {
  return values.map((v) => {
    if (v === undefined || v === null) return null;
    if (typeof v === 'string') return v;
    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    if (typeof v === 'boolean') return v ? 1 : 0;
    if (typeof v === 'bigint') return Number.isSafeInteger(Number(v)) ? Number(v) : String(v);
    return String(v);
  });
}

export function createRemoteCloudflareD1Adapter(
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
      body: JSON.stringify({ sql, params: toD1RestParams(params) }),
    });

    const rawText = await response.text();
    let payload: {
      success?: boolean;
      errors?: Array<{ message?: string }>;
      result?: Array<D1Result<T>>;
    } | null = null;
    try {
      payload = JSON.parse(rawText) as {
        success?: boolean;
        errors?: Array<{ message?: string }>;
        result?: Array<D1Result<T>>;
      };
    } catch {
      throw new Error(
        `Cloudflare D1 API returned non-JSON response (HTTP ${response.status}): ${rawText.slice(0, 180)}`,
      );
    }

    const firstResult = payload?.result?.[0];
    if (!response.ok || !payload?.success || !firstResult || firstResult.success === false) {
      const msg = payload?.errors?.[0]?.message || `Cloudflare D1 API error (${response.status})`;
      throw new Error(msg);
    }
    return firstResult;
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
  const accountId = sanitizeHeaderValue(env.CLOUDFLARE_ACCOUNT_ID).replace(/\s+/g, '');
  const apiToken = sanitizeSecretToken(env.CLOUDFLARE_API_TOKEN);
  const prodDatabaseId = sanitizeHeaderValue(env.CLOUDFLARE_D1_DATABASE_ID).replace(/\s+/g, '');
  const previewDatabaseId = sanitizeHeaderValue(env.CLOUDFLARE_PREVIEW_D1_DATABASE_ID).replace(/\s+/g, '');

  let resolvedDb = isD1DatabaseLike(env.DB) ? env.DB : undefined;
  let resolvedPreviewDb = isD1DatabaseLike(env.PREVIEW_DB) ? env.PREVIEW_DB : undefined;
  let resolvedMode = env.DB_MODE;

  if (!resolvedDb && accountId && apiToken && prodDatabaseId) {
    const cacheKey = `prod:${accountId}:${prodDatabaseId}:${apiToken}`;
    let adapter = remoteD1AdapterCache.get(cacheKey);
    if (!adapter) {
      adapter = createRemoteCloudflareD1Adapter(accountId, apiToken, prodDatabaseId);
      remoteD1AdapterCache.set(cacheKey, adapter);
    }
    resolvedDb = adapter;
    resolvedMode = 'cloudflare-d1';
  }

  if (
    !resolvedPreviewDb &&
    accountId &&
    apiToken &&
    previewDatabaseId &&
    previewDatabaseId !== prodDatabaseId
  ) {
    const cacheKey = `preview:${accountId}:${previewDatabaseId}:${apiToken}`;
    let adapter = remoteD1AdapterCache.get(cacheKey);
    if (!adapter) {
      adapter = createRemoteCloudflareD1Adapter(accountId, apiToken, previewDatabaseId);
      remoteD1AdapterCache.set(cacheKey, adapter);
    }
    resolvedPreviewDb = adapter;
    resolvedMode = 'cloudflare-d1';
  }

  // Single-D1 mode: when not running in an isolated APP_ENV=preview deployment and no separate
  // PREVIEW_DB is configured, use the primary DB so admin edits sync directly with Cloudflare D1.
  if (!resolvedPreviewDb && resolvedDb && !isPreviewAppEnv(env)) {
    resolvedPreviewDb = resolvedDb;
  }

  return {
    ...env,
    DB: resolvedDb,
    PREVIEW_DB: resolvedPreviewDb,
    DB_MODE: resolvedMode,
  };
}

export function getPreviewDbOrThrow(rawEnv?: EnvBindings): D1DatabaseLike {
  const env = withResolvedDatabase(rawEnv);
  if (!isD1DatabaseLike(env.PREVIEW_DB)) {
    throw new PreviewIsolationError(
      'Preview database binding "PREVIEW_DB" (or CLOUDFLARE_PREVIEW_D1_DATABASE_ID) is not configured. Refusing to fall back to Production D1.',
      503,
    );
  }
  if (isPreviewAppEnv(env)) {
    if (env.DB && env.PREVIEW_DB === env.DB) {
      throw new PreviewIsolationError(
        'Preview database binding "PREVIEW_DB" must be isolated from Production "DB".',
        500,
      );
    }
    const prodId = env.CLOUDFLARE_D1_DATABASE_ID?.trim();
    const prevId = env.CLOUDFLARE_PREVIEW_D1_DATABASE_ID?.trim();
    if (prodId && (!prevId || prevId === prodId)) {
      throw new PreviewIsolationError(
        'CLOUDFLARE_PREVIEW_D1_DATABASE_ID must be configured and distinct from CLOUDFLARE_D1_DATABASE_ID.',
        503,
      );
    }
  }
  return env.PREVIEW_DB;
}

function getPreviewMediaBucketOrNullOrThrow(env: EnvBindings): R2BucketLike | null {
  const hasProdBucket = isR2BucketLike(env.MEDIA_BUCKET);
  const hasPreviewBucket = isR2BucketLike(env.PREVIEW_MEDIA_BUCKET);
  if (hasProdBucket && !hasPreviewBucket) {
    throw new PreviewIsolationError(
      'Preview media storage binding "PREVIEW_MEDIA_BUCKET" is missing. Refusing to fall back to Production "MEDIA_BUCKET".',
      503,
    );
  }
  if (hasProdBucket && hasPreviewBucket && env.MEDIA_BUCKET === env.PREVIEW_MEDIA_BUCKET) {
    throw new PreviewIsolationError(
      'Preview media storage binding "PREVIEW_MEDIA_BUCKET" must be isolated from Production "MEDIA_BUCKET".',
      500,
    );
  }
  return hasPreviewBucket ? env.PREVIEW_MEDIA_BUCKET! : null;
}

function getProdMediaBucketOrNull(env: EnvBindings): R2BucketLike | null {
  return isR2BucketLike(env.MEDIA_BUCKET) ? env.MEDIA_BUCKET : null;
}

function getAuthDb(env: EnvBindings): D1DatabaseLike | null {
  if (isPreviewAppEnv(env)) {
    return getPreviewDbOrThrow(env);
  }
  if (isD1DatabaseLike(env.DB)) {
    return env.DB;
  }
  if (isD1DatabaseLike(env.PREVIEW_DB)) {
    return env.PREVIEW_DB;
  }
  return null;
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
  seo_title?: string;
  primary_keyword?: string;
  secondary_keywords?: string;
  h1_heading?: string;
  seo_intro?: string;
  detailed_content?: string;
  offer_details?: string;
  faqs?: string;
  verification_source?: string;
  last_verified_date?: string;
  featured_image?: string;
  image_alt?: string;
  active: number;
  sort_order: number;
  replacement_slug?: string;
  workflow_status?: string;
  published_at?: string;
  published_by?: string;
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
const bootstrappedPreviewDbs = new WeakSet<object>();
const bootstrappingPreviewDbs = new WeakMap<object, Promise<void>>();

async function getAuthSecret(env: EnvBindings): Promise<string> {
  const configured = env.AUTH_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }

  const secretDb = getAuthDb(env);
  if (secretDb) {
    const cached = persistedSecretByDb.get(secretDb);
    if (cached) {
      return cached;
    }

    try {
      await ensureInitialized(secretDb);
      const existing = await secretDb
        .prepare('SELECT value FROM app_secrets WHERE key = ? LIMIT 1')
        .bind('auth_secret')
        .first<{ value: string }>();

      if (existing?.value && existing.value.length >= 32) {
        persistedSecretByDb.set(secretDb, existing.value);
        return existing.value;
      }

      const bytes = new Uint8Array(32);
      crypto.getRandomValues(bytes);
      const generated = bytesToHex(bytes);
      const now = new Date().toISOString();

      await secretDb
        .prepare('INSERT OR IGNORE INTO app_secrets (key, value, updated_at) VALUES (?, ?, ?)')
        .bind('auth_secret', generated, now)
        .run();

      const stored = await secretDb
        .prepare('SELECT value FROM app_secrets WHERE key = ? LIMIT 1')
        .bind('auth_secret')
        .first<{ value: string }>();

      const finalSecret = stored?.value && stored.value.length >= 32 ? stored.value : generated;
      persistedSecretByDb.set(secretDb, finalSecret);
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

function jsonResponse(
  data: unknown,
  status = 200,
  extraHeaders?: Record<string, string | undefined>,
): Response {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store, no-cache, must-revalidate',
    Pragma: 'no-cache',
    Expires: '0',
    ...sanitizeHeadersRecord(extraHeaders),
  };
  return new Response(JSON.stringify(data), {
    status,
    headers,
  });
}

function errorResponse(
  message: string,
  status = 400,
  extraHeaders?: Record<string, string>,
): Response {
  return jsonResponse({ error: message }, status, extraHeaders);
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
  return String(text ?? '')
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

  const cleanResendKey = sanitizeSecretToken(params.apiKey);
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cleanResendKey}`,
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
  if (/^https?:\/\/.+/i.test(trimmed)) {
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
  const safeImage = sanitizeSafeMediaUrl(raw.image, BLUEPRINT_LIMITS.imageUrlMax);
  const safeFeatured = sanitizeSafeMediaUrl(raw.featuredImage, BLUEPRINT_LIMITS.imageUrlMax);
  const clean = sanitizeOffer({
    name: String(raw.name ?? ''),
    brand: String(raw.brand ?? ''),
    url: String(raw.url ?? 'https://example.com'),
    amount: String(raw.amount ?? '$100'),
    color: String(raw.color ?? '#002868'),
    image: safeImage || safeFeatured,
    desc: String(raw.desc ?? ''),
    claimed: String(raw.claimed ?? ''),
    badgeText: String(raw.badgeText ?? ''),
    buttonText: String(raw.buttonText ?? ''),
    slug: String(raw.slug ?? ''),
    seoTitle: String(raw.seoTitle ?? ''),
    category: String(raw.category ?? DEFAULT_OFFER_CATEGORY),
    metaDescription: String(raw.metaDescription ?? ''),
    primaryKeyword: String(raw.primaryKeyword ?? ''),
    secondaryKeywords: String(raw.secondaryKeywords ?? ''),
    h1Heading: String(raw.h1Heading ?? ''),
    seoIntro: String(raw.seoIntro ?? ''),
    detailedContent: raw.detailedContent !== undefined ? String(raw.detailedContent) : String(raw.details ?? ''),
    offerDetails: String(raw.offerDetails ?? ''),
    details: raw.details !== undefined ? String(raw.details) : String(raw.detailedContent ?? ''),
    eligibility: String(raw.eligibility ?? ''),
    howItWorks: String(raw.howItWorks ?? ''),
    terms: String(raw.terms ?? ''),
    faqs: sanitizeOfferFaqs(raw.faqs),
    verifiedSource: String(raw.verificationSource ?? raw.verifiedSource ?? ''),
    verificationSource: String(raw.verificationSource ?? raw.verifiedSource ?? ''),
    lastVerifiedAt: String(raw.lastVerifiedDate ?? raw.lastVerifiedAt ?? ''),
    lastVerifiedDate: String(raw.lastVerifiedDate ?? raw.lastVerifiedAt ?? ''),
    featuredImage: safeFeatured || safeImage,
    imageAlt: String(raw.imageAlt ?? ''),
    active: raw.active !== undefined ? Boolean(raw.active) : true,
    sortOrder: Number(raw.sortOrder ?? 100),
    replacementSlug: String(raw.replacementSlug ?? ''),
  });
  return {
    ...clean,
    image: sanitizeSafeMediaUrl(clean.image, BLUEPRINT_LIMITS.imageUrlMax),
    featuredImage: sanitizeSafeMediaUrl(clean.featuredImage, BLUEPRINT_LIMITS.imageUrlMax),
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
             seo_title, category, meta_description, primary_keyword, secondary_keywords, h1_heading, seo_intro,
             detailed_content, offer_details, details, eligibility, how_it_works, terms, faqs,
             verified_source, verification_source, last_verified_at, last_verified_date, featured_image, image_alt,
             active, sort_order, replacement_slug, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
          offer.seoTitle ?? '',
          offer.category,
          offer.metaDescription,
          offer.primaryKeyword ?? '',
          offer.secondaryKeywords ?? '',
          offer.h1Heading || offer.name,
          offer.seoIntro ?? '',
          offer.detailedContent || offer.details,
          offer.offerDetails || offer.desc,
          offer.details,
          offer.eligibility,
          offer.howItWorks,
          offer.terms,
          JSON.stringify(offer.faqs ?? []),
          offer.verifiedSource,
          offer.verificationSource || offer.verifiedSource,
          offer.lastVerifiedAt,
          offer.lastVerifiedDate || offer.lastVerifiedAt,
          offer.featuredImage || offer.image,
          offer.imageAlt || `${offer.name} - ${offer.brand} ${offer.amount} promotional offer`,
          offer.active ? 1 : 0,
          offer.sortOrder,
          offer.replacementSlug ?? '',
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

function toStandardBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export const PREVIEW_SESSION_COOKIE = 'rr_preview_session';
export const NOINDEX_HEADER_VALUE = 'noindex, nofollow';

export function withNoIndexHeader(headers?: HeadersInit): Headers {
  const next = new Headers();
  if (headers) {
    try {
      const source = new Headers(headers);
      source.forEach((value, key) => {
        const cleanKey = key.trim();
        const cleanVal = sanitizeHeaderValue(value);
        if (HEADER_NAME_REGEX.test(cleanKey) && cleanVal) {
          try {
            next.set(cleanKey, cleanVal);
          } catch {
            // Ignore invalid header entries
          }
        }
      });
    } catch {
      // Ignore malformed HeadersInit
    }
  }
  next.set('X-Robots-Tag', NOINDEX_HEADER_VALUE);
  return next;
}

function parseCookies(request: Request): Record<string, string> {
  const header = request.headers.get('Cookie') || '';
  const out: Record<string, string> = {};
  for (const part of header.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function isSecureCookieRequest(request: Request, env: EnvBindings): boolean {
  try {
    if (new URL(request.url).protocol === 'https:') return true;
  } catch {
    // Ignore invalid URL
  }
  const forwardedProto = String(request.headers.get('x-forwarded-proto') || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  if (forwardedProto === 'https') return true;
  if (env.APP_URL?.trim().toLowerCase().startsWith('https://')) return true;
  return false;
}

export function buildPreviewSessionCookie(token: string, request: Request, env: EnvBindings): string {
  const maxAgeSec = Math.floor(TOKEN_TTL_MS / 1000);
  const secure = isSecureCookieRequest(request, env);
  const attrs = [
    `${PREVIEW_SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSec}`,
    secure ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (secure) {
    attrs.push('Secure', 'Partitioned');
  }
  return attrs.join('; ');
}

export function clearPreviewSessionCookie(request: Request, env: EnvBindings): string {
  const secure = isSecureCookieRequest(request, env);
  const attrs = [
    `${PREVIEW_SESSION_COOKIE}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    secure ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (secure) {
    attrs.push('Secure', 'Partitioned');
  }
  return attrs.join('; ');
}

async function ensureInitialized(
  db: D1DatabaseLike,
  options?: { skipDefaultSeed?: boolean },
): Promise<void> {
  if (initializedDbs.has(db)) {
    return;
  }
  const inFlight = initializingDbs.get(db);
  if (inFlight) {
    return inFlight;
  }

  const runInit = runEnsureInitialized(db, Boolean(options?.skipDefaultSeed)).finally(() => {
    initializingDbs.delete(db);
  });
  initializingDbs.set(db, runInit);
  return runInit;
}

async function runEnsureInitialized(db: D1DatabaseLike, skipDefaultSeed = false): Promise<void> {
  if (initializedDbs.has(db)) {
    return;
  }

  const expectedTables = [
    'users',
    'site_config',
    'offers',
    'winners',
    'reviews',
    'faqs',
    'password_resets',
    'media_assets',
    'app_secrets',
  ];

  const [existingTablesRes, existingOfferColsRes] = await Promise.all([
    db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all<{ name: string }>(),
    db.prepare('PRAGMA table_info(offers)').all<{ name: string }>(),
  ]);

  const existingTableNames = new Set((existingTablesRes.results ?? []).map((t) => t.name));
  const hasAllTables = expectedTables.every((t) => existingTableNames.has(t));
  const offerColumnNamesPrecheck = new Set((existingOfferColsRes.results ?? []).map((col) => col.name));

  if (
    hasAllTables &&
    offerColumnNamesPrecheck.has('replacement_slug') &&
    offerColumnNamesPrecheck.has('workflow_status') &&
    offerColumnNamesPrecheck.has('seo_title') &&
    offerColumnNamesPrecheck.has('details')
  ) {
    if (!skipDefaultSeed) {
      await seedDefaultRowsIfEmpty(db);
    }
    initializedDbs.add(db);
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
      seo_title TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'Gift Cards',
      meta_description TEXT NOT NULL DEFAULT '',
      primary_keyword TEXT NOT NULL DEFAULT '',
      secondary_keywords TEXT NOT NULL DEFAULT '',
      h1_heading TEXT NOT NULL DEFAULT '',
      seo_intro TEXT NOT NULL DEFAULT '',
      detailed_content TEXT NOT NULL DEFAULT '',
      offer_details TEXT NOT NULL DEFAULT '',
      details TEXT NOT NULL DEFAULT '',
      eligibility TEXT NOT NULL DEFAULT '',
      how_it_works TEXT NOT NULL DEFAULT '',
      terms TEXT NOT NULL DEFAULT '',
      faqs TEXT NOT NULL DEFAULT '[]',
      verified_source TEXT NOT NULL DEFAULT '',
      verification_source TEXT NOT NULL DEFAULT '',
      last_verified_at TEXT NOT NULL DEFAULT '',
      last_verified_date TEXT NOT NULL DEFAULT '',
      featured_image TEXT NOT NULL DEFAULT '',
      image_alt TEXT NOT NULL DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 100,
      replacement_slug TEXT NOT NULL DEFAULT '',
      workflow_status TEXT NOT NULL DEFAULT 'published',
      published_at TEXT NOT NULL DEFAULT '',
      published_by TEXT NOT NULL DEFAULT '',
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
    `CREATE INDEX IF NOT EXISTS idx_offers_active_sort ON offers (active, sort_order)`,
    `CREATE INDEX IF NOT EXISTS idx_winners_status_sort ON winners (status, sort_order)`,
    `CREATE INDEX IF NOT EXISTS idx_reviews_approved ON reviews (approved, created_at)`,
    `CREATE INDEX IF NOT EXISTS idx_faqs_active_sort ON faqs (active, sort_order)`,
    `CREATE INDEX IF NOT EXISTS idx_password_resets_email_created ON password_resets (email, created_at)`,
    `CREATE INDEX IF NOT EXISTS idx_password_resets_token_hash ON password_resets (token_hash)`,
  ];

  await db.batch(ddlStatements.map((sql) => db.prepare(sql)));
  const offerColumns = await db.prepare('PRAGMA table_info(offers)').all<{ name: string }>();
  const offerColumnNames = new Set((offerColumns.results ?? []).map((col) => col.name));
  const isSeoUpgrade = !offerColumnNames.has('details');
  const isWorkflowUpgrade = !offerColumnNames.has('workflow_status');
  const isGranularSeoUpgrade = !offerColumnNames.has('seo_title');

  const missingOfferColumns: Array<[string, string]> = [
    ['button_text', "TEXT NOT NULL DEFAULT ''"],
    ['slug', "TEXT NOT NULL DEFAULT ''"],
    ['seo_title', "TEXT NOT NULL DEFAULT ''"],
    ['category', "TEXT NOT NULL DEFAULT 'Gift Cards'"],
    ['meta_description', "TEXT NOT NULL DEFAULT ''"],
    ['primary_keyword', "TEXT NOT NULL DEFAULT ''"],
    ['secondary_keywords', "TEXT NOT NULL DEFAULT ''"],
    ['h1_heading', "TEXT NOT NULL DEFAULT ''"],
    ['seo_intro', "TEXT NOT NULL DEFAULT ''"],
    ['detailed_content', "TEXT NOT NULL DEFAULT ''"],
    ['offer_details', "TEXT NOT NULL DEFAULT ''"],
    ['details', "TEXT NOT NULL DEFAULT ''"],
    ['eligibility', "TEXT NOT NULL DEFAULT ''"],
    ['how_it_works', "TEXT NOT NULL DEFAULT ''"],
    ['terms', "TEXT NOT NULL DEFAULT ''"],
    ['faqs', "TEXT NOT NULL DEFAULT '[]'"],
    ['verified_source', "TEXT NOT NULL DEFAULT ''"],
    ['verification_source', "TEXT NOT NULL DEFAULT ''"],
    ['last_verified_at', "TEXT NOT NULL DEFAULT ''"],
    ['last_verified_date', "TEXT NOT NULL DEFAULT ''"],
    ['featured_image', "TEXT NOT NULL DEFAULT ''"],
    ['image_alt', "TEXT NOT NULL DEFAULT ''"],
    ['replacement_slug', "TEXT NOT NULL DEFAULT ''"],
    ['workflow_status', "TEXT NOT NULL DEFAULT 'published'"],
    ['published_at', "TEXT NOT NULL DEFAULT ''"],
    ['published_by', "TEXT NOT NULL DEFAULT ''"],
  ];

  for (const [colName, colDef] of missingOfferColumns) {
    if (!offerColumnNames.has(colName)) {
      await db.prepare(`ALTER TABLE offers ADD COLUMN ${colName} ${colDef}`).run();
    }
  }

  if (isWorkflowUpgrade) {
    await db
      .prepare("UPDATE offers SET workflow_status = 'unpublished' WHERE active = 0")
      .run();
  }

  if (isGranularSeoUpgrade) {
    await db.batch([
      db.prepare("UPDATE offers SET detailed_content = details WHERE detailed_content = '' AND details != ''"),
      db.prepare("UPDATE offers SET offer_details = desc WHERE offer_details = '' AND desc != ''"),
      db.prepare("UPDATE offers SET verification_source = verified_source WHERE verification_source = '' AND verified_source != ''"),
      db.prepare("UPDATE offers SET last_verified_date = last_verified_at WHERE last_verified_date = '' AND last_verified_at != ''"),
      db.prepare("UPDATE offers SET featured_image = image WHERE featured_image = '' AND image != ''"),
      db.prepare("UPDATE offers SET h1_heading = name WHERE h1_heading = '' AND name != ''"),
      db.prepare("UPDATE offers SET image_alt = name || ' - ' || brand || ' ' || amount || ' promotional offer' WHERE image_alt = '' AND name != ''"),
    ]);
  }

  await db
    .prepare(
      'CREATE INDEX IF NOT EXISTS idx_offers_workflow_status ON offers (workflow_status, active, sort_order)',
    )
    .run();

  if (!skipDefaultSeed) {
    await seedDefaultRowsIfEmpty(db);
  }

  if (isSeoUpgrade) {
    for (const seedOffer of DEFAULT_SEED_OFFERS) {
      await db
        .prepare(
          `UPDATE offers SET
             category = ?, meta_description = ?, details = ?, eligibility = ?,
             how_it_works = ?, terms = ?, verified_source = ?, last_verified_at = ?
           WHERE id = ? AND details = ''`,
        )
        .bind(
          seedOffer.category,
          seedOffer.metaDescription,
          seedOffer.details,
          seedOffer.eligibility,
          seedOffer.howItWorks,
          seedOffer.terms,
          seedOffer.verifiedSource,
          seedOffer.lastVerifiedAt,
          seedOffer.id,
        )
        .run();
    }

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

  initializedDbs.add(db);
}

async function ensurePreviewBootstrappedFromProd(
  previewDb: D1DatabaseLike,
  prodDb: D1DatabaseLike | undefined,
): Promise<void> {
  if (!prodDb || previewDb === prodDb) {
    bootstrappedPreviewDbs.add(previewDb);
    return;
  }
  if (bootstrappedPreviewDbs.has(previewDb)) {
    return;
  }
  const inFlight = bootstrappingPreviewDbs.get(previewDb);
  if (inFlight) {
    return inFlight;
  }

  const run = runEnsurePreviewBootstrappedFromProd(previewDb, prodDb)
    .then(() => {
      bootstrappedPreviewDbs.add(previewDb);
    })
    .finally(() => {
      bootstrappingPreviewDbs.delete(previewDb);
    });
  bootstrappingPreviewDbs.set(previewDb, run);
  return run;
}

async function runEnsurePreviewBootstrappedFromProd(
  previewDb: D1DatabaseLike,
  prodDb: D1DatabaseLike | undefined,
): Promise<void> {
  const existingConfig = await previewDb
    .prepare('SELECT id FROM site_config WHERE id = ?')
    .bind('main')
    .first<{ id: string }>();
  const offerCount = await previewDb
    .prepare('SELECT COUNT(*) AS cnt FROM offers')
    .first<{ cnt: number }>();

  if (existingConfig || Number(offerCount?.cnt ?? 0) > 0) {
    return;
  }

  if (prodDb && prodDb !== previewDb) {
    try {
      await ensureInitialized(prodDb);
      const [configRow, offersRes, winnersRes, reviewsRes, faqsRes, mediaRes, usersRes, previewUserCount] =
        await Promise.all([
          prodDb
            .prepare('SELECT id, config_json, updated_at, updated_by FROM site_config WHERE id = ?')
            .bind('main')
            .first<{ id: string; config_json: string; updated_at: string; updated_by: string }>(),
          prodDb
            .prepare(
              `SELECT id, name, brand, url, amount, color, image, desc, claimed, badge_text, button_text, slug,
                      seo_title, category, meta_description, primary_keyword, secondary_keywords, h1_heading, seo_intro,
                      detailed_content, offer_details, details, eligibility, how_it_works, terms, faqs,
                      verified_source, verification_source, last_verified_at, last_verified_date, featured_image, image_alt,
                      active, sort_order, replacement_slug, workflow_status, published_at, published_by, created_at, updated_at
               FROM offers ORDER BY sort_order ASC, created_at ASC LIMIT 200`,
            )
            .all<OfferRow & { created_at: string; updated_at: string }>(),
          prodDb
            .prepare(
              'SELECT id, name, location, item, status, avatar_url, sort_order, created_at, updated_at FROM winners LIMIT 200',
            )
            .all<WinnerRow & { created_at: string; updated_at: string }>(),
          prodDb
            .prepare(
              'SELECT id, name, city, comment, rating, approved, author_id, created_at, updated_at FROM reviews LIMIT 200',
            )
            .all<ReviewRow & { created_at: string; updated_at: string }>(),
          prodDb
            .prepare(
              'SELECT id, question, answer, active, sort_order, created_at, updated_at FROM faqs LIMIT 200',
            )
            .all<FaqRow & { created_at: string; updated_at: string }>(),
          prodDb
            .prepare(
              'SELECT id, mime_type, data_base64, size_bytes, created_by, created_at FROM media_assets LIMIT 100',
            )
            .all<{
              id: string;
              mime_type: string;
              data_base64: string;
              size_bytes: number;
              created_by: string;
              created_at: string;
            }>(),
          prodDb
            .prepare(
              'SELECT id, email, display_name, password_hash, role, created_at, updated_at FROM users LIMIT 100',
            )
            .all<UserRow & { created_at: string; updated_at: string }>(),
          previewDb.prepare('SELECT COUNT(*) AS cnt FROM users').first<{ cnt: number }>(),
        ]);

      const stmts: D1PreparedStatement[] = [];
      if (configRow) {
        stmts.push(
          previewDb
            .prepare(
              'INSERT OR IGNORE INTO site_config (id, config_json, updated_at, updated_by) VALUES (?, ?, ?, ?)',
            )
            .bind(configRow.id, configRow.config_json, configRow.updated_at, configRow.updated_by),
        );
      }

      for (const o of offersRes.results ?? []) {
        stmts.push(
          previewDb
            .prepare(
              `INSERT OR IGNORE INTO offers (
                 id, name, brand, url, amount, color, image, desc, claimed, badge_text, button_text, slug,
                 seo_title, category, meta_description, primary_keyword, secondary_keywords, h1_heading, seo_intro,
                 detailed_content, offer_details, details, eligibility, how_it_works, terms, faqs,
                 verified_source, verification_source, last_verified_at, last_verified_date, featured_image, image_alt,
                 active, sort_order, replacement_slug, workflow_status, published_at, published_by, created_at, updated_at
               ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            )
            .bind(
              o.id,
              o.name,
              o.brand,
              o.url,
              o.amount,
              o.color,
              o.image,
              o.desc,
              o.claimed,
              o.badge_text,
              o.button_text ?? '',
              o.slug ?? '',
              o.seo_title ?? '',
              o.category ?? DEFAULT_OFFER_CATEGORY,
              o.meta_description ?? '',
              o.primary_keyword ?? '',
              o.secondary_keywords ?? '',
              o.h1_heading ?? '',
              o.seo_intro ?? '',
              o.detailed_content ?? o.details ?? '',
              o.offer_details ?? '',
              o.details ?? o.detailed_content ?? '',
              o.eligibility ?? '',
              o.how_it_works ?? '',
              o.terms ?? '',
              o.faqs ?? '[]',
              o.verified_source ?? o.verification_source ?? '',
              o.verification_source ?? o.verified_source ?? '',
              o.last_verified_at ?? o.last_verified_date ?? '',
              o.last_verified_date ?? o.last_verified_at ?? '',
              o.featured_image ?? o.image ?? '',
              o.image_alt ?? '',
              o.active,
              o.sort_order,
              o.replacement_slug ?? '',
              o.workflow_status ?? (o.active ? 'published' : 'unpublished'),
              o.published_at ?? '',
              o.published_by ?? '',
              o.created_at,
              o.updated_at,
            ),
        );
      }

      for (const w of winnersRes.results ?? []) {
        stmts.push(
          previewDb
            .prepare(
              'INSERT OR IGNORE INTO winners (id, name, location, item, status, avatar_url, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
            )
            .bind(w.id, w.name, w.location, w.item, w.status, w.avatar_url, w.sort_order, w.created_at, w.updated_at),
        );
      }

      for (const r of reviewsRes.results ?? []) {
        stmts.push(
          previewDb
            .prepare(
              'INSERT OR IGNORE INTO reviews (id, name, city, comment, rating, approved, author_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
            )
            .bind(r.id, r.name, r.city, r.comment, r.rating, r.approved, r.author_id, r.created_at, r.updated_at),
        );
      }

      for (const f of faqsRes.results ?? []) {
        stmts.push(
          previewDb
            .prepare(
              'INSERT OR IGNORE INTO faqs (id, question, answer, active, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
            )
            .bind(f.id, f.question, f.answer, f.active, f.sort_order, f.created_at, f.updated_at),
        );
      }

      for (const m of mediaRes.results ?? []) {
        stmts.push(
          previewDb
            .prepare(
              'INSERT OR IGNORE INTO media_assets (id, mime_type, data_base64, size_bytes, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?)',
            )
            .bind(m.id, m.mime_type, m.data_base64, m.size_bytes, m.created_by, m.created_at),
        );
      }

      if (Number(previewUserCount?.cnt ?? 0) === 0) {
        for (const u of usersRes.results ?? []) {
          stmts.push(
            previewDb
              .prepare(
                'INSERT OR IGNORE INTO users (id, email, display_name, password_hash, role, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
              )
              .bind(u.id, u.email, u.display_name, u.password_hash, u.role, u.created_at, u.updated_at),
          );
        }
      }

      if (stmts.length > 0) {
        await previewDb.batch(stmts);
        return;
      }
    } catch (err) {
      console.error('Preview bootstrap read from Prod skipped:', err);
    }
  }

  await seedDefaultRowsIfEmpty(previewDb);
}

async function ensurePreviewInitialized(rawEnv: EnvBindings): Promise<{
  env: EnvBindings;
  previewDb: D1DatabaseLike;
  previewBucket: R2BucketLike | null;
}> {
  const env = withResolvedDatabase(rawEnv);
  const previewDb = getPreviewDbOrThrow(env);
  const previewBucket = getPreviewMediaBucketOrNullOrThrow(env);
  const isIsolatedPreview = Boolean(env.DB && previewDb !== env.DB);
  await ensureInitialized(previewDb, { skipDefaultSeed: isIsolatedPreview });
  if (isIsolatedPreview) {
    await ensurePreviewBootstrappedFromProd(previewDb, env.DB);
  }
  return { env, previewDb, previewBucket };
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

async function authenticateToken(
  token: string,
  env: EnvBindings,
): Promise<AuthUserPayload | null> {
  if (!token) return null;
  const tokenUser = await verifyAuthToken(token, env);
  if (!tokenUser) return null;

  const authDb = getAuthDb(env);
  if (!authDb) return null;
  await ensureInitialized(authDb);

  const dbUser = await authDb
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

async function authenticateRequest(request: Request, env: EnvBindings): Promise<AuthUserPayload | null> {
  const authHeader = request.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ')) {
    return null;
  }
  return authenticateToken(authHeader.slice(7).trim(), env);
}

export async function authenticatePreviewAdmin(
  request: Request,
  rawEnv: EnvBindings,
): Promise<AuthUserPayload | null> {
  const env = withResolvedDatabase(rawEnv);
  const bearerUser = await authenticateRequest(request, env);
  if (bearerUser) {
    return bearerUser.role === 'admin' ? bearerUser : null;
  }
  const cookies = parseCookies(request);
  const cookieToken = cookies[PREVIEW_SESSION_COOKIE];
  if (!cookieToken) return null;
  const cookieUser = await authenticateToken(cookieToken, env);
  return cookieUser?.role === 'admin' ? cookieUser : null;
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
  const rawWorkflow = (row.workflow_status || '').toLowerCase();
  const workflowStatus: OfferWorkflowStatus =
    rawWorkflow === 'draft' || rawWorkflow === 'unpublished' || rawWorkflow === 'published'
      ? (rawWorkflow as OfferWorkflowStatus)
      : row.active
        ? 'published'
        : 'unpublished';

  const resolvedImage = (row.image || '').trim() || (row.featured_image || '').trim();
  const resolvedFeaturedImage = (row.featured_image || '').trim() || resolvedImage;
  const resolvedDetailedContent = (row.detailed_content || '').trim() || (row.details || '').trim();
  const resolvedDetails = (row.details || '').trim() || resolvedDetailedContent;
  const resolvedVerificationSource =
    (row.verification_source || '').trim() || (row.verified_source || '').trim();
  const resolvedLastVerifiedDate =
    (row.last_verified_date || '').trim() || (row.last_verified_at || '').trim();

  return {
    id: row.id,
    name: row.name,
    brand: row.brand,
    url: row.url,
    amount: row.amount,
    color: row.color,
    image: resolvedImage,
    desc: row.desc,
    claimed: row.claimed,
    badgeText: row.badge_text,
    buttonText: row.button_text ?? '',
    slug: row.slug ?? '',
    seoTitle: row.seo_title ?? '',
    category: row.category || DEFAULT_OFFER_CATEGORY,
    metaDescription: row.meta_description ?? '',
    primaryKeyword: row.primary_keyword ?? '',
    secondaryKeywords: row.secondary_keywords ?? '',
    h1Heading: row.h1_heading ?? '',
    seoIntro: row.seo_intro ?? '',
    detailedContent: resolvedDetailedContent,
    offerDetails: row.offer_details ?? '',
    details: resolvedDetails,
    eligibility: row.eligibility ?? '',
    howItWorks: row.how_it_works ?? '',
    terms: row.terms ?? '',
    faqs: sanitizeOfferFaqs(row.faqs),
    verifiedSource: resolvedVerificationSource,
    verificationSource: resolvedVerificationSource,
    lastVerifiedAt: resolvedLastVerifiedDate,
    lastVerifiedDate: resolvedLastVerifiedDate,
    featuredImage: resolvedFeaturedImage,
    imageAlt: row.image_alt ?? '',
    active: Boolean(row.active),
    sortOrder: Number(row.sort_order ?? 100),
    replacementSlug: row.replacement_slug ?? '',
    workflowStatus,
    publishedAt: row.published_at ?? '',
    publishedBy: row.published_by ?? '',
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
  const configured = env.APP_URL?.trim();
  if (configured) {
    try {
      return new URL(configured).origin;
    } catch {
      // Fallback to incoming request origin
    }
  }
  return requestUrl.origin;
}

export async function loadPublicSeoState(
  rawEnv: EnvBindings,
  options?: { previewMode?: boolean },
): Promise<{
  siteConfig: SiteConfig;
  allOffers: OfferItem[];
  faqs: FaqItem[];
  isDatabaseSeeded: boolean;
}> {
  const env = withResolvedDatabase(rawEnv);
  const previewMode = Boolean(options?.previewMode) || isPreviewAppEnv(env);

  if (previewMode) {
    // Fail-closed: Preview MUST resolve isolated PREVIEW_DB and never fall back to Prod DB
    const { previewDb } = await ensurePreviewInitialized(env);
    const [configRow, offersRes, faqsRes] = await Promise.all([
      previewDb
        .prepare('SELECT config_json FROM site_config WHERE id = ?')
        .bind('main')
        .first<{ config_json: string }>(),
      previewDb
        .prepare(
          `SELECT id, name, brand, url, amount, color, image, desc, claimed, badge_text, button_text, slug,
                  seo_title, category, meta_description, primary_keyword, secondary_keywords, h1_heading, seo_intro,
                  detailed_content, offer_details, details, eligibility, how_it_works, terms, faqs,
                  verified_source, verification_source, last_verified_at, last_verified_date, featured_image, image_alt,
                  active, sort_order, replacement_slug, workflow_status, published_at, published_by
           FROM offers ORDER BY sort_order ASC, created_at ASC LIMIT 200`,
        )
        .all<OfferRow>(),
      previewDb
        .prepare(
          'SELECT id, question, answer, active, sort_order FROM faqs WHERE active = 1 ORDER BY sort_order ASC, created_at ASC LIMIT 100',
        )
        .all<FaqRow>(),
    ]);

    let siteConfig = DEFAULT_SEED_SITE_CONFIG;
    if (configRow?.config_json) {
      try {
        siteConfig = sanitizeSiteConfigServer(JSON.parse(configRow.config_json), true);
      } catch {
        siteConfig = DEFAULT_SEED_SITE_CONFIG;
      }
    }

    return {
      siteConfig,
      allOffers: (offersRes.results ?? []).map(mapOfferRow),
      faqs: (faqsRes.results ?? []).map(mapFaqRow),
      isDatabaseSeeded: Boolean(configRow),
    };
  }

  if (!env?.DB) {
    return {
      siteConfig: DEFAULT_SEED_SITE_CONFIG,
      allOffers: DEFAULT_SEED_OFFERS,
      faqs: DEFAULT_SEED_FAQS.filter((f) => f.active),
      isDatabaseSeeded: false,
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
                seo_title, category, meta_description, primary_keyword, secondary_keywords, h1_heading, seo_intro,
                detailed_content, offer_details, details, eligibility, how_it_works, terms, faqs,
                verified_source, verification_source, last_verified_at, last_verified_date, featured_image, image_alt,
                active, sort_order, replacement_slug, workflow_status, published_at, published_by
         FROM offers ORDER BY sort_order ASC, created_at ASC LIMIT 200`,
      ).all<OfferRow>(),
      env.DB.prepare(
        'SELECT id, question, answer, active, sort_order FROM faqs WHERE active = 1 ORDER BY sort_order ASC, created_at ASC LIMIT 100',
      ).all<FaqRow>(),
    ]);

    let siteConfig = DEFAULT_SEED_SITE_CONFIG;
    if (configRow?.config_json) {
      try {
        siteConfig = sanitizeSiteConfigServer(JSON.parse(configRow.config_json), true);
      } catch {
        siteConfig = DEFAULT_SEED_SITE_CONFIG;
      }
    }

    const mappedOffers = (offersRes.results ?? []).map((row) => {
      const mapped = mapOfferRow(row);
      return {
        ...mapped,
        active: Boolean(row.active) && mapped.workflowStatus === 'published',
      };
    });

    return {
      siteConfig,
      allOffers: mappedOffers,
      faqs: (faqsRes.results ?? []).map(mapFaqRow),
      isDatabaseSeeded: Boolean(configRow),
    };
  } catch (err) {
    console.error('loadPublicSeoState fallback:', err);
    return {
      siteConfig: DEFAULT_SEED_SITE_CONFIG,
      allOffers: DEFAULT_SEED_OFFERS,
      faqs: DEFAULT_SEED_FAQS.filter((f) => f.active),
      isDatabaseSeeded: false,
    };
  }
}

export async function handleSeoRequest(request: Request, rawEnv: EnvBindings): Promise<Response | null> {
  const env = withResolvedDatabase(rawEnv);
  const method = request.method.toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') return null;

  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const previewSeo = isPreviewAppEnv(env) || isPreviewRoutePath(path);

  if (path !== '/robots.txt' && path !== '/sitemap.xml' && path !== '/preview/robots.txt' && path !== '/preview/sitemap.xml') {
    return null;
  }

  const origin = resolveCanonicalOrigin(url, env);

  if (path === '/robots.txt' || path === '/preview/robots.txt') {
    const body = previewSeo
      ? ['User-agent: *', 'Disallow: /', ''].join('\n')
      : [
          'User-agent: *',
          'Allow: /',
          'Disallow: /api/',
          'Disallow: /preview',
          'Disallow: /preview/',
          '',
          `Sitemap: ${origin}/sitemap.xml`,
          '',
        ].join('\n');
    return new Response(method === 'HEAD' ? null : body, {
      status: 200,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': previewSeo ? 'no-store, no-cache, must-revalidate' : 'public, max-age=300',
        ...(previewSeo ? { 'X-Robots-Tag': NOINDEX_HEADER_VALUE } : {}),
      },
    });
  }

  if (previewSeo) {
    const emptySitemap = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      '</urlset>',
      '',
    ].join('\n');
    return new Response(method === 'HEAD' ? null : emptySitemap, {
      status: 200,
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        'X-Robots-Tag': NOINDEX_HEADER_VALUE,
      },
    });
  }

  const toSitemapDate = (raw?: string): string | undefined => {
    const trimmed = (raw ?? '').trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
      return trimmed.slice(0, 10);
    }
    return undefined;
  };
  const maxDate = (a?: string, b?: string): string | undefined => {
    if (!a) return b;
    if (!b) return a;
    return a >= b ? a : b;
  };

  let homeLastMod: string | undefined;
  let offerEntries: Array<{ loc: string; lastmod?: string }> = [];
  let activeCategories = getActiveCategories(DEFAULT_SEED_OFFERS.filter((o) => o.active));
  const categoryLastMod = new Map<string, string>();

  if (env?.DB) {
    try {
      await ensureInitialized(env.DB);
      const [configRow, offersRes] = await Promise.all([
        env.DB.prepare('SELECT updated_at FROM site_config WHERE id = ?')
          .bind('main')
          .first<{ updated_at?: string }>(),
        env.DB.prepare(
          `SELECT id, name, slug, category, updated_at, published_at, last_verified_date, last_verified_at
           FROM offers
           WHERE active = 1 AND workflow_status = 'published'
           ORDER BY sort_order ASC, created_at ASC LIMIT 200`,
        ).all<{
          id: string;
          name: string;
          slug?: string;
          category?: string;
          updated_at?: string;
          published_at?: string;
          last_verified_date?: string;
          last_verified_at?: string;
        }>(),
      ]);

      homeLastMod = toSitemapDate(configRow?.updated_at);

      const activeOffers = offersRes.results ?? [];
      activeCategories = getActiveCategories(
        activeOffers.map((o) => ({ category: o.category, active: true })),
      );
      const { offerSlugById } = buildOfferSlugMaps(activeOffers);
      offerEntries = activeOffers.map((offer) => {
        const slug = offerSlugById.get(offer.id) || offer.id;
        const lastmod =
          toSitemapDate(offer.updated_at) ||
          toSitemapDate(offer.published_at) ||
          toSitemapDate(offer.last_verified_date) ||
          toSitemapDate(offer.last_verified_at);
        if (lastmod) {
          homeLastMod = maxDate(homeLastMod, lastmod);
          const catSlug = getCategorySlug(offer.category || DEFAULT_OFFER_CATEGORY);
          categoryLastMod.set(catSlug, maxDate(categoryLastMod.get(catSlug), lastmod) || lastmod);
        }
        return {
          loc: `${origin}/${encodeURIComponent(slug)}`,
          lastmod,
        };
      });
    } catch (err) {
      console.error('Sitemap generation D1 read failed:', err);
    }
  } else {
    const activeSeeds = DEFAULT_SEED_OFFERS.filter((o) => o.active);
    activeCategories = getActiveCategories(activeSeeds);
    const { offerSlugById } = buildOfferSlugMaps(activeSeeds);
    offerEntries = activeSeeds.map((offer) => {
      const lastmod = toSitemapDate(offer.lastVerifiedDate || offer.lastVerifiedAt);
      if (lastmod) {
        homeLastMod = maxDate(homeLastMod, lastmod);
        const catSlug = getCategorySlug(offer.category || DEFAULT_OFFER_CATEGORY);
        categoryLastMod.set(catSlug, maxDate(categoryLastMod.get(catSlug), lastmod) || lastmod);
      }
      return {
        loc: `${origin}/${encodeURIComponent(offerSlugById.get(offer.id) || offer.id)}`,
        lastmod,
      };
    });
  }

  const staticEntries: Array<{ loc: string; changefreq: string; priority: string; lastmod?: string }> = [
    { loc: `${origin}/`, changefreq: 'daily', priority: '1.0', lastmod: homeLastMod },
    ...activeCategories.map((cat) => ({
      loc: `${origin}/category/${encodeURIComponent(cat.slug)}`,
      changefreq: 'weekly',
      priority: '0.85',
      lastmod: categoryLastMod.get(cat.slug) || homeLastMod,
    })),
    { loc: `${origin}/about`, changefreq: 'monthly', priority: '0.6', lastmod: homeLastMod },
    { loc: `${origin}/contact`, changefreq: 'monthly', priority: '0.6', lastmod: homeLastMod },
    { loc: `${origin}/privacy-policy`, changefreq: 'monthly', priority: '0.5', lastmod: homeLastMod },
    { loc: `${origin}/terms`, changefreq: 'monthly', priority: '0.5', lastmod: homeLastMod },
    { loc: `${origin}/disclosures`, changefreq: 'monthly', priority: '0.5', lastmod: homeLastMod },
  ];

  const xmlUrls = [
    ...staticEntries.map((entry) =>
      [
        '  <url>',
        `    <loc>${escapeXml(entry.loc)}</loc>`,
        entry.lastmod ? `    <lastmod>${escapeXml(entry.lastmod)}</lastmod>` : '',
        `    <changefreq>${entry.changefreq}</changefreq>`,
        `    <priority>${entry.priority}</priority>`,
        '  </url>',
      ]
        .filter(Boolean)
        .join('\n'),
    ),
    ...offerEntries.map((entry) =>
      [
        '  <url>',
        `    <loc>${escapeXml(entry.loc)}</loc>`,
        entry.lastmod ? `    <lastmod>${escapeXml(entry.lastmod)}</lastmod>` : '',
        '    <changefreq>weekly</changefreq>',
        '    <priority>0.9</priority>',
        '  </url>',
      ]
        .filter(Boolean)
        .join('\n'),
    ),
  ];

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...xmlUrls,
    '</urlset>',
    '',
  ].join('\n');

  return new Response(method === 'HEAD' ? null : xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
    },
  });
}

function buildStandaloneOfferPreviewHtml(
  offer: OfferItem,
  siteConfig: SiteConfig,
  origin: string,
): { html: string; title: string; description: string; previewPath: string } {
  const brandName = siteConfig.brandName || 'Reward Radar US';
  const title = buildOfferMetaTitle(offer, brandName);
  const description = buildOfferMetaDescription(offer);
  const slug =
    offer.slug?.trim() ||
    offer.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') ||
    offer.id;
  const previewPath = `/preview/${encodeURIComponent(slug)}`;
  const steps = (offer.howItWorks || '')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
  const heroImage = (offer.featuredImage || offer.image || '').trim();
  const heroAlt =
    (offer.imageAlt || '').trim() ||
    `${offer.name} – ${offer.brand} ${offer.amount} promotional offer`;
  const heading = (offer.h1Heading || '').trim() || offer.name || 'Untitled Offer';
  const introText = (offer.seoIntro || '').trim() || offer.desc || offer.detailedContent || offer.details;
  const detailsBlock = (offer.offerDetails || '').trim();
  const bodyContent = (offer.detailedContent || offer.details || '').trim();
  const sourceLabel =
    (offer.verificationSource || offer.verifiedSource || '').trim() || 'Partner Promotion Portal';
  const verifiedDate = (offer.lastVerifiedDate || offer.lastVerifiedAt || '').trim();
  const offerFaqs = sanitizeOfferFaqs(offer.faqs);

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="noindex, nofollow" />
  <title>[PREVIEW] ${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}" />
  <style>
    body { margin: 0; font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: #f3f4f6; color: #0f172a; }
    .banner { background: #002868; color: #fff; padding: 10px 20px; font-size: 12px; font-weight: 700; display: flex; justify-content: space-between; align-items: center; }
    .badge { background: #bf0a30; padding: 3px 8px; border-radius: 6px; font-size: 10px; letter-spacing: 0.08em; text-transform: uppercase; }
    .wrap { max-width: 780px; margin: 28px auto; padding: 0 16px; }
    .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 20px; overflow: hidden; box-shadow: 0 10px 25px rgba(15,23,42,0.06); }
    .hero { width: 100%; aspect-ratio: 16/9; object-fit: cover; display: block; background: ${escapeHtml(offer.color || '#002868')}; }
    .body { padding: 28px; }
    .meta { font-size: 12px; font-weight: 700; color: #002868; text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 8px; }
    h1 { margin: 0 0 12px; font-size: 28px; line-height: 1.2; }
    h2 { margin: 18px 0 8px; font-size: 15px; color: #002868; text-transform: uppercase; letter-spacing: 0.05em; }
    p { line-height: 1.6; color: #334155; }
    .grid { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 14px; padding: 16px; margin: 20px 0; font-size: 13px; display: grid; gap: 6px; }
    .faq { border: 1px solid #e2e8f0; border-radius: 12px; padding: 12px 14px; margin-bottom: 10px; background: #f8fafc; }
    .cta { display: block; text-align: center; background: #bf0a30; color: #fff; text-decoration: none; font-weight: 800; padding: 14px 20px; border-radius: 12px; margin-top: 20px; }
  </style>
</head>
<body>
  <div class="banner">
    <span>PREVIEW RENDER — NOT SAVED TO PRODUCTION</span>
    <span class="badge">NOINDEX · ${escapeHtml((offer.workflowStatus || 'draft').toUpperCase())}</span>
  </div>
  <main class="wrap">
    <article class="card">
      ${heroImage ? `<img class="hero" src="${escapeHtml(heroImage)}" alt="${escapeHtml(heroAlt)}" referrerpolicy="no-referrer" />` : ''}
      <div class="body">
        <div class="meta">${escapeHtml(offer.brand)} · ${escapeHtml(offer.category || DEFAULT_OFFER_CATEGORY)} · ${escapeHtml(offer.amount)}</div>
        <h1>${escapeHtml(heading)}</h1>
        <p>${escapeHtml(introText)}</p>
        ${detailsBlock && detailsBlock !== introText ? `<h2>Offer Details</h2><p>${escapeHtml(detailsBlock)}</p>` : ''}
        ${bodyContent && bodyContent !== introText && bodyContent !== detailsBlock ? `<h2>Detailed Overview</h2><p style="white-space:pre-line">${escapeHtml(bodyContent)}</p>` : ''}
        <h2>How It Works</h2>
        <ol>${(steps.length > 0 ? steps : ['Visit the official partner portal.', 'Complete verification steps.', 'Receive reward confirmation.']).map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ol>
        ${
          offerFaqs.length > 0
            ? `<h2>Frequently Asked Questions</h2>${offerFaqs
                .map(
                  (f) =>
                    `<div class="faq"><strong>${escapeHtml(f.question)}</strong><p style="margin:6px 0 0">${escapeHtml(f.answer)}</p></div>`,
                )
                .join('')}`
            : ''
        }
        <div class="grid">
          <div><strong>Preview Route:</strong> ${escapeHtml(origin + previewPath)}</div>
          ${verifiedDate ? `<div><strong>Last Verified Date:</strong> ${escapeHtml(verifiedDate)}</div>` : ''}
        </div>
        <a class="cta" href="${escapeHtml(offer.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(offer.buttonText?.trim() || `CLAIM ${offer.amount} REWARD`)}</a>
      </div>
    </article>
    <footer style="margin-top:20px;background:#0f172a;color:#94a3b8;border-radius:16px;padding:18px 22px;font-size:12px;line-height:1.6;">
      <div><strong style="color:#e2e8f0;">Terms:</strong> ${escapeHtml(offer.terms?.trim() || 'All promotional offers are subject to official partner, sponsor, and card issuer rules. Reward Radar US is independent and not affiliated with featured brands.')}</div>
      <div style="margin-top:4px;"><strong style="color:#e2e8f0;">Verified Source:</strong> ${escapeHtml(sourceLabel)}</div>
      <div style="margin-top:4px;">Reviewed by ${escapeHtml(siteConfig.editorialName || 'Reward Radar US Editorial Team')} · <a href="/about" style="color:#e2e8f0;">Verification Standards</a></div>
    </footer>
  </main>
</body>
</html>`;

  return { html, title, description, previewPath };
}

async function promotePreviewMediaUrlToProd(
  mediaUrl: string,
  env: EnvBindings,
  previewDb: D1DatabaseLike,
  prodDb: D1DatabaseLike,
  previewBucket: R2BucketLike | null,
  prodBucket: R2BucketLike | null,
  actorId: string,
): Promise<string> {
  const match = mediaUrl.trim().match(/^\/api\/preview\/media\/([^/?#]+)$/);
  if (!match) {
    return mediaUrl;
  }
  const id = match[1];
  if (!BLUEPRINT_LIMITS.idRegex.test(id)) {
    return mediaUrl;
  }

  if (previewDb === prodDb && !previewBucket && !prodBucket) {
    return `/api/media/${id}`;
  }

  let mimeType = 'image/webp';
  let bytes: Uint8Array | null = null;

  if (previewBucket) {
    const r2Obj = await previewBucket.get(`preview/media/${id}`);
    if (r2Obj) {
      mimeType = r2Obj.httpMetadata?.contentType || mimeType;
      bytes = new Uint8Array(await r2Obj.arrayBuffer());
    }
  }

  if (!bytes) {
    const row = await previewDb
      .prepare('SELECT mime_type, data_base64 FROM media_assets WHERE id = ? LIMIT 1')
      .bind(id)
      .first<{ mime_type: string; data_base64: string }>();
    if (!row || !row.data_base64) {
      return mediaUrl;
    }
    mimeType = row.mime_type || mimeType;
    bytes = decodeStandardBase64(row.data_base64);
  }

  const now = new Date().toISOString();
  if (prodBucket) {
    await prodBucket.put(`prod/media/${id}`, bytes, {
      httpMetadata: { contentType: mimeType },
    });
  }

  await prodDb
    .prepare(
      `INSERT INTO media_assets (id, mime_type, data_base64, size_bytes, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         mime_type = excluded.mime_type,
         data_base64 = excluded.data_base64,
         size_bytes = excluded.size_bytes`,
    )
    .bind(id, mimeType, prodBucket ? '' : toStandardBase64(bytes), bytes.byteLength, actorId, now)
    .run();

  return `/api/media/${id}`;
}

export async function handleApiRequest(request: Request, rawEnv: EnvBindings): Promise<Response> {
  try {
    return await handleApiRequestInternal(request, rawEnv);
  } catch (err) {
    if (err instanceof PreviewIsolationError) {
      return errorResponse(err.message, err.statusCode, { 'X-Robots-Tag': NOINDEX_HEADER_VALUE });
    }
    console.error('Unhandled API error:', err);
    return errorResponse(
      err instanceof Error && err.message ? err.message : 'Internal server error.',
      500,
    );
  }
}

async function handleApiRequestInternal(request: Request, rawEnv: EnvBindings): Promise<Response> {
  const env = withResolvedDatabase(rawEnv);
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const method = request.method.toUpperCase();
  const previewEnv = isPreviewAppEnv(env);
  const noIndexExtraHeaders = previewEnv ? { 'X-Robots-Tag': NOINDEX_HEADER_VALUE } : undefined;

  const authDb = getAuthDb(env);

  if (!authDb) {
    if (method === 'GET' && path === '/api/health') {
      return jsonResponse({ ok: false, database: 'unconfigured', appEnv: previewEnv ? 'preview' : 'production' }, 503, noIndexExtraHeaders);
    }
    if (method === 'GET' && path === '/api/auth/me') {
      return jsonResponse(
        {
          user: null,
          needsAdminSetup: false,
          ownerEmailHint: getConfiguredAdminEmail(env),
          passwordResetConfigured: false,
          databaseConfigured: false,
          databaseMode: env.DB_MODE || 'cloudflare-d1',
          appEnv: previewEnv ? 'preview' : 'production',
          previewIsolated: Boolean(env.PREVIEW_DB && env.PREVIEW_DB !== env.DB),
        },
        200,
        noIndexExtraHeaders,
      );
    }
    if (method === 'GET' && path === '/api/content') {
      if (previewEnv) {
        return errorResponse('Authentication required in preview environment.', 401, {
          'X-Robots-Tag': NOINDEX_HEADER_VALUE,
        });
      }
      return jsonResponse({
        siteConfig: DEFAULT_SEED_SITE_CONFIG,
        offers: DEFAULT_SEED_OFFERS.filter((o) => o.active),
        winners: DEFAULT_SEED_WINNERS,
        reviews: DEFAULT_SEED_REVIEWS.filter((r) => r.approved),
        faqs: DEFAULT_SEED_FAQS.filter((f) => f.active),
        isDatabaseSeeded: false,
        databaseConfigured: false,
      });
    }
    return errorResponse(
      'Database binding "DB" is not configured. Bind a Cloudflare D1 database named "DB" (or configure CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN, and CLOUDFLARE_D1_DATABASE_ID) to enable authentication and CMS changes.',
      503,
      noIndexExtraHeaders,
    );
  }

  try {
    const isIsolatedPreviewDb = Boolean(
      env.PREVIEW_DB && env.DB && env.PREVIEW_DB !== env.DB && authDb === env.PREVIEW_DB,
    );
    await ensureInitialized(authDb, {
      skipDefaultSeed: previewEnv || isIsolatedPreviewDb,
    });
  } catch (err) {
    console.error('D1 initialization error:', err);
    return errorResponse(
      err instanceof Error && err.message
        ? `Database initialization failed: ${err.message}`
        : 'Database initialization failed.',
      500,
      noIndexExtraHeaders,
    );
  }

  const isPreviewIsolated = Boolean(env.PREVIEW_DB && env.DB && env.PREVIEW_DB !== env.DB);

  // Health Check (verifies live query against configured DB)
  if (method === 'GET' && path === '/api/health') {
    try {
      const ping = await authDb.prepare('SELECT 1 AS ok').first<{ ok: number }>();
      return jsonResponse(
        {
          ok: Number(ping?.ok ?? 0) === 1,
          database: env.DB_MODE || 'cloudflare-d1',
          databaseConfigured: true,
          appEnv: previewEnv ? 'preview' : 'production',
          previewIsolated: isPreviewIsolated,
        },
        200,
        noIndexExtraHeaders,
      );
    } catch (err) {
      return jsonResponse(
        {
          ok: false,
          database: env.DB_MODE || 'cloudflare-d1',
          databaseConfigured: true,
          appEnv: previewEnv ? 'preview' : 'production',
          previewIsolated: isPreviewIsolated,
          error: err instanceof Error ? err.message : 'Database connectivity check failed.',
        },
        503,
        noIndexExtraHeaders,
      );
    }
  }

  // Auth Status
  if (method === 'GET' && path === '/api/auth/me') {
    const [user, needsAdminSetup] = await Promise.all([
      authenticateRequest(request, env),
      getNeedsAdminSetup(authDb, env),
    ]);
    return jsonResponse(
      {
        user,
        needsAdminSetup,
        ownerEmailHint: getConfiguredAdminEmail(env),
        passwordResetConfigured: Boolean(env.RESEND_API_KEY?.trim()),
        databaseConfigured: true,
        databaseMode: env.DB_MODE || 'cloudflare-d1',
        appEnv: previewEnv ? 'preview' : 'production',
        previewIsolated: isPreviewIsolated,
      },
      200,
      noIndexExtraHeaders,
    );
  }

  // Logout (clears HttpOnly preview navigation cookie)
  if (method === 'POST' && path === '/api/auth/logout') {
    return jsonResponse(
      { ok: true },
      200,
      {
        'Set-Cookie': clearPreviewSessionCookie(request, env),
        ...(noIndexExtraHeaders || {}),
      },
    );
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

    const existingEmail = await authDb
      .prepare('SELECT id FROM users WHERE email = ?')
      .bind(email)
      .first<{ id: string }>();

    if (existingEmail) {
      return errorResponse('An account with this email already exists.', 409);
    }

    const id = makeId('usr');
    const now = new Date().toISOString();
    const passwordHash = await hashPassword(password);

    const insertResult = await authDb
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
    return jsonResponse(
      { token, user },
      201,
      {
        'Set-Cookie': buildPreviewSessionCookie(token, request, env),
        ...(noIndexExtraHeaders || {}),
      },
    );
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

    const existing = await authDb
      .prepare('SELECT id FROM users WHERE email = ?')
      .bind(email)
      .first<{ id: string }>();

    if (existing) {
      return errorResponse('An account with this email already exists. Switch to Sign In to log in.', 409);
    }

    const id = makeId('usr');
    const now = new Date().toISOString();
    const passwordHash = await hashPassword(password);

    await authDb
      .prepare(
        'INSERT INTO users (id, email, display_name, password_hash, role, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      )
      .bind(id, email, displayName, passwordHash, 'user', now, now)
      .run();

    const user: AuthUserPayload = { id, email, displayName, role: 'user' };
    const token = await signAuthToken(user, env);
    return jsonResponse({ token, user }, 201, noIndexExtraHeaders);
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

      const existing = await authDb
        .prepare('SELECT id, email, display_name, role FROM users WHERE email = ?')
        .bind(email)
        .first<{ id: string; email: string; display_name: string; role: string }>();

      const now = new Date().toISOString();
      let user: AuthUserPayload;
      if (existing) {
        if (existing.role !== 'admin') {
          await authDb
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
        await authDb
          .prepare(
            'INSERT INTO users (id, email, display_name, password_hash, role, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
          )
          .bind(id, email, 'Site Owner', placeholderHash, 'admin', now, now)
          .run();
        user = { id, email, displayName: 'Site Owner', role: 'admin' };
      }

      const token = await signAuthToken(user, env);
      return jsonResponse(
        { token, user },
        200,
        {
          'Set-Cookie': buildPreviewSessionCookie(token, request, env),
          ...(noIndexExtraHeaders || {}),
        },
      );
    }

    const dbUser = await authDb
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
    const headers: Record<string, string> = { ...(noIndexExtraHeaders || {}) };
    if (user.role === 'admin') {
      headers['Set-Cookie'] = buildPreviewSessionCookie(token, request, env);
    }
    return jsonResponse({ token, user }, 200, headers);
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

    const dbUser = await authDb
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

    const recentReset = await authDb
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

    await authDb
      .prepare('UPDATE password_resets SET used_at = ? WHERE user_id = ? AND used_at IS NULL')
      .bind(nowIso, dbUser.id)
      .run();

    await authDb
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
      await authDb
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
      resetRow = await authDb
        .prepare(
          'SELECT id, user_id, email, code_hash, expires_at, used_at, attempts FROM password_resets WHERE token_hash = ? LIMIT 1',
        )
        .bind(tokenHash)
        .first<ResetRow>();
    } else {
      if (!isValidEmail(email) || !/^\d{6}$/.test(code)) {
        return errorResponse('Please enter your email address and the 6-digit verification code.', 400);
      }
      resetRow = await authDb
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
        await authDb
          .prepare('UPDATE password_resets SET attempts = attempts + 1 WHERE id = ?')
          .bind(resetRow.id)
          .run();
        return errorResponse('Incorrect verification code. Please check your email and try again.', 400);
      }
    }

    const targetUser = await authDb
      .prepare('SELECT id, email, display_name, role FROM users WHERE id = ?')
      .bind(resetRow.user_id)
      .first<{ id: string; email: string; display_name: string; role: string }>();

    if (!targetUser) {
      return errorResponse('Account not found.', 404);
    }

    if (targetUser.role === 'admin' && newPassword.length < 8) {
      return errorResponse('Owner password must be at least 8 characters long.');
    }

    const consumeResult = await authDb
      .prepare('UPDATE password_resets SET used_at = ? WHERE id = ? AND used_at IS NULL')
      .bind(nowIso, resetRow.id)
      .run();

    if ((consumeResult.meta?.changes ?? 0) !== 1) {
      return errorResponse('This reset link or code has already been used.', 400);
    }

    const newHash = await hashPassword(newPassword);
    await authDb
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
    const headers: Record<string, string> = { ...(noIndexExtraHeaders || {}) };
    if (user.role === 'admin') {
      headers['Set-Cookie'] = buildPreviewSessionCookie(token, request, env);
    }
    return jsonResponse({ ok: true, token, user }, 200, headers);
  }

  // Public + Preview Admin Content Read
  if (method === 'GET' && path === '/api/content') {
    const wantsPreview = previewEnv || url.searchParams.get('preview') === '1';
    const authUser = await authenticatePreviewAdmin(request, env);
    if (wantsPreview && !authUser) {
      return errorResponse('Authentication required for preview content.', 401, {
        'X-Robots-Tag': NOINDEX_HEADER_VALUE,
      });
    }

    const adminMode = authUser?.role === 'admin';
    if (adminMode) {
      const { previewDb } = await ensurePreviewInitialized(env);
      const [configRow, offersResult, winnersResult, reviewsResult, faqsResult] = await Promise.all([
        previewDb
          .prepare('SELECT config_json FROM site_config WHERE id = ?')
          .bind('main')
          .first<{ config_json: string }>(),
        previewDb
          .prepare(
            `SELECT id, name, brand, url, amount, color, image, desc, claimed, badge_text, button_text, slug,
                    seo_title, category, meta_description, primary_keyword, secondary_keywords, h1_heading, seo_intro,
                    detailed_content, offer_details, details, eligibility, how_it_works, terms, faqs,
                    verified_source, verification_source, last_verified_at, last_verified_date, featured_image, image_alt,
                    active, sort_order, replacement_slug, workflow_status, published_at, published_by
             FROM offers ORDER BY sort_order ASC, created_at ASC LIMIT 200`,
          )
          .all<OfferRow>(),
        previewDb
          .prepare(
            'SELECT id, name, location, item, status, avatar_url, sort_order FROM winners ORDER BY sort_order ASC, created_at ASC LIMIT 100',
          )
          .all<WinnerRow>(),
        previewDb
          .prepare('SELECT id, name, city, comment, rating, approved, author_id FROM reviews ORDER BY created_at DESC LIMIT 100')
          .all<ReviewRow>(),
        previewDb
          .prepare('SELECT id, question, answer, active, sort_order FROM faqs ORDER BY sort_order ASC, created_at ASC LIMIT 100')
          .all<FaqRow>(),
      ]);

      let siteConfig = DEFAULT_SEED_SITE_CONFIG;
      if (configRow?.config_json) {
        try {
          siteConfig = sanitizeSiteConfigServer(JSON.parse(configRow.config_json), true);
        } catch {
          siteConfig = DEFAULT_SEED_SITE_CONFIG;
        }
      }

      const isSameDb = !env.DB || env.DB === previewDb;
      const prodOffersMap = new Map<string, OfferRow>();
      if (env.DB && env.DB !== previewDb) {
        await ensureInitialized(env.DB);
        const [prodOffersRes, prodReviewsRes] = await Promise.all([
          env.DB
            .prepare(
              `SELECT id, name, brand, url, amount, color, image, desc, claimed, badge_text, button_text, slug,
                      seo_title, category, meta_description, primary_keyword, secondary_keywords, h1_heading, seo_intro,
                      detailed_content, offer_details, details, eligibility, how_it_works, terms, faqs,
                      verified_source, verification_source, last_verified_at, last_verified_date, featured_image, image_alt,
                      active, sort_order, replacement_slug, workflow_status, published_at, published_by
               FROM offers LIMIT 200`,
            )
            .all<OfferRow>(),
          env.DB
            .prepare(
              'SELECT id, name, city, comment, rating, approved, author_id, created_at, updated_at FROM reviews LIMIT 100',
            )
            .all<ReviewRow & { created_at: string; updated_at: string }>(),
        ]);
        for (const row of prodOffersRes.results ?? []) {
          prodOffersMap.set(row.id, row);
        }

        // Pull any visitor-submitted reviews from Prod DB into Preview DB if not yet present
        const existingPreviewReviewIds = new Set((reviewsResult.results ?? []).map((r) => r.id));
        const missingReviews = (prodReviewsRes.results ?? []).filter(
          (r) => !existingPreviewReviewIds.has(r.id),
        );
        if (missingReviews.length > 0) {
          await previewDb.batch(
            missingReviews.map((r) =>
              previewDb
                .prepare(
                  'INSERT OR IGNORE INTO reviews (id, name, city, comment, rating, approved, author_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
                )
                .bind(r.id, r.name, r.city, r.comment, r.rating, r.approved, r.author_id, r.created_at, r.updated_at),
            ),
          );
          for (const r of missingReviews) {
            reviewsResult.results.unshift(r);
          }
        }
      }

      const offersWithSync = (offersResult.results ?? []).map((row) => {
        const mapped = mapOfferRow(row);
        if (isSameDb) {
          const isPublished = Boolean(mapped.active && mapped.workflowStatus === 'published');
          return {
            ...mapped,
            publishedInProd: isPublished,
            prodActive: Boolean(mapped.active),
            hasUnpublishedChanges: mapped.workflowStatus === 'draft',
          };
        }
        const prodRow = prodOffersMap.get(row.id);
        const prodMapped = prodRow ? mapOfferRow(prodRow) : null;
        const publishedInProd = Boolean(
          prodMapped && prodMapped.active && prodMapped.workflowStatus === 'published',
        );
        const hasUnpublishedChanges =
          mapped.workflowStatus === 'draft' ||
          !prodMapped ||
          prodMapped.name !== mapped.name ||
          prodMapped.brand !== mapped.brand ||
          prodMapped.url !== mapped.url ||
          prodMapped.amount !== mapped.amount ||
          prodMapped.desc !== mapped.desc ||
          prodMapped.slug !== mapped.slug ||
          (prodMapped.seoTitle ?? '') !== (mapped.seoTitle ?? '') ||
          prodMapped.metaDescription !== mapped.metaDescription ||
          (prodMapped.primaryKeyword ?? '') !== (mapped.primaryKeyword ?? '') ||
          (prodMapped.secondaryKeywords ?? '') !== (mapped.secondaryKeywords ?? '') ||
          (prodMapped.h1Heading ?? '') !== (mapped.h1Heading ?? '') ||
          (prodMapped.seoIntro ?? '') !== (mapped.seoIntro ?? '') ||
          (prodMapped.detailedContent ?? '') !== (mapped.detailedContent ?? '') ||
          (prodMapped.offerDetails ?? '') !== (mapped.offerDetails ?? '') ||
          JSON.stringify(prodMapped.faqs ?? []) !== JSON.stringify(mapped.faqs ?? []) ||
          (prodMapped.featuredImage ?? '') !== (mapped.featuredImage ?? '') ||
          (prodMapped.imageAlt ?? '') !== (mapped.imageAlt ?? '') ||
          (prodMapped.replacementSlug ?? '') !== (mapped.replacementSlug ?? '') ||
          prodMapped.image !== mapped.image ||
          prodMapped.active !== mapped.active;
        return {
          ...mapped,
          publishedInProd,
          prodActive: Boolean(prodMapped?.active),
          hasUnpublishedChanges,
        };
      });

      return jsonResponse(
        {
          siteConfig,
          offers: offersWithSync,
          winners: (winnersResult.results || []).map(mapWinnerRow),
          reviews: (reviewsResult.results || []).map(mapReviewRow),
          faqs: (faqsResult.results || []).map(mapFaqRow),
          isDatabaseSeeded: Boolean(configRow),
          previewIsolated: !isSameDb,
        },
        200,
        { 'X-Robots-Tag': NOINDEX_HEADER_VALUE },
      );
    }

    if (!env.DB) {
      return errorResponse('Production database binding "DB" is not configured.', 503);
    }

    const [configRow, offersResult, winnersResult, reviewsResult, faqsResult] = await Promise.all([
      env.DB.prepare('SELECT config_json FROM site_config WHERE id = ?')
        .bind('main')
        .first<{ config_json: string }>(),
      env.DB.prepare(
        `SELECT id, name, brand, url, amount, color, image, desc, claimed, badge_text, button_text, slug,
                seo_title, category, meta_description, primary_keyword, secondary_keywords, h1_heading, seo_intro,
                detailed_content, offer_details, details, eligibility, how_it_works, terms, faqs,
                verified_source, verification_source, last_verified_at, last_verified_date, featured_image, image_alt,
                active, sort_order, replacement_slug, workflow_status, published_at, published_by
         FROM offers WHERE active = 1 AND workflow_status = 'published' ORDER BY sort_order ASC, created_at ASC LIMIT 100`,
      ).all<OfferRow>(),
      env.DB.prepare(
        "SELECT id, name, location, item, status, avatar_url, sort_order FROM winners WHERE status IN ('Verified', 'Dispatched') ORDER BY sort_order ASC, created_at ASC LIMIT 100",
      ).all<WinnerRow>(),
      env.DB.prepare(
        'SELECT id, name, city, comment, rating, approved, author_id FROM reviews WHERE approved = 1 ORDER BY created_at DESC LIMIT 100',
      ).all<ReviewRow>(),
      env.DB.prepare(
        'SELECT id, question, answer, active, sort_order FROM faqs WHERE active = 1 ORDER BY sort_order ASC, created_at ASC LIMIT 100',
      ).all<FaqRow>(),
    ]);

    let siteConfig = DEFAULT_SEED_SITE_CONFIG;
    if (configRow?.config_json) {
      try {
        siteConfig = sanitizeSiteConfigServer(JSON.parse(configRow.config_json), true);
      } catch {
        siteConfig = DEFAULT_SEED_SITE_CONFIG;
      }
    }

    return jsonResponse({
      siteConfig,
      offers: (offersResult.results || []).map(mapOfferRow),
      winners: (winnersResult.results || []).map(mapWinnerRow),
      reviews: (reviewsResult.results || []).map(mapReviewRow),
      faqs: (faqsResult.results || []).map(mapFaqRow),
      isDatabaseSeeded: Boolean(configRow),
    });
  }

  // Authenticated Review Submission (Regular users create pending reviews; admins write to preview)
  if (method === 'POST' && path === '/api/reviews') {
    const authUser = await authenticateRequest(request, env);
    if (!authUser) {
      return errorResponse('Please sign in to submit a review.', 401, noIndexExtraHeaders);
    }

    const body = await parseJsonBody<Partial<ReviewItem>>(request);
    if (!body) return errorResponse('Invalid review payload.');

    const targetDb =
      authUser.role === 'admin' || previewEnv
        ? (await ensurePreviewInitialized(env)).previewDb
        : env.DB;
    if (!targetDb) {
      return errorResponse('Database binding is not configured.', 503);
    }

    const id = makeId('rev');
    const approved = authUser.role === 'admin' ? Boolean(body.approved) : false;
    const sanitized = sanitizeReviewServer(body, authUser.id, approved);
    const now = new Date().toISOString();

    await targetDb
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

    return jsonResponse({ review: { ...sanitized, id } }, 201, noIndexExtraHeaders);
  }

  // Authenticated Isolated Preview Media Asset Serve
  if (method === 'GET' && path.startsWith('/api/preview/media/')) {
    const authAdmin = await authenticatePreviewAdmin(request, env);
    if (!authAdmin) {
      return errorResponse('Authentication required for preview media.', 401, {
        'X-Robots-Tag': NOINDEX_HEADER_VALUE,
      });
    }

    const id = path.slice('/api/preview/media/'.length);
    if (!id || !BLUEPRINT_LIMITS.idRegex.test(id)) {
      return errorResponse('Invalid media asset ID.', 400, {
        'X-Robots-Tag': NOINDEX_HEADER_VALUE,
      });
    }

    const { previewDb, previewBucket } = await ensurePreviewInitialized(env);

    if (previewBucket) {
      const r2Obj = await previewBucket.get(`preview/media/${id}`);
      if (r2Obj) {
        const bodyBuf = await r2Obj.arrayBuffer();
        return new Response(bodyBuf, {
          status: 200,
          headers: {
            'Content-Type': sanitizeMimeType(r2Obj.httpMetadata?.contentType),
            'Cache-Control': 'private, no-store, no-cache, must-revalidate',
            'X-Robots-Tag': NOINDEX_HEADER_VALUE,
            'X-Content-Type-Options': 'nosniff',
          },
        });
      }
    }

    const mediaRow = await previewDb
      .prepare('SELECT mime_type, data_base64 FROM media_assets WHERE id = ? LIMIT 1')
      .bind(id)
      .first<{ mime_type: string; data_base64: string }>();

    if (!mediaRow || !mediaRow.data_base64) {
      return errorResponse('Preview media asset not found.', 404, {
        'X-Robots-Tag': NOINDEX_HEADER_VALUE,
      });
    }

    try {
      const bytes = decodeStandardBase64(mediaRow.data_base64);
      return new Response(bytes.slice().buffer, {
        status: 200,
        headers: {
          'Content-Type': sanitizeMimeType(mediaRow.mime_type),
          'Cache-Control': 'private, no-store, no-cache, must-revalidate',
          'X-Robots-Tag': NOINDEX_HEADER_VALUE,
          'X-Content-Type-Options': 'nosniff',
        },
      });
    } catch {
      return errorResponse('Corrupted preview media asset.', 500, {
        'X-Robots-Tag': NOINDEX_HEADER_VALUE,
      });
    }
  }

  // Public Production Media Asset Serve (isolated to Prod storage unless APP_ENV=preview)
  if (method === 'GET' && path.startsWith('/api/media/')) {
    const id = path.slice('/api/media/'.length);
    if (!id || !BLUEPRINT_LIMITS.idRegex.test(id)) {
      return errorResponse('Invalid media asset ID.', 400, noIndexExtraHeaders);
    }

    if (previewEnv) {
      const authAdmin = await authenticatePreviewAdmin(request, env);
      if (!authAdmin) {
        return errorResponse('Authentication required in preview environment.', 401, {
          'X-Robots-Tag': NOINDEX_HEADER_VALUE,
        });
      }
      const { previewDb, previewBucket } = await ensurePreviewInitialized(env);
      if (previewBucket) {
        const obj = await previewBucket.get(`preview/media/${id}`);
        if (obj) {
          return new Response(await obj.arrayBuffer(), {
            status: 200,
            headers: {
              'Content-Type': sanitizeMimeType(obj.httpMetadata?.contentType),
              'Cache-Control': 'private, no-store',
              'X-Robots-Tag': NOINDEX_HEADER_VALUE,
              'X-Content-Type-Options': 'nosniff',
            },
          });
        }
      }
      const previewRow = await previewDb
        .prepare('SELECT mime_type, data_base64 FROM media_assets WHERE id = ? LIMIT 1')
        .bind(id)
        .first<{ mime_type: string; data_base64: string }>();
      if (!previewRow || !previewRow.data_base64) {
        return errorResponse('Media asset not found.', 404, { 'X-Robots-Tag': NOINDEX_HEADER_VALUE });
      }
      const bytes = decodeStandardBase64(previewRow.data_base64);
      return new Response(bytes.slice().buffer, {
        status: 200,
        headers: {
          'Content-Type': sanitizeMimeType(previewRow.mime_type),
          'Cache-Control': 'private, no-store',
          'X-Robots-Tag': NOINDEX_HEADER_VALUE,
          'X-Content-Type-Options': 'nosniff',
        },
      });
    }

    const prodBucket = getProdMediaBucketOrNull(env);
    if (prodBucket) {
      const prodObj = await prodBucket.get(`prod/media/${id}`);
      if (prodObj) {
        return new Response(await prodObj.arrayBuffer(), {
          status: 200,
          headers: {
            'Content-Type': sanitizeMimeType(prodObj.httpMetadata?.contentType),
            'Cache-Control': 'public, max-age=31536000, immutable',
            'X-Content-Type-Options': 'nosniff',
          },
        });
      }
    }

    if (!env.DB) {
      return errorResponse('Production media storage unavailable.', 503);
    }

    const mediaRow = await env.DB
      .prepare('SELECT mime_type, data_base64 FROM media_assets WHERE id = ? LIMIT 1')
      .bind(id)
      .first<{ mime_type: string; data_base64: string }>();

    if (!mediaRow || !mediaRow.data_base64) {
      return errorResponse('Media asset not found.', 404);
    }

    try {
      const bytes = decodeStandardBase64(mediaRow.data_base64);
      const bodyBuffer = bytes.slice().buffer;
      return new Response(bodyBuffer, {
        status: 200,
        headers: {
          'Content-Type': sanitizeMimeType(mediaRow.mime_type),
          'Cache-Control': 'public, max-age=31536000, immutable',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    } catch {
      return errorResponse('Corrupted media asset.', 500);
    }
  }

  // Admin Guard for all /api/admin/* endpoints (strict Bearer header auth)
  if (path.startsWith('/api/admin/')) {
    const authUser = await authenticateRequest(request, env);
    if (!authUser) {
      return errorResponse('Authentication required.', 401, {
        'X-Robots-Tag': NOINDEX_HEADER_VALUE,
      });
    }
    if (authUser.role !== 'admin') {
      return errorResponse('Forbidden: admin access required.', 403, {
        'X-Robots-Tag': NOINDEX_HEADER_VALUE,
      });
    }

    // Upload Image Asset -> Isolated PREVIEW storage only (never written to Prod until Publish)
    if (method === 'POST' && (path === '/api/admin/media' || path === '/api/admin/preview/media')) {
      const { previewDb, previewBucket } = await ensurePreviewInitialized(env);
      const body = await parseJsonBody<{ dataUrl?: string }>(request);
      const rawDataUrl = typeof body?.dataUrl === 'string' ? body.dataUrl.trim() : '';
      const commaIdx = rawDataUrl.indexOf(',');
      const normalizedDataUrl =
        commaIdx > 0
          ? `${rawDataUrl.slice(0, commaIdx + 1)}${rawDataUrl.slice(commaIdx + 1).replace(/\s+/g, '')}`
          : rawDataUrl;
      const match = normalizedDataUrl.match(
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

      if (previewBucket) {
        await previewBucket.put(`preview/media/${id}`, bytes, {
          httpMetadata: { contentType: mimeType },
        });
      }

      await previewDb
        .prepare(
          'INSERT INTO media_assets (id, mime_type, data_base64, size_bytes, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        )
        .bind(id, mimeType, previewBucket ? '' : base64Payload, bytes.byteLength, authUser.id, now)
        .run();

      const isSingleDbMedia = Boolean(env.DB && previewDb === env.DB && !previewBucket);
      return jsonResponse(
        {
          id,
          url: isSingleDbMedia ? `/api/media/${id}` : `/api/preview/media/${id}`,
          mimeType,
          sizeBytes: bytes.byteLength,
          storageScope: isSingleDbMedia ? 'production' : 'preview',
        },
        201,
        { 'X-Robots-Tag': NOINDEX_HEADER_VALUE },
      );
    }

    // Update Site Config -> Isolated PREVIEW_DB only
    if (method === 'PUT' && path === '/api/admin/site-config') {
      const { previewDb } = await ensurePreviewInitialized(env);
      const body = await parseJsonBody<SiteConfig>(request);
      if (!body) return errorResponse('Invalid site configuration payload.');

      const sanitized = sanitizeSiteConfigServer(body, true);
      const now = new Date().toISOString();
      await previewDb
        .prepare(
          `INSERT INTO site_config (id, config_json, updated_at, updated_by)
           VALUES (?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET config_json = excluded.config_json, updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
        )
        .bind('main', JSON.stringify(sanitized), now, authUser.id)
        .run();

      return jsonResponse(
        { siteConfig: sanitized, savedTo: 'preview' },
        200,
        { 'X-Robots-Tag': NOINDEX_HEADER_VALUE },
      );
    }

    // Publish Site Config + FAQs + Winners + Reviews from PREVIEW_DB -> Production DB
    if (method === 'POST' && path === '/api/admin/site/publish') {
      const { previewDb, previewBucket } = await ensurePreviewInitialized(env);
      if (!env.DB) {
        return errorResponse(
          'Production database binding "DB" is not configured.',
          503,
          { 'X-Robots-Tag': NOINDEX_HEADER_VALUE },
        );
      }
      if (isPreviewAppEnv(env) && env.DB === previewDb) {
        return errorResponse(
          'Production database binding "DB" is not isolated from PREVIEW_DB in preview environment.',
          503,
          { 'X-Robots-Tag': NOINDEX_HEADER_VALUE },
        );
      }
      const isSingleDb = env.DB === previewDb;
      if (!isSingleDb) {
        await ensureInitialized(env.DB);
      }
      const prodBucket = getProdMediaBucketOrNull(env);

      const [configRow, previewFaqs, previewWinners, previewReviews] = await Promise.all([
        previewDb
          .prepare('SELECT config_json FROM site_config WHERE id = ?')
          .bind('main')
          .first<{ config_json: string }>(),
        previewDb
          .prepare(
            'SELECT id, question, answer, active, sort_order, created_at, updated_at FROM faqs ORDER BY sort_order ASC',
          )
          .all<FaqRow & { created_at: string; updated_at: string }>(),
        previewDb
          .prepare(
            'SELECT id, name, location, item, status, avatar_url, sort_order, created_at, updated_at FROM winners ORDER BY sort_order ASC',
          )
          .all<WinnerRow & { created_at: string; updated_at: string }>(),
        previewDb
          .prepare(
            'SELECT id, name, city, comment, rating, approved, author_id, created_at, updated_at FROM reviews ORDER BY created_at DESC',
          )
          .all<ReviewRow & { created_at: string; updated_at: string }>(),
      ]);

      const parsedConfig = configRow?.config_json
        ? sanitizeSiteConfigServer(JSON.parse(configRow.config_json), true)
        : DEFAULT_SEED_SITE_CONFIG;

      const [logoUrl, faviconUrl, footerIconUrl, heroImageUrl] = await Promise.all([
        promotePreviewMediaUrlToProd(parsedConfig.logoUrl, env, previewDb, env.DB, previewBucket, prodBucket, authUser.id),
        promotePreviewMediaUrlToProd(parsedConfig.faviconUrl, env, previewDb, env.DB, previewBucket, prodBucket, authUser.id),
        promotePreviewMediaUrlToProd(parsedConfig.footerIconUrl, env, previewDb, env.DB, previewBucket, prodBucket, authUser.id),
        promotePreviewMediaUrlToProd(parsedConfig.heroImageUrl, env, previewDb, env.DB, previewBucket, prodBucket, authUser.id),
      ]);

      const promotedConfig: SiteConfig = {
        ...parsedConfig,
        logoUrl,
        faviconUrl,
        footerIconUrl,
        heroImageUrl,
      };
      const now = new Date().toISOString();

      if (isSingleDb) {
        await env.DB
          .prepare(
            `INSERT INTO site_config (id, config_json, updated_at, updated_by)
             VALUES (?, ?, ?, ?)
             ON CONFLICT(id) DO UPDATE SET config_json = excluded.config_json, updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
          )
          .bind('main', JSON.stringify(promotedConfig), now, authUser.id)
          .run();

        return jsonResponse(
          { siteConfig: promotedConfig, publishedTo: 'production' },
          200,
          { 'X-Robots-Tag': NOINDEX_HEADER_VALUE },
        );
      }

      const prodStmts: D1PreparedStatement[] = [
        env.DB
          .prepare(
            `INSERT INTO site_config (id, config_json, updated_at, updated_by)
             VALUES (?, ?, ?, ?)
             ON CONFLICT(id) DO UPDATE SET config_json = excluded.config_json, updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
          )
          .bind('main', JSON.stringify(promotedConfig), now, authUser.id),
        env.DB.prepare('DELETE FROM faqs'),
        env.DB.prepare('DELETE FROM winners'),
      ];

      for (const f of previewFaqs.results ?? []) {
        prodStmts.push(
          env.DB
            .prepare(
              'INSERT INTO faqs (id, question, answer, active, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
            )
            .bind(f.id, f.question, f.answer, f.active, f.sort_order, f.created_at || now, now),
        );
      }

      for (const w of previewWinners.results ?? []) {
        const avatarUrl = await promotePreviewMediaUrlToProd(
          w.avatar_url,
          env,
          previewDb,
          env.DB,
          previewBucket,
          prodBucket,
          authUser.id,
        );
        prodStmts.push(
          env.DB
            .prepare(
              'INSERT INTO winners (id, name, location, item, status, avatar_url, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
            )
            .bind(w.id, w.name, w.location, w.item, w.status, avatarUrl, w.sort_order, w.created_at || now, now),
        );
      }

      for (const r of previewReviews.results ?? []) {
        prodStmts.push(
          env.DB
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
            .bind(r.id, r.name, r.city, r.comment, r.rating, r.approved, r.author_id, r.created_at || now, now),
        );
      }

      await env.DB.batch(prodStmts);
      await previewDb
        .prepare('UPDATE site_config SET config_json = ?, updated_at = ?, updated_by = ? WHERE id = ?')
        .bind(JSON.stringify(promotedConfig), now, authUser.id, 'main')
        .run();

      return jsonResponse(
        { siteConfig: promotedConfig, publishedTo: 'production' },
        200,
        { 'X-Robots-Tag': NOINDEX_HEADER_VALUE },
      );
    }

    // Gemini SEO Suggestion Generator (Draft-only, strictly grounded, never auto-published)
    if (method === 'POST' && path === '/api/admin/offers/seo-suggest') {
      const apiKey = sanitizeSecretToken(env.GEMINI_API_KEY);
      if (!apiKey) {
        return errorResponse(
          'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY to enable Auto-Generate SEO.',
          503,
          { 'X-Robots-Tag': NOINDEX_HEADER_VALUE },
        );
      }

      const body = await parseJsonBody<Partial<OfferItem> & { offer?: Partial<OfferItem> }>(request);
      if (!body) {
        return errorResponse('Invalid SEO generation payload.', 400, {
          'X-Robots-Tag': NOINDEX_HEADER_VALUE,
        });
      }

      const rawOffer = body.offer && typeof body.offer === 'object' ? body.offer : body;
      const offerFacts = {
        name: String(rawOffer.name ?? '').trim().slice(0, BLUEPRINT_LIMITS.offerNameMax),
        brand: String(rawOffer.brand ?? '').trim().slice(0, BLUEPRINT_LIMITS.offerBrandMax),
        amount: String(rawOffer.amount ?? '').trim().slice(0, BLUEPRINT_LIMITS.offerAmountMax),
        category: String(rawOffer.category ?? DEFAULT_OFFER_CATEGORY).trim().slice(0, BLUEPRINT_LIMITS.offerCategoryMax),
        url: String(rawOffer.url ?? '').trim().slice(0, BLUEPRINT_LIMITS.urlMax),
        badgeText: String(rawOffer.badgeText ?? '').trim().slice(0, BLUEPRINT_LIMITS.offerBadgeMax),
        desc: String(rawOffer.desc ?? '').trim().slice(0, BLUEPRINT_LIMITS.offerDescMax),
        eligibility: String(rawOffer.eligibility ?? '').trim().slice(0, BLUEPRINT_LIMITS.offerEligibilityMax),
        howItWorks: String(rawOffer.howItWorks ?? '').trim().slice(0, BLUEPRINT_LIMITS.offerHowItWorksMax),
        terms: String(rawOffer.terms ?? '').trim().slice(0, BLUEPRINT_LIMITS.offerTermsMax),
        verificationSource: String(rawOffer.verificationSource ?? rawOffer.verifiedSource ?? '')
          .trim()
          .slice(0, BLUEPRINT_LIMITS.offerSourceMax),
        lastVerifiedDate: String(rawOffer.lastVerifiedDate ?? rawOffer.lastVerifiedAt ?? '')
          .trim()
          .slice(0, BLUEPRINT_LIMITS.offerVerifiedAtMax),
      };

      if (!offerFacts.name && !offerFacts.brand) {
        return errorResponse(
          'Enter at least the Offer Title or Brand Name before generating SEO suggestions.',
          400,
          { 'X-Robots-Tag': NOINDEX_HEADER_VALUE },
        );
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const systemInstruction = [
        'You are an editorial SEO specialist for Reward Radar US, an independent informational directory for US promotional reward offers and public unclaimed-property resources.',
        'STRICT GROUNDING & COMPLIANCE GUARDRAILS:',
        '1. Use ONLY the facts provided in the JSON input. NEVER invent extra dollar amounts, bonus percentages, discounts, promo codes, user ratings, review counts, payout speed guarantees, deadlines, or fake urgency.',
        '2. NEVER fabricate verification sources, audit dates, official affiliations, or endorsements. Always frame promotional brands neutrally as independent directory listings.',
        '3. Avoid keyword stuffing: write natural, clear, helpful US English copy. Include at most 1 concise primary keyword and 3 to 5 distinct secondary keywords separated by commas.',
        '4. SEO constraints: seoTitle <= 62 characters; metaDescription strictly 140-160 characters; slug must be clean lowercase kebab-case without stop-word bloat; h1Heading must be clear and non-clickbait.',
        '5. Content structure: provide a concise seoIntro (2 sentences), offerDetails (factual bullet-style summary), detailedContent (2 short informative paragraphs), eligibility (grounded US 18+ / partner terms note), howItWorks (3-4 clear newline-separated steps), terms (neutral independent disclosure), 3-4 grounded faqs (question & answer pairs), and concise accessible imageAlt text.',
      ].join('\n');

      const responseSchema = {
        type: Type.OBJECT,
        properties: {
          slug: { type: Type.STRING },
          seoTitle: { type: Type.STRING },
          metaDescription: { type: Type.STRING },
          primaryKeyword: { type: Type.STRING },
          secondaryKeywords: { type: Type.STRING },
          h1Heading: { type: Type.STRING },
          seoIntro: { type: Type.STRING },
          offerDetails: { type: Type.STRING },
          detailedContent: { type: Type.STRING },
          eligibility: { type: Type.STRING },
          howItWorks: { type: Type.STRING },
          terms: { type: Type.STRING },
          faqs: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                question: { type: Type.STRING },
                answer: { type: Type.STRING },
              },
              required: ['question', 'answer'],
            },
          },
          imageAlt: { type: Type.STRING },
        },
        required: [
          'slug',
          'seoTitle',
          'metaDescription',
          'primaryKeyword',
          'secondaryKeywords',
          'h1Heading',
          'seoIntro',
          'offerDetails',
          'detailedContent',
          'eligibility',
          'howItWorks',
          'terms',
          'faqs',
          'imageAlt',
        ],
      };

      let generatedText = '';
      try {
        const result = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Generate editable, grounded SEO metadata and structured offer copy for this listing:\n${JSON.stringify(offerFacts, null, 2)}`,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema,
          },
        });
        generatedText = result.text ?? '';
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gemini SEO generation request failed.';
        return errorResponse(`Gemini SEO generation failed: ${msg}`, 502, {
          'X-Robots-Tag': NOINDEX_HEADER_VALUE,
        });
      }

      let parsedRaw: Partial<OfferSeoSuggestion> | null = null;
      try {
        parsedRaw = JSON.parse(generatedText) as Partial<OfferSeoSuggestion>;
      } catch {
        return errorResponse('Gemini returned invalid JSON for SEO suggestions.', 502, {
          'X-Robots-Tag': NOINDEX_HEADER_VALUE,
        });
      }

      const rawSlug = slugifyOfferTitle(String(parsedRaw?.slug || offerFacts.name || offerFacts.brand))
        .slice(0, BLUEPRINT_LIMITS.offerSlugMax);
      const secondaryList = Array.from(
        new Set(
          String(parsedRaw?.secondaryKeywords ?? '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        ),
      )
        .slice(0, 6)
        .join(', ')
        .slice(0, BLUEPRINT_LIMITS.offerSecondaryKeywordsMax);

      const suggestion: OfferSeoSuggestion = {
        slug: rawSlug,
        seoTitle: String(parsedRaw?.seoTitle ?? '').trim().slice(0, BLUEPRINT_LIMITS.offerSeoTitleMax),
        metaDescription: String(parsedRaw?.metaDescription ?? '')
          .trim()
          .slice(0, BLUEPRINT_LIMITS.offerMetaDescMax),
        primaryKeyword: String(parsedRaw?.primaryKeyword ?? '')
          .trim()
          .slice(0, BLUEPRINT_LIMITS.offerPrimaryKeywordMax),
        secondaryKeywords: secondaryList,
        h1Heading: String(parsedRaw?.h1Heading ?? '').trim().slice(0, BLUEPRINT_LIMITS.offerH1HeadingMax),
        seoIntro: String(parsedRaw?.seoIntro ?? '').trim().slice(0, BLUEPRINT_LIMITS.offerSeoIntroMax),
        offerDetails: String(parsedRaw?.offerDetails ?? '').trim().slice(0, BLUEPRINT_LIMITS.offerDetailsMax),
        detailedContent: String(parsedRaw?.detailedContent ?? '')
          .trim()
          .slice(0, BLUEPRINT_LIMITS.offerDetailedContentMax),
        eligibility: String(parsedRaw?.eligibility ?? '').trim().slice(0, BLUEPRINT_LIMITS.offerEligibilityMax),
        howItWorks: String(parsedRaw?.howItWorks ?? '').trim().slice(0, BLUEPRINT_LIMITS.offerHowItWorksMax),
        terms: String(parsedRaw?.terms ?? '').trim().slice(0, BLUEPRINT_LIMITS.offerTermsMax),
        faqs: sanitizeOfferFaqs(parsedRaw?.faqs).slice(0, 5),
        imageAlt: String(parsedRaw?.imageAlt ?? '').trim().slice(0, BLUEPRINT_LIMITS.offerImageAltMax),
      };

      return jsonResponse(
        {
          suggestion,
          groundedFactsOnly: true,
          autoPublished: false,
          savedToProd: false,
        },
        200,
        { 'X-Robots-Tag': NOINDEX_HEADER_VALUE },
      );
    }

    // Workflow: PREVIEW (render in memory without saving to Production DB)
    if (method === 'POST' && path === '/api/admin/offers/preview') {
      const { previewDb } = await ensurePreviewInitialized(env);
      const body = await parseJsonBody<Partial<OfferItem> & { offer?: Partial<OfferItem>; offerId?: string }>(request);
      if (!body) return errorResponse('Invalid preview payload.');

      const candidate = body.offer && typeof body.offer === 'object' ? body.offer : body;
      let offerToRender: OfferItem;

      if (body.offerId && !candidate.name) {
        const cleanId = normalizeId(body.offerId, 'offer');
        const row = await previewDb
          .prepare(
            `SELECT id, name, brand, url, amount, color, image, desc, claimed, badge_text, button_text, slug,
                    seo_title, category, meta_description, primary_keyword, secondary_keywords, h1_heading, seo_intro,
                    detailed_content, offer_details, details, eligibility, how_it_works, terms, faqs,
                    verified_source, verification_source, last_verified_at, last_verified_date, featured_image, image_alt,
                    active, sort_order, replacement_slug, workflow_status, published_at, published_by
             FROM offers WHERE id = ? LIMIT 1`,
          )
          .bind(cleanId)
          .first<OfferRow>();
        if (!row) {
          return errorResponse('Offer not found in Preview DB.', 404, {
            'X-Robots-Tag': NOINDEX_HEADER_VALUE,
          });
        }
        offerToRender = mapOfferRow(row);
      } else {
        const sanitized = sanitizeOfferServer(candidate);
        offerToRender = {
          ...sanitized,
          id: candidate.id && BLUEPRINT_LIMITS.idRegex.test(candidate.id) ? candidate.id : 'preview-unsaved',
          workflowStatus: 'draft',
        };
      }

      const configRow = await previewDb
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

      const origin = resolveCanonicalOrigin(url, env);
      const rendered = buildStandaloneOfferPreviewHtml(offerToRender, siteConfig, origin);
      return jsonResponse(
        {
          offer: offerToRender,
          previewPath: rendered.previewPath,
          previewHtml: rendered.html,
          meta: {
            title: rendered.title,
            description: rendered.description,
            robots: NOINDEX_HEADER_VALUE,
          },
          savedToProd: false,
        },
        200,
        { 'X-Robots-Tag': NOINDEX_HEADER_VALUE },
      );
    }

    // Workflow: PUBLISH (explicitly copy/upsert approved offer from PREVIEW_DB -> Prod DB; never trust client flags)
    const publishOfferMatch = path.match(/^\/api\/admin\/offers\/([^/]+)\/publish$/);
    if (method === 'POST' && publishOfferMatch) {
      const { previewDb, previewBucket } = await ensurePreviewInitialized(env);
      if (!env.DB) {
        return errorResponse(
          'Production database binding "DB" is not configured.',
          503,
          { 'X-Robots-Tag': NOINDEX_HEADER_VALUE },
        );
      }
      if (isPreviewAppEnv(env) && env.DB === previewDb) {
        return errorResponse(
          'Production database binding "DB" is not isolated from PREVIEW_DB in preview environment.',
          503,
          { 'X-Robots-Tag': NOINDEX_HEADER_VALUE },
        );
      }
      if (env.DB !== previewDb) {
        await ensureInitialized(env.DB);
      }
      const prodBucket = getProdMediaBucketOrNull(env);

      let id = '';
      try {
        id = decodeURIComponent(publishOfferMatch[1]);
      } catch {
        return errorResponse('Invalid offer ID.');
      }
      if (!BLUEPRINT_LIMITS.idRegex.test(id)) {
        return errorResponse('Invalid offer ID.');
      }

      const previewRow = await previewDb
        .prepare(
          `SELECT id, name, brand, url, amount, color, image, desc, claimed, badge_text, button_text, slug,
                  seo_title, category, meta_description, primary_keyword, secondary_keywords, h1_heading, seo_intro,
                  detailed_content, offer_details, details, eligibility, how_it_works, terms, faqs,
                  verified_source, verification_source, last_verified_at, last_verified_date, featured_image, image_alt,
                  active, sort_order, replacement_slug, workflow_status, published_at, published_by
           FROM offers WHERE id = ? LIMIT 1`,
        )
        .bind(id)
        .first<OfferRow>();

      if (!previewRow) {
        return errorResponse('Save the offer draft in Preview before publishing to Production.', 404, {
          'X-Robots-Tag': NOINDEX_HEADER_VALUE,
        });
      }

      const authoritative = sanitizeOfferServer(mapOfferRow(previewRow));
      const [promotedImage, promotedFeaturedImage] = await Promise.all([
        promotePreviewMediaUrlToProd(
          authoritative.image,
          env,
          previewDb,
          env.DB,
          previewBucket,
          prodBucket,
          authUser.id,
        ),
        promotePreviewMediaUrlToProd(
          authoritative.featuredImage || authoritative.image,
          env,
          previewDb,
          env.DB,
          previewBucket,
          prodBucket,
          authUser.id,
        ),
      ]);
      const faqsJson = JSON.stringify(sanitizeOfferFaqs(authoritative.faqs));
      const now = new Date().toISOString();

      await env.DB
        .prepare(
          `INSERT INTO offers (
             id, name, brand, url, amount, color, image, desc, claimed, badge_text, button_text, slug,
             seo_title, category, meta_description, primary_keyword, secondary_keywords, h1_heading, seo_intro,
             detailed_content, offer_details, details, eligibility, how_it_works, terms, faqs,
             verified_source, verification_source, last_verified_at, last_verified_date, featured_image, image_alt,
             active, sort_order, replacement_slug, workflow_status, published_at, published_by, created_at, updated_at
           )
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, 'published', ?, ?, ?, ?)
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
             seo_title = excluded.seo_title,
             category = excluded.category,
             meta_description = excluded.meta_description,
             primary_keyword = excluded.primary_keyword,
             secondary_keywords = excluded.secondary_keywords,
             h1_heading = excluded.h1_heading,
             seo_intro = excluded.seo_intro,
             detailed_content = excluded.detailed_content,
             offer_details = excluded.offer_details,
             details = excluded.details,
             eligibility = excluded.eligibility,
             how_it_works = excluded.how_it_works,
             terms = excluded.terms,
             faqs = excluded.faqs,
             verified_source = excluded.verified_source,
             verification_source = excluded.verification_source,
             last_verified_at = excluded.last_verified_at,
             last_verified_date = excluded.last_verified_date,
             featured_image = excluded.featured_image,
             image_alt = excluded.image_alt,
             active = 1,
             sort_order = excluded.sort_order,
             replacement_slug = excluded.replacement_slug,
             workflow_status = 'published',
             published_at = excluded.published_at,
             published_by = excluded.published_by,
             updated_at = excluded.updated_at`,
        )
        .bind(
          id,
          authoritative.name,
          authoritative.brand,
          authoritative.url,
          authoritative.amount,
          authoritative.color,
          promotedImage,
          authoritative.desc,
          authoritative.claimed,
          authoritative.badgeText,
          authoritative.buttonText,
          authoritative.slug,
          authoritative.seoTitle ?? '',
          authoritative.category,
          authoritative.metaDescription,
          authoritative.primaryKeyword ?? '',
          authoritative.secondaryKeywords ?? '',
          authoritative.h1Heading ?? '',
          authoritative.seoIntro ?? '',
          authoritative.detailedContent ?? authoritative.details,
          authoritative.offerDetails ?? '',
          authoritative.details,
          authoritative.eligibility,
          authoritative.howItWorks,
          authoritative.terms,
          faqsJson,
          authoritative.verifiedSource,
          authoritative.verificationSource ?? authoritative.verifiedSource,
          authoritative.lastVerifiedAt,
          authoritative.lastVerifiedDate ?? authoritative.lastVerifiedAt,
          promotedFeaturedImage,
          authoritative.imageAlt ?? '',
          authoritative.sortOrder,
          authoritative.replacementSlug ?? '',
          now,
          authUser.id,
          now,
          now,
        )
        .run();

      if (env.DB !== previewDb) {
        await previewDb
          .prepare(
            `UPDATE offers SET
               image = ?, featured_image = ?, active = 1, workflow_status = 'published',
               published_at = ?, published_by = ?, updated_at = ?
             WHERE id = ?`,
          )
          .bind(promotedImage, promotedFeaturedImage, now, authUser.id, now, id)
          .run();
      }

      const publishedOffer: OfferItem = {
        ...authoritative,
        id,
        image: promotedImage,
        featuredImage: promotedFeaturedImage,
        active: true,
        workflowStatus: 'published',
        publishedAt: now,
        publishedBy: authUser.id,
        publishedInProd: true,
        prodActive: true,
        hasUnpublishedChanges: false,
      };

      return jsonResponse(
        { offer: publishedOffer, publishedTo: 'production' },
        200,
        { 'X-Robots-Tag': NOINDEX_HEADER_VALUE },
      );
    }

    // Workflow: UNPUBLISH (remove from public Prod visibility & sitemap)
    const unpublishOfferMatch = path.match(/^\/api\/admin\/offers\/([^/]+)\/unpublish$/);
    if (method === 'POST' && unpublishOfferMatch) {
      const { previewDb } = await ensurePreviewInitialized(env);
      let id = '';
      try {
        id = decodeURIComponent(unpublishOfferMatch[1]);
      } catch {
        return errorResponse('Invalid offer ID.');
      }
      if (!BLUEPRINT_LIMITS.idRegex.test(id)) {
        return errorResponse('Invalid offer ID.');
      }

      const now = new Date().toISOString();
      let changes = 0;

      if (env.DB && env.DB !== previewDb) {
        await ensureInitialized(env.DB);
        const res = await env.DB
          .prepare("UPDATE offers SET active = 0, workflow_status = 'unpublished', updated_at = ? WHERE id = ?")
          .bind(now, id)
          .run();
        changes += res.meta?.changes ?? 0;
      }

      const prevRes = await previewDb
        .prepare("UPDATE offers SET active = 0, workflow_status = 'unpublished', updated_at = ? WHERE id = ?")
        .bind(now, id)
        .run();
      changes += prevRes.meta?.changes ?? 0;

      if (changes === 0) {
        return errorResponse('Offer not found.', 404, { 'X-Robots-Tag': NOINDEX_HEADER_VALUE });
      }

      const updatedRow = await previewDb
        .prepare(
          `SELECT id, name, brand, url, amount, color, image, desc, claimed, badge_text, button_text, slug,
                  seo_title, category, meta_description, primary_keyword, secondary_keywords, h1_heading, seo_intro,
                  detailed_content, offer_details, details, eligibility, how_it_works, terms, faqs,
                  verified_source, verification_source, last_verified_at, last_verified_date, featured_image, image_alt,
                  active, sort_order, replacement_slug, workflow_status, published_at, published_by
           FROM offers WHERE id = ? LIMIT 1`,
        )
        .bind(id)
        .first<OfferRow>();

      return jsonResponse(
        {
          offer: updatedRow
            ? {
                ...mapOfferRow(updatedRow),
                publishedInProd: false,
                prodActive: false,
                hasUnpublishedChanges: false,
              }
            : null,
          unpublished: id,
        },
        200,
        { 'X-Robots-Tag': NOINDEX_HEADER_VALUE },
      );
    }

    // Workflow: SAVE DRAFT -> Isolated PREVIEW_DB only (server-enforced workflow_status = 'draft')
    const draftPutMatch = path.match(/^\/api\/admin\/offers\/([^/]+)\/draft$/);
    const legacyOfferPutMatch = path.match(/^\/api\/admin\/offers\/([^/]+)$/);
    if (
      (method === 'POST' && (path === '/api/admin/offers/draft' || path === '/api/admin/offers')) ||
      (method === 'PUT' && (draftPutMatch || legacyOfferPutMatch))
    ) {
      const { previewDb } = await ensurePreviewInitialized(env);
      const body = await parseJsonBody<Partial<OfferItem>>(request);
      if (!body) return errorResponse('Invalid offer payload.');

      let pathId = '';
      const rawMatchedId =
        method === 'PUT' ? draftPutMatch?.[1] || legacyOfferPutMatch?.[1] || '' : '';
      if (rawMatchedId) {
        try {
          pathId = decodeURIComponent(rawMatchedId);
        } catch {
          return errorResponse('Invalid offer ID.');
        }
        if (!BLUEPRINT_LIMITS.idRegex.test(pathId)) return errorResponse('Invalid offer ID.');
      }
      const id = normalizeId(pathId || body.id, 'offer');
      const sanitized = sanitizeOfferServer(body);
      const now = new Date().toISOString();

      const faqsJson = JSON.stringify(sanitizeOfferFaqs(sanitized.faqs));

      await previewDb
        .prepare(
          `INSERT INTO offers (
             id, name, brand, url, amount, color, image, desc, claimed, badge_text, button_text, slug,
             seo_title, category, meta_description, primary_keyword, secondary_keywords, h1_heading, seo_intro,
             detailed_content, offer_details, details, eligibility, how_it_works, terms, faqs,
             verified_source, verification_source, last_verified_at, last_verified_date, featured_image, image_alt,
             active, sort_order, replacement_slug, workflow_status, published_at, published_by, created_at, updated_at
           )
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', '', '', ?, ?)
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
             seo_title = excluded.seo_title,
             category = excluded.category,
             meta_description = excluded.meta_description,
             primary_keyword = excluded.primary_keyword,
             secondary_keywords = excluded.secondary_keywords,
             h1_heading = excluded.h1_heading,
             seo_intro = excluded.seo_intro,
             detailed_content = excluded.detailed_content,
             offer_details = excluded.offer_details,
             details = excluded.details,
             eligibility = excluded.eligibility,
             how_it_works = excluded.how_it_works,
             terms = excluded.terms,
             faqs = excluded.faqs,
             verified_source = excluded.verified_source,
             verification_source = excluded.verification_source,
             last_verified_at = excluded.last_verified_at,
             last_verified_date = excluded.last_verified_date,
             featured_image = excluded.featured_image,
             image_alt = excluded.image_alt,
             active = excluded.active,
             sort_order = excluded.sort_order,
             replacement_slug = excluded.replacement_slug,
             workflow_status = 'draft',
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
          sanitized.seoTitle ?? '',
          sanitized.category,
          sanitized.metaDescription,
          sanitized.primaryKeyword ?? '',
          sanitized.secondaryKeywords ?? '',
          sanitized.h1Heading ?? '',
          sanitized.seoIntro ?? '',
          sanitized.detailedContent ?? sanitized.details,
          sanitized.offerDetails ?? '',
          sanitized.details,
          sanitized.eligibility,
          sanitized.howItWorks,
          sanitized.terms,
          faqsJson,
          sanitized.verifiedSource,
          sanitized.verificationSource ?? sanitized.verifiedSource,
          sanitized.lastVerifiedAt,
          sanitized.lastVerifiedDate ?? sanitized.lastVerifiedAt,
          sanitized.featuredImage ?? sanitized.image,
          sanitized.imageAlt ?? '',
          sanitized.active ? 1 : 0,
          sanitized.sortOrder,
          sanitized.replacementSlug ?? '',
          now,
          now,
        )
        .run();

      let publishedInProd = false;
      let prodActive = false;
      if (env.DB && env.DB !== previewDb) {
        await ensureInitialized(env.DB);
        const prodRow = await env.DB
          .prepare('SELECT active, workflow_status FROM offers WHERE id = ? LIMIT 1')
          .bind(id)
          .first<{ active: number; workflow_status: string }>();
        prodActive = Boolean(prodRow?.active);
        publishedInProd = Boolean(prodRow && prodRow.active && prodRow.workflow_status === 'published');
      }

      return jsonResponse(
        {
          offer: {
            ...sanitized,
            id,
            workflowStatus: 'draft' as const,
            publishedInProd,
            prodActive,
            hasUnpublishedChanges: true,
          },
          savedTo: 'preview',
        },
        200,
        { 'X-Robots-Tag': NOINDEX_HEADER_VALUE },
      );
    }

    // Workflow: DELETE (requires explicit confirmation)
    if (method === 'DELETE' && path.startsWith('/api/admin/offers/')) {
      const { previewDb } = await ensurePreviewInitialized(env);
      const confirmed =
        request.headers.get('X-Confirm-Delete') === 'true' ||
        url.searchParams.get('confirm') === 'true';
      if (!confirmed) {
        return errorResponse(
          'Explicit delete confirmation required (set X-Confirm-Delete: true or ?confirm=true).',
          400,
          { 'X-Robots-Tag': NOINDEX_HEADER_VALUE },
        );
      }

      let id = '';
      try {
        id = decodeURIComponent(path.slice('/api/admin/offers/'.length));
      } catch {
        return errorResponse('Invalid offer ID.');
      }
      if (!BLUEPRINT_LIMITS.idRegex.test(id)) return errorResponse('Invalid offer ID.');

      const scope = url.searchParams.get('scope') === 'preview' ? 'preview' : 'all';
      await previewDb.prepare('DELETE FROM offers WHERE id = ?').bind(id).run();
      if (scope !== 'preview' && env.DB && env.DB !== previewDb) {
        await ensureInitialized(env.DB);
        await env.DB.prepare('DELETE FROM offers WHERE id = ?').bind(id).run();
      }
      return jsonResponse(
        { deleted: id, scope },
        200,
        { 'X-Robots-Tag': NOINDEX_HEADER_VALUE },
      );
    }

    // Winners CRUD -> PREVIEW_DB only
    if ((method === 'POST' && path === '/api/admin/winners') || (method === 'PUT' && path.startsWith('/api/admin/winners/'))) {
      const { previewDb } = await ensurePreviewInitialized(env);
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

      await previewDb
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

      return jsonResponse(
        { winner: { ...sanitized, id }, savedTo: 'preview' },
        200,
        { 'X-Robots-Tag': NOINDEX_HEADER_VALUE },
      );
    }

    if (method === 'DELETE' && path.startsWith('/api/admin/winners/')) {
      const { previewDb } = await ensurePreviewInitialized(env);
      let id = '';
      try {
        id = decodeURIComponent(path.slice('/api/admin/winners/'.length));
      } catch {
        return errorResponse('Invalid winner ID.');
      }
      if (!BLUEPRINT_LIMITS.idRegex.test(id)) return errorResponse('Invalid winner ID.');
      await previewDb.prepare('DELETE FROM winners WHERE id = ?').bind(id).run();
      return jsonResponse({ deleted: id }, 200, { 'X-Robots-Tag': NOINDEX_HEADER_VALUE });
    }

    // Reviews Admin CRUD -> PREVIEW_DB only
    if ((method === 'POST' && path === '/api/admin/reviews') || (method === 'PUT' && path.startsWith('/api/admin/reviews/'))) {
      const { previewDb } = await ensurePreviewInitialized(env);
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

      await previewDb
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

      return jsonResponse(
        { review: { ...sanitized, id }, savedTo: 'preview' },
        200,
        { 'X-Robots-Tag': NOINDEX_HEADER_VALUE },
      );
    }

    if (method === 'DELETE' && path.startsWith('/api/admin/reviews/')) {
      const { previewDb } = await ensurePreviewInitialized(env);
      let id = '';
      try {
        id = decodeURIComponent(path.slice('/api/admin/reviews/'.length));
      } catch {
        return errorResponse('Invalid review ID.');
      }
      if (!BLUEPRINT_LIMITS.idRegex.test(id)) return errorResponse('Invalid review ID.');
      await previewDb.prepare('DELETE FROM reviews WHERE id = ?').bind(id).run();
      return jsonResponse({ deleted: id }, 200, { 'X-Robots-Tag': NOINDEX_HEADER_VALUE });
    }

    // FAQs CRUD -> PREVIEW_DB only
    if ((method === 'POST' && path === '/api/admin/faqs') || (method === 'PUT' && path.startsWith('/api/admin/faqs/'))) {
      const { previewDb } = await ensurePreviewInitialized(env);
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

      await previewDb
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

      return jsonResponse(
        { faq: { ...sanitized, id }, savedTo: 'preview' },
        200,
        { 'X-Robots-Tag': NOINDEX_HEADER_VALUE },
      );
    }

    if (method === 'DELETE' && path.startsWith('/api/admin/faqs/')) {
      const { previewDb } = await ensurePreviewInitialized(env);
      let id = '';
      try {
        id = decodeURIComponent(path.slice('/api/admin/faqs/'.length));
      } catch {
        return errorResponse('Invalid FAQ ID.');
      }
      if (!BLUEPRINT_LIMITS.idRegex.test(id)) return errorResponse('Invalid FAQ ID.');
      await previewDb.prepare('DELETE FROM faqs WHERE id = ?').bind(id).run();
      return jsonResponse({ deleted: id }, 200, { 'X-Robots-Tag': NOINDEX_HEADER_VALUE });
    }

    // Grant Admin by Email
    if (method === 'POST' && path === '/api/admin/users/grant-admin') {
      const body = await parseJsonBody<{ email?: string }>(request);
      const email = (body?.email ?? '').trim().toLowerCase();
      if (!isValidEmail(email)) {
        return errorResponse('Please enter a valid user email address.');
      }

      const targetUser = await authDb
        .prepare('SELECT id, email, display_name, role FROM users WHERE email = ?')
        .bind(email)
        .first<{ id: string; email: string; display_name: string; role: string }>();

      if (!targetUser) {
        return errorResponse(
          'No registered account found with that email. Have them register first, then grant admin access.',
          404,
        );
      }

      const now = new Date().toISOString();
      await authDb
        .prepare('UPDATE users SET role = ?, updated_at = ? WHERE id = ?')
        .bind('admin', now, targetUser.id)
        .run();

      return jsonResponse(
        {
          promoted: {
            id: targetUser.id,
            email: targetUser.email,
            displayName: targetUser.display_name,
            role: 'admin',
          },
        },
        200,
        noIndexExtraHeaders,
      );
    }

    // Seed / Sync Snapshot to Isolated PREVIEW_DB only (never overwrites Prod DB)
    if (method === 'POST' && path === '/api/admin/seed') {
      const { previewDb } = await ensurePreviewInitialized(env);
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
      const nextOffers = (
        Array.isArray(body?.offers) && body.offers.length > 0 ? body.offers : DEFAULT_SEED_OFFERS
      ).slice(0, 50);
      const nextWinners = (
        Array.isArray(body?.winners) && body.winners.length > 0 ? body.winners : DEFAULT_SEED_WINNERS
      ).slice(0, 50);
      const nextReviews = (
        Array.isArray(body?.reviews) && body.reviews.length > 0 ? body.reviews : DEFAULT_SEED_REVIEWS
      ).slice(0, 50);
      const nextFaqs = (
        Array.isArray(body?.faqs) && body.faqs.length > 0 ? body.faqs : DEFAULT_SEED_FAQS
      ).slice(0, 50);

      const statements: D1PreparedStatement[] = [
        previewDb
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
        const faqsJson = JSON.stringify(sanitizeOfferFaqs(s.faqs));
        const targetWorkflowStatus =
          offer.workflowStatus === 'unpublished'
            ? 'unpublished'
            : offer.workflowStatus === 'published' || (env.DB === previewDb && s.active)
              ? 'published'
              : 'draft';
        statements.push(
          previewDb
            .prepare(
              `INSERT INTO offers (
                 id, name, brand, url, amount, color, image, desc, claimed, badge_text, button_text, slug,
                 seo_title, category, meta_description, primary_keyword, secondary_keywords, h1_heading, seo_intro,
                 detailed_content, offer_details, details, eligibility, how_it_works, terms, faqs,
                 verified_source, verification_source, last_verified_at, last_verified_date, featured_image, image_alt,
                 active, sort_order, replacement_slug, workflow_status, created_at, updated_at
               )
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
               ON CONFLICT(id) DO UPDATE SET
                 name = excluded.name, brand = excluded.brand, url = excluded.url, amount = excluded.amount,
                 color = excluded.color, image = excluded.image, desc = excluded.desc, claimed = excluded.claimed,
                 badge_text = excluded.badge_text, button_text = excluded.button_text, slug = excluded.slug,
                 seo_title = excluded.seo_title, category = excluded.category, meta_description = excluded.meta_description,
                 primary_keyword = excluded.primary_keyword, secondary_keywords = excluded.secondary_keywords,
                 h1_heading = excluded.h1_heading, seo_intro = excluded.seo_intro,
                 detailed_content = excluded.detailed_content, offer_details = excluded.offer_details, details = excluded.details,
                 eligibility = excluded.eligibility, how_it_works = excluded.how_it_works, terms = excluded.terms, faqs = excluded.faqs,
                 verified_source = excluded.verified_source, verification_source = excluded.verification_source,
                 last_verified_at = excluded.last_verified_at, last_verified_date = excluded.last_verified_date,
                 featured_image = excluded.featured_image, image_alt = excluded.image_alt,
                 active = excluded.active, sort_order = excluded.sort_order, replacement_slug = excluded.replacement_slug, workflow_status = excluded.workflow_status, updated_at = excluded.updated_at`,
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
              s.seoTitle ?? '',
              s.category,
              s.metaDescription,
              s.primaryKeyword ?? '',
              s.secondaryKeywords ?? '',
              s.h1Heading ?? '',
              s.seoIntro ?? '',
              s.detailedContent ?? s.details,
              s.offerDetails ?? '',
              s.details,
              s.eligibility,
              s.howItWorks,
              s.terms,
              faqsJson,
              s.verifiedSource,
              s.verificationSource ?? s.verifiedSource,
              s.lastVerifiedAt,
              s.lastVerifiedDate ?? s.lastVerifiedAt,
              s.featuredImage ?? s.image,
              s.imageAlt ?? '',
              s.active ? 1 : 0,
              s.sortOrder,
              s.replacementSlug ?? '',
              targetWorkflowStatus,
              now,
              now,
            ),
        );
      }

      for (const winner of nextWinners) {
        const id = normalizeId(winner.id, 'win');
        const s = sanitizeWinnerServer(winner);
        statements.push(
          previewDb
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
          previewDb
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
          previewDb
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

      await previewDb.batch(statements);
      return jsonResponse(
        { ok: true, savedTo: 'preview' },
        200,
        { 'X-Robots-Tag': NOINDEX_HEADER_VALUE },
      );
    }
  }

  return errorResponse('API endpoint not found.', 404, noIndexExtraHeaders);
}
