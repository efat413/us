import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Edit3,
  ExternalLink,
  Gift,
  Share2,
  ShieldCheck,
} from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  buildOfferAltText,
  buildOfferFaqs,
  buildOfferStepItems,
  extractOfferKeywords,
  getCategorySlug,
  splitLandingHeadline,
  type OfferCategoryInfo,
  type OfferItem,
  type SiteConfig,
} from '../types/cms';
import { OfferVisual } from './OfferVisual';

interface OfferDetailPageProps {
  offer: OfferItem | null;
  relatedOffers: OfferItem[];
  categories?: OfferCategoryInfo[];
  siteConfig: SiteConfig;
  loading: boolean;
  isAdmin: boolean;
  isExpired?: boolean;
  getOfferPath: (offerId: string) => string;
  onNavigatePath: (path: string) => void;
  onSelectOffer: (offerId: string) => void;
  onEditOffer: (offerId: string) => void;
}

function formatVerifiedDate(raw?: string): string {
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

export function OfferDetailPage({
  offer,
  relatedOffers,
  categories = [],
  siteConfig,
  loading,
  isAdmin,
  isExpired = false,
  getOfferPath,
  onNavigatePath,
  onSelectOffer,
  onEditOffer,
}: OfferDetailPageProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [checkedSteps, setCheckedSteps] = useState<number[]>([]);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [showMobileSticky, setShowMobileSticky] = useState(false);

  useEffect(() => {
    setImgFailed(false);
    setCopied(false);
    setCheckedSteps([]);
    setOpenFaqIndex(0);
  }, [offer?.id, offer?.image]);

  useEffect(() => {
    if (!offer) {
      setShowMobileSticky(false);
      return;
    }
    const handleScroll = () => {
      setShowMobileSticky(window.scrollY > 480);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [offer]);

  const brandName = siteConfig.brandName || 'Reward Radar US';

  const stepItems = useMemo(
    () => (offer ? buildOfferStepItems(offer) : []),
    [offer],
  );

  const offerFaqs = useMemo(
    () => (offer ? buildOfferFaqs(offer, brandName) : []),
    [brandName, offer],
  );

  const headlineData = useMemo(
    () => (offer ? splitLandingHeadline(offer) : null),
    [offer],
  );

  const relatedTopics = useMemo(
    () => (offer ? extractOfferKeywords(offer, 8) : []),
    [offer],
  );

  if (!offer || !headlineData) {
    return (
      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-16 sm:py-24 space-y-14">
        <div className="bg-white rounded-2xl p-8 sm:p-14 border border-slate-200 text-center space-y-6">
          <div className="w-12 h-12 rounded-xl bg-slate-100 text-brand-blue flex items-center justify-center mx-auto">
            <Gift className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="space-y-3">
            <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight [text-wrap:balance]">
              {loading
                ? 'Loading Offer Details...'
                : isExpired
                  ? 'This Offer Has Expired'
                  : 'Offer Not Found'}
            </h1>
            <p className="text-slate-600 max-w-lg mx-auto text-sm sm:text-base leading-relaxed">
              {loading
                ? 'Please wait while we verify the latest availability for this listing.'
                : isExpired
                  ? 'This promotion is no longer active or has been retired by our editorial team. Browse currently verified US offers below.'
                  : 'This reward listing may have moved or no longer exists. Explore currently active verified US offers below.'}
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3 pt-1">
            <a
              href="/#offers"
              onClick={(e) => {
                e.preventDefault();
                onNavigatePath('/#offers');
              }}
              className="inline-flex items-center gap-2 px-6 py-3 bg-brand-blue text-white rounded-xl font-semibold text-sm hover:bg-brand-red transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Browse Active Offers
            </a>
            <a
              href="/about"
              onClick={(e) => {
                e.preventDefault();
                onNavigatePath('/about');
              }}
              className="inline-flex items-center gap-2 px-6 py-3 bg-slate-100 text-slate-800 rounded-xl font-semibold text-sm hover:bg-slate-200 transition-colors whitespace-nowrap"
            >
              Editorial Policy
            </a>
          </div>
        </div>

        {relatedOffers.length > 0 && (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
              Current Verified Alternatives
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {relatedOffers.map((item) => {
                const path = getOfferPath(item.id);
                return (
                  <a
                    key={item.id}
                    href={path}
                    onClick={(e) => {
                      e.preventDefault();
                      onSelectOffer(item.id);
                    }}
                    className="group bg-white rounded-2xl overflow-hidden border border-slate-200 flex flex-col hover:border-slate-300 transition-colors"
                  >
                    <OfferVisual
                      image={item.image}
                      brand={item.brand}
                      amount={item.amount}
                      color={item.color}
                      name={item.name}
                      category={item.category}
                      badgeText={item.badgeText}
                    />
                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                      <div className="space-y-1.5">
                        <p className="text-xs text-slate-500">
                          {item.brand} <span aria-hidden="true">·</span>{' '}
                          <span className="font-semibold text-brand-red tabular-nums font-mono">
                            {item.amount}
                          </span>
                        </p>
                        <h3 className="text-base font-bold text-slate-900 group-hover:text-brand-blue transition-colors">
                          {item.name}
                        </h3>
                        <p className="text-slate-600 text-sm line-clamp-2 leading-relaxed">
                          {item.desc}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand-blue group-hover:text-brand-red transition-colors">
                        View Offer <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                    </div>
                  </a>
                );
              })}
            </div>
          </div>
        )}
      </section>
    );
  }

  const offerPath = getOfferPath(offer.id);
  const categorySlug = getCategorySlug(offer.category);
  const categoryPath = `/category/${encodeURIComponent(categorySlug)}`;
  const showImage = Boolean(offer.image && !imgFailed);
  const altText = buildOfferAltText(offer);
  const formattedDate = formatVerifiedDate(offer.lastVerifiedAt);
  const primaryCtaLabel = offer.buttonText?.trim() || `Claim ${offer.amount} Offer`;
  const accentHex = BLUEPRINT_LIMITS.hexColorRegex.test(offer.color) ? offer.color : '#002868';
  const hasExtendedDetails = Boolean(
    offer.details && offer.details.trim() !== (offer.desc || '').trim(),
  );
  const eligibilityText =
    offer.eligibility?.trim() ||
    'Open to legal residents of the 50 United States and Washington, DC aged 18 or older with a valid email address.';
  const progressPct =
    stepItems.length > 0 ? Math.round((checkedSteps.length / stepItems.length) * 100) : 0;
  const allStepsChecked = stepItems.length > 0 && checkedSteps.length === stepItems.length;

  const toggleStep = (idx: number) => {
    setCheckedSteps((prev) =>
      prev.includes(idx) ? prev.filter((item) => item !== idx) : [...prev, idx],
    );
  };

  const handleCopyUrl = async () => {
    const shareUrl = `${window.location.origin}${offerPath}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}${offerPath}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${offer.name} (${offer.amount}) – ${brandName}`,
          text: offer.desc,
          url: shareUrl,
        });
        return;
      } catch {
        // Fallback to copy if share is dismissed
      }
    }
    await handleCopyUrl();
  };

  const summaryRows: Array<{ label: string; value: string; href?: string; highlight?: boolean }> = [
    { label: 'Program Name', value: offer.name },
    { label: 'Featured Brand', value: offer.brand },
    { label: 'Stated Reward Value', value: offer.amount, highlight: true },
    { label: 'Participation Fee', value: '$0 to start (sponsor verification steps required)' },
    { label: 'Category', value: offer.category, href: categoryPath },
    { label: 'Eligible Region', value: 'United States (50 States & DC)' },
    { label: 'Minimum Age', value: '18 years or older' },
    { label: 'Destination Portal', value: 'External HTTPS Partner Page' },
    { label: 'Verified Source', value: offer.verifiedSource || 'Partner Promotional Portal' },
    { label: 'Last Editorial Check', value: formattedDate },
    {
      label: 'Reviewed By',
      value: siteConfig.editorialName || `${brandName} Editorial Team`,
      href: '/about',
    },
  ];

  return (
    <div className="bg-[#F8FAFC] text-slate-900 pb-20">
      <article itemScope itemType="https://schema.org/WebPage">
        {/* STANDALONE LANDING HERO */}
        <section
          className="relative bg-white border-b border-slate-200 overflow-hidden"
          style={{
            backgroundImage: `radial-gradient(65% 75% at 100% 0%, ${accentHex}0D 0%, transparent 70%)`,
          }}
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-12 sm:pt-7 sm:pb-16 space-y-8 sm:space-y-11">
            {/* Quiet Breadcrumb & Utility Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <nav
                aria-label="Breadcrumb"
                className="flex items-center gap-1.5 text-xs text-slate-500 min-w-0"
              >
                <a
                  href="/"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigatePath('/');
                  }}
                  className="hover:text-brand-blue transition-colors whitespace-nowrap"
                >
                  Home
                </a>
                <ChevronRight className="w-3.5 h-3.5 text-slate-300 shrink-0" aria-hidden="true" />
                <a
                  href={categoryPath}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigatePath(categoryPath);
                  }}
                  className="hover:text-brand-blue transition-colors whitespace-nowrap"
                >
                  {offer.category}
                </a>
                <ChevronRight className="w-3.5 h-3.5 text-slate-300 shrink-0" aria-hidden="true" />
                <span className="text-slate-900 font-medium truncate max-w-[180px] sm:max-w-sm">
                  {offer.name}
                </span>
              </nav>

              <div className="flex items-center gap-4 text-xs font-medium text-slate-600 shrink-0">
                <a
                  href="/#offers"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigatePath('/#offers');
                  }}
                  className="inline-flex items-center gap-1.5 hover:text-brand-blue transition-colors whitespace-nowrap"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>All offers</span>
                </a>
                <button
                  type="button"
                  onClick={() => void handleCopyUrl()}
                  className="inline-flex items-center gap-1.5 hover:text-brand-blue transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue rounded"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                      <span className="text-emerald-700">Link copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copy link</span>
                    </>
                  )}
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => onEditOffer(offer.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-semibold hover:bg-brand-blue transition-colors whitespace-nowrap"
                  >
                    <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Edit offer</span>
                  </button>
                )}
              </div>
            </div>

            {/* 2-Column Editorial Hero Split */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
                {/* Clean Unboxed Kicker Line (zero pill enclosures) */}
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] font-medium text-slate-500">
                  <span className="text-brand-blue font-semibold">{offer.brand}</span>
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <a
                    href={categoryPath}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigatePath(categoryPath);
                    }}
                    className="hover:text-brand-blue transition-colors"
                  >
                    {offer.category}
                  </a>
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <span className="tabular-nums">Verified {formattedDate}</span>
                  {!offer.active && (
                    <>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="text-amber-700 font-semibold">Hidden draft</span>
                    </>
                  )}
                </div>

                {/* Statement Landing-Page Display Headline */}
                <div className="space-y-4">
                  <div className="space-y-2.5">
                    {!headlineData.amountAlreadyInTitle && offer.amount && (
                      <p className="text-sm font-semibold text-brand-red font-mono tabular-nums tracking-tight">
                        {offer.amount} Reward Opportunity
                      </p>
                    )}
                    <h1
                      itemProp="headline"
                      className="text-[clamp(2.35rem,4.5vw,3.75rem)] font-extrabold text-slate-950 leading-[1.04] tracking-[-0.03em] [text-wrap:balance]"
                    >
                      {headlineData.segments.map((seg, idx) =>
                        seg.accent ? (
                          <span
                            key={idx}
                            className="text-brand-red underline decoration-brand-red/25 underline-offset-[6px] decoration-[3px]"
                          >
                            {seg.text}
                          </span>
                        ) : (
                          <span key={idx}>{seg.text}</span>
                        ),
                      )}
                    </h1>
                  </div>

                  {/* Subtle architectural rule separating headline and value proposition */}
                  <div className="w-12 h-[3px] bg-brand-red rounded-full" aria-hidden="true" />

                  <p
                    itemProp="description"
                    className="text-base sm:text-[1.125rem] text-slate-600 leading-[1.65] max-w-[54ch]"
                  >
                    {offer.desc || offer.details}
                  </p>
                </div>

                {/* Clean Key Metrics Row */}
                <div className="flex flex-wrap items-center gap-y-3 divide-x divide-slate-200 pt-1">
                  <div className="pr-6 sm:pr-7">
                    <div className="text-xs text-slate-500">Reward value</div>
                    <div className="mt-0.5 text-2xl sm:text-[1.875rem] font-extrabold text-slate-950 tracking-tight tabular-nums font-mono leading-none">
                      {offer.amount}
                    </div>
                  </div>
                  <div className="px-6 sm:px-7">
                    <div className="text-xs text-slate-500">Cost to start</div>
                    <div className="mt-0.5 text-lg sm:text-xl font-bold text-slate-900 tabular-nums leading-none">
                      $0 Free
                    </div>
                  </div>
                  <div className="pl-6 sm:pl-7">
                    <div className="text-xs text-slate-500">Audience</div>
                    <div className="mt-0.5 text-sm sm:text-base font-semibold text-slate-900 leading-none">
                      US Residents 18+
                    </div>
                  </div>
                </div>

                {/* Single Dominant Primary CTA + Quiet Secondary Anchor */}
                <div className="space-y-3 pt-2">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3.5 sm:gap-6">
                    <a
                      href={offer.url}
                      target="_blank"
                      rel="noopener noreferrer sponsored"
                      className="inline-flex items-center justify-center gap-2.5 py-4 px-8 bg-brand-red text-white rounded-xl font-bold text-base hover:bg-[#9E0827] transition-all duration-150 shadow-[0_12px_26px_-12px_rgba(191,10,48,0.6)] hover:shadow-[0_14px_30px_-10px_rgba(191,10,48,0.72)] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-brand-red min-h-[54px]"
                    >
                      <span>{primaryCtaLabel}</span>
                      <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
                    </a>
                    <a
                      href="#how-it-works"
                      className="inline-flex items-center justify-center sm:justify-start gap-1.5 text-sm font-semibold text-slate-700 hover:text-brand-blue transition-colors py-2 whitespace-nowrap"
                    >
                      <span>See how it works</span>
                      <ArrowDown className="w-4 h-4" aria-hidden="true" />
                    </a>
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Opens external HTTPS partner portal · Sponsored listing ·{' '}
                    <a
                      href="/disclosures#offer-disclosure"
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigatePath('/disclosures#offer-disclosure');
                      }}
                      className="underline decoration-slate-300 hover:text-slate-800 hover:decoration-slate-500"
                    >
                      Offer disclosure
                    </a>
                  </p>
                </div>
              </div>

              {/* Hero Showcase Visual (LCP Element) */}
              <div className="lg:col-span-6 flex">
                <div className="relative w-full rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 aspect-[16/9] lg:aspect-auto lg:min-h-[410px]">
                  {showImage ? (
                    <>
                      <img
                        src={offer.image}
                        alt={altText}
                        width={1200}
                        height={675}
                        loading="eager"
                        decoding="async"
                        fetchPriority="high"
                        referrerPolicy="no-referrer"
                        onError={() => setImgFailed(true)}
                        className="w-full h-full object-cover block"
                      />
                      <div
                        className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/80 via-black/35 to-transparent pointer-events-none"
                        aria-hidden="true"
                      />
                      <div className="absolute inset-x-5 sm:inset-x-6 bottom-4 sm:bottom-5 flex items-end justify-between gap-4 text-white">
                        <div className="min-w-0">
                          <div className="text-[11px] text-white/80 font-medium truncate">
                            {offer.badgeText?.trim() || 'Editorially reviewed listing'}
                          </div>
                          <div className="text-sm font-semibold text-white truncate">
                            {offer.brand} · {offer.category}
                          </div>
                        </div>
                        <span className="font-mono text-base sm:text-lg font-bold tabular-nums text-white shrink-0">
                          {offer.amount}
                        </span>
                      </div>
                    </>
                  ) : (
                    <div
                      className="w-full h-full p-8 sm:p-11 flex flex-col justify-between text-white"
                      style={{
                        background: `linear-gradient(135deg, ${accentHex} 0%, #0F172A 100%)`,
                      }}
                    >
                      <div className="flex items-center justify-between text-xs font-medium text-white/80">
                        <span>{offer.brand}</span>
                        <span>{offer.category}</span>
                      </div>
                      <div className="space-y-2">
                        <div className="text-5xl sm:text-6xl font-extrabold tracking-tight tabular-nums font-mono">
                          {offer.amount}
                        </div>
                        <div className="text-base sm:text-lg text-white/90 font-semibold max-w-md [text-wrap:balance]">
                          {offer.name}
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-xs text-white/75 pt-4 border-t border-white/15">
                        <span>{offer.badgeText?.trim() || 'Verified US Offer'}</span>
                        <span className="tabular-nums">Checked {formattedDate}</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Full-Width 4-Column Proof & Quick Facts Row */}
            <dl className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-2xl bg-[#F8FAFC] divide-x divide-y lg:divide-y-0 divide-slate-200 overflow-hidden">
              <div className="px-5 py-4 sm:px-6 sm:py-5">
                <dt className="text-xs text-slate-500">Program value</dt>
                <dd className="mt-1 text-base sm:text-lg font-bold text-slate-950 tabular-nums font-mono">
                  {offer.amount}
                </dd>
              </div>
              <div className="px-5 py-4 sm:px-6 sm:py-5">
                <dt className="text-xs text-slate-500">Featured brand</dt>
                <dd className="mt-1 text-base sm:text-lg font-bold text-slate-950 truncate">
                  {offer.brand}
                </dd>
              </div>
              <div className="px-5 py-4 sm:px-6 sm:py-5">
                <dt className="text-xs text-slate-500">Editorial status</dt>
                <dd className="mt-1 text-sm sm:text-base font-semibold text-emerald-800 inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{offer.active ? 'Active & Verified' : 'Archived Draft'}</span>
                </dd>
              </div>
              <div className="px-5 py-4 sm:px-6 sm:py-5">
                <dt className="text-xs text-slate-500">Last reviewed</dt>
                <dd className="mt-1 text-sm sm:text-base font-semibold text-slate-950 tabular-nums">
                  {formattedDate}
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {/* MAIN 2-COLUMN LANDING FLOW */}
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-12 sm:pt-16 pb-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            {/* Primary Editorial Column */}
            <div className="lg:col-span-8 space-y-14">
              {/* 01. Offer Overview */}
              <section id="overview" className="scroll-mt-24 space-y-6">
                <div className="space-y-2">
                  <p className="text-xs font-mono font-medium text-brand-blue tabular-nums">
                    01. Program overview
                  </p>
                  <h2 className="text-2xl sm:text-[2rem] font-extrabold text-slate-950 tracking-tight leading-tight [text-wrap:balance]">
                    What to know about {offer.name}
                  </h2>
                </div>

                <div className="text-slate-700 text-base leading-[1.7] space-y-4 max-w-[68ch]">
                  {hasExtendedDetails ? (
                    <>
                      <p className="font-medium text-slate-900">{offer.desc}</p>
                      <p className="whitespace-pre-line">{offer.details}</p>
                    </>
                  ) : (
                    <p className="whitespace-pre-line">{offer.desc}</p>
                  )}
                  <p className="text-slate-600 text-[15px]">
                    Published inside our{' '}
                    <a
                      href={categoryPath}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigatePath(categoryPath);
                      }}
                      className="text-brand-blue font-semibold underline decoration-slate-300 hover:decoration-brand-blue"
                    >
                      {offer.category} directory
                    </a>
                    , this listing is checked against our{' '}
                    <a
                      href="/about"
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigatePath('/about');
                      }}
                      className="text-brand-blue font-semibold underline decoration-slate-300 hover:decoration-brand-blue"
                    >
                      editorial verification standards
                    </a>{' '}
                    to confirm active destination access, HTTPS security, and disclosed US
                    participation rules.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 pt-6 border-t border-slate-200">
                  <div className="space-y-3">
                    <h3 className="text-sm font-bold text-slate-950">Key program highlights</h3>
                    <ul className="space-y-2.5 text-sm text-slate-600 leading-relaxed">
                      <li className="flex items-start gap-2.5">
                        <Check
                          className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>
                          Stated reward value of{' '}
                          <strong className="text-slate-950 font-semibold">{offer.amount}</strong>
                        </span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Check
                          className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>No registration fee required on {brandName}</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Check
                          className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>Direct link to external HTTPS partner portal</span>
                      </li>
                    </ul>
                  </div>

                  <div className="space-y-3">
                    <h3 className="text-sm font-bold text-slate-950">Before you begin</h3>
                    <ul className="space-y-2.5 text-sm text-slate-600 leading-relaxed">
                      <li className="flex items-start gap-2.5">
                        <Check
                          className="w-4 h-4 text-brand-blue shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>Active personal email address for sponsor confirmation</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Check
                          className="w-4 h-4 text-brand-blue shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>Accurate US residential details (18+ verification)</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Check
                          className="w-4 h-4 text-brand-blue shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>Standard browser with VPN or ad-blockers paused</span>
                      </li>
                    </ul>
                  </div>
                </div>
              </section>

              <hr className="border-slate-200" />

              {/* 02. Interactive Step-by-Step Claim Guide (HowTo Schema Parity) */}
              <section id="how-it-works" className="scroll-mt-24 space-y-6">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div className="space-y-2">
                    <p className="text-xs font-mono font-medium text-brand-blue tabular-nums">
                      02. Step-by-step guide
                    </p>
                    <h2 className="text-2xl sm:text-[2rem] font-extrabold text-slate-950 tracking-tight leading-tight [text-wrap:balance]">
                      How to claim {offer.name}
                    </h2>
                    <p className="text-sm text-slate-600">
                      Review each step below before visiting the sponsor portal. Check off steps as
                      you prepare.
                    </p>
                  </div>
                  <div className="text-xs font-mono font-semibold text-slate-600 tabular-nums shrink-0">
                    {checkedSteps.length}/{stepItems.length} reviewed
                  </div>
                </div>

                {/* Progress Bar */}
                <div
                  className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden"
                  role="progressbar"
                  aria-valuenow={progressPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Claim checklist progress"
                >
                  <div
                    className="h-full bg-brand-blue transition-transform duration-200 origin-left"
                    style={{ transform: `scaleX(${progressPct / 100})` }}
                  />
                </div>

                <ol className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-200 overflow-hidden">
                  {stepItems.map((step, idx) => {
                    const isDone = checkedSteps.includes(idx);
                    return (
                      <li
                        key={step.number}
                        id={`step-${idx + 1}`}
                        className="p-5 sm:p-6 transition-colors hover:bg-slate-50/70"
                      >
                        <div className="flex items-start gap-4 sm:gap-5">
                          <span
                            className={`text-sm font-mono font-bold tabular-nums pt-0.5 shrink-0 ${
                              isDone ? 'text-emerald-700' : 'text-brand-blue'
                            }`}
                          >
                            {step.number}.
                          </span>
                          <div className="flex-1 min-w-0 space-y-1.5">
                            <h3
                              className={`text-base font-bold transition-colors ${
                                isDone ? 'text-slate-400 line-through' : 'text-slate-950'
                              }`}
                            >
                              {step.title}
                            </h3>
                            <p className="text-sm text-slate-600 leading-relaxed">
                              {step.description}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleStep(idx)}
                            aria-pressed={isDone}
                            aria-label={`Mark step ${idx + 1} as ${isDone ? 'not reviewed' : 'reviewed'}`}
                            className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue ${
                              isDone
                                ? 'bg-emerald-700 border-emerald-700 text-white'
                                : 'bg-white border-slate-300 text-transparent hover:border-brand-blue'
                            }`}
                          >
                            <Check className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ol>

                {allStepsChecked && (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-4 bg-white border border-emerald-200 rounded-xl">
                    <p className="text-sm font-medium text-emerald-900">
                      All steps reviewed. You are ready to open the {offer.brand} promotion portal.
                    </p>
                    <a
                      href={offer.url}
                      target="_blank"
                      rel="noopener noreferrer sponsored"
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-brand-red text-white text-xs font-bold rounded-lg hover:bg-[#9E0827] transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>{primaryCtaLabel}</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </div>
                )}
              </section>

              <hr className="border-slate-200" />

              {/* 03. Eligibility & Official Terms */}
              <section id="eligibility" className="scroll-mt-24 space-y-6">
                <div className="space-y-2">
                  <p className="text-xs font-mono font-medium text-brand-blue tabular-nums">
                    03. Qualification rules
                  </p>
                  <h2 className="text-2xl sm:text-[2rem] font-extrabold text-slate-950 tracking-tight leading-tight">
                    Eligibility requirements &amp; terms
                  </h2>
                </div>

                <p className="text-base text-slate-700 leading-[1.7] max-w-[68ch]">
                  {eligibilityText}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 bg-white border border-slate-200 rounded-2xl p-6 sm:p-7">
                  <div className="space-y-2.5">
                    <h3 className="text-sm font-bold text-slate-950">Who can participate</h3>
                    <ul className="space-y-2 text-sm text-slate-600 leading-relaxed">
                      <li>Legal residents of the 50 United States &amp; DC</li>
                      <li>Individuals aged 18 years or older</li>
                      <li>New participants for the current promotion cycle</li>
                      <li>Users registering with a valid personal email</li>
                    </ul>
                  </div>
                  <div className="space-y-2.5 sm:border-l sm:border-slate-100 sm:pl-8">
                    <h3 className="text-sm font-bold text-slate-950">Important conditions</h3>
                    <ul className="space-y-2 text-sm text-slate-600 leading-relaxed">
                      <li>Typically limited to one claim per household</li>
                      <li>Sponsor verification &amp; activity rules apply</li>
                      <li>Avoid VPNs or duplicate entries during sign-up</li>
                      <li>Fulfillment is managed directly by the sponsor</li>
                    </ul>
                  </div>
                </div>

                {offer.terms && (
                  <div className="space-y-1.5 pt-1">
                    <h3 className="text-sm font-bold text-slate-950">Official terms summary</h3>
                    <p className="text-sm text-slate-600 leading-relaxed max-w-[68ch]">
                      {offer.terms}
                    </p>
                  </div>
                )}
              </section>

              <hr className="border-slate-200" />

              {/* 04. Program Specifications Table (Featured Snippet Optimized) */}
              <section id="offer-facts" className="scroll-mt-24 space-y-5">
                <div className="space-y-2">
                  <p className="text-xs font-mono font-medium text-brand-blue tabular-nums">
                    04. Quick reference
                  </p>
                  <h2 className="text-2xl sm:text-[2rem] font-extrabold text-slate-950 tracking-tight leading-tight">
                    {offer.brand} {offer.amount} program summary
                  </h2>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                  <table className="w-full text-left border-collapse text-sm">
                    <tbody className="divide-y divide-slate-200">
                      {summaryRows.map((row) => (
                        <tr key={row.label} className="hover:bg-slate-50/60 transition-colors">
                          <th
                            scope="row"
                            className="py-3.5 px-5 sm:px-6 font-semibold text-slate-600 w-[42%] sm:w-[34%] align-top bg-slate-50/60"
                          >
                            {row.label}
                          </th>
                          <td className="py-3.5 px-5 sm:px-6 text-slate-900 align-top tabular-nums">
                            {row.href ? (
                              <a
                                href={row.href}
                                onClick={(e) => {
                                  e.preventDefault();
                                  onNavigatePath(row.href!);
                                }}
                                className="text-brand-blue font-semibold hover:underline"
                              >
                                {row.value}
                              </a>
                            ) : (
                              <span
                                className={
                                  row.highlight ? 'font-bold text-brand-red font-mono' : ''
                                }
                              >
                                {row.value}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <hr className="border-slate-200" />

              {/* 05. Offer-Specific FAQs (1:1 Parity with FAQPage JSON-LD) */}
              <section id="faq" className="scroll-mt-24 space-y-5 cv-auto">
                <div className="space-y-2">
                  <p className="text-xs font-mono font-medium text-brand-blue tabular-nums">
                    05. Common questions
                  </p>
                  <h2 className="text-2xl sm:text-[2rem] font-extrabold text-slate-950 tracking-tight leading-tight">
                    Frequently asked questions
                  </h2>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-200 overflow-hidden">
                  {offerFaqs.map((faq, idx) => {
                    const isOpen = openFaqIndex === idx;
                    return (
                      <div key={faq.question}>
                        <h3 className="m-0">
                          <button
                            type="button"
                            onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                            aria-expanded={isOpen}
                            className="w-full flex items-center justify-between gap-4 px-5 sm:px-6 py-4 sm:py-5 text-left text-[15px] sm:text-base font-semibold text-slate-950 hover:bg-slate-50/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-blue"
                          >
                            <span>{faq.question}</span>
                            <ChevronDown
                              className={`w-4 h-4 text-slate-500 shrink-0 transition-transform duration-200 ${
                                isOpen ? 'rotate-180' : ''
                              }`}
                              aria-hidden="true"
                            />
                          </button>
                        </h3>
                        {isOpen && (
                          <div className="px-5 sm:px-6 pb-5 text-sm text-slate-600 leading-relaxed max-w-[68ch]">
                            {faq.answer}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Editorial Verification & Related Search Topics (E-E-A-T) */}
              <section
                id="editorial-verification"
                className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-slate-950">
                    Editorial verification &amp; disclosures
                  </h2>
                  <span className="text-xs text-slate-500 font-mono tabular-nums">
                    Checked {formattedDate}
                  </span>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Reviewed by{' '}
                  <strong className="text-slate-900 font-semibold">
                    {siteConfig.editorialName || `${brandName} Editorial Team`}
                  </strong>{' '}
                  ({siteConfig.editorialRole || 'Consumer Promotions & Verification Desk'}).{' '}
                  {siteConfig.editorialNote}
                </p>
                <p className="text-xs text-slate-500 leading-relaxed">
                  <strong className="text-slate-700">Source:</strong>{' '}
                  {offer.verifiedSource || 'Partner Promotional Portal'}. {brandName} is an
                  independent directory and may receive compensation when visitors participate via
                  outbound links. All trademarks belong to their respective owners.
                </p>
                {relatedTopics.length > 0 && (
                  <p className="text-xs text-slate-500 leading-relaxed pt-3 border-t border-slate-100">
                    <span className="font-semibold text-slate-700">Related topics: </span>
                    {relatedTopics.map((topic, i) => (
                      <span key={topic}>
                        {i > 0 && (
                          <span className="mx-1.5 text-slate-300" aria-hidden="true">
                            ·
                          </span>
                        )}
                        <span>{topic}</span>
                      </span>
                    ))}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-3 border-t border-slate-100 text-xs font-semibold text-brand-blue">
                  <a
                    href="/about"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigatePath('/about');
                    }}
                    className="hover:underline"
                  >
                    Editorial Policy
                  </a>
                  <a
                    href="/disclosures#offer-disclosure"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigatePath('/disclosures#offer-disclosure');
                    }}
                    className="hover:underline"
                  >
                    Offer Disclosure
                  </a>
                  <a
                    href="/disclosures#advertising-disclosure"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigatePath('/disclosures#advertising-disclosure');
                    }}
                    className="hover:underline"
                  >
                    Advertising Disclosure
                  </a>
                  <a
                    href="/disclosures#brand-disclaimer"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigatePath('/disclosures#brand-disclaimer');
                    }}
                    className="hover:underline"
                  >
                    Brand Disclaimer
                  </a>
                  <a
                    href="/contact"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigatePath('/contact');
                    }}
                    className="hover:underline text-slate-600 hover:text-brand-red"
                  >
                    Report expired link
                  </a>
                </div>
              </section>
            </div>

            {/* Sticky Desktop Action Sidebar */}
            <aside className="lg:col-span-4 hidden lg:block sticky top-24 space-y-6">
              <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
                <div className="space-y-1.5">
                  <p className="text-xs text-slate-500">
                    {offer.brand} <span aria-hidden="true">·</span> {offer.category}
                  </p>
                  <div className="text-3xl font-extrabold text-slate-950 tracking-tight tabular-nums font-mono">
                    {offer.amount}
                  </div>
                  <p className="text-sm font-semibold text-slate-800 leading-snug [text-wrap:balance]">
                    {offer.name}
                  </p>
                </div>

                <dl className="divide-y divide-slate-100 text-xs border-y border-slate-100">
                  <div className="py-2.5 flex items-center justify-between gap-2">
                    <dt className="text-slate-500">Entry fee</dt>
                    <dd className="font-semibold text-slate-900 tabular-nums">$0 Free</dd>
                  </div>
                  <div className="py-2.5 flex items-center justify-between gap-2">
                    <dt className="text-slate-500">Residency</dt>
                    <dd className="font-semibold text-slate-900">United States</dd>
                  </div>
                  <div className="py-2.5 flex items-center justify-between gap-2">
                    <dt className="text-slate-500">Minimum age</dt>
                    <dd className="font-semibold text-slate-900 tabular-nums">18+ years</dd>
                  </div>
                  <div className="py-2.5 flex items-center justify-between gap-2">
                    <dt className="text-slate-500">Last verified</dt>
                    <dd className="font-semibold text-slate-900 tabular-nums">{formattedDate}</dd>
                  </div>
                </dl>

                <a
                  href={offer.url}
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-5 bg-brand-red text-white rounded-xl font-bold text-sm hover:bg-[#9E0827] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-brand-red"
                >
                  <span className="truncate">{primaryCtaLabel}</span>
                  <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
                </a>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => void handleCopyUrl()}
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                        <span className="text-emerald-700">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Copy link</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleShare()}
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
                  >
                    <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Share</span>
                  </button>
                </div>

                <p className="text-[11px] text-slate-500 leading-relaxed text-center">
                  Sponsored external listing ·{' '}
                  <a
                    href="/disclosures"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigatePath('/disclosures');
                    }}
                    className="underline hover:text-slate-800"
                  >
                    Disclosures
                  </a>{' '}
                  ·{' '}
                  <a
                    href="/contact"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigatePath('/contact');
                    }}
                    className="underline hover:text-slate-800"
                  >
                    Report issue
                  </a>
                </p>
              </div>

              {categories.length > 0 && (
                <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
                  <h2 className="text-sm font-bold text-slate-950">Browse US categories</h2>
                  <ul className="divide-y divide-slate-100 text-sm">
                    {categories.map((cat) => {
                      const path = `/category/${encodeURIComponent(cat.slug)}`;
                      const isCurrent = cat.slug === categorySlug;
                      return (
                        <li key={cat.slug}>
                          <a
                            href={path}
                            onClick={(e) => {
                              e.preventDefault();
                              onNavigatePath(path);
                            }}
                            className={`flex items-center justify-between py-2.5 transition-colors ${
                              isCurrent
                                ? 'font-semibold text-brand-blue'
                                : 'text-slate-600 hover:text-brand-blue'
                            }`}
                          >
                            <span>{cat.label}</span>
                            <ChevronRight className="w-4 h-4 text-slate-400" aria-hidden="true" />
                          </a>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </aside>
          </div>

          {/* Closing High-Contrast Conversion Band */}
          <section className="mt-16 bg-slate-950 text-white rounded-2xl p-8 sm:p-12 flex flex-col md:flex-row md:items-center justify-between gap-8 border border-slate-800">
            <div className="space-y-3 max-w-xl">
              <p className="text-xs font-medium text-slate-400 tracking-wide">
                {offer.brand} · {offer.amount} Reward · US Residents 18+
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight [text-wrap:balance]">
                Ready to check eligibility for {offer.name}?
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                Continue directly to the external HTTPS sponsor page to confirm your email and
                review official qualification requirements.
              </p>
            </div>
            <div className="flex flex-col items-stretch sm:items-end gap-2 shrink-0">
              <a
                href={offer.url}
                target="_blank"
                rel="noopener noreferrer sponsored"
                className="inline-flex items-center justify-center gap-2.5 py-4 px-8 bg-brand-red text-white rounded-xl font-bold text-sm sm:text-base hover:bg-[#9E0827] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 focus-visible:ring-white"
              >
                <span>{primaryCtaLabel}</span>
                <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
              </a>
              <span className="text-[11px] text-slate-400 text-center sm:text-right">
                Free to open · Sponsored partner link
              </span>
            </div>
          </section>
        </div>
      </article>

      {/* Related Verified Offers (Internal Linking Silo) */}
      {relatedOffers.length > 0 && (
        <section
          id="related-offers"
          className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-8 scroll-mt-24 cv-auto"
        >
          <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
            <div className="space-y-1">
              <h2 className="text-2xl font-extrabold text-slate-950 tracking-tight">
                More verified {offer.category} &amp; US offers
              </h2>
              <p className="text-sm text-slate-600">
                Compare similar reviewed reward programs available to US residents.
              </p>
            </div>
            <a
              href="/#offers"
              onClick={(e) => {
                e.preventDefault();
                onNavigatePath('/#offers');
              }}
              className="text-sm font-semibold text-brand-blue hover:text-brand-red transition-colors whitespace-nowrap"
            >
              View all offers →
            </a>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {relatedOffers.map((item) => {
              const path = getOfferPath(item.id);
              return (
                <a
                  key={item.id}
                  href={path}
                  onClick={(e) => {
                    e.preventDefault();
                    onSelectOffer(item.id);
                  }}
                  className="group bg-white rounded-2xl overflow-hidden border border-slate-200 flex flex-col hover:border-slate-300 transition-colors"
                >
                  <OfferVisual
                    image={item.image}
                    brand={item.brand}
                    amount={item.amount}
                    color={item.color}
                    name={item.name}
                    category={item.category}
                    badgeText={item.badgeText}
                  />
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-1.5">
                      <p className="text-xs text-slate-500">
                        {item.brand} <span aria-hidden="true">·</span> {item.category}{' '}
                        <span aria-hidden="true">·</span>{' '}
                        <span className="font-semibold text-brand-red tabular-nums font-mono">
                          {item.amount}
                        </span>
                      </p>
                      <h3 className="text-base font-bold text-slate-950 group-hover:text-brand-blue transition-colors">
                        {item.name}
                      </h3>
                      <p className="text-slate-600 text-sm line-clamp-2 leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-brand-blue">
                      <span>Open offer page</span>
                      <ArrowRight
                        className="w-3.5 h-3.5 text-brand-red group-hover:translate-x-0.5 transition-transform"
                        aria-hidden="true"
                      />
                    </div>
                  </div>
                </a>
              );
            })}
          </div>
        </section>
      )}

      {/* Compact Sticky Mobile CTA Bar (56px height, appears only after scrolling past hero) */}
      <div
        className={`lg:hidden fixed bottom-0 inset-x-0 z-40 h-14 bg-white/95 backdrop-blur-md border-t border-slate-200 px-4 flex items-center justify-between gap-3 transition-transform duration-200 ${
          showMobileSticky ? 'translate-y-0' : 'translate-y-full pointer-events-none'
        }`}
        aria-hidden={!showMobileSticky}
      >
        <div className="min-w-0">
          <div className="text-sm font-bold text-slate-950 leading-tight tabular-nums font-mono">
            {offer.amount}
          </div>
          <div className="text-xs font-medium text-slate-600 truncate">{offer.name}</div>
        </div>
        <a
          href={offer.url}
          target="_blank"
          rel="noopener noreferrer sponsored"
          tabIndex={showMobileSticky ? 0 : -1}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-brand-red text-white rounded-lg text-xs font-bold hover:bg-[#9E0827] transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
        >
          <span>{primaryCtaLabel}</span>
          <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}
