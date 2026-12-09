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
      'Explore the $850 CashApp promotional reward offer for US residents 18+. Review the short survey steps, email entry process, and eligibility terms.',
    details:
      'This promotional CashApp $850 reward opportunity lets eligible United States residents enter by opening the offer link, answering a few brief survey-style questions, and submitting a valid personal email address at the end. Selected participants are contacted directly via their submitted email to receive their reward.',
    eligibility:
      'Open to legal residents of the 50 United States and DC aged 18 or older with a valid personal email address.',
    howItWorks:
      'Open the Offer Link: Click the action button on this page to enter the official CashApp $850 offer link.\nComplete Survey & Submit Email: Answer the simple survey-style questions, provide the requested basic details, and submit your valid email address at the end.\nSelection & Email Reward Delivery: Completed entries qualify for reward selection; if selected, you will be contacted directly at your submitted email address to receive your $850 reward.',
    terms:
      'Limit one entry per person or household per promotional cycle. Reward delivery is awarded to selected participants via the email address submitted in the survey. Reward Radar US is an independent directory and is not affiliated with Block, Inc. or CashApp.',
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
      'Learn how to enter for a $100 Netflix digital gift card in the US. Open the offer link, complete the short survey with your email, and check selection rules.',
    details:
      'The Netflix $100 digital gift card offer helps eligible US residents offset monthly streaming costs. Visitors open the offer link, fill out a few quick survey questions, and enter their active email address at the end—selected participants are contacted directly by email to receive their gift card.',
    eligibility:
      'Legal US residents aged 18+ with an active personal email address.',
    howItWorks:
      'Open the Offer Link: Click the action button to access the Netflix $100 offer page.\nComplete Survey & Submit Email: Fill out the short survey-style questions with your basic info and submit your valid email address at the end.\nSelection & Email Reward Delivery: Your completed entry enters reward selection; if selected, you will be contacted via your submitted email to receive your $100 Netflix gift card.',
    terms:
      'Digital gift codes are redeemable on US Netflix accounts only and carry no cash value. Selected participants are notified and fulfilled via email. Not sponsored or endorsed by Netflix, Inc.',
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
      'Review the McDonald’s $100 dining gift card offer for US residents 18+. Open the offer link, finish the short survey and email entry, and read terms.',
    details:
      'Participants in the McDonald’s $100 dining gift card offer can enter for a chance to receive a digital gift card usable at participating US locations. Simply open the offer link, answer the short survey questions, and submit your email at the end so you can be contacted if selected.',
    eligibility:
      'Open to US residents aged 18 or older with a valid personal email address.',
    howItWorks:
      'Open the Offer Link: Click the action button to open the McDonald’s $100 offer link.\nComplete Survey & Submit Email: Complete the simple survey-style steps with the requested basic info and submit your email address at the end.\nSelection & Email Reward Delivery: Eligible entries are entered for selection; if selected, we or the partner will contact you at your email address to deliver your $100 gift card.',
    terms:
      'Redeemable at participating US McDonald’s restaurants subject to card issuer rules. Selected participants are contacted via the email submitted on the survey. Reward Radar US is independent and not affiliated with McDonald’s Corporation.',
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
      'Check eligibility and claim steps for the Walmart $1,000 retail and grocery gift card offer for US residents 18+. Complete the short survey & email entry.',
    details:
      'The Walmart $1,000 shopping credit offer gives eligible US consumers a straightforward way to enter for a $1,000 eGift card usable online and at US Walmart Supercenters. Open the offer link, complete the quick survey steps with your basic details, and submit your email—selected participants are contacted directly via email.',
    eligibility:
      'Available exclusively to legal residents of the United States aged 18 and above with a valid email address. One entry per person and household.',
    howItWorks:
      'Open the Offer Link: Click the action button to visit the Walmart $1,000 offer page.\nComplete Survey & Submit Email: Answer the brief survey-style prompts and enter your valid email address at the final step to complete your entry.\nSelection & Email Reward Delivery: Once completed, your entry qualifies for reward selection; if selected, you will be contacted directly by email to receive your $1,000 Walmart gift card.',
    terms:
      'Limited to one entry per household. Gift cards are issued to selected participants via the email address submitted during the survey. Not endorsed by or affiliated with Walmart Inc.',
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
      'View full details for the Amazon $1,000 eGift card offer for US residents 18+. Open the offer link, complete the short survey with your email, and read terms.',
    details:
      'Eligible US participants can enter for a $1,000 Amazon.com digital gift card redeemable toward millions of items on Amazon US. Simply open the offer link behind the action button, answer the brief survey questions, and submit your active email address—selected entrants are contacted directly by email.',
    eligibility:
      'Legal US residents aged 18 or older with a verified personal email address.',
    howItWorks:
      'Open the Offer Link: Click the action button on this page to enter the Amazon $1,000 offer link.\nComplete Survey & Submit Email: Follow the simple on-screen survey steps, fill in the requested details, and submit your email address at the end.\nSelection & Email Reward Delivery: Your submission makes you eligible for reward selection; if selected, you will receive your $1,000 Amazon gift card instructions via your submitted email.',
    terms:
      'Amazon.com Gift Card restrictions apply; redeemable only on Amazon.com US. Only selected participants receive the gift card via email contact. Reward Radar US is not sponsored by or affiliated with Amazon.com, Inc.',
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
      'Explore the $1,000 CashApp reward offer for US residents 18+. Open the offer link, complete the short survey & email submission, and review terms.',
    details:
      'Designed for qualified US participants seeking a higher-value cash reward, the CashApp $1,000 offer uses a quick survey entry flow. Open the offer link, complete the short survey questions, and submit your valid email address at the end—if selected, you will be contacted directly at that email to receive your reward.',
    eligibility:
      'US residents 18+ only with an active personal email address.',
    howItWorks:
      'Open the Offer Link: Click the action button to open the official CashApp $1,000 offer link.\nComplete Survey & Submit Email: Answer the simple survey-style questions and submit your valid email address at the end to complete your entry.\nSelection & Email Reward Delivery: Completed entries qualify for selection; if selected, you will be contacted via your submitted email address to claim your $1,000 reward.',
    terms:
      'One entry per household. Reward delivery is communicated directly via the email submitted on the survey for selected participants. Not affiliated with or endorsed by CashApp.',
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
      'Open the Lookup Link: Click the action button to visit the unclaimed property lookup resource.\nEnter Search Details: Enter your legal name and current or prior US states to check for matching records.\nFollow Claim Instructions: Review any matching state treasury records and follow the official claim steps to recover funds.',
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
      'Find out how US residents 18+ can enter for a $500 Family Dollar gift card. Open the offer link, complete the short survey with your email, and view terms.',
    details:
      'The Family Dollar $500 gift card offer helps qualifying US households cover groceries, cleaning supplies, and everyday essentials. Open the offer link, complete the quick survey-style questions, and enter your valid email address at the end—selected participants are contacted directly via email to receive their gift card.',
    eligibility:
      'Legal residents of the contiguous United States aged 18 or older with a valid personal email address.',
    howItWorks:
      'Open the Offer Link: Click the action button to visit the Family Dollar $500 offer page.\nComplete Survey & Submit Email: Answer the quick survey-style questions and submit your valid email address at the end.\nSelection & Email Reward Delivery: Completed entries are eligible for selection; if selected, you will be contacted via your submitted email to receive your $500 gift card.',
    terms:
      'Valid at participating US Family Dollar retail stores. Selected entrants are contacted via email for reward delivery. Independent promotional directory; not affiliated with Family Dollar Stores, LLC.',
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
      'Check US 18+ eligibility and entry steps for the $100 Shein promotional gift card offer. Complete the short survey and submit your email for selection.',
    details:
      'Shoppers can enter for a $100 Shein digital shopping credit redeemable on US online orders for apparel, footwear, and accessories. Open the offer link, answer the simple survey questions, and submit your valid email at the end—if selected, you will be contacted directly by email.',
    eligibility:
      'Open to US residents aged 18 and older with an active personal email address.',
    howItWorks:
      'Open the Offer Link: Click the action button to open the Shein $100 offer link.\nComplete Survey & Submit Email: Fill out the simple survey steps with the requested info and submit your active email address at the end.\nSelection & Email Reward Delivery: Your completed entry enters reward selection; if selected, we or the partner will reach out via your submitted email to deliver your $100 Shein gift card.',
    terms:
      'Redeemable on US Shein purchases only; cannot be exchanged for cash. Gift cards are awarded to selected participants via email contact. Not sponsored or endorsed by Shein.',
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
      'Review eligibility rules and simple survey steps for the $100 Aldi US grocery gift card offer for residents 18+.',
    details:
      'The Aldi $100 grocery gift card offer gives US shoppers an easy way to enter for a $100 supermarket gift card usable at participating Aldi US locations. Open the offer link, answer the quick survey questions, and submit your email address at the end—selected participants receive their gift card via email contact.',
    eligibility:
      'Legal US residents aged 18+ with a valid personal email address residing near participating Aldi US retail locations.',
    howItWorks:
      'Open the Offer Link: Click the action button to access the Aldi $100 offer page.\nComplete Survey & Submit Email: Answer the short survey-style questions and submit your valid email address at the final step.\nSelection & Email Reward Delivery: Completed entries qualify for selection; if selected, you will be contacted directly at your submitted email address to receive your $100 Aldi gift card.',
    terms:
      'Gift card terms are set by the issuing partner and Aldi US retail policies. Selected entrants are notified and fulfilled via their submitted email. Reward Radar US is independent and not affiliated with ALDI Inc.',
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
    question: 'Is browsing and entering offers on Reward Radar US really free?',
    answer:
      'Yes. Reward Radar US is 100% free to browse and enter. You simply open the offer link behind the action button, answer a few short survey-style questions, and submit your valid email address at the end.',
    active: true,
    sortOrder: 1,
  },
  {
    id: 'faq-2',
    question: 'How does Reward Radar US verify each listing?',
    answer:
      'Our editorial team checks every destination offer link for active availability, summarizes US residency and 18+ eligibility rules, documents the simple survey and email submission steps, and verifies listing details before publishing.',
    active: true,
    sortOrder: 2,
  },
  {
    id: 'faq-3',
    question: 'How do I receive the gift card or reward after completing the survey?',
    answer:
      'Once you open the offer link, complete the short survey steps, and submit your email address at the end, your entry becomes eligible for reward selection. If you are selected, we or the offer partner will contact you directly at that submitted email address to deliver your gift card or reward.',
    active: true,
    sortOrder: 3,
  },
  {
    id: 'faq-4',
    question: 'Who is eligible to participate in these US online offers?',
    answer:
      'Listed reward offers USA and consumer offers USA are generally open to legal residents of the United States aged 18 or older with an active personal email address, subject to each offer’s official promotional terms.',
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
