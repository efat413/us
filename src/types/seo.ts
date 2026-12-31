export interface SeoPageOverride {
  pageKey: string;
  metaTitle?: string;
  metaDescription?: string;
  customSlug?: string;
  canonicalUrl?: string;
  noIndex?: boolean;
  socialTitle?: string;
  socialImage?: string;
  includeInSitemap?: boolean;
  imageAlt?: string;
}

export interface SeoSchemaConfig {
  enabled: boolean;
  orgType: 'Organization' | 'Corporation' | 'NewsMediaOrganization' | 'OnlineBusiness';
  orgName: string;
  alternateNames: string[];
  description: string;
  logoUrl: string;
  siteUrl: string;
  areaServed: string;
  contactEmail: string;
  contactType: string;
  sameAs: string[];
  customJsonLd: string;
}

export interface SeoSettings {
  // 1. Global SEO
  siteName: string;
  defaultMetaTitle: string;
  defaultMetaDescription: string;
  defaultSocialImage: string;
  faviconUrl: string;
  // 2. Page SEO overrides keyed by stable pageKey
  pageOverrides: Record<string, SeoPageOverride>;
  // 3. robots.txt
  robotsTxt: string;
  robotsTxtUpdatedAt?: string;
  // 4. sitemap.xml
  sitemapLastGeneratedAt?: string;
  // 6. Verification & tracking
  googleSiteVerification: string;
  googleAnalyticsId: string;
  // 7. Schema (JSON-LD)
  schema: SeoSchemaConfig;
  updatedAt?: string;
}

export interface SeoRedirect {
  id: string;
  sourcePath: string;
  destinationUrl: string;
  statusCode: 301;
  active: boolean;
  hitCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface SeoPageSummary {
  pageKey: string;
  kind: 'home' | 'static' | 'category' | 'offer';
  label: string;
  defaultPath: string;
  effectivePath: string;
  slug: string;
  offerId?: string;
  active: boolean;
  autoTitle: string;
  autoDescription: string;
  autoImage: string;
  override: SeoPageOverride;
  effectiveTitle: string;
  effectiveDescription: string;
  effectiveCanonical: string;
  effectiveNoIndex: boolean;
  effectiveSocialTitle: string;
  effectiveSocialImage: string;
  includeInSitemap: boolean;
  effectiveImageAlt: string;
}

export type SeoHealthSeverity = 'critical' | 'warning' | 'info';
export type SeoHealthCategory =
  | 'missing-title'
  | 'duplicate-title'
  | 'missing-description'
  | 'duplicate-description'
  | 'missing-alt'
  | 'broken-link';

export interface SeoHealthIssue {
  id: string;
  category: SeoHealthCategory;
  severity: SeoHealthSeverity;
  pageKey?: string;
  path?: string;
  title: string;
  detail: string;
  recommendation: string;
}

export interface SeoHealthReport {
  checkedAt: string;
  score: number;
  totalPagesChecked: number;
  totalImagesChecked: number;
  totalLinksChecked: number;
  counts: {
    missingTitles: number;
    duplicateTitles: number;
    missingDescriptions: number;
    duplicateDescriptions: number;
    missingAltText: number;
    brokenInternalLinks: number;
  };
  issues: SeoHealthIssue[];
}

export const SEO_STATIC_PAGES: ReadonlyArray<{
  pageKey: string;
  label: string;
  defaultPath: string;
  routeKind: 'home' | 'about' | 'contact' | 'privacy' | 'terms' | 'disclosures';
}> = [
  { pageKey: 'home', label: 'Homepage', defaultPath: '/', routeKind: 'home' },
  { pageKey: 'about', label: 'About & Editorial Policy', defaultPath: '/about', routeKind: 'about' },
  { pageKey: 'contact', label: 'Contact Us', defaultPath: '/contact', routeKind: 'contact' },
  { pageKey: 'privacy', label: 'Privacy Policy', defaultPath: '/privacy-policy', routeKind: 'privacy' },
  { pageKey: 'terms', label: 'Terms of Service', defaultPath: '/terms', routeKind: 'terms' },
  { pageKey: 'disclosures', label: 'Disclosures & Disclaimers', defaultPath: '/disclosures', routeKind: 'disclosures' },
];

export const DEFAULT_GA_MEASUREMENT_ID = 'G-9T81N6MEPY';

export const ALLOWED_SCHEMA_ORG_TYPES = [
  'Organization',
  'Corporation',
  'NewsMediaOrganization',
  'OnlineBusiness',
] as const;

export const SEO_RESERVED_PATHS = new Set([
  '/api',
  '/robots.txt',
  '/sitemap.xml',
  '/site.webmanifest',
  '/favicon.ico',
  '/favicon.svg',
  '/favicon-48x48.png',
  '/favicon-192x192.png',
  '/favicon-512x512.png',
  '/apple-touch-icon.png',
]);

export function buildDefaultRobotsTxt(origin?: string): string {
  const cleanOrigin = (origin || '').replace(/\/+$/, '');
  const sitemapLine = cleanOrigin ? `Sitemap: ${cleanOrigin}/sitemap.xml` : 'Sitemap: /sitemap.xml';
  return [
    'User-agent: *',
    'Allow: /',
    'Allow: /api/media/',
    'Disallow: /api/',
    '',
    sitemapLine,
    '',
  ].join('\n');
}

export const DEFAULT_SEO_SCHEMA: SeoSchemaConfig = {
  enabled: true,
  orgType: 'Organization',
  orgName: 'Reward Radar US',
  alternateNames: ['Reward Radar', 'Reward Radar US Online Offers'],
  description:
    'Discover verified US online offers, free promotional offers, and online rewards USA on Reward Radar US.',
  logoUrl: '',
  siteUrl: '',
  areaServed: 'US',
  contactEmail: 'editorial@rewardradarus.com',
  contactType: 'editorial support',
  sameAs: [],
  customJsonLd: '',
};

export const DEFAULT_SEO_SETTINGS: SeoSettings = {
  siteName: 'Reward Radar US',
  defaultMetaTitle: 'Reward Radar US – Verified US Online Offers & Free Rewards',
  defaultMetaDescription:
    'Discover verified US online offers, free promotional offers, and online rewards USA on Reward Radar US. Compare latest US promotional deals and sign up offers.',
  defaultSocialImage: '',
  faviconUrl: '',
  pageOverrides: {},
  robotsTxt: buildDefaultRobotsTxt(),
  robotsTxtUpdatedAt: '',
  sitemapLastGeneratedAt: '',
  googleSiteVerification: '',
  googleAnalyticsId: DEFAULT_GA_MEASUREMENT_ID,
  schema: DEFAULT_SEO_SCHEMA,
};

/**
 * Strips protocol/host if same-origin URL is pasted, ensures leading "/", removes trailing "/" except "/".
 */
export function normalizeRedirectPath(raw: string): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  let pathOnly = trimmed;
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      pathOnly = parsed.pathname || '/';
    } catch {
      return '';
    }
  }
  // Drop query and hash for matching
  pathOnly = pathOnly.split(/[?#]/)[0] || '';
  if (!pathOnly.startsWith('/')) {
    pathOnly = `/${pathOnly}`;
  }
  // Collapse repeated slashes
  pathOnly = pathOnly.replace(/\/{2,}/g, '/');
  if (pathOnly.length > 1) {
    pathOnly = pathOnly.replace(/\/+$/, '');
  }
  return pathOnly.slice(0, 300);
}

/**
 * Allows internal paths starting with "/" (not "//") or absolute http(s) URLs.
 */
export function sanitizeRedirectDestination(raw: string): string {
  const trimmed = (raw ?? '').trim().slice(0, 500);
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//')) return '';
    return trimmed;
  }
  if (/^https?:\/\/.+/i.test(trimmed)) {
    try {
      const u = new URL(trimmed);
      if (u.protocol === 'http:' || u.protocol === 'https:') {
        return u.toString();
      }
    } catch {
      return '';
    }
  }
  return '';
}

export function sanitizeGaMeasurementId(raw?: string | null): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  const upper = trimmed.toUpperCase();
  if (/^(?:G-[A-Z0-9]{4,20}|UA-\d{4,12}-\d{1,6})$/.test(upper)) {
    return upper;
  }
  return '';
}

export function isValidGaMeasurementId(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true; // empty means disabled
  return /^(?:G-[A-Z0-9]{4,20}|UA-\d{4,12}-\d{1,6})$/i.test(trimmed);
}

export function sanitizeSeoUrl(raw?: string | null, max = 500): string {
  const trimmed = (raw ?? '').trim().slice(0, max);
  if (!trimmed) return '';
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  if (/^https?:\/\/.+/i.test(trimmed)) {
    try {
      const u = new URL(trimmed);
      if (u.protocol === 'http:' || u.protocol === 'https:') {
        return u.toString();
      }
    } catch {
      return '';
    }
  }
  return '';
}

export function sanitizeSeoImageUrl(raw?: string | null, max = 1000): string {
  const trimmed = (raw ?? '').trim().slice(0, max);
  if (!trimmed) return '';
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  if (
    /^data:image\/(png|jpe?g|webp|avif|gif|x-icon|vnd\.microsoft\.icon);base64,[A-Za-z0-9+/=]+$/i.test(
      trimmed,
    )
  ) {
    return trimmed;
  }
  return '';
}

export function sanitizeSeoPageSlug(raw?: string | null): string {
  return (raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/^\/+|\/+$/g, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

export function sanitizeSeoPageOverride(
  pageKey: string,
  input?: Partial<SeoPageOverride> | null,
): SeoPageOverride {
  const src = input && typeof input === 'object' ? input : {};
  const cleanStr = (val: unknown, max: number) =>
    typeof val === 'string' ? val.trim().slice(0, max) : undefined;

  const out: SeoPageOverride = { pageKey };
  const metaTitle = cleanStr(src.metaTitle, 160);
  if (metaTitle) out.metaTitle = metaTitle;
  const metaDescription = cleanStr(src.metaDescription, 320);
  if (metaDescription) out.metaDescription = metaDescription;
  const customSlug = sanitizeSeoPageSlug(src.customSlug);
  if (customSlug) out.customSlug = customSlug;
  const canonicalUrl = sanitizeSeoUrl(src.canonicalUrl, 500);
  if (canonicalUrl) out.canonicalUrl = canonicalUrl;
  if (typeof src.noIndex === 'boolean') out.noIndex = src.noIndex;
  const socialTitle = cleanStr(src.socialTitle, 160);
  if (socialTitle) out.socialTitle = socialTitle;
  const socialImage = sanitizeSeoImageUrl(src.socialImage, 1000);
  if (socialImage) out.socialImage = socialImage;
  if (typeof src.includeInSitemap === 'boolean') out.includeInSitemap = src.includeInSitemap;
  const imageAlt = cleanStr(src.imageAlt, 200);
  if (imageAlt) out.imageAlt = imageAlt;
  return out;
}

/**
 * Checks whether a robots.txt string blocks crawling of the entire site.
 */
export function detectWholeSiteRobotsBlock(robotsTxt: string): {
  blocked: boolean;
  reason?: string;
} {
  const lines = (robotsTxt || '').split(/\r?\n/);
  let currentAgents: string[] = [];
  let seeingDirectives = false;
  const starDisallows: string[] = [];
  const starAllows: string[] = [];

  for (const rawLine of lines) {
    const commentIdx = rawLine.indexOf('#');
    const line = (commentIdx >= 0 ? rawLine.slice(0, commentIdx) : rawLine).trim();
    if (!line) continue;

    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;
    const key = line.slice(0, colonIdx).trim().toLowerCase();
    const value = line.slice(colonIdx + 1).trim();

    if (key === 'user-agent') {
      if (seeingDirectives) {
        currentAgents = [];
        seeingDirectives = false;
      }
      currentAgents.push(value.toLowerCase());
    } else if (key === 'disallow' || key === 'allow') {
      seeingDirectives = true;
      const appliesToAll = currentAgents.some(
        (agent) => agent === '*' || agent === 'googlebot' || agent === 'bingbot',
      );
      if (appliesToAll) {
        if (key === 'disallow' && (value === '/' || value === '/*')) {
          starDisallows.push(`${currentAgents.join(', ')}: Disallow: ${value}`);
        } else if (key === 'allow' && (value === '/' || value === '/*')) {
          starAllows.push(value);
        }
      }
    }
  }

  if (starDisallows.length > 0 && starAllows.length === 0) {
    return {
      blocked: true,
      reason: `Rule "${starDisallows[0]}" blocks search engines from crawling the entire site.`,
    };
  }
  return { blocked: false };
}

/**
 * Resolves a redirect destination to an internal normalized pathname when it points to this site.
 */
function toInternalPathForGraph(dest: string, origin?: string): string | null {
  const trimmed = (dest ?? '').trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return normalizeRedirectPath(trimmed);
  }
  if (origin && /^https?:\/\//i.test(trimmed)) {
    try {
      const u = new URL(trimmed);
      const o = new URL(origin);
      if (u.origin.toLowerCase() === o.origin.toLowerCase()) {
        return normalizeRedirectPath(u.pathname);
      }
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * Validates a proposed 301 redirect against existing redirects to prevent self-loops and multi-hop cycles.
 */
export function validateRedirectNoLoop(
  proposed: { id?: string; sourcePath: string; destinationUrl: string; active?: boolean },
  existing: ReadonlyArray<SeoRedirect>,
  origin?: string,
): { ok: boolean; error?: string; warning?: string } {
  const source = normalizeRedirectPath(proposed.sourcePath);
  if (!source) {
    return { ok: false, error: 'Source path is required and must start with "/".' };
  }
  if (source === '/') {
    return { ok: false, error: 'You cannot redirect the homepage "/" away from itself.' };
  }
  if (SEO_RESERVED_PATHS.has(source.toLowerCase()) || source.toLowerCase().startsWith('/api/')) {
    return { ok: false, error: `"${source}" is a reserved system route and cannot be redirected.` };
  }

  const dest = sanitizeRedirectDestination(proposed.destinationUrl);
  if (!dest) {
    return {
      ok: false,
      error: 'Destination must be an internal path (e.g. /new-page) or a valid https:// URL.',
    };
  }

  const duplicate = existing.find(
    (r) => r.id !== proposed.id && normalizeRedirectPath(r.sourcePath) === source,
  );
  if (duplicate) {
    return {
      ok: false,
      error: `A redirect from "${source}" already exists (pointing to "${duplicate.destinationUrl}"). Edit or delete it instead.`,
    };
  }

  const destInternal = toInternalPathForGraph(dest, origin);
  if (destInternal && destInternal === source) {
    return {
      ok: false,
      error: `Redirect loop detected: "${source}" cannot redirect to itself.`,
    };
  }

  if (proposed.active !== false && destInternal) {
    const graph = new Map<string, string>();
    for (const r of existing) {
      if (r.id === proposed.id || !r.active) continue;
      const srcNorm = normalizeRedirectPath(r.sourcePath);
      const dstNorm = toInternalPathForGraph(r.destinationUrl, origin);
      if (srcNorm && dstNorm) {
        graph.set(srcNorm, dstNorm);
      }
    }
    graph.set(source, destInternal);

    // Follow chain from proposed source
    const visited: string[] = [source];
    const seen = new Set<string>([source]);
    let cursor: string | undefined = destInternal;
    let hops = 1;
    while (cursor) {
      if (seen.has(cursor)) {
        visited.push(cursor);
        return {
          ok: false,
          error: `Redirect loop detected: ${visited.join(' → ')}. Break the cycle before saving.`,
        };
      }
      seen.add(cursor);
      visited.push(cursor);
      cursor = graph.get(cursor);
      hops += 1;
      if (hops > 20) {
        return {
          ok: false,
          error: 'Redirect chain is too deep (possible loop). Point directly to the final URL.',
        };
      }
    }

    if (graph.has(destInternal)) {
      return {
        ok: true,
        warning: `Note: "${destInternal}" already redirects to "${graph.get(destInternal)}". Consider pointing directly to the final destination to avoid a redirect chain.`,
      };
    }
  }

  return { ok: true };
}

/**
 * Validates structured data (Schema.org) config before saving.
 */
export function validateSeoSchema(schema: Partial<SeoSchemaConfig>): {
  ok: boolean;
  errors: Record<string, string>;
  sanitized: SeoSchemaConfig;
} {
  const errors: Record<string, string> = {};
  const enabled = Boolean(schema.enabled ?? true);
  const orgType = (ALLOWED_SCHEMA_ORG_TYPES as readonly string[]).includes(schema.orgType || '')
    ? (schema.orgType as SeoSchemaConfig['orgType'])
    : 'Organization';
  const orgName = (schema.orgName ?? '').trim().slice(0, 120);
  if (enabled && !orgName) {
    errors.orgName = 'Organization name is required when structured data is enabled.';
  }

  const alternateNames = Array.isArray(schema.alternateNames)
    ? schema.alternateNames.map((s) => String(s).trim().slice(0, 80)).filter(Boolean).slice(0, 10)
    : [];

  const description = (schema.description ?? '').trim().slice(0, 500);
  const areaServed = (schema.areaServed ?? 'US').trim().slice(0, 40) || 'US';
  const contactType = (schema.contactType ?? 'editorial support').trim().slice(0, 60);

  const rawEmail = (schema.contactEmail ?? '').trim();
  let contactEmail = '';
  if (rawEmail) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
      errors.contactEmail = 'Contact email must be a valid email address.';
    } else {
      contactEmail = rawEmail.slice(0, 120);
    }
  }

  const rawLogo = (schema.logoUrl ?? '').trim();
  let logoUrl = '';
  if (rawLogo) {
    const clean = sanitizeSeoImageUrl(rawLogo, 1000);
    if (!clean || clean.startsWith('data:')) {
      errors.logoUrl = 'Organization logo must be uploaded from your device (external image links are disabled).';
    } else {
      logoUrl = clean;
    }
  }

  const rawSiteUrl = (schema.siteUrl ?? '').trim();
  let siteUrl = '';
  if (rawSiteUrl) {
    if (!/^https?:\/\/.+/i.test(rawSiteUrl)) {
      errors.siteUrl = 'Website URL must start with http:// or https://.';
    } else {
      try {
        const u = new URL(rawSiteUrl);
        siteUrl = u.origin;
      } catch {
        errors.siteUrl = 'Website URL is not a valid URL.';
      }
    }
  }

  const sameAs: string[] = [];
  const rawSameAs = Array.isArray(schema.sameAs) ? schema.sameAs : [];
  for (const item of rawSameAs) {
    const trimmed = String(item ?? '').trim();
    if (!trimmed) continue;
    try {
      const u = new URL(trimmed);
      if (u.protocol !== 'https:' && u.protocol !== 'http:') {
        errors.sameAs = `Profile URL "${trimmed}" must use http:// or https://.`;
        continue;
      }
      sameAs.push(u.toString());
    } catch {
      errors.sameAs = `Profile URL "${trimmed}" is not a valid URL.`;
    }
  }

  const rawCustomJson = (schema.customJsonLd ?? '').trim();
  let customJsonLd = '';
  if (rawCustomJson) {
    if (/<\/?script/i.test(rawCustomJson)) {
      errors.customJsonLd = 'Custom JSON-LD cannot contain <script> tags.';
    } else if (rawCustomJson.length > 20000) {
      errors.customJsonLd = 'Custom JSON-LD must be under 20,000 characters.';
    } else {
      try {
        const parsed = JSON.parse(rawCustomJson) as unknown;
        if (!parsed || typeof parsed !== 'object') {
          errors.customJsonLd = 'Custom JSON-LD must be a JSON object or array.';
        } else {
          const items = Array.isArray(parsed) ? parsed : [parsed];
          const validNodes = items.every((node) => {
            if (!node || typeof node !== 'object' || Array.isArray(node)) return false;
            const rec = node as Record<string, unknown>;
            return typeof rec['@type'] === 'string' || Array.isArray(rec['@graph']);
          });
          if (!validNodes) {
            errors.customJsonLd =
              'Each JSON-LD object must include a string "@type" (or "@graph" array).';
          } else {
            customJsonLd = JSON.stringify(parsed, null, 2);
          }
        }
      } catch (err) {
        errors.customJsonLd =
          err instanceof Error
            ? `Invalid JSON syntax: ${err.message}`
            : 'Invalid JSON syntax in Custom JSON-LD.';
      }
    }
  }

  return {
    ok: Object.keys(errors).length === 0,
    errors,
    sanitized: {
      enabled,
      orgType,
      orgName: orgName || DEFAULT_SEO_SCHEMA.orgName,
      alternateNames,
      description,
      logoUrl,
      siteUrl,
      areaServed,
      contactEmail,
      contactType,
      sameAs: Array.from(new Set(sameAs)).slice(0, 15),
      customJsonLd,
    },
  };
}

export function sanitizeSeoSettingsPayload(
  input: Partial<SeoSettings> | null | undefined,
  fallbackBrandName = 'Reward Radar US',
): SeoSettings {
  const src = input && typeof input === 'object' ? input : {};
  const pageOverrides: Record<string, SeoPageOverride> = {};
  if (src.pageOverrides && typeof src.pageOverrides === 'object' && !Array.isArray(src.pageOverrides)) {
    let count = 0;
    for (const [key, val] of Object.entries(src.pageOverrides)) {
      if (count >= 300) break;
      const safeKey = key.trim().slice(0, 120);
      if (!safeKey || !/^[a-zA-Z0-9:_-]+$/.test(safeKey)) continue;
      pageOverrides[safeKey] = sanitizeSeoPageOverride(safeKey, val);
      count += 1;
    }
  }

  const schemaResult = validateSeoSchema({
    ...DEFAULT_SEO_SCHEMA,
    ...(src.schema && typeof src.schema === 'object' ? src.schema : {}),
    orgName: src.schema?.orgName ?? src.siteName ?? fallbackBrandName,
  });

  const rawGsc = (src.googleSiteVerification ?? '').trim();
  const metaMatch = rawGsc.match(/content\s*=\s*["']([^"']+)["']/i);
  const googleSiteVerification = (metaMatch ? metaMatch[1] : rawGsc)
    .trim()
    .replace(/[^a-zA-Z0-9._-]/g, '')
    .slice(0, 120);

  return {
    siteName: (src.siteName ?? fallbackBrandName).trim().slice(0, 60) || fallbackBrandName,
    defaultMetaTitle: (src.defaultMetaTitle ?? '').trim().slice(0, 160),
    defaultMetaDescription: (src.defaultMetaDescription ?? '').trim().slice(0, 320),
    defaultSocialImage: sanitizeSeoImageUrl(src.defaultSocialImage, 1000),
    faviconUrl: sanitizeSeoImageUrl(src.faviconUrl, 1000),
    pageOverrides,
    robotsTxt:
      typeof src.robotsTxt === 'string' && src.robotsTxt.trim()
        ? src.robotsTxt.replace(/\r\n/g, '\n').slice(0, 8000)
        : buildDefaultRobotsTxt(),
    robotsTxtUpdatedAt: typeof src.robotsTxtUpdatedAt === 'string' ? src.robotsTxtUpdatedAt : '',
    sitemapLastGeneratedAt:
      typeof src.sitemapLastGeneratedAt === 'string' ? src.sitemapLastGeneratedAt : '',
    googleSiteVerification,
    googleAnalyticsId: sanitizeGaMeasurementId(src.googleAnalyticsId),
    schema: schemaResult.sanitized,
    updatedAt: typeof src.updatedAt === 'string' ? src.updatedAt : '',
  };
}

export function resolveCanonicalAssetUrl(
  rawUrl: string | undefined | null,
  canonicalOrigin: string,
): string {
  const trimmed = (rawUrl ?? '').trim();
  if (!trimmed || trimmed.startsWith('data:')) return '';
  const base = (canonicalOrigin ?? '').trim().replace(/\/+$/, '');
  if (!base) return /^https?:\/\//i.test(trimmed) ? trimmed : '';
  try {
    return new URL(trimmed, `${base}/`).toString();
  } catch {
    return '';
  }
}

export function pruneEmptyJsonLd<T>(value: T): T | undefined {
  if (value === null || value === undefined) return undefined;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed ? (trimmed as T) : undefined;
  }
  if (Array.isArray(value)) {
    const cleaned = value
      .map((item) => pruneEmptyJsonLd(item))
      .filter((item): item is NonNullable<typeof item> => item !== undefined);
    return cleaned.length > 0 ? (cleaned as T) : undefined;
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const cleaned = pruneEmptyJsonLd(v);
      if (cleaned !== undefined) {
        out[k] = cleaned;
      }
    }
    return Object.keys(out).length > 0 ? (out as T) : undefined;
  }
  return value;
}

export function normalizeJsonLdLogoUrls<T>(node: T, canonicalOrigin: string): T {
  if (!node || typeof node !== 'object') return node;
  if (Array.isArray(node)) {
    return node.map((item) => normalizeJsonLdLogoUrls(item, canonicalOrigin)) as T;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
    if (k === 'logo') {
      if (typeof v === 'string') {
        const abs = resolveCanonicalAssetUrl(v, canonicalOrigin);
        if (abs) out[k] = abs;
        continue;
      }
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        const logoRec = { ...(v as Record<string, unknown>) };
        if (typeof logoRec.url === 'string') {
          const abs = resolveCanonicalAssetUrl(logoRec.url, canonicalOrigin);
          if (abs) logoRec.url = abs;
          else delete logoRec.url;
        }
        if (typeof logoRec.contentUrl === 'string') {
          const abs = resolveCanonicalAssetUrl(logoRec.contentUrl, canonicalOrigin);
          if (abs) logoRec.contentUrl = abs;
          else delete logoRec.contentUrl;
        }
        if (logoRec.url || logoRec.contentUrl) {
          out[k] = logoRec;
        }
        continue;
      }
    }
    out[k] = normalizeJsonLdLogoUrls(v, canonicalOrigin);
  }
  return out as T;
}

export function finalizeJsonLd(
  jsonLd: Record<string, unknown>,
  canonicalOrigin: string,
): Record<string, unknown> {
  const normalized = normalizeJsonLdLogoUrls(jsonLd, canonicalOrigin);
  return (pruneEmptyJsonLd(normalized) as Record<string, unknown> | undefined) ?? {};
}

