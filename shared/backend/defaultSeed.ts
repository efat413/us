import type { FaqItem, OfferItem, ReviewItem, SiteConfig, WinnerItem } from '../../src/types/cms.ts';

export const DEFAULT_SEED_SITE_CONFIG: SiteConfig = {
  brandName: 'Reward Radar US',
  brandAccent: 'Radar',
  brandTagline: 'US Online Offers & Verified Rewards',
  logoUrl: '',
  faviconUrl: '',
  footerIconUrl: '',
  topBannerPrefix: 'VERIFIED',
  topBannerBadge: 'US RESIDENTS 18+',
  bannerAnnouncements: [],
  heroEyebrow: 'Reward Radar US · Latest US Online Offers 2026',
  heroTitleLine1: 'Exclusive US Online Offers',
  heroTitleLine2: '& Free Promotional Rewards',
  heroSubtitle:
    'Explore verified online rewards USA, free promotional offers, and consumer offers USA. Compare latest US promotional deals and online sign up offers with clear terms.',
  heroCtaLabel: 'Browse Latest US Offers',
  heroImageUrl: '',
  trustBadges: ['Manual Link Verification', 'US 18+ Eligibility Rules', 'Transparent Terms'],
  offersHeading: 'Latest US Online Offers & Rewards',
  offersSubheading: 'Free Promotional Offers · Exclusive Consumer Deals USA',
  aboutHeading: 'Why Americans Trust Reward Radar.',
  aboutSubheading:
    'Every US online offer, special offer online, and promotional deal is checked for active destination pages, transparent sponsor disclosures, and clear US residency rules.',
  aboutFeature1Title: 'Simple Survey & Email Entry',
  aboutFeature1Desc:
    'Open any offer link via the action button, answer a few quick survey-style questions, and submit your valid email address at the end to enter for selection.',
  aboutFeature2Title: 'Selection & Direct Email Delivery',
  aboutFeature2Desc:
    'Once you complete the survey with your email, eligible entries are reviewed for selection—and selected participants are contacted directly via email to receive their reward.',
  winnersHeading: 'Editorial Standards',
  winnersSubheading: 'How listings are vetted before appearing on Reward Radar US.',
  reviewsHeading: 'Editorial Policy',
  reviewsSubheading: 'Independent verification guidelines.',
  ratingScore: '',
  totalReviewsText: '',
  faqHeading: 'US Online Offers & Program FAQ',
  footerDisclaimer:
    'Reward Radar US is an independent informational platform for reward discovery. All trademarks belong to their respective owners.',
  footerCopyright: '2026 Reward Radar US. All rights reserved.',
  footerRegion: 'UNITED STATES',
  footerLinksHeading: 'Trust & Legal',
  privacyPolicyLabel: 'Privacy Policy',
  privacyPolicyUrl: '/privacy-policy',
  privacyPolicyContent:
    'Reward Radar US respects your privacy and serves all pages over HTTPS encryption. We do not sell personal browsing or registration information to unauthorized third parties.\n\nWhen you follow an external link to a partner offer or state registry, that destination operates under its own privacy policy. Please review the partner’s privacy notice before submitting personal details.',
  termsOfServiceLabel: 'Terms of Service',
  termsOfServiceUrl: '/terms',
  termsOfServiceContent:
    'Reward Radar US provides informational listings of promotional reward offers and public unclaimed-property resources for legal residents of the United States aged 18 or older.\n\nWe do not guarantee reward approval or payout timing. Final eligibility, selection, and email reward delivery are governed exclusively by each offer’s official program rules.',
  editorialName: 'Reward Radar US Editorial Team',
  editorialRole: 'Consumer Promotions & Verification Desk',
  editorialNote:
    'All offers are reviewed manually for destination availability, transparent US eligibility criteria, and clear partner disclosures before publication.',
  contactEmail: 'editorial@rewardradarus.com',
  contactLocation: 'United States (Online Editorial & Compliance Desk)',
  aboutFullContent:
    'Reward Radar US is an independent consumer discovery directory created to help legal US residents explore promotional gift cards, cash reward programs, and official unclaimed property resources safely.\n\nUnlike automated aggregators, our editorial desk reviews each listing before publication to confirm active destination URLs, document 18+ US eligibility rules, outline the simple survey and email submission steps, and cite the verified source or official program category.\n\nWe do not fabricate user reviews, fake payout counters, or unverified winner claims. Every listing clearly states its participation steps so visitors know to complete the short survey with a valid email for reward selection and contact.',
  googleSiteVerification: '',
};

export const DEFAULT_SEED_OFFERS: OfferItem[] = [];

export const DEFAULT_SEED_WINNERS: WinnerItem[] = [];

export const DEFAULT_SEED_REVIEWS: ReviewItem[] = [];

export const DEFAULT_SEED_FAQS: FaqItem[] = [];
