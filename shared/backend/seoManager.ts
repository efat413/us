import {
  RESERVED_ROOT_SEGMENTS,
  buildCategoryMetaTitle,
  buildHomeMetaDescription,
  buildHomeMetaTitle,
  buildOfferAltText,
  buildOfferMetaDescription,
  buildOfferMetaTitle,
  buildOfferSlugMaps,
  buildStaticPageTitle,
  formatMetaDescription,
  getActiveCategories,
  getCategorySlug,
  getResolvedCategories,
  sanitizeGoogleVerificationCode,
  slugifyOfferTitle,
  type OfferItem,
  type SiteConfig,
} from '../../src/types/cms.ts';
import {
  DEFAULT_GA_MEASUREMENT_ID,
  DEFAULT_SEO_SCHEMA,
  DEFAULT_SEO_SETTINGS,
  SEO_STATIC_PAGES,
  buildDefaultRobotsTxt,
  detectWholeSiteRobotsBlock,
  normalizeRedirectPath,
  sanitizeSeoPageSlug,
  sanitizeSeoSettingsPayload,
  type SeoHealthIssue,
  type SeoHealthReport,
  type SeoPageOverride,
  type SeoPageSummary,
  type SeoRedirect,
  type SeoSettings,
} from '../../src/types/seo.ts';

export interface SeoDbLike {
  prepare(query: string): {
    bind(...values: unknown[]): {
      first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
      all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
      run(): Promise<{ meta?: { changes?: number } }>;
    };
    first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
    all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
    run(): Promise<{ meta?: { changes?: number } }>;
  };
}

export interface RedirectRow {
  id: string;
  source_path: string;
  destination_url: string;
  status_code: number;
  active: number;
  hit_count?: number;
  created_at?: string;
  updated_at?: string;
}

export function mapRedirectRow(row: RedirectRow): SeoRedirect {
  return {
    id: row.id,
    sourcePath: row.source_path,
    destinationUrl: row.destination_url,
    statusCode: 301,
    active: Boolean(row.active),
    hitCount: Number(row.hit_count ?? 0),
    createdAt: row.created_at || '',
    updatedAt: row.updated_at || '',
  };
}

export function buildSeededSeoSettings(siteConfig?: Partial<SiteConfig> | null): SeoSettings {
  const brandName = siteConfig?.brandName?.trim() || DEFAULT_SEO_SETTINGS.siteName;
  return {
    ...DEFAULT_SEO_SETTINGS,
    siteName: brandName,
    defaultMetaTitle: buildHomeMetaTitle({
      brandName,
      brandTagline: siteConfig?.brandTagline || 'US Online Offers & Rewards',
    }),
    defaultMetaDescription: buildHomeMetaDescription({
      brandName,
      heroSubtitle: siteConfig?.heroSubtitle || '',
    }),
    defaultSocialImage: siteConfig?.heroImageUrl?.trim() || '',
    faviconUrl: siteConfig?.faviconUrl?.trim() || '',
    robotsTxt: buildDefaultRobotsTxt(),
    googleSiteVerification: sanitizeGoogleVerificationCode(siteConfig?.googleSiteVerification),
    googleAnalyticsId: DEFAULT_GA_MEASUREMENT_ID,
    schema: {
      ...DEFAULT_SEO_SCHEMA,
      orgName: brandName,
      alternateNames: (/reward\s*radar/i.test(brandName)
        ? [brandName, 'Reward Radar', `${brandName} Online Offers`]
        : [brandName, `${brandName} Online Offers`]
      ).filter((v, i, a) => v && a.indexOf(v) === i),
      description: buildHomeMetaDescription({
        brandName,
        heroSubtitle: siteConfig?.heroSubtitle || '',
      }),
      logoUrl: siteConfig?.logoUrl?.trim() || '',
      contactEmail: siteConfig?.contactEmail?.trim() || DEFAULT_SEO_SCHEMA.contactEmail,
    },
  };
}

export async function loadSeoSettingsFromDb(
  db: SeoDbLike | undefined,
  siteConfig?: Partial<SiteConfig> | null,
): Promise<SeoSettings> {
  const seeded = buildSeededSeoSettings(siteConfig);
  if (!db) return seeded;
  try {
    const row = await db
      .prepare('SELECT settings_json, updated_at FROM seo_settings WHERE id = ? LIMIT 1')
      .bind('main')
      .first<{ settings_json: string; updated_at?: string }>();
    if (!row?.settings_json) {
      return seeded;
    }
    const parsed = JSON.parse(row.settings_json) as Partial<SeoSettings>;
    const normalized = sanitizeSeoSettingsPayload(parsed, seeded.siteName);
    // Keep siteName / faviconUrl / GSC synced if user updated Brand & Hero previously and SEO settings didn't override
    if (!parsed.siteName && siteConfig?.brandName) normalized.siteName = siteConfig.brandName;
    if (parsed.faviconUrl === undefined && siteConfig?.faviconUrl) {
      normalized.faviconUrl = siteConfig.faviconUrl;
    }
    if (parsed.googleSiteVerification === undefined && siteConfig?.googleSiteVerification) {
      normalized.googleSiteVerification = sanitizeGoogleVerificationCode(
        siteConfig.googleSiteVerification,
      );
    }
    if (parsed.googleAnalyticsId === undefined) {
      normalized.googleAnalyticsId = DEFAULT_GA_MEASUREMENT_ID;
    }
    normalized.updatedAt = row.updated_at || normalized.updatedAt || '';
    return normalized;
  } catch (err) {
    console.error('loadSeoSettingsFromDb error:', err);
    return seeded;
  }
}

export async function saveSeoSettingsToDb(
  db: SeoDbLike,
  settings: SeoSettings,
  updatedBy: string,
): Promise<SeoSettings> {
  const now = new Date().toISOString();
  const next: SeoSettings = {
    ...settings,
    updatedAt: now,
  };
  await db
    .prepare(
      `INSERT INTO seo_settings (id, settings_json, updated_at, updated_by)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET settings_json = excluded.settings_json, updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
    )
    .bind('main', JSON.stringify(next), now, updatedBy)
    .run();
  return next;
}

export async function loadSeoRedirectsFromDb(
  db: SeoDbLike | undefined,
  activeOnly = false,
): Promise<SeoRedirect[]> {
  if (!db) return [];
  try {
    const res = activeOnly
      ? await db
          .prepare(
            'SELECT id, source_path, destination_url, status_code, active, hit_count, created_at, updated_at FROM seo_redirects WHERE active = 1 ORDER BY created_at DESC',
          )
          .all<RedirectRow>()
      : await db
          .prepare(
            'SELECT id, source_path, destination_url, status_code, active, hit_count, created_at, updated_at FROM seo_redirects ORDER BY created_at DESC',
          )
          .all<RedirectRow>();
    return (res.results ?? []).map(mapRedirectRow);
  } catch (err) {
    console.error('loadSeoRedirectsFromDb error:', err);
    return [];
  }
}

export async function findActiveRedirectForPath(
  db: SeoDbLike | undefined,
  rawPathname: string,
): Promise<SeoRedirect | null> {
  if (!db) return null;
  const normalized = normalizeRedirectPath(rawPathname);
  if (!normalized || normalized === '/') return null;
  try {
    const row = await db
      .prepare(
        'SELECT id, source_path, destination_url, status_code, active, hit_count, created_at, updated_at FROM seo_redirects WHERE source_path = ? AND active = 1 LIMIT 1',
      )
      .bind(normalized)
      .first<RedirectRow>();
    return row ? mapRedirectRow(row) : null;
  } catch {
    return null;
  }
}

export function resolveStaticPagePath(
  pageKey: string,
  defaultPath: string,
  seoSettings: SeoSettings,
): string {
  if (pageKey === 'home') return '/';
  const ov = seoSettings.pageOverrides?.[pageKey];
  const customSlug = sanitizeSeoPageSlug(ov?.customSlug);
  if (!customSlug || RESERVED_ROOT_SEGMENTS.has(customSlug)) return defaultPath;
  if (pageKey.startsWith('cat:')) {
    return `/category/${encodeURIComponent(customSlug)}`;
  }
  return `/${encodeURIComponent(customSlug)}`;
}

export function buildAllSeoPages(params: {
  siteConfig: SiteConfig;
  seoSettings: SeoSettings;
  allOffers: OfferItem[];
  origin?: string;
}): SeoPageSummary[] {
  const { siteConfig, seoSettings, allOffers, origin = '' } = params;
  const brandName = seoSettings.siteName || siteConfig.brandName || 'Reward Radar US';
  const activeOffers = allOffers.filter((o) => o.active);
  const { offerSlugById } = buildOfferSlugMaps(allOffers);
  const pages: SeoPageSummary[] = [];

  const getOverride = (pageKey: string): SeoPageOverride =>
    seoSettings.pageOverrides?.[pageKey] ?? { pageKey };

  // 1. Static Pages (incl. Home)
  for (const sp of SEO_STATIC_PAGES) {
    const ov = getOverride(sp.pageKey);
    let autoTitle = '';
    let autoDescription = '';
    const autoImage = seoSettings.defaultSocialImage || siteConfig.heroImageUrl || siteConfig.logoUrl || '';

    if (sp.routeKind === 'home') {
      autoTitle = seoSettings.defaultMetaTitle || buildHomeMetaTitle({ ...siteConfig, brandName });
      autoDescription =
        seoSettings.defaultMetaDescription || buildHomeMetaDescription({ ...siteConfig, brandName });
    } else if (sp.routeKind === 'about') {
      autoTitle = buildStaticPageTitle('about', brandName);
      autoDescription = formatMetaDescription(
        `Learn how ${brandName} manually verifies US reward offers, reviews partner terms, and cites official sources before publishing.`,
        'Read our independent editorial review standards.',
      );
    } else if (sp.routeKind === 'contact') {
      autoTitle = buildStaticPageTitle('contact', brandName);
      autoDescription = formatMetaDescription(
        `Contact ${brandName} to report expired offers, request listing corrections, or reach our US editorial verification desk.`,
        'Fast response for consumer inquiries and link updates.',
      );
    } else if (sp.routeKind === 'privacy') {
      const label = siteConfig.privacyPolicyLabel || 'Privacy Policy';
      autoTitle = buildStaticPageTitle('privacy', brandName, label);
      autoDescription = formatMetaDescription(
        `Read the ${brandName} Privacy Policy detailing HTTPS security, data practices, and third-party external partner links.`,
        'Review how we protect US visitors browsing online offers.',
      );
    } else if (sp.routeKind === 'terms') {
      const label = siteConfig.termsOfServiceLabel || 'Terms of Service';
      autoTitle = buildStaticPageTitle('terms', brandName, label);
      autoDescription = formatMetaDescription(
        `Review ${brandName} Terms of Service covering US 18+ eligibility disclosures, partner program disclaimers, and directory usage.`,
        'Important rules for third-party promotional rewards.',
      );
    } else if (sp.routeKind === 'disclosures') {
      autoTitle = buildStaticPageTitle('disclosures', brandName);
      autoDescription = formatMetaDescription(
        `Read ${brandName} Offer Disclosure, Advertising Disclosure, and independent Brand Disclaimer notices for all US promotional listings.`,
        'Transparent FTC-aligned promotional notices.',
      );
    }

    const effectivePath = resolveStaticPagePath(sp.pageKey, sp.defaultPath, seoSettings);
    const defaultSlug = sp.defaultPath.replace(/^\/+/, '');
    const effectiveSlug = ov.customSlug ? sanitizeSeoPageSlug(ov.customSlug) : defaultSlug;
    const effectiveTitle = ov.metaTitle?.trim() || autoTitle;
    const effectiveDescription = ov.metaDescription?.trim() || autoDescription;
    const effectiveNoIndex = Boolean(ov.noIndex);
    const includeInSitemap = ov.includeInSitemap !== false && !effectiveNoIndex;

    pages.push({
      pageKey: sp.pageKey,
      kind: sp.routeKind === 'home' ? 'home' : 'static',
      label: sp.label,
      defaultPath: sp.defaultPath,
      effectivePath,
      slug: effectiveSlug,
      active: true,
      autoTitle,
      autoDescription,
      autoImage,
      override: ov,
      effectiveTitle,
      effectiveDescription,
      effectiveCanonical: ov.canonicalUrl?.trim() || (origin ? `${origin}${effectivePath}` : effectivePath),
      effectiveNoIndex,
      effectiveSocialTitle: ov.socialTitle?.trim() || effectiveTitle,
      effectiveSocialImage: ov.socialImage?.trim() || autoImage,
      includeInSitemap,
      effectiveImageAlt: ov.imageAlt?.trim() || `${brandName} verified US rewards showcase`,
    });
  }

  // 2. Category Pages
  for (const cat of getResolvedCategories(siteConfig.categoryOverrides)) {
    const pageKey = `cat:${cat.slug}`;
    const ov = getOverride(pageKey);
    const catActiveOffers = activeOffers.filter((o) => getCategorySlug(o.category) === cat.slug);
    const autoTitle = buildCategoryMetaTitle(cat.label, brandName);
    const autoDescription = formatMetaDescription(
      cat.description,
      `Compare ${catActiveOffers.length} verified ${cat.label.toLowerCase()} listings on ${brandName}.`,
    );
    const defaultPath = `/category/${cat.slug}`;
    const effectivePath = resolveStaticPagePath(pageKey, defaultPath, seoSettings);
    const effectiveSlug = ov.customSlug ? sanitizeSeoPageSlug(ov.customSlug) : cat.slug;
    const effectiveTitle = ov.metaTitle?.trim() || autoTitle;
    const effectiveDescription = ov.metaDescription?.trim() || autoDescription;
    const effectiveNoIndex =
      typeof ov.noIndex === 'boolean' ? ov.noIndex : catActiveOffers.length === 0;
    const includeInSitemap =
      ov.includeInSitemap !== false && !effectiveNoIndex && catActiveOffers.length > 0;
    const autoImage = seoSettings.defaultSocialImage || siteConfig.heroImageUrl || '';

    pages.push({
      pageKey,
      kind: 'category',
      label: `Category: ${cat.label}`,
      defaultPath,
      effectivePath,
      slug: effectiveSlug,
      active: catActiveOffers.length > 0,
      autoTitle,
      autoDescription,
      autoImage,
      override: ov,
      effectiveTitle,
      effectiveDescription,
      effectiveCanonical: ov.canonicalUrl?.trim() || (origin ? `${origin}${effectivePath}` : effectivePath),
      effectiveNoIndex,
      effectiveSocialTitle: ov.socialTitle?.trim() || effectiveTitle,
      effectiveSocialImage: ov.socialImage?.trim() || autoImage,
      includeInSitemap,
      effectiveImageAlt: ov.imageAlt?.trim() || `${cat.label} offers on ${brandName}`,
    });
  }

  // 3. Offer Pages (both active & hidden drafts so admins can manage SEO before publishing)
  for (const offer of allOffers) {
    const pageKey = `offer:${offer.id}`;
    const ov = getOverride(pageKey);
    const slug = offerSlugById.get(offer.id) || slugifyOfferTitle(offer.slug || offer.name) || offer.id;
    const defaultPath = `/${slug}`;
    const autoTitle = buildOfferMetaTitle(offer, brandName);
    const autoDescription = buildOfferMetaDescription(offer, brandName);
    const autoImage = offer.image || seoSettings.defaultSocialImage || siteConfig.heroImageUrl || '';
    const effectiveTitle = ov.metaTitle?.trim() || autoTitle;
    const effectiveDescription = ov.metaDescription?.trim() || autoDescription;
    const effectiveNoIndex = Boolean(ov.noIndex) || !offer.active;
    const includeInSitemap = ov.includeInSitemap !== false && !effectiveNoIndex && offer.active;

    pages.push({
      pageKey,
      kind: 'offer',
      label: offer.name || 'Untitled Offer',
      defaultPath,
      effectivePath: defaultPath,
      slug,
      offerId: offer.id,
      active: offer.active,
      autoTitle,
      autoDescription,
      autoImage,
      override: ov,
      effectiveTitle,
      effectiveDescription,
      effectiveCanonical: ov.canonicalUrl?.trim() || (origin ? `${origin}${defaultPath}` : defaultPath),
      effectiveNoIndex,
      effectiveSocialTitle: ov.socialTitle?.trim() || effectiveTitle,
      effectiveSocialImage: ov.socialImage?.trim() || autoImage,
      includeInSitemap,
      effectiveImageAlt: ov.imageAlt?.trim() || buildOfferAltText(offer),
    });
  }

  return pages;
}

export function renderEffectiveRobotsTxt(seoSettings: SeoSettings, origin: string): string {
  const base = (seoSettings.robotsTxt || '').trim() || buildDefaultRobotsTxt(origin);
  const cleanOrigin = origin.replace(/\/+$/, '');
  return base
    .split(/\r?\n/)
    .map((line) => {
      if (/^\s*sitemap:\s*\/sitemap\.xml\s*$/i.test(line)) {
        return `Sitemap: ${cleanOrigin}/sitemap.xml`;
      }
      return line;
    })
    .join('\n')
    .concat('\n');
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildDynamicSitemapXml(params: {
  origin: string;
  siteConfig: SiteConfig;
  seoSettings: SeoSettings;
  allOffers: OfferItem[];
  homeLastMod?: string;
}): { xml: string; urlCount: number; urls: string[] } {
  const { origin, siteConfig, seoSettings, allOffers, homeLastMod = '' } = params;
  const cleanOrigin = origin.replace(/\/+$/, '');
  const activeOffers = allOffers.filter((o) => o.active);
  const activeCategories = getActiveCategories(activeOffers, siteConfig.categoryOverrides);
  const activeCategoryKeys = new Set(activeCategories.map((c) => `cat:${c.slug}`));
  const { offerSlugById } = buildOfferSlugMaps(activeOffers);

  const toPublicImage = (raw?: string): string | undefined => {
    const trimmed = (raw ?? '').trim();
    if (!trimmed || trimmed.startsWith('data:')) return undefined;
    try {
      return new URL(trimmed, cleanOrigin).toString();
    } catch {
      return undefined;
    }
  };

  const urlBlocks: string[] = [];
  const listedUrls: string[] = [];

  // Static pages (home, about, contact, privacy, terms, disclosures)
  for (const sp of SEO_STATIC_PAGES) {
    const ov = seoSettings.pageOverrides?.[sp.pageKey];
    if (ov?.noIndex || ov?.includeInSitemap === false) continue;
    const path = resolveStaticPagePath(sp.pageKey, sp.defaultPath, seoSettings);
    const loc = `${cleanOrigin}${path}`;
    const priority = sp.pageKey === 'home' ? '1.0' : sp.pageKey === 'about' || sp.pageKey === 'contact' ? '0.6' : '0.5';
    const changefreq = sp.pageKey === 'home' ? 'daily' : 'monthly';
    listedUrls.push(loc);
    urlBlocks.push(
      [
        '  <url>',
        `    <loc>${escapeXml(loc)}</loc>`,
        homeLastMod ? `    <lastmod>${escapeXml(homeLastMod)}</lastmod>` : '',
        `    <changefreq>${changefreq}</changefreq>`,
        `    <priority>${priority}</priority>`,
        '  </url>',
      ]
        .filter(Boolean)
        .join('\n'),
    );
  }

  // Active category pages
  for (const cat of activeCategories) {
    const pageKey = `cat:${cat.slug}`;
    if (!activeCategoryKeys.has(pageKey)) continue;
    const ov = seoSettings.pageOverrides?.[pageKey];
    if (ov?.noIndex || ov?.includeInSitemap === false) continue;
    const path = resolveStaticPagePath(pageKey, `/category/${encodeURIComponent(cat.slug)}`, seoSettings);
    const loc = `${cleanOrigin}${path}`;
    listedUrls.push(loc);
    urlBlocks.push(
      [
        '  <url>',
        `    <loc>${escapeXml(loc)}</loc>`,
        homeLastMod ? `    <lastmod>${escapeXml(homeLastMod)}</lastmod>` : '',
        '    <changefreq>weekly</changefreq>',
        '    <priority>0.85</priority>',
        '  </url>',
      ]
        .filter(Boolean)
        .join('\n'),
    );
  }

  // Active offer pages
  for (const offer of activeOffers) {
    const pageKey = `offer:${offer.id}`;
    const ov = seoSettings.pageOverrides?.[pageKey];
    if (ov?.noIndex || ov?.includeInSitemap === false) continue;
    const slug = offerSlugById.get(offer.id) || offer.id;
    const loc = `${cleanOrigin}/${encodeURIComponent(slug)}`;
    const rawMod = offer.lastVerifiedAt?.slice(0, 10);
    const lastmod = rawMod && /^\d{4}-\d{2}-\d{2}$/.test(rawMod) ? rawMod : undefined;
    const imageLoc = toPublicImage(ov?.socialImage || offer.image);
    const imageTitle = imageLoc ? `${offer.name}${offer.amount ? ` (${offer.amount})` : ''}` : undefined;
    const imageCaption = imageLoc
      ? (ov?.imageAlt || `${offer.name} – ${offer.brand || 'Verified Partner'} ${offer.amount || ''} US promotional offer`)
          .replace(/\s+/g, ' ')
          .trim()
      : undefined;
    listedUrls.push(loc);
    urlBlocks.push(
      [
        '  <url>',
        `    <loc>${escapeXml(loc)}</loc>`,
        lastmod ? `    <lastmod>${escapeXml(lastmod)}</lastmod>` : '',
        '    <changefreq>weekly</changefreq>',
        '    <priority>0.9</priority>',
        imageLoc
          ? [
              '    <image:image>',
              `      <image:loc>${escapeXml(imageLoc)}</image:loc>`,
              imageTitle ? `      <image:title>${escapeXml(imageTitle)}</image:title>` : '',
              imageCaption ? `      <image:caption>${escapeXml(imageCaption)}</image:caption>` : '',
              '    </image:image>',
            ]
              .filter(Boolean)
              .join('\n')
          : '',
        '  </url>',
      ]
        .filter(Boolean)
        .join('\n'),
    );
  }

  // Suppress unused warning on siteConfig if needed in future
  void siteConfig;

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
    ...urlBlocks,
    '</urlset>',
    '',
  ].join('\n');

  return { xml, urlCount: listedUrls.length, urls: listedUrls };
}

function extractInternalLinks(text: string): string[] {
  if (!text) return [];
  const found: string[] = [];
  // Match href="/..." or markdown [label](/...)
  const hrefRegex = /href\s*=\s*["'](\/[^"'#?\s]*)["']/gi;
  let m: RegExpExecArray | null;
  while ((m = hrefRegex.exec(text)) !== null) {
    if (m[1] && !m[1].startsWith('//')) found.push(m[1]);
  }
  const mdRegex = /\]\((\/[^)#?\s]+)\)/g;
  while ((m = mdRegex.exec(text)) !== null) {
    if (m[1] && !m[1].startsWith('//')) found.push(m[1]);
  }
  return found;
}

export function runSeoHealthAudit(params: {
  siteConfig: SiteConfig;
  seoSettings: SeoSettings;
  allOffers: OfferItem[];
  redirects: SeoRedirect[];
  origin?: string;
}): SeoHealthReport {
  const { siteConfig, seoSettings, allOffers, redirects, origin = '' } = params;
  const pages = buildAllSeoPages({ siteConfig, seoSettings, allOffers, origin });
  const indexableOrActivePages = pages.filter((p) => p.active);

  const issues: SeoHealthIssue[] = [];
  const titleMap = new Map<string, SeoPageSummary[]>();
  const descMap = new Map<string, SeoPageSummary[]>();

  let missingTitles = 0;
  let duplicateTitles = 0;
  let missingDescriptions = 0;
  let duplicateDescriptions = 0;
  let missingAltText = 0;
  let brokenInternalLinks = 0;

  // Whole-site robots.txt block check
  const robotsCheck = detectWholeSiteRobotsBlock(seoSettings.robotsTxt);
  if (robotsCheck.blocked) {
    issues.push({
      id: 'robots-block-all',
      category: 'missing-title',
      severity: 'critical',
      path: '/robots.txt',
      title: 'robots.txt blocks the entire site',
      detail: robotsCheck.reason || 'Search engines are disallowed from crawling "/".',
      recommendation: 'Update or restore default robots.txt in the robots.txt tab.',
    });
  }

  for (const page of indexableOrActivePages) {
    const t = page.effectiveTitle.trim();
    if (!t) {
      missingTitles += 1;
      issues.push({
        id: `missing-title-${page.pageKey}`,
        category: 'missing-title',
        severity: 'critical',
        pageKey: page.pageKey,
        path: page.effectivePath,
        title: `Missing meta title on ${page.label}`,
        detail: `${page.effectivePath} has no resolved <title>.`,
        recommendation: 'Add a unique 30–60 character meta title in Page SEO.',
      });
    } else {
      const key = t.toLowerCase();
      const arr = titleMap.get(key) ?? [];
      arr.push(page);
      titleMap.set(key, arr);
    }

    const d = page.effectiveDescription.trim();
    if (!d) {
      missingDescriptions += 1;
      issues.push({
        id: `missing-desc-${page.pageKey}`,
        category: 'missing-description',
        severity: 'critical',
        pageKey: page.pageKey,
        path: page.effectivePath,
        title: `Missing meta description on ${page.label}`,
        detail: `${page.effectivePath} has no resolved meta description.`,
        recommendation: 'Write a compelling 120–160 character description in Page SEO.',
      });
    } else {
      const key = d.toLowerCase();
      const arr = descMap.get(key) ?? [];
      arr.push(page);
      descMap.set(key, arr);
    }
  }

  for (const [normTitle, list] of titleMap.entries()) {
    if (list.length > 1) {
      duplicateTitles += list.length;
      issues.push({
        id: `dup-title-${normTitle.slice(0, 24).replace(/\W+/g, '-')}`,
        category: 'duplicate-title',
        severity: 'warning',
        pageKey: list[0].pageKey,
        path: list.map((p) => p.effectivePath).join(', '),
        title: `Duplicate meta title across ${list.length} pages`,
        detail: `"${list[0].effectiveTitle}" is shared by: ${list.map((p) => p.effectivePath).join(', ')}.`,
        recommendation: 'Give each page a distinct meta title in Page SEO.',
      });
    }
  }

  for (const [normDesc, list] of descMap.entries()) {
    if (list.length > 1) {
      duplicateDescriptions += list.length;
      issues.push({
        id: `dup-desc-${normDesc.slice(0, 24).replace(/\W+/g, '-')}`,
        category: 'duplicate-description',
        severity: 'warning',
        pageKey: list[0].pageKey,
        path: list.map((p) => p.effectivePath).join(', '),
        title: `Duplicate meta description across ${list.length} pages`,
        detail: `Shared description on: ${list.map((p) => p.effectivePath).join(', ')}.`,
        recommendation: 'Customize descriptions in Page SEO so each snippet is unique.',
      });
    }
  }

  // Missing alt text checks (global images + active offers)
  let totalImagesChecked = 0;
  const checkImageAlt = (
    id: string,
    label: string,
    imgUrl: string | undefined,
    altText: string | undefined,
    pageKey?: string,
    path?: string,
  ) => {
    const cleanImg = (imgUrl || '').trim();
    if (!cleanImg) return;
    totalImagesChecked += 1;
    const cleanAlt = (altText || '').trim();
    if (!cleanAlt) {
      missingAltText += 1;
      issues.push({
        id,
        category: 'missing-alt',
        severity: 'warning',
        pageKey,
        path,
        title: `Missing alt text for ${label}`,
        detail: `Image "${cleanImg.slice(0, 64)}" has empty alt text.`,
        recommendation: 'Add descriptive alt text for accessibility and Google Image search.',
      });
    }
  };

  checkImageAlt(
    'alt-hero',
    'Homepage Hero Image',
    siteConfig.heroImageUrl,
    seoSettings.pageOverrides?.home?.imageAlt || (siteConfig.brandName ? `${siteConfig.brandName} showcase` : ''),
    'home',
    '/',
  );
  checkImageAlt(
    'alt-logo',
    'Header Logo Image',
    siteConfig.logoUrl,
    siteConfig.brandName ? `${siteConfig.brandName} Logo` : '',
    'home',
    '/',
  );
  checkImageAlt(
    'alt-footer-icon',
    'Footer Icon Image',
    siteConfig.footerIconUrl,
    siteConfig.brandName ? `${siteConfig.brandName} Footer Icon` : '',
    'home',
    '/',
  );
  checkImageAlt(
    'alt-social-default',
    'Default Social Share Image',
    seoSettings.defaultSocialImage,
    seoSettings.siteName ? `${seoSettings.siteName} social preview` : '',
    'home',
    '/',
  );

  for (const offer of allOffers.filter((o) => o.active)) {
    const ov = seoSettings.pageOverrides?.[`offer:${offer.id}`];
    const computedAlt = ov?.imageAlt?.trim() || (offer.name?.trim() ? buildOfferAltText(offer) : '');
    checkImageAlt(
      `alt-offer-${offer.id}`,
      `Offer image: ${offer.name || offer.id}`,
      offer.image,
      computedAlt,
      `offer:${offer.id}`,
      `/${offer.slug || offer.id}`,
    );
  }

  // Broken internal link checks
  const validInternalPaths = new Set<string>();
  validInternalPaths.add('/');
  for (const p of pages) {
    if (p.active || p.kind === 'static') {
      validInternalPaths.add(normalizeRedirectPath(p.defaultPath));
      validInternalPaths.add(normalizeRedirectPath(p.effectivePath));
    }
  }
  const activeRedirectSources = new Set(
    redirects.filter((r) => r.active).map((r) => normalizeRedirectPath(r.sourcePath)),
  );
  // Allow common system assets/routes
  for (const sys of ['/robots.txt', '/sitemap.xml', '/site.webmanifest', '/favicon.ico', '/favicon.svg']) {
    validInternalPaths.add(sys);
  }

  const checkInternalLink = (id: string, sourceLabel: string, rawLink: string, pageKey?: string) => {
    const trimmed = (rawLink || '').trim();
    if (!trimmed || !trimmed.startsWith('/') || trimmed.startsWith('//')) return;
    const norm = normalizeRedirectPath(trimmed);
    if (!norm) return;
    // Skip /api/media/ assets
    if (norm.startsWith('/api/media/')) return;
    if (!validInternalPaths.has(norm) && !activeRedirectSources.has(norm)) {
      brokenInternalLinks += 1;
      issues.push({
        id,
        category: 'broken-link',
        severity: 'critical',
        pageKey,
        path: norm,
        title: `Broken internal link: ${norm}`,
        detail: `Found in ${sourceLabel}, but no active page or 301 redirect matches "${norm}".`,
        recommendation: 'Update the link or create a 301 redirect in the Redirects section.',
      });
    }
  };

  let totalLinksChecked = 0;
  const linksToAudit: Array<{ id: string; source: string; link: string; pageKey?: string }> = [];

  if (siteConfig.privacyPolicyUrl?.startsWith('/')) {
    linksToAudit.push({
      id: 'link-privacy-url',
      source: 'Privacy Policy URL setting',
      link: siteConfig.privacyPolicyUrl,
      pageKey: 'privacy',
    });
  }
  if (siteConfig.termsOfServiceUrl?.startsWith('/')) {
    linksToAudit.push({
      id: 'link-terms-url',
      source: 'Terms of Service URL setting',
      link: siteConfig.termsOfServiceUrl,
      pageKey: 'terms',
    });
  }
  for (const r of redirects.filter((item) => item.active)) {
    if (r.destinationUrl.startsWith('/')) {
      linksToAudit.push({
        id: `link-redirect-${r.id}`,
        source: `301 Redirect (${r.sourcePath})`,
        link: r.destinationUrl,
      });
    }
  }
  for (const textField of [
    { source: 'About page content', text: siteConfig.aboutFullContent, pageKey: 'about' },
    { source: 'Privacy Policy content', text: siteConfig.privacyPolicyContent, pageKey: 'privacy' },
    { source: 'Terms of Service content', text: siteConfig.termsOfServiceContent, pageKey: 'terms' },
  ]) {
    const extracted = extractInternalLinks(textField.text || '');
    extracted.forEach((lnk, idx) => {
      linksToAudit.push({
        id: `link-copy-${textField.pageKey}-${idx}`,
        source: textField.source,
        link: lnk,
        pageKey: textField.pageKey,
      });
    });
  }
  for (const offer of allOffers.filter((o) => o.active)) {
    if (offer.url?.startsWith('/')) {
      linksToAudit.push({
        id: `link-offer-url-${offer.id}`,
        source: `Offer "${offer.name}" CTA URL`,
        link: offer.url,
        pageKey: `offer:${offer.id}`,
      });
    }
    const embedded = [
      ...extractInternalLinks(offer.details || ''),
      ...extractInternalLinks(offer.howItWorks || ''),
      ...extractInternalLinks(offer.terms || ''),
    ];
    embedded.forEach((lnk, idx) => {
      linksToAudit.push({
        id: `link-offer-body-${offer.id}-${idx}`,
        source: `Offer "${offer.name}" body`,
        link: lnk,
        pageKey: `offer:${offer.id}`,
      });
    });
  }

  // Deduplicate checked pairs by source+link
  const seenPairs = new Set<string>();
  for (const item of linksToAudit) {
    const pairKey = `${item.source}::${item.link}`;
    if (seenPairs.has(pairKey)) continue;
    seenPairs.add(pairKey);
    totalLinksChecked += 1;
    checkInternalLink(item.id, item.source, item.link, item.pageKey);
  }

  // Calculate score (starts at 100, penalize proportionally)
  const penalty =
    (robotsCheck.blocked ? 40 : 0) +
    missingTitles * 12 +
    missingDescriptions * 10 +
    duplicateTitles * 5 +
    duplicateDescriptions * 4 +
    missingAltText * 4 +
    brokenInternalLinks * 12;
  const score = Math.max(0, Math.min(100, 100 - penalty));

  // Sort critical first
  const severityOrder: Record<string, number> = { critical: 0, warning: 1, info: 2 };
  issues.sort((a, b) => (severityOrder[a.severity] ?? 3) - (severityOrder[b.severity] ?? 3));

  return {
    checkedAt: new Date().toISOString(),
    score,
    totalPagesChecked: indexableOrActivePages.length,
    totalImagesChecked,
    totalLinksChecked,
    counts: {
      missingTitles,
      duplicateTitles,
      missingDescriptions,
      duplicateDescriptions,
      missingAltText,
      brokenInternalLinks,
    },
    issues,
  };
}
