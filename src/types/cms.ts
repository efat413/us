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
  offerNameMax: 120,
  offerBrandMax: 80,
  offerAmountMax: 40,
  offerColorMax: 20,
  offerDescMax: 400,
  offerClaimedMax: 40,
  offerBadgeMax: 40,
  offerButtonTextMax: 50,
  offerSlugMax: 120,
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
  if (/^data:image\/(png|jpe?g|webp|gif|x-icon|vnd\.microsoft\.icon);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) return trimmed;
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
    brandTagline: clampStr(input.brandTagline, BLUEPRINT_LIMITS.brandTaglineMax, 'Verified Rewards Platform'),
    logoUrl: sanitizeMediaUrl(input.logoUrl, BLUEPRINT_LIMITS.imageUrlMax),
    faviconUrl: sanitizeMediaUrl(input.faviconUrl, BLUEPRINT_LIMITS.imageUrlMax),
    footerIconUrl: sanitizeMediaUrl(input.footerIconUrl, BLUEPRINT_LIMITS.imageUrlMax),
    topBannerPrefix: clampStr(input.topBannerPrefix, BLUEPRINT_LIMITS.topBannerPrefixMax, 'LIVE'),
    topBannerBadge: clampStr(input.topBannerBadge, BLUEPRINT_LIMITS.topBannerBadgeMax, 'US ONLY'),
    bannerAnnouncements: announcements,
    heroEyebrow: clampStr(input.heroEyebrow, BLUEPRINT_LIMITS.heroEyebrowMax, 'Verified Rewards 2026'),
    heroTitleLine1: clampStr(input.heroTitleLine1, BLUEPRINT_LIMITS.heroTitleMax, 'Get Your Share of'),
    heroTitleLine2: clampStr(input.heroTitleLine2, BLUEPRINT_LIMITS.heroTitleMax, 'Premium US Rewards'),
    heroSubtitle: clampStr(input.heroSubtitle, BLUEPRINT_LIMITS.heroSubtitleMax, 'Verified unclaimed funds and private giveaways.'),
    heroCtaLabel: clampStr(input.heroCtaLabel, BLUEPRINT_LIMITS.heroCtaLabelMax, 'Browse Current Offers'),
    heroImageUrl: sanitizeMediaUrl(input.heroImageUrl, BLUEPRINT_LIMITS.imageUrlMax),
    trustBadges: badges,
    offersHeading: clampStr(input.offersHeading, BLUEPRINT_LIMITS.headingMax, 'Current Openings'),
    offersSubheading: clampStr(input.offersSubheading, BLUEPRINT_LIMITS.subheadingMax, 'Active Today · Verified US Distribution'),
    aboutHeading: clampStr(input.aboutHeading, BLUEPRINT_LIMITS.longHeadingMax, 'Why Americans Trust Reward Radar'),
    aboutSubheading: clampStr(input.aboutSubheading, BLUEPRINT_LIMITS.longSubheadingMax, 'Every listing undergoes manual verification before publishing.'),
    aboutFeature1Title: clampStr(input.aboutFeature1Title, BLUEPRINT_LIMITS.headingMax, 'State & Private Verification'),
    aboutFeature1Desc: clampStr(input.aboutFeature1Desc, BLUEPRINT_LIMITS.featureDescMax, 'We manually vet every offer to ensure compliance with US sweepstakes disclosure rules.'),
    aboutFeature2Title: clampStr(input.aboutFeature2Title, BLUEPRINT_LIMITS.headingMax, 'Direct Digital Dispatch'),
    aboutFeature2Desc: clampStr(input.aboutFeature2Desc, BLUEPRINT_LIMITS.featureDescMax, 'Digital rewards are delivered via secure email links within 48 to 72 hours of verification.'),
    winnersHeading: clampStr(input.winnersHeading, BLUEPRINT_LIMITS.headingMax, 'Verified Hall of Fame'),
    winnersSubheading: clampStr(input.winnersSubheading, BLUEPRINT_LIMITS.subheadingMax, 'Recent verified distributions across the United States.'),
    reviewsHeading: clampStr(input.reviewsHeading, BLUEPRINT_LIMITS.headingMax, 'Customer Voice'),
    reviewsSubheading: clampStr(input.reviewsSubheading, BLUEPRINT_LIMITS.subheadingMax, 'Verified participant ratings from across the US.'),
    ratingScore: clampStr(input.ratingScore, BLUEPRINT_LIMITS.ratingScoreMax, '4.9'),
    totalReviewsText: clampStr(input.totalReviewsText, BLUEPRINT_LIMITS.totalReviewsTextMax, '89,421 Total Reviews'),
    faqHeading: clampStr(input.faqHeading, BLUEPRINT_LIMITS.longHeadingMax, 'Program Details & Trust FAQ'),
    footerDisclaimer: clampStr(input.footerDisclaimer, BLUEPRINT_LIMITS.footerDisclaimerMax, 'Independent reward discovery platform.'),
    footerCopyright: clampStr(input.footerCopyright, BLUEPRINT_LIMITS.footerCopyrightMax, '2026 Reward Radar US. All rights reserved.'),
    footerRegion: clampStr(input.footerRegion, BLUEPRINT_LIMITS.footerRegionMax, 'United States'),
    footerLinksHeading: clampStr(input.footerLinksHeading, BLUEPRINT_LIMITS.legalHeadingMax, 'Legal & Account'),
    privacyPolicyLabel: clampStr(input.privacyPolicyLabel, BLUEPRINT_LIMITS.legalLabelMax, 'Privacy Policy'),
    privacyPolicyUrl: sanitizeLinkUrl(input.privacyPolicyUrl, BLUEPRINT_LIMITS.urlMax),
    privacyPolicyContent: clampStr(
      input.privacyPolicyContent,
      BLUEPRINT_LIMITS.legalContentMax,
      'We respect your privacy and use 256-bit SSL encryption to protect your information. We never sell your personal registration details to unauthorized third parties.',
    ),
    termsOfServiceLabel: clampStr(input.termsOfServiceLabel, BLUEPRINT_LIMITS.legalLabelMax, 'Terms of Service'),
    termsOfServiceUrl: sanitizeLinkUrl(input.termsOfServiceUrl, BLUEPRINT_LIMITS.urlMax),
    termsOfServiceContent: clampStr(
      input.termsOfServiceContent,
      BLUEPRINT_LIMITS.legalContentMax,
      'Participation is open to legal residents of the United States aged 18 or older. Offers are subject to partner availability and verification rules.',
    ),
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
    claimed: clampStr(input.claimed, BLUEPRINT_LIMITS.offerClaimedMax, '1.2k+'),
    badgeText: (input.badgeText ?? '').trim().slice(0, BLUEPRINT_LIMITS.offerBadgeMax),
    buttonText: (input.buttonText ?? '').trim().slice(0, BLUEPRINT_LIMITS.offerButtonTextMax),
    slug: slugifyOfferTitle(input.slug ?? '').slice(0, BLUEPRINT_LIMITS.offerSlugMax),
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

export function buildOfferSlugMaps(offers: Array<Pick<OfferItem, 'id' | 'name'> & { slug?: string }>): {
  offerSlugById: Map<string, string>;
  offerIdBySlug: Map<string, string>;
} {
  const slugById = new Map<string, string>();
  const idBySlug = new Map<string, string>();
  const usedSlugs = new Set<string>(RESERVED_ROOT_SEGMENTS);

  for (const offer of offers) {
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

