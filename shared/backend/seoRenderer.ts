import {
  BLUEPRINT_LIMITS,
  applySiteCopyTemplate,
  buildAutoOfferSlug,
  buildCategoryMetaTitle,
  buildHomeMetaDescription,
  buildHomeMetaTitle,
  buildOfferAltText,
  buildOfferFaqs,
  buildOfferKeywordString,
  buildOfferMetaDescription,
  buildOfferMetaTitle,
  buildOfferSlugMaps,
  buildOfferStepItems,
  buildSeoKeywords,
  buildStaticPageTitle,
  extractOfferKeywords,
  formatLandingTemplate,
  formatMetaDescription,
  getActiveCategories,
  getBannerAspectMeta,
  getCategoryBySlug,
  getCategorySlug,
  parseCustomOfferFaqs,
  resolveLandingCopy,
  resolveOfferLandingTheme,
  resolveSiteCopy,
  sanitizeGoogleVerificationCode,
  slugifyOfferTitle,
  splitLandingHeadline,
  type BannerAspectRatio,
  type BannerFocusPosition,
  type FaqItem,
  type LandingPageCopy,
  type OfferCategoryInfo,
  type OfferItem,
  type SiteConfig,
  type SiteCopyConfig,
} from '../../src/types/cms.ts';
import type { EnvBindings } from './d1Handler.ts';
import {
  findActiveRedirectForPath,
  loadPublicSeoState,
  resolveCanonicalOrigin,
} from './d1Handler.ts';
import {
  SEO_STATIC_PAGES,
  sanitizeGaMeasurementId,
  sanitizeSeoPageSlug,
  type SeoPageOverride,
  type SeoSettings,
} from '../../src/types/seo.ts';

export type SeoPageKind =
  | 'home'
  | 'category'
  | 'offer'
  | 'expired'
  | 'about'
  | 'contact'
  | 'privacy'
  | 'terms'
  | 'disclosures'
  | 'not-found';

export interface SeoResolution {
  status: number;
  redirectLocation?: string;
  kind: SeoPageKind;
  canonicalPathname: string;
  canonicalUrl: string;
  title: string;
  description: string;
  keywords?: string;
  robots: string;
  ogType: 'website' | 'article';
  socialTitle?: string;
  socialImage: string;
  socialImageAlt: string;
  preloadImage?: string;
  modifiedTime?: string;
  articleTags?: string[];
  googleSiteVerification?: string;
  googleAnalyticsId?: string;
  jsonLd: Record<string, unknown>;
  bodyHtml: string;
  initialData: {
    siteConfig: SiteConfig;
    seoSettings?: SeoSettings;
    offers: OfferItem[];
    faqs: FaqItem[];
    isDatabaseSeeded: boolean;
    fromDatabase: boolean;
  };
}

function escapeHtml(text: string): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function serializeSafeJson(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function toPublicImageUrl(rawUrl: string | undefined, origin: string): string {
  const trimmed = (rawUrl ?? '').trim();
  if (!trimmed || trimmed.startsWith('data:')) return '';
  try {
    return new URL(trimmed, origin).toString();
  } catch {
    return '';
  }
}

function findMatchingOffer(key: string, pool: OfferItem[]): OfferItem | null {
  if (!key) return null;
  const normalized = key.toLowerCase();
  const { offerIdBySlug } = buildOfferSlugMaps(pool);
  const byMapId = offerIdBySlug.get(normalized);
  if (byMapId) {
    return pool.find((o) => o.id === byMapId) ?? null;
  }
  return (
    pool.find(
      (o) =>
        o.id === key ||
        slugifyOfferTitle(o.slug ?? '') === normalized ||
        buildAutoOfferSlug(o) === normalized ||
        slugifyOfferTitle(o.name) === normalized,
    ) ?? null
  );
}

const OBJECT_POS_CLASS: Record<BannerFocusPosition, string> = {
  center: 'object-center',
  top: 'object-top',
  bottom: 'object-bottom',
};

const SVG_SHIELD = `<svg class="w-4 h-4 sm:w-5 sm:h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg>`;
const SVG_SHIELD_OFFER_NAV = `<svg class="w-3.5 h-3.5 sm:w-4 sm:h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg>`;
const SVG_SHIELD_SM = `<svg class="w-3.5 h-3.5 text-emerald-300 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg>`;
const SVG_SHIELD_FACT = `<svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg>`;
const SVG_SHIELD_FEATURE = `<svg class="w-6 h-6 text-emerald-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg>`;
const SVG_ZAP_FEATURE = `<svg class="w-6 h-6 text-yellow-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/></svg>`;
const SVG_USER = `<svg class="w-3.5 h-3.5 sm:w-4 sm:h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`;
const SVG_STAR = `<svg class="w-3 h-3 fill-brand-red shrink-0" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/></svg>`;
const SVG_GIFT = `<svg class="w-5 h-5 sm:w-6 sm:h-6 md:w-7 md:h-7 text-brand-red shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/></svg>`;
const SVG_GIFT_CARD = `<svg class="w-5 h-5 text-white/80" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/></svg>`;
const SVG_TAG = `<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/></svg>`;
const SVG_ARROW_RIGHT = `<svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>`;
const SVG_ARROW_LEFT = `<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></svg>`;
const SVG_ARROW_DOWN = `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14"/><path d="m19 12-7 7-7-7"/></svg>`;
const SVG_EXT_SM = `<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>`;
const SVG_EXT = `<svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>`;
const SVG_CHEVRON_RIGHT_SM = `<svg class="w-3.5 h-3.5 text-slate-300 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>`;
const SVG_CHEVRON_RIGHT_MD = `<svg class="w-4 h-4 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>`;
const SVG_CHEVRON_DOWN = `<svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`;
const SVG_COPY = `<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>`;
const SVG_SHARE = `<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" x2="15.42" y1="13.51" y2="17.49"/><line x1="15.41" x2="8.59" y1="6.51" y2="10.49"/></svg>`;

function renderBrandWordmarkHtml(siteConfig: SiteConfig): string {
  const brandName = siteConfig.brandName || 'Reward Radar US';
  const accent = (siteConfig.brandAccent || '').trim();
  if (!accent || !brandName.toLowerCase().includes(accent.toLowerCase())) {
    return `<span>${escapeHtml(brandName)}</span>`;
  }
  const idx = brandName.toLowerCase().indexOf(accent.toLowerCase());
  const before = brandName.slice(0, idx);
  const match = brandName.slice(idx, idx + accent.length);
  const after = brandName.slice(idx + accent.length);
  return `${escapeHtml(before)}<span class="text-brand-red">${escapeHtml(match)}</span>${escapeHtml(after)}`;
}

function getShortDescriptionSsr(text: string, wordLimit = 14): string {
  const words = (text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length <= wordLimit) {
    return words.join(' ');
  }
  return `${words.slice(0, wordLimit).join(' ')}...`;
}

function formatVerifiedDateSsr(raw?: string): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '2026 Editorial Check';
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [y, m, d] = trimmed.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (!Number.isNaN(dt.getTime())) {
      return dt.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        timeZone: 'UTC',
      });
    }
  }
  return trimmed;
}

function buildNavHtml(siteConfig: SiteConfig): string {
  const brandName = siteConfig.brandName || 'Reward Radar US';
  const tagline = escapeHtml(siteConfig.brandTagline || 'Verified US Rewards Directory');
  const logoHtml = siteConfig.logoUrl
    ? `<img src="${escapeHtml(siteConfig.logoUrl)}" alt="${escapeHtml(brandName)} Logo" width="40" height="40" decoding="async" referrerpolicy="no-referrer" class="h-8 w-8 sm:h-10 sm:w-10 rounded-xl object-cover bg-white shadow-[2px_3px_8px_rgba(15,23,42,0.2)] shrink-0" />`
    : `<div class="h-8 w-8 sm:h-10 sm:w-10 rounded-xl bg-gradient-to-br from-brand-blue to-slate-900 text-white flex items-center justify-center shadow-[2px_3px_8px_rgba(15,23,42,0.24)] shrink-0">${SVG_SHIELD}</div>`;
  return `<header class="bg-white sticky top-0 z-50 border-b border-slate-200">
  <div class="max-w-7xl mx-auto px-3 sm:px-4 min-h-14 sm:min-h-20 py-1.5 sm:py-2 flex items-center justify-between gap-2 sm:gap-4">
    <a href="/" class="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
      ${logoHtml}
      <div class="min-w-0">
        <span class="font-display block text-[15px] sm:text-xl md:text-2xl font-black tracking-tight text-brand-blue leading-tight break-words">${renderBrandWordmarkHtml(siteConfig)}</span>
        <span class="hidden sm:block text-[10px] font-semibold text-slate-500 tracking-[0.14em] uppercase leading-tight truncate">${tagline}</span>
      </div>
    </a>
    <div class="flex items-center gap-3 shrink-0">
      <span class="px-2.5 sm:px-4 py-2 sm:py-2.5 bg-brand-blue text-white text-[11px] sm:text-xs font-bold rounded-xl inline-flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0 shadow-sm">${SVG_USER}<span>SIGN IN</span></span>
    </div>
  </div>
</header>`;
}

function buildOfferNavHtml(
  siteConfig: SiteConfig,
  offer: OfferItem,
  landingCopy: LandingPageCopy,
): string {
  const brandName = siteConfig.brandName || 'Reward Radar US';
  const ctaLabel = offer.buttonText?.trim() || `Claim ${offer.amount}`;
  const logoHtml = siteConfig.logoUrl
    ? `<img src="${escapeHtml(siteConfig.logoUrl)}" alt="${escapeHtml(brandName)} Logo" width="28" height="28" decoding="async" referrerpolicy="no-referrer" class="h-6 w-6 sm:h-7 sm:w-7 rounded-md object-cover bg-white shadow-[1px_2px_6px_rgba(15,23,42,0.16)] shrink-0" />`
    : `<div class="h-6 w-6 sm:h-7 sm:w-7 rounded-md bg-gradient-to-br from-brand-blue to-slate-900 text-white flex items-center justify-center shadow-[1px_2px_6px_rgba(15,23,42,0.2)] shrink-0">${SVG_SHIELD_OFFER_NAV}</div>`;
  return `<header class="bg-white/95 backdrop-blur-md sticky top-0 z-50 border-b border-slate-200/90">
  <div class="max-w-6xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3 sm:gap-6 lg:gap-8">
    <a href="/" class="inline-flex items-center gap-2 min-w-0 hover:opacity-85 transition-opacity">
      ${logoHtml}
      <span class="font-display text-base sm:text-lg font-black tracking-tight text-brand-blue whitespace-nowrap truncate leading-none">${renderBrandWordmarkHtml(siteConfig)}</span>
    </a>
    <nav aria-label="Offer page navigation" class="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
      <a href="#overview" class="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0">${escapeHtml(landingCopy.navOverview)}</a>
      <a href="#how-it-works" class="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0">${escapeHtml(landingCopy.navHowToClaim)}</a>
      <a href="#eligibility" class="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0">${escapeHtml(landingCopy.navEligibility)}</a>
      <a href="#faq" class="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0">${escapeHtml(landingCopy.navFaq)}</a>
    </nav>
    <a href="${escapeHtml(offer.url)}" target="_blank" rel="noopener noreferrer sponsored" class="inline-flex items-center gap-1.5 px-4 py-2 bg-brand-red text-white text-xs font-semibold rounded-lg hover:bg-[#9E0827] transition-colors whitespace-nowrap shrink-0 max-w-[180px] sm:max-w-none">
      <span class="truncate">${escapeHtml(ctaLabel)}</span>
      ${SVG_EXT_SM}
    </a>
  </div>
</header>`;
}

function buildFooterHtml(
  siteConfig: SiteConfig,
  activeCategories: OfferCategoryInfo[],
  seoSettings?: { pageOverrides?: Record<string, { customSlug?: string }> },
): string {
  const brandName = siteConfig.brandName || 'Reward Radar US';
  const siteCopy = resolveSiteCopy(siteConfig);
  const disclaimer = escapeHtml(siteConfig.footerDisclaimer);
  const copyright = escapeHtml(siteConfig.footerCopyright);
  const resolvePath = (pageKey: string, fallback: string) => {
    const slug = sanitizeSeoPageSlug(seoSettings?.pageOverrides?.[pageKey]?.customSlug);
    if (!slug) return fallback;
    return pageKey.startsWith('cat:') ? `/category/${encodeURIComponent(slug)}` : `/${encodeURIComponent(slug)}`;
  };
  const aboutPath = resolvePath('about', '/about');
  const contactPath = resolvePath('contact', '/contact');
  const privacyPath = resolvePath('privacy', '/privacy-policy');
  const termsPath = resolvePath('terms', '/terms');
  const disclosuresPath = resolvePath('disclosures', '/disclosures');
  const primaryRegion = siteCopy.footerRegionPrimary.trim();
  const secondaryRegion = (siteConfig.footerRegion || 'United States').trim();
  const showPrimaryRegion =
    Boolean(primaryRegion) && primaryRegion.toLowerCase() !== secondaryRegion.toLowerCase();

  return `<footer class="bg-slate-900 text-white pt-16 pb-10 px-4">
  <div class="max-w-7xl mx-auto">
    <div class="grid grid-cols-1 md:grid-cols-4 gap-12 mb-16">
      <div class="md:col-span-2 space-y-5">
        <div class="flex items-center gap-3">
          ${siteConfig.footerIconUrl ? `<img src="${escapeHtml(siteConfig.footerIconUrl)}" alt="${escapeHtml(brandName)} Footer Icon" width="40" height="40" loading="lazy" decoding="async" referrerpolicy="no-referrer" class="h-10 w-10 rounded-xl object-contain shrink-0" />` : ''}
          <div class="font-display text-2xl font-black tracking-tight">${renderBrandWordmarkHtml(siteConfig)}</div>
          <h2 class="sr-only">Site Directory &amp; Trust Links</h2>
        </div>
        <p class="text-slate-400 text-sm max-w-md leading-relaxed">${disclaimer}</p>
      </div>
      <div class="space-y-4">
        <h3 class="font-bold uppercase tracking-widest text-xs text-slate-400">${escapeHtml(siteCopy.footerCategoriesHeading)}</h3>
        <ul class="space-y-2 text-sm text-slate-300">
          ${
            activeCategories.length > 0
              ? activeCategories
                  .map(
                    (c) =>
                      `<li><a href="${escapeHtml(resolvePath(`cat:${c.slug}`, `/category/${encodeURIComponent(c.slug)}`))}" class="hover:text-white underline decoration-slate-700">${escapeHtml(c.label)}</a></li>`,
                  )
                  .join('\n          ')
              : `<li><a href="/#offers" class="hover:text-white underline decoration-slate-700">${escapeHtml(siteCopy.footerEmptyCategoriesLabel)}</a></li>`
          }
        </ul>
      </div>
      <div class="space-y-4">
        <h3 class="font-bold uppercase tracking-widest text-xs text-slate-400">${escapeHtml(siteConfig.footerLinksHeading || 'Trust & Legal')}</h3>
        <ul class="space-y-2 text-sm text-slate-300">
          <li><a href="${escapeHtml(aboutPath)}" class="hover:text-white underline decoration-slate-700">${escapeHtml(siteCopy.footerAboutLabel)}</a></li>
          <li><a href="${escapeHtml(contactPath)}" class="hover:text-white underline decoration-slate-700">${escapeHtml(siteCopy.footerContactLabel)}</a></li>
          <li><a href="${escapeHtml(privacyPath)}" class="hover:text-white underline decoration-slate-700">${escapeHtml(siteConfig.privacyPolicyLabel || 'Privacy Policy')}</a></li>
          <li><a href="${escapeHtml(termsPath)}" class="hover:text-white underline decoration-slate-700">${escapeHtml(siteConfig.termsOfServiceLabel || 'Terms of Service')}</a></li>
          <li><a href="${escapeHtml(disclosuresPath)}#offer-disclosure" class="hover:text-white underline decoration-slate-700">${escapeHtml(siteCopy.footerOfferDisclosureLabel)}</a></li>
          <li><a href="${escapeHtml(disclosuresPath)}#advertising-disclosure" class="hover:text-white underline decoration-slate-700">${escapeHtml(siteCopy.footerAdvertisingDisclosureLabel)}</a></li>
          <li><a href="${escapeHtml(disclosuresPath)}#brand-disclaimer" class="hover:text-white underline decoration-slate-700">${escapeHtml(siteCopy.footerBrandDisclaimerLabel)}</a></li>
        </ul>
      </div>
    </div>
    <div class="pt-8 border-t border-slate-800 flex flex-col sm:flex-row justify-between gap-4 text-xs text-slate-400">
      <p>&copy; ${copyright}</p>
      <div class="flex items-center gap-4">
        ${showPrimaryRegion ? `<span>${escapeHtml(primaryRegion)}</span><span class="w-px h-3 bg-slate-700"></span>` : ''}
        <span>${escapeHtml(secondaryRegion)}</span>
      </div>
    </div>
  </div>
</footer>`;
}

function renderOfferVisualHtml(
  offer: OfferItem,
  landingCopy?: LandingPageCopy,
  priority = false,
): string {
  const rawAspect: BannerAspectRatio =
    landingCopy && landingCopy.syncCardAspect ? landingCopy.bannerAspect : '16/9';
  const cardAspect: BannerAspectRatio = rawAspect === 'auto' ? '16/9' : rawAspect;
  const aspectMeta = getBannerAspectMeta(cardAspect);
  const isContain = Boolean(landingCopy?.syncCardAspect && landingCopy.bannerFit === 'contain');
  const focusPos: BannerFocusPosition =
    landingCopy && landingCopy.syncCardAspect ? landingCopy.bannerPosition : 'center';
  const accentHex = BLUEPRINT_LIMITS.hexColorRegex.test(offer.color) ? offer.color : '#002868';
  const imgW = Math.round(aspectMeta.width * (800 / 1200));
  const imgH = Math.round(aspectMeta.height * (800 / 1200));
  const badge = offer.badgeText?.trim();

  const mediaHtml = offer.image
    ? `<img src="${escapeHtml(offer.image)}" alt="${escapeHtml(buildOfferAltText(offer))}" width="${imgW}" height="${imgH}" loading="${priority ? 'eager' : 'lazy'}" decoding="async" fetchpriority="${priority ? 'high' : 'auto'}" referrerpolicy="no-referrer" class="w-full h-full block transition-opacity duration-200 group-hover:opacity-95 ${
        isContain ? 'object-contain object-center' : `object-cover ${OBJECT_POS_CLASS[focusPos] || 'object-center'}`
      }" />`
    : `<div class="w-full h-full p-7 flex flex-col justify-between text-white" style="background:linear-gradient(135deg, ${escapeHtml(accentHex)} 0%, #0F172A 100%)">
        <div class="flex items-center justify-between">
          <span class="text-xs font-semibold tracking-wide text-white/85">${escapeHtml(offer.brand)}</span>
          ${SVG_GIFT_CARD}
        </div>
        <div>
          <div class="font-display text-4xl font-black tracking-tight tabular-nums font-mono">${escapeHtml(offer.amount)}</div>
          <div class="text-xs text-white/80 mt-1">${escapeHtml(offer.name)}</div>
        </div>
      </div>`;

  const badgeHtml =
    badge && !isContain
      ? `<div class="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/70 via-black/25 to-transparent pointer-events-none flex items-end px-4 pb-2.5" aria-hidden="true"><span class="inline-flex items-center gap-1.5 text-[11px] font-medium text-white/95 truncate">${SVG_SHIELD_SM}${escapeHtml(badge)}</span></div>`
      : '';

  return `<div class="w-full relative overflow-hidden ${aspectMeta.aspectClass || 'aspect-[16/9]'} ${
    isContain ? 'bg-slate-50 border-b border-slate-100' : 'bg-slate-100'
  }">${mediaHtml}${badgeHtml}</div>`;
}

function renderOfferCardHtml(
  offer: OfferItem,
  offerPath: string,
  landingCopy?: LandingPageCopy,
  priority = false,
  siteCopy?: SiteCopyConfig,
  resolveCatPath?: (slug: string) => string,
  categoryLabelMap?: Map<string, string>,
): string {
  const categorySlug = getCategorySlug(offer.category);
  const categoryPath = resolveCatPath
    ? resolveCatPath(categorySlug)
    : `/category/${encodeURIComponent(categorySlug)}`;
  const displayCategory = categoryLabelMap?.get(categorySlug) || offer.category;
  const preview = getShortDescriptionSsr(offer.desc, 14);
  const detailsLabel = siteCopy?.offerCardDetailsLabel || 'Eligibility & Details →';
  const ctaLabel = offer.buttonText?.trim() || siteCopy?.offerCardCtaFallback || 'CLAIM REWARD';
  return `<article class="group bg-white rounded-[2.5rem] overflow-hidden shadow-xl shadow-slate-200/50 border border-slate-100 flex flex-col h-full hover:-translate-y-1.5 transition-all duration-300">
  <a href="${escapeHtml(offerPath)}" class="block focus:outline-none">
    ${renderOfferVisualHtml(offer, landingCopy, priority)}
  </a>
  <div class="p-8 flex-grow flex flex-col justify-between space-y-6">
    <div>
      <div class="flex items-center justify-between gap-2 mb-2.5">
        <a href="${escapeHtml(categoryPath)}" class="text-[11px] font-bold uppercase tracking-wider text-brand-blue hover:underline">${escapeHtml(displayCategory)}</a>
        <span class="text-xs font-black text-brand-red">${escapeHtml(offer.amount)}</span>
      </div>
      <a href="${escapeHtml(offerPath)}" class="block focus:outline-none">
        <div class="flex items-center justify-between gap-2 mb-2">
          <h3 class="text-xl font-bold text-slate-800 group-hover:text-brand-blue transition-colors">${escapeHtml(offer.name)}</h3>
        </div>
        <p class="text-slate-600 text-sm leading-relaxed">${escapeHtml(preview)}</p>
      </a>
    </div>
    <div class="space-y-4">
      <div class="flex items-center justify-between text-xs font-bold text-slate-500 pt-2 border-t border-slate-100">
        <span>${escapeHtml(offer.brand)}</span>
        <a href="${escapeHtml(offerPath)}" class="text-brand-blue hover:underline">${escapeHtml(detailsLabel)}</a>
      </div>
      <div class="flex items-center gap-2">
        <a href="${escapeHtml(offer.url)}" target="_blank" rel="noopener noreferrer sponsored" class="flex-1 flex items-center justify-center gap-2 py-4 bg-brand-blue text-white rounded-2xl font-black tracking-wide shadow-lg hover:bg-brand-red transition-all">${escapeHtml(ctaLabel)} ${SVG_ARROW_RIGHT}</a>
      </div>
    </div>
  </div>
</article>`;
}

export async function resolveSeoPage(requestUrl: URL, env: EnvBindings): Promise<SeoResolution> {
  const origin = resolveCanonicalOrigin(requestUrl, env);
  const rawPathname = requestUrl.pathname || '/';

  // 1. Trailing slash redirect (except root "/")
  if (rawPathname.length > 1 && rawPathname.endsWith('/')) {
    const cleanPath = rawPathname.replace(/\/+$/, '') || '/';
    const search = requestUrl.search || '';
    return {
      status: 301,
      redirectLocation: `${origin}${cleanPath}${search}`,
      kind: 'home',
      canonicalPathname: cleanPath,
      canonicalUrl: `${origin}${cleanPath}`,
      title: '',
      description: '',
      robots: 'noindex, follow',
      ogType: 'website',
      socialImage: '',
      socialImageAlt: '',
      jsonLd: {},
      bodyHtml: '',
      initialData: {
        siteConfig: {} as SiteConfig,
        offers: [],
        faqs: [],
        isDatabaseSeeded: false,
        fromDatabase: false,
      },
    };
  }

  const { siteConfig, seoSettings, allOffers, faqs, isDatabaseSeeded, fromDatabase } =
    await loadPublicSeoState(env);

  // 1b. Execute admin-configured active 301 redirects from database immediately
  if (fromDatabase && env.DB && rawPathname !== '/') {
    const matchedRedirect = await findActiveRedirectForPath(env.DB, rawPathname);
    if (matchedRedirect) {
      const search = requestUrl.search || '';
      const target = /^https?:\/\//i.test(matchedRedirect.destinationUrl)
        ? matchedRedirect.destinationUrl
        : `${origin}${matchedRedirect.destinationUrl}${search}`;
      return {
        status: 301,
        redirectLocation: target,
        kind: 'home',
        canonicalPathname: rawPathname,
        canonicalUrl: target,
        title: '',
        description: '',
        robots: 'noindex, follow',
        ogType: 'website',
        socialImage: '',
        socialImageAlt: '',
        jsonLd: {},
        bodyHtml: '',
        initialData: {
          siteConfig,
          seoSettings,
          offers: [],
          faqs: [],
          isDatabaseSeeded,
          fromDatabase: true,
        },
      };
    }
  }

  // If Cloudflare D1 is temporarily unreachable or unconfigured, never flash built-in preview/seed
  // data. Render a neutral loading shell matching App.tsx so the client fetches live D1 directly.
  if (!fromDatabase) {
    const cleanPath = rawPathname || '/';
    const canonicalUrl = `${origin}${cleanPath}`;
    const safeBrand = siteConfig.brandName || 'Reward Radar US';
    const googleSiteVerification = sanitizeGoogleVerificationCode(
      env.GOOGLE_SITE_VERIFICATION,
    );
    return {
      status: 200,
      kind: cleanPath === '/' ? 'home' : 'offer',
      canonicalPathname: cleanPath,
      canonicalUrl,
      title: safeBrand,
      description: `Loading latest verified listings from ${safeBrand}.`,
      robots: 'noindex, nofollow',
      ogType: 'website',
      socialImage: `${origin}/favicon-512x512.png`,
      socialImageAlt: safeBrand,
      googleSiteVerification: googleSiteVerification || undefined,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'WebSite',
            name: safeBrand,
            url: `${origin}/`,
            inLanguage: 'en-US',
          },
        ],
      },
      bodyHtml: `<div class="min-h-screen bg-[#F3F4F6] text-slate-900 flex items-center justify-center p-6"><div class="w-8 h-8 border-4 border-slate-300 border-t-brand-blue rounded-full animate-spin" aria-label="Loading"></div></div>`,
      initialData: {
        siteConfig: {} as SiteConfig,
        offers: [],
        faqs: [],
        isDatabaseSeeded: false,
        fromDatabase: false,
      },
    };
  }

  const siteLandingCopy = resolveLandingCopy(siteConfig);
  const activeOffers = allOffers.filter((o) => o.active);
  const activeCategories = getActiveCategories(activeOffers, siteConfig.categoryOverrides);
  const categoryLabelMap = new Map(activeCategories.map((c) => [c.slug, c.label]));
  const siteCopy = resolveSiteCopy(siteConfig);
  const { offerSlugById } = buildOfferSlugMaps(activeOffers);
  const getOfferPath = (id: string) => `/${encodeURIComponent(offerSlugById.get(id) || id)}`;

  // 2. Legacy /offers/:key -> 301 canonical redirect to /:slug (or 410 if expired)
  const legacyMatch = rawPathname.match(/^\/offers\/([^/]+)$/);
  let legacyExpiredSegment: string | null = null;
  if (legacyMatch) {
    let key = legacyMatch[1];
    try {
      key = decodeURIComponent(key);
    } catch {
      // Keep raw key
    }
    const matchedActive = findMatchingOffer(key, activeOffers);
    if (matchedActive) {
      const targetPath = getOfferPath(matchedActive.id);
      return {
        status: 301,
        redirectLocation: `${origin}${targetPath}`,
        kind: 'offer',
        canonicalPathname: targetPath,
        canonicalUrl: `${origin}${targetPath}`,
        title: '',
        description: '',
        robots: 'noindex, follow',
        ogType: 'article',
        socialImage: '',
        socialImageAlt: '',
        jsonLd: {},
        bodyHtml: '',
        initialData: {
          siteConfig,
          offers: activeOffers,
          faqs,
          isDatabaseSeeded,
          fromDatabase: true,
        },
      };
    }
    legacyExpiredSegment = key;
  }

  const brandName = seoSettings.siteName || siteConfig.brandName || 'Reward Radar US';
  const googleSiteVerification = sanitizeGoogleVerificationCode(
    seoSettings.googleSiteVerification ||
      siteConfig.googleSiteVerification ||
      env.GOOGLE_SITE_VERIFICATION,
  );
  const googleAnalyticsId = sanitizeGaMeasurementId(seoSettings.googleAnalyticsId);
  const defaultSocialImageAbsolute = toPublicImageUrl(
    seoSettings.defaultSocialImage || siteConfig.heroImageUrl,
    origin,
  );
  const schemaCfg = seoSettings.schema;
  const schemaOrigin = schemaCfg?.siteUrl?.trim() || origin;
  const logoAbsolute = toPublicImageUrl(
    schemaCfg?.logoUrl || siteConfig.logoUrl || seoSettings.faviconUrl || siteConfig.faviconUrl,
    origin,
  );
  const orgId = `${schemaOrigin}/#organization`;
  const websiteId = `${schemaOrigin}/#website`;
  const schemaEnabled = schemaCfg ? schemaCfg.enabled !== false : true;
  const schemaOrgName = schemaCfg?.orgName?.trim() || brandName;
  const fallbackAltNames = /reward\s*radar/i.test(brandName)
    ? ['Reward Radar', 'Reward Radar US', `${brandName} Online Offers`]
    : [brandName, `${brandName} Online Offers`];
  const resolvedAltNames =
    schemaCfg?.alternateNames && schemaCfg.alternateNames.length > 0
      ? schemaCfg.alternateNames
      : fallbackAltNames;
  const baseOrgNode: Record<string, unknown> = {
    '@type': schemaCfg?.orgType || 'Organization',
    '@id': orgId,
    name: schemaOrgName,
    alternateName: resolvedAltNames,
    url: `${schemaOrigin}/`,
    ...(schemaCfg?.description?.trim() ? { description: schemaCfg.description.trim() } : {}),
    areaServed: schemaCfg?.areaServed?.trim() || 'US',
    ...(logoAbsolute ? { logo: { '@type': 'ImageObject', url: logoAbsolute } } : {}),
    ...(schemaCfg?.sameAs && schemaCfg.sameAs.length > 0 ? { sameAs: schemaCfg.sameAs } : {}),
    ...(schemaCfg?.contactEmail?.trim() || siteConfig.contactEmail
      ? {
          contactPoint: {
            '@type': 'ContactPoint',
            contactType: schemaCfg?.contactType?.trim() || 'editorial support',
            email: schemaCfg?.contactEmail?.trim() || siteConfig.contactEmail,
            areaServed: schemaCfg?.areaServed?.trim() || 'US',
          },
        }
      : {}),
  };

  const baseWebSiteNode: Record<string, unknown> = {
    '@type': 'WebSite',
    '@id': websiteId,
    name: schemaOrgName,
    alternateName: resolvedAltNames,
    url: `${schemaOrigin}/`,
    publisher: { '@id': orgId },
    inLanguage: 'en-US',
    keywords: buildSeoKeywords([], brandName),
    description:
      schemaCfg?.description?.trim() ||
      seoSettings.defaultMetaDescription ||
      buildHomeMetaDescription(siteConfig),
  };

  const customJsonLdNodes: Array<Record<string, unknown>> = [];
  if (schemaEnabled && schemaCfg?.customJsonLd?.trim()) {
    try {
      const parsed = JSON.parse(schemaCfg.customJsonLd) as unknown;
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item && typeof item === 'object' && !Array.isArray(item)) {
            customJsonLdNodes.push(item as Record<string, unknown>);
          }
        }
      } else if (parsed && typeof parsed === 'object') {
        const rec = parsed as Record<string, unknown>;
        if (Array.isArray(rec['@graph'])) {
          for (const item of rec['@graph']) {
            if (item && typeof item === 'object' && !Array.isArray(item)) {
              customJsonLdNodes.push(item as Record<string, unknown>);
            }
          }
        } else {
          customJsonLdNodes.push(rec);
        }
      }
    } catch {
      // Ignore malformed custom JSON-LD
    }
  }

  const getPageOverride = (pageKey: string): SeoPageOverride | undefined =>
    seoSettings.pageOverrides?.[pageKey];

  // Resolve custom static page slug aliases
  const staticPathAliasKey = (() => {
    const trimmed = rawPathname.replace(/^\/+|\/+$/g, '').toLowerCase();
    if (!trimmed || trimmed.includes('/')) return null;
    for (const sp of SEO_STATIC_PAGES) {
      if (sp.pageKey === 'home') continue;
      const customSlug = sanitizeSeoPageSlug(seoSettings.pageOverrides?.[sp.pageKey]?.customSlug);
      if (customSlug && customSlug === trimmed) {
        return sp.defaultPath;
      }
    }
    return null;
  })();

  // Resolve custom category slug alias
  const categoryPathAliasSlug = (() => {
    const m = rawPathname.match(/^\/category\/([^/]+)$/);
    if (!m) return null;
    const incoming = sanitizeSeoPageSlug(m[1]);
    if (!incoming) return null;
    for (const [key, ov] of Object.entries(seoSettings.pageOverrides || {})) {
      if (!key.startsWith('cat:')) continue;
      const customSlug = sanitizeSeoPageSlug(ov.customSlug);
      if (customSlug && customSlug === incoming) {
        return key.slice(4);
      }
    }
    return null;
  })();

  const effectiveRoutePathname = staticPathAliasKey || rawPathname;

  const resolveStaticLink = (pageKey: string, fallback: string): string => {
    const customSlug = sanitizeSeoPageSlug(seoSettings.pageOverrides?.[pageKey]?.customSlug);
    return customSlug ? `/${encodeURIComponent(customSlug)}` : fallback;
  };
  const resolveCategoryLink = (slug: string): string => {
    const customSlug = sanitizeSeoPageSlug(seoSettings.pageOverrides?.[`cat:${slug}`]?.customSlug);
    return `/category/${encodeURIComponent(customSlug || slug)}`;
  };

  const makeOutput = (params: {
    status: number;
    kind: SeoPageKind;
    pageKey?: string;
    canonicalPathname: string;
    title: string;
    description: string;
    keywords?: string;
    robots?: string;
    ogType?: 'website' | 'article';
    socialImage?: string;
    socialImageAlt?: string;
    preloadImage?: string;
    modifiedTime?: string;
    articleTags?: string[];
    extraGraph?: Array<Record<string, unknown>>;
    mainHtml: string;
    headerHtml?: string;
  }): SeoResolution => {
    const ov = params.pageKey ? getPageOverride(params.pageKey) : undefined;
    const resolvedTitle = ov?.metaTitle?.trim() || params.title;
    const resolvedDescription = ov?.metaDescription?.trim() || params.description;
    const resolvedSocialTitle = ov?.socialTitle?.trim() || resolvedTitle;
    const customCanonical = ov?.canonicalUrl?.trim();
    let canonicalUrl = `${origin}${params.canonicalPathname}`;
    if (customCanonical) {
      if (customCanonical.startsWith('/') && !customCanonical.startsWith('//')) {
        canonicalUrl = `${origin}${customCanonical}`;
      } else if (/^https?:\/\/.+/i.test(customCanonical)) {
        canonicalUrl = customCanonical;
      }
    }
    const socialImage =
      toPublicImageUrl(ov?.socialImage, origin) ||
      params.socialImage ||
      defaultSocialImageAbsolute ||
      logoAbsolute ||
      `${origin}/favicon-512x512.png`;
    const socialImageAlt =
      ov?.imageAlt?.trim() ||
      params.socialImageAlt ||
      `${brandName} verified US online offers and rewards`;

    const robotsValue = ov?.noIndex
      ? 'noindex, follow'
      : params.robots ||
        'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

    const jsonLd: Record<string, unknown> = schemaEnabled
      ? {
          '@context': 'https://schema.org',
          '@graph': [
            baseWebSiteNode,
            baseOrgNode,
            ...(params.extraGraph ?? []),
            ...customJsonLdNodes,
          ],
        }
      : {
          '@context': 'https://schema.org',
          '@graph': [...customJsonLdNodes],
        };

    const bodyHtml = `<div class="bg-[#F3F4F6] text-slate-900 selection:bg-red-100 overflow-x-hidden pt-0 min-h-screen flex flex-col">
${params.headerHtml || buildNavHtml(siteConfig)}
<main id="main-content" class="flex-1">${params.mainHtml}</main>
${buildFooterHtml(siteConfig, activeCategories, seoSettings)}
</div>`;

    return {
      status: params.status,
      kind: params.kind,
      canonicalPathname: params.canonicalPathname,
      canonicalUrl,
      title: resolvedTitle,
      description: resolvedDescription,
      keywords: params.keywords || buildSeoKeywords([], brandName),
      robots: robotsValue,
      ogType: params.ogType || 'website',
      socialTitle: resolvedSocialTitle,
      socialImage,
      socialImageAlt,
      preloadImage: params.preloadImage,
      modifiedTime: params.modifiedTime,
      articleTags: params.articleTags,
      googleSiteVerification: googleSiteVerification || undefined,
      googleAnalyticsId,
      jsonLd,
      bodyHtml,
      initialData: {
        siteConfig,
        seoSettings,
        offers: activeOffers,
        faqs,
        isDatabaseSeeded,
        fromDatabase: true,
      },
    };
  };

  // Route: HOME
  if (rawPathname === '/') {
    const title = seoSettings.defaultMetaTitle?.trim() || buildHomeMetaTitle({ ...siteConfig, brandName });
    const description =
      seoSettings.defaultMetaDescription?.trim() || buildHomeMetaDescription({ ...siteConfig, brandName });
    const extraGraph: Array<Record<string, unknown>> = [
      {
        '@type': 'CollectionPage',
        name: title,
        description,
        url: `${origin}/`,
        inLanguage: 'en-US',
        keywords: buildSeoKeywords([], brandName),
      },
    ];

    if (activeOffers.length > 0) {
      extraGraph.push({
        '@type': 'ItemList',
        name: siteConfig.offersHeading || 'Current Verified Offers',
        itemListElement: activeOffers.slice(0, 20).map((item, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: `${item.name} (${item.amount})`,
          url: `${origin}${getOfferPath(item.id)}`,
        })),
      });
    }
    if (faqs.length > 0) {
      extraGraph.push({
        '@type': 'FAQPage',
        mainEntity: faqs.map((faq) => ({
          '@type': 'Question',
          name: faq.question,
          acceptedAnswer: { '@type': 'Answer', text: faq.answer },
        })),
      });
    }

    const hasHeroImage = Boolean(siteConfig.heroImageUrl?.trim());
    const aboutHeadingRaw = siteConfig.aboutHeading || '';
    const accentToken = (siteConfig.brandAccent || '').trim();
    const aboutHeadingHtml = (() => {
      if (aboutHeadingRaw === 'Why Americans Trust Reward Radar.') {
        return `Why Americans Trust <br /><span class="text-brand-red">Reward Radar.</span>`;
      }
      if (accentToken) {
        const idx = aboutHeadingRaw.toLowerCase().indexOf(accentToken.toLowerCase());
        if (idx >= 0) {
          const before = escapeHtml(aboutHeadingRaw.slice(0, idx));
          const hit = escapeHtml(aboutHeadingRaw.slice(idx, idx + accentToken.length));
          const after = escapeHtml(aboutHeadingRaw.slice(idx + accentToken.length));
          return `${before}<span class="text-brand-red">${hit}</span>${after}`;
        }
      }
      return escapeHtml(aboutHeadingRaw);
    })();
    const aboutLinkPath = resolveStaticLink('about', '/about');
    const contactLinkPath = resolveStaticLink('contact', '/contact');

    const mainHtml = `<section class="relative pt-8 md:pt-10 ${hasHeroImage ? 'pb-6 md:pb-8' : 'pb-4 md:pb-6'} px-4 overflow-hidden">
  <div class="absolute top-0 left-0 w-full h-full bg-gradient-to-b from-brand-blue/5 to-transparent -z-10"></div>
  <div class="max-w-4xl mx-auto text-center space-y-4">
    ${
      siteConfig.heroEyebrow.trim()
        ? `<div class="inline-flex items-center justify-center gap-1.5 flex-wrap max-w-full">
      <span class="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-1.5 rounded-full bg-red-100 text-brand-red font-bold text-[11px] sm:text-xs uppercase tracking-wider sm:tracking-widest border border-red-200 leading-snug">
        ${SVG_STAR}
        <span>${escapeHtml(siteConfig.heroEyebrow)}</span>
      </span>
    </div>`
        : ''
    }
    <h1 class="font-display text-4xl md:text-6xl lg:text-[4.5rem] font-black text-slate-950 leading-[1.04] tracking-[-0.028em] [text-wrap:balance]">
      ${escapeHtml(siteConfig.heroTitleLine1)} <br />
      <span class="animate-shimmer">${escapeHtml(siteConfig.heroTitleLine2)}</span>
    </h1>
    <p class="text-lg md:text-xl text-slate-600 max-w-2xl mx-auto leading-relaxed">${escapeHtml(siteConfig.heroSubtitle)}</p>
  </div>
  ${
    hasHeroImage
      ? `<div class="max-w-5xl mx-auto mt-6">
    <a href="/#offers" class="block rounded-2xl md:rounded-[2rem] overflow-hidden shadow-2xl shadow-slate-300/60 border border-slate-200/80 aspect-[16/9]">
      <img src="${escapeHtml(siteConfig.heroImageUrl)}" alt="${escapeHtml(applySiteCopyTemplate(siteCopy.heroImageAltTemplate, { site: brandName }))}" width="1280" height="720" loading="eager" decoding="async" fetchpriority="high" referrerpolicy="no-referrer" class="w-full h-full object-cover block" />
    </a>
  </div>`
      : ''
  }
</section>
<section id="offers" class="max-w-7xl mx-auto px-4 pt-6 pb-14 md:pt-8 md:pb-16">
  <div class="flex flex-col md:flex-row md:items-end justify-between mb-8 gap-4">
    <div>
      <h2 class="font-display text-xl sm:text-2xl md:text-3xl font-black text-brand-blue flex items-center gap-2 sm:gap-3 leading-snug tracking-tight">
        ${SVG_GIFT}
        <span>${escapeHtml(siteConfig.offersHeading)}</span>
      </h2>
      <p class="text-xs sm:text-sm md:text-base text-slate-600 font-medium mt-1.5">${escapeHtml(siteConfig.offersSubheading)}</p>
    </div>
  </div>
  ${
    activeCategories.length > 0
      ? `<nav aria-label="Offer Categories" class="flex flex-wrap items-center gap-2 mb-10">
    <span class="text-xs font-bold uppercase tracking-wider text-slate-500 mr-1 inline-flex items-center gap-1">${SVG_TAG} ${escapeHtml(siteCopy.categoriesLabel)}</span>
    ${activeCategories.map((c) => `<a href="${escapeHtml(resolveCategoryLink(c.slug))}" class="px-3.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:border-brand-blue hover:text-brand-blue transition-colors">${escapeHtml(c.label)}</a>`).join('\n    ')}
  </nav>`
      : ''
  }
  ${
    activeOffers.length > 0
      ? `<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
    ${activeOffers.map((offer, idx) => renderOfferCardHtml(offer, getOfferPath(offer.id), siteLandingCopy, idx === 0 && !hasHeroImage, siteCopy, resolveCategoryLink, categoryLabelMap)).join('\n')}
  </div>`
      : `<div class="bg-white rounded-3xl border border-slate-200 p-10 text-center max-w-2xl mx-auto space-y-3">
    <p class="text-base font-bold text-slate-800">${escapeHtml(siteCopy.emptyOffersHeading)}</p>
    <p class="text-sm text-slate-500">${escapeHtml(siteCopy.emptyOffersMessage)}</p>
  </div>`
  }
</section>
<section id="about" class="bg-brand-blue py-20 text-white overflow-hidden relative">
  <div class="max-w-5xl mx-auto px-4 relative z-10 space-y-10 text-center">
    <div class="space-y-4">
      <h2 class="font-display text-3xl md:text-5xl font-black leading-tight tracking-tight">${aboutHeadingHtml}</h2>
      <p class="text-white/80 max-w-2xl mx-auto text-base md:text-lg">${escapeHtml(siteConfig.aboutSubheading)}</p>
    </div>
    <div class="grid grid-cols-1 md:grid-cols-2 gap-8 text-left">
      <div class="flex gap-4 p-6 bg-white/5 rounded-3xl border border-white/10 backdrop-blur-sm">
        <div class="flex-shrink-0 w-12 h-12 bg-white/10 rounded-xl flex items-center justify-center border border-white/20">${SVG_SHIELD_FEATURE}</div>
        <div>
          <h3 class="text-xl font-bold mb-1">${escapeHtml(siteConfig.aboutFeature1Title)}</h3>
          <p class="text-white/75 text-sm leading-relaxed">${escapeHtml(siteConfig.aboutFeature1Desc)}</p>
        </div>
      </div>
      <div class="flex gap-4 p-6 bg-white/5 rounded-3xl border border-white/10 backdrop-blur-sm">
        <div class="flex-shrink-0 w-12 h-12 bg-white/10 rounded-xl flex items-center justify-center border border-white/20">${SVG_ZAP_FEATURE}</div>
        <div>
          <h3 class="text-xl font-bold mb-1">${escapeHtml(siteConfig.aboutFeature2Title)}</h3>
          <p class="text-white/75 text-sm leading-relaxed">${escapeHtml(siteConfig.aboutFeature2Desc)}</p>
        </div>
      </div>
    </div>
    <div class="bg-white/5 border border-white/15 rounded-3xl p-6 max-w-3xl mx-auto text-sm text-white/85 space-y-3">
      <div class="font-bold text-white">${escapeHtml(siteConfig.editorialName)} &mdash; ${escapeHtml(siteConfig.editorialRole)}</div>
      <p class="text-white/75 leading-relaxed">${escapeHtml(siteConfig.editorialNote)}</p>
      <p class="text-white/70 text-xs leading-relaxed">${escapeHtml(applySiteCopyTemplate(siteCopy.aboutSeoParagraph, { site: brandName }))}</p>
      <div class="flex flex-wrap justify-center gap-4 pt-1 text-xs font-bold">
        <a href="${escapeHtml(aboutLinkPath)}" class="underline text-white hover:text-red-200">${escapeHtml(siteCopy.aboutPolicyLinkLabel)}</a>
        <a href="${escapeHtml(contactLinkPath)}" class="underline text-white hover:text-red-200">${escapeHtml(siteCopy.aboutContactLinkLabel)}</a>
      </div>
    </div>
  </div>
</section>
${
  faqs.length > 0
    ? `<section class="max-w-4xl mx-auto px-4 py-20 cv-auto">
  <div class="flex flex-col items-center mb-12 gap-3">
    <h2 class="font-display text-3xl font-black text-center text-slate-900 tracking-tight">${escapeHtml(siteConfig.faqHeading)}</h2>
  </div>
  <div class="space-y-4">
    ${faqs
      .map(
        (f) => `<details class="group bg-white rounded-2xl border border-slate-200 overflow-hidden cursor-pointer">
      <summary class="flex items-center justify-between p-6 font-bold text-slate-800 focus:outline-none list-none">
        <h3 class="text-base font-bold text-slate-800 m-0">${escapeHtml(f.question)}</h3>
        <span class="group-open:rotate-180 transition-transform duration-300 shrink-0 ml-4">${SVG_CHEVRON_DOWN}</span>
      </summary>
      <div class="px-6 pb-6 text-slate-600 text-sm leading-relaxed">${escapeHtml(f.answer)}</div>
    </details>`,
      )
      .join('\n    ')}
  </div>
</section>`
    : ''
}`;

    return makeOutput({
      status: 200,
      kind: 'home',
      pageKey: 'home',
      canonicalPathname: '/',
      title,
      description,
      preloadImage: hasHeroImage ? toPublicImageUrl(siteConfig.heroImageUrl, origin) || undefined : undefined,
      extraGraph,
      mainHtml,
    });
  }

  // Route: CATEGORY (/category/:slug)
  const categoryMatch = rawPathname.match(/^\/category\/([^/]+)$/);
  if (categoryMatch) {
    let rawSlug = categoryMatch[1];
    try {
      rawSlug = decodeURIComponent(rawSlug);
    } catch {
      // Keep raw slug
    }
    const categoryInfo: OfferCategoryInfo | null = getCategoryBySlug(
      categoryPathAliasSlug || rawSlug,
      siteConfig.categoryOverrides,
    );
    if (categoryInfo) {
      const catOffers = activeOffers.filter(
        (o) => getCategorySlug(o.category) === categoryInfo.slug,
      );
      const customCatSlug = sanitizeSeoPageSlug(
        seoSettings.pageOverrides?.[`cat:${categoryInfo.slug}`]?.customSlug,
      );
      const canonicalPath = `/category/${encodeURIComponent(customCatSlug || categoryInfo.slug)}`;
      const title = buildCategoryMetaTitle(categoryInfo.label, brandName);
      const description = formatMetaDescription(
        categoryInfo.description,
        `Compare ${catOffers.length} verified ${categoryInfo.label.toLowerCase()} listings on ${brandName}.`,
      );

      const extraGraph: Array<Record<string, unknown>> = [
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: brandName, item: `${origin}/` },
            { '@type': 'ListItem', position: 2, name: categoryInfo.label, item: `${origin}${canonicalPath}` },
          ],
        },
        {
          '@type': 'ItemList',
          name: `${categoryInfo.label} on ${brandName}`,
          itemListElement: catOffers.map((item, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: `${item.name} (${item.amount})`,
            url: `${origin}${getOfferPath(item.id)}`,
          })),
        },
      ];

      const mainHtml = `<section class="max-w-7xl mx-auto px-4 py-12 space-y-8">
  <nav aria-label="Breadcrumb" class="text-xs font-semibold text-slate-500">
    <a href="/" class="hover:text-brand-blue">Home</a> / <span>${escapeHtml(categoryInfo.label)}</span>
  </nav>
  <div class="space-y-3">
    <h1 class="text-4xl font-black text-brand-blue">${escapeHtml(categoryInfo.label)}</h1>
    <p class="text-slate-600 max-w-2xl">${escapeHtml(categoryInfo.description)}</p>
  </div>
  <div class="space-y-4">
    <h2 class="text-xl font-bold text-slate-900">Verified ${escapeHtml(categoryInfo.label)} Listings (${catOffers.length})</h2>
    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      ${catOffers.map((offer) => renderOfferCardHtml(offer, getOfferPath(offer.id), siteLandingCopy, false, siteCopy, resolveCategoryLink, categoryLabelMap)).join('\n')}
    </div>
  </div>
</section>`;

      return makeOutput({
        status: 200,
        kind: 'category',
        pageKey: `cat:${categoryInfo.slug}`,
        canonicalPathname: canonicalPath,
        title,
        description,
        robots: catOffers.length > 0 ? undefined : 'noindex, follow',
        extraGraph,
        mainHtml,
      });
    }
  }

  // Route: ABOUT (/about)
  if (effectiveRoutePathname === '/about') {
    const canonicalPath = resolveStaticLink('about', '/about');
    const contactLinkPath = resolveStaticLink('contact', '/contact');
    const title = buildStaticPageTitle('about', brandName);
    const description = formatMetaDescription(
      `Learn how ${brandName} manually verifies US reward offers, reviews partner terms, and cites official sources before publishing.`,
      'Read our independent editorial review standards.',
    );
    const mainHtml = `<article class="max-w-4xl mx-auto px-4 py-12 space-y-8">
  <nav aria-label="Breadcrumb" class="text-xs font-semibold text-slate-500">
    <a href="/" class="hover:text-brand-blue">Home</a> / <span>${escapeHtml(siteCopy.aboutBreadcrumbLabel)}</span>
  </nav>
  <h1 class="text-4xl font-black text-brand-blue">${escapeHtml(applySiteCopyTemplate(siteCopy.aboutPageHeadingTemplate, { site: brandName }))}</h1>
  <div class="bg-white rounded-3xl p-8 border border-slate-200 space-y-4 text-slate-700 leading-relaxed whitespace-pre-line">${escapeHtml(siteConfig.aboutFullContent)}</div>
  <section class="bg-white rounded-3xl p-8 border border-slate-200 space-y-3">
    <h2 class="text-2xl font-bold text-slate-900">${escapeHtml(siteCopy.aboutDeskHeading)}</h2>
    <p class="text-sm font-semibold text-brand-blue">${escapeHtml(siteConfig.editorialName)} — ${escapeHtml(siteConfig.editorialRole)}</p>
    <p class="text-sm text-slate-600">${escapeHtml(siteConfig.editorialNote)}</p>
    <p class="text-sm text-slate-600"><a href="${escapeHtml(contactLinkPath)}" class="text-brand-blue underline font-semibold">${escapeHtml(siteCopy.aboutContactButtonLabel)}</a></p>
  </section>
</article>`;

    return makeOutput({
      status: 200,
      kind: 'about',
      pageKey: 'about',
      canonicalPathname: canonicalPath,
      title,
      description,
      extraGraph: [
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: brandName, item: `${origin}/` },
            { '@type': 'ListItem', position: 2, name: siteCopy.aboutBreadcrumbLabel, item: `${origin}${canonicalPath}` },
          ],
        },
        {
          '@type': 'AboutPage',
          name: title,
          description,
          url: `${origin}${canonicalPath}`,
        },
      ],
      mainHtml,
    });
  }

  // Route: CONTACT (/contact)
  if (effectiveRoutePathname === '/contact') {
    const canonicalPath = resolveStaticLink('contact', '/contact');
    const title = buildStaticPageTitle('contact', brandName);
    const description = formatMetaDescription(
      `Contact ${brandName} to report expired offers, request listing corrections, or reach our US editorial verification desk.`,
      'Fast response for consumer inquiries and link updates.',
    );
    const mainHtml = `<section class="max-w-4xl mx-auto px-4 py-12 space-y-8">
  <nav aria-label="Breadcrumb" class="text-xs font-semibold text-slate-500">
    <a href="/" class="hover:text-brand-blue">Home</a> / <span>${escapeHtml(siteCopy.contactBreadcrumbLabel)}</span>
  </nav>
  <h1 class="text-4xl font-black text-brand-blue">${escapeHtml(siteCopy.contactPageHeading)}</h1>
  <div class="bg-white rounded-3xl p-8 border border-slate-200 space-y-4 text-slate-700">
    <p class="text-sm text-slate-600">${escapeHtml(siteCopy.contactIntroText)}</p>
    <h2 class="text-xl font-bold text-slate-900">${escapeHtml(siteCopy.contactEmailLabel)}</h2>
    <p class="text-sm"><a href="mailto:${escapeHtml(siteConfig.contactEmail)}" class="text-brand-blue underline font-semibold">${escapeHtml(siteConfig.contactEmail)}</a></p>
    <p class="text-sm">${escapeHtml(siteCopy.contactLocationLabel)}: ${escapeHtml(siteConfig.contactLocation)}</p>
    <p class="text-sm text-slate-600">${escapeHtml(siteCopy.contactExpiredDesc)}</p>
  </div>
</section>`;

    return makeOutput({
      status: 200,
      kind: 'contact',
      pageKey: 'contact',
      canonicalPathname: canonicalPath,
      title,
      description,
      extraGraph: [
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: brandName, item: `${origin}/` },
            { '@type': 'ListItem', position: 2, name: siteCopy.contactBreadcrumbLabel, item: `${origin}${canonicalPath}` },
          ],
        },
        {
          '@type': 'ContactPage',
          name: title,
          description,
          url: `${origin}${canonicalPath}`,
        },
      ],
      mainHtml,
    });
  }

  // Route: PRIVACY POLICY (/privacy-policy)
  if (effectiveRoutePathname === '/privacy-policy') {
    const canonicalPath = resolveStaticLink('privacy', '/privacy-policy');
    const label = siteConfig.privacyPolicyLabel || 'Privacy Policy';
    const title = buildStaticPageTitle('privacy', brandName, label);
    const description = formatMetaDescription(
      `Read the ${brandName} Privacy Policy detailing HTTPS security, data practices, and third-party external partner links.`,
      'Review how we protect US visitors browsing online offers.',
    );
    const mainHtml = `<article class="max-w-4xl mx-auto px-4 py-12 space-y-6">
  <nav aria-label="Breadcrumb" class="text-xs font-semibold text-slate-500">
    <a href="/" class="hover:text-brand-blue">Home</a> / <span>${escapeHtml(label)}</span>
  </nav>
  <h1 class="text-4xl font-black text-brand-blue">${escapeHtml(label)}</h1>
  <h2 class="text-lg font-bold text-slate-900">${escapeHtml(siteCopy.privacySubheading)}</h2>
  <div class="bg-white rounded-3xl p-8 border border-slate-200 text-slate-700 leading-relaxed whitespace-pre-line">${escapeHtml(siteConfig.privacyPolicyContent)}</div>
</article>`;

    return makeOutput({
      status: 200,
      kind: 'privacy',
      pageKey: 'privacy',
      canonicalPathname: canonicalPath,
      title,
      description,
      extraGraph: [
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: brandName, item: `${origin}/` },
            { '@type': 'ListItem', position: 2, name: label, item: `${origin}${canonicalPath}` },
          ],
        },
      ],
      mainHtml,
    });
  }

  // Route: TERMS OF SERVICE (/terms)
  if (effectiveRoutePathname === '/terms') {
    const canonicalPath = resolveStaticLink('terms', '/terms');
    const label = siteConfig.termsOfServiceLabel || 'Terms of Service';
    const title = buildStaticPageTitle('terms', brandName, label);
    const description = formatMetaDescription(
      `Review ${brandName} Terms of Service covering US 18+ eligibility disclosures, partner program disclaimers, and directory usage.`,
      'Important rules for third-party promotional rewards.',
    );
    const mainHtml = `<article class="max-w-4xl mx-auto px-4 py-12 space-y-6">
  <nav aria-label="Breadcrumb" class="text-xs font-semibold text-slate-500">
    <a href="/" class="hover:text-brand-blue">Home</a> / <span>${escapeHtml(label)}</span>
  </nav>
  <h1 class="text-4xl font-black text-brand-blue">${escapeHtml(label)}</h1>
  <h2 class="text-lg font-bold text-slate-900">${escapeHtml(siteCopy.termsSubheading)}</h2>
  <div class="bg-white rounded-3xl p-8 border border-slate-200 text-slate-700 leading-relaxed whitespace-pre-line">${escapeHtml(siteConfig.termsOfServiceContent)}</div>
</article>`;

    return makeOutput({
      status: 200,
      kind: 'terms',
      pageKey: 'terms',
      canonicalPathname: canonicalPath,
      title,
      description,
      extraGraph: [
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: brandName, item: `${origin}/` },
            { '@type': 'ListItem', position: 2, name: label, item: `${origin}${canonicalPath}` },
          ],
        },
      ],
      mainHtml,
    });
  }

  // Route: DISCLOSURES (/disclosures)
  if (effectiveRoutePathname === '/disclosures') {
    const canonicalPath = resolveStaticLink('disclosures', '/disclosures');
    const title = buildStaticPageTitle('disclosures', brandName);
    const description = formatMetaDescription(
      `Read ${brandName} ${siteCopy.offerDisclosureTitle}, ${siteCopy.advertisingDisclosureTitle}, and independent ${siteCopy.brandDisclaimerTitle} notices for all US promotional listings.`,
      'Transparent FTC-aligned promotional notices.',
    );
    const mainHtml = `<article class="max-w-4xl mx-auto px-4 py-12 space-y-6">
  <nav aria-label="Breadcrumb" class="text-xs font-semibold text-slate-500">
    <a href="/" class="hover:text-brand-blue">Home</a> / <span>${escapeHtml(siteCopy.disclosuresBreadcrumbLabel)}</span>
  </nav>
  <h1 class="text-4xl font-black text-brand-blue">${escapeHtml(siteCopy.disclosuresPageHeading)}</h1>
  <p class="text-sm text-slate-500">${escapeHtml(siteCopy.disclosuresPageSubtitle)}</p>
  <section id="offer-disclosure" class="bg-white rounded-3xl p-6 border border-slate-200 space-y-2">
    <h2 class="text-lg font-bold text-slate-900">${escapeHtml(siteCopy.offerDisclosureTitle)}</h2>
    <p class="text-sm text-slate-700 leading-relaxed whitespace-pre-line">${escapeHtml(applySiteCopyTemplate(siteCopy.offerDisclosureBody, { site: brandName }))}</p>
  </section>
  <section id="advertising-disclosure" class="bg-white rounded-3xl p-6 border border-slate-200 space-y-2">
    <h2 class="text-lg font-bold text-slate-900">${escapeHtml(siteCopy.advertisingDisclosureTitle)}</h2>
    <p class="text-sm text-slate-700 leading-relaxed whitespace-pre-line">${escapeHtml(applySiteCopyTemplate(siteCopy.advertisingDisclosureBody, { site: brandName }))}</p>
  </section>
  <section id="brand-disclaimer" class="bg-white rounded-3xl p-6 border border-slate-200 space-y-2">
    <h2 class="text-lg font-bold text-slate-900">${escapeHtml(siteCopy.brandDisclaimerTitle)}</h2>
    <p class="text-sm text-slate-700 leading-relaxed whitespace-pre-line">${escapeHtml(applySiteCopyTemplate(siteCopy.brandDisclaimerBody, { site: brandName }))}</p>
  </section>
</article>`;

    return makeOutput({
      status: 200,
      kind: 'disclosures',
      pageKey: 'disclosures',
      canonicalPathname: canonicalPath,
      title,
      description,
      extraGraph: [
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: brandName, item: `${origin}/` },
            { '@type': 'ListItem', position: 2, name: siteCopy.disclosuresBreadcrumbLabel, item: `${origin}${canonicalPath}` },
          ],
        },
      ],
      mainHtml,
    });
  }

  // Route: SINGLE OFFER DETAIL (/:slug)
  const rootMatch = rawPathname.match(/^\/([^/]+)$/);
  if (rootMatch) {
    let segment = rootMatch[1];
    try {
      segment = decodeURIComponent(segment);
    } catch {
      // Keep raw segment
    }

    const activeOffer = findMatchingOffer(segment, activeOffers);
    if (activeOffer) {
      const canonicalPath = getOfferPath(activeOffer.id);
      if (rawPathname !== canonicalPath) {
        const search = requestUrl.search || '';
        return {
          status: 301,
          redirectLocation: `${origin}${canonicalPath}${search}`,
          kind: 'offer',
          canonicalPathname: canonicalPath,
          canonicalUrl: `${origin}${canonicalPath}`,
          title: '',
          description: '',
          robots: 'noindex, follow',
          ogType: 'article',
          socialImage: '',
          socialImageAlt: '',
          jsonLd: {},
          bodyHtml: '',
          initialData: {
            siteConfig,
            offers: activeOffers,
            faqs,
            isDatabaseSeeded,
            fromDatabase: true,
          },
        };
      }

      const canonicalUrl = `${origin}${canonicalPath}`;
      const categorySlug = getCategorySlug(activeOffer.category);
      const categoryInfo = getCategoryBySlug(categorySlug, siteConfig.categoryOverrides);
      const categoryLabel = categoryInfo?.label || activeOffer.category;
      const title = buildOfferMetaTitle(activeOffer, brandName);
      const description = buildOfferMetaDescription(activeOffer, brandName);
      const offerImageAbsolute = toPublicImageUrl(activeOffer.image, origin);
      const offerAltText = buildOfferAltText(activeOffer);
      const sameCategory = activeOffers.filter(
        (o) => o.id !== activeOffer.id && getCategorySlug(o.category) === categorySlug,
      );
      const otherOffers = activeOffers.filter(
        (o) => o.id !== activeOffer.id && getCategorySlug(o.category) !== categorySlug,
      );
      const related = [...sameCategory, ...otherOffers].slice(0, 3);
      const landingCopy = resolveLandingCopy(siteConfig);
      const offerOverride = siteConfig.offerLandingOverrides?.[activeOffer.id];
      const bannerMeta = getBannerAspectMeta(landingCopy.bannerAspect);
      const effectiveFit = offerOverride?.bannerFit || landingCopy.bannerFit;
      const ssrTokens = {
        name: activeOffer.name,
        brand: activeOffer.brand,
        amount: activeOffer.amount,
        category: categoryLabel,
        site: brandName,
        date: activeOffer.lastVerifiedAt || '',
      };
      const fmt = (tpl: string) => formatLandingTemplate(tpl, ssrTokens);
      const stepItems = buildOfferStepItems(activeOffer);
      const customFaqs = parseCustomOfferFaqs(offerOverride?.customFaqs);
      const offerFaqs = customFaqs.length > 0 ? customFaqs : buildOfferFaqs(activeOffer, brandName);
      const offerKeywords = extractOfferKeywords(activeOffer, 12);
      const keywordString = buildOfferKeywordString(activeOffer, brandName);
      const combinedOfferDescription =
        activeOffer.details && activeOffer.details.trim() !== (activeOffer.desc || '').trim()
          ? `${activeOffer.desc} ${activeOffer.details}`.replace(/\s+/g, ' ').trim()
          : activeOffer.desc || activeOffer.details;
      const modifiedIso =
        activeOffer.lastVerifiedAt && /^\d{4}-\d{2}-\d{2}/.test(activeOffer.lastVerifiedAt)
          ? activeOffer.lastVerifiedAt.slice(0, 10)
          : undefined;

      const extraGraph: Array<Record<string, unknown>> = [
        {
          '@type': 'BreadcrumbList',
          '@id': `${canonicalUrl}#breadcrumb`,
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: brandName, item: `${origin}/` },
            {
              '@type': 'ListItem',
              position: 2,
              name: categoryLabel,
              item: `${origin}/category/${encodeURIComponent(categorySlug)}`,
            },
            { '@type': 'ListItem', position: 3, name: activeOffer.name, item: canonicalUrl },
          ],
        },
        {
          '@type': 'WebPage',
          '@id': `${canonicalUrl}#webpage`,
          name: title,
          headline: activeOffer.name,
          ...(activeOffer.desc ? { alternativeHeadline: activeOffer.desc } : {}),
          description,
          url: canonicalUrl,
          isPartOf: { '@id': websiteId },
          breadcrumb: { '@id': `${canonicalUrl}#breadcrumb` },
          publisher: { '@id': orgId },
          inLanguage: 'en-US',
          keywords: keywordString,
          about: [
            { '@type': 'Thing', name: activeOffer.name },
            { '@type': 'Brand', name: activeOffer.brand },
            { '@type': 'Thing', name: categoryLabel },
          ],
          ...(offerImageAbsolute
            ? {
                primaryImageOfPage: {
                  '@type': 'ImageObject',
                  url: offerImageAbsolute,
                  caption: offerAltText,
                },
              }
            : {}),
          ...(modifiedIso ? { dateModified: modifiedIso } : {}),
          reviewedBy: {
            '@type': 'Organization',
            name: siteConfig.editorialName || `${brandName} Editorial Team`,
          },
          mainEntity: {
            '@type': 'Offer',
            name: activeOffer.name,
            alternateName: offerKeywords.slice(1, 5),
            category: categoryLabel,
            price: '0',
            priceCurrency: 'USD',
            description: combinedOfferDescription,
            availability: 'https://schema.org/InStock',
            areaServed: 'US',
            eligibleRegion: {
              '@type': 'Country',
              name: 'US',
            },
            ...(offerImageAbsolute ? { image: offerImageAbsolute } : {}),
            url: canonicalUrl,
            offeredBy: {
              '@type': 'Organization',
              name: activeOffer.brand,
            },
          },
        },
        {
          '@type': 'HowTo',
          name: `How to Claim ${activeOffer.name} (${activeOffer.amount})`,
          description: activeOffer.desc
            ? `${activeOffer.desc} Follow these verified steps to participate in the ${activeOffer.name} promotional offer for US residents 18+.`
            : `Step-by-step guide to checking eligibility and participating in the ${activeOffer.name} promotional offer for US residents 18+.`,
          inLanguage: 'en-US',
          ...(offerImageAbsolute ? { image: offerImageAbsolute } : {}),
          step: stepItems.map((step, idx) => ({
            '@type': 'HowToStep',
            position: idx + 1,
            name: step.title,
            text: step.description,
            url: `${canonicalUrl}#step-${idx + 1}`,
          })),
        },
        {
          '@type': 'FAQPage',
          mainEntity: offerFaqs.map((faq) => ({
            '@type': 'Question',
            name: faq.question,
            acceptedAnswer: {
              '@type': 'Answer',
              text: faq.answer,
            },
          })),
        },
      ];

      const effectivePos: BannerFocusPosition =
        offerOverride?.bannerPosition || landingCopy.bannerPosition;
      const isAutoAspect = landingCopy.bannerAspect === 'auto';
      const isContainFit = effectiveFit === 'contain';
      const formattedDate = formatVerifiedDateSsr(activeOffer.lastVerifiedAt);
      const ssrTokensWithDate = { ...ssrTokens, date: formattedDate };
      const fmtDated = (tpl: string) => formatLandingTemplate(tpl, ssrTokensWithDate);
      const theme = resolveOfferLandingTheme(offerOverride);
      const ctaStyleAttr = `style="--cta-bg:${escapeHtml(theme.ctaColor)};--cta-hover:${escapeHtml(theme.ctaHoverColor)};--cta-text:${escapeHtml(theme.ctaTextColor)};--cta-shadow:${escapeHtml(theme.ctaShadowRgba)};"`;
      const headlineData = splitLandingHeadline(activeOffer, offerOverride?.headlineHighlightText);
      const headlineHtml = headlineData.segments
        .map((seg) =>
          seg.accent
            ? `<span class="underline underline-offset-[6px] decoration-[3px]" style="color:${escapeHtml(theme.highlightColor)};text-decoration-color:${escapeHtml(theme.highlightUnderlineRgba)};">${escapeHtml(seg.text)}</span>`
            : `<span>${escapeHtml(seg.text)}</span>`,
        )
        .join('');
      const amountKickerText =
        offerOverride?.amountKicker?.trim() ||
        `${activeOffer.amount} ${landingCopy.amountKickerSuffix}`.trim();
      const primaryCtaLabel =
        activeOffer.buttonText?.trim() || `Claim ${activeOffer.amount} Offer`;
      const closingCtaLabel = offerOverride?.closingCtaLabel?.trim() || primaryCtaLabel;
      const metricCostValue = offerOverride?.metricCostValue?.trim() || landingCopy.metricCostValue;
      const metricAudienceValue =
        offerOverride?.metricAudienceValue?.trim() || landingCopy.metricAudienceValue;
      const secondaryCtaLabel =
        offerOverride?.secondaryCtaLabel?.trim() || landingCopy.secondaryCtaLabel;
      const accentHex = BLUEPRINT_LIMITS.hexColorRegex.test(activeOffer.color)
        ? activeOffer.color
        : '#002868';
      const categoryPath = `/category/${encodeURIComponent(categorySlug)}`;

      const ssrOverviewHeading = fmtDated(
        offerOverride?.overviewHeading || landingCopy.overviewHeadingTemplate,
      );
      const ssrStepsHeading = fmtDated(
        offerOverride?.stepsHeading || landingCopy.stepsHeadingTemplate,
      );
      const ssrStepsSubheading = fmtDated(
        offerOverride?.stepsSubheading || landingCopy.stepsSubheading,
      );
      const ssrEligibilityHeading = fmtDated(
        offerOverride?.eligibilityHeading || landingCopy.eligibilityHeading,
      );
      const ssrFactsHeading = fmtDated(
        offerOverride?.factsHeading || landingCopy.factsHeadingTemplate,
      );
      const ssrFaqHeading = fmtDated(offerOverride?.faqHeading || landingCopy.faqHeading);
      const ssrClosingEyebrow = fmtDated(
        offerOverride?.closingEyebrow?.trim() || landingCopy.closingEyebrowTemplate,
      );
      const ssrClosingHeading = fmtDated(
        offerOverride?.closingHeading?.trim() || landingCopy.closingHeadingTemplate,
      );
      const ssrClosingSubheading = fmtDated(
        offerOverride?.closingSubheading?.trim() || landingCopy.closingSubheading,
      );
      const ssrClosingFootnote = fmtDated(
        offerOverride?.closingFootnote?.trim() || landingCopy.closingFootnote,
      );
      const ssrRelatedHeading = fmtDated(landingCopy.relatedHeadingTemplate);
      const ssrRelatedSubheading = fmtDated(landingCopy.relatedSubheading);

      const bannerMediaHtml = activeOffer.image
        ? `<img src="${escapeHtml(activeOffer.image)}" alt="${escapeHtml(offerAltText)}" width="${bannerMeta.width}" height="${bannerMeta.height}" loading="eager" decoding="async" fetchpriority="high" referrerpolicy="no-referrer" class="${
            isAutoAspect
              ? 'w-full h-auto max-h-[540px] object-contain mx-auto block'
              : isContainFit
                ? 'w-full h-full object-contain object-center block'
                : `w-full h-full object-cover ${OBJECT_POS_CLASS[effectivePos] || 'object-center'} block`
          }" />`
        : `<div class="w-full h-full min-h-[260px] p-8 sm:p-10 flex flex-col justify-between text-white aspect-[16/9]" style="background:linear-gradient(135deg, ${escapeHtml(accentHex)} 0%, #0F172A 100%)">
            <div class="flex items-center justify-between text-xs font-medium text-white/80"><span>${escapeHtml(activeOffer.brand)}</span><span>${escapeHtml(categoryLabel)}</span></div>
            <div class="space-y-2">
              <div class="font-display text-5xl sm:text-6xl font-black tracking-tight tabular-nums font-mono">${escapeHtml(activeOffer.amount)}</div>
              <div class="text-base sm:text-lg text-white/90 font-semibold max-w-md [text-wrap:balance]">${escapeHtml(activeOffer.name)}</div>
            </div>
            <div class="flex items-center justify-between text-xs text-white/75 pt-4 border-t border-white/15">
              <span>${escapeHtml(activeOffer.badgeText?.trim() || landingCopy.bannerDefaultBadgeFallback)}</span>
              <span class="tabular-nums">${escapeHtml(landingCopy.bannerCheckedPrefix)} ${escapeHtml(formattedDate)}</span>
            </div>
          </div>`;

      const bannerCaptionHtml =
        landingCopy.showBannerCaptionBar && activeOffer.image
          ? `<figcaption class="px-4 sm:px-5 py-3.5 bg-[#F8FAFC] border-t border-slate-200 flex items-center justify-between gap-4">
              <div class="min-w-0">
                <div class="text-[11px] font-medium text-slate-500 truncate">${escapeHtml(activeOffer.badgeText?.trim() || landingCopy.bannerCaptionFallback)}</div>
                <div class="text-xs sm:text-sm font-semibold text-slate-900 truncate">${escapeHtml(activeOffer.brand)} &middot; ${escapeHtml(categoryLabel)}</div>
              </div>
              <div class="flex items-center gap-3 shrink-0">
                <span class="font-mono text-sm sm:text-base font-extrabold tabular-nums text-brand-red">${escapeHtml(activeOffer.amount)}</span>
              </div>
            </figcaption>`
          : '';

      const mainHtml = `<div class="bg-[#F8FAFC] pb-24 lg:pb-16">
  <article>
    <section class="bg-white border-b border-slate-200">
      <div class="max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-12 sm:pt-7 sm:pb-16 space-y-8 sm:space-y-10">
        <div class="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <nav aria-label="Breadcrumb" class="flex items-center gap-1.5 text-xs text-slate-500 min-w-0">
            <a href="/" class="hover:text-brand-blue transition-colors whitespace-nowrap">${escapeHtml(landingCopy.breadcrumbHome)}</a>
            ${SVG_CHEVRON_RIGHT_SM}
            <a href="${escapeHtml(categoryPath)}" class="hover:text-brand-blue transition-colors whitespace-nowrap">${escapeHtml(categoryLabel)}</a>
            ${SVG_CHEVRON_RIGHT_SM}
            <span class="text-slate-900 font-medium truncate max-w-[180px] sm:max-w-sm">${escapeHtml(activeOffer.name)}</span>
          </nav>
          <div class="flex flex-wrap items-center gap-3 sm:gap-4 text-xs font-medium text-slate-600 shrink-0">
            <a href="/#offers" class="inline-flex items-center gap-1.5 hover:text-brand-blue transition-colors whitespace-nowrap">${SVG_ARROW_LEFT}<span>${escapeHtml(landingCopy.backToOffersLabel)}</span></a>
            <span class="inline-flex items-center gap-1.5 whitespace-nowrap">${SVG_COPY}<span>${escapeHtml(landingCopy.copyLinkLabel)}</span></span>
          </div>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-9 lg:gap-12 items-center">
          <div class="lg:col-span-6 flex flex-col justify-center space-y-6">
            <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] font-medium text-slate-500">
              <span class="text-brand-blue font-semibold">${escapeHtml(activeOffer.brand)}</span>
              <span class="text-slate-300" aria-hidden="true">&middot;</span>
              <a href="${escapeHtml(categoryPath)}" class="hover:text-brand-blue transition-colors">${escapeHtml(categoryLabel)}</a>
              <span class="text-slate-300" aria-hidden="true">&middot;</span>
              <span class="tabular-nums">${escapeHtml(landingCopy.verifiedPrefix)} ${escapeHtml(formattedDate)}</span>
            </div>

            <div class="space-y-4">
              <div class="space-y-2.5">
                ${
                  (!headlineData.amountAlreadyInTitle && activeOffer.amount) ||
                  offerOverride?.amountKicker
                    ? `<p class="text-sm font-bold font-mono tabular-nums tracking-tight" style="color:${escapeHtml(theme.highlightColor)};">${escapeHtml(amountKickerText)}</p>`
                    : ''
                }
                <h1 class="font-display text-[clamp(2.4rem,4.7vw,3.9rem)] font-black text-slate-950 leading-[1.03] tracking-[-0.03em] [text-wrap:balance]">${headlineHtml}</h1>
              </div>
              <div class="w-12 h-[3px] rounded-full" style="background-color:${escapeHtml(theme.highlightColor)};" aria-hidden="true"></div>
              <p class="text-base sm:text-[1.125rem] text-slate-600 leading-[1.65] max-w-[54ch]">${escapeHtml(activeOffer.desc || activeOffer.details)}</p>
            </div>

            <div class="flex flex-wrap items-center gap-y-3 divide-x divide-slate-200 pt-1">
              <div class="pr-5 sm:pr-7">
                <div class="text-xs text-slate-500">${escapeHtml(landingCopy.metricRewardLabel)}</div>
                <div class="mt-0.5 text-2xl sm:text-[1.875rem] font-extrabold text-slate-950 tracking-tight tabular-nums font-mono leading-none">${escapeHtml(activeOffer.amount)}</div>
              </div>
              <div class="px-5 sm:px-7">
                <div class="text-xs text-slate-500">${escapeHtml(landingCopy.metricCostLabel)}</div>
                <div class="mt-0.5 text-base sm:text-lg font-bold text-slate-900 tabular-nums leading-snug">${escapeHtml(metricCostValue)}</div>
              </div>
              <div class="pl-5 sm:pl-7">
                <div class="text-xs text-slate-500">${escapeHtml(landingCopy.metricAudienceLabel)}</div>
                <div class="mt-0.5 text-sm sm:text-base font-semibold text-slate-900 leading-none">${escapeHtml(metricAudienceValue)}</div>
              </div>
            </div>

            <div class="space-y-3 pt-2">
              <div class="flex flex-col sm:flex-row sm:items-center gap-3.5 sm:gap-6">
                <a href="${escapeHtml(activeOffer.url)}" target="_blank" rel="noopener noreferrer sponsored" ${ctaStyleAttr} class="inline-flex items-center justify-center gap-2.5 py-4 px-8 bg-[var(--cta-bg)] hover:bg-[var(--cta-hover)] text-[var(--cta-text)] rounded-xl font-bold text-base transition-all duration-150 shadow-[0_12px_26px_-12px_var(--cta-shadow)] whitespace-nowrap min-h-[54px]">
                  <span>${escapeHtml(primaryCtaLabel)}</span>
                  ${SVG_EXT}
                </a>
                <a href="#how-it-works" class="inline-flex items-center justify-center sm:justify-start gap-1.5 text-sm font-semibold text-slate-700 hover:text-brand-blue transition-colors py-2 whitespace-nowrap">
                  <span>${escapeHtml(secondaryCtaLabel)}</span>
                  ${SVG_ARROW_DOWN}
                </a>
              </div>
              <div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 leading-relaxed">
                <a href="/contact" class="underline decoration-slate-300 hover:text-brand-red">${escapeHtml(landingCopy.linkReportExpired)}</a>
              </div>
            </div>
          </div>

          <div class="lg:col-span-6 w-full">
            <figure class="rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-[0_18px_40px_-28px_rgba(15,23,42,0.28)]">
              <div class="relative w-full overflow-hidden ${isAutoAspect ? 'bg-slate-50' : bannerMeta.aspectClass} ${isContainFit ? 'bg-slate-50' : 'bg-slate-100'}">
                ${bannerMediaHtml}
              </div>
              ${bannerCaptionHtml}
            </figure>
          </div>
        </div>

        <dl class="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-2xl bg-[#F8FAFC] divide-x divide-y lg:divide-y-0 divide-slate-200 overflow-hidden">
          <div class="px-5 py-4 sm:px-6 sm:py-5">
            <dt class="text-xs text-slate-500">${escapeHtml(landingCopy.factValueLabel)}</dt>
            <dd class="mt-1 text-base sm:text-lg font-bold text-slate-950 tabular-nums font-mono">${escapeHtml(activeOffer.amount)}</dd>
          </div>
          <div class="px-5 py-4 sm:px-6 sm:py-5">
            <dt class="text-xs text-slate-500">${escapeHtml(landingCopy.factBrandLabel)}</dt>
            <dd class="mt-1 text-base sm:text-lg font-bold text-slate-950 truncate">${escapeHtml(activeOffer.brand)}</dd>
          </div>
          <div class="px-5 py-4 sm:px-6 sm:py-5">
            <dt class="text-xs text-slate-500">${escapeHtml(landingCopy.factStatusLabel)}</dt>
            <dd class="mt-1 text-sm sm:text-base font-semibold text-emerald-800 inline-flex items-center gap-1.5">${SVG_SHIELD_FACT}<span>${escapeHtml(landingCopy.factStatusActive)}</span></dd>
          </div>
          <div class="px-5 py-4 sm:px-6 sm:py-5">
            <dt class="text-xs text-slate-500">${escapeHtml(landingCopy.factReviewedLabel)}</dt>
            <dd class="mt-1 text-sm sm:text-base font-semibold text-slate-950 tabular-nums">${escapeHtml(formattedDate)}</dd>
          </div>
        </dl>
      </div>
    </section>

    <div class="max-w-6xl mx-auto px-4 sm:px-6 pt-12 sm:pt-16 pb-12">
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        <div class="lg:col-span-8 space-y-14">
          <section id="overview" class="space-y-4">
            <h2 class="font-display text-2xl sm:text-3xl font-black text-slate-950 tracking-tight">${escapeHtml(ssrOverviewHeading)}</h2>
            <p class="text-slate-700 leading-relaxed">${escapeHtml(activeOffer.details || activeOffer.desc)}</p>
          </section>
          <section id="how-it-works" class="space-y-4">
            <div class="space-y-1.5">
              <h2 class="font-display text-2xl sm:text-3xl font-black text-slate-950 tracking-tight">${escapeHtml(ssrStepsHeading)}</h2>
              <p class="text-sm text-slate-600">${escapeHtml(ssrStepsSubheading)}</p>
            </div>
            <ol class="space-y-4">
              ${stepItems
                .map(
                  (step, idx) => `<li id="step-${idx + 1}" class="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
                <h3 class="text-base font-bold text-slate-900">${escapeHtml(step.number)}. ${escapeHtml(step.title)}</h3>
                <p class="text-sm text-slate-600 mt-1.5 leading-relaxed">${escapeHtml(step.description)}</p>
              </li>`,
                )
                .join('\n              ')}
            </ol>
          </section>
          <section id="eligibility" class="space-y-4">
            <h2 class="font-display text-2xl sm:text-3xl font-black text-slate-950 tracking-tight">${escapeHtml(ssrEligibilityHeading)}</h2>
            <div class="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
              <p class="text-slate-700 text-sm leading-relaxed">${escapeHtml(activeOffer.eligibility || fmtDated(landingCopy.eligibilityDefaultText))}</p>
              ${activeOffer.terms ? `<p class="text-slate-600 text-sm leading-relaxed pt-3 border-t border-slate-100"><strong>${escapeHtml(landingCopy.termsSummaryTitle)}:</strong> ${escapeHtml(activeOffer.terms)}</p>` : ''}
            </div>
          </section>
          <section id="offer-facts" class="space-y-4">
            <h2 class="font-display text-2xl sm:text-3xl font-black text-slate-950 tracking-tight">${escapeHtml(ssrFactsHeading)}</h2>
            <div class="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <table class="w-full text-sm">
                <tbody class="divide-y divide-slate-200">
                  <tr><th class="text-left px-5 py-3.5 font-semibold text-slate-600 bg-slate-50/70 w-2/5">${escapeHtml(landingCopy.tableProgramNameLabel)}</th><td class="px-5 py-3.5 text-slate-900">${escapeHtml(activeOffer.name)}</td></tr>
                  <tr><th class="text-left px-5 py-3.5 font-semibold text-slate-600 bg-slate-50/70">${escapeHtml(landingCopy.tableBrandLabel)}</th><td class="px-5 py-3.5 text-slate-900">${escapeHtml(activeOffer.brand)}</td></tr>
                  <tr><th class="text-left px-5 py-3.5 font-semibold text-slate-600 bg-slate-50/70">${escapeHtml(landingCopy.tableValueLabel)}</th><td class="px-5 py-3.5 text-brand-red font-bold font-mono tabular-nums">${escapeHtml(activeOffer.amount)}</td></tr>
                  <tr><th class="text-left px-5 py-3.5 font-semibold text-slate-600 bg-slate-50/70">${escapeHtml(landingCopy.tableCategoryLabel)}</th><td class="px-5 py-3.5"><a href="${escapeHtml(categoryPath)}" class="text-brand-blue underline">${escapeHtml(categoryLabel)}</a></td></tr>
                  <tr><th class="text-left px-5 py-3.5 font-semibold text-slate-600 bg-slate-50/70">${escapeHtml(landingCopy.tableRegionLabel)}</th><td class="px-5 py-3.5 text-slate-900">${escapeHtml(fmtDated(landingCopy.tableRegionValue))}</td></tr>
                  <tr><th class="text-left px-5 py-3.5 font-semibold text-slate-600 bg-slate-50/70">${escapeHtml(landingCopy.tableSourceLabel)}</th><td class="px-5 py-3.5 text-slate-900">${escapeHtml(activeOffer.verifiedSource || landingCopy.tableSourceFallback)}</td></tr>
                  <tr><th class="text-left px-5 py-3.5 font-semibold text-slate-600 bg-slate-50/70">${escapeHtml(landingCopy.tableCheckedLabel)}</th><td class="px-5 py-3.5 text-slate-900 tabular-nums">${escapeHtml(formattedDate)}</td></tr>
                </tbody>
              </table>
            </div>
          </section>
          <section id="faq" class="space-y-4">
            <h2 class="font-display text-2xl sm:text-3xl font-black text-slate-950 tracking-tight">${escapeHtml(ssrFaqHeading)}</h2>
            <div class="space-y-3">
              ${offerFaqs
                .map(
                  (faq) => `<details class="bg-white border border-slate-200 rounded-2xl p-5">
                <summary class="font-semibold text-slate-900 cursor-pointer"><h3 class="inline text-base font-semibold">${escapeHtml(faq.question)}</h3></summary>
                <p class="text-sm text-slate-600 mt-3 leading-relaxed">${escapeHtml(faq.answer)}</p>
              </details>`,
                )
                .join('\n              ')}
            </div>
          </section>
        </div>

        <aside class="lg:col-span-4 hidden lg:block sticky top-24 space-y-6">
          <div class="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
            <div class="space-y-1.5">
              <p class="text-xs text-slate-500">${escapeHtml(activeOffer.brand)} <span aria-hidden="true">&middot;</span> ${escapeHtml(categoryLabel)}</p>
              <div class="text-3xl font-extrabold text-slate-950 tracking-tight tabular-nums font-mono">${escapeHtml(activeOffer.amount)}</div>
              <p class="text-sm font-semibold text-slate-800 leading-snug [text-wrap:balance]">${escapeHtml(activeOffer.name)}</p>
            </div>
            <dl class="divide-y divide-slate-100 text-xs border-y border-slate-100">
              <div class="py-2.5 flex items-center justify-between gap-2"><dt class="text-slate-500 shrink-0">${escapeHtml(landingCopy.sidebarFeeLabel)}</dt><dd class="font-semibold text-slate-900 tabular-nums text-right">${escapeHtml(metricCostValue)}</dd></div>
              <div class="py-2.5 flex items-center justify-between gap-2"><dt class="text-slate-500">${escapeHtml(landingCopy.sidebarResidencyLabel)}</dt><dd class="font-semibold text-slate-900">${escapeHtml(landingCopy.sidebarResidencyValue)}</dd></div>
              <div class="py-2.5 flex items-center justify-between gap-2"><dt class="text-slate-500">${escapeHtml(landingCopy.sidebarAgeLabel)}</dt><dd class="font-semibold text-slate-900 tabular-nums">${escapeHtml(landingCopy.sidebarAgeValue)}</dd></div>
              <div class="py-2.5 flex items-center justify-between gap-2"><dt class="text-slate-500">${escapeHtml(landingCopy.sidebarVerifiedLabel)}</dt><dd class="font-semibold text-slate-900 tabular-nums">${escapeHtml(formattedDate)}</dd></div>
            </dl>
            <a href="${escapeHtml(activeOffer.url)}" target="_blank" rel="noopener noreferrer sponsored" ${ctaStyleAttr} class="w-full inline-flex items-center justify-center gap-2 py-3.5 px-5 bg-[var(--cta-bg)] hover:bg-[var(--cta-hover)] text-[var(--cta-text)] rounded-xl font-bold text-sm transition-colors whitespace-nowrap">
              <span class="truncate">${escapeHtml(primaryCtaLabel)}</span>
              ${SVG_EXT}
            </a>
            <div class="grid grid-cols-2 gap-2.5">
              <span class="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 whitespace-nowrap">${SVG_COPY}<span>${escapeHtml(landingCopy.copyLinkLabel)}</span></span>
              <span class="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 whitespace-nowrap">${SVG_SHARE}<span>${escapeHtml(landingCopy.sidebarShareLabel)}</span></span>
            </div>
            <p class="text-[11px] text-slate-500 leading-relaxed text-center">${escapeHtml(landingCopy.sidebarDisclosurePrefix)} &middot; <a href="/disclosures" class="underline hover:text-slate-800">${escapeHtml(landingCopy.sidebarDisclosuresLink)}</a> &middot; <a href="/contact" class="underline hover:text-slate-800">${escapeHtml(landingCopy.sidebarReportLink)}</a></p>
          </div>
          ${
            activeCategories.length > 0
              ? `<div class="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
            <h2 class="text-sm font-bold text-slate-950">${escapeHtml(landingCopy.sidebarCategoriesTitle)}</h2>
            <ul class="divide-y divide-slate-100 text-sm">
              ${activeCategories
                .map(
                  (cat) => `<li><a href="/category/${encodeURIComponent(cat.slug)}" class="flex items-center justify-between py-2.5 transition-colors ${cat.slug === categorySlug ? 'font-semibold text-brand-blue' : 'text-slate-600 hover:text-brand-blue'}"><span>${escapeHtml(cat.label)}</span>${SVG_CHEVRON_RIGHT_MD}</a></li>`,
                )
                .join('\n              ')}
            </ul>
          </div>`
              : ''
          }
        </aside>
      </div>

      <section class="mt-16 bg-slate-950 text-white rounded-2xl p-8 sm:p-12 flex flex-col md:flex-row md:items-center justify-between gap-8 border border-slate-800">
        <div class="space-y-3 max-w-xl">
          <p class="text-xs font-medium text-slate-400 tracking-wide">${escapeHtml(ssrClosingEyebrow)}</p>
          <h2 class="font-display text-2xl sm:text-3xl font-black tracking-tight leading-tight [text-wrap:balance]">${escapeHtml(ssrClosingHeading)}</h2>
          <p class="text-sm text-slate-300 leading-relaxed">${escapeHtml(ssrClosingSubheading)}</p>
        </div>
        <div class="flex flex-col items-stretch sm:items-end gap-2 shrink-0">
          <a href="${escapeHtml(activeOffer.url)}" target="_blank" rel="noopener noreferrer sponsored" ${ctaStyleAttr} class="inline-flex items-center justify-center gap-2.5 py-4 px-8 bg-[var(--cta-bg)] hover:bg-[var(--cta-hover)] text-[var(--cta-text)] rounded-xl font-bold text-sm sm:text-base transition-colors whitespace-nowrap">
            <span>${escapeHtml(closingCtaLabel)}</span>
            ${SVG_EXT}
          </a>
          <span class="text-[11px] text-slate-400 text-center sm:text-right">${escapeHtml(ssrClosingFootnote)}</span>
        </div>
      </section>
    </div>
  </article>
  ${
    related.length > 0
      ? `<section id="related-offers" class="max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-8 scroll-mt-24 cv-auto">
    <div class="flex flex-wrap items-end justify-between gap-4 mb-6">
      <div class="space-y-1">
        <h2 class="font-display text-2xl font-black text-slate-950 tracking-tight">${escapeHtml(ssrRelatedHeading)}</h2>
        <p class="text-sm text-slate-600">${escapeHtml(ssrRelatedSubheading)}</p>
      </div>
      <a href="/#offers" class="text-sm font-semibold text-brand-blue hover:text-brand-red transition-colors whitespace-nowrap">${escapeHtml(landingCopy.relatedViewAllLabel)} &rarr;</a>
    </div>
    <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
      ${related.map((item) => renderOfferCardHtml(item, getOfferPath(item.id), landingCopy)).join('\n')}
    </div>
  </section>`
      : ''
  }
</div>`;

      return makeOutput({
        status: 200,
        kind: 'offer',
        pageKey: `offer:${activeOffer.id}`,
        canonicalPathname: canonicalPath,
        title,
        description,
        keywords: keywordString,
        ogType: 'article',
        socialImage: offerImageAbsolute,
        socialImageAlt: offerAltText,
        preloadImage: offerImageAbsolute || undefined,
        modifiedTime: modifiedIso,
        articleTags: offerKeywords.slice(0, 6),
        extraGraph,
        headerHtml: buildOfferNavHtml(siteConfig, activeOffer, landingCopy),
        mainHtml,
      });
    }
  }

  // Check if slug (or legacy /offers/:key) belongs to an expired/inactive offer -> 410 Gone
  const expiredCheckSegment = legacyExpiredSegment || (rootMatch ? (() => {
    let seg = rootMatch[1];
    try {
      seg = decodeURIComponent(seg);
    } catch {
      // Keep raw segment
    }
    return seg;
  })() : null);

  if (expiredCheckSegment) {
    const inactiveOffers = allOffers.filter((o) => !o.active);
    const expiredOffer = findMatchingOffer(expiredCheckSegment, inactiveOffers);
    if (expiredOffer) {
      const title = `Expired Offer: ${expiredOffer.name} | ${brandName}`;
      const description = formatMetaDescription(
        `The ${expiredOffer.name} listing is no longer active. Explore current verified US rewards and gift card offers on ${brandName}.`,
      );
      const mainHtml = `<section class="max-w-4xl mx-auto px-4 py-16 space-y-6 text-center">
  <h1 class="text-4xl font-black text-slate-900">This Offer Has Expired</h1>
  <p class="text-slate-600">The listing for <strong>${escapeHtml(expiredOffer.name)}</strong> is no longer active. Browse verified alternatives below.</p>
  <div><a href="/#offers" class="inline-block px-6 py-3 bg-brand-blue text-white rounded-xl font-bold">Browse Active Offers</a></div>
  ${
    activeOffers.length > 0
      ? `<div class="grid grid-cols-1 md:grid-cols-3 gap-6 text-left pt-8">
    ${activeOffers.slice(0, 3).map((item) => renderOfferCardHtml(item, getOfferPath(item.id))).join('\n')}
  </div>`
      : ''
  }
</section>`;

      return makeOutput({
        status: 410,
        kind: 'expired',
        canonicalPathname: rawPathname,
        title,
        description,
        robots: 'noindex, follow',
        mainHtml,
      });
    }
  }

  // Fallback: 404 Not Found
  const title = `Page Not Found (404) | ${brandName}`;
  const description = formatMetaDescription(
    `The page you requested could not be found on ${brandName}. Explore active verified US rewards, gift cards, and unclaimed property resources.`,
  );
  const mainHtml = `<section class="max-w-4xl mx-auto px-4 py-16 space-y-6 text-center">
  <h1 class="text-4xl font-black text-slate-900">Page Not Found (404)</h1>
  <p class="text-slate-600">The URL you visited does not exist or has been moved. Return to our verified US rewards directory.</p>
  <div class="flex flex-wrap justify-center gap-3">
    <a href="/" class="px-6 py-3 bg-brand-blue text-white rounded-xl font-bold">Back to Home</a>
    <a href="/about" class="px-6 py-3 bg-white border border-slate-200 text-slate-800 rounded-xl font-bold">About Us</a>
  </div>
</section>`;

  return makeOutput({
    status: 404,
    kind: 'not-found',
    canonicalPathname: rawPathname || '/',
    title,
    description,
    robots: 'noindex, follow',
    mainHtml,
  });
}

function replaceOrInsertHeadTag(html: string, pattern: RegExp, tag: string): string {
  const globalFlags = pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`;
  const globalPattern = new RegExp(pattern.source, globalFlags);
  if (globalPattern.test(html)) {
    let replacedFirst = false;
    return html.replace(globalPattern, () => {
      if (!replacedFirst) {
        replacedFirst = true;
        return tag;
      }
      return '';
    });
  }
  return html.replace('</head>', `  ${tag}\n</head>`);
}

function removeHeadTag(html: string, pattern: RegExp): string {
  const globalFlags = pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`;
  return html.replace(new RegExp(pattern.source, globalFlags), '');
}

export function injectSeoIntoTemplate(templateHtml: string, seo: SeoResolution): string {
  let html = templateHtml;

  const rawSiteName =
    seo.initialData.seoSettings?.siteName || seo.initialData.siteConfig?.brandName || 'Reward Radar US';
  const safeSiteName = escapeHtml(rawSiteName);
  const safeTitle = escapeHtml(seo.title);
  const safeSocialTitle = escapeHtml(seo.socialTitle || seo.title);
  const safeDesc = escapeHtml(seo.description);
  const safeKeywords = escapeHtml(seo.keywords || buildSeoKeywords([], rawSiteName));
  const safeCanonical = escapeHtml(seo.canonicalUrl);
  const safeRobots = escapeHtml(seo.robots);
  const safeOgType = escapeHtml(seo.ogType);
  const safeSocialImage = escapeHtml(seo.socialImage);
  const safeSocialImageAlt = escapeHtml(seo.socialImageAlt || `${rawSiteName} verified US online offers`);
  const configuredFavicon = (
    seo.initialData.seoSettings?.faviconUrl ||
    seo.initialData.siteConfig?.faviconUrl ||
    ''
  ).trim();
  const isIndexable = !seo.robots.toLowerCase().startsWith('noindex');

  html = replaceOrInsertHeadTag(html, /<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`);
  html = replaceOrInsertHeadTag(
    html,
    /<meta\s+name="description"[\s\S]*?>/i,
    `<meta name="description" content="${safeDesc}" />`,
  );
  html = replaceOrInsertHeadTag(
    html,
    /<meta\s+name="keywords"[\s\S]*?>/i,
    `<meta name="keywords" content="${safeKeywords}" />`,
  );
  html = replaceOrInsertHeadTag(
    html,
    /<meta\s+name="application-name"[\s\S]*?>/i,
    `<meta name="application-name" content="${safeSiteName}" />`,
  );
  html = replaceOrInsertHeadTag(
    html,
    /<meta\s+name="author"[\s\S]*?>/i,
    `<meta name="author" content="${safeSiteName}" />`,
  );
  html = replaceOrInsertHeadTag(
    html,
    /<meta\s+name="robots"[\s\S]*?>/i,
    `<meta name="robots" content="${safeRobots}" />`,
  );
  html = replaceOrInsertHeadTag(
    html,
    /<meta\s+name="googlebot"[\s\S]*?>/i,
    `<meta name="googlebot" content="${safeRobots}" />`,
  );
  if (seo.googleSiteVerification) {
    html = replaceOrInsertHeadTag(
      html,
      /<meta\s+name="google-site-verification"[\s\S]*?>/i,
      `<meta name="google-site-verification" content="${escapeHtml(seo.googleSiteVerification)}" />`,
    );
  } else {
    html = removeHeadTag(html, /<meta\s+name="google-site-verification"[\s\S]*?>\s*/i);
  }
  // Dynamically replace or remove Google Analytics gtag.js block
  const gaBlockRegex =
    /<!--\s*Google tag \(gtag\.js\)\s*-->\s*<script[^>]*googletagmanager\.com\/gtag\/js[^>]*><\/script>\s*<script>[\s\S]*?<\/script>/i;
  if (seo.googleAnalyticsId !== undefined) {
    const cleanGaId = sanitizeGaMeasurementId(seo.googleAnalyticsId);
    if (cleanGaId) {
      const gaSnippet = `<!-- Google tag (gtag.js) -->\n<script async src="https://www.googletagmanager.com/gtag/js?id=${escapeHtml(cleanGaId)}"></script>\n<script>\n  window.dataLayer = window.dataLayer || [];\n  function gtag(){dataLayer.push(arguments);}\n  gtag('js', new Date());\n  gtag('config', '${escapeHtml(cleanGaId)}');\n</script>`;
      if (gaBlockRegex.test(html)) {
        html = html.replace(gaBlockRegex, gaSnippet);
      } else {
        html = html.replace('</head>', `  ${gaSnippet}\n</head>`);
      }
    } else if (gaBlockRegex.test(html)) {
      html = html.replace(gaBlockRegex, '');
    }
  }
  html = replaceOrInsertHeadTag(
    html,
    /<link\s+rel="canonical"[\s\S]*?>/i,
    `<link rel="canonical" href="${safeCanonical}" />`,
  );
  html = removeHeadTag(html, /<link\s+rel="alternate"\s+hreflang="[^"]*"[\s\S]*?>\s*/gi);
  if (isIndexable) {
    html = html.replace(
      /(<link\s+rel="canonical"[\s\S]*?>)/i,
      `$1\n  <link rel="alternate" hreflang="en-us" href="${safeCanonical}" />\n  <link rel="alternate" hreflang="x-default" href="${safeCanonical}" />`,
    );
  }
  html = removeHeadTag(html, /<link\s+rel="preload"\s+as="image"\s+data-seo-lcp="true"[\s\S]*?>\s*/gi);
  if (seo.preloadImage) {
    html = html.replace(
      /(<link\s+rel="canonical"[\s\S]*?>)/i,
      `$1\n  <link rel="preload" as="image" data-seo-lcp="true" href="${escapeHtml(seo.preloadImage)}" fetchpriority="high" />`,
    );
  }
  if (configuredFavicon) {
    let origin = '';
    try {
      origin = new URL(seo.canonicalUrl).origin;
    } catch {
      origin = '';
    }
    const lowerIcon = configuredFavicon.toLowerCase();
    const isDataUri = lowerIcon.startsWith('data:image/');
    let resolvedHref = configuredFavicon;
    if (isDataUri) {
      resolvedHref = origin ? `${origin}/favicon-192x192.png` : '/favicon-192x192.png';
    } else if (origin) {
      try {
        resolvedHref = new URL(configuredFavicon, origin).toString();
      } catch {
        resolvedHref = configuredFavicon;
      }
    }

    let inferredMime = '';
    if (isDataUri) {
      const mimeMatch = lowerIcon.match(/^data:(image\/[a-z0-9.+-]+);/i);
      inferredMime = mimeMatch?.[1] ?? '';
    } else if (/\.svg(\?|#|$)/i.test(lowerIcon)) {
      inferredMime = 'image/svg+xml';
    } else if (/\.png(\?|#|$)/i.test(lowerIcon)) {
      inferredMime = 'image/png';
    } else if (/\.ico(\?|#|$)/i.test(lowerIcon)) {
      inferredMime = 'image/x-icon';
    } else if (/\.webp(\?|#|$)/i.test(lowerIcon)) {
      inferredMime = 'image/webp';
    } else if (/\.jpe?g(\?|#|$)/i.test(lowerIcon)) {
      inferredMime = 'image/jpeg';
    } else if (/\.gif(\?|#|$)/i.test(lowerIcon)) {
      inferredMime = 'image/gif';
    }

    const iconTypeAttr = inferredMime ? ` type="${escapeHtml(inferredMime)}"` : '';
    const safeIcon = escapeHtml(resolvedHref);
    const synced48 = escapeHtml(origin ? `${origin}/favicon-48x48.png` : '/favicon-48x48.png');
    const syncedIco = escapeHtml(origin ? `${origin}/favicon.ico` : '/favicon.ico');
    const syncedApple = escapeHtml(origin ? `${origin}/apple-touch-icon.png` : '/apple-touch-icon.png');

    html = removeHeadTag(html, /<link\s+rel="(?:icon|alternate icon|shortcut icon|apple-touch-icon)"[\s\S]*?>\s*/gi);
    const customIconTags =
      inferredMime === 'image/svg+xml'
        ? [
            `  <link rel="icon" type="image/svg+xml" href="${safeIcon}" sizes="any" />`,
            `  <link rel="shortcut icon" href="${syncedIco}" />`,
            `  <link rel="apple-touch-icon" sizes="180x180" href="${syncedApple}" />`,
          ].join('\n')
        : inferredMime === 'image/x-icon' || inferredMime === 'image/vnd.microsoft.icon'
          ? [
              `  <link rel="icon"${iconTypeAttr} href="${safeIcon}" sizes="16x16 32x32 48x48" />`,
              `  <link rel="shortcut icon" href="${safeIcon}" />`,
              `  <link rel="apple-touch-icon" sizes="180x180" href="${syncedApple}" />`,
            ].join('\n')
          : [
              `  <link rel="icon"${iconTypeAttr} sizes="192x192" href="${safeIcon}" />`,
              `  <link rel="icon"${iconTypeAttr} sizes="48x48" href="${synced48}" />`,
              `  <link rel="shortcut icon" href="${syncedIco}" />`,
              `  <link rel="apple-touch-icon" sizes="180x180" href="${syncedApple}" />`,
            ].join('\n');
    if (/<link\s+rel="manifest"[\s\S]*?>/i.test(html)) {
      html = html.replace(/(<link\s+rel="manifest"[\s\S]*?>)/i, `${customIconTags}\n  $1`);
    } else {
      html = html.replace('</head>', `${customIconTags}\n</head>`);
    }
  }
  html = replaceOrInsertHeadTag(
    html,
    /<meta\s+property="og:type"[\s\S]*?>/i,
    `<meta property="og:type" content="${safeOgType}" />`,
  );
  html = replaceOrInsertHeadTag(
    html,
    /<meta\s+property="og:site_name"[\s\S]*?>/i,
    `<meta property="og:site_name" content="${safeSiteName}" />`,
  );
  html = replaceOrInsertHeadTag(
    html,
    /<meta\s+property="og:title"[\s\S]*?>/i,
    `<meta property="og:title" content="${safeSocialTitle}" />`,
  );
  html = replaceOrInsertHeadTag(
    html,
    /<meta\s+property="og:description"[\s\S]*?>/i,
    `<meta property="og:description" content="${safeDesc}" />`,
  );
  html = replaceOrInsertHeadTag(
    html,
    /<meta\s+property="og:url"[\s\S]*?>/i,
    `<meta property="og:url" content="${safeCanonical}" />`,
  );
  if (seo.modifiedTime) {
    html = replaceOrInsertHeadTag(
      html,
      /<meta\s+property="article:modified_time"[\s\S]*?>/i,
      `<meta property="article:modified_time" content="${escapeHtml(seo.modifiedTime)}" />`,
    );
  } else {
    html = removeHeadTag(html, /<meta\s+property="article:modified_time"[\s\S]*?>\s*/gi);
  }
  html = removeHeadTag(html, /<meta\s+property="article:tag"[\s\S]*?>\s*/gi);
  if (seo.articleTags && seo.articleTags.length > 0) {
    const tagBlock = seo.articleTags
      .map((tag) => `  <meta property="article:tag" content="${escapeHtml(tag)}" />`)
      .join('\n');
    html = html.replace('</head>', `${tagBlock}\n</head>`);
  }
  if (safeSocialImage) {
    html = replaceOrInsertHeadTag(
      html,
      /<meta\s+property="og:image"[\s\S]*?>/i,
      `<meta property="og:image" content="${safeSocialImage}" />`,
    );
    html = replaceOrInsertHeadTag(
      html,
      /<meta\s+property="og:image:alt"[\s\S]*?>/i,
      `<meta property="og:image:alt" content="${safeSocialImageAlt}" />`,
    );
    html = replaceOrInsertHeadTag(
      html,
      /<meta\s+name="twitter:image"[\s\S]*?>/i,
      `<meta name="twitter:image" content="${safeSocialImage}" />`,
    );
    html = replaceOrInsertHeadTag(
      html,
      /<meta\s+name="twitter:image:alt"[\s\S]*?>/i,
      `<meta name="twitter:image:alt" content="${safeSocialImageAlt}" />`,
    );
  } else {
    html = removeHeadTag(html, /<meta\s+property="og:image(?::alt)?"[\s\S]*?>/i);
    html = removeHeadTag(html, /<meta\s+name="twitter:image(?::alt)?"[\s\S]*?>/i);
  }
  html = replaceOrInsertHeadTag(
    html,
    /<meta\s+name="twitter:card"[\s\S]*?>/i,
    `<meta name="twitter:card" content="${safeSocialImage ? 'summary_large_image' : 'summary'}" />`,
  );
  html = replaceOrInsertHeadTag(
    html,
    /<meta\s+name="twitter:title"[\s\S]*?>/i,
    `<meta name="twitter:title" content="${safeSocialTitle}" />`,
  );
  html = replaceOrInsertHeadTag(
    html,
    /<meta\s+name="twitter:description"[\s\S]*?>/i,
    `<meta name="twitter:description" content="${safeDesc}" />`,
  );

  const jsonLdScript = `<script type="application/ld+json" id="seo-jsonld">${serializeSafeJson(seo.jsonLd)}</script>`;
  html = replaceOrInsertHeadTag(
    html,
    /<script\s+type="application\/ld\+json"\s+id="seo-jsonld">[\s\S]*?<\/script>/i,
    jsonLdScript,
  );

  html = html.replace(
    /<div\s+id="root">[\s\S]*?<\/div>/i,
    `<div id="root">${seo.bodyHtml}</div>`,
  );

  const initialScript = `<script id="cms-initial-data">window.__INITIAL_CMS_DATA__=${serializeSafeJson(seo.initialData)};</script>`;
  if (/<script\s+id="cms-initial-data">[\s\S]*?<\/script>/i.test(html)) {
    html = html.replace(/<script\s+id="cms-initial-data">[\s\S]*?<\/script>/i, initialScript);
  } else {
    html = html.replace('</body>', `  ${initialScript}\n</body>`);
  }

  return html;
}
