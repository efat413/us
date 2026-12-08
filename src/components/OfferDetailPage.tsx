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
  buildOfferAltText,
  buildOfferFaqs,
  buildOfferStepItems,
  getCategorySlug,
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
      setShowMobileSticky(window.scrollY > 460);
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

  if (!offer) {
    return (
      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-16 space-y-14">
        <div className="bg-white rounded-2xl p-8 sm:p-12 border border-slate-200 text-center space-y-6">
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
                          <span className="font-semibold text-brand-red tabular-nums">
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
  const hasExtendedDetails = Boolean(
    offer.details && offer.details.trim() !== (offer.desc || '').trim(),
  );
  const eligibilityText =
    offer.eligibility?.trim() ||
    'Open to legal residents of the 50 United States and Washington, DC aged 18 or older with a valid email address.';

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
        // Fallback to copy if user dismisses or share fails
      }
    }
    await handleCopyUrl();
  };

  const jumpLinks = [
    { href: '#overview', label: 'Overview' },
    { href: '#how-it-works', label: 'How to Claim' },
    { href: '#eligibility', label: 'Eligibility' },
    { href: '#offer-facts', label: 'Program Summary' },
    { href: '#faq', label: 'FAQ' },
    ...(relatedOffers.length > 0 ? [{ href: '#related-offers', label: 'Related Offers' }] : []),
  ];

  const summaryRows: Array<{ label: string; value: string; href?: string }> = [
    { label: 'Program Name', value: offer.name },
    { label: 'Featured Brand', value: offer.brand },
    { label: 'Stated Reward Value', value: offer.amount },
    {
      label: 'Participation Fee',
      value: '$0 to start (sponsor verification steps required)',
    },
    { label: 'Category', value: offer.category, href: categoryPath },
    { label: 'Eligible Region', value: 'United States (50 States & DC)' },
    { label: 'Minimum Age', value: '18 years or older' },
    { label: 'Destination Portal', value: 'External HTTPS Partner Page' },
    {
      label: 'Verified Source',
      value: offer.verifiedSource || 'Partner Promotional Portal',
    },
    { label: 'Last Editorial Check', value: formattedDate },
    {
      label: 'Reviewed By',
      value: siteConfig.editorialName || `${brandName} Editorial Team`,
      href: '/about',
    },
  ];

  return (
    <div className="bg-[#F8FAFC] text-slate-900 pb-20 lg:pb-20">
      <article itemScope itemType="https://schema.org/WebPage">
        {/* Full-Width Standalone Landing Hero */}
        <div className="bg-white border-b border-slate-200">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-10 sm:pt-7 sm:pb-14 space-y-6 sm:space-y-8">
            {/* Breadcrumb & Quiet Utility Row */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <nav
                aria-label="Breadcrumb"
                className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 min-w-0"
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
                <span className="text-slate-900 font-medium truncate max-w-[200px] sm:max-w-xs">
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
                      <span className="text-emerald-700">Copied</span>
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
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-brand-blue text-white rounded-lg text-xs font-semibold hover:bg-brand-red transition-colors whitespace-nowrap"
                  >
                    <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Edit offer</span>
                  </button>
                )}
              </div>
            </div>

            {/* 2-Column Hero Split (items-stretch for balanced desktop frame) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
                {/* Unboxed metadata kicker — zero pill clutter */}
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-slate-500">
                  <a
                    href={categoryPath}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigatePath(categoryPath);
                    }}
                    className="text-brand-blue font-semibold hover:underline"
                  >
                    {offer.category}
                  </a>
                  <span aria-hidden="true">·</span>
                  <span>By {offer.brand}</span>
                  <span aria-hidden="true">·</span>
                  <span>Verified {formattedDate}</span>
                  {!offer.active && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-amber-700 font-semibold">Hidden draft</span>
                    </>
                  )}
                </div>

                {/* Single Clear H1 */}
                <div className="space-y-3">
                  <h1 className="text-[clamp(2rem,3.6vw,3.15rem)] font-extrabold text-slate-900 leading-[1.08] tracking-tight [text-wrap:balance]">
                    {offer.name}
                  </h1>
                  <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                    {offer.desc || offer.details}
                  </p>
                </div>

                {/* Clean Typographic Value Strip */}
                <div className="flex flex-wrap items-center gap-y-3 divide-x divide-slate-200 pt-1">
                  <div className="pr-6">
                    <div className="text-xs text-slate-500">Reward value</div>
                    <div className="text-2xl sm:text-3xl font-extrabold text-brand-red tracking-tight tabular-nums font-mono">
                      {offer.amount}
                    </div>
                  </div>
                  <div className="px-6">
                    <div className="text-xs text-slate-500">Entry fee</div>
                    <div className="text-lg sm:text-xl font-bold text-slate-900 tabular-nums">
                      $0 Free
                    </div>
                  </div>
                  <div className="pl-6">
                    <div className="text-xs text-slate-500">Eligibility</div>
                    <div className="text-sm sm:text-base font-semibold text-slate-900">
                      US Residents 18+
                    </div>
                  </div>
                </div>

                {/* Single Dominant Primary CTA + Quiet Anchor */}
                <div className="space-y-3 pt-1">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-5">
                    <a
                      href={offer.url}
                      target="_blank"
                      rel="noopener noreferrer sponsored"
                      className="inline-flex items-center justify-center gap-2.5 py-4 px-7 bg-brand-red text-white rounded-xl font-bold text-base hover:bg-[#9E0827] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-brand-red min-h-[52px]"
                    >
                      <span>{primaryCtaLabel}</span>
                      <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
                    </a>
                    <a
                      href="#how-it-works"
                      className="inline-flex items-center justify-center sm:justify-start gap-1.5 text-sm font-semibold text-slate-700 hover:text-brand-blue transition-colors py-2 whitespace-nowrap"
                    >
                      <span>See claim steps</span>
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
                      className="underline hover:text-slate-700"
                    >
                      Offer disclosure
                    </a>
                  </p>
                </div>
              </div>

              {/* Hero Media Column (LCP Element) */}
              <div className="lg:col-span-6 flex">
                <div className="relative w-full rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 aspect-[16/9] lg:aspect-auto lg:min-h-[360px]">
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
                        className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/75 via-black/30 to-transparent pointer-events-none"
                        aria-hidden="true"
                      />
                      <div className="absolute inset-x-5 bottom-4 flex items-end justify-between gap-4 text-white text-xs">
                        <span className="font-medium text-white/95 truncate">
                          {offer.badgeText?.trim() || 'Editorial verified listing'}
                        </span>
                        <span className="font-mono font-semibold tabular-nums text-white shrink-0">
                          {offer.brand} · {offer.amount}
                        </span>
                      </div>
                    </>
                  ) : (
                    <div
                      className="w-full h-full p-8 sm:p-10 flex flex-col justify-between text-white"
                      style={{
                        background: `linear-gradient(135deg, ${offer.color || '#002868'} 0%, #0F172A 100%)`,
                      }}
                    >
                      <div className="flex items-center justify-between text-xs font-medium text-white/85">
                        <span>{offer.brand}</span>
                        <span>{offer.category}</span>
                      </div>
                      <div className="space-y-1">
                        <div className="text-4xl sm:text-5xl font-extrabold tracking-tight tabular-nums font-mono">
                          {offer.amount}
                        </div>
                        <div className="text-sm sm:text-base text-white/90 font-medium">
                          {offer.name}
                        </div>
                      </div>
                      <div className="text-xs text-white/75">
                        {offer.badgeText?.trim() || 'Verified US Listing'} · {formattedDate}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Full-Width 4-Column Quick Facts Strip */}
            <dl className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-2xl bg-slate-50/70 divide-x divide-y lg:divide-y-0 divide-slate-200 overflow-hidden">
              <div className="p-4 sm:p-5">
                <dt className="text-xs text-slate-500">Program value</dt>
                <dd className="mt-1 text-base sm:text-lg font-bold text-slate-900 tabular-nums font-mono">
                  {offer.amount}
                </dd>
              </div>
              <div className="p-4 sm:p-5">
                <dt className="text-xs text-slate-500">Featured brand</dt>
                <dd className="mt-1 text-base sm:text-lg font-bold text-slate-900 truncate">
                  {offer.brand}
                </dd>
              </div>
              <div className="p-4 sm:p-5">
                <dt className="text-xs text-slate-500">Status</dt>
                <dd className="mt-1 text-sm sm:text-base font-semibold text-emerald-800 inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{offer.active ? 'Active & Checked' : 'Archived'}</span>
                </dd>
              </div>
              <div className="p-4 sm:p-5">
                <dt className="text-xs text-slate-500">Last verified</dt>
                <dd className="mt-1 text-sm sm:text-base font-semibold text-slate-900 tabular-nums">
                  {formattedDate}
                </dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Inline On-Page Section Navigation (Table of Contents for UX & Sitelinks) */}
        <div className="bg-white/80 border-b border-slate-200">
          <nav
            aria-label="Offer page sections"
            className="max-w-6xl mx-auto px-4 sm:px-6 overflow-x-auto"
          >
            <ul className="flex items-center gap-6 py-3.5 text-sm font-medium text-slate-600 min-w-max">
              {jumpLinks.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    className="hover:text-brand-blue transition-colors whitespace-nowrap py-1 border-b-2 border-transparent hover:border-brand-blue"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        {/* Main 2-Column Landing Body */}
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 sm:pt-14 pb-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            {/* Primary Editorial Column */}
            <div className="lg:col-span-8 space-y-12">
              {/* 1. Overview */}
              <section id="overview" className="scroll-mt-24 space-y-5">
                <div className="space-y-2">
                  <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                    About the {offer.name} Offer
                  </h2>
                  <p className="text-xs text-slate-500">
                    Independent consumer review · Category:{' '}
                    <a
                      href={categoryPath}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigatePath(categoryPath);
                      }}
                      className="text-brand-blue hover:underline font-medium"
                    >
                      {offer.category}
                    </a>
                  </p>
                </div>

                <div className="text-slate-700 text-base leading-relaxed space-y-4 max-w-[72ch]">
                  <p className="whitespace-pre-line">
                    {hasExtendedDetails ? offer.details : offer.desc}
                  </p>
                  <p className="text-slate-600 text-[15px]">
                    Listed inside our{' '}
                    <a
                      href={categoryPath}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigatePath(categoryPath);
                      }}
                      className="text-brand-blue font-medium underline decoration-slate-300 hover:decoration-brand-blue"
                    >
                      {offer.category} directory
                    </a>
                    , this listing is reviewed against our{' '}
                    <a
                      href="/about"
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigatePath('/about');
                      }}
                      className="text-brand-blue font-medium underline decoration-slate-300 hover:decoration-brand-blue"
                    >
                      editorial verification standards
                    </a>{' '}
                    to confirm active destination access, HTTPS encryption, and disclosed US
                    participation rules before publication.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t border-slate-200">
                  <div className="space-y-2">
                    <h3 className="text-sm font-bold text-slate-900">Key Program Highlights</h3>
                    <ul className="space-y-2 text-sm text-slate-600">
                      <li className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>
                          Stated promotional reward value of{' '}
                          <strong className="text-slate-900 font-semibold">{offer.amount}</strong>
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>No sign-up fee required on {brandName} to view or open</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>Direct link to external HTTPS sponsor promotion portal</span>
                      </li>
                    </ul>
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-sm font-bold text-slate-900">What to Keep Ready</h3>
                    <ul className="space-y-2 text-sm text-slate-600">
                      <li className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-brand-blue shrink-0 mt-0.5" aria-hidden="true" />
                        <span>An active personal email address for confirmation notices</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-brand-blue shrink-0 mt-0.5" aria-hidden="true" />
                        <span>Accurate US residential details (18+ verification)</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-brand-blue shrink-0 mt-0.5" aria-hidden="true" />
                        <span>Standard browser with ad/tracking blockers paused during tracking</span>
                      </li>
                    </ul>
                  </div>
                </div>
              </section>

              <hr className="border-slate-200" />

              {/* 2. Step-by-Step How It Works (Interactive Checklist + HowTo Schema Parity) */}
              <section id="how-it-works" className="scroll-mt-24 space-y-6">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div className="space-y-1">
                    <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                      How to Claim {offer.name}
                    </h2>
                    <p className="text-sm text-slate-600">
                      Follow each step in order on the partner portal. Click any step to mark it
                      reviewed.
                    </p>
                  </div>
                  <span className="text-xs font-medium text-slate-500 tabular-nums font-mono">
                    {checkedSteps.length}/{stepItems.length} reviewed
                  </span>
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
                        <div className="flex items-start gap-4">
                          <span
                            className={`text-sm font-mono font-bold tabular-nums pt-0.5 shrink-0 ${
                              isDone ? 'text-emerald-700' : 'text-brand-blue'
                            }`}
                          >
                            {step.number}.
                          </span>
                          <div className="flex-1 min-w-0 space-y-1.5">
                            <h3
                              className={`text-base font-bold ${
                                isDone ? 'text-slate-500 line-through' : 'text-slate-900'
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
              </section>

              <hr className="border-slate-200" />

              {/* 3. Eligibility & Official Terms */}
              <section id="eligibility" className="scroll-mt-24 space-y-6">
                <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                  Eligibility Requirements &amp; Rules
                </h2>
                <p className="text-base text-slate-700 leading-relaxed max-w-[72ch]">
                  {eligibilityText}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 bg-white border border-slate-200 rounded-2xl p-6">
                  <div className="space-y-2">
                    <h3 className="text-sm font-bold text-slate-900">Who Can Participate</h3>
                    <ul className="space-y-1.5 text-sm text-slate-600 leading-relaxed">
                      <li>Legal residents of the 50 United States &amp; DC</li>
                      <li>Individuals aged 18 years or older</li>
                      <li>New participants for the current promotion cycle</li>
                      <li>Users with a valid personal email address</li>
                    </ul>
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-sm font-bold text-slate-900">Important Conditions</h3>
                    <ul className="space-y-1.5 text-sm text-slate-600 leading-relaxed">
                      <li>Typically limited to one claim per household</li>
                      <li>Sponsor verification &amp; activity rules apply</li>
                      <li>Avoid VPNs or duplicate entries during registration</li>
                      <li>Reward payout is handled directly by the sponsor</li>
                    </ul>
                  </div>
                </div>

                {offer.terms && (
                  <div className="space-y-1.5 pt-1">
                    <h3 className="text-sm font-bold text-slate-900">Official Terms Summary</h3>
                    <p className="text-sm text-slate-600 leading-relaxed max-w-[72ch]">
                      {offer.terms}
                    </p>
                  </div>
                )}
              </section>

              <hr className="border-slate-200" />

              {/* 4. Semantic Specification Table (Featured Snippet Optimized) */}
              <section id="offer-facts" className="scroll-mt-24 space-y-5">
                <div className="space-y-1">
                  <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                    {offer.brand} {offer.amount} Program Summary
                  </h2>
                  <p className="text-sm text-slate-600">
                    Key listing facts verified by our editorial team.
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                  <table className="w-full text-left border-collapse text-sm">
                    <tbody className="divide-y divide-slate-200">
                      {summaryRows.map((row) => (
                        <tr key={row.label} className="hover:bg-slate-50/60 transition-colors">
                          <th
                            scope="row"
                            className="py-3.5 px-5 font-semibold text-slate-600 w-[40%] sm:w-[34%] align-top bg-slate-50/50"
                          >
                            {row.label}
                          </th>
                          <td className="py-3.5 px-5 text-slate-900 align-top tabular-nums">
                            {row.href ? (
                              <a
                                href={row.href}
                                onClick={(e) => {
                                  e.preventDefault();
                                  onNavigatePath(row.href!);
                                }}
                                className="text-brand-blue font-medium hover:underline"
                              >
                                {row.value}
                              </a>
                            ) : (
                              <span
                                className={
                                  row.label === 'Stated Reward Value'
                                    ? 'font-bold text-brand-red font-mono'
                                    : ''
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

              {/* 5. Offer-Specific FAQs (1:1 Parity with FAQPage JSON-LD) */}
              <section id="faq" className="scroll-mt-24 space-y-5 cv-auto">
                <div className="space-y-1">
                  <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                    Frequently Asked Questions
                  </h2>
                  <p className="text-sm text-slate-600">
                    Common questions about claiming and verifying the {offer.name} offer.
                  </p>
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
                            className="w-full flex items-center justify-between gap-4 px-5 sm:px-6 py-4 sm:py-5 text-left text-[15px] sm:text-base font-semibold text-slate-900 hover:bg-slate-50/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-blue"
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
                          <div className="px-5 sm:px-6 pb-5 text-sm text-slate-600 leading-relaxed max-w-[70ch]">
                            {faq.answer}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* 6. Editorial Verification & Disclosure (E-E-A-T) */}
              <section
                id="editorial-verification"
                className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-slate-900">
                    Editorial Verification &amp; Disclosures
                  </h2>
                  <span className="text-xs text-slate-500 tabular-nums">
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
                  <strong>Source:</strong> {offer.verifiedSource || 'Partner Promotional Portal'}.{' '}
                  {brandName} is an independent directory and may receive compensation when visitors
                  participate via outbound links. All trademarks belong to their respective owners.
                </p>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 border-t border-slate-100 text-xs font-semibold text-brand-blue">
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
                    className="hover:underline text-slate-700 hover:text-brand-red"
                  >
                    Report expired link
                  </a>
                </div>
              </section>
            </div>

            {/* Sticky Desktop Action Sidebar */}
            <aside className="lg:col-span-4 hidden lg:block sticky top-24 space-y-6">
              <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
                <div className="space-y-1">
                  <p className="text-xs text-slate-500">
                    {offer.brand} <span aria-hidden="true">·</span> {offer.category}
                  </p>
                  <div className="text-3xl font-extrabold text-brand-red tracking-tight tabular-nums font-mono">
                    {offer.amount}
                  </div>
                  <p className="text-sm font-semibold text-slate-900">{offer.name}</p>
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
                  Sponsored external listing.{' '}
                  <a
                    href="/disclosures"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigatePath('/disclosures');
                    }}
                    className="underline hover:text-slate-700"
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
                    className="underline hover:text-slate-700"
                  >
                    Report issue
                  </a>
                </p>
              </div>

              {categories.length > 0 && (
                <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
                  <h2 className="text-sm font-bold text-slate-900">Browse US Categories</h2>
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

          {/* Closing Conversion Band */}
          <section className="mt-14 bg-brand-blue text-white rounded-2xl p-7 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <p className="text-xs font-medium text-white/75 tracking-wide">
                Ready to check eligibility · {offer.brand} · US Residents 18+
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight [text-wrap:balance]">
                Continue to the {offer.name} ({offer.amount}) Portal
              </h2>
              <p className="text-sm text-white/80 leading-relaxed">
                You will be redirected to the external sponsor page to confirm your email and review
                the official qualification terms.
              </p>
            </div>
            <a
              href={offer.url}
              target="_blank"
              rel="noopener noreferrer sponsored"
              className="inline-flex items-center justify-center gap-2.5 py-4 px-7 bg-brand-red text-white rounded-xl font-bold text-sm sm:text-base hover:bg-[#9E0827] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-brand-blue focus-visible:ring-white"
            >
              <span>{primaryCtaLabel}</span>
              <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
            </a>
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
              <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                More Verified {offer.category} &amp; US Offers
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
                      <h3 className="text-base font-bold text-slate-900 group-hover:text-brand-blue transition-colors">
                        {item.name}
                      </h3>
                      <p className="text-slate-600 text-sm line-clamp-2 leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-brand-blue">
                      <span>Read steps &amp; rules</span>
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

      {/* Compact Sticky Mobile CTA Bar (<= 56px height, appears only after scrolling past hero) */}
      <div
        className={`lg:hidden fixed bottom-0 inset-x-0 z-40 h-14 bg-white/95 backdrop-blur-md border-t border-slate-200 px-4 flex items-center justify-between gap-3 transition-transform duration-200 ${
          showMobileSticky ? 'translate-y-0' : 'translate-y-full pointer-events-none'
        }`}
        aria-hidden={!showMobileSticky}
      >
        <div className="min-w-0">
          <div className="text-sm font-bold text-brand-red leading-tight tabular-nums font-mono">
            {offer.amount}
          </div>
          <div className="text-xs font-medium text-slate-700 truncate">{offer.name}</div>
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
