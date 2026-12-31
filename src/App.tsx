import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Edit3,
  ExternalLink,
  Gift,
  Plus,
  Settings2,
  ShieldCheck,
  Star,
  Tag,
  User as UserIcon,
  Zap,
} from 'lucide-react';
import type { AdminTab } from './components/AdminPanelDrawer';
import { OfferDetailPage, type LandingCopySectionKey } from './components/OfferDetailPage';
import { OfferVisual } from './components/OfferVisual';
import {
  AboutPage,
  CategoryPage,
  ContactPage,
  DisclosuresPage,
  LegalPage,
} from './components/TrustPages';
import { useCms } from './contexts/CmsContext';
import {
  RESERVED_ROOT_SEGMENTS,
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
  formatMetaDescription,
  getActiveCategories,
  getCategoryBySlug,
  getCategorySlug,
  parseCustomOfferFaqs,
  resolveLandingCopy,
  resolveSiteCopy,
  sanitizeGoogleVerificationCode,
  slugifyOfferTitle,
  type CategoryOverride,
  type OfferCategoryInfo,
} from './types/cms';
import {
  SEO_STATIC_PAGES,
  sanitizeSeoPageSlug,
  type SeoSettings,
} from './types/seo';

const AuthModal = lazy(() =>
  import('./components/AuthModal').then((m) => ({ default: m.AuthModal })),
);
const AdminPanelDrawer = lazy(() =>
  import('./components/AdminPanelDrawer').then((m) => ({ default: m.AdminPanelDrawer })),
);

type AppRoute =
  | { kind: 'home' }
  | { kind: 'about' }
  | { kind: 'contact' }
  | { kind: 'privacy' }
  | { kind: 'terms' }
  | { kind: 'disclosures' }
  | { kind: 'category'; category: OfferCategoryInfo }
  | { kind: 'offer'; offerKey: string }
  | { kind: 'not-found' };

function parseAppRoute(
  rawPathname: string,
  seoSettings?: SeoSettings | null,
  categoryOverrides?: Record<string, CategoryOverride> | null,
): AppRoute {
  const pathname = rawPathname.length > 1 ? rawPathname.replace(/\/+$/, '') : rawPathname || '/';
  if (pathname === '/' || pathname === '') return { kind: 'home' };

  const overrides = seoSettings?.pageOverrides;
  const trimmedRoot = pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
  if (overrides && trimmedRoot && !trimmedRoot.includes('/')) {
    for (const sp of SEO_STATIC_PAGES) {
      if (sp.pageKey === 'home') continue;
      const customSlug = sanitizeSeoPageSlug(overrides[sp.pageKey]?.customSlug);
      if (customSlug && customSlug === trimmedRoot) {
        return { kind: sp.routeKind };
      }
    }
  }

  if (pathname === '/about') return { kind: 'about' };
  if (pathname === '/contact') return { kind: 'contact' };
  if (pathname === '/privacy-policy') return { kind: 'privacy' };
  if (pathname === '/terms') return { kind: 'terms' };
  if (pathname === '/disclosures') return { kind: 'disclosures' };

  const catMatch = pathname.match(/^\/category\/([^/]+)$/);
  if (catMatch) {
    let rawSlug = catMatch[1];
    try {
      rawSlug = decodeURIComponent(rawSlug);
    } catch {
      // Keep raw
    }
    let resolvedSlug = rawSlug;
    if (overrides) {
      const normalizedIncoming = sanitizeSeoPageSlug(rawSlug);
      for (const [key, ov] of Object.entries(overrides)) {
        if (!key.startsWith('cat:')) continue;
        const customSlug = sanitizeSeoPageSlug(ov.customSlug);
        if (customSlug && customSlug === normalizedIncoming) {
          resolvedSlug = key.slice(4);
          break;
        }
      }
    }
    const category = getCategoryBySlug(resolvedSlug, categoryOverrides);
    return category ? { kind: 'category', category } : { kind: 'not-found' };
  }

  const legacyMatch = pathname.match(/^\/offers\/([^/]+)$/);
  if (legacyMatch) {
    let key = legacyMatch[1];
    try {
      key = decodeURIComponent(key);
    } catch {
      // Keep raw
    }
    return { kind: 'offer', offerKey: key };
  }

  const rootMatch = pathname.match(/^\/([^/]+)$/);
  if (rootMatch) {
    let segment = rootMatch[1];
    try {
      segment = decodeURIComponent(segment);
    } catch {
      // Keep raw
    }
    const lower = segment.toLowerCase();
    if (
      segment &&
      !RESERVED_ROOT_SEGMENTS.has(lower) &&
      !segment.startsWith('@') &&
      !segment.includes('.')
    ) {
      return { kind: 'offer', offerKey: segment };
    }
  }

  return { kind: 'not-found' };
}

function getShortDescription(text: string, wordLimit = 14): { preview: string; truncated: boolean } {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= wordLimit) {
    return { preview: words.join(' '), truncated: false };
  }
  return { preview: words.slice(0, wordLimit).join(' '), truncated: true };
}

export default function App() {
  const {
    user,
    isAdmin,
    loadingData,
    hasLoadedContent,
    contentError,
    siteConfig,
    seoSettings,
    offers,
    faqs,
    refreshAll,
    sessionExpiredMessage,
  } = useCms();

  const [route, setRoute] = useState<AppRoute>(() =>
    parseAppRoute(window.location.pathname, seoSettings, siteConfig.categoryOverrides),
  );
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [resetTokenFromUrl, setResetTokenFromUrl] = useState<string | null>(null);
  const [adminDrawerOpen, setAdminDrawerOpen] = useState(false);
  const [adminTab, setAdminTab] = useState<AdminTab>('offers');
  const [editingOfferId, setEditingOfferId] = useState<string | null>(null);
  const [landingSectionFocus, setLandingSectionFocus] = useState<LandingCopySectionKey | null>(null);
  const [logoImgFailed, setLogoImgFailed] = useState(false);
  const [footerIconFailed, setFooterIconFailed] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const landingCopy = useMemo(() => resolveLandingCopy(siteConfig), [siteConfig]);
  const siteCopy = useMemo(() => resolveSiteCopy(siteConfig), [siteConfig]);
  const displayBrandName = seoSettings.siteName || siteConfig.brandName || 'Reward Radar US';

  const resolvePagePath = useCallback(
    (pageKey: string, fallback: string): string => {
      const customSlug = sanitizeSeoPageSlug(seoSettings.pageOverrides?.[pageKey]?.customSlug);
      if (!customSlug) return fallback;
      return pageKey.startsWith('cat:')
        ? `/category/${encodeURIComponent(customSlug)}`
        : `/${encodeURIComponent(customSlug)}`;
    },
    [seoSettings.pageOverrides],
  );

  const getCategoryPath = useCallback(
    (slug: string): string =>
      resolvePagePath(`cat:${slug}`, `/category/${encodeURIComponent(slug)}`),
    [resolvePagePath],
  );

  useEffect(() => {
    if (sessionExpiredMessage) {
      setAdminDrawerOpen(false);
      setLoginModalOpen(true);
    }
  }, [sessionExpiredMessage]);

  useEffect(() => {
    const handlePopState = () => {
      setRoute(parseAppRoute(window.location.pathname, seoSettings, siteConfig.categoryOverrides));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [seoSettings, siteConfig.categoryOverrides]);

  // Re-parse route when seoSettings or categoryOverrides loads asynchronously
  useEffect(() => {
    if (!hasLoadedContent) return;
    const nextRoute = parseAppRoute(
      window.location.pathname,
      seoSettings,
      siteConfig.categoryOverrides,
    );
    setRoute((prev) => {
      if (prev.kind === 'not-found' && nextRoute.kind !== 'not-found') return nextRoute;
      if (prev.kind === 'offer' && nextRoute.kind !== 'offer' && nextRoute.kind !== 'not-found') {
        return nextRoute;
      }
      if (prev.kind === 'category' && nextRoute.kind === 'category') {
        if (
          prev.category.label !== nextRoute.category.label ||
          prev.category.description !== nextRoute.category.description
        ) {
          return nextRoute;
        }
      }
      return prev;
    });
  }, [hasLoadedContent, seoSettings, siteConfig.categoryOverrides]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('reset_token');
    if (token) {
      setResetTokenFromUrl(token);
      setLoginModalOpen(true);
      params.delete('reset_token');
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }
  }, []);

  useEffect(() => {
    setLogoImgFailed(false);
  }, [siteConfig.logoUrl]);

  useEffect(() => {
    setFooterIconFailed(false);
  }, [siteConfig.footerIconUrl]);

  useEffect(() => {
    setHeroImgFailed(false);
  }, [siteConfig.heroImageUrl]);

  const { offerSlugById, offerIdBySlug } = useMemo(() => buildOfferSlugMaps(offers), [offers]);

  const getOfferPath = useCallback(
    (offerId: string): string => {
      const slug = offerSlugById.get(offerId);
      if (slug) {
        return `/${encodeURIComponent(slug)}`;
      }
      const found = offers.find((o) => o.id === offerId);
      const fallbackSlug =
        (found ? slugifyOfferTitle(found.slug ?? '') || buildAutoOfferSlug(found) : '') ||
        offerId;
      return `/${encodeURIComponent(fallbackSlug)}`;
    },
    [offerSlugById, offers],
  );

  const visibleOffers = useMemo(
    () => (isAdmin ? offers : offers.filter((o) => o.active)),
    [isAdmin, offers],
  );
  const activeCategories = useMemo(
    () => getActiveCategories(offers, siteConfig.categoryOverrides),
    [offers, siteConfig.categoryOverrides],
  );
  const categoryLabelMap = useMemo(
    () => new Map(activeCategories.map((c) => [c.slug, c.label])),
    [activeCategories],
  );
  const visibleFaqs = useMemo(
    () => (isAdmin ? faqs : faqs.filter((f) => f.active)),
    [isAdmin, faqs],
  );

  const selectedOfferKey = route.kind === 'offer' ? route.offerKey : null;

  const selectedOffer = useMemo(() => {
    if (!selectedOfferKey) return null;
    const normalizedKey = selectedOfferKey.toLowerCase();
    const matchedId = offerIdBySlug.get(normalizedKey);
    if (matchedId) {
      return visibleOffers.find((o) => o.id === matchedId) ?? null;
    }
    return (
      visibleOffers.find(
        (o) =>
          o.id === selectedOfferKey ||
          slugifyOfferTitle(o.slug ?? '') === normalizedKey ||
          buildAutoOfferSlug(o) === normalizedKey ||
          slugifyOfferTitle(o.name) === normalizedKey,
      ) ?? null
    );
  }, [offerIdBySlug, selectedOfferKey, visibleOffers]);

  const isExpiredOffer = useMemo(() => {
    if (!selectedOfferKey || selectedOffer) return false;
    const normalizedKey = selectedOfferKey.toLowerCase();
    return offers.some(
      (o) =>
        !o.active &&
        (o.id === selectedOfferKey ||
          slugifyOfferTitle(o.slug ?? '') === normalizedKey ||
          buildAutoOfferSlug(o) === normalizedKey ||
          slugifyOfferTitle(o.name) === normalizedKey),
    );
  }, [offers, selectedOffer, selectedOfferKey]);

  const relatedOffers = useMemo(() => {
    if (!selectedOffer) return visibleOffers.slice(0, 3);
    const sameCategory = visibleOffers.filter(
      (o) =>
        o.id !== selectedOffer.id &&
        getCategorySlug(o.category) === getCategorySlug(selectedOffer.category),
    );
    const others = visibleOffers.filter(
      (o) =>
        o.id !== selectedOffer.id &&
        getCategorySlug(o.category) !== getCategorySlug(selectedOffer.category),
    );
    return [...sameCategory, ...others].slice(0, 3);
  }, [selectedOffer, visibleOffers]);

  // Normalize legacy /offers/:key or trailing slash URLs in browser bar when viewing an active offer
  useEffect(() => {
    if (!selectedOffer) return;
    const canonicalPath = getOfferPath(selectedOffer.id);
    const currentPath = window.location.pathname;
    if (currentPath !== canonicalPath) {
      window.history.replaceState({}, '', canonicalPath);
    }
  }, [getOfferPath, selectedOffer]);

  // Sync dynamic client head metadata & clean JSON-LD
  useEffect(() => {
    if (!hasLoadedContent) return;

    const origin = window.location.origin;
    const brandName = seoSettings.siteName || siteConfig.brandName || 'Reward Radar US';
    let canonicalPath = '/';
    let pageKey = 'home';
    let pageTitle = seoSettings.defaultMetaTitle?.trim() || buildHomeMetaTitle({ ...siteConfig, brandName });
    let pageDescription =
      seoSettings.defaultMetaDescription?.trim() || buildHomeMetaDescription({ ...siteConfig, brandName });
    let pageKeywords = buildSeoKeywords([], brandName);
    let ogType: 'website' | 'article' = 'website';
    let isNoIndex = false;

    if (route.kind === 'offer') {
      if (selectedOffer) {
        pageKey = `offer:${selectedOffer.id}`;
        canonicalPath = getOfferPath(selectedOffer.id);
        pageTitle = buildOfferMetaTitle(selectedOffer, brandName);
        pageDescription = buildOfferMetaDescription(selectedOffer, brandName);
        pageKeywords = buildOfferKeywordString(selectedOffer, brandName);
        ogType = 'article';
      } else {
        pageKey = '';
        canonicalPath = window.location.pathname.replace(/\/+$/, '') || '/';
        pageTitle = isExpiredOffer
          ? `Expired Offer | ${brandName}`
          : `Offer Not Found (404) | ${brandName}`;
        pageDescription = formatMetaDescription(
          `Browse active verified US online offers, free promotional offers, and online rewards USA on ${brandName}.`,
        );
        isNoIndex = true;
      }
    } else if (route.kind === 'category') {
      pageKey = `cat:${route.category.slug}`;
      const catActiveOffers = offers.filter(
        (o) => o.active && getCategorySlug(o.category) === route.category.slug,
      );
      const customCatSlug = sanitizeSeoPageSlug(seoSettings.pageOverrides?.[pageKey]?.customSlug);
      canonicalPath = `/category/${encodeURIComponent(customCatSlug || route.category.slug)}`;
      pageTitle = buildCategoryMetaTitle(route.category.label, brandName);
      pageDescription = formatMetaDescription(
        route.category.description,
        `Compare ${catActiveOffers.length} verified ${route.category.label.toLowerCase()} listings on ${brandName}.`,
      );
      pageKeywords = buildSeoKeywords([route.category.label], brandName);
      if (catActiveOffers.length === 0) {
        isNoIndex = true;
      }
    } else if (route.kind === 'about') {
      pageKey = 'about';
      const customSlug = sanitizeSeoPageSlug(seoSettings.pageOverrides?.about?.customSlug);
      canonicalPath = customSlug ? `/${customSlug}` : '/about';
      pageTitle = buildStaticPageTitle('about', brandName);
      pageDescription = formatMetaDescription(
        `Learn how ${brandName} manually verifies US reward offers, reviews partner terms, and cites official sources before publishing.`,
        'Read our independent editorial review standards.',
      );
    } else if (route.kind === 'contact') {
      pageKey = 'contact';
      const customSlug = sanitizeSeoPageSlug(seoSettings.pageOverrides?.contact?.customSlug);
      canonicalPath = customSlug ? `/${customSlug}` : '/contact';
      pageTitle = buildStaticPageTitle('contact', brandName);
      pageDescription = formatMetaDescription(
        `Contact ${brandName} to report expired offers, request listing corrections, or reach our US editorial verification desk.`,
        'Fast response for consumer inquiries and link updates.',
      );
    } else if (route.kind === 'privacy') {
      pageKey = 'privacy';
      const customSlug = sanitizeSeoPageSlug(seoSettings.pageOverrides?.privacy?.customSlug);
      canonicalPath = customSlug ? `/${customSlug}` : '/privacy-policy';
      pageTitle = buildStaticPageTitle('privacy', brandName, siteConfig.privacyPolicyLabel || 'Privacy Policy');
      pageDescription = formatMetaDescription(
        `Read the ${brandName} Privacy Policy detailing HTTPS security, data practices, and third-party external partner links.`,
        'Review how we protect US visitors browsing online offers.',
      );
    } else if (route.kind === 'terms') {
      pageKey = 'terms';
      const customSlug = sanitizeSeoPageSlug(seoSettings.pageOverrides?.terms?.customSlug);
      canonicalPath = customSlug ? `/${customSlug}` : '/terms';
      pageTitle = buildStaticPageTitle('terms', brandName, siteConfig.termsOfServiceLabel || 'Terms of Service');
      pageDescription = formatMetaDescription(
        `Review ${brandName} Terms of Service covering US 18+ eligibility disclosures, partner program disclaimers, and directory usage.`,
        'Important rules for third-party promotional rewards.',
      );
    } else if (route.kind === 'disclosures') {
      pageKey = 'disclosures';
      const customSlug = sanitizeSeoPageSlug(seoSettings.pageOverrides?.disclosures?.customSlug);
      canonicalPath = customSlug ? `/${customSlug}` : '/disclosures';
      pageTitle = buildStaticPageTitle('disclosures', brandName);
      pageDescription = formatMetaDescription(
        `Read ${brandName} Offer Disclosure, Advertising Disclosure, and independent Brand Disclaimer notices for all US promotional listings.`,
        'Transparent FTC-aligned promotional notices.',
      );
    } else if (route.kind === 'not-found') {
      pageKey = '';
      canonicalPath = window.location.pathname || '/';
      pageTitle = `Page Not Found (404) | ${brandName}`;
      pageDescription = formatMetaDescription(
        `The requested page could not be found on ${brandName}. Browse verified US rewards and offers.`,
      );
      isNoIndex = true;
    }

    const pageOverride = pageKey ? seoSettings.pageOverrides?.[pageKey] : undefined;
    if (pageOverride?.metaTitle?.trim()) {
      pageTitle = pageOverride.metaTitle.trim();
    }
    if (pageOverride?.metaDescription?.trim()) {
      pageDescription = pageOverride.metaDescription.trim();
    }
    if (typeof pageOverride?.noIndex === 'boolean') {
      isNoIndex = pageOverride.noIndex;
    }

    let canonicalUrl = `${origin}${canonicalPath}`;
    if (pageOverride?.canonicalUrl?.trim()) {
      try {
        canonicalUrl = new URL(pageOverride.canonicalUrl.trim(), origin).toString();
      } catch {
        // Keep default canonical URL
      }
    }
    document.title = pageTitle;

    const upsertMeta = (attr: 'name' | 'property', key: string, content: string) => {
      let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
      if (!content) {
        if (el) el.remove();
        return;
      }
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    let canonicalLink = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.rel = 'canonical';
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.href = canonicalUrl;

    document.head
      .querySelectorAll('link[rel="alternate"][hreflang]')
      .forEach((el) => el.remove());
    if (!isNoIndex) {
      for (const lang of ['en-us', 'x-default']) {
        const alt = document.createElement('link');
        alt.rel = 'alternate';
        alt.hreflang = lang;
        alt.href = canonicalUrl;
        document.head.appendChild(alt);
      }
    }

    const gscToken = sanitizeGoogleVerificationCode(
      seoSettings.googleSiteVerification || siteConfig.googleSiteVerification,
    );
    upsertMeta('name', 'google-site-verification', gscToken);

    const toPublicImageUrl = (rawUrl: string): string => {
      const trimmed = rawUrl.trim();
      if (!trimmed || trimmed.startsWith('data:')) return '';
      try {
        return new URL(trimmed, origin).toString();
      } catch {
        return '';
      }
    };

    const socialTitle = pageOverride?.socialTitle?.trim() || pageTitle;
    const socialImage =
      toPublicImageUrl(pageOverride?.socialImage || '') ||
      toPublicImageUrl(selectedOffer?.image || '') ||
      toPublicImageUrl(seoSettings.defaultSocialImage || '') ||
      toPublicImageUrl(siteConfig.heroImageUrl) ||
      toPublicImageUrl(siteConfig.logoUrl) ||
      toPublicImageUrl(seoSettings.faviconUrl || siteConfig.faviconUrl) ||
      `${origin}/favicon-512x512.png`;
    const socialImageAlt =
      pageOverride?.imageAlt?.trim() ||
      (selectedOffer
        ? buildOfferAltText(selectedOffer)
        : `${brandName} verified US online offers and rewards`);

    const robotsValue = isNoIndex
      ? 'noindex, follow'
      : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

    upsertMeta('name', 'robots', robotsValue);
    upsertMeta('name', 'googlebot', robotsValue);
    upsertMeta('name', 'description', pageDescription);
    upsertMeta('name', 'keywords', pageKeywords);
    upsertMeta('name', 'application-name', brandName);
    upsertMeta('property', 'og:type', ogType);
    upsertMeta('property', 'og:site_name', brandName);
    upsertMeta('property', 'og:title', socialTitle);
    upsertMeta('property', 'og:description', pageDescription);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:image', socialImage);
    upsertMeta('property', 'og:image:alt', socialImage ? socialImageAlt : '');
    const modifiedIso =
      selectedOffer?.lastVerifiedAt && /^\d{4}-\d{2}-\d{2}/.test(selectedOffer.lastVerifiedAt)
        ? selectedOffer.lastVerifiedAt.slice(0, 10)
        : '';
    upsertMeta('property', 'article:modified_time', modifiedIso);
    document.head.querySelectorAll('meta[property="article:tag"]').forEach((el) => el.remove());
    if (route.kind === 'offer' && selectedOffer) {
      for (const kw of extractOfferKeywords(selectedOffer, 6)) {
        const tagMeta = document.createElement('meta');
        tagMeta.setAttribute('property', 'article:tag');
        tagMeta.setAttribute('content', kw);
        document.head.appendChild(tagMeta);
      }
    }
    upsertMeta('name', 'twitter:card', socialImage ? 'summary_large_image' : 'summary');
    upsertMeta('name', 'twitter:title', socialTitle);
    upsertMeta('name', 'twitter:description', pageDescription);
    upsertMeta('name', 'twitter:image', socialImage);
    upsertMeta('name', 'twitter:image:alt', socialImage ? socialImageAlt : '');

    const schemaCfg = seoSettings.schema;
    const schemaEnabled = schemaCfg?.enabled !== false;
    const schemaOrigin = schemaCfg?.siteUrl?.trim() || origin;
    const orgName = schemaCfg?.orgName?.trim() || brandName;
    const orgType = schemaCfg?.orgType || 'Organization';
    const logoAbsolute = toPublicImageUrl(
      schemaCfg?.logoUrl || siteConfig.logoUrl || seoSettings.faviconUrl || siteConfig.faviconUrl,
    );
    const contactEmail = schemaCfg?.contactEmail?.trim() || siteConfig.contactEmail;
    const contactType = schemaCfg?.contactType?.trim() || 'editorial support';
    const areaServed = schemaCfg?.areaServed?.trim() || 'US';
    const fallbackAltNames = /reward\s*radar/i.test(brandName)
      ? ['Reward Radar', 'Reward Radar US', `${brandName} Online Offers`]
      : [brandName, `${brandName} Online Offers`];
    const altNames =
      Array.isArray(schemaCfg?.alternateNames) && schemaCfg.alternateNames.length > 0
        ? schemaCfg.alternateNames
        : fallbackAltNames;
    const orgId = `${schemaOrigin}/#organization`;
    const websiteId = `${schemaOrigin}/#website`;
    const orgNode: Record<string, unknown> = {
      '@type': orgType,
      '@id': orgId,
      name: orgName,
      alternateName: altNames,
      url: `${schemaOrigin}/`,
      areaServed,
      ...(schemaCfg?.description?.trim() ? { description: schemaCfg.description.trim() } : {}),
      ...(Array.isArray(schemaCfg?.sameAs) && schemaCfg.sameAs.length > 0
        ? { sameAs: schemaCfg.sameAs }
        : {}),
      ...(logoAbsolute ? { logo: { '@type': 'ImageObject', url: logoAbsolute } } : {}),
      ...(contactEmail
        ? {
            contactPoint: {
              '@type': 'ContactPoint',
              contactType,
              email: contactEmail,
              areaServed,
            },
          }
        : {}),
    };

    const graph: Array<Record<string, unknown>> = [
      {
        '@type': 'WebSite',
        '@id': websiteId,
        name: orgName,
        alternateName: altNames,
        url: `${schemaOrigin}/`,
        publisher: { '@id': orgId },
        keywords: buildSeoKeywords([], brandName),
        description:
          schemaCfg?.description?.trim() ||
          seoSettings.defaultMetaDescription?.trim() ||
          buildHomeMetaDescription(siteConfig),
        inLanguage: 'en-US',
      },
      orgNode,
    ];

    if (route.kind === 'offer' && selectedOffer) {
      const catSlug = getCategorySlug(selectedOffer.category);
      const offerImageAbsolute = toPublicImageUrl(selectedOffer.image);
      const offerAltText = buildOfferAltText(selectedOffer);
      const offerSteps = buildOfferStepItems(selectedOffer);
      const customOfferFaqs = parseCustomOfferFaqs(
        siteConfig.offerLandingOverrides?.[selectedOffer.id]?.customFaqs,
      );
      const offerFaqs =
        customOfferFaqs.length > 0 ? customOfferFaqs : buildOfferFaqs(selectedOffer, brandName);
      const offerKeywords = extractOfferKeywords(selectedOffer, 12);
      const combinedOfferDescription =
        selectedOffer.details && selectedOffer.details.trim() !== (selectedOffer.desc || '').trim()
          ? `${selectedOffer.desc} ${selectedOffer.details}`.replace(/\s+/g, ' ').trim()
          : selectedOffer.desc || selectedOffer.details;
      graph.push({
        '@type': 'BreadcrumbList',
        '@id': `${canonicalUrl}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: brandName, item: `${origin}/` },
          {
            '@type': 'ListItem',
            position: 2,
            name: selectedOffer.category,
            item: `${origin}/category/${encodeURIComponent(catSlug)}`,
          },
          { '@type': 'ListItem', position: 3, name: selectedOffer.name, item: canonicalUrl },
        ],
      });
      graph.push({
        '@type': 'WebPage',
        '@id': `${canonicalUrl}#webpage`,
        name: pageTitle,
        headline: selectedOffer.name,
        ...(selectedOffer.desc ? { alternativeHeadline: selectedOffer.desc } : {}),
        description: pageDescription,
        url: canonicalUrl,
        isPartOf: { '@id': websiteId },
        breadcrumb: { '@id': `${canonicalUrl}#breadcrumb` },
        publisher: { '@id': orgId },
        inLanguage: 'en-US',
        keywords: pageKeywords,
        about: [
          { '@type': 'Thing', name: selectedOffer.name },
          { '@type': 'Brand', name: selectedOffer.brand },
          { '@type': 'Thing', name: selectedOffer.category },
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
          name: selectedOffer.name,
          alternateName: offerKeywords.slice(1, 5),
          category: selectedOffer.category,
          price: '0',
          priceCurrency: 'USD',
          description: combinedOfferDescription,
          availability: selectedOffer.active
            ? 'https://schema.org/InStock'
            : 'https://schema.org/OutOfStock',
          areaServed: 'US',
          eligibleRegion: {
            '@type': 'Country',
            name: 'US',
          },
          ...(offerImageAbsolute ? { image: offerImageAbsolute } : {}),
          url: canonicalUrl,
          offeredBy: {
            '@type': 'Organization',
            name: selectedOffer.brand,
          },
        },
      });
      graph.push({
        '@type': 'HowTo',
        name: `How to Claim ${selectedOffer.name} (${selectedOffer.amount})`,
        description: selectedOffer.desc
          ? `${selectedOffer.desc} Follow these verified steps to participate in the ${selectedOffer.name} promotional offer for US residents 18+.`
          : `Step-by-step guide to checking eligibility and participating in the ${selectedOffer.name} promotional offer for US residents 18+.`,
        inLanguage: 'en-US',
        ...(offerImageAbsolute ? { image: offerImageAbsolute } : {}),
        step: offerSteps.map((step, idx) => ({
          '@type': 'HowToStep',
          position: idx + 1,
          name: step.title,
          text: step.description,
          url: `${canonicalUrl}#step-${idx + 1}`,
        })),
      });
      graph.push({
        '@type': 'FAQPage',
        mainEntity: offerFaqs.map((faq) => ({
          '@type': 'Question',
          name: faq.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: faq.answer,
          },
        })),
      });
    } else if (route.kind === 'category') {
      const catOffers = visibleOffers.filter(
        (o) => getCategorySlug(o.category) === route.category.slug,
      );
      graph.push({
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: brandName, item: `${origin}/` },
          { '@type': 'ListItem', position: 2, name: route.category.label, item: canonicalUrl },
        ],
      });
      graph.push({
        '@type': 'ItemList',
        name: route.category.label,
        itemListElement: catOffers.map((item, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: `${item.name} (${item.amount})`,
          url: `${origin}${getOfferPath(item.id)}`,
        })),
      });
    } else if (route.kind === 'home') {
      graph.push({
        '@type': 'CollectionPage',
        name: pageTitle,
        description: pageDescription,
        url: `${origin}/`,
        inLanguage: 'en-US',
        keywords: pageKeywords,
      });
      if (visibleOffers.length > 0) {
        graph.push({
          '@type': 'ItemList',
          name: siteConfig.offersHeading || 'Current Verified Offers',
          itemListElement: visibleOffers.slice(0, 20).map((item, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: `${item.name} (${item.amount})`,
            url: `${origin}${getOfferPath(item.id)}`,
          })),
        });
      }
      if (visibleFaqs.length > 0) {
        graph.push({
          '@type': 'FAQPage',
          mainEntity: visibleFaqs.map((faq) => ({
            '@type': 'Question',
            name: faq.question,
            acceptedAnswer: {
              '@type': 'Answer',
              text: faq.answer,
            },
          })),
        });
      }
    }

    if (schemaEnabled && schemaCfg?.customJsonLd?.trim()) {
      try {
        const parsed = JSON.parse(schemaCfg.customJsonLd) as unknown;
        const nodes = Array.isArray(parsed) ? parsed : [parsed];
        for (const node of nodes) {
          if (node && typeof node === 'object' && !Array.isArray(node)) {
            const copy = { ...(node as Record<string, unknown>) };
            delete copy['@context'];
            graph.push(copy);
          }
        }
      } catch {
        // Ignore invalid custom JSON-LD on client
      }
    }

    let jsonLdScript = document.getElementById('seo-jsonld') as HTMLScriptElement | null;
    if (!schemaEnabled) {
      if (jsonLdScript) jsonLdScript.remove();
    } else {
      if (!jsonLdScript) {
        jsonLdScript = document.createElement('script');
        jsonLdScript.id = 'seo-jsonld';
        jsonLdScript.type = 'application/ld+json';
        document.head.appendChild(jsonLdScript);
      }
      jsonLdScript.textContent = JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': graph,
      });
    }
  }, [
    getOfferPath,
    hasLoadedContent,
    isExpiredOffer,
    offers,
    route,
    selectedOffer,
    seoSettings,
    siteConfig,
    visibleFaqs,
    visibleOffers,
  ]);

  useEffect(() => {
    if (!hasLoadedContent) return;
    const customFavicon = (seoSettings.faviconUrl || siteConfig.faviconUrl).trim();
    const existingCustomLinks = document.head.querySelectorAll('link[data-custom-favicon="true"]');

    if (!customFavicon) {
      if (existingCustomLinks.length === 0) {
        return;
      }
      document.head
        .querySelectorAll('link[rel="icon"], link[rel="alternate icon"], link[rel="shortcut icon"], link[rel="apple-touch-icon"]')
        .forEach((el) => el.remove());

      const manifestEl = document.head.querySelector('link[rel="manifest"]');
      const insertDefaultLink = (attrs: { rel: string; href: string; type?: string; sizes?: string }) => {
        const link = document.createElement('link');
        link.rel = attrs.rel;
        if (attrs.type) link.type = attrs.type;
        if (attrs.sizes) link.setAttribute('sizes', attrs.sizes);
        link.href = attrs.href;
        if (manifestEl && manifestEl.parentNode === document.head) {
          document.head.insertBefore(link, manifestEl);
        } else {
          document.head.appendChild(link);
        }
      };

      insertDefaultLink({ rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml', sizes: 'any' });
      insertDefaultLink({ rel: 'icon', href: '/favicon-48x48.png', type: 'image/png', sizes: '48x48' });
      insertDefaultLink({ rel: 'icon', href: '/favicon.ico', sizes: '16x16 32x32 48x48' });
      insertDefaultLink({ rel: 'apple-touch-icon', href: '/apple-touch-icon.png', sizes: '180x180' });
      return;
    }

    document.head
      .querySelectorAll('link[rel="icon"], link[rel="alternate icon"], link[rel="shortcut icon"], link[rel="apple-touch-icon"]')
      .forEach((el) => el.remove());

    const manifestEl = document.head.querySelector('link[rel="manifest"]');
    const insertIconLink = (attrs: { rel: string; href: string; type?: string; sizes?: string }) => {
      const link = document.createElement('link');
      link.rel = attrs.rel;
      if (attrs.type) link.type = attrs.type;
      if (attrs.sizes) link.setAttribute('sizes', attrs.sizes);
      link.setAttribute('data-custom-favicon', 'true');
      link.href = attrs.href;
      if (manifestEl && manifestEl.parentNode === document.head) {
        document.head.insertBefore(link, manifestEl);
      } else {
        document.head.appendChild(link);
      }
    };

    const lower = customFavicon.toLowerCase();
    let inferredType: string | undefined;
    if (lower.startsWith('data:image/')) {
      const match = lower.match(/^data:(image\/[a-z0-9.+-]+);/i);
      inferredType = match?.[1];
    } else if (/\.svg(\?|#|$)/i.test(lower)) {
      inferredType = 'image/svg+xml';
    } else if (/\.png(\?|#|$)/i.test(lower)) {
      inferredType = 'image/png';
    } else if (/\.ico(\?|#|$)/i.test(lower)) {
      inferredType = 'image/x-icon';
    } else if (/\.webp(\?|#|$)/i.test(lower)) {
      inferredType = 'image/webp';
    } else if (/\.jpe?g(\?|#|$)/i.test(lower)) {
      inferredType = 'image/jpeg';
    }
    if (inferredType === 'image/svg+xml') {
      insertIconLink({ rel: 'icon', href: customFavicon, type: inferredType, sizes: 'any' });
      insertIconLink({ rel: 'shortcut icon', href: '/favicon.ico' });
      insertIconLink({ rel: 'apple-touch-icon', href: '/apple-touch-icon.png', sizes: '180x180' });
    } else if (inferredType === 'image/x-icon' || inferredType === 'image/vnd.microsoft.icon') {
      insertIconLink({ rel: 'icon', href: customFavicon, type: inferredType, sizes: '16x16 32x32 48x48' });
      insertIconLink({ rel: 'shortcut icon', href: customFavicon, type: inferredType });
      insertIconLink({ rel: 'apple-touch-icon', href: '/apple-touch-icon.png', sizes: '180x180' });
    } else {
      insertIconLink({ rel: 'icon', href: customFavicon, type: inferredType, sizes: '192x192' });
      insertIconLink({ rel: 'icon', href: '/favicon-48x48.png', type: inferredType, sizes: '48x48' });
      insertIconLink({ rel: 'shortcut icon', href: '/favicon.ico' });
      insertIconLink({ rel: 'apple-touch-icon', href: '/apple-touch-icon.png', sizes: '180x180' });
    }
  }, [hasLoadedContent, seoSettings.faviconUrl, siteConfig.faviconUrl]);

  const navigateToPath = useCallback((target: string) => {
    const [pathPart, hashPart] = target.split('#');
    const cleanPath = pathPart || '/';
    const fullTarget = hashPart ? `${cleanPath}#${hashPart}` : cleanPath;

    if (`${window.location.pathname}${window.location.hash}` !== fullTarget) {
      window.history.pushState({}, '', fullTarget);
    }
    setRoute(parseAppRoute(cleanPath, seoSettings, siteConfig.categoryOverrides));

    if (hashPart) {
      setTimeout(() => {
        const el = document.getElementById(hashPart);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' });
        }
      }, 40);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [seoSettings, siteConfig.categoryOverrides]);

  const navigateToOffer = useCallback(
    (offerId: string) => {
      const targetPath = getOfferPath(offerId);
      if (window.location.pathname !== targetPath) {
        window.history.pushState({}, '', targetPath);
      }
      setRoute({ kind: 'offer', offerKey: offerSlugById.get(offerId) ?? offerId });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [getOfferPath, offerSlugById],
  );

  const openEditor = (
    tab: AdminTab,
    offerId: string | null = null,
    landingSection: LandingCopySectionKey | null = null,
  ) => {
    setAdminTab(tab);
    setEditingOfferId(offerId);
    setLandingSectionFocus(landingSection);
    setAdminDrawerOpen(true);
  };

  const handleHeaderAction = () => {
    if (isAdmin) {
      openEditor('offers', null);
    } else {
      setLoginModalOpen(true);
    }
  };

  const renderBrandWordmark = () => {
    const accent = siteConfig.brandAccent.trim();
    if (!accent || !siteConfig.brandName.toLowerCase().includes(accent.toLowerCase())) {
      return <span>{siteConfig.brandName}</span>;
    }
    const idx = siteConfig.brandName.toLowerCase().indexOf(accent.toLowerCase());
    const before = siteConfig.brandName.slice(0, idx);
    const match = siteConfig.brandName.slice(idx, idx + accent.length);
    const after = siteConfig.brandName.slice(idx + accent.length);
    return (
      <>
        {before}
        <span className="text-brand-red">{match}</span>
        {after}
      </>
    );
  };

  const renderAboutHeading = () => {
    const text = siteConfig.aboutHeading || '';
    if (text === 'Why Americans Trust Reward Radar.') {
      return (
        <>
          Why Americans Trust <br />
          <span className="text-brand-red">Reward Radar.</span>
        </>
      );
    }
    const accent = siteConfig.brandAccent.trim();
    if (accent) {
      const idx = text.toLowerCase().indexOf(accent.toLowerCase());
      if (idx >= 0) {
        return (
          <>
            {text.slice(0, idx)}
            <span className="text-brand-red">{text.slice(idx, idx + accent.length)}</span>
            {text.slice(idx + accent.length)}
          </>
        );
      }
    }
    return text;
  };

  if (!hasLoadedContent) {
    return (
      <div className="min-h-screen bg-[#F3F4F6] text-slate-900 flex items-center justify-center p-6">
        {contentError ? (
          <div className="max-w-md w-full bg-white rounded-3xl p-8 shadow-xl border border-slate-200 text-center space-y-4">
            <h1 className="text-lg font-bold text-slate-900">Unable to load site content</h1>
            <p className="text-sm text-slate-600">{contentError}</p>
            <button
              type="button"
              onClick={() => void refreshAll()}
              className="px-5 py-2.5 bg-brand-blue text-white text-xs font-bold rounded-xl hover:bg-brand-red transition-colors"
            >
              Retry
            </button>
          </div>
        ) : (
          <div
            className="w-8 h-8 border-4 border-slate-300 border-t-brand-blue rounded-full animate-spin"
            aria-label="Loading"
          />
        )}
      </div>
    );
  }

  return (
    <div className="bg-[#F3F4F6] text-slate-900 selection:bg-red-100 overflow-x-hidden pt-0 min-h-screen flex flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:px-4 focus:py-2 focus:bg-brand-blue focus:text-white focus:rounded-lg focus:text-xs focus:font-semibold"
      >
        {siteCopy.skipToContentLabel}
      </a>
      {/* Navigation — Focused standalone landing bar on Single Offer view */}
      {route.kind === 'offer' && selectedOffer ? (
        <header className="bg-white/95 backdrop-blur-md sticky top-0 z-50 border-b border-slate-200/90">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3 sm:gap-6 lg:gap-8">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigateToPath('/');
              }}
              className="inline-flex items-center gap-2 min-w-0 hover:opacity-85 transition-opacity"
            >
              {siteConfig.logoUrl && !logoImgFailed ? (
                <img
                  src={siteConfig.logoUrl}
                  alt={`${siteConfig.brandName} Logo`}
                  width={28}
                  height={28}
                  decoding="async"
                  onError={() => setLogoImgFailed(true)}
                  className="h-6 w-6 sm:h-7 sm:w-7 rounded-md object-cover bg-white shadow-[1px_2px_6px_rgba(15,23,42,0.16)] shrink-0"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="h-6 w-6 sm:h-7 sm:w-7 rounded-md bg-gradient-to-br from-brand-blue to-slate-900 text-white flex items-center justify-center shadow-[1px_2px_6px_rgba(15,23,42,0.2)] shrink-0">
                  <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </div>
              )}
              <span className="font-display text-base sm:text-lg font-black tracking-tight text-brand-blue whitespace-nowrap truncate leading-none">
                {renderBrandWordmark()}
              </span>
            </a>

            <nav
              aria-label="Offer page navigation"
              className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
            >
              <a
                href="#overview"
                className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
              >
                {landingCopy.navOverview}
              </a>
              <a
                href="#how-it-works"
                className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
              >
                {landingCopy.navHowToClaim}
              </a>
              <a
                href="#eligibility"
                className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
              >
                {landingCopy.navEligibility}
              </a>
              <a
                href="#faq"
                className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
              >
                {landingCopy.navFaq}
              </a>
            </nav>

            <a
              href={selectedOffer.url}
              target="_blank"
              rel="noopener noreferrer sponsored"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-brand-red text-white text-xs font-semibold rounded-lg hover:bg-[#9E0827] transition-colors whitespace-nowrap shrink-0 max-w-[180px] sm:max-w-none"
            >
              <span className="truncate">
                {selectedOffer.buttonText?.trim() || `Claim ${selectedOffer.amount}`}
              </span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </a>
          </div>
        </header>
      ) : (
        <header className="bg-white sticky top-0 z-50 border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-3 sm:px-4 min-h-14 sm:min-h-20 py-1.5 sm:py-2 flex items-center justify-between gap-2 sm:gap-4">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigateToPath('/');
              }}
              className="flex items-center gap-2.5 sm:gap-3.5 min-w-0"
            >
              {siteConfig.logoUrl && !logoImgFailed ? (
                <img
                  src={siteConfig.logoUrl}
                  alt={`${siteConfig.brandName} Logo`}
                  width={40}
                  height={40}
                  decoding="async"
                  onError={() => setLogoImgFailed(true)}
                  className="h-8 w-8 sm:h-10 sm:w-10 rounded-xl object-cover bg-white shadow-[2px_3px_8px_rgba(15,23,42,0.2)] shrink-0"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="h-8 w-8 sm:h-10 sm:w-10 rounded-xl bg-gradient-to-br from-brand-blue to-slate-900 text-white flex items-center justify-center shadow-[2px_3px_8px_rgba(15,23,42,0.24)] shrink-0">
                  <ShieldCheck className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
              )}
              <div className="min-w-0">
                <span className="font-display block text-[19px] sm:text-xl md:text-2xl font-black tracking-tight text-brand-blue leading-tight break-words">
                  {renderBrandWordmark()}
                </span>
                <span className="hidden sm:block text-[10px] font-semibold text-slate-500 tracking-[0.14em] uppercase leading-tight truncate">
                  {siteConfig.brandTagline}
                </span>
              </div>
            </a>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={handleHeaderAction}
                className="px-2.5 sm:px-4 py-2 sm:py-2.5 bg-brand-blue text-white text-[11px] sm:text-xs font-bold rounded-xl hover:bg-brand-red transition-colors inline-flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0 shadow-sm"
              >
                {isAdmin ? (
                  <>
                    <Settings2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    <span>{siteCopy.headerCustomizeLabel}</span>
                  </>
                ) : user ? (
                  <>
                    <UserIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    <span>{siteCopy.headerAccountLabel}</span>
                  </>
                ) : (
                  <>
                    <UserIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    <span>{siteCopy.headerSignInLabel}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </header>
      )}

      <main id="main-content" className="flex-1">
        {route.kind === 'offer' || route.kind === 'not-found' ? (
          <OfferDetailPage
            offer={route.kind === 'offer' ? selectedOffer : null}
            relatedOffers={relatedOffers}
            categories={activeCategories}
            siteConfig={siteConfig}
            loading={loadingData}
            isAdmin={isAdmin}
            isExpired={isExpiredOffer}
            getOfferPath={getOfferPath}
            onNavigatePath={navigateToPath}
            onSelectOffer={navigateToOffer}
            onEditOffer={(offerId) => openEditor('offers', offerId)}
            onEditLandingCopy={(section) => openEditor('landing', null, section ?? 'banner')}
          />
        ) : route.kind === 'category' ? (
          <CategoryPage
            category={route.category}
            offers={visibleOffers.filter(
              (o) => getCategorySlug(o.category) === route.category.slug,
            )}
            siteConfig={siteConfig}
            categories={activeCategories}
            getOfferPath={getOfferPath}
            getCategoryPath={getCategoryPath}
            resolvePagePath={resolvePagePath}
            onNavigatePath={navigateToPath}
            onSelectOffer={navigateToOffer}
          />
        ) : route.kind === 'about' ? (
          <AboutPage
            siteConfig={siteConfig}
            resolvePagePath={resolvePagePath}
            onNavigatePath={navigateToPath}
          />
        ) : route.kind === 'contact' ? (
          <ContactPage
            siteConfig={siteConfig}
            resolvePagePath={resolvePagePath}
            onNavigatePath={navigateToPath}
          />
        ) : route.kind === 'privacy' ? (
          <LegalPage
            mode="privacy"
            siteConfig={siteConfig}
            resolvePagePath={resolvePagePath}
            onNavigatePath={navigateToPath}
          />
        ) : route.kind === 'terms' ? (
          <LegalPage
            mode="terms"
            siteConfig={siteConfig}
            resolvePagePath={resolvePagePath}
            onNavigatePath={navigateToPath}
          />
        ) : route.kind === 'disclosures' ? (
          <DisclosuresPage
            siteConfig={siteConfig}
            resolvePagePath={resolvePagePath}
            onNavigatePath={navigateToPath}
          />
        ) : (
          <>
            {/* Hero Section (Strict single H1 for Home) */}
            <section
              className={`relative pt-8 md:pt-10 ${
                siteConfig.heroImageUrl && !heroImgFailed ? 'pb-6 md:pb-8' : 'pb-4 md:pb-6'
              } px-4 overflow-hidden`}
            >
              <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-b from-brand-blue/5 to-transparent -z-10" />
              <div className="max-w-4xl mx-auto text-center space-y-4">
                {(siteConfig.heroEyebrow.trim() || isAdmin) && (
                  <div className="inline-flex items-center justify-center gap-1.5 flex-wrap max-w-full">
                    {siteConfig.heroEyebrow.trim() ? (
                      <span className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-1.5 rounded-full bg-red-100 text-brand-red font-bold text-[11px] sm:text-xs uppercase tracking-wider sm:tracking-widest border border-red-200 leading-snug">
                        <Star className="w-3 h-3 fill-brand-red shrink-0" />
                        <span>{siteConfig.heroEyebrow}</span>
                      </span>
                    ) : null}
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => openEditor('hero')}
                        title="Edit top badge text"
                        aria-label="Edit top badge text"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white border border-slate-200 text-[11px] font-semibold text-slate-700 hover:text-brand-blue hover:border-brand-blue transition-colors"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>{siteConfig.heroEyebrow.trim() ? 'Edit' : 'Add badge'}</span>
                      </button>
                    )}
                  </div>
                )}
                <h1 className="font-display text-4xl md:text-6xl lg:text-[4.5rem] font-black text-slate-950 leading-[1.04] tracking-[-0.028em] [text-wrap:balance]">
                  {siteConfig.heroTitleLine1} <br />
                  <span className="animate-shimmer">{siteConfig.heroTitleLine2}</span>
                </h1>
                <p className="text-lg md:text-xl text-slate-600 max-w-2xl mx-auto leading-relaxed">
                  {siteConfig.heroSubtitle}
                </p>

                {isAdmin && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => openEditor('hero')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-bold text-brand-blue hover:bg-slate-50 shadow-xs"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Edit Hero Text
                    </button>
                  </div>
                )}
              </div>

              {siteConfig.heroImageUrl && !heroImgFailed && (
                <div className="max-w-5xl mx-auto mt-6">
                  <a
                    href="/#offers"
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToPath('/#offers');
                    }}
                    className="block rounded-2xl md:rounded-[2rem] overflow-hidden shadow-2xl shadow-slate-300/60 border border-slate-200/80 aspect-[16/9]"
                  >
                    <img
                      src={siteConfig.heroImageUrl}
                      alt={applySiteCopyTemplate(siteCopy.heroImageAltTemplate, {
                        site: displayBrandName,
                      })}
                      width={1280}
                      height={720}
                      loading="eager"
                      decoding="async"
                      fetchPriority="high"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="w-full h-full object-cover block"
                    />
                  </a>
                </div>
              )}
            </section>

            {/* Offers Grid */}
            <section id="offers" className="max-w-7xl mx-auto px-4 pt-6 pb-14 md:pt-8 md:pb-16">
              <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 gap-4">
                <div>
                  <h2 className="font-display text-xl sm:text-2xl md:text-3xl font-black text-brand-blue flex items-center gap-2 sm:gap-3 leading-snug tracking-tight">
                    <Gift className="w-5 h-5 sm:w-6 sm:h-6 md:w-7 md:h-7 text-brand-red shrink-0" aria-hidden="true" />
                    <span>{siteConfig.offersHeading}</span>
                  </h2>
                  <p className="text-xs sm:text-sm md:text-base text-slate-600 font-medium mt-1.5">
                    {siteConfig.offersSubheading}
                  </p>
                </div>
                {isAdmin && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditor('offers', null)}
                      className="px-4 py-2 bg-brand-blue text-white text-xs font-bold rounded-xl hover:bg-brand-red transition-colors inline-flex items-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" /> ADD OFFER
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditor('sections')}
                      className="px-3.5 py-2 bg-white border border-slate-200 text-slate-700 text-xs font-bold rounded-xl hover:bg-slate-50"
                    >
                      EDIT SECTIONS
                    </button>
                  </div>
                )}
              </div>

              {/* SEO Category Internal Navigation (only categories with active offers) */}
              {activeCategories.length > 0 && (
                <nav aria-label="Offer Categories" className="flex flex-wrap items-center gap-2 mb-10">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 mr-1 inline-flex items-center gap-1">
                    <Tag className="w-3.5 h-3.5" /> {siteCopy.categoriesLabel}
                  </span>
                  {activeCategories.map((cat) => {
                    const catPath = getCategoryPath(cat.slug);
                    return (
                      <a
                        key={cat.slug}
                        href={catPath}
                        onClick={(e) => {
                          e.preventDefault();
                          navigateToPath(catPath);
                        }}
                        className="px-3.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:border-brand-blue hover:text-brand-blue transition-colors"
                      >
                        {cat.label}
                      </a>
                    );
                  })}
                </nav>
              )}

              {visibleOffers.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                  {visibleOffers.map((offer, idx) => {
                    const offerPath = getOfferPath(offer.id);
                    const offerCatSlug = getCategorySlug(offer.category);
                    const categoryPath = getCategoryPath(offerCatSlug);
                    const displayOfferCategory = categoryLabelMap.get(offerCatSlug) || offer.category;
                    const { preview, truncated } = getShortDescription(offer.desc, 14);
                    return (
                      <article
                        key={offer.id}
                        className={`group bg-white rounded-[2.5rem] overflow-hidden shadow-xl shadow-slate-200/50 border border-slate-100 flex flex-col h-full hover:-translate-y-1.5 transition-all duration-300 ${
                          !offer.active ? 'opacity-65' : ''
                        }`}
                      >
                        <a
                          href={offerPath}
                          onClick={(e) => {
                            e.preventDefault();
                            navigateToOffer(offer.id);
                          }}
                          className="block focus:outline-none"
                        >
                          <OfferVisual
                            image={offer.image}
                            brand={offer.brand}
                            amount={offer.amount}
                            color={offer.color}
                            name={offer.name}
                            category={displayOfferCategory}
                            badgeText={offer.badgeText}
                            priority={idx === 0 && !(siteConfig.heroImageUrl && !heroImgFailed)}
                            aspectRatio={
                              landingCopy.syncCardAspect ? landingCopy.bannerAspect : '16/9'
                            }
                            fitMode={landingCopy.syncCardAspect ? landingCopy.bannerFit : 'cover'}
                            focusPosition={
                              landingCopy.syncCardAspect ? landingCopy.bannerPosition : 'center'
                            }
                          />
                        </a>
                        <div className="p-8 flex-grow flex flex-col justify-between space-y-6">
                          <div>
                            <div className="flex items-center justify-between gap-2 mb-2.5">
                              <a
                                href={categoryPath}
                                onClick={(e) => {
                                  e.preventDefault();
                                  navigateToPath(categoryPath);
                                }}
                                className="text-[11px] font-bold uppercase tracking-wider text-brand-blue hover:underline"
                              >
                                {displayOfferCategory}
                              </a>
                              <span className="text-xs font-black text-brand-red">{offer.amount}</span>
                            </div>
                            <a
                              href={offerPath}
                              onClick={(e) => {
                                e.preventDefault();
                                navigateToOffer(offer.id);
                              }}
                              className="block focus:outline-none"
                            >
                              <div className="flex items-center justify-between gap-2 mb-2">
                                <h3 className="text-xl font-bold text-slate-800 group-hover:text-brand-blue transition-colors">
                                  {offer.name}
                                </h3>
                                {!offer.active && (
                                  <span className="text-[10px] font-black uppercase text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                                    {siteCopy.offerCardHiddenLabel}
                                  </span>
                                )}
                              </div>
                              <p className="text-slate-600 text-sm leading-relaxed">
                                {preview}
                                {truncated ? '...' : ''}
                              </p>
                            </a>
                          </div>
                          <div className="space-y-4">
                            <div className="flex items-center justify-between text-xs font-bold text-slate-500 pt-2 border-t border-slate-100">
                              <span>{offer.brand}</span>
                              <a
                                href={offerPath}
                                onClick={(e) => {
                                  e.preventDefault();
                                  navigateToOffer(offer.id);
                                }}
                                className="text-brand-blue hover:underline"
                              >
                                {siteCopy.offerCardDetailsLabel}
                              </a>
                            </div>
                            <div className="flex items-center gap-2">
                              <a
                                href={offer.url}
                                target="_blank"
                                rel="noopener noreferrer sponsored"
                                className="flex-1 flex items-center justify-center gap-2 py-4 bg-brand-blue text-white rounded-2xl font-black tracking-wide shadow-lg hover:bg-brand-red transition-all"
                              >
                                {offer.buttonText?.trim() || siteCopy.offerCardCtaFallback}{' '}
                                <ArrowRight className="w-5 h-5" />
                              </a>
                              {isAdmin && (
                                <button
                                  type="button"
                                  onClick={() => openEditor('offers', offer.id)}
                                  className="px-4 py-4 bg-slate-100 text-slate-700 rounded-2xl text-xs font-black hover:bg-slate-200 transition-colors"
                                >
                                  EDIT
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center max-w-2xl mx-auto space-y-4">
                  <p className="text-base font-bold text-slate-800">
                    {siteCopy.emptyOffersHeading}
                  </p>
                  <p className="text-sm text-slate-500">{siteCopy.emptyOffersMessage}</p>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => openEditor('offers', null)}
                      className="px-5 py-2.5 bg-brand-blue text-white text-xs font-bold rounded-xl hover:bg-brand-red transition-colors inline-flex items-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" /> ADD FIRST OFFER
                    </button>
                  )}
                </div>
              )}
            </section>

            {/* Editorial Trust & Verification Section */}
            <section id="about" className="bg-brand-blue py-20 text-white overflow-hidden relative">
              <div className="max-w-5xl mx-auto px-4 relative z-10 space-y-10 text-center">
                <div className="space-y-4">
                  <h2 className="font-display text-3xl md:text-5xl font-black leading-tight tracking-tight">
                    {renderAboutHeading()}
                  </h2>
                  <p className="text-white/80 max-w-2xl mx-auto text-base md:text-lg">
                    {siteConfig.aboutSubheading}
                  </p>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => openEditor('sections')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 border border-white/20 text-xs font-bold text-white hover:bg-white/20"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Edit Editorial Section
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 text-left">
                  <div className="flex gap-4 p-6 bg-white/5 rounded-3xl border border-white/10 backdrop-blur-sm">
                    <div className="flex-shrink-0 w-12 h-12 bg-white/10 rounded-xl flex items-center justify-center border border-white/20">
                      <ShieldCheck className="w-6 h-6 text-emerald-300" />
                    </div>
                    <div>
                      <h3 className="text-xl font-bold mb-1">{siteConfig.aboutFeature1Title}</h3>
                      <p className="text-white/75 text-sm leading-relaxed">
                        {siteConfig.aboutFeature1Desc}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-4 p-6 bg-white/5 rounded-3xl border border-white/10 backdrop-blur-sm">
                    <div className="flex-shrink-0 w-12 h-12 bg-white/10 rounded-xl flex items-center justify-center border border-white/20">
                      <Zap className="w-6 h-6 text-yellow-400" />
                    </div>
                    <div>
                      <h3 className="text-xl font-bold mb-1">{siteConfig.aboutFeature2Title}</h3>
                      <p className="text-white/75 text-sm leading-relaxed">
                        {siteConfig.aboutFeature2Desc}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="bg-white/5 border border-white/15 rounded-3xl p-6 max-w-3xl mx-auto text-sm text-white/85 space-y-3">
                  <div className="font-bold text-white">
                    {siteConfig.editorialName} — {siteConfig.editorialRole}
                  </div>
                  <p className="text-white/75 leading-relaxed">{siteConfig.editorialNote}</p>
                  <p className="text-white/70 text-xs leading-relaxed">
                    {applySiteCopyTemplate(siteCopy.aboutSeoParagraph, {
                      site: displayBrandName,
                    })}
                  </p>
                  <div className="flex flex-wrap justify-center gap-4 pt-1 text-xs font-bold">
                    <a
                      href={resolvePagePath('about', '/about')}
                      onClick={(e) => {
                        e.preventDefault();
                        navigateToPath(resolvePagePath('about', '/about'));
                      }}
                      className="underline text-white hover:text-red-200"
                    >
                      {siteCopy.aboutPolicyLinkLabel}
                    </a>
                    <a
                      href={resolvePagePath('contact', '/contact')}
                      onClick={(e) => {
                        e.preventDefault();
                        navigateToPath(resolvePagePath('contact', '/contact'));
                      }}
                      className="underline text-white hover:text-red-200"
                    >
                      {siteCopy.aboutContactLinkLabel}
                    </a>
                  </div>
                </div>
              </div>
            </section>

            {/* FAQ Section */}
            <section className="max-w-4xl mx-auto px-4 py-20 cv-auto">
              <div className="flex flex-col items-center mb-12 gap-3">
                <h2 className="font-display text-3xl font-black text-center text-slate-900 tracking-tight">
                  {siteConfig.faqHeading}
                </h2>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => openEditor('faqs')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-bold text-brand-blue hover:bg-slate-50"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit FAQs
                  </button>
                )}
              </div>
              <div className="space-y-4">
                {visibleFaqs.map((faq) => (
                  <details
                    key={faq.id}
                    className="group bg-white rounded-2xl border border-slate-200 overflow-hidden cursor-pointer"
                  >
                    <summary className="flex items-center justify-between p-6 font-bold text-slate-800 focus:outline-none list-none">
                      <h3 className="text-base font-bold text-slate-800 m-0">{faq.question}</h3>
                      <span className="group-open:rotate-180 transition-transform duration-300 shrink-0 ml-4">
                        <ChevronDown className="w-5 h-5" aria-hidden="true" />
                      </span>
                    </summary>
                    <div className="px-6 pb-6 text-slate-600 text-sm leading-relaxed">
                      {faq.answer}
                    </div>
                  </details>
                ))}
              </div>
            </section>
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-slate-900 text-white pt-16 pb-10 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-12 mb-16">
            <div className="md:col-span-2 space-y-5">
              <div className="flex items-center gap-3">
                {siteConfig.footerIconUrl && !footerIconFailed && (
                  <img
                    src={siteConfig.footerIconUrl}
                    alt={`${siteConfig.brandName} Footer Icon`}
                    width={40}
                    height={40}
                    loading="lazy"
                    decoding="async"
                    onError={() => setFooterIconFailed(true)}
                    referrerPolicy="no-referrer"
                    className="h-10 w-10 rounded-xl object-contain shrink-0"
                  />
                )}
                <div className="font-display text-2xl font-black tracking-tight">{renderBrandWordmark()}</div>
                <h2 className="sr-only">Site Directory &amp; Trust Links</h2>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => openEditor('sections')}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-400 hover:text-white transition-colors ml-1"
                  >
                    <Edit3 className="w-3 h-3" /> {siteConfig.footerIconUrl ? 'Edit' : 'Add Icon'}
                  </button>
                )}
              </div>
              <p className="text-slate-400 text-sm max-w-md leading-relaxed">
                {siteConfig.footerDisclaimer}
              </p>
            </div>

            <div className="space-y-4">
              <h3 className="font-bold uppercase tracking-widest text-xs text-slate-400">
                {siteCopy.footerCategoriesHeading}
              </h3>
              <ul className="space-y-2 text-sm text-slate-300">
                {activeCategories.length > 0 ? (
                  activeCategories.map((cat) => {
                    const catPath = getCategoryPath(cat.slug);
                    return (
                      <li key={cat.slug}>
                        <a
                          href={catPath}
                          onClick={(e) => {
                            e.preventDefault();
                            navigateToPath(catPath);
                          }}
                          className="hover:text-white underline decoration-slate-700"
                        >
                          {cat.label}
                        </a>
                      </li>
                    );
                  })
                ) : (
                  <li>
                    <a
                      href="/#offers"
                      onClick={(e) => {
                        e.preventDefault();
                        navigateToPath('/#offers');
                      }}
                      className="hover:text-white underline decoration-slate-700"
                    >
                      {siteCopy.footerEmptyCategoriesLabel}
                    </a>
                  </li>
                )}
              </ul>
            </div>

            <div className="space-y-4">
              <h3 className="font-bold uppercase tracking-widest text-xs text-slate-400">
                {siteConfig.footerLinksHeading || 'Trust & Legal'}
              </h3>
              <ul className="space-y-2 text-sm text-slate-300">
                <li>
                  <a
                    href={resolvePagePath('about', '/about')}
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToPath(resolvePagePath('about', '/about'));
                    }}
                    className="hover:text-white underline decoration-slate-700"
                  >
                    {siteCopy.footerAboutLabel}
                  </a>
                </li>
                <li>
                  <a
                    href={resolvePagePath('contact', '/contact')}
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToPath(resolvePagePath('contact', '/contact'));
                    }}
                    className="hover:text-white underline decoration-slate-700"
                  >
                    {siteCopy.footerContactLabel}
                  </a>
                </li>
                <li>
                  <a
                    href={resolvePagePath('privacy', '/privacy-policy')}
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToPath(resolvePagePath('privacy', '/privacy-policy'));
                    }}
                    className="hover:text-white underline decoration-slate-700"
                  >
                    {siteConfig.privacyPolicyLabel || 'Privacy Policy'}
                  </a>
                </li>
                <li>
                  <a
                    href={resolvePagePath('terms', '/terms')}
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToPath(resolvePagePath('terms', '/terms'));
                    }}
                    className="hover:text-white underline decoration-slate-700"
                  >
                    {siteConfig.termsOfServiceLabel || 'Terms of Service'}
                  </a>
                </li>
                <li>
                  <a
                    href={`${resolvePagePath('disclosures', '/disclosures')}#offer-disclosure`}
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToPath(
                        `${resolvePagePath('disclosures', '/disclosures')}#offer-disclosure`,
                      );
                    }}
                    className="hover:text-white underline decoration-slate-700"
                  >
                    {siteCopy.footerOfferDisclosureLabel}
                  </a>
                </li>
                <li>
                  <a
                    href={`${resolvePagePath('disclosures', '/disclosures')}#advertising-disclosure`}
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToPath(
                        `${resolvePagePath('disclosures', '/disclosures')}#advertising-disclosure`,
                      );
                    }}
                    className="hover:text-white underline decoration-slate-700"
                  >
                    {siteCopy.footerAdvertisingDisclosureLabel}
                  </a>
                </li>
                <li>
                  <a
                    href={`${resolvePagePath('disclosures', '/disclosures')}#brand-disclaimer`}
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToPath(
                        `${resolvePagePath('disclosures', '/disclosures')}#brand-disclaimer`,
                      );
                    }}
                    className="hover:text-white underline decoration-slate-700"
                  >
                    {siteCopy.footerBrandDisclaimerLabel}
                  </a>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={handleHeaderAction}
                    className="hover:text-white underline decoration-slate-700 text-left"
                  >
                    {isAdmin
                      ? siteCopy.footerCustomizeLabel
                      : user
                        ? siteCopy.footerAccountLabel
                        : siteCopy.footerSignInLabel}
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-8 border-t border-slate-800 flex flex-col md:flex-row justify-between items-center gap-6 text-xs text-slate-400 font-medium text-center">
            <p>© {siteConfig.footerCopyright}</p>
            <div className="flex items-center gap-4">
              {siteCopy.footerRegionPrimary.trim() &&
                siteCopy.footerRegionPrimary.trim().toLowerCase() !==
                  (siteConfig.footerRegion || '').trim().toLowerCase() && (
                  <>
                    <span>{siteCopy.footerRegionPrimary.trim()}</span>
                    <span className="w-px h-3 bg-slate-700" />
                  </>
                )}
              <span>{siteConfig.footerRegion}</span>
            </div>
          </div>
        </div>
      </footer>

      {/* Lazy-Loaded Account & Admin Modals */}
      <Suspense fallback={null}>
        {loginModalOpen && (
          <AuthModal
            open={loginModalOpen}
            initialResetToken={resetTokenFromUrl}
            onResetTokenConsumed={() => setResetTokenFromUrl(null)}
            onClose={() => setLoginModalOpen(false)}
            onAdminAuthenticated={() => {
              setLoginModalOpen(false);
              openEditor('offers', null);
            }}
          />
        )}

        {adminDrawerOpen && (
          <AdminPanelDrawer
            open={adminDrawerOpen}
            initialTab={adminTab}
            initialEditOfferId={editingOfferId}
            initialLandingSection={landingSectionFocus}
            onOfferSaved={(savedOffer) => {
              if (route.kind === 'offer' && selectedOffer?.id === savedOffer.id) {
                const nextOffers = [
                  ...offers.filter((o) => o.id !== savedOffer.id),
                  savedOffer,
                ].sort((a, b) => a.sortOrder - b.sortOrder);
                const { offerSlugById: nextSlugMap } = buildOfferSlugMaps(nextOffers);
                const nextSlug =
                  nextSlugMap.get(savedOffer.id) ||
                  slugifyOfferTitle(savedOffer.slug ?? '') ||
                  buildAutoOfferSlug(savedOffer) ||
                  savedOffer.id;
                const nextPath = `/${encodeURIComponent(nextSlug)}`;
                if (window.location.pathname !== nextPath) {
                  window.history.replaceState({}, '', nextPath);
                }
                setRoute({ kind: 'offer', offerKey: nextSlug });
              }
            }}
            onPreviewOffer={(offerId) => {
              setAdminDrawerOpen(false);
              navigateToOffer(offerId);
            }}
            onClose={() => setAdminDrawerOpen(false)}
          />
        )}
      </Suspense>
    </div>
  );
}
