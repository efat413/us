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

export interface CategoryOverride {
  label?: string;
  description?: string;
}

export function sanitizeCategoryOverrides(
  input?: Record<string, CategoryOverride> | null,
): Record<string, CategoryOverride> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return {};
  const allowedSlugs = new Set(OFFER_CATEGORIES.map((c) => c.slug));
  const out: Record<string, CategoryOverride> = {};
  for (const [slug, val] of Object.entries(input)) {
    if (!allowedSlugs.has(slug) || !val || typeof val !== 'object') continue;
    const label = typeof val.label === 'string' ? val.label.trim().slice(0, 60) : '';
    const description =
      typeof val.description === 'string' ? val.description.trim().slice(0, 320) : '';
    if (label || description) {
      out[slug] = {
        ...(label ? { label } : {}),
        ...(description ? { description } : {}),
      };
    }
  }
  return out;
}

export function getResolvedCategories(
  categoryOverrides?: Record<string, CategoryOverride> | null,
): OfferCategoryInfo[] {
  return OFFER_CATEGORIES.map((cat) => {
    const ov = categoryOverrides?.[cat.slug];
    return {
      slug: cat.slug,
      label: ov?.label?.trim() || cat.label,
      description: ov?.description?.trim() || cat.description,
    };
  });
}

export function getCategorySlug(categoryLabel: string): string {
  const normalized = categoryLabel.trim().toLowerCase();
  const matched = OFFER_CATEGORIES.find(
    (c) => c.label.toLowerCase() === normalized || c.slug === normalized,
  );
  if (matched) return matched.slug;
  return slugifyOfferTitle(categoryLabel) || 'gift-cards';
}

export function getCategoryBySlug(
  slug: string,
  categoryOverrides?: Record<string, CategoryOverride> | null,
): OfferCategoryInfo | null {
  const normalized = slug.trim().toLowerCase();
  const resolved = getResolvedCategories(categoryOverrides);
  const exact = resolved.find((c) => c.slug === normalized);
  if (exact) return exact;
  // Also allow matching by customized label slug fallback
  return resolved.find((c) => slugifyOfferTitle(c.label) === normalized) ?? null;
}

export function getActiveCategories(
  offers: ReadonlyArray<{ category?: string; active?: boolean }>,
  categoryOverrides?: Record<string, CategoryOverride> | null,
): OfferCategoryInfo[] {
  const activeSlugs = new Set<string>();
  for (const offer of offers) {
    if (offer.active === false) continue;
    activeSlugs.add(getCategorySlug(offer.category || DEFAULT_OFFER_CATEGORY));
  }
  return getResolvedCategories(categoryOverrides).filter((cat) => activeSlugs.has(cat.slug));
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
  landingCopy?: LandingPageCopy;
  offerLandingOverrides?: Record<string, OfferLandingOverride>;
  siteCopy?: SiteCopyConfig;
  categoryOverrides?: Record<string, CategoryOverride>;
}

export interface SiteCopyConfig {
  // Header & buttons
  skipToContentLabel: string;
  headerSignInLabel: string;
  headerAccountLabel: string;
  headerCustomizeLabel: string;
  footerSignInLabel: string;
  footerAccountLabel: string;
  footerCustomizeLabel: string;
  // Homepage copy
  heroImageAltTemplate: string;
  categoriesLabel: string;
  offerCardCtaFallback: string;
  offerCardDetailsLabel: string;
  offerCardHiddenLabel: string;
  emptyOffersHeading: string;
  emptyOffersMessage: string;
  aboutSeoParagraph: string;
  aboutPolicyLinkLabel: string;
  aboutContactLinkLabel: string;
  // Footer copy
  footerCategoriesHeading: string;
  footerEmptyCategoriesLabel: string;
  footerAboutLabel: string;
  footerContactLabel: string;
  footerOfferDisclosureLabel: string;
  footerAdvertisingDisclosureLabel: string;
  footerBrandDisclaimerLabel: string;
  footerRegionPrimary: string;
  // About page
  aboutBreadcrumbLabel: string;
  aboutPageHeadingTemplate: string;
  aboutDeskHeading: string;
  aboutStep1Title: string;
  aboutStep1Desc: string;
  aboutStep2Title: string;
  aboutStep2Desc: string;
  aboutContactButtonLabel: string;
  aboutBrowseButtonLabel: string;
  // Contact page
  contactBreadcrumbLabel: string;
  contactPageHeading: string;
  contactIntroText: string;
  contactEmailLabel: string;
  contactLocationLabel: string;
  contactExpiredTitle: string;
  contactExpiredDesc: string;
  contactComplianceTitle: string;
  contactCompliancePrefix: string;
  contactComplianceLinkLabel: string;
  contactPolicyButtonLabel: string;
  contactBrowseButtonLabel: string;
  // Legal pages
  privacySubheading: string;
  termsSubheading: string;
  // Disclosures page
  disclosuresBreadcrumbLabel: string;
  disclosuresPageHeading: string;
  disclosuresPageSubtitle: string;
  offerDisclosureTitle: string;
  offerDisclosureBody: string;
  advertisingDisclosureTitle: string;
  advertisingDisclosureBody: string;
  brandDisclaimerTitle: string;
  brandDisclaimerBody: string;
  disclosuresReportLinkLabel: string;
  // Category page
  categoryBadgeLabel: string;
  categoryAllLabel: string;
  categoryEmptyHeading: string;
  categoryEmptyMessage: string;
  categoryBrowseAllLabel: string;
  categoryDetailsLabel: string;
  categoryReviewHeadingTemplate: string;
  categoryReview1Title: string;
  categoryReview1DescTemplate: string;
  categoryReview2Title: string;
  categoryReview2Prefix: string;
  categoryReviewPolicyLink: string;
  categoryReviewDisclosuresLink: string;
  categoryReviewReportLink: string;
}

export const DEFAULT_SITE_COPY: SiteCopyConfig = {
  skipToContentLabel: 'Skip to main content',
  headerSignInLabel: 'SIGN IN',
  headerAccountLabel: 'ACCOUNT',
  headerCustomizeLabel: 'CUSTOMIZE',
  footerSignInLabel: 'Sign In / Register',
  footerAccountLabel: 'My Account',
  footerCustomizeLabel: 'Customize Site',
  heroImageAltTemplate: '{site} verified US rewards showcase',
  categoriesLabel: 'Categories:',
  offerCardCtaFallback: 'CLAIM REWARD',
  offerCardDetailsLabel: 'Eligibility & Details →',
  offerCardHiddenLabel: 'HIDDEN',
  emptyOffersHeading: 'No active listings published yet.',
  emptyOffersMessage:
    'All listings are loaded directly from your hosting database. Sign in to the Admin Panel to publish offers.',
  aboutSeoParagraph:
    '{site} curates verified US online offers, free promotional offers, exclusive online offers, and consumer offers USA — helping US residents compare the latest US promotional deals, special offers online, and online sign up offers in one transparent directory.',
  aboutPolicyLinkLabel: 'Read Full Editorial Policy',
  aboutContactLinkLabel: 'Contact Verification Desk',
  footerCategoriesHeading: 'Categories',
  footerEmptyCategoriesLabel: 'All Verified Offers',
  footerAboutLabel: 'About & Editorial Policy',
  footerContactLabel: 'Contact Us',
  footerOfferDisclosureLabel: 'Offer Disclosure',
  footerAdvertisingDisclosureLabel: 'Advertising Disclosure',
  footerBrandDisclaimerLabel: 'Brand Disclaimer',
  footerRegionPrimary: '',
  aboutBreadcrumbLabel: 'About & Editorial Policy',
  aboutPageHeadingTemplate: 'About {site}',
  aboutDeskHeading: 'Editorial Verification Desk',
  aboutStep1Title: '1. Destination & HTTPS Check',
  aboutStep1Desc:
    'Every partner portal or official registry URL is manually checked for active status and HTTPS security.',
  aboutStep2Title: '2. Clear US 18+ Terms',
  aboutStep2Desc:
    'Each offer page summarizes eligibility rules, required verification steps, and independent source attribution.',
  aboutContactButtonLabel: 'Contact Editorial Team',
  aboutBrowseButtonLabel: 'Browse Active Offers',
  contactBreadcrumbLabel: 'Contact Us',
  contactPageHeading: 'Contact Us',
  contactIntroText:
    'Have a question about an offer listing, want to report an expired link, or need clarification on our editorial review standards? Reach our US editorial desk directly.',
  contactEmailLabel: 'Editorial Email',
  contactLocationLabel: 'Desk Coverage',
  contactExpiredTitle: 'Report an Expired Offer',
  contactExpiredDesc:
    'Include the offer URL and what you observed so our desk can review or archive the listing promptly.',
  contactComplianceTitle: 'Editorial & Trademark Inquiries',
  contactCompliancePrefix: 'For listing corrections or compliance questions, also see our',
  contactComplianceLinkLabel: 'Disclosures & Brand Disclaimers',
  contactPolicyButtonLabel: 'Editorial Policy',
  contactBrowseButtonLabel: 'Browse Active Offers',
  privacySubheading: 'Overview & Data Protection',
  termsSubheading: 'Directory Usage & US Eligibility',
  disclosuresBreadcrumbLabel: 'Disclosures & Disclaimers',
  disclosuresPageHeading: 'Disclosures & Brand Disclaimers',
  disclosuresPageSubtitle:
    'Program sponsorship, advertising compensation, and independent trademark notices.',
  offerDisclosureTitle: 'Offer Disclosure',
  offerDisclosureBody:
    "This offer is sponsored by a third-party partner. Participation may require completing additional steps and meeting the offer's eligibility requirements. Rewards are subject to the partner's terms, verification, and approval.",
  advertisingDisclosureTitle: 'Advertising Disclosure',
  advertisingDisclosureBody:
    '{site} may receive compensation when visitors participate in offers through links on this website. This does not affect the terms or eligibility requirements of individual offers.',
  brandDisclaimerTitle: 'Brand Disclaimer',
  brandDisclaimerBody:
    'All trademarks and brand names belong to their respective owners. {site} is an independent promotional website and is not affiliated with or endorsed by the brands featured unless expressly stated.',
  disclosuresReportLinkLabel: 'Report an Issue / Contact Us',
  categoryBadgeLabel: 'US Offer Category',
  categoryAllLabel: 'All Categories',
  categoryEmptyHeading: 'No active listings in this category right now',
  categoryEmptyMessage: 'Explore all verified US rewards on our main directory.',
  categoryBrowseAllLabel: 'Browse All Offers',
  categoryDetailsLabel: 'Details & Steps',
  categoryReviewHeadingTemplate: 'How We Review {category} Listings',
  categoryReview1Title: 'Manual Link & HTTPS Verification',
  categoryReview1DescTemplate:
    'Every listing in {category} is checked for active destination availability, HTTPS encryption, and clear US 18+ eligibility requirements before appearing in this directory.',
  categoryReview2Title: 'Transparent Sponsor Disclosures',
  categoryReview2Prefix: 'Read our',
  categoryReviewPolicyLink: 'Editorial Policy',
  categoryReviewDisclosuresLink: 'Offer & Advertising Disclosures',
  categoryReviewReportLink: 'report an expired link',
};

export function sanitizeSiteCopy(input?: Partial<SiteCopyConfig> | null): SiteCopyConfig {
  const src = input && typeof input === 'object' ? input : {};
  const pick = (key: keyof SiteCopyConfig, max = 300, allowEmpty = false): string => {
    const raw = src[key];
    const fallback = DEFAULT_SITE_COPY[key];
    if (typeof raw !== 'string') return fallback;
    const trimmed = raw.trim();
    if (!trimmed) return allowEmpty ? '' : fallback;
    return trimmed.slice(0, max);
  };

  return {
    skipToContentLabel: pick('skipToContentLabel', 60),
    headerSignInLabel: pick('headerSignInLabel', 32),
    headerAccountLabel: pick('headerAccountLabel', 32),
    headerCustomizeLabel: pick('headerCustomizeLabel', 32),
    footerSignInLabel: pick('footerSignInLabel', 48),
    footerAccountLabel: pick('footerAccountLabel', 48),
    footerCustomizeLabel: pick('footerCustomizeLabel', 48),
    heroImageAltTemplate: pick('heroImageAltTemplate', 160),
    categoriesLabel: pick('categoriesLabel', 40),
    offerCardCtaFallback: pick('offerCardCtaFallback', 48),
    offerCardDetailsLabel: pick('offerCardDetailsLabel', 60),
    offerCardHiddenLabel: pick('offerCardHiddenLabel', 24),
    emptyOffersHeading: pick('emptyOffersHeading', 120),
    emptyOffersMessage: pick('emptyOffersMessage', 320),
    aboutSeoParagraph: pick('aboutSeoParagraph', 600),
    aboutPolicyLinkLabel: pick('aboutPolicyLinkLabel', 60),
    aboutContactLinkLabel: pick('aboutContactLinkLabel', 60),
    footerCategoriesHeading: pick('footerCategoriesHeading', 48),
    footerEmptyCategoriesLabel: pick('footerEmptyCategoriesLabel', 60),
    footerAboutLabel: pick('footerAboutLabel', 60),
    footerContactLabel: pick('footerContactLabel', 60),
    footerOfferDisclosureLabel: pick('footerOfferDisclosureLabel', 60),
    footerAdvertisingDisclosureLabel: pick('footerAdvertisingDisclosureLabel', 60),
    footerBrandDisclaimerLabel: pick('footerBrandDisclaimerLabel', 60),
    footerRegionPrimary: pick('footerRegionPrimary', 60, true),
    aboutBreadcrumbLabel: pick('aboutBreadcrumbLabel', 60),
    aboutPageHeadingTemplate: pick('aboutPageHeadingTemplate', 100),
    aboutDeskHeading: pick('aboutDeskHeading', 80),
    aboutStep1Title: pick('aboutStep1Title', 80),
    aboutStep1Desc: pick('aboutStep1Desc', 320),
    aboutStep2Title: pick('aboutStep2Title', 80),
    aboutStep2Desc: pick('aboutStep2Desc', 320),
    aboutContactButtonLabel: pick('aboutContactButtonLabel', 48),
    aboutBrowseButtonLabel: pick('aboutBrowseButtonLabel', 48),
    contactBreadcrumbLabel: pick('contactBreadcrumbLabel', 60),
    contactPageHeading: pick('contactPageHeading', 80),
    contactIntroText: pick('contactIntroText', 400),
    contactEmailLabel: pick('contactEmailLabel', 48),
    contactLocationLabel: pick('contactLocationLabel', 48),
    contactExpiredTitle: pick('contactExpiredTitle', 80),
    contactExpiredDesc: pick('contactExpiredDesc', 320),
    contactComplianceTitle: pick('contactComplianceTitle', 80),
    contactCompliancePrefix: pick('contactCompliancePrefix', 160),
    contactComplianceLinkLabel: pick('contactComplianceLinkLabel', 80),
    contactPolicyButtonLabel: pick('contactPolicyButtonLabel', 48),
    contactBrowseButtonLabel: pick('contactBrowseButtonLabel', 48),
    privacySubheading: pick('privacySubheading', 100),
    termsSubheading: pick('termsSubheading', 100),
    disclosuresBreadcrumbLabel: pick('disclosuresBreadcrumbLabel', 60),
    disclosuresPageHeading: pick('disclosuresPageHeading', 100),
    disclosuresPageSubtitle: pick('disclosuresPageSubtitle', 240),
    offerDisclosureTitle: pick('offerDisclosureTitle', 80),
    offerDisclosureBody: pick('offerDisclosureBody', 1000),
    advertisingDisclosureTitle: pick('advertisingDisclosureTitle', 80),
    advertisingDisclosureBody: pick('advertisingDisclosureBody', 1000),
    brandDisclaimerTitle: pick('brandDisclaimerTitle', 80),
    brandDisclaimerBody: pick('brandDisclaimerBody', 1000),
    disclosuresReportLinkLabel: pick('disclosuresReportLinkLabel', 60),
    categoryBadgeLabel: pick('categoryBadgeLabel', 60),
    categoryAllLabel: pick('categoryAllLabel', 48),
    categoryEmptyHeading: pick('categoryEmptyHeading', 120),
    categoryEmptyMessage: pick('categoryEmptyMessage', 240),
    categoryBrowseAllLabel: pick('categoryBrowseAllLabel', 48),
    categoryDetailsLabel: pick('categoryDetailsLabel', 48),
    categoryReviewHeadingTemplate: pick('categoryReviewHeadingTemplate', 100),
    categoryReview1Title: pick('categoryReview1Title', 80),
    categoryReview1DescTemplate: pick('categoryReview1DescTemplate', 360),
    categoryReview2Title: pick('categoryReview2Title', 80),
    categoryReview2Prefix: pick('categoryReview2Prefix', 60),
    categoryReviewPolicyLink: pick('categoryReviewPolicyLink', 60),
    categoryReviewDisclosuresLink: pick('categoryReviewDisclosuresLink', 60),
    categoryReviewReportLink: pick('categoryReviewReportLink', 60),
  };
}

export function resolveSiteCopy(siteConfig?: Pick<SiteConfig, 'siteCopy'> | null): SiteCopyConfig {
  return sanitizeSiteCopy(siteConfig?.siteCopy);
}

export function applySiteCopyTemplate(
  template: string,
  vars: { site?: string; category?: string },
): string {
  let out = template || '';
  if (vars.site !== undefined) {
    out = out.replace(/\{site\}/gi, vars.site);
  }
  if (vars.category !== undefined) {
    out = out.replace(/\{category\}/gi, vars.category);
  }
  return out;
}

export type BannerAspectRatio = '16/9' | '3/2' | '4/3' | 'auto';
export type BannerFitMode = 'cover' | 'contain';
export type BannerFocusPosition = 'center' | 'top' | 'bottom';

export const BANNER_ASPECT_OPTIONS: ReadonlyArray<{
  value: BannerAspectRatio;
  label: string;
  recommendedPx: string;
  minPx: string;
  ratio: number | null;
  aspectClass: string;
  width: number;
  height: number;
  hint: string;
}> = [
  {
    value: '16/9',
    label: '16:9 Widescreen (Recommended)',
    recommendedPx: '1200 × 675 px (or 1600 × 900 px)',
    minPx: '800 × 450 px',
    ratio: 16 / 9,
    aspectClass: 'aspect-[16/9]',
    width: 1200,
    height: 675,
    hint: 'Best universal size for homepage cards, single offer hero, and Google/social shares.',
  },
  {
    value: '3/2',
    label: '3:2 Classic Banner',
    recommendedPx: '1200 × 800 px (or 1500 × 1000 px)',
    minPx: '900 × 600 px',
    ratio: 3 / 2,
    aspectClass: 'aspect-[3/2]',
    width: 1200,
    height: 800,
    hint: 'Slightly taller landscape frame ideal for promotional graphics with stacked text.',
  },
  {
    value: '4/3',
    label: '4:3 Editorial Card',
    recommendedPx: '1200 × 900 px (or 1600 × 1200 px)',
    minPx: '800 × 600 px',
    ratio: 4 / 3,
    aspectClass: 'aspect-[4/3]',
    width: 1200,
    height: 900,
    hint: 'Matches the built-in preset reward images (1200×896) with zero side or top clipping.',
  },
  {
    value: 'auto',
    label: 'Auto (Original Image Height)',
    recommendedPx: '1200 px wide (any landscape height)',
    minPx: '800 px wide',
    ratio: null,
    aspectClass: '',
    width: 1200,
    height: 675,
    hint: 'Shows the full uploaded single-offer banner at its exact original aspect ratio without cropping.',
  },
];

export interface LandingPageCopy {
  // Banner framing & display
  bannerAspect: BannerAspectRatio;
  bannerFit: BannerFitMode;
  bannerPosition: BannerFocusPosition;
  syncCardAspect: boolean;
  showBannerCaptionBar: boolean;
  // Single-offer sticky header nav
  navOverview: string;
  navHowToClaim: string;
  navEligibility: string;
  navFaq: string;
  // Breadcrumb & utility bar
  breadcrumbHome: string;
  backToOffersLabel: string;
  copyLinkLabel: string;
  copiedLinkLabel: string;
  // Hero metadata, metrics & CTA
  verifiedPrefix: string;
  draftStatusLabel: string;
  amountKickerSuffix: string;
  metricRewardLabel: string;
  metricCostLabel: string;
  metricCostValue: string;
  metricAudienceLabel: string;
  metricAudienceValue: string;
  secondaryCtaLabel: string;
  heroDisclosureText: string;
  heroDisclosureLinkLabel: string;
  bannerCaptionFallback: string;
  bannerDefaultBadgeFallback: string;
  bannerCheckedPrefix: string;
  // 4-column quick facts bar
  factValueLabel: string;
  factBrandLabel: string;
  factStatusLabel: string;
  factStatusActive: string;
  factStatusDraft: string;
  factReviewedLabel: string;
  // Section 01: Overview
  overviewKicker: string;
  overviewHeadingTemplate: string;
  overviewVerifyNote: string;
  highlightsTitle: string;
  highlightsLines: string;
  beforeBeginTitle: string;
  beforeBeginLines: string;
  // Section 02: Steps
  stepsKicker: string;
  stepsHeadingTemplate: string;
  stepsSubheading: string;
  stepsReviewedSuffix: string;
  stepsCompleteMessage: string;
  // Section 03: Eligibility
  eligibilityKicker: string;
  eligibilityHeading: string;
  eligibilityDefaultText: string;
  whoCanJoinTitle: string;
  whoCanJoinLines: string;
  conditionsTitle: string;
  conditionsLines: string;
  termsSummaryTitle: string;
  // Section 04: Specs table
  factsKicker: string;
  factsHeadingTemplate: string;
  tableProgramNameLabel: string;
  tableBrandLabel: string;
  tableValueLabel: string;
  tableFeeLabel: string;
  tableFeeValue: string;
  tableCategoryLabel: string;
  tableRegionLabel: string;
  tableRegionValue: string;
  tableAgeLabel: string;
  tableAgeValue: string;
  tablePortalLabel: string;
  tablePortalValue: string;
  tableSourceLabel: string;
  tableSourceFallback: string;
  tableCheckedLabel: string;
  tableReviewedByLabel: string;
  // Section 05: FAQ
  faqKicker: string;
  faqHeading: string;
  // Editorial verification box
  editorialBoxTitle: string;
  editorialReviewedByPrefix: string;
  editorialSourceLabel: string;
  editorialIndependentNote: string;
  relatedTopicsLabel: string;
  linkEditorialPolicy: string;
  linkOfferDisclosure: string;
  linkAdvertisingDisclosure: string;
  linkBrandDisclaimer: string;
  linkReportExpired: string;
  // Desktop sticky sidebar
  sidebarFeeLabel: string;
  sidebarResidencyLabel: string;
  sidebarResidencyValue: string;
  sidebarAgeLabel: string;
  sidebarAgeValue: string;
  sidebarVerifiedLabel: string;
  sidebarShareLabel: string;
  sidebarCopiedShortLabel: string;
  sidebarDisclosurePrefix: string;
  sidebarDisclosuresLink: string;
  sidebarReportLink: string;
  sidebarCategoriesTitle: string;
  // Closing conversion band
  closingEyebrowTemplate: string;
  closingHeadingTemplate: string;
  closingSubheading: string;
  closingFootnote: string;
  // Related offers section
  relatedHeadingTemplate: string;
  relatedSubheading: string;
  relatedViewAllLabel: string;
  relatedCardActionLabel: string;
  // Expired / not found states
  expiredTitle: string;
  expiredMessage: string;
  notFoundTitle: string;
  notFoundMessage: string;
  browseActiveLabel: string;
  alternativesHeading: string;
}

export interface OfferLandingOverride {
  ctaColor?: string;
  headlineHighlightColor?: string;
  headlineHighlightText?: string;
  bannerFit?: BannerFitMode | '';
  bannerPosition?: BannerFocusPosition | '';
  amountKicker?: string;
  metricCostValue?: string;
  metricAudienceValue?: string;
  secondaryCtaLabel?: string;
  heroDisclosureText?: string;
  overviewHeading?: string;
  highlightsLines?: string;
  beforeBeginLines?: string;
  stepsHeading?: string;
  stepsSubheading?: string;
  eligibilityHeading?: string;
  whoCanJoinLines?: string;
  conditionsLines?: string;
  factsHeading?: string;
  faqHeading?: string;
  customFaqs?: string;
  closingEyebrow?: string;
  closingHeading?: string;
  closingSubheading?: string;
  closingCtaLabel?: string;
  closingFootnote?: string;
}

export const DEFAULT_LANDING_CTA_COLOR = '#BF0A30';
export const CTA_COLOR_SWATCHES = [
  '#BF0A30',
  '#002868',
  '#16A34A',
  '#00A859',
  '#0D9488',
  '#7C3AED',
  '#EA580C',
  '#0F172A',
] as const;

export function normalizeHexColor(raw?: string | null): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  const shortMatch = trimmed.match(/^#([0-9a-fA-F]{3})$/);
  if (shortMatch) {
    const [r, g, b] = shortMatch[1].split('');
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  return null;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    Number.parseInt(clean.slice(0, 2), 16),
    Number.parseInt(clean.slice(2, 4), 16),
    Number.parseInt(clean.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return `#${[clamp(r), clamp(g), clamp(b)]
    .map((n) => n.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()}`;
}

function getRelativeLuminance(r: number, g: number, b: number): number {
  const linearize = (channel: number) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
}

export interface OfferLandingTheme {
  ctaColor: string;
  ctaHoverColor: string;
  ctaTextColor: string;
  ctaShadowRgba: string;
  highlightColor: string;
  highlightUnderlineRgba: string;
  isCustomCta: boolean;
  isMatchingHeadline: boolean;
}

export function resolveOfferLandingTheme(
  override?: Pick<OfferLandingOverride, 'ctaColor' | 'headlineHighlightColor'> | null,
): OfferLandingTheme {
  const customCta = normalizeHexColor(override?.ctaColor);
  const ctaColor = customCta ?? DEFAULT_LANDING_CTA_COLOR;
  const [r, g, b] = hexToRgb(ctaColor);
  const lum = getRelativeLuminance(r, g, b);

  // Darken slightly for hover; if already very dark (e.g. #0F172A), lighten slightly
  const ctaHoverColor =
    lum < 0.045 ? rgbToHex(r + 22, g + 26, b + 36) : rgbToHex(r * 0.83, g * 0.83, b * 0.83);
  const ctaTextColor = lum > 0.42 ? '#0F172A' : '#FFFFFF';
  const ctaShadowRgba = `rgba(${r}, ${g}, ${b}, 0.55)`;

  const rawHighlight = (override?.headlineHighlightColor ?? '').trim();
  const isMatchingHeadline = rawHighlight.toLowerCase() === 'match';
  const customHighlight = isMatchingHeadline ? null : normalizeHexColor(rawHighlight);
  const highlightColor = isMatchingHeadline
    ? ctaColor
    : (customHighlight ?? DEFAULT_LANDING_CTA_COLOR);
  const [hr, hg, hb] = hexToRgb(highlightColor);

  return {
    ctaColor,
    ctaHoverColor,
    ctaTextColor,
    ctaShadowRgba,
    highlightColor,
    highlightUnderlineRgba: `rgba(${hr}, ${hg}, ${hb}, 0.28)`,
    isCustomCta: Boolean(customCta),
    isMatchingHeadline,
  };
}

export const DEFAULT_LANDING_COPY: LandingPageCopy = {
  bannerAspect: '16/9',
  bannerFit: 'cover',
  bannerPosition: 'center',
  syncCardAspect: true,
  showBannerCaptionBar: true,
  navOverview: 'Overview',
  navHowToClaim: 'How to Claim',
  navEligibility: 'Eligibility',
  navFaq: 'FAQ',
  breadcrumbHome: 'Home',
  backToOffersLabel: 'All offers',
  copyLinkLabel: 'Copy link',
  copiedLinkLabel: 'Link copied',
  verifiedPrefix: 'Verified',
  draftStatusLabel: 'Hidden draft',
  amountKickerSuffix: 'Reward Opportunity',
  metricRewardLabel: 'Reward value',
  metricCostLabel: 'Entry Fee',
  metricCostValue: 'No Fee to Access the Offer',
  metricAudienceLabel: 'Audience',
  metricAudienceValue: 'US Residents 18+',
  secondaryCtaLabel: 'See how it works',
  heroDisclosureText: 'Opens external HTTPS partner portal · Sponsored listing',
  heroDisclosureLinkLabel: 'Offer disclosure',
  bannerCaptionFallback: 'Editorially reviewed listing',
  bannerDefaultBadgeFallback: 'Verified US Offer',
  bannerCheckedPrefix: 'Checked',
  factValueLabel: 'Program value',
  factBrandLabel: 'Featured brand',
  factStatusLabel: 'Editorial status',
  factStatusActive: 'Partner Link Reviewed',
  factStatusDraft: 'Archived Draft',
  factReviewedLabel: 'Last reviewed',
  overviewKicker: '01. Program overview',
  overviewHeadingTemplate: 'What to know about {name}',
  overviewVerifyNote:
    'Published inside our {category} directory, this listing is checked against our editorial verification standards to confirm active destination access, HTTPS security, and disclosed US participation rules.',
  highlightsTitle: 'Key program highlights',
  highlightsLines: [
    'Stated reward value of {amount}',
    'Simple survey-style entry with $0 cost to participate',
    'Selected participants are contacted directly via email',
  ].join('\n'),
  beforeBeginTitle: 'Before you begin',
  beforeBeginLines: [
    'Active personal email address (used for selection & reward delivery)',
    'Accurate US residential details (18+ verification)',
    'Standard browser with VPN or ad-blockers paused',
  ].join('\n'),
  stepsKicker: '02. Step-by-step guide',
  stepsHeadingTemplate: 'How to claim {name}',
  stepsSubheading:
    'Open the offer link via the action button, complete the short survey with your email, and watch your inbox if selected.',
  stepsReviewedSuffix: 'reviewed',
  stepsCompleteMessage:
    'All steps reviewed. Click below to open the {brand} offer link and submit your email.',
  eligibilityKicker: '03. Qualification rules',
  eligibilityHeading: 'Eligibility requirements & terms',
  eligibilityDefaultText:
    'Open to legal residents of the 50 United States and Washington, DC aged 18 or older with a valid email address.',
  whoCanJoinTitle: 'Who can participate',
  whoCanJoinLines: [
    'Legal residents of the 50 United States & DC',
    'Individuals aged 18 years or older',
    'New participants for the current promotion cycle',
    'Users submitting a valid personal email address',
  ].join('\n'),
  conditionsTitle: 'Important conditions',
  conditionsLines: [
    'Typically limited to one entry per household',
    'Complete the short survey steps and submit your email',
    'Gift cards & rewards are issued to selected participants',
    'All reward notifications & delivery happen via email',
  ].join('\n'),
  termsSummaryTitle: 'Official terms summary',
  factsKicker: '04. Quick reference',
  factsHeadingTemplate: '{brand} {amount} program summary',
  tableProgramNameLabel: 'Program Name',
  tableBrandLabel: 'Featured Brand',
  tableValueLabel: 'Stated Reward Value',
  tableFeeLabel: 'Participation Fee',
  tableFeeValue: '$0 to enter (short survey & email submission required)',
  tableCategoryLabel: 'Category',
  tableRegionLabel: 'Eligible Region',
  tableRegionValue: 'United States (50 States & DC)',
  tableAgeLabel: 'Minimum Age',
  tableAgeValue: '18 years or older',
  tablePortalLabel: 'Destination Portal',
  tablePortalValue: 'External HTTPS Partner Page',
  tableSourceLabel: 'Offer Destination',
  tableSourceFallback: 'External Partner Portal',
  tableCheckedLabel: 'Last Editorial Check',
  tableReviewedByLabel: 'Reviewed By',
  faqKicker: '05. Common questions',
  faqHeading: 'Frequently asked questions',
  editorialBoxTitle: 'Editorial verification & disclosures',
  editorialReviewedByPrefix: 'Reviewed by',
  editorialSourceLabel: 'Source:',
  editorialIndependentNote:
    '{site} is an independent directory and may receive compensation when visitors participate via outbound links. All trademarks belong to their respective owners.',
  relatedTopicsLabel: 'Related topics:',
  linkEditorialPolicy: 'Editorial Policy',
  linkOfferDisclosure: 'Offer Disclosure',
  linkAdvertisingDisclosure: 'Advertising Disclosure',
  linkBrandDisclaimer: 'Brand Disclaimer',
  linkReportExpired: 'Report expired link',
  sidebarFeeLabel: 'Entry fee',
  sidebarResidencyLabel: 'Residency',
  sidebarResidencyValue: 'United States',
  sidebarAgeLabel: 'Minimum age',
  sidebarAgeValue: '18+ years',
  sidebarVerifiedLabel: 'Last verified',
  sidebarShareLabel: 'Share',
  sidebarCopiedShortLabel: 'Copied',
  sidebarDisclosurePrefix: 'Sponsored external listing',
  sidebarDisclosuresLink: 'Disclosures',
  sidebarReportLink: 'Report issue',
  sidebarCategoriesTitle: 'Browse US categories',
  closingEyebrowTemplate: '{brand} · {amount} Reward · US Residents 18+',
  closingHeadingTemplate: 'Ready to check eligibility for {name}?',
  closingSubheading:
    'Click the action button to open the offer link, complete the short survey steps, and submit your valid email so you can be contacted if selected.',
  closingFootnote: 'Free to open · Sponsored partner link',
  relatedHeadingTemplate: 'More verified {category} & US offers',
  relatedSubheading: 'Compare similar reviewed reward programs available to US residents.',
  relatedViewAllLabel: 'View all offers',
  relatedCardActionLabel: 'Open offer page',
  expiredTitle: 'This Offer Has Expired',
  expiredMessage:
    'This promotion is no longer active or has been retired by our editorial team. Browse currently verified US offers below.',
  notFoundTitle: 'Offer Not Found',
  notFoundMessage:
    'This reward listing may have moved or no longer exists. Explore currently active verified US offers below.',
  browseActiveLabel: 'Browse Active Offers',
  alternativesHeading: 'Current Verified Alternatives',
};

export function getBannerAspectMeta(aspect?: BannerAspectRatio) {
  return (
    BANNER_ASPECT_OPTIONS.find((item) => item.value === aspect) ?? BANNER_ASPECT_OPTIONS[0]
  );
}

export function sanitizeLandingCopy(input?: Partial<LandingPageCopy> | null): LandingPageCopy {
  const src = input && typeof input === 'object' ? input : {};
  const pickShort = (key: keyof LandingPageCopy, max = 120): string => {
    const raw = src[key];
    const fallback = String(DEFAULT_LANDING_COPY[key]);
    if (typeof raw !== 'string') return fallback;
    const trimmed = raw.trim();
    return trimmed ? trimmed.slice(0, max) : fallback;
  };
  const pickMultiline = (key: keyof LandingPageCopy, max = 900): string => {
    const raw = src[key];
    const fallback = String(DEFAULT_LANDING_COPY[key]);
    if (typeof raw !== 'string') return fallback;
    const cleaned = raw
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .join('\n')
      .slice(0, max);
    return cleaned || fallback;
  };
  const bannerAspect: BannerAspectRatio =
    src.bannerAspect === '16/9' ||
    src.bannerAspect === '3/2' ||
    src.bannerAspect === '4/3' ||
    src.bannerAspect === 'auto'
      ? src.bannerAspect
      : DEFAULT_LANDING_COPY.bannerAspect;
  const bannerFit: BannerFitMode =
    src.bannerFit === 'cover' || src.bannerFit === 'contain'
      ? src.bannerFit
      : DEFAULT_LANDING_COPY.bannerFit;
  const bannerPosition: BannerFocusPosition =
    src.bannerPosition === 'center' ||
    src.bannerPosition === 'top' ||
    src.bannerPosition === 'bottom'
      ? src.bannerPosition
      : DEFAULT_LANDING_COPY.bannerPosition;

  return {
    bannerAspect,
    bannerFit,
    bannerPosition,
    syncCardAspect:
      typeof src.syncCardAspect === 'boolean'
        ? src.syncCardAspect
        : DEFAULT_LANDING_COPY.syncCardAspect,
    showBannerCaptionBar:
      typeof src.showBannerCaptionBar === 'boolean'
        ? src.showBannerCaptionBar
        : DEFAULT_LANDING_COPY.showBannerCaptionBar,
    navOverview: pickShort('navOverview', 36),
    navHowToClaim: pickShort('navHowToClaim', 36),
    navEligibility: pickShort('navEligibility', 36),
    navFaq: pickShort('navFaq', 36),
    breadcrumbHome: pickShort('breadcrumbHome', 36),
    backToOffersLabel: pickShort('backToOffersLabel', 48),
    copyLinkLabel: pickShort('copyLinkLabel', 40),
    copiedLinkLabel: pickShort('copiedLinkLabel', 40),
    verifiedPrefix: pickShort('verifiedPrefix', 40),
    draftStatusLabel: pickShort('draftStatusLabel', 40),
    amountKickerSuffix: pickShort('amountKickerSuffix', 80),
    metricRewardLabel: pickShort('metricRewardLabel', 48),
    metricCostLabel: pickShort('metricCostLabel', 48),
    metricCostValue: pickShort('metricCostValue', 48),
    metricAudienceLabel: pickShort('metricAudienceLabel', 48),
    metricAudienceValue: pickShort('metricAudienceValue', 60),
    secondaryCtaLabel: pickShort('secondaryCtaLabel', 60),
    heroDisclosureText: pickShort('heroDisclosureText', 180),
    heroDisclosureLinkLabel: pickShort('heroDisclosureLinkLabel', 60),
    bannerCaptionFallback: pickShort('bannerCaptionFallback', 80),
    bannerDefaultBadgeFallback: pickShort('bannerDefaultBadgeFallback', 60),
    bannerCheckedPrefix: pickShort('bannerCheckedPrefix', 40),
    factValueLabel: pickShort('factValueLabel', 48),
    factBrandLabel: pickShort('factBrandLabel', 48),
    factStatusLabel: pickShort('factStatusLabel', 48),
    factStatusActive: pickShort('factStatusActive', 48),
    factStatusDraft: pickShort('factStatusDraft', 48),
    factReviewedLabel: pickShort('factReviewedLabel', 48),
    overviewKicker: pickShort('overviewKicker', 60),
    overviewHeadingTemplate: pickShort('overviewHeadingTemplate', 140),
    overviewVerifyNote: pickShort('overviewVerifyNote', 420),
    highlightsTitle: pickShort('highlightsTitle', 80),
    highlightsLines: pickMultiline('highlightsLines', 800),
    beforeBeginTitle: pickShort('beforeBeginTitle', 80),
    beforeBeginLines: pickMultiline('beforeBeginLines', 800),
    stepsKicker: pickShort('stepsKicker', 60),
    stepsHeadingTemplate: pickShort('stepsHeadingTemplate', 140),
    stepsSubheading: pickShort('stepsSubheading', 240),
    stepsReviewedSuffix: pickShort('stepsReviewedSuffix', 40),
    stepsCompleteMessage: pickShort('stepsCompleteMessage', 220),
    eligibilityKicker: pickShort('eligibilityKicker', 60),
    eligibilityHeading: pickShort('eligibilityHeading', 140),
    eligibilityDefaultText: pickShort('eligibilityDefaultText', 360),
    whoCanJoinTitle: pickShort('whoCanJoinTitle', 80),
    whoCanJoinLines: pickMultiline('whoCanJoinLines', 800),
    conditionsTitle: pickShort('conditionsTitle', 80),
    conditionsLines: pickMultiline('conditionsLines', 800),
    termsSummaryTitle: pickShort('termsSummaryTitle', 80),
    factsKicker: pickShort('factsKicker', 60),
    factsHeadingTemplate: pickShort('factsHeadingTemplate', 140),
    tableProgramNameLabel: pickShort('tableProgramNameLabel', 60),
    tableBrandLabel: pickShort('tableBrandLabel', 60),
    tableValueLabel: pickShort('tableValueLabel', 60),
    tableFeeLabel: pickShort('tableFeeLabel', 60),
    tableFeeValue: pickShort('tableFeeValue', 140),
    tableCategoryLabel: pickShort('tableCategoryLabel', 60),
    tableRegionLabel: pickShort('tableRegionLabel', 60),
    tableRegionValue: pickShort('tableRegionValue', 100),
    tableAgeLabel: pickShort('tableAgeLabel', 60),
    tableAgeValue: pickShort('tableAgeValue', 80),
    tablePortalLabel: pickShort('tablePortalLabel', 60),
    tablePortalValue: pickShort('tablePortalValue', 120),
    tableSourceLabel: pickShort('tableSourceLabel', 60),
    tableSourceFallback: pickShort('tableSourceFallback', 100),
    tableCheckedLabel: pickShort('tableCheckedLabel', 60),
    tableReviewedByLabel: pickShort('tableReviewedByLabel', 60),
    faqKicker: pickShort('faqKicker', 60),
    faqHeading: pickShort('faqHeading', 140),
    editorialBoxTitle: pickShort('editorialBoxTitle', 100),
    editorialReviewedByPrefix: pickShort('editorialReviewedByPrefix', 48),
    editorialSourceLabel: pickShort('editorialSourceLabel', 48),
    editorialIndependentNote: pickShort('editorialIndependentNote', 420),
    relatedTopicsLabel: pickShort('relatedTopicsLabel', 60),
    linkEditorialPolicy: pickShort('linkEditorialPolicy', 60),
    linkOfferDisclosure: pickShort('linkOfferDisclosure', 60),
    linkAdvertisingDisclosure: pickShort('linkAdvertisingDisclosure', 60),
    linkBrandDisclaimer: pickShort('linkBrandDisclaimer', 60),
    linkReportExpired: pickShort('linkReportExpired', 60),
    sidebarFeeLabel: pickShort('sidebarFeeLabel', 48),
    sidebarResidencyLabel: pickShort('sidebarResidencyLabel', 48),
    sidebarResidencyValue: pickShort('sidebarResidencyValue', 60),
    sidebarAgeLabel: pickShort('sidebarAgeLabel', 48),
    sidebarAgeValue: pickShort('sidebarAgeValue', 60),
    sidebarVerifiedLabel: pickShort('sidebarVerifiedLabel', 48),
    sidebarShareLabel: pickShort('sidebarShareLabel', 36),
    sidebarCopiedShortLabel: pickShort('sidebarCopiedShortLabel', 36),
    sidebarDisclosurePrefix: pickShort('sidebarDisclosurePrefix', 80),
    sidebarDisclosuresLink: pickShort('sidebarDisclosuresLink', 48),
    sidebarReportLink: pickShort('sidebarReportLink', 48),
    sidebarCategoriesTitle: pickShort('sidebarCategoriesTitle', 80),
    closingEyebrowTemplate: pickShort('closingEyebrowTemplate', 140),
    closingHeadingTemplate: pickShort('closingHeadingTemplate', 160),
    closingSubheading: pickShort('closingSubheading', 320),
    closingFootnote: pickShort('closingFootnote', 120),
    relatedHeadingTemplate: pickShort('relatedHeadingTemplate', 140),
    relatedSubheading: pickShort('relatedSubheading', 220),
    relatedViewAllLabel: pickShort('relatedViewAllLabel', 60),
    relatedCardActionLabel: pickShort('relatedCardActionLabel', 60),
    expiredTitle: pickShort('expiredTitle', 100),
    expiredMessage: pickShort('expiredMessage', 320),
    notFoundTitle: pickShort('notFoundTitle', 100),
    notFoundMessage: pickShort('notFoundMessage', 320),
    browseActiveLabel: pickShort('browseActiveLabel', 60),
    alternativesHeading: pickShort('alternativesHeading', 100),
  };
}

export function sanitizeOfferLandingOverride(
  input?: Partial<OfferLandingOverride> | null,
): OfferLandingOverride | null {
  if (!input || typeof input !== 'object') return null;
  const cleanStr = (val: unknown, max: number): string | undefined => {
    if (typeof val !== 'string') return undefined;
    const trimmed = val.trim().slice(0, max);
    return trimmed || undefined;
  };
  const cleanLines = (val: unknown, max: number): string | undefined => {
    if (typeof val !== 'string') return undefined;
    const joined = val
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .join('\n')
      .slice(0, max);
    return joined || undefined;
  };

  const out: OfferLandingOverride = {};
  const cleanCtaColor = normalizeHexColor(input.ctaColor);
  if (cleanCtaColor) {
    out.ctaColor = cleanCtaColor;
  }
  if (typeof input.headlineHighlightColor === 'string') {
    const rawHighlightColor = input.headlineHighlightColor.trim();
    if (rawHighlightColor.toLowerCase() === 'match') {
      out.headlineHighlightColor = 'match';
    } else {
      const cleanHighlightHex = normalizeHexColor(rawHighlightColor);
      if (cleanHighlightHex) {
        out.headlineHighlightColor = cleanHighlightHex;
      }
    }
  }
  if (input.bannerFit === 'cover' || input.bannerFit === 'contain') {
    out.bannerFit = input.bannerFit;
  }
  if (
    input.bannerPosition === 'center' ||
    input.bannerPosition === 'top' ||
    input.bannerPosition === 'bottom'
  ) {
    out.bannerPosition = input.bannerPosition;
  }
  const fields: Array<[keyof OfferLandingOverride, number, boolean]> = [
    ['headlineHighlightText', 80, false],
    ['amountKicker', 100, false],
    ['metricCostValue', 48, false],
    ['metricAudienceValue', 60, false],
    ['secondaryCtaLabel', 60, false],
    ['heroDisclosureText', 180, false],
    ['overviewHeading', 140, false],
    ['highlightsLines', 800, true],
    ['beforeBeginLines', 800, true],
    ['stepsHeading', 140, false],
    ['stepsSubheading', 240, false],
    ['eligibilityHeading', 140, false],
    ['whoCanJoinLines', 800, true],
    ['conditionsLines', 800, true],
    ['factsHeading', 140, false],
    ['faqHeading', 140, false],
    ['customFaqs', 3000, true],
    ['closingEyebrow', 140, false],
    ['closingHeading', 160, false],
    ['closingSubheading', 320, false],
    ['closingCtaLabel', 60, false],
    ['closingFootnote', 120, false],
  ];
  for (const [key, max, multiline] of fields) {
    const val = multiline ? cleanLines(input[key], max) : cleanStr(input[key], max);
    if (val) {
      (out as Record<string, string>)[key] = val;
    }
  }
  return Object.keys(out).length > 0 ? out : null;
}

export function sanitizeOfferLandingOverrides(
  input?: Record<string, OfferLandingOverride> | null,
): Record<string, OfferLandingOverride> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return {};
  const result: Record<string, OfferLandingOverride> = {};
  let count = 0;
  for (const [offerId, raw] of Object.entries(input)) {
    if (count >= 200) break;
    if (!BLUEPRINT_LIMITS.idRegex.test(offerId)) continue;
    const cleaned = sanitizeOfferLandingOverride(raw);
    if (cleaned) {
      result[offerId] = cleaned;
      count += 1;
    }
  }
  return result;
}

export function resolveLandingCopy(siteConfig?: Pick<SiteConfig, 'landingCopy'> | null): LandingPageCopy {
  return sanitizeLandingCopy(siteConfig?.landingCopy);
}

export function formatLandingTemplate(
  template: string,
  tokens: {
    name?: string;
    brand?: string;
    amount?: string;
    category?: string;
    site?: string;
    date?: string;
  },
): string {
  return (template || '')
    .replace(/\{name\}/gi, tokens.name ?? '')
    .replace(/\{brand\}/gi, tokens.brand ?? '')
    .replace(/\{amount\}/gi, tokens.amount ?? '')
    .replace(/\{category\}/gi, tokens.category ?? '')
    .replace(/\{site\}/gi, tokens.site ?? '')
    .replace(/\{date\}/gi, tokens.date ?? '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function parseCustomOfferFaqs(raw?: string): OfferFaqEntry[] {
  if (!raw || !raw.trim()) return [];
  const entries: OfferFaqEntry[] = [];
  for (const line of raw.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const sepIdx = trimmed.indexOf('|');
    if (sepIdx <= 2) continue;
    const question = trimmed.slice(0, sepIdx).trim();
    const answer = trimmed.slice(sepIdx + 1).trim();
    if (question.length >= 3 && answer.length >= 3) {
      entries.push({ question, answer });
    }
    if (entries.length >= 12) break;
  }
  return entries;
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
    landingCopy: sanitizeLandingCopy(input.landingCopy),
    offerLandingOverrides: sanitizeOfferLandingOverrides(input.offerLandingOverrides),
    siteCopy: sanitizeSiteCopy(input.siteCopy),
    categoryOverrides: sanitizeCategoryOverrides(input.categoryOverrides),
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

const AUTO_SLUG_SPAM_WORDS = new Set([
  'free',
  'win',
  'won',
  'winner',
  'winning',
  'claim',
  'claims',
  'claimed',
  'claiming',
  'instant',
  'instantly',
  'now',
  'today',
  'hurry',
  'fast',
  'quick',
  'easy',
  'guaranteed',
  'guarantee',
  'legit',
  'real',
  'official',
  'verify',
  'verified',
  'bonus',
  'bonuses',
  'hack',
  'hacks',
  'trick',
  'tricks',
  'secret',
  'secrets',
  'unlimited',
  'click',
  'grab',
  'get',
  'unlock',
  'apply',
  'enter',
  'signup',
  'sign',
  'giveaway',
  'giveaways',
  'promo',
  'promos',
  'promotion',
  'promotions',
  'promotional',
  'exclusive',
  'limited',
  'special',
  'act',
  'best',
  'top',
  'new',
  'hot',
  'earn',
  'paid',
  'payout',
  'payouts',
  'a',
  'an',
  'the',
  'for',
  'to',
  'of',
  'and',
  'or',
  'in',
  'on',
  'with',
  'your',
  'my',
  'our',
  'this',
  'that',
  'from',
  'by',
  'at',
  'us',
  'usa',
  'online',
  '2024',
  '2025',
  '2026',
  '2027',
  '2028',
]);

const AUTO_SLUG_PROMO_NOUNS = new Set([
  'gift',
  'gifts',
  'card',
  'cards',
  'egift',
  'reward',
  'rewards',
  'offer',
  'offers',
  'deal',
  'deals',
  'credit',
  'credits',
  'voucher',
  'vouchers',
  'sweepstakes',
  'contest',
  'cash',
]);

export function buildAutoOfferSlug(
  offer: Pick<OfferItem, 'name'> & { brand?: string; amount?: string },
): string {
  const rawTitle = (offer.name || '').trim();
  const rawBrand = (offer.brand || '').trim();
  const rawAmount = (offer.amount || '').trim();

  if (!rawTitle && !rawBrand) {
    return '';
  }

  const stripPercentAndZero = (input: string) =>
    input.replace(/\b\d+\s*%/g, ' ').replace(/\$\s*0\b/g, ' ');

  const rawTitleTokens = slugifyOfferTitle(stripPercentAndZero(rawTitle))
    .split('-')
    .filter(Boolean);
  const brandTokens = slugifyOfferTitle(stripPercentAndZero(rawBrand))
    .split('-')
    .filter((t) => t && !AUTO_SLUG_SPAM_WORDS.has(t));
  const amountTokens = slugifyOfferTitle(stripPercentAndZero(rawAmount))
    .split('-')
    .filter((t) => /^\d+$/.test(t) && t !== '0');

  let hadPromoOrSpam = false;
  const subjectTokens: string[] = [];
  const seen = new Set<string>();

  for (const token of rawTitleTokens) {
    if (AUTO_SLUG_SPAM_WORDS.has(token) || AUTO_SLUG_PROMO_NOUNS.has(token)) {
      hadPromoOrSpam = true;
      continue;
    }
    if (!seen.has(token)) {
      seen.add(token);
      subjectTokens.push(token);
    }
  }

  // Fallback to brand tokens if title only contained promotional/spam words
  if (subjectTokens.length === 0 && brandTokens.length > 0) {
    hadPromoOrSpam = true;
    for (const token of brandTokens) {
      if (!seen.has(token)) {
        seen.add(token);
        subjectTokens.push(token);
      }
    }
  }

  if (subjectTokens.length === 0) {
    return '';
  }

  // Keep brand name first when brand tokens appear inside the cleaned subject
  let orderedTokens = [...subjectTokens];
  if (
    brandTokens.length > 0 &&
    brandTokens.every((bt) => orderedTokens.includes(bt)) &&
    brandTokens[0] !== orderedTokens[0]
  ) {
    const rest = orderedTokens.filter((t) => !brandTokens.includes(t));
    orderedTokens = [...brandTokens, ...rest];
  }

  // Include clean numeric value if subject has only 1 token and amount is numeric
  if (orderedTokens.length <= 1 && amountTokens.length > 0) {
    for (const amt of amountTokens) {
      if (!orderedTokens.includes(amt)) {
        orderedTokens.push(amt);
      }
    }
  }

  const finalTokens = orderedTokens.slice(0, hadPromoOrSpam ? 3 : 4);
  if (hadPromoOrSpam && !finalTokens.includes('guide')) {
    finalTokens.push('guide');
  }

  let slug = finalTokens.join('-');
  if (slug.length > 48) {
    const cut = slug.slice(0, 48);
    const lastDash = cut.lastIndexOf('-');
    slug = (lastDash >= 12 ? cut.slice(0, lastDash) : cut).replace(/-+$/g, '');
  }

  if (!slug || RESERVED_ROOT_SEGMENTS.has(slug)) {
    slug = slug ? `${slug}-guide` : '';
  }

  return slug;
}

export function buildOfferSlugMaps(
  offers: Array<
    Pick<OfferItem, 'id' | 'name'> & {
      slug?: string;
      brand?: string;
      amount?: string;
      active?: boolean;
    }
  >,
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
      buildAutoOfferSlug(offer) ||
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
  const isDefaultBrand = /reward\s*radar/i.test(brand);
  const genericKeywords = CORE_SEO_KEYWORDS.filter(
    (kw) => isDefaultBrand || !/reward\s*radar/i.test(kw),
  );
  const base = [
    brand,
    `${brand} Online Offers`,
    ...genericKeywords,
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
  customHighlightText?: string,
): { segments: HeadlineSegment[]; amountAlreadyInTitle: boolean } {
  const title = (offer.name || '').trim();
  const amount = (offer.amount || '').trim();
  if (!title) {
    return { segments: [{ text: 'Verified US Offer', accent: false }], amountAlreadyInTitle: false };
  }

  const amountAlreadyInTitle = Boolean(
    amount && amount.toLowerCase() !== 'varies' && title.toLowerCase().includes(amount.toLowerCase()),
  );

  // 0. Admin-customized headline highlight phrase (e.g. "$850" or "Cash App $850")
  const customPhrase = (customHighlightText || '').trim();
  if (customPhrase) {
    const escapedCustom = customPhrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const customRegex = new RegExp(`(${escapedCustom})`, 'i');
    const customMatch = title.match(customRegex);
    if (customMatch && typeof customMatch.index === 'number') {
      const before = title.slice(0, customMatch.index);
      const hit = customMatch[0];
      const after = title.slice(customMatch.index + hit.length);
      const segments: HeadlineSegment[] = [];
      if (before) segments.push({ text: before, accent: false });
      segments.push({ text: hit, accent: true });
      if (after) segments.push({ text: after, accent: false });
      return { segments, amountAlreadyInTitle };
    }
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
  brandName = 'Reward Radar US',
): string {
  const site = (brandName || 'Reward Radar US').trim();
  const customMeta = (offer.metaDescription || '').replace(/\s+/g, ' ').trim();
  if (customMeta.length >= 120) {
    return formatMetaDescription(
      customMeta,
      `Review claim steps and US 18+ eligibility on ${site}.`,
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
    offer.eligibility || `Check US 18+ eligibility, verified steps, and terms on ${site}.`,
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
          `Open the Offer Link: Click the action button on this page to enter the official ${offer.brand} offer link.`,
          `Complete the Short Survey & Submit Your Email: Answer the simple survey-style questions, provide the requested basic information, and enter your valid email address at the end to finish.`,
          `Selection & Reward Delivery via Email: Completed entries become eligible for reward selection. If selected, you will be contacted directly at your submitted email address to receive your ${offer.amount} gift card or reward.`,
        ];

  const defaultTitles = [
    'Open the Offer Link',
    'Complete Survey & Submit Email',
    'Selection & Email Reward Delivery',
    'Watch Your Inbox',
    'Confirm Delivery Details',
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
    ? `This listing was last reviewed by our editorial desk on ${offer.lastVerifiedAt} using ${offer.verifiedSource || 'the external partner portal'}.`
    : `This listing is reviewed by the ${site} editorial desk using ${offer.verifiedSource || 'the external partner portal'} to check active destination links and disclosed terms.`;
  const termsNote = offer.terms?.trim()
    ? ` Official summary: ${offer.terms.trim()}`
    : ' Selection and reward delivery are sent directly to the email address submitted at the end of the survey.';

  return [
    {
      question: `How do I claim ${offer.name} (${offer.amount})?`,
      answer: `${descLead ? `${descLead} ` : ''}Follow these simple steps: ${stepSummary}`,
    },
    {
      question: `How will I receive the ${offer.amount} gift card or reward if selected?`,
      answer: `After opening the offer link behind the action button, answering the brief survey-style questions, and submitting your email address at the end, your entry is queued for selection. If you are selected, we or the promotion partner will contact you directly at your submitted email address to deliver your ${offer.amount} reward.`,
    },
    {
      question: `Who is eligible for the ${offer.name} offer?`,
      answer: `${eligibilityText}${termsNote}`,
    },
    {
      question: `Does it cost anything to enter ${offer.name} on ${site}?`,
      answer: `No. Browsing ${site}, opening the offer link, and completing the short survey with your email are completely free ($0). Make sure you enter an active email address so you do not miss selection updates.`,
    },
    {
      question: `When was the ${offer.name} offer link last verified?`,
      answer: `${verifiedText} If an offer link becomes unavailable or needs an update, visitors can alert our team anytime via the Contact page.`,
    },
    {
      question: `Is ${site} officially affiliated with ${offer.brand}?`,
      answer: `No. ${site} is an independent US promotional offers directory and is not sponsored by, endorsed by, or affiliated with ${offer.brand} unless explicitly stated. All trademarks belong to their respective owners.`,
    },
  ];
}
