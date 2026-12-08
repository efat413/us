export const BLUEPRINT_LIMITS = {
  idRegex: /^[a-zA-Z0-9_-]+$/,
  urlRegex: /^https?:\/\/.+/,
  hexColorRegex: /^#[0-9a-fA-F]{3,8}$/,
  brandNameMax: 60,
  brandAccentMax: 30,
  brandTaglineMax: 80,
  urlMax: 500,
  imageUrlMax: 1000,
  topBannerPrefixMax: 30,
  topBannerBadgeMax: 40,
  bannerAnnouncementsMaxItems: 10,
  bannerAnnouncementMaxLen: 160,
  heroEyebrowMax: 120,
  heroTitleMax: 80,
  heroSubtitleMax: 320,
  heroCtaLabelMax: 40,
  trustBadgesMaxItems: 6,
  trustBadgeMaxLen: 50,
  headingMax: 80,
  longHeadingMax: 100,
  subheadingMax: 160,
  longSubheadingMax: 240,
  featureDescMax: 260,
  ratingScoreMax: 10,
  totalReviewsTextMax: 60,
  footerDisclaimerMax: 500,
  footerCopyrightMax: 120,
  footerRegionMax: 60,
  editorialNameMax: 80,
  editorialRoleMax: 80,
  editorialNoteMax: 400,
  contactEmailMax: 120,
  contactLocationMax: 120,
  aboutFullContentMax: 3000,
  googleSiteVerificationMax: 120,
  offerNameMax: 120,
  offerBrandMax: 80,
  offerAmountMax: 40,
  offerColorMax: 20,
  offerDescMax: 400,
  offerClaimedMax: 40,
  offerBadgeMax: 40,
  offerButtonTextMax: 50,
  offerSlugMax: 120,
  offerCategoryMax: 60,
  offerMetaDescMax: 180,
  offerDetailsMax: 1600,
  offerEligibilityMax: 500,
  offerHowItWorksMax: 1000,
  offerTermsMax: 1000,
  offerSourceMax: 160,
  offerVerifiedAtMax: 40,
  winnerNameMax: 80,
  winnerLocationMax: 80,
  winnerItemMax: 100,
  reviewNameMax: 80,
  reviewCityMax: 80,
  reviewCommentMax: 600,
  faqQuestionMax: 200,
  faqAnswerMax: 1000,
  legalHeadingMax: 60,
  legalLabelMax: 60,
  legalContentMax: 5000,
} as const;

export interface OfferCategoryInfo {
  slug: string;
  label: string;
  description: string;
}

export const OFFER_CATEGORIES: OfferCategoryInfo[] = [
  {
    slug: 'cash-rewards',
    label: 'Cash Rewards',
    description:
      'Compare verified cash reward offers USA, online sign up offers, and exclusive US online offers with transparent payout terms.',
  },
  {
    slug: 'gift-cards',
    label: 'Gift Cards',
    description:
      'Browse free promotional offers, special offers online, and verified US promotional deals for top retail and grocery gift cards.',
  },
  {
    slug: 'unclaimed-funds',
    label: 'Unclaimed Funds',
    description:
      'Discover consumer offers USA and official state registry guides for locating unclaimed property and online rewards USA safely.',
  },
  {
    slug: 'streaming',
    label: 'Streaming & Entertainment',
    description:
      'Explore the latest US offers, special offers online, and promotional entertainment credits verified for US households.',
  },
];

export const DEFAULT_OFFER_CATEGORY = 'Gift Cards';

export function getCategorySlug(categoryLabel: string): string {
  const normalized = categoryLabel.trim().toLowerCase();
  const matched = OFFER_CATEGORIES.find(
    (c) => c.label.toLowerCase() === normalized || c.slug === normalized,
  );
  if (matched) return matched.slug;
  return slugifyOfferTitle(categoryLabel) || 'gift-cards';
}

export function getCategoryBySlug(slug: string): OfferCategoryInfo | null {
  const normalized = slug.trim().toLowerCase();
  return OFFER_CATEGORIES.find((c) => c.slug === normalized) ?? null;
}

export function getActiveCategories(
  offers: ReadonlyArray<{ category?: string; active?: boolean }>,
): OfferCategoryInfo[] {
  const activeSlugs = new Set<string>();
  for (const offer of offers) {
    if (offer.active === false) continue;
    activeSlugs.add(getCategorySlug(offer.category || DEFAULT_OFFER_CATEGORY));
  }
  return OFFER_CATEGORIES.filter((cat) => activeSlugs.has(cat.slug));
}

export interface SiteConfig {
  brandName: string;
  brandAccent: string;
  brandTagline: string;
  logoUrl: string;
  faviconUrl: string;
  footerIconUrl: string;
  topBannerPrefix: string;
  topBannerBadge: string;
  bannerAnnouncements: string[];
  heroEyebrow: string;
  heroTitleLine1: string;
  heroTitleLine2: string;
  heroSubtitle: string;
  heroCtaLabel: string;
  heroImageUrl: string;
  trustBadges: string[];
  offersHeading: string;
  offersSubheading: string;
  aboutHeading: string;
  aboutSubheading: string;
  aboutFeature1Title: string;
  aboutFeature1Desc: string;
  aboutFeature2Title: string;
  aboutFeature2Desc: string;
  winnersHeading: string;
  winnersSubheading: string;
  reviewsHeading: string;
  reviewsSubheading: string;
  ratingScore: string;
  totalReviewsText: string;
  faqHeading: string;
  footerDisclaimer: string;
  footerCopyright: string;
  footerRegion: string;
  footerLinksHeading: string;
  privacyPolicyLabel: string;
  privacyPolicyUrl: string;
  privacyPolicyContent: string;
  termsOfServiceLabel: string;
  termsOfServiceUrl: string;
  termsOfServiceContent: string;
  editorialName: string;
  editorialRole: string;
  editorialNote: string;
  contactEmail: string;
  contactLocation: string;
  aboutFullContent: string;
  googleSiteVerification?: string;
}

export interface OfferItem {
  id: string;
  name: string;
  brand: string;
  url: string;
  amount: string;
  color: string;
  image: string;
  desc: string;
  claimed: string;
  badgeText: string;
  buttonText: string;
  slug: string;
  category: string;
  metaDescription: string;
  details: string;
  eligibility: string;
  howItWorks: string;
  terms: string;
  verifiedSource: string;
  lastVerifiedAt: string;
  active: boolean;
  sortOrder: number;
}

export type WinnerStatus = 'Verified' | 'Dispatched' | 'Pending';

export interface WinnerItem {
  id: string;
  name: string;
  location: string;
  item: string;
  status: WinnerStatus;
  avatarUrl: string;
  sortOrder: number;
}

export interface ReviewItem {
  id: string;
  name: string;
  city: string;
  comment: string;
  rating: number;
  approved: boolean;
  authorId: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  active: boolean;
  sortOrder: number;
}

const clampStr = (val: string, max: number, fallback = ''): string => {
  const trimmed = (val ?? '').trim();
  if (!trimmed && fallback) return fallback.slice(0, max);
  return trimmed.slice(0, max);
};

export function sanitizeMediaUrl(val: string | undefined | null, max = BLUEPRINT_LIMITS.imageUrlMax): string {
  const trimmed = (val ?? '').trim().slice(0, max);
  if (!trimmed) return '';
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  if (/^https?:\/\/.+/i.test(trimmed)) return trimmed;
  if (/^data:image\/(png|jpe?g|webp|avif|gif|x-icon|vnd\.microsoft\.icon);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) return trimmed;
  return '';
}

export function sanitizeLinkUrl(val: string | undefined | null, max = BLUEPRINT_LIMITS.urlMax): string {
  const trimmed = (val ?? '').trim().slice(0, max);
  if (!trimmed) return '';
  if (trimmed.startsWith('#') && trimmed.length > 1) return trimmed;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  if (/^https?:\/\/.+/i.test(trimmed)) return trimmed;
  return '';
}

export function sanitizeGoogleVerificationCode(val: string | undefined | null): string {
  const raw = (val ?? '').trim();
  if (!raw) return '';
  const metaMatch = raw.match(/content\s*=\s*["']([^"']+)["']/i);
  const extracted = (metaMatch ? metaMatch[1] : raw).trim();
  return extracted.replace(/[^a-zA-Z0-9._-]/g, '').slice(0, BLUEPRINT_LIMITS.googleSiteVerificationMax);
}

export function sanitizeSiteConfig(input: SiteConfig): SiteConfig {
  const announcements = (input.bannerAnnouncements || [])
    .map((item) => item.trim().slice(0, BLUEPRINT_LIMITS.bannerAnnouncementMaxLen))
    .filter(Boolean)
    .slice(0, BLUEPRINT_LIMITS.bannerAnnouncementsMaxItems);

  const badges = (input.trustBadges || [])
    .map((item) => item.trim().slice(0, BLUEPRINT_LIMITS.trustBadgeMaxLen))
    .filter(Boolean)
    .slice(0, BLUEPRINT_LIMITS.trustBadgesMaxItems);

  return {
    brandName: clampStr(input.brandName, BLUEPRINT_LIMITS.brandNameMax, 'Reward Radar US'),
    brandAccent: (input.brandAccent ?? '').trim().slice(0, BLUEPRINT_LIMITS.brandAccentMax),
    brandTagline: clampStr(input.brandTagline, BLUEPRINT_LIMITS.brandTaglineMax, 'Verified US Rewards Directory'),
    logoUrl: sanitizeMediaUrl(input.logoUrl, BLUEPRINT_LIMITS.imageUrlMax),
    faviconUrl: sanitizeMediaUrl(input.faviconUrl, BLUEPRINT_LIMITS.imageUrlMax),
    footerIconUrl: sanitizeMediaUrl(input.footerIconUrl, BLUEPRINT_LIMITS.imageUrlMax),
    topBannerPrefix: clampStr(input.topBannerPrefix, BLUEPRINT_LIMITS.topBannerPrefixMax, 'LIVE'),
    topBannerBadge: clampStr(input.topBannerBadge, BLUEPRINT_LIMITS.topBannerBadgeMax, 'US ONLY'),
    bannerAnnouncements: announcements,
    heroEyebrow: (input.heroEyebrow ?? '').trim().slice(0, BLUEPRINT_LIMITS.heroEyebrowMax),
    heroTitleLine1: clampStr(input.heroTitleLine1, BLUEPRINT_LIMITS.heroTitleMax, 'Discover Verified'),
    heroTitleLine2: clampStr(input.heroTitleLine2, BLUEPRINT_LIMITS.heroTitleMax, 'US Rewards & Funds'),
    heroSubtitle: clampStr(
      input.heroSubtitle,
      BLUEPRINT_LIMITS.heroSubtitleMax,
      'Browse manually reviewed US gift card offers, promotional payouts, and official unclaimed property lookup resources with clear eligibility details.',
    ),
    heroCtaLabel: clampStr(input.heroCtaLabel, BLUEPRINT_LIMITS.heroCtaLabelMax, 'Browse Current Offers'),
    heroImageUrl: sanitizeMediaUrl(input.heroImageUrl, BLUEPRINT_LIMITS.imageUrlMax),
    trustBadges: badges,
    offersHeading: clampStr(input.offersHeading, BLUEPRINT_LIMITS.headingMax, 'Current Verified Offers'),
    offersSubheading: clampStr(input.offersSubheading, BLUEPRINT_LIMITS.subheadingMax, 'Editorially Reviewed · US Residents 18+'),
    aboutHeading: clampStr(input.aboutHeading, BLUEPRINT_LIMITS.longHeadingMax, 'Why Americans Trust Reward Radar'),
    aboutSubheading: clampStr(input.aboutSubheading, BLUEPRINT_LIMITS.longSubheadingMax, 'Every listing undergoes manual editorial verification before publishing.'),
    aboutFeature1Title: clampStr(input.aboutFeature1Title, BLUEPRINT_LIMITS.headingMax, 'Transparent Eligibility & Terms'),
    aboutFeature1Desc: clampStr(input.aboutFeature1Desc, BLUEPRINT_LIMITS.featureDescMax, 'We manually review every listing to document eligibility rules, sponsor requirements, and official source links.'),
    aboutFeature2Title: clampStr(input.aboutFeature2Title, BLUEPRINT_LIMITS.headingMax, 'Verified Direct Sources'),
    aboutFeature2Desc: clampStr(input.aboutFeature2Desc, BLUEPRINT_LIMITS.featureDescMax, 'Offers link directly to partner promotion portals or official state unclaimed property registries with no hidden fees.'),
    winnersHeading: clampStr(input.winnersHeading, BLUEPRINT_LIMITS.headingMax, 'Editorial Standards'),
    winnersSubheading: clampStr(input.winnersSubheading, BLUEPRINT_LIMITS.subheadingMax, 'How we review and verify each US offer.'),
    reviewsHeading: clampStr(input.reviewsHeading, BLUEPRINT_LIMITS.headingMax, 'Editorial Policy'),
    reviewsSubheading: clampStr(input.reviewsSubheading, BLUEPRINT_LIMITS.subheadingMax, 'Independent review standards for US residents.'),
    ratingScore: clampStr(input.ratingScore, BLUEPRINT_LIMITS.ratingScoreMax, ''),
    totalReviewsText: clampStr(input.totalReviewsText, BLUEPRINT_LIMITS.totalReviewsTextMax, ''),
    faqHeading: clampStr(input.faqHeading, BLUEPRINT_LIMITS.longHeadingMax, 'Program Details & Trust FAQ'),
    footerDisclaimer: clampStr(input.footerDisclaimer, BLUEPRINT_LIMITS.footerDisclaimerMax, 'Reward Radar US is an independent informational directory. We are not endorsed by, sponsored by, or affiliated with any featured trademark owners.'),
    footerCopyright: clampStr(input.footerCopyright, BLUEPRINT_LIMITS.footerCopyrightMax, '2026 Reward Radar US. All rights reserved.'),
    footerRegion: clampStr(input.footerRegion, BLUEPRINT_LIMITS.footerRegionMax, 'United States'),
    footerLinksHeading: clampStr(input.footerLinksHeading, BLUEPRINT_LIMITS.legalHeadingMax, 'Trust & Legal'),
    privacyPolicyLabel: clampStr(input.privacyPolicyLabel, BLUEPRINT_LIMITS.legalLabelMax, 'Privacy Policy'),
    privacyPolicyUrl: sanitizeLinkUrl(input.privacyPolicyUrl, BLUEPRINT_LIMITS.urlMax),
    privacyPolicyContent: clampStr(
      input.privacyPolicyContent,
      BLUEPRINT_LIMITS.legalContentMax,
      'Reward Radar US respects your privacy and uses HTTPS encryption across all pages. We do not sell personal browsing or registration information to unauthorized third parties. External partner offer pages maintain their own privacy notices, which you should review before participating.',
    ),
    termsOfServiceLabel: clampStr(input.termsOfServiceLabel, BLUEPRINT_LIMITS.legalLabelMax, 'Terms of Service'),
    termsOfServiceUrl: sanitizeLinkUrl(input.termsOfServiceUrl, BLUEPRINT_LIMITS.urlMax),
    termsOfServiceContent: clampStr(
      input.termsOfServiceContent,
      BLUEPRINT_LIMITS.legalContentMax,
      'Participation in listed promotions is open to legal residents of the United States aged 18 or older unless otherwise stated. Reward Radar US provides informational listings and links to third-party promotional partners and public unclaimed-property portals; fulfillment is subject to each partner’s official verification terms.',
    ),
    editorialName: clampStr(input.editorialName, BLUEPRINT_LIMITS.editorialNameMax, 'Reward Radar US Editorial Team'),
    editorialRole: clampStr(input.editorialRole, BLUEPRINT_LIMITS.editorialRoleMax, 'Consumer Promotions & Verification Desk'),
    editorialNote: clampStr(
      input.editorialNote,
      BLUEPRINT_LIMITS.editorialNoteMax,
      'Each listing is reviewed for active landing pages, transparent US eligibility requirements, and clear partner disclosures before publication.',
    ),
    contactEmail: clampStr(input.contactEmail, BLUEPRINT_LIMITS.contactEmailMax, 'editorial@rewardradarus.com'),
    contactLocation: clampStr(input.contactLocation, BLUEPRINT_LIMITS.contactLocationMax, 'United States (Online Editorial Desk)'),
    aboutFullContent: clampStr(
      input.aboutFullContent,
      BLUEPRINT_LIMITS.aboutFullContentMax,
      'Reward Radar US is an independent consumer discovery directory dedicated to helping legal US residents navigate verified gift card promotions, brand giveaways, and official unclaimed property databases.\n\nBefore any offer appears on our directory, our editorial team checks destination URL availability, documents US residency and age rules, outlines required participation steps, and verifies sponsor terms so visitors know exactly what to expect before clicking through.',
    ),
    googleSiteVerification: sanitizeGoogleVerificationCode(input.googleSiteVerification),
  };
}

export function sanitizeOffer(input: Omit<OfferItem, 'id'>): Omit<OfferItem, 'id'> {
  const rawUrl = (input.url ?? '').trim();
  const safeUrl = BLUEPRINT_LIMITS.urlRegex.test(rawUrl)
    ? rawUrl.slice(0, BLUEPRINT_LIMITS.urlMax)
    : `https://${rawUrl.replace(/^\/+/, '')}`.slice(0, BLUEPRINT_LIMITS.urlMax);

  const rawColor = (input.color ?? '').trim();
  const safeColor = BLUEPRINT_LIMITS.hexColorRegex.test(rawColor) ? rawColor : '#002868';

  const sortOrder = Number.isFinite(input.sortOrder)
    ? Math.max(0, Math.min(10000, Math.round(input.sortOrder)))
    : 100;

  return {
    name: clampStr(input.name, BLUEPRINT_LIMITS.offerNameMax, 'New Reward Offer'),
    brand: clampStr(input.brand, BLUEPRINT_LIMITS.offerBrandMax, 'Partner Brand'),
    url: BLUEPRINT_LIMITS.urlRegex.test(safeUrl) ? safeUrl : 'https://example.com',
    amount: clampStr(input.amount, BLUEPRINT_LIMITS.offerAmountMax, '$100'),
    color: safeColor,
    image: sanitizeMediaUrl(input.image, BLUEPRINT_LIMITS.imageUrlMax),
    desc: clampStr(input.desc, BLUEPRINT_LIMITS.offerDescMax, 'Reward offer details.'),
    claimed: clampStr(input.claimed, BLUEPRINT_LIMITS.offerClaimedMax, ''),
    badgeText: (input.badgeText ?? '').trim().slice(0, BLUEPRINT_LIMITS.offerBadgeMax),
    buttonText: (input.buttonText ?? '').trim().slice(0, BLUEPRINT_LIMITS.offerButtonTextMax),
    slug: slugifyOfferTitle(input.slug ?? '').slice(0, BLUEPRINT_LIMITS.offerSlugMax),
    category: clampStr(input.category, BLUEPRINT_LIMITS.offerCategoryMax, DEFAULT_OFFER_CATEGORY),
    metaDescription: (input.metaDescription ?? '').trim().slice(0, BLUEPRINT_LIMITS.offerMetaDescMax),
    details: (input.details ?? '').trim().slice(0, BLUEPRINT_LIMITS.offerDetailsMax),
    eligibility: (input.eligibility ?? '').trim().slice(0, BLUEPRINT_LIMITS.offerEligibilityMax),
    howItWorks: (input.howItWorks ?? '').trim().slice(0, BLUEPRINT_LIMITS.offerHowItWorksMax),
    terms: (input.terms ?? '').trim().slice(0, BLUEPRINT_LIMITS.offerTermsMax),
    verifiedSource: (input.verifiedSource ?? '').trim().slice(0, BLUEPRINT_LIMITS.offerSourceMax),
    lastVerifiedAt: (input.lastVerifiedAt ?? '').trim().slice(0, BLUEPRINT_LIMITS.offerVerifiedAtMax),
    active: Boolean(input.active),
    sortOrder,
  };
}

export function sanitizeWinner(input: Omit<WinnerItem, 'id'>): Omit<WinnerItem, 'id'> {
  const status: WinnerStatus = ['Verified', 'Dispatched', 'Pending'].includes(input.status)
    ? input.status
    : 'Verified';
  const sortOrder = Number.isFinite(input.sortOrder)
    ? Math.max(0, Math.min(10000, Math.round(input.sortOrder)))
    : 100;

  return {
    name: clampStr(input.name, BLUEPRINT_LIMITS.winnerNameMax, 'Recipient'),
    location: clampStr(input.location, BLUEPRINT_LIMITS.winnerLocationMax, 'United States'),
    item: clampStr(input.item, BLUEPRINT_LIMITS.winnerItemMax, '$100 Reward'),
    status,
    avatarUrl: sanitizeMediaUrl(input.avatarUrl, BLUEPRINT_LIMITS.imageUrlMax),
    sortOrder,
  };
}

export function sanitizeReview(input: Omit<ReviewItem, 'id'>): Omit<ReviewItem, 'id'> {
  const rating = Number.isFinite(input.rating) ? Math.max(1, Math.min(5, Math.round(input.rating))) : 5;
  return {
    name: clampStr(input.name, BLUEPRINT_LIMITS.reviewNameMax, 'Anonymous'),
    city: clampStr(input.city, BLUEPRINT_LIMITS.reviewCityMax, 'United States'),
    comment: clampStr(input.comment, BLUEPRINT_LIMITS.reviewCommentMax, 'Great experience.'),
    rating,
    approved: Boolean(input.approved),
    authorId: BLUEPRINT_LIMITS.idRegex.test(input.authorId) ? input.authorId.slice(0, 128) : 'admin',
  };
}

export function sanitizeFaq(input: Omit<FaqItem, 'id'>): Omit<FaqItem, 'id'> {
  const sortOrder = Number.isFinite(input.sortOrder)
    ? Math.max(0, Math.min(10000, Math.round(input.sortOrder)))
    : 100;

  return {
    question: clampStr(input.question, BLUEPRINT_LIMITS.faqQuestionMax, 'Question'),
    answer: clampStr(input.answer, BLUEPRINT_LIMITS.faqAnswerMax, 'Answer details.'),
    active: Boolean(input.active),
    sortOrder,
  };
}

export const RESERVED_ROOT_SEGMENTS = new Set([
  'api',
  'offers',
  'assets',
  'src',
  'about',
  'contact',
  'privacy-policy',
  'terms',
  'disclosures',
  'category',
  '404',
  'robots.txt',
  'sitemap.xml',
  'site.webmanifest',
]);

export function slugifyOfferTitle(title: string): string {
  return title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[,'’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function buildOfferSlugMaps(
  offers: Array<Pick<OfferItem, 'id' | 'name'> & { slug?: string; active?: boolean }>,
): {
  offerSlugById: Map<string, string>;
  offerIdBySlug: Map<string, string>;
} {
  const slugById = new Map<string, string>();
  const idBySlug = new Map<string, string>();
  const usedSlugs = new Set<string>(RESERVED_ROOT_SEGMENTS);

  const ordered = [
    ...offers.filter((o) => o.active !== false),
    ...offers.filter((o) => o.active === false),
  ];

  for (const offer of ordered) {
    const base =
      slugifyOfferTitle(offer.slug ?? '') ||
      slugifyOfferTitle(offer.name) ||
      offer.id.toLowerCase();
    let candidate = base;
    let suffix = 2;
    while (usedSlugs.has(candidate)) {
      candidate = `${base}-${suffix}`;
      suffix += 1;
    }
    usedSlugs.add(candidate);
    slugById.set(offer.id, candidate);
    idBySlug.set(candidate, offer.id);
  }

  return { offerSlugById: slugById, offerIdBySlug: idBySlug };
}

export function formatMetaDescription(text: string, suffix = ''): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  const cleanSuffix = suffix.replace(/\s+/g, ' ').trim();
  let combined = clean;
  if (combined.length < 150 && cleanSuffix) {
    combined = combined.endsWith('.') ? `${combined} ${cleanSuffix}` : `${combined}. ${cleanSuffix}`;
  }
  if (combined.length <= 160) {
    return combined;
  }
  const sliced = combined.slice(0, 159);
  const lastSpace = sliced.lastIndexOf(' ');
  const trimmed = (lastSpace > 110 ? sliced.slice(0, lastSpace) : sliced).replace(/[,:;.\s-]+$/, '');
  return `${trimmed}.`;
}

export const CORE_SEO_KEYWORDS = [
  'Reward Radar US',
  'Reward Radar',
  'Reward Radar US Online Offers',
  'US Online Offers',
  'Free Promotional Offers',
  'Online Rewards USA',
  'Exclusive Online Offers',
  'Reward Offers USA',
  'Consumer Offers USA',
  'Special Offers Online',
  'US Promotional Deals',
  'Online Sign Up Offers',
  'Latest US Offers',
] as const;

export function buildSeoKeywords(extra: string[] = [], brandName = 'Reward Radar US'): string {
  const brand = (brandName || 'Reward Radar US').trim();
  const base = [
    brand,
    `${brand} Online Offers`,
    ...CORE_SEO_KEYWORDS,
    ...extra.map((item) => item.trim()).filter(Boolean),
  ];
  return Array.from(new Set(base)).join(', ');
}

export function buildHomeMetaTitle(siteConfig: Pick<SiteConfig, 'brandName' | 'brandTagline'>): string {
  const brand = (siteConfig.brandName || 'Reward Radar US').trim();
  const primary = `${brand} – Verified US Online Offers & Free Rewards`;
  if (primary.length >= 50 && primary.length <= 60) return primary;
  const fallback = `${brand} – US Online Offers & Free Rewards`;
  if (fallback.length <= 60) return fallback;
  const tagline = (siteConfig.brandTagline || 'US Online Offers & Rewards').trim();
  const candidate = `${brand} – ${tagline}`;
  if (candidate.length <= 60) return candidate;
  return `${brand} – US Online Offers`.slice(0, 60).trim();
}

export function buildHomeMetaDescription(siteConfig: Pick<SiteConfig, 'brandName' | 'heroSubtitle'>): string {
  const brand = (siteConfig.brandName || 'Reward Radar US').trim();
  const base = (siteConfig.heroSubtitle || '').trim();
  if (base && /online offers/i.test(base) && /rewards usa/i.test(base)) {
    return formatMetaDescription(base, `Compare verified consumer offers USA on ${brand}.`);
  }
  return formatMetaDescription(
    `Discover verified US online offers, free promotional offers, and online rewards USA on ${brand}.`,
    'Compare latest US promotional deals and sign up offers.',
  );
}

export function buildCategoryMetaTitle(categoryLabel: string, brandName: string): string {
  const site = (brandName || 'Reward Radar US').trim();
  const label = categoryLabel.trim();
  const rich = `${label} – Verified US Online Offers | ${site}`;
  if (rich.length <= 60) return rich;
  const mid = `${label} – US Online Offers | ${site}`;
  if (mid.length <= 60) return mid;
  const deals = `${label} – US Offers | ${site}`;
  if (deals.length <= 60) return deals;
  const compact = `${label} | ${site}`;
  if (compact.length <= 60) return compact;
  return `${label.slice(0, Math.max(20, 57 - site.length)).trim()} | ${site}`.slice(0, 60).trim();
}

export function buildStaticPageTitle(
  page: 'about' | 'contact' | 'privacy' | 'terms' | 'disclosures',
  brandName: string,
  customLabel?: string,
): string {
  const site = (brandName || 'Reward Radar US').trim();
  const candidates: Record<typeof page, string[]> = {
    about: [
      `About & Editorial Verification Policy | ${site}`,
      `About & Editorial Policy | ${site}`,
      `About ${site}`,
    ],
    contact: [
      `Contact Editorial & Support Desk | ${site}`,
      `Contact Support Desk | ${site}`,
      `Contact ${site}`,
    ],
    privacy: [
      `${customLabel || 'Privacy Policy'} & Data Protection | ${site}`,
      `${customLabel || 'Privacy Policy'} | ${site}`,
    ],
    terms: [
      `${customLabel || 'Terms of Service'} & US Eligibility | ${site}`,
      `${customLabel || 'Terms of Service'} | ${site}`,
    ],
    disclosures: [
      `Offer Disclosures & Brand Notice | ${site}`,
      `Disclosures & Disclaimers | ${site}`,
    ],
  };
  for (const option of candidates[page]) {
    if (option.length <= 60) return option;
  }
  return candidates[page][candidates[page].length - 1].slice(0, 60).trim();
}

const SEO_STOPWORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'for', 'nor', 'on', 'at', 'to', 'from', 'by', 'with',
  'in', 'of', 'as', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'it', 'its', 'this',
  'that', 'these', 'those', 'you', 'your', 'yours', 'we', 'our', 'ours', 'they', 'their',
  'can', 'could', 'will', 'would', 'should', 'shall', 'just', 'now', 'more', 'most', 'all',
  'any', 'each', 'every', 'into', 'onto', 'over', 'under', 'via', 'per', 'may', 'might',
  'must', 'also', 'only', 'when', 'how', 'who', 'whom', 'what', 'which', 'where', 'why',
  'about', 'after', 'before', 'between', 'during', 'through', 'not', 'no', 'yes', 'have',
  'has', 'had', 'do', 'does', 'did', 'using', 'use', 'used', 'there', 'here', 'then', 'than',
  'such', 'some', 'very', 'well', 'up', 'out', 'off', 'own', 'same', 'so', 'too', 'if',
]);

function trimAtWordBoundary(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen);
  const lastSpace = sliced.lastIndexOf(' ');
  const cut = lastSpace >= Math.floor(maxLen * 0.55) ? sliced.slice(0, lastSpace) : sliced;
  return cut.replace(/[\s,.:;|–—-]+$/, '').trim();
}

export function extractOfferKeywords(
  offer: Pick<OfferItem, 'name' | 'brand' | 'amount' | 'category' | 'desc'> & {
    metaDescription?: string;
    details?: string;
  },
  maxKeywords = 14,
): string[] {
  const seen = new Set<string>();
  const results: string[] = [];

  const pushPhrase = (raw: string) => {
    const cleaned = raw.replace(/\s+/g, ' ').replace(/^[\s,.:;|–—\-/()]+|[\s,.:;|–—\-/()]+$/g, '').trim();
    if (!cleaned || cleaned.length < 3 || cleaned.length > 72) return;
    const key = cleaned.toLowerCase();
    if (seen.has(key) || SEO_STOPWORDS.has(key)) return;
    seen.add(key);
    results.push(cleaned);
  };

  const name = (offer.name || '').replace(/\s+/g, ' ').trim();
  const brand = (offer.brand || '').replace(/\s+/g, ' ').trim();
  const amount = (offer.amount || '').replace(/\s+/g, ' ').trim();
  const category = (offer.category || '').replace(/\s+/g, ' ').trim();
  const desc = (offer.desc || '').replace(/\s+/g, ' ').trim();
  const metaDesc = (offer.metaDescription || '').replace(/\s+/g, ' ').trim();
  const details = (offer.details || '').replace(/\s+/g, ' ').trim().slice(0, 320);

  // 1. Exact admin headline & high-intent search queries first
  if (name) {
    pushPhrase(name);
    if (!/\b(us|usa|united states)\b/i.test(name) && name.length <= 55) {
      pushPhrase(`${name} USA`);
    }
    if (!/^(how to|claim|get)\b/i.test(name) && name.length <= 50) {
      pushPhrase(`claim ${name}`);
    }
  }
  if (brand && amount && amount.toLowerCase() !== 'varies') {
    pushPhrase(`${brand} ${amount} offer`);
  }
  if (brand && category) {
    pushPhrase(`${brand} ${category}`);
  }
  if (brand) pushPhrase(brand);
  if (category) pushPhrase(`${category} USA`);

  // 2. Concise natural clauses & bigrams mined directly from headline + description
  const clauseSources = [desc, metaDesc].filter(Boolean);
  for (const src of clauseSources) {
    const clauses = src
      .split(/[.!?;|•·\n]+/)
      .map((c) => c.trim())
      .filter(Boolean);
    for (const clause of clauses) {
      const words = clause.split(/\s+/).filter(Boolean);
      if (words.length >= 2 && words.length <= 6 && clause.length <= 54) {
        pushPhrase(clause);
      }
      if (results.length >= maxKeywords) return results.slice(0, maxKeywords);
    }
  }

  const tokenize = (input: string): string[] => {
    const matches = input.match(/\$[\d,]+(?:\.\d+)?|\d+%|[\p{L}\p{N}][\p{L}\p{N}'’+-]*/gu) || [];
    return matches
      .map((token) => token.replace(/^['’+-]+|['’+-]+$/g, '').trim())
      .filter((token) => token.length >= 2);
  };

  // Extract strong 2-word phrases from headline, card description, meta description, then overview
  for (const source of [name, desc, metaDesc, details]) {
    if (!source) continue;
    const tokens = tokenize(source);
    for (let i = 0; i < tokens.length - 1; i += 1) {
      const a = tokens[i];
      const b = tokens[i + 1];
      const al = a.toLowerCase();
      const bl = b.toLowerCase();
      if (SEO_STOPWORDS.has(al) || SEO_STOPWORDS.has(bl)) continue;
      if (a.length < 3 && !a.startsWith('$') && !a.endsWith('%')) continue;
      if (b.length < 3 && !b.startsWith('$') && !b.endsWith('%')) continue;
      if (al === bl) continue;
      pushPhrase(`${a} ${b}`);
      if (results.length >= maxKeywords) return results.slice(0, maxKeywords);
    }
  }

  // Fallback high-signal single keywords from headline & description
  for (const source of [name, desc, metaDesc]) {
    if (!source) continue;
    for (const token of tokenize(source)) {
      const lower = token.toLowerCase();
      if (SEO_STOPWORDS.has(lower)) continue;
      if (token.length < 4 && !token.startsWith('$') && !token.endsWith('%')) continue;
      pushPhrase(token);
      if (results.length >= maxKeywords) return results.slice(0, maxKeywords);
    }
  }

  return results.slice(0, maxKeywords);
}

export function buildOfferKeywordString(
  offer: Pick<OfferItem, 'name' | 'brand' | 'amount' | 'category' | 'desc'> & {
    metaDescription?: string;
    details?: string;
  },
  brandName = 'Reward Radar US',
): string {
  const brand = (brandName || 'Reward Radar US').trim();
  const offerTerms = extractOfferKeywords(offer, 12);
  const combined = [
    ...offerTerms,
    brand,
    'US Online Offers',
    'Verified US Offers',
    'Free Promotional Offers',
    'Online Rewards USA',
    'US Promotional Deals',
  ];
  const seen = new Set<string>();
  const deduped: string[] = [];
  for (const item of combined) {
    const clean = item.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(clean);
  }
  return deduped.join(', ');
}

export interface HeadlineSegment {
  text: string;
  accent: boolean;
}

export function splitLandingHeadline(
  offer: Pick<OfferItem, 'name' | 'amount'>,
): { segments: HeadlineSegment[]; amountAlreadyInTitle: boolean } {
  const title = (offer.name || '').trim();
  const amount = (offer.amount || '').trim();
  if (!title) {
    return { segments: [{ text: 'Verified US Offer', accent: false }], amountAlreadyInTitle: false };
  }

  // 1. Exact amount token inside headline (e.g. "$850", "$1,000", "50%")
  if (amount && amount.toLowerCase() !== 'varies') {
    const escaped = amount.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const amountRegex = new RegExp(`(${escaped})`, 'i');
    const match = title.match(amountRegex);
    if (match && typeof match.index === 'number') {
      const before = title.slice(0, match.index);
      const hit = match[0];
      const after = title.slice(match.index + hit.length);
      const segments: HeadlineSegment[] = [];
      if (before) segments.push({ text: before, accent: false });
      segments.push({ text: hit, accent: true });
      if (after) segments.push({ text: after, accent: false });
      return { segments, amountAlreadyInTitle: true };
    }
  }

  // 2. Any currency/percentage token written inside a custom landing headline
  const valueMatch = title.match(/(\$[\d,]+(?:\.\d+)?(?:\s*[kKmM])?|\b\d+%)/);
  if (valueMatch && typeof valueMatch.index === 'number') {
    const before = title.slice(0, valueMatch.index);
    const hit = valueMatch[0];
    const after = title.slice(valueMatch.index + hit.length);
    const segments: HeadlineSegment[] = [];
    if (before) segments.push({ text: before, accent: false });
    segments.push({ text: hit, accent: true });
    if (after) segments.push({ text: after, accent: false });
    return {
      segments,
      amountAlreadyInTitle: Boolean(amount && title.toLowerCase().includes(amount.toLowerCase())),
    };
  }

  // 3. Multi-word non-monetary headline: emphasize the punchy trailing word(s)
  const words = title.split(/\s+/);
  if (words.length >= 3) {
    const splitAt = words.length >= 5 ? words.length - 2 : words.length - 1;
    return {
      segments: [
        { text: `${words.slice(0, splitAt).join(' ')} `, accent: false },
        { text: words.slice(splitAt).join(' '), accent: true },
      ],
      amountAlreadyInTitle: Boolean(amount && title.toLowerCase().includes(amount.toLowerCase())),
    };
  }

  return {
    segments: [{ text: title, accent: false }],
    amountAlreadyInTitle: Boolean(amount && title.toLowerCase().includes(amount.toLowerCase())),
  };
}

export function buildOfferMetaTitle(
  offer: Pick<OfferItem, 'name' | 'brand' | 'amount'>,
  brandName: string,
): string {
  const site = (brandName || 'Reward Radar US').trim();
  const cleanName = (offer.name || 'US Reward Offer').replace(/\s+/g, ' ').trim();
  const cleanAmount = (offer.amount || '').trim();
  const nameHasAmount =
    Boolean(cleanAmount) &&
    cleanName.toLowerCase().includes(cleanAmount.toLowerCase());
  const candidates = nameHasAmount
    ? [
        `${cleanName} – Verified US Offer | ${site}`,
        `${cleanName} – Claim Guide & Terms | ${site}`,
        `${cleanName} – US Offer | ${site}`,
        `${cleanName} | ${site}`,
      ]
    : [
        `${cleanName} (${cleanAmount}) – US Offer | ${site}`,
        `${cleanName} (${cleanAmount}) | ${site}`,
        `${cleanName} – US Offer | ${site}`,
        `${cleanName} | ${site}`,
      ];

  const ideal = candidates.find((c) => c.length >= 50 && c.length <= 60);
  if (ideal) return ideal;
  const fitting = candidates.find((c) => c.length <= 60);
  if (fitting) return fitting;
  if (cleanName.length >= 46 && cleanName.length <= 60) {
    return cleanName;
  }
  const maxNameLen = Math.max(20, 57 - site.length);
  return `${trimAtWordBoundary(cleanName, maxNameLen)} | ${site}`.slice(0, 60).trim();
}

export function buildOfferMetaDescription(
  offer: Pick<OfferItem, 'name' | 'brand' | 'amount' | 'desc' | 'metaDescription' | 'eligibility'>,
): string {
  const customMeta = (offer.metaDescription || '').replace(/\s+/g, ' ').trim();
  if (customMeta.length >= 120) {
    return formatMetaDescription(
      customMeta,
      'Review claim steps and US 18+ eligibility on Reward Radar US.',
    );
  }
  const cleanName = (offer.name || '').replace(/\s+/g, ' ').trim();
  const cleanDesc = (offer.desc || '').replace(/\s+/g, ' ').trim();
  const cleanAmount = (offer.amount || '').replace(/\s+/g, ' ').trim();
  const descHasName =
    Boolean(cleanName) && cleanDesc.toLowerCase().includes(cleanName.toLowerCase());
  const nameHasAmount =
    Boolean(cleanAmount) && cleanName.toLowerCase().includes(cleanAmount.toLowerCase());

  const lead = customMeta
    ? customMeta
    : descHasName
      ? cleanDesc
      : `${cleanName}${cleanAmount && !nameHasAmount ? ` (${cleanAmount})` : ''}: ${cleanDesc}`;

  return formatMetaDescription(
    lead,
    offer.eligibility || 'Check US 18+ eligibility, verified steps, and terms on Reward Radar US.',
  );
}

export function buildOfferAltText(
  offer: Pick<OfferItem, 'name' | 'brand' | 'amount' | 'category'> & { desc?: string },
): string {
  const cleanName = (offer.name || '').trim();
  const cleanBrand = (offer.brand || '').trim();
  const cleanAmount = (offer.amount || '').trim();
  const hasBrand = cleanBrand && cleanName.toLowerCase().includes(cleanBrand.toLowerCase());
  const hasAmount = cleanAmount && cleanName.toLowerCase().includes(cleanAmount.toLowerCase());
  const metaParts = [
    !hasBrand ? cleanBrand : '',
    !hasAmount ? cleanAmount : '',
    `verified US ${(offer.category || 'reward').toLowerCase()} offer`,
  ].filter(Boolean);
  return `${cleanName} – ${metaParts.join(' ')}`;
}

export interface OfferStepItem {
  number: string;
  title: string;
  description: string;
}

export function buildOfferStepItems(
  offer: Pick<OfferItem, 'name' | 'brand' | 'amount' | 'howItWorks'>,
): OfferStepItem[] {
  const rawSteps = (offer.howItWorks || '')
    .split('\n')
    .map((line) => line.replace(/^\s*(?:step\s*)?\d+[\].):\-–—]*\s*/i, '').trim())
    .filter(Boolean);

  const lines =
    rawSteps.length > 0
      ? rawSteps
      : [
          `Open the official ${offer.brand} promotional portal using the secure claim button on this page and confirm your email address.`,
          `Review the sponsor participation guide and complete the required verification steps or partner offer tiers.`,
          `Submit your confirmation details through the promotion portal so the sponsor can verify eligibility for the ${offer.amount} reward.`,
        ];

  const defaultTitles = [
    'Open Official Promotion Portal',
    'Complete Required Verification Steps',
    'Confirm Eligibility & Delivery',
    'Track Reward Status',
    'Final Review & Claim',
  ];

  return lines.map((line, idx) => {
    const colonIdx = line.indexOf(':');
    let title = defaultTitles[idx] || `Complete Step ${idx + 1}`;
    let description = line;
    if (colonIdx > 4 && colonIdx <= 48) {
      const candidateTitle = line.slice(0, colonIdx).trim();
      const candidateDesc = line.slice(colonIdx + 1).trim();
      if (candidateDesc.length >= 12) {
        title = candidateTitle;
        description = candidateDesc;
      }
    }
    return {
      number: String(idx + 1).padStart(2, '0'),
      title,
      description,
    };
  });
}

export interface OfferFaqEntry {
  question: string;
  answer: string;
}

export function buildOfferFaqs(
  offer: Pick<
    OfferItem,
    'name' | 'brand' | 'amount' | 'eligibility' | 'terms' | 'verifiedSource' | 'lastVerifiedAt' | 'howItWorks'
  > & { desc?: string },
  brandName = 'Reward Radar US',
): OfferFaqEntry[] {
  const site = (brandName || 'Reward Radar US').trim();
  const steps = buildOfferStepItems(offer);
  const stepSummary = steps.map((s, i) => `${i + 1}) ${s.description}`).join(' ');
  const descLead = (offer.desc || '').replace(/\s+/g, ' ').trim();
  const eligibilityText =
    offer.eligibility?.trim() ||
    'Legal residents of the 50 United States and Washington, DC who are 18 years or older with a valid email address.';
  const verifiedText = offer.lastVerifiedAt
    ? `This listing was last reviewed by our editorial desk on ${offer.lastVerifiedAt} using ${offer.verifiedSource || 'the partner promotional portal'}.`
    : `This listing is reviewed by the ${site} editorial desk using ${offer.verifiedSource || 'the partner promotional portal'} to check active destination links and disclosed terms.`;
  const termsNote = offer.terms?.trim()
    ? ` Official summary: ${offer.terms.trim()}`
    : ' Final approval and fulfillment are governed by the sponsor’s terms and verification checks.';

  return [
    {
      question: `What is ${offer.name} and how do I claim it?`,
      answer: `${descLead ? `${descLead} ` : ''}To participate in the ${offer.name} (${offer.amount}) promotion, follow these steps: ${stepSummary}`,
    },
    {
      question: `Who is eligible for the ${offer.name} promotion?`,
      answer: `${eligibilityText}${termsNote}`,
    },
    {
      question: `Does it cost anything to browse or start ${offer.name} on ${site}?`,
      answer: `Checking eligibility and opening listings on ${site} is completely free ($0). Individual third-party sponsors may require completing partner deals, trials, or verification milestones before approving a ${offer.amount} reward—always review the partner’s official rules before participating.`,
    },
    {
      question: `When was the ${offer.name} link last verified?`,
      answer: `${verifiedText} If a destination page becomes unavailable or terms change, visitors can alert our team anytime via the Contact page.`,
    },
    {
      question: `Is ${site} officially affiliated with ${offer.brand}?`,
      answer: `No. ${site} is an independent US promotional offers directory and is not sponsored by, endorsed by, or affiliated with ${offer.brand} unless explicitly stated. All trademarks belong to their respective owners.`,
    },
  ];
}
