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
  heroEyebrowMax: 60,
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
  offerNameMax: 120,
  offerBrandMax: 80,
  offerAmountMax: 40,
  offerColorMax: 20,
  offerDescMax: 400,
  offerClaimedMax: 40,
  offerBadgeMax: 40,
  offerButtonTextMax: 50,
  offerSlugMax: 120,
  offerSeoTitleMax: 75,
  offerCategoryMax: 60,
  offerMetaDescMax: 180,
  offerPrimaryKeywordMax: 80,
  offerSecondaryKeywordsMax: 320,
  offerH1HeadingMax: 140,
  offerSeoIntroMax: 600,
  offerDetailedContentMax: 4000,
  offerDetailsMax: 2000,
  offerEligibilityMax: 500,
  offerHowItWorksMax: 1000,
  offerTermsMax: 1000,
  offerFaqMaxItems: 8,
  offerFaqQuestionMax: 200,
  offerFaqAnswerMax: 800,
  offerSourceMax: 160,
  offerVerifiedAtMax: 40,
  offerImageAltMax: 180,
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
}

export type OfferWorkflowStatus = 'draft' | 'published' | 'unpublished';

export interface OfferFaqItem {
  question: string;
  answer: string;
}

export interface OfferSeoSuggestion {
  slug: string;
  seoTitle: string;
  metaDescription: string;
  primaryKeyword: string;
  secondaryKeywords: string;
  h1Heading: string;
  seoIntro: string;
  offerDetails: string;
  detailedContent: string;
  eligibility: string;
  howItWorks: string;
  terms: string;
  faqs: OfferFaqItem[];
  imageAlt: string;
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
  seoTitle?: string;
  category: string;
  metaDescription: string;
  primaryKeyword?: string;
  secondaryKeywords?: string;
  h1Heading?: string;
  seoIntro?: string;
  detailedContent?: string;
  offerDetails?: string;
  details: string;
  eligibility: string;
  howItWorks: string;
  terms: string;
  faqs?: OfferFaqItem[];
  verifiedSource: string;
  verificationSource?: string;
  lastVerifiedAt: string;
  lastVerifiedDate?: string;
  featuredImage?: string;
  imageAlt?: string;
  active: boolean;
  sortOrder: number;
  replacementSlug?: string;
  workflowStatus?: OfferWorkflowStatus;
  publishedAt?: string;
  publishedBy?: string;
  publishedInProd?: boolean;
  prodActive?: boolean;
  hasUnpublishedChanges?: boolean;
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
    heroEyebrow: clampStr(input.heroEyebrow, BLUEPRINT_LIMITS.heroEyebrowMax, 'US Rewards Directory 2026'),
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
  };
}

export function sanitizeOfferFaqs(raw: unknown): OfferFaqItem[] {
  let list: unknown = raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    try {
      list = JSON.parse(trimmed);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(list)) return [];
  const out: OfferFaqItem[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<OfferFaqItem>;
    const question = String(obj.question ?? '').trim().slice(0, BLUEPRINT_LIMITS.offerFaqQuestionMax);
    const answer = String(obj.answer ?? '').trim().slice(0, BLUEPRINT_LIMITS.offerFaqAnswerMax);
    if (!question || !answer) continue;
    out.push({ question, answer });
    if (out.length >= BLUEPRINT_LIMITS.offerFaqMaxItems) break;
  }
  return out;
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

  const resolvedImage = sanitizeMediaUrl(input.image || input.featuredImage, BLUEPRINT_LIMITS.imageUrlMax);
  const resolvedFeaturedImage = sanitizeMediaUrl(
    input.featuredImage || input.image,
    BLUEPRINT_LIMITS.imageUrlMax,
  );
  const resolvedDetailedContent = (input.detailedContent ?? input.details ?? '')
    .trim()
    .slice(0, BLUEPRINT_LIMITS.offerDetailedContentMax);
  const resolvedDetails = (input.details ?? input.detailedContent ?? '')
    .trim()
    .slice(0, BLUEPRINT_LIMITS.offerDetailsMax);
  const resolvedOfferDetails = (input.offerDetails ?? '')
    .trim()
    .slice(0, BLUEPRINT_LIMITS.offerDetailsMax);
  const resolvedVerificationSource = (input.verificationSource ?? input.verifiedSource ?? '')
    .trim()
    .slice(0, BLUEPRINT_LIMITS.offerSourceMax);
  const resolvedLastVerifiedDate = (input.lastVerifiedDate ?? input.lastVerifiedAt ?? '')
    .trim()
    .slice(0, BLUEPRINT_LIMITS.offerVerifiedAtMax);

  return {
    name: clampStr(input.name, BLUEPRINT_LIMITS.offerNameMax, 'New Reward Offer'),
    brand: clampStr(input.brand, BLUEPRINT_LIMITS.offerBrandMax, 'Partner Brand'),
    url: BLUEPRINT_LIMITS.urlRegex.test(safeUrl) ? safeUrl : 'https://example.com',
    amount: clampStr(input.amount, BLUEPRINT_LIMITS.offerAmountMax, '$100'),
    color: safeColor,
    image: resolvedImage,
    desc: clampStr(input.desc, BLUEPRINT_LIMITS.offerDescMax, 'Reward offer details.'),
    claimed: clampStr(input.claimed, BLUEPRINT_LIMITS.offerClaimedMax, ''),
    badgeText: (input.badgeText ?? '').trim().slice(0, BLUEPRINT_LIMITS.offerBadgeMax),
    buttonText: (input.buttonText ?? '').trim().slice(0, BLUEPRINT_LIMITS.offerButtonTextMax),
    slug: slugifyOfferTitle(input.slug ?? '').slice(0, BLUEPRINT_LIMITS.offerSlugMax),
    seoTitle: (input.seoTitle ?? '').trim().slice(0, BLUEPRINT_LIMITS.offerSeoTitleMax),
    category: clampStr(input.category, BLUEPRINT_LIMITS.offerCategoryMax, DEFAULT_OFFER_CATEGORY),
    metaDescription: (input.metaDescription ?? '').trim().slice(0, BLUEPRINT_LIMITS.offerMetaDescMax),
    primaryKeyword: (input.primaryKeyword ?? '').trim().slice(0, BLUEPRINT_LIMITS.offerPrimaryKeywordMax),
    secondaryKeywords: (input.secondaryKeywords ?? '')
      .trim()
      .slice(0, BLUEPRINT_LIMITS.offerSecondaryKeywordsMax),
    h1Heading: (input.h1Heading ?? '').trim().slice(0, BLUEPRINT_LIMITS.offerH1HeadingMax),
    seoIntro: (input.seoIntro ?? '').trim().slice(0, BLUEPRINT_LIMITS.offerSeoIntroMax),
    detailedContent: resolvedDetailedContent,
    offerDetails: resolvedOfferDetails,
    details: resolvedDetails || resolvedDetailedContent.slice(0, BLUEPRINT_LIMITS.offerDetailsMax),
    eligibility: (input.eligibility ?? '').trim().slice(0, BLUEPRINT_LIMITS.offerEligibilityMax),
    howItWorks: (input.howItWorks ?? '').trim().slice(0, BLUEPRINT_LIMITS.offerHowItWorksMax),
    terms: (input.terms ?? '').trim().slice(0, BLUEPRINT_LIMITS.offerTermsMax),
    faqs: sanitizeOfferFaqs(input.faqs),
    verifiedSource: resolvedVerificationSource,
    verificationSource: resolvedVerificationSource,
    lastVerifiedAt: resolvedLastVerifiedDate,
    lastVerifiedDate: resolvedLastVerifiedDate,
    featuredImage: resolvedFeaturedImage,
    imageAlt: (input.imageAlt ?? '').trim().slice(0, BLUEPRINT_LIMITS.offerImageAltMax),
    active: Boolean(input.active),
    sortOrder,
    replacementSlug: slugifyOfferTitle(input.replacementSlug ?? '').slice(0, BLUEPRINT_LIMITS.offerSlugMax),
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
  'preview',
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
  const primary = `${brand} – US Online Offers & Free Rewards`;
  if (primary.length <= 60) return primary;
  const tagline = (siteConfig.brandTagline || 'US Online Offers & Rewards').trim();
  const candidate = `${brand} – ${tagline}`;
  if (candidate.length <= 60) return candidate;
  return `${brand} – US Online Offers`.slice(0, 60);
}

export function buildHomeMetaDescription(siteConfig: Pick<SiteConfig, 'brandName' | 'heroSubtitle'>): string {
  const brand = (siteConfig.brandName || 'Reward Radar US').trim();
  const base = (siteConfig.heroSubtitle || '').trim();
  if (base && /online offers/i.test(base) && /rewards usa/i.test(base)) {
    return formatMetaDescription(base, `Compare verified consumer offers USA on ${brand}.`);
  }
  return formatMetaDescription(
    `Discover verified US online offers, free promotional offers, and online rewards USA on ${brand}.`,
    'Compare latest US promotional deals and online sign up offers.',
  );
}

export function buildOfferMetaTitle(
  offer: Pick<OfferItem, 'name' | 'brand' | 'amount' | 'seoTitle'>,
  brandName: string,
): string {
  const customSeoTitle = (offer.seoTitle ?? '').trim();
  if (customSeoTitle) {
    return customSeoTitle.slice(0, BLUEPRINT_LIMITS.offerSeoTitleMax);
  }
  const site = (brandName || 'Reward Radar US').trim();
  const withUsOffer = `${offer.name} (${offer.amount}) – US Offer | ${site}`;
  if (withUsOffer.length <= 62) return withUsOffer;
  const full = `${offer.name} (${offer.amount}) | ${site}`;
  if (full.length <= 62) return full;
  const compact = `${offer.name} | ${site}`;
  if (compact.length <= 62) return compact;
  return `${offer.name.slice(0, 42).trim()} | ${site}`.slice(0, 62);
}

export function buildOfferKeywordsExtra(
  offer: Pick<OfferItem, 'name' | 'brand' | 'category' | 'primaryKeyword' | 'secondaryKeywords'>,
  categoryLabel?: string,
): string[] {
  const secondary = (offer.secondaryKeywords ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  return [
    offer.primaryKeyword ?? '',
    ...secondary,
    offer.name,
    offer.brand,
    categoryLabel || offer.category,
  ].filter(Boolean);
}

export function buildOfferMetaDescription(
  offer: Pick<OfferItem, 'name' | 'brand' | 'amount' | 'desc' | 'metaDescription' | 'eligibility'>,
): string {
  if (offer.metaDescription && offer.metaDescription.trim().length >= 120) {
    return formatMetaDescription(offer.metaDescription);
  }
  const base =
    offer.metaDescription?.trim() ||
    `${offer.name} (${offer.amount}) by ${offer.brand} — verified US online offer. ${offer.desc}`;
  return formatMetaDescription(
    base,
    offer.eligibility || 'Compare free promotional offer steps and US 18+ sign up eligibility on Reward Radar US.',
  );
}
