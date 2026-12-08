import {
  buildHomeMetaDescription,
  buildHomeMetaTitle,
  buildOfferKeywordsExtra,
  buildOfferMetaDescription,
  buildOfferMetaTitle,
  buildOfferSlugMaps,
  buildSeoKeywords,
  formatMetaDescription,
  getActiveCategories,
  getCategoryBySlug,
  getCategorySlug,
  slugifyOfferTitle,
  type FaqItem,
  type OfferCategoryInfo,
  type OfferItem,
  type SiteConfig,
} from '../../src/types/cms.ts';
import type { EnvBindings } from './d1Handler.ts';
import {
  NOINDEX_HEADER_VALUE,
  isPreviewAppEnv,
  isPreviewRoutePath,
  loadPublicSeoState,
  resolveCanonicalOrigin,
} from './d1Handler.ts';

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
  socialImage: string;
  socialImageAlt?: string;
  jsonLd: Record<string, unknown>;
  bodyHtml: string;
  initialData: {
    siteConfig: SiteConfig;
    offers: OfferItem[];
    faqs: FaqItem[];
    isDatabaseSeeded: boolean;
    previewMode?: boolean;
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
        slugifyOfferTitle(o.slug || o.name) === normalized ||
        slugifyOfferTitle(o.name) === normalized,
    ) ?? null
  );
}

function buildNavHtml(siteConfig: SiteConfig, activeCategories: OfferCategoryInfo[]): string {
  const brandName = escapeHtml(siteConfig.brandName || 'Reward Radar US');
  const tagline = escapeHtml(siteConfig.brandTagline || 'Verified US Rewards Directory');
  return `<header class="bg-white border-b border-slate-200 sticky top-0 z-50">
  <div class="max-w-7xl mx-auto px-4 min-h-20 py-3 flex items-center justify-between gap-4">
    <a href="/" class="flex items-center gap-3 min-w-0">
      <div>
        <span class="text-xl font-black tracking-tight text-brand-blue block">${brandName}</span>
        <span class="text-[10px] font-bold text-slate-500 tracking-widest uppercase block">${tagline}</span>
      </div>
    </a>
    <nav aria-label="Primary" class="hidden lg:flex items-center gap-6 text-sm font-semibold text-slate-600">
      <a href="/#offers" class="hover:text-brand-blue">Offers</a>
      ${activeCategories
        .slice(0, 2)
        .map(
          (c) =>
            `<a href="/category/${encodeURIComponent(c.slug)}" class="hover:text-brand-blue">${escapeHtml(c.label)}</a>`,
        )
        .join('\n      ')}
      <a href="/about" class="hover:text-brand-blue">About</a>
      <a href="/contact" class="hover:text-brand-blue">Contact</a>
    </nav>
  </div>
</header>`;
}

function buildFooterHtml(siteConfig: SiteConfig, activeCategories: OfferCategoryInfo[]): string {
  const brandName = escapeHtml(siteConfig.brandName || 'Reward Radar US');
  const disclaimer = escapeHtml(siteConfig.footerDisclaimer);
  const copyright = escapeHtml(siteConfig.footerCopyright);
  return `<footer class="bg-slate-900 text-white pt-16 pb-10 px-4 mt-16">
  <div class="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-10 mb-12">
    <div class="md:col-span-2 space-y-4">
      <div class="text-xl font-black">${brandName}</div>
      <p class="text-slate-400 text-sm max-w-md leading-relaxed">${disclaimer}</p>
    </div>
    <div>
      <div class="font-bold uppercase tracking-widest text-xs text-slate-400 mb-3">Categories</div>
      <ul class="space-y-2 text-sm text-slate-300">
        ${
          activeCategories.length > 0
            ? activeCategories
                .map(
                  (c) =>
                    `<li><a href="/category/${encodeURIComponent(c.slug)}" class="hover:text-white underline">${escapeHtml(c.label)}</a></li>`,
                )
                .join('\n        ')
            : `<li><a href="/#offers" class="hover:text-white underline">All Verified Offers</a></li>`
        }
      </ul>
    </div>
    <div>
      <div class="font-bold uppercase tracking-widest text-xs text-slate-400 mb-3">${escapeHtml(siteConfig.footerLinksHeading || 'Trust & Legal')}</div>
      <ul class="space-y-2 text-sm text-slate-300">
        <li><a href="/about" class="hover:text-white underline">About &amp; Editorial Policy</a></li>
        <li><a href="/contact" class="hover:text-white underline">Contact Us</a></li>
        <li><a href="/privacy-policy" class="hover:text-white underline">${escapeHtml(siteConfig.privacyPolicyLabel || 'Privacy Policy')}</a></li>
        <li><a href="/terms" class="hover:text-white underline">${escapeHtml(siteConfig.termsOfServiceLabel || 'Terms of Service')}</a></li>
        <li><a href="/disclosures#offer-disclosure" class="hover:text-white underline">Offer Disclosure</a></li>
        <li><a href="/disclosures#advertising-disclosure" class="hover:text-white underline">Advertising Disclosure</a></li>
        <li><a href="/disclosures#brand-disclaimer" class="hover:text-white underline">Brand Disclaimer</a></li>
      </ul>
    </div>
  </div>
  <div class="max-w-7xl mx-auto pt-8 border-t border-slate-800 flex flex-col sm:flex-row justify-between gap-4 text-xs text-slate-400">
    <p>&copy; ${copyright}</p>
    <span>${escapeHtml(siteConfig.footerRegion || 'United States')}</span>
  </div>
</footer>`;
}

function renderOfferCardHtml(offer: OfferItem, offerPath: string): string {
  const categorySlug = getCategorySlug(offer.category);
  const cardImage = offer.featuredImage || offer.image;
  const cardAlt =
    offer.imageAlt?.trim() || `${offer.name} – ${offer.brand} ${offer.amount} verified US reward`;
  return `<article class="bg-white rounded-3xl overflow-hidden shadow-sm border border-slate-200 flex flex-col">
  ${
    cardImage
      ? `<a href="${escapeHtml(offerPath)}"><img src="${escapeHtml(cardImage)}" alt="${escapeHtml(cardAlt)}" width="800" height="450" loading="lazy" decoding="async" referrerpolicy="no-referrer" class="w-full aspect-[16/9] object-cover" /></a>`
      : ''
  }
  <div class="p-6 flex-1 flex flex-col justify-between gap-4">
    <div>
      <div class="flex items-center justify-between gap-2 text-xs font-bold text-slate-500 mb-2">
        <a href="/category/${encodeURIComponent(categorySlug)}" class="text-brand-blue hover:underline">${escapeHtml(offer.category)}</a>
        <span>${escapeHtml(offer.amount)}</span>
      </div>
      <h3 class="text-xl font-bold text-slate-900">
        <a href="${escapeHtml(offerPath)}" class="hover:text-brand-blue">${escapeHtml(offer.name)}</a>
      </h3>
      <p class="text-slate-600 text-sm mt-2">${escapeHtml(offer.desc)}</p>
    </div>
    <div class="flex items-center gap-3 pt-2 border-t border-slate-100">
      <a href="${escapeHtml(offerPath)}" class="text-xs font-bold text-brand-blue hover:underline">View Eligibility &amp; Steps</a>
      <a href="${escapeHtml(offer.url)}" target="_blank" rel="noopener noreferrer" class="ml-auto px-4 py-2 bg-brand-blue text-white rounded-xl text-xs font-bold">${escapeHtml(offer.buttonText?.trim() || 'CLAIM REWARD')}</a>
    </div>
  </div>
</article>`;
}

export async function resolveSeoPage(
  requestUrl: URL,
  env: EnvBindings,
  options?: { previewMode?: boolean },
): Promise<SeoResolution> {
  const origin = resolveCanonicalOrigin(requestUrl, env);
  const incomingPathname = requestUrl.pathname || '/';
  const isPreviewRoute = isPreviewRoutePath(incomingPathname);
  const isPreview = Boolean(options?.previewMode) || isPreviewAppEnv(env) || isPreviewRoute;
  const rawPathname = isPreviewRoute
    ? incomingPathname.replace(/^\/preview(?=\/|$)/, '') || '/'
    : incomingPathname;

  // 1. Trailing slash redirect (except root "/")
  if (incomingPathname.length > 1 && incomingPathname.endsWith('/')) {
    const cleanPath = incomingPathname.replace(/\/+$/, '') || '/';
    const search = requestUrl.search || '';
    return {
      status: 301,
      redirectLocation: `${origin}${cleanPath}${search}`,
      kind: 'home',
      canonicalPathname: cleanPath,
      canonicalUrl: `${origin}${cleanPath}`,
      title: '',
      description: '',
      robots: NOINDEX_HEADER_VALUE,
      ogType: 'website',
      socialImage: '',
      jsonLd: {},
      bodyHtml: '',
      initialData: {
        siteConfig: {} as SiteConfig,
        offers: [],
        faqs: [],
        isDatabaseSeeded: false,
        previewMode: isPreview,
      },
    };
  }

  const { siteConfig, allOffers, faqs, isDatabaseSeeded } = await loadPublicSeoState(env, {
    previewMode: isPreview,
  });
  const activeOffers = isPreview
    ? allOffers.filter((o) => o.active || o.workflowStatus === 'draft')
    : allOffers.filter(
        (o) => o.active && o.workflowStatus !== 'draft' && o.workflowStatus !== 'unpublished',
      );
  const activeCategories = getActiveCategories(activeOffers);
  const { offerSlugById } = buildOfferSlugMaps(isPreview ? allOffers : activeOffers);
  const getOfferPath = (id: string) =>
    `${isPreviewRoute ? '/preview' : ''}/${encodeURIComponent(offerSlugById.get(id) || id)}`;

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
        jsonLd: {},
        bodyHtml: '',
        initialData: { siteConfig, offers: activeOffers, faqs, isDatabaseSeeded },
      };
    }
    legacyExpiredSegment = key;
  }

  const brandName = siteConfig.brandName || 'Reward Radar US';
  const logoAbsolute = toPublicImageUrl(siteConfig.logoUrl || siteConfig.faviconUrl, origin);
  const baseOrgNode: Record<string, unknown> = {
    '@type': 'Organization',
    name: brandName,
    alternateName: ['Reward Radar', 'Reward Radar US', `${brandName} Online Offers`],
    url: `${origin}/`,
    areaServed: 'US',
    ...(logoAbsolute ? { logo: logoAbsolute } : {}),
    ...(siteConfig.contactEmail
      ? {
          contactPoint: {
            '@type': 'ContactPoint',
            contactType: 'editorial support',
            email: siteConfig.contactEmail,
            areaServed: 'US',
          },
        }
      : {}),
  };

  const baseWebSiteNode: Record<string, unknown> = {
    '@type': 'WebSite',
    name: brandName,
    alternateName: ['Reward Radar', 'Reward Radar US', `${brandName} Online Offers`],
    url: `${origin}/`,
    inLanguage: 'en-US',
    keywords: buildSeoKeywords([], brandName),
    description: buildHomeMetaDescription(siteConfig),
  };

  const makeOutput = (params: {
    status: number;
    kind: SeoPageKind;
    canonicalPathname: string;
    title: string;
    description: string;
    keywords?: string;
    robots?: string;
    ogType?: 'website' | 'article';
    socialImage?: string;
    socialImageAlt?: string;
    extraGraph?: Array<Record<string, unknown>>;
    mainHtml: string;
  }): SeoResolution => {
    const canonicalUrl = `${origin}${params.canonicalPathname}`;
    const socialImage =
      params.socialImage ||
      toPublicImageUrl(siteConfig.heroImageUrl, origin) ||
      logoAbsolute ||
      `${origin}/favicon-512x512.png`;
    const socialImageAlt = params.socialImageAlt || `${params.title}`;

    const jsonLd: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@graph': [baseWebSiteNode, baseOrgNode, ...(params.extraGraph ?? [])],
    };

    const bodyHtml = `<div class="min-h-screen bg-[#F3F4F6] text-slate-900">
${buildNavHtml(siteConfig, activeCategories)}
<main id="main-content">${params.mainHtml}</main>
${buildFooterHtml(siteConfig, activeCategories)}
</div>`;

    return {
      status: params.status,
      kind: params.kind,
      canonicalPathname: params.canonicalPathname,
      canonicalUrl,
      title: params.title,
      description: params.description,
      keywords: params.keywords || buildSeoKeywords([], brandName),
      robots: isPreview
        ? NOINDEX_HEADER_VALUE
        : params.robots ||
          'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
      ogType: params.ogType || 'website',
      socialImage,
      socialImageAlt,
      jsonLd,
      bodyHtml,
      initialData: {
        siteConfig,
        offers: isPreview ? allOffers : activeOffers,
        faqs,
        isDatabaseSeeded,
        previewMode: isPreview,
      },
    };
  };

  // Route: HOME
  if (rawPathname === '/') {
    const title = buildHomeMetaTitle(siteConfig);
    const description = buildHomeMetaDescription(siteConfig);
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

    const mainHtml = `<section class="pt-8 pb-5 px-4 text-center max-w-4xl mx-auto space-y-4">
  <span class="inline-block px-4 py-1.5 rounded-full bg-red-100 text-brand-red font-bold text-xs uppercase">${escapeHtml(siteConfig.heroEyebrow)}</span>
  <h1 class="text-4xl md:text-6xl font-black text-slate-900">${escapeHtml(siteConfig.heroTitleLine1)} ${escapeHtml(siteConfig.heroTitleLine2)}</h1>
  <p class="text-lg text-slate-600 max-w-2xl mx-auto">${escapeHtml(siteConfig.heroSubtitle)}</p>
</section>
<section id="offers" class="max-w-7xl mx-auto px-4 pt-6 pb-12 space-y-8">
  <div class="flex flex-wrap items-center justify-between gap-4">
    <div>
      <h2 class="text-3xl font-black text-brand-blue">${escapeHtml(siteConfig.offersHeading)}</h2>
      <p class="text-slate-600 text-sm mt-1">${escapeHtml(siteConfig.offersSubheading)}</p>
    </div>
    ${
      activeCategories.length > 0
        ? `<nav aria-label="Reward categories" class="flex flex-wrap gap-2">
      ${activeCategories.map((c) => `<a href="/category/${encodeURIComponent(c.slug)}" class="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-brand-blue hover:border-brand-blue">${escapeHtml(c.label)}</a>`).join('')}
    </nav>`
        : ''
    }
  </div>
  <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
    ${activeOffers.map((offer) => renderOfferCardHtml(offer, getOfferPath(offer.id))).join('\n')}
  </div>
</section>
<section id="about" class="bg-brand-blue text-white py-16 px-4">
  <div class="max-w-4xl mx-auto space-y-6 text-center">
    <h2 class="text-3xl md:text-4xl font-black">${escapeHtml(siteConfig.aboutHeading)}</h2>
    <p class="text-white/80 text-base">${escapeHtml(siteConfig.aboutSubheading)}</p>
    <p class="text-white/75 text-sm">${escapeHtml(siteConfig.editorialNote)} — <a href="/about" class="underline font-bold text-white">Read Editorial Policy</a></p>
  </div>
</section>
${
  faqs.length > 0
    ? `<section class="max-w-4xl mx-auto px-4 py-16 space-y-4">
  <h2 class="text-3xl font-black text-center text-slate-900">${escapeHtml(siteConfig.faqHeading)}</h2>
  ${faqs
    .map(
      (f) => `<details class="bg-white rounded-2xl border border-slate-200 p-5">
    <summary class="font-bold text-slate-800">${escapeHtml(f.question)}</summary>
    <p class="text-slate-600 text-sm mt-3">${escapeHtml(f.answer)}</p>
  </details>`,
    )
    .join('\n')}
</section>`
    : ''
}`;

    return makeOutput({
      status: 200,
      kind: 'home',
      canonicalPathname: '/',
      title,
      description,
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
    const categoryInfo: OfferCategoryInfo | null = getCategoryBySlug(rawSlug);
    if (categoryInfo) {
      const catOffers = activeOffers.filter(
        (o) => getCategorySlug(o.category) === categoryInfo.slug,
      );
      const canonicalPath = `/category/${encodeURIComponent(categoryInfo.slug)}`;
      const catTitleFull = `${categoryInfo.label} – US Online Offers | ${brandName}`;
      const title = catTitleFull.length <= 62 ? catTitleFull : `${categoryInfo.label} | ${brandName}`;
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
  <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
    ${catOffers.map((offer) => renderOfferCardHtml(offer, getOfferPath(offer.id))).join('\n')}
  </div>
</section>`;

      return makeOutput({
        status: 200,
        kind: 'category',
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
  if (rawPathname === '/about') {
    const title = `About & Editorial Verification Policy | ${brandName}`;
    const description = formatMetaDescription(
      `Learn how ${brandName} manually verifies US reward offers, reviews partner terms, and cites official sources before publishing.`,
    );
    const mainHtml = `<article class="max-w-4xl mx-auto px-4 py-12 space-y-8">
  <nav aria-label="Breadcrumb" class="text-xs font-semibold text-slate-500">
    <a href="/" class="hover:text-brand-blue">Home</a> / <span>About Us</span>
  </nav>
  <h1 class="text-4xl font-black text-brand-blue">About ${escapeHtml(brandName)} &amp; Editorial Policy</h1>
  <div class="bg-white rounded-3xl p-8 border border-slate-200 space-y-4 text-slate-700 leading-relaxed whitespace-pre-line">${escapeHtml(siteConfig.aboutFullContent)}</div>
  <section class="bg-white rounded-3xl p-8 border border-slate-200 space-y-3">
    <h2 class="text-2xl font-bold text-slate-900">Editorial Desk</h2>
    <p class="text-sm font-semibold text-brand-blue">${escapeHtml(siteConfig.editorialName)} — ${escapeHtml(siteConfig.editorialRole)}</p>
    <p class="text-sm text-slate-600">${escapeHtml(siteConfig.editorialNote)}</p>
    <p class="text-sm text-slate-600">Questions or corrections? Visit our <a href="/contact" class="text-brand-blue underline font-semibold">Contact page</a>.</p>
  </section>
</article>`;

    return makeOutput({
      status: 200,
      kind: 'about',
      canonicalPathname: '/about',
      title,
      description,
      extraGraph: [
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: brandName, item: `${origin}/` },
            { '@type': 'ListItem', position: 2, name: 'About Us', item: `${origin}/about` },
          ],
        },
        {
          '@type': 'AboutPage',
          name: title,
          description,
          url: `${origin}/about`,
        },
      ],
      mainHtml,
    });
  }

  // Route: CONTACT (/contact)
  if (rawPathname === '/contact') {
    const title = `Contact Editorial & Support Desk | ${brandName}`;
    const description = formatMetaDescription(
      `Contact ${brandName} to report expired offers, request listing corrections, or reach our US editorial verification desk.`,
    );
    const mainHtml = `<section class="max-w-4xl mx-auto px-4 py-12 space-y-8">
  <nav aria-label="Breadcrumb" class="text-xs font-semibold text-slate-500">
    <a href="/" class="hover:text-brand-blue">Home</a> / <span>Contact Us</span>
  </nav>
  <h1 class="text-4xl font-black text-brand-blue">Contact ${escapeHtml(brandName)}</h1>
  <div class="bg-white rounded-3xl p-8 border border-slate-200 space-y-4 text-slate-700">
    <h2 class="text-xl font-bold text-slate-900">Editorial &amp; Verification Inquiries</h2>
    <p class="text-sm">Email: <a href="mailto:${escapeHtml(siteConfig.contactEmail)}" class="text-brand-blue underline font-semibold">${escapeHtml(siteConfig.contactEmail)}</a></p>
    <p class="text-sm">Desk Location: ${escapeHtml(siteConfig.contactLocation)}</p>
    <p class="text-sm text-slate-600">If an offer link appears inactive or partner terms have changed, email us with the offer URL and our editorial team will review it promptly.</p>
  </div>
</section>`;

    return makeOutput({
      status: 200,
      kind: 'contact',
      canonicalPathname: '/contact',
      title,
      description,
      extraGraph: [
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: brandName, item: `${origin}/` },
            { '@type': 'ListItem', position: 2, name: 'Contact Us', item: `${origin}/contact` },
          ],
        },
        {
          '@type': 'ContactPage',
          name: title,
          description,
          url: `${origin}/contact`,
        },
      ],
      mainHtml,
    });
  }

  // Route: PRIVACY POLICY (/privacy-policy)
  if (rawPathname === '/privacy-policy') {
    const label = siteConfig.privacyPolicyLabel || 'Privacy Policy';
    const title = `${label} | ${brandName}`;
    const description = formatMetaDescription(
      `Read the ${brandName} Privacy Policy detailing HTTPS security, data practices, and third-party external partner links.`,
    );
    const mainHtml = `<article class="max-w-4xl mx-auto px-4 py-12 space-y-6">
  <nav aria-label="Breadcrumb" class="text-xs font-semibold text-slate-500">
    <a href="/" class="hover:text-brand-blue">Home</a> / <span>${escapeHtml(label)}</span>
  </nav>
  <h1 class="text-4xl font-black text-brand-blue">${escapeHtml(label)}</h1>
  <div class="bg-white rounded-3xl p-8 border border-slate-200 text-slate-700 leading-relaxed whitespace-pre-line">${escapeHtml(siteConfig.privacyPolicyContent)}</div>
</article>`;

    return makeOutput({
      status: 200,
      kind: 'privacy',
      canonicalPathname: '/privacy-policy',
      title,
      description,
      extraGraph: [
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: brandName, item: `${origin}/` },
            { '@type': 'ListItem', position: 2, name: label, item: `${origin}/privacy-policy` },
          ],
        },
      ],
      mainHtml,
    });
  }

  // Route: TERMS OF SERVICE (/terms)
  if (rawPathname === '/terms') {
    const label = siteConfig.termsOfServiceLabel || 'Terms of Service';
    const title = `${label} | ${brandName}`;
    const description = formatMetaDescription(
      `Review ${brandName} Terms of Service covering US 18+ eligibility disclosures, partner program disclaimers, and directory usage.`,
    );
    const mainHtml = `<article class="max-w-4xl mx-auto px-4 py-12 space-y-6">
  <nav aria-label="Breadcrumb" class="text-xs font-semibold text-slate-500">
    <a href="/" class="hover:text-brand-blue">Home</a> / <span>${escapeHtml(label)}</span>
  </nav>
  <h1 class="text-4xl font-black text-brand-blue">${escapeHtml(label)}</h1>
  <div class="bg-white rounded-3xl p-8 border border-slate-200 text-slate-700 leading-relaxed whitespace-pre-line">${escapeHtml(siteConfig.termsOfServiceContent)}</div>
</article>`;

    return makeOutput({
      status: 200,
      kind: 'terms',
      canonicalPathname: '/terms',
      title,
      description,
      extraGraph: [
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: brandName, item: `${origin}/` },
            { '@type': 'ListItem', position: 2, name: label, item: `${origin}/terms` },
          ],
        },
      ],
      mainHtml,
    });
  }

  // Route: DISCLOSURES (/disclosures)
  if (rawPathname === '/disclosures') {
    const title = `Disclosures & Brand Disclaimers | ${brandName}`;
    const description = formatMetaDescription(
      `Read ${brandName} Offer Disclosure, Advertising Disclosure, and independent Brand Disclaimer notices for all US promotional listings.`,
    );
    const mainHtml = `<article class="max-w-4xl mx-auto px-4 py-12 space-y-6">
  <nav aria-label="Breadcrumb" class="text-xs font-semibold text-slate-500">
    <a href="/" class="hover:text-brand-blue">Home</a> / <span>Disclosures &amp; Disclaimers</span>
  </nav>
  <h1 class="text-4xl font-black text-brand-blue">Disclosures &amp; Brand Disclaimers</h1>
  <section id="offer-disclosure" class="bg-white rounded-3xl p-6 border border-slate-200 space-y-2">
    <h2 class="text-lg font-bold text-slate-900">Offer Disclosure</h2>
    <p class="text-sm text-slate-700 leading-relaxed">This offer is sponsored by a third-party partner. Participation may require completing additional steps and meeting the offer&#39;s eligibility requirements. Rewards are subject to the partner&#39;s terms, verification, and approval.</p>
  </section>
  <section id="advertising-disclosure" class="bg-white rounded-3xl p-6 border border-slate-200 space-y-2">
    <h2 class="text-lg font-bold text-slate-900">Advertising Disclosure</h2>
    <p class="text-sm text-slate-700 leading-relaxed">Reward Radar may receive compensation when visitors participate in offers through links on this website. This does not affect the terms or eligibility requirements of individual offers.</p>
  </section>
  <section id="brand-disclaimer" class="bg-white rounded-3xl p-6 border border-slate-200 space-y-2">
    <h2 class="text-lg font-bold text-slate-900">Brand Disclaimer</h2>
    <p class="text-sm text-slate-700 leading-relaxed">All trademarks and brand names belong to their respective owners. Reward Radar is an independent promotional website and is not affiliated with or endorsed by the brands featured unless expressly stated.</p>
  </section>
</article>`;

    return makeOutput({
      status: 200,
      kind: 'disclosures',
      canonicalPathname: '/disclosures',
      title,
      description,
      extraGraph: [
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: brandName, item: `${origin}/` },
            { '@type': 'ListItem', position: 2, name: 'Disclosures & Disclaimers', item: `${origin}/disclosures` },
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

    const activeOffer = findMatchingOffer(segment, isPreview ? allOffers : activeOffers);
    if (activeOffer) {
      const canonicalPath = getOfferPath(activeOffer.id);
      const canonicalUrl = `${origin}${canonicalPath}`;
      const categorySlug = getCategorySlug(activeOffer.category);
      const categoryInfo = getCategoryBySlug(categorySlug);
      const categoryLabel = categoryInfo?.label || activeOffer.category;
      const title = buildOfferMetaTitle(activeOffer, brandName);
      const description = buildOfferMetaDescription(activeOffer);
      const offerKeywords = buildSeoKeywords(
        buildOfferKeywordsExtra(activeOffer, categoryLabel),
        brandName,
      );
      const offerHeroImage = activeOffer.featuredImage || activeOffer.image;
      const offerHeroImageAbsolute = toPublicImageUrl(offerHeroImage, origin);
      const offerImageAlt =
        activeOffer.imageAlt?.trim() ||
        `${activeOffer.name} – ${activeOffer.brand} ${activeOffer.amount} verified US reward`;
      const headingText = activeOffer.h1Heading?.trim() || activeOffer.name;
      const introText = activeOffer.seoIntro?.trim() || activeOffer.desc || activeOffer.details;
      const offerDetailsText = activeOffer.offerDetails?.trim() || '';
      const detailedContentText =
        activeOffer.detailedContent?.trim() || activeOffer.details?.trim() || '';
      const verifiedSourceText =
        activeOffer.verificationSource?.trim() ||
        activeOffer.verifiedSource?.trim() ||
        'Partner Promotion Portal';
      const lastVerifiedText =
        activeOffer.lastVerifiedDate?.trim() || activeOffer.lastVerifiedAt?.trim() || '';
      const termsText =
        activeOffer.terms?.trim() ||
        'Participation is subject to partner eligibility verification, approval, and official program terms.';
      const offerFaqs = Array.isArray(activeOffer.faqs) ? activeOffer.faqs : [];
      const isPubliclyIndexable =
        !isPreview && activeOffer.active && activeOffer.workflowStatus === 'published';
      const sameCategory = activeOffers.filter(
        (o) => o.id !== activeOffer.id && getCategorySlug(o.category) === categorySlug,
      );
      const otherOffers = activeOffers.filter(
        (o) => o.id !== activeOffer.id && getCategorySlug(o.category) !== categorySlug,
      );
      const related = [...sameCategory, ...otherOffers].slice(0, 3);
      const steps = activeOffer.howItWorks
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);

      const extraGraph: Array<Record<string, unknown>> = [
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: brandName, item: `${origin}/` },
            {
              '@type': 'ListItem',
              position: 2,
              name: categoryLabel,
              item: `${origin}/category/${encodeURIComponent(categorySlug)}`,
            },
            { '@type': 'ListItem', position: 3, name: headingText, item: canonicalUrl },
          ],
        },
        {
          '@type': 'WebPage',
          name: title,
          description,
          url: canonicalUrl,
          inLanguage: 'en-US',
          keywords: offerKeywords,
          ...(offerHeroImageAbsolute
            ? {
                primaryImageOfPage: {
                  '@type': 'ImageObject',
                  url: offerHeroImageAbsolute,
                },
              }
            : {}),
          ...(lastVerifiedText ? { dateModified: lastVerifiedText } : {}),
          mainEntity: {
            '@type': 'Offer',
            name: headingText,
            category: categoryLabel,
            description: detailedContentText || offerDetailsText || activeOffer.desc,
            ...(offerHeroImageAbsolute ? { image: offerHeroImageAbsolute } : {}),
            areaServed: 'US',
            eligibleRegion: {
              '@type': 'Country',
              name: 'US',
            },
            url: canonicalUrl,
            ...(activeOffer.brand
              ? {
                  offeredBy: {
                    '@type': 'Organization',
                    name: activeOffer.brand,
                  },
                }
              : {}),
          },
        },
      ];

      if (offerFaqs.length > 0) {
        extraGraph.push({
          '@type': 'FAQPage',
          mainEntity: offerFaqs.map((faq) => ({
            '@type': 'Question',
            name: faq.question,
            acceptedAnswer: { '@type': 'Answer', text: faq.answer },
          })),
        });
      }

      const mainHtml = `<article class="max-w-6xl mx-auto px-4 py-10 space-y-10">
  <nav aria-label="Breadcrumb" class="text-xs font-semibold text-slate-500">
    <a href="/" class="hover:text-brand-blue">Home</a> /
    <a href="/category/${encodeURIComponent(categorySlug)}" class="hover:text-brand-blue">${escapeHtml(categoryLabel)}</a> /
    <span class="text-slate-800">${escapeHtml(activeOffer.name)}</span>
  </nav>
  <div class="max-w-4xl mx-auto space-y-8">
    ${
      offerHeroImage
        ? `<img src="${escapeHtml(offerHeroImage)}" alt="${escapeHtml(offerImageAlt)}" width="1200" height="675" loading="eager" fetchpriority="high" decoding="async" referrerpolicy="no-referrer" class="w-full aspect-[16/9] object-cover rounded-3xl border border-slate-200" />`
        : ''
    }
    <div class="bg-white rounded-3xl p-8 border border-slate-200 space-y-6">
      <h1 class="text-3xl md:text-4xl font-black text-slate-900">${escapeHtml(headingText)}</h1>
      <p class="text-slate-700 leading-relaxed">${escapeHtml(introText)}</p>
      ${
        offerDetailsText || (detailedContentText && detailedContentText !== introText.trim())
          ? `<section class="space-y-3">
        <h2 class="text-lg font-bold text-brand-blue">Offer Details</h2>
        ${offerDetailsText && offerDetailsText !== introText.trim() ? `<p class="text-sm text-slate-600 leading-relaxed whitespace-pre-line">${escapeHtml(offerDetailsText)}</p>` : ''}
        ${
          detailedContentText &&
          detailedContentText !== introText.trim() &&
          detailedContentText !== offerDetailsText
            ? `<h3 class="text-base font-bold text-slate-800 pt-1">Detailed Overview</h3>
        <p class="text-sm text-slate-600 leading-relaxed whitespace-pre-line">${escapeHtml(detailedContentText)}</p>`
            : ''
        }
      </section>`
          : ''
      }
      <section class="space-y-2">
        <h2 class="text-lg font-bold text-brand-blue">Eligibility Requirements</h2>
        <p class="text-sm text-slate-600">${escapeHtml(activeOffer.eligibility || 'Open to legal US residents aged 18+.')}</p>
      </section>
      <section class="space-y-2">
        <h2 class="text-lg font-bold text-brand-blue">How It Works</h2>
        <ol class="list-decimal pl-5 space-y-1.5 text-sm text-slate-600">
          ${(steps.length > 0 ? steps : ['Visit the official promotion portal.', 'Complete verification requirements.', 'Receive confirmation details.'])
            .map((step) => `<li>${escapeHtml(step)}</li>`)
            .join('\n          ')}
        </ol>
      </section>
      <section class="space-y-2">
        <h2 class="text-lg font-bold text-brand-blue">Terms &amp; Disclosures</h2>
        <p class="text-sm text-slate-600 leading-relaxed whitespace-pre-line">${escapeHtml(termsText)}</p>
      </section>
      <section class="bg-slate-50 rounded-2xl p-5 border border-slate-200 space-y-2 text-sm">
        <h2 class="text-lg font-bold text-brand-blue">Verification Source &amp; Editorial Check</h2>
        <div><strong>Reward Value:</strong> ${escapeHtml(activeOffer.amount)}</div>
        <div><strong>Category:</strong> <a href="/category/${encodeURIComponent(categorySlug)}" class="text-brand-blue underline">${escapeHtml(categoryLabel)}</a></div>
        <div><strong>Brand:</strong> ${escapeHtml(activeOffer.brand)}</div>
        <div><strong>Verified Source:</strong> ${escapeHtml(verifiedSourceText)}</div>
        ${lastVerifiedText ? `<div><strong>Last Verified:</strong> ${escapeHtml(lastVerifiedText)}</div>` : ''}
        <div class="pt-2 flex flex-wrap gap-4 text-xs font-semibold">
          <a href="/about" class="text-brand-blue hover:underline">Editorial Verification Standards</a>
          <a href="/disclosures" class="text-brand-blue hover:underline">Offer &amp; Advertising Disclosures</a>
        </div>
      </section>
      ${
        offerFaqs.length > 0
          ? `<section class="space-y-3">
        <h2 class="text-lg font-bold text-brand-blue">Frequently Asked Questions</h2>
        ${offerFaqs
          .map(
            (faq) => `<details class="bg-slate-50 rounded-2xl border border-slate-200 p-4">
          <summary class="font-bold text-slate-800 text-sm"><h3 class="inline font-bold text-slate-800 text-sm">${escapeHtml(faq.question)}</h3></summary>
          <p class="text-slate-600 text-sm mt-2">${escapeHtml(faq.answer)}</p>
        </details>`,
          )
          .join('\n        ')}
      </section>`
          : ''
      }
      <div class="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
        <a href="/category/${encodeURIComponent(categorySlug)}" class="font-bold text-brand-blue hover:underline">Browse All ${escapeHtml(categoryLabel)}</a>
        <a href="/contact" class="font-bold text-brand-blue hover:underline">Report an Issue / Abuse</a>
      </div>
      <a href="${escapeHtml(activeOffer.url)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center justify-center w-full py-4 px-6 bg-brand-red text-white rounded-2xl font-black text-base">${escapeHtml(activeOffer.buttonText?.trim() || `CLAIM ${activeOffer.amount} REWARD NOW`)}</a>
    </div>
  </div>
  ${
    related.length > 0
      ? `<section class="space-y-6 pt-4">
    <h2 class="text-2xl font-black text-brand-blue">Related Verified Offers</h2>
    <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
      ${related.map((item) => renderOfferCardHtml(item, getOfferPath(item.id))).join('\n')}
    </div>
  </section>`
      : ''
  }
</article>`;

      return makeOutput({
        status: 200,
        kind: 'offer',
        canonicalPathname: canonicalPath,
        title,
        description,
        keywords: offerKeywords,
        robots: isPubliclyIndexable ? undefined : NOINDEX_HEADER_VALUE,
        ogType: 'article',
        socialImage: offerHeroImageAbsolute,
        socialImageAlt: offerImageAlt,
        extraGraph,
        mainHtml,
      });
    }
  }

  // Check if slug (or legacy /offers/:key) belongs to an expired/inactive offer -> 301 replacement or 410 Gone
  const expiredCheckSegment = legacyExpiredSegment || (rootMatch ? (() => {
    let seg = rootMatch[1];
    try {
      seg = decodeURIComponent(seg);
    } catch {
      // Keep raw segment
    }
    return seg;
  })() : null);

  if (!isPreview && expiredCheckSegment) {
    const inactiveOffers = allOffers.filter((o) => !o.active && o.workflowStatus !== 'draft');
    const expiredOffer = findMatchingOffer(expiredCheckSegment, inactiveOffers);
    if (expiredOffer) {
      const replacementKey = (expiredOffer.replacementSlug ?? '').trim();
      if (replacementKey) {
        const replacementOffer = findMatchingOffer(replacementKey, activeOffers);
        if (replacementOffer) {
          const targetPath = getOfferPath(replacementOffer.id);
          if (targetPath !== rawPathname) {
            return {
              status: 301,
              redirectLocation: `${origin}${targetPath}`,
              kind: 'expired',
              canonicalPathname: targetPath,
              canonicalUrl: `${origin}${targetPath}`,
              title: '',
              description: '',
              robots: 'noindex, follow',
              ogType: 'website',
              socialImage: '',
              jsonLd: {},
              bodyHtml: '',
              initialData: { siteConfig, offers: activeOffers, faqs, isDatabaseSeeded },
            };
          }
        }
        const replacementCat = getCategoryBySlug(replacementKey);
        if (
          replacementCat &&
          activeCategories.some((c) => c.slug === replacementCat.slug)
        ) {
          const catTarget = `/category/${encodeURIComponent(replacementCat.slug)}`;
          if (catTarget !== rawPathname) {
            return {
              status: 301,
              redirectLocation: `${origin}${catTarget}`,
              kind: 'expired',
              canonicalPathname: catTarget,
              canonicalUrl: `${origin}${catTarget}`,
              title: '',
              description: '',
              robots: 'noindex, follow',
              ogType: 'website',
              socialImage: '',
              jsonLd: {},
              bodyHtml: '',
              initialData: { siteConfig, offers: activeOffers, faqs, isDatabaseSeeded },
            };
          }
        }
      }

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

  const rawSiteName = seo.initialData.siteConfig.brandName || 'Reward Radar US';
  const safeSiteName = escapeHtml(rawSiteName);
  const safeTitle = escapeHtml(seo.title);
  const safeDesc = escapeHtml(seo.description);
  const safeKeywords = escapeHtml(seo.keywords || buildSeoKeywords([], rawSiteName));
  const safeCanonical = escapeHtml(seo.canonicalUrl);
  const safeRobots = escapeHtml(seo.robots);
  const safeOgType = escapeHtml(seo.ogType);
  const safeSocialImage = escapeHtml(seo.socialImage);
  const configuredFavicon = seo.initialData.siteConfig.faviconUrl.trim();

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
    /<meta\s+name="robots"[\s\S]*?>/i,
    `<meta name="robots" content="${safeRobots}" />`,
  );
  html = replaceOrInsertHeadTag(
    html,
    /<meta\s+name="googlebot"[\s\S]*?>/i,
    `<meta name="googlebot" content="${safeRobots}" />`,
  );
  html = replaceOrInsertHeadTag(
    html,
    /<link\s+rel="canonical"[\s\S]*?>/i,
    `<link rel="canonical" href="${safeCanonical}" />`,
  );
  if (configuredFavicon) {
    const lowerIcon = configuredFavicon.toLowerCase();
    let iconTypeAttr = '';
    if (lowerIcon.startsWith('data:image/')) {
      const mimeMatch = lowerIcon.match(/^data:(image\/[a-z0-9.+-]+);/i);
      if (mimeMatch) {
        iconTypeAttr = ` type="${escapeHtml(mimeMatch[1])}"`;
      }
    } else if (/\.svg(\?|#|$)/i.test(lowerIcon)) {
      iconTypeAttr = ' type="image/svg+xml"';
    } else if (/\.png(\?|#|$)/i.test(lowerIcon)) {
      iconTypeAttr = ' type="image/png"';
    } else if (/\.ico(\?|#|$)/i.test(lowerIcon)) {
      iconTypeAttr = ' type="image/x-icon"';
    } else if (/\.webp(\?|#|$)/i.test(lowerIcon)) {
      iconTypeAttr = ' type="image/webp"';
    } else if (/\.jpe?g(\?|#|$)/i.test(lowerIcon)) {
      iconTypeAttr = ' type="image/jpeg"';
    }
    const safeIcon = escapeHtml(configuredFavicon);
    html = removeHeadTag(html, /<link\s+rel="(?:icon|alternate icon|shortcut icon|apple-touch-icon)"[\s\S]*?>\s*/gi);
    const customIconTags = [
      `  <link rel="icon"${iconTypeAttr} href="${safeIcon}" sizes="any" />`,
      `  <link rel="shortcut icon" href="${safeIcon}" />`,
      `  <link rel="apple-touch-icon" sizes="180x180" href="${safeIcon}" />`,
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
    `<meta property="og:title" content="${safeTitle}" />`,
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
  if (safeSocialImage) {
    const safeSocialImageAlt = escapeHtml(seo.socialImageAlt || seo.title);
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
    html = removeHeadTag(html, /<meta\s+property="og:image"[\s\S]*?>/i);
    html = removeHeadTag(html, /<meta\s+property="og:image:alt"[\s\S]*?>/i);
    html = removeHeadTag(html, /<meta\s+name="twitter:image"[\s\S]*?>/i);
    html = removeHeadTag(html, /<meta\s+name="twitter:image:alt"[\s\S]*?>/i);
  }
  html = replaceOrInsertHeadTag(
    html,
    /<meta\s+name="twitter:card"[\s\S]*?>/i,
    `<meta name="twitter:card" content="${safeSocialImage ? 'summary_large_image' : 'summary'}" />`,
  );
  html = replaceOrInsertHeadTag(
    html,
    /<meta\s+name="twitter:title"[\s\S]*?>/i,
    `<meta name="twitter:title" content="${safeTitle}" />`,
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
