import type { FaqItem, OfferItem, ReviewItem, SiteConfig, WinnerItem } from '../../src/types/cms.ts';

export const DEFAULT_SEED_SITE_CONFIG: SiteConfig = {
  brandName: 'Reward Radar US',
  brandAccent: 'Radar',
  brandTagline: 'US Online Offers & Verified Rewards',
  logoUrl: 'https://i.pinimg.com/736x/21/f7/bd/21f7bd5188d9f07f8f9103c626146adf.jpg',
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
  aboutFeature1Title: 'Transparent US Online Offer Terms',
  aboutFeature1Desc:
    'We review every promotional deal and online sign up offer to summarize US residency, age requirements, and completion steps before you click through.',
  aboutFeature2Title: 'Verified Promotional & Sign-Up Portals',
  aboutFeature2Desc:
    'Listings point directly to partner promotion portals or official state unclaimed property registries without hidden fees.',
  winnersHeading: 'Editorial Standards',
  winnersSubheading: 'How listings are vetted before appearing on Reward Radar US.',
  reviewsHeading: 'Editorial Policy',
  reviewsSubheading: 'Independent verification guidelines.',
  ratingScore: '',
  totalReviewsText: '',
  faqHeading: 'US Online Offers & Program FAQ',
  footerDisclaimer:
    'Reward Radar US is an independent informational platform for reward discovery. We are not endorsed by, sponsored by, or affiliated with Netflix, Amazon, Walmart, McDonald’s, Aldi, Shein, Family Dollar, or CashApp. All trademarks belong to their respective owners.',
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
    'Reward Radar US provides informational listings of promotional reward offers and public unclaimed-property resources for legal residents of the United States aged 18 or older.\n\nWe do not guarantee reward approval or payout timing. Final eligibility, verification steps, and fulfillment are governed exclusively by each partner’s official program rules.',
  editorialName: 'Reward Radar US Editorial Team',
  editorialRole: 'Consumer Promotions & Verification Desk',
  editorialNote:
    'All offers are reviewed manually for destination availability, transparent US eligibility criteria, and clear partner disclosures before publication.',
  contactEmail: 'editorial@rewardradarus.com',
  contactLocation: 'United States (Online Editorial & Compliance Desk)',
  aboutFullContent:
    'Reward Radar US is an independent consumer discovery directory created to help legal US residents explore promotional gift cards, cash reward programs, and official unclaimed property resources safely.\n\nUnlike automated aggregators, our editorial desk reviews each listing before publication to confirm active destination URLs, document 18+ US eligibility rules, outline required verification steps, and cite the verified source or official program category.\n\nWe do not fabricate user reviews, fake payout counters, or unverified winner claims. Every listing clearly states its partner terms so visitors can evaluate each opportunity transparently.',
  googleSiteVerification: '',
};

export const DEFAULT_SEED_OFFERS: OfferItem[] = [
  {
    id: 'offer-cashapp-850',
    name: 'CashApp $850 Gift',
    brand: 'CashApp',
    url: 'https://cashappus850.netlify.app/',
    amount: '$850',
    color: '#00D036',
    image: 'https://i.pinimg.com/736x/ff/cb/2d/ffcb2d175c994c19f1f1fd619bbfb3a5.jpg',
    desc: 'Promotional $850 CashApp reward opportunity for eligible US residents.',
    claimed: '',
    badgeText: 'VERIFIED LISTING',
    buttonText: '',
    slug: '',
    category: 'Cash Rewards',
    metaDescription:
      'Explore the $850 CashApp promotional reward offer for US residents 18+. Review eligibility requirements, completion steps, and official terms before applying.',
    details:
      'This promotional CashApp $850 reward program allows eligible United States participants to qualify for a digital cash transfer upon completing sponsor verification milestones. Once all required partner activities and identity checks are confirmed by the promotion administrator, approved payouts are issued electronically.',
    eligibility:
      'Open to legal residents of the 50 United States and DC aged 18 or older with an active US email address and valid CashApp account.',
    howItWorks:
      'Visit the official promotion portal using the action button and enter your valid email address.\nReview the sponsor participation guide and complete the required partner offer levels.\nSubmit verification details through the sponsor portal to confirm eligibility for digital transfer.',
    terms:
      'Limit one reward claim per household per promotional cycle. Completion of sponsor-funded activities is required for qualification. Reward Radar US is an independent directory and is not affiliated with Block, Inc. or CashApp.',
    verifiedSource: 'Partner Promotional Portal (Manual URL & Terms Check)',
    lastVerifiedAt: '2026-12-01',
    active: true,
    sortOrder: 1,
  },
  {
    id: 'offer-netflix-100',
    name: 'Netflix $100 Gift',
    brand: 'Netflix',
    url: 'https://n-e-t-f-l-i-x-us.netlify.app/',
    amount: '$100',
    color: '#E50914',
    image: 'https://i.pinimg.com/736x/8d/c1/89/8dc189cff8d4c7279ba3a094cc7ae700.jpg',
    desc: 'Digital $100 Netflix subscription credit offer for eligible US streaming viewers.',
    claimed: '',
    badgeText: 'STREAMING',
    buttonText: '',
    slug: '',
    category: 'Streaming & Entertainment',
    metaDescription:
      'Learn how to qualify for a $100 Netflix digital gift card promotion in the US. Check 18+ eligibility rules, step-by-step instructions, and sponsor terms.',
    details:
      'The Netflix $100 digital credit promotion helps eligible US households offset monthly streaming membership costs. Qualified participants receive a redeemable digital gift code delivered to their verified email address after fulfilling sponsor program requirements.',
    eligibility:
      'Legal US residents aged 18+ who have not redeemed an identical partner streaming promotion within the past 12 months.',
    howItWorks:
      'Open the partner promotion registration page and confirm your US ZIP code and email address.\nComplete the required sponsor discovery tasks listed inside the participant dashboard.\nReceive your digital redemption code via email once sponsor verification is finalized.',
    terms:
      'Digital gift codes are redeemable on US Netflix accounts only and carry no cash value. Independent promotion; not sponsored or endorsed by Netflix, Inc.',
    verifiedSource: 'Partner Streaming Promotion Directory',
    lastVerifiedAt: '2026-12-01',
    active: true,
    sortOrder: 2,
  },
  {
    id: 'offer-mcdonalds-100',
    name: "McDonald's $100 Gift",
    brand: "McDonald's",
    url: 'https://mc-donalds-us.netlify.app/',
    amount: '$100',
    color: '#FFC72C',
    image: 'https://i.pinimg.com/736x/d9/98/62/d9986215bf5572c2ca5c22cef8ff926d.jpg',
    desc: 'Promotional $100 McDonald’s dining gift card program for US participants.',
    claimed: '',
    badgeText: 'DINING CREDIT',
    buttonText: '',
    slug: '',
    category: 'Gift Cards',
    metaDescription:
      'Review the McDonald’s $100 dining gift card promotion for US residents 18+. See full eligibility requirements, redemption steps, and partner disclosures.',
    details:
      'Participants in the McDonald’s $100 dining credit promotion can earn a digital Arch Card balance redeemable at participating US restaurant locations. Fulfillment occurs after completing the designated sponsor feedback and partner enrollment steps.',
    eligibility:
      'Open to US residents aged 18 or older residing in eligible states with a valid personal email address.',
    howItWorks:
      'Proceed to the official offer registration page and submit your basic contact information.\nFollow the on-screen instructions to finish the required sponsor offers.\nConfirm your shipping or digital delivery email to receive your dining card upon approval.',
    terms:
      'Redeemable at participating US McDonald’s restaurants subject to card issuer rules. Reward Radar US is independent and not affiliated with McDonald’s Corporation.',
    verifiedSource: 'Partner Dining Reward Program',
    lastVerifiedAt: '2026-12-01',
    active: true,
    sortOrder: 3,
  },
  {
    id: 'offer-walmart-1000',
    name: 'Walmart $1,000 Gift',
    brand: 'Walmart',
    url: 'https://w-a-l-m-a-r-t-us.netlify.app/',
    amount: '$1,000',
    color: '#0071CE',
    image: 'https://i.pinimg.com/736x/07/db/ac/07dbac853f393a8b168a17cc142c2486.jpg',
    desc: 'Grocery and retail $1,000 Walmart gift card reward opportunity for US shoppers.',
    claimed: '',
    badgeText: 'RETAIL & GROCERY',
    buttonText: '',
    slug: '',
    category: 'Gift Cards',
    metaDescription:
      'Check eligibility and step-by-step verification details for the Walmart $1,000 retail and grocery gift card promotion for legal US residents aged 18+.',
    details:
      'The Walmart $1,000 shopping credit offer provides eligible US consumers an opportunity to qualify for an eGift card usable online and at US Walmart Supercenters for groceries, electronics, and household essentials.',
    eligibility:
      'Available exclusively to legal residents of the United States aged 18 and above. One entry per person and household.',
    howItWorks:
      'Click through to the partner offer landing page and register with an active email address.\nComplete the full tier of sponsor deals required for the $1,000 reward threshold.\nComplete final identity verification so the digital gift card can be issued.',
    terms:
      'Requires completion of multiple sponsor-funded tiers. Subject to official partner audit and verification timelines. Not endorsed by or affiliated with Walmart Inc.',
    verifiedSource: 'Partner Retail Rewards Portal',
    lastVerifiedAt: '2026-12-01',
    active: true,
    sortOrder: 4,
  },
  {
    id: 'offer-amazon-1000',
    name: 'Amazon $1,000 Gift',
    brand: 'Amazon',
    url: 'https://amazon-us-1k.netlify.app/',
    amount: '$1,000',
    color: '#232F3E',
    image: 'https://i.pinimg.com/736x/79/e7/ba/79e7baaa889eedfc5d9c807a3430c0ab.jpg',
    desc: 'Promotional $1,000 Amazon.com eGift card program for qualified US residents.',
    claimed: '',
    badgeText: 'POPULAR GIFT CARD',
    buttonText: '',
    slug: '',
    category: 'Gift Cards',
    metaDescription:
      'View full details for the Amazon $1,000 eGift card reward offer for US residents 18+. Review participation steps, eligibility criteria, and program terms.',
    details:
      'Eligible US participants can work toward a $1,000 Amazon.com digital gift card balance redeemable toward millions of eligible items on Amazon US. The promotion is funded by participating brand sponsors who verify completed user actions.',
    eligibility:
      'Legal US residents aged 18 or older with a verified email address and valid US street address.',
    howItWorks:
      'Visit the offer registration page and enter your email to open a participant checklist.\nComplete the required sponsor trials or partner registrations listed in your account.\nVerify completion with the reward administrator to receive your Amazon claim code.',
    terms:
      'Amazon.com Gift Card restrictions apply; redeemable only on Amazon.com US. Reward Radar US is not sponsored by or affiliated with Amazon.com, Inc.',
    verifiedSource: 'Partner E-Commerce Rewards Portal',
    lastVerifiedAt: '2026-12-01',
    active: true,
    sortOrder: 5,
  },
  {
    id: 'offer-cashapp-1000',
    name: 'CashApp $1,000 Gift',
    brand: 'CashApp',
    url: 'https://cashappus-1000.netlify.app/',
    amount: '$1,000',
    color: '#00D036',
    image: 'https://i.pinimg.com/736x/cd/bd/31/cdbd31a4906aaa1fb30728953e5359e8.jpg',
    desc: 'High-value $1,000 CashApp promotional payout opportunity for verified US residents.',
    claimed: '',
    badgeText: 'CASH REWARD',
    buttonText: '',
    slug: '',
    category: 'Cash Rewards',
    metaDescription:
      'Explore the $1,000 CashApp reward program for US residents 18+. Check full eligibility requirements, sponsor task steps, and verification disclosures.',
    details:
      'Designed for qualified US participants seeking a higher-tier cash reward, the CashApp $1,000 promotion requires finishing the full partner milestone track before payout review. Approved claims are sent directly to your verified CashApp handle or linked payment method.',
    eligibility:
      'US residents 18+ only. Participants must provide accurate contact information and complete all required verification tiers.',
    howItWorks:
      'Open the official partner page and register with your email and US postal code.\nComplete the designated sponsor partner offers across all required tiers.\nSubmit the final verification step to schedule your electronic reward review.',
    terms:
      'Higher-value tier requires completing additional sponsor milestones compared to standard tiers. Not affiliated with or endorsed by CashApp.',
    verifiedSource: 'Partner Cash Promotion Administrator',
    lastVerifiedAt: '2026-12-01',
    active: true,
    sortOrder: 6,
  },
  {
    id: 'offer-unclaimed-money',
    name: 'Unclaimed Money Finder',
    brand: 'State & Federal Registries',
    url: 'https://unclaimed-money-us.netlify.app/',
    amount: 'VARIES',
    color: '#002868',
    image: 'https://i.pinimg.com/736x/a7/70/dd/a770dd8d969b42ef4840421a35e84908.jpg',
    desc: 'Lookup resource for locating unclaimed state property, utility deposits, and dormant funds.',
    claimed: '',
    badgeText: 'PUBLIC RESOURCE',
    buttonText: '',
    slug: '',
    category: 'Unclaimed Funds',
    metaDescription:
      'Search US unclaimed money and state treasury property records for forgotten deposits, wages, or refunds. Review eligibility and official claim steps.',
    details:
      'State treasuries and federal agencies hold billions in unclaimed financial assets including uncashed paychecks, old utility deposits, insurance refunds, and dormant bank balances. This resource guides US residents through checking official state unclaimed-property registries by name and past residence.',
    eligibility:
      'Open to any US resident, former US resident, or legal heir searching for property held in a participating US state.',
    howItWorks:
      'Select the unclaimed property lookup tool and enter your legal name and current or prior US states.\nReview matching state treasury records for forgotten deposits, checks, or accounts.\nFollow the official state claim instructions and submit proof of identity to recover funds.',
    terms:
      'Official state unclaimed property searches are free to file directly with state treasuries. Amounts vary by individual record and are never guaranteed.',
    verifiedSource: 'Public Unclaimed Property Search Guide',
    lastVerifiedAt: '2026-12-01',
    active: true,
    sortOrder: 7,
  },
  {
    id: 'offer-familydollar-500',
    name: 'Family Dollar $500 Gift',
    brand: 'Family Dollar',
    url: 'https://familydollarus.netlify.app/',
    amount: '$500',
    color: '#E31837',
    image: 'https://i.pinimg.com/736x/22/f6/3f/22f63f6127a6000fdfff56ab3565cadb.jpg',
    desc: 'Household essentials and pantry savings with a $500 Family Dollar gift card offer.',
    claimed: '',
    badgeText: 'HOUSEHOLD SAVINGS',
    buttonText: '',
    slug: '',
    category: 'Gift Cards',
    metaDescription:
      'Find out how US residents 18+ can qualify for a $500 Family Dollar gift card for groceries and home essentials. Review eligibility and official terms.',
    details:
      'The Family Dollar $500 gift card promotion helps qualifying US households cover everyday groceries, cleaning supplies, and personal care items at neighborhood Family Dollar stores nationwide once sponsor tasks are verified.',
    eligibility:
      'Legal residents of the contiguous United States aged 18 or older with a valid email address.',
    howItWorks:
      'Click the action button to access the promotional registration page.\nComplete the required sponsor survey and partner activity milestones.\nVerify your identity details to receive your Family Dollar gift card fulfillment notice.',
    terms:
      'Valid at participating US Family Dollar retail stores. Independent promotional directory; not affiliated with Family Dollar Stores, LLC.',
    verifiedSource: 'Partner Retail Gift Card Directory',
    lastVerifiedAt: '2026-12-01',
    active: true,
    sortOrder: 8,
  },
  {
    id: 'offer-shein-100',
    name: 'Shein $100 Gift',
    brand: 'Shein',
    url: 'https://sheinus.netlify.app/',
    amount: '$100',
    color: '#000000',
    image: 'https://i.pinimg.com/736x/94/f2/88/94f2880249778671f55543a64357d697.jpg',
    desc: 'Apparel and accessories shopping credit with a $100 Shein promotional gift card.',
    claimed: '',
    badgeText: 'FASHION CREDIT',
    buttonText: '',
    slug: '',
    category: 'Gift Cards',
    metaDescription:
      'Check US 18+ eligibility, participation instructions, and sponsor terms for the $100 Shein fashion and accessories promotional gift card offer.',
    details:
      'Shoppers can qualify for a $100 Shein digital shopping credit redeemable on US online orders for apparel, footwear, and home goods. Rewards are issued after sponsor program verification is completed.',
    eligibility:
      'Open to US residents aged 18 and older with an active email address and US shipping region.',
    howItWorks:
      'Open the Shein promotion portal and enter your email address to begin.\nFinish the listed sponsor offers required for the $100 reward tier.\nConfirm your claim via email to receive your digital Shein gift balance.',
    terms:
      'Redeemable on US Shein purchases only; cannot be exchanged for cash. Not sponsored or endorsed by Shein.',
    verifiedSource: 'Partner Fashion Rewards Program',
    lastVerifiedAt: '2026-12-01',
    active: true,
    sortOrder: 9,
  },
  {
    id: 'offer-aldi-100',
    name: 'Aldi $100 Gift',
    brand: 'Aldi',
    url: 'https://aldius100.netlify.app/',
    amount: '$100',
    color: '#002C92',
    image: 'https://i.pinimg.com/736x/1f/75/53/1f755394869d33058bbc4397c011f89a.jpg',
    desc: 'Weekly grocery savings with a $100 Aldi US promotional gift card opportunity.',
    claimed: '',
    badgeText: 'GROCERY CREDIT',
    buttonText: '',
    slug: '',
    category: 'Gift Cards',
    metaDescription:
      'Review eligibility rules, verification steps, and official disclosures for the $100 Aldi US grocery gift card promotion for residents 18+.',
    details:
      'The Aldi $100 grocery gift card promotion offers US shoppers a practical way to qualify for a $100 supermarket balance usable at participating Aldi US locations after finishing sponsor verification.',
    eligibility:
      'Legal US residents aged 18+ residing near participating Aldi US retail locations.',
    howItWorks:
      'Visit the Aldi promotion registration page and enter your contact details.\nComplete the required sponsor engagements shown on your progress tracker.\nSubmit final claim confirmation to receive your Aldi gift card delivery instructions.',
    terms:
      'Gift card terms are set by the issuing partner and Aldi US retail policies. Reward Radar US is independent and not affiliated with ALDI Inc.',
    verifiedSource: 'Partner Grocery Rewards Directory',
    lastVerifiedAt: '2026-12-01',
    active: true,
    sortOrder: 10,
  },
];

export const DEFAULT_SEED_WINNERS: WinnerItem[] = [];

export const DEFAULT_SEED_REVIEWS: ReviewItem[] = [];

export const DEFAULT_SEED_FAQS: FaqItem[] = [
  {
    id: 'faq-1',
    question: 'Is browsing Reward Radar US really free?',
    answer:
      'Yes. Reward Radar US is 100% free to browse. Featured promotional gift card programs are funded by participating marketing sponsors, while official state unclaimed-property registries can be searched directly at no cost.',
    active: true,
    sortOrder: 1,
  },
  {
    id: 'faq-2',
    question: 'How does Reward Radar US verify each listing?',
    answer:
      'Our editorial team checks every destination URL for active availability, summarizes US residency and 18+ eligibility rules, documents required sponsor steps, and cites the verified source or program category before publishing.',
    active: true,
    sortOrder: 2,
  },
  {
    id: 'faq-3',
    question: 'How long do partner reward approvals take?',
    answer:
      'Processing times depend on the specific partner administrator and verification level. Digital gift cards and transfers typically undergo partner review within 24 to 72 hours after all required steps are confirmed.',
    active: true,
    sortOrder: 3,
  },
  {
    id: 'faq-4',
    question: 'Who is eligible to participate in these US online offers?',
    answer:
      'Listed reward offers USA and consumer offers USA are generally open to legal residents of the United States aged 18 or older, subject to each partner’s official promotional terms and state eligibility rules.',
    active: true,
    sortOrder: 4,
  },
  {
    id: 'faq-5',
    question: 'How often are the latest US promotional deals and online sign up offers updated?',
    answer:
      'Our editorial team regularly audits Reward Radar US listings to add the latest US offers, special offers online, and exclusive online offers while retiring expired promotions promptly.',
    active: true,
    sortOrder: 5,
  },
];
