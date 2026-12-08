import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  Edit3,
  ExternalLink,
  FileText,
  Gift,
  ShieldCheck,
  Sparkles,
  Tag,
} from 'lucide-react';
import { getCategorySlug, type OfferItem, type SiteConfig } from '../types/cms';
import { OfferVisual } from './OfferVisual';

interface OfferDetailPageProps {
  offer: OfferItem | null;
  relatedOffers: OfferItem[];
  siteConfig: SiteConfig;
  loading: boolean;
  isAdmin: boolean;
  isExpired?: boolean;
  getOfferPath: (offerId: string) => string;
  onNavigatePath: (path: string) => void;
  onSelectOffer: (offerId: string) => void;
  onEditOffer: (offerId: string) => void;
}

export function OfferDetailPage({
  offer,
  relatedOffers,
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

  useEffect(() => {
    setImgFailed(false);
    setCopied(false);
  }, [offer?.id, offer?.image, offer?.featuredImage]);

  if (!offer) {
    return (
      <section className="max-w-5xl mx-auto px-4 py-16 space-y-12">
        <div className="bg-white rounded-[2.5rem] p-10 md:p-14 shadow-xl shadow-slate-200/60 border border-slate-100 text-center space-y-6">
          <div className="w-16 h-16 rounded-2xl bg-brand-blue/10 text-brand-blue flex items-center justify-center mx-auto">
            <Gift className="w-8 h-8" />
          </div>
          <div className="space-y-3">
            <h1 className="text-3xl md:text-4xl font-black text-brand-blue">
              {loading
                ? 'Loading Offer Details...'
                : isExpired
                  ? 'This Offer Has Expired (410)'
                  : 'Offer Not Found (404)'}
            </h1>
            <p className="text-slate-600 max-w-lg mx-auto">
              {loading
                ? 'Please wait while we verify the latest availability for this listing.'
                : isExpired
                  ? 'This promotion is no longer active or has been retired by our editorial team. Browse currently verified US offers below.'
                  : 'This reward listing may have moved or does not exist. Explore active verified US offers below.'}
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            <a
              href="/#offers"
              onClick={(e) => {
                e.preventDefault();
                onNavigatePath('/#offers');
              }}
              className="inline-flex items-center gap-2 px-6 py-3.5 bg-brand-blue text-white rounded-2xl font-black text-sm hover:bg-brand-red transition-colors shadow-lg"
            >
              <ArrowLeft className="w-4 h-4" /> BROWSE ACTIVE OFFERS
            </a>
            <a
              href="/about"
              onClick={(e) => {
                e.preventDefault();
                onNavigatePath('/about');
              }}
              className="inline-flex items-center gap-2 px-6 py-3.5 bg-slate-100 text-slate-800 rounded-2xl font-bold text-sm hover:bg-slate-200 transition-colors"
            >
              Editorial Policy
            </a>
          </div>
        </div>

        {relatedOffers.length > 0 && (
          <div className="space-y-6">
            <h2 className="text-2xl font-black text-brand-blue">Current Verified Alternatives</h2>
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
                    className="group bg-white rounded-[2rem] overflow-hidden shadow-lg shadow-slate-200/50 border border-slate-100 flex flex-col hover:-translate-y-1 transition-all duration-300"
                  >
                    <OfferVisual
                      image={item.featuredImage || item.image}
                      imageAlt={item.imageAlt}
                      brand={item.brand}
                      amount={item.amount}
                      color={item.color}
                      name={item.name}
                      badgeText={item.badgeText}
                    />
                    <div className="p-6 flex-1 flex flex-col justify-between space-y-3">
                      <div>
                        <h3 className="text-lg font-bold text-slate-800 group-hover:text-brand-blue transition-colors">
                          {item.name}
                        </h3>
                        <p className="text-slate-500 text-sm mt-1 line-clamp-2">{item.desc}</p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-black text-brand-red">
                        VIEW OFFER <ArrowRight className="w-3.5 h-3.5" />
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
  const heroImage = offer.featuredImage || offer.image;
  const heroAlt =
    offer.imageAlt?.trim() || `${offer.name} – ${offer.brand} ${offer.amount} verified US reward`;
  const headingText = offer.h1Heading?.trim() || offer.name;
  const introText = offer.seoIntro?.trim() || offer.desc || offer.details;
  const offerDetailsText = offer.offerDetails?.trim() || '';
  const detailedContentText = offer.detailedContent?.trim() || offer.details?.trim() || '';
  const verifiedSourceText =
    offer.verificationSource?.trim() || offer.verifiedSource?.trim() || 'Partner Promotional Portal';
  const lastVerifiedText =
    offer.lastVerifiedDate?.trim() || offer.lastVerifiedAt?.trim() || '2026 Editorial Check';
  const offerFaqs = Array.isArray(offer.faqs) ? offer.faqs : [];
  const showImage = Boolean(heroImage && !imgFailed);
  const howItWorksSteps = (offer.howItWorks || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  const handleCopyUrl = async () => {
    const shareUrl = `${window.location.origin}${offerPath}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="pb-20">
      <article className="max-w-4xl mx-auto px-4 pt-8 pb-16">
        {/* SEO Breadcrumb Navigation */}
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-slate-500 mb-6">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigatePath('/');
            }}
            className="hover:text-brand-blue transition-colors"
          >
            Home
          </a>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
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
          <ChevronRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
          <span className="text-slate-800 font-bold">{offer.name}</span>
        </nav>

        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <a
            href="/#offers"
            onClick={(e) => {
              e.preventDefault();
              onNavigatePath('/#offers');
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-black text-brand-blue hover:bg-slate-50 transition-colors shadow-xs"
          >
            <ArrowLeft className="w-4 h-4" /> BACK TO ALL OFFERS
          </a>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyUrl()}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors shadow-xs"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-green-600" />
                  <span className="text-green-700">LINK COPIED</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-slate-500" />
                  <span>COPY OFFER LINK</span>
                </>
              )}
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={() => onEditOffer(offer.id)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-brand-blue text-white rounded-xl text-xs font-bold hover:bg-brand-red transition-colors shadow-xs"
              >
                <Edit3 className="w-3.5 h-3.5" /> EDIT OFFER
              </button>
            )}
          </div>
        </div>

        <div className="space-y-8">
          {/* 1. Offer Image / Banner at the very top */}
          <div className="relative rounded-[2rem] overflow-hidden shadow-2xl shadow-slate-200/70 border border-slate-100 bg-white aspect-[16/9]">
            {showImage ? (
              <img
                src={heroImage}
                alt={heroAlt}
                width={1200}
                height={675}
                loading="eager"
                decoding="async"
                fetchPriority="high"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover block"
              />
            ) : (
              <div
                className="w-full h-full p-8 sm:p-12 flex flex-col justify-between text-white"
                style={{
                  background: `linear-gradient(135deg, ${offer.color || '#002868'} 0%, #0F172A 100%)`,
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold tracking-widest uppercase text-white/80">
                    {offer.brand}
                  </span>
                  <Gift className="w-6 h-6 text-white/80" />
                </div>
                <div>
                  <div className="text-4xl sm:text-5xl font-black tracking-tight">{offer.amount}</div>
                  <div className="text-sm text-white/80 mt-2 font-medium">{offer.name}</div>
                </div>
              </div>
            )}

            <div className="absolute top-4 left-4 sm:top-5 sm:left-5 z-20 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black/60 backdrop-blur-md border border-white/20 text-white text-[11px] font-bold uppercase">
                <Sparkles className="w-3.5 h-3.5 text-yellow-400" />
                {offer.badgeText || 'VERIFIED LISTING'}
              </span>
              {!offer.active && (
                <span className="px-3 py-1.5 rounded-full bg-amber-500 text-white text-[11px] font-black uppercase">
                  HIDDEN
                </span>
              )}
            </div>
          </div>

          {/* 2. Headline, 3. Description, 4. Details, 5. Action Button */}
          <div className="bg-white rounded-[2rem] p-6 sm:p-8 md:p-10 shadow-2xl shadow-slate-200/70 border border-slate-100 space-y-6">
            <div className="flex flex-wrap items-center gap-3">
              <span className="px-3 py-1 rounded-full bg-brand-blue/10 text-brand-blue text-xs font-black uppercase tracking-wider">
                {offer.brand}
              </span>
              <span className="px-3 py-1 rounded-full bg-red-50 text-brand-red text-xs font-black uppercase tracking-wider">
                Value: {offer.amount}
              </span>
              <a
                href={categoryPath}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigatePath(categoryPath);
                }}
                className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200 transition-colors"
              >
                {offer.category}
              </a>
            </div>

            {/* 2. Headline & 3. Intro */}
            <div>
              <h1 className="text-3xl md:text-4xl font-black text-slate-900 tracking-tight">
                {headingText}
              </h1>
              <p className="mt-4 text-slate-700 text-base md:text-lg leading-relaxed">
                {introText}
              </p>
            </div>

            {/* 4. Details */}
            <div className="space-y-4">
              {offerDetailsText && offerDetailsText !== introText.trim() && (
                <section className="p-5 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-2">
                  <h2 className="text-xs font-black uppercase tracking-widest text-brand-blue">
                    Offer Details
                  </h2>
                  <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                    {offerDetailsText}
                  </p>
                </section>
              )}

              {detailedContentText &&
                detailedContentText !== introText.trim() &&
                detailedContentText !== offerDetailsText && (
                  <section className="p-5 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-2">
                    <h2 className="text-xs font-black uppercase tracking-widest text-brand-blue">
                      Detailed Overview
                    </h2>
                    <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                      {detailedContentText}
                    </p>
                  </section>
                )}

              <section className="p-5 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-2">
                <h2 className="text-xs font-black uppercase tracking-widest text-brand-blue">
                  Eligibility Requirements
                </h2>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {offer.eligibility ||
                    'Open to legal residents of the United States aged 18 or older with a valid email address.'}
                </p>
              </section>

              <section className="p-5 md:p-6 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-3.5">
                <h2 className="text-xs font-black uppercase tracking-widest text-brand-blue">
                  How It Works
                </h2>
                <ol className="space-y-3 text-sm text-slate-700">
                  {(howItWorksSteps.length > 0
                    ? howItWorksSteps
                    : [
                        'Visit the official partner promotion page using the action button below.',
                        'Complete the sponsor registration and required verification milestones.',
                        'Receive confirmation and fulfillment instructions via your verified email.',
                      ]
                  ).map((step, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-full bg-brand-blue text-white text-xs font-black flex items-center justify-center shrink-0 mt-0.5">
                        {idx + 1}
                      </span>
                      <span className="leading-relaxed">{step}</span>
                    </li>
                  ))}
                </ol>
              </section>

              <section className="p-5 md:p-6 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-xs font-black uppercase tracking-widest text-brand-blue">
                    Listing Summary
                  </h2>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-green-700 uppercase">
                    <ShieldCheck className="w-4 h-4 text-green-600" />
                    Editorial Checked
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3.5 rounded-2xl bg-white border border-slate-100">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Program Value
                    </div>
                    <div className="mt-1 text-lg font-black text-brand-red">{offer.amount}</div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-white border border-slate-100">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Category
                    </div>
                    <div className="mt-1 text-xs font-bold text-brand-blue">
                      <a
                        href={categoryPath}
                        onClick={(e) => {
                          e.preventDefault();
                          onNavigatePath(categoryPath);
                        }}
                        className="inline-flex items-center gap-1 hover:underline"
                      >
                        <Tag className="w-3.5 h-3.5 shrink-0" />
                        {offer.category}
                      </a>
                    </div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-white border border-slate-100">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Residency Rule
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 text-xs font-bold text-slate-800">
                      <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
                      US Residents 18+
                    </div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-white border border-slate-100">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Last Verified
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 text-xs font-bold text-slate-800">
                      <CalendarCheck className="w-4 h-4 text-brand-blue shrink-0" />
                      {lastVerifiedText}
                    </div>
                  </div>
                </div>

                {offer.terms && (
                  <p className="text-xs text-slate-600 leading-relaxed pt-1">
                    <span className="font-bold text-slate-700">Terms: </span>
                    {offer.terms}
                  </p>
                )}

                <div className="pt-3 border-t border-slate-200/70 space-y-2 text-xs text-slate-600">
                  <div className="font-bold text-slate-800">
                    Verified Source:{' '}
                    <span className="font-medium text-slate-600">
                      {verifiedSourceText}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span>Reviewed by {siteConfig.editorialName || 'Reward Radar US Editorial Team'}</span>
                    <div className="flex items-center gap-4">
                      <a
                        href="/about"
                        onClick={(e) => {
                          e.preventDefault();
                          onNavigatePath('/about');
                        }}
                        className="font-bold text-brand-blue hover:underline"
                      >
                        Verification Standards
                      </a>
                      <a
                        href="/contact"
                        onClick={(e) => {
                          e.preventDefault();
                          onNavigatePath('/contact');
                        }}
                        className="font-bold text-brand-blue hover:text-brand-red hover:underline inline-flex items-center gap-1"
                      >
                        <FileText className="w-3.5 h-3.5" /> Report an Issue / Abuse
                      </a>
                    </div>
                  </div>
                </div>
              </section>

              {offerFaqs.length > 0 && (
                <section className="p-5 md:p-6 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-3">
                  <h2 className="text-xs font-black uppercase tracking-widest text-brand-blue">
                    Frequently Asked Questions
                  </h2>
                  <div className="space-y-2.5">
                    {offerFaqs.map((faq, idx) => (
                      <details
                        key={`${offer.id}-faq-${idx}`}
                        className="group bg-white rounded-xl border border-slate-200/80 overflow-hidden"
                      >
                        <summary className="flex items-center justify-between gap-3 px-4 py-3 text-sm font-bold text-slate-800 cursor-pointer list-none">
                          <span>{faq.question}</span>
                          <ChevronDown className="w-4 h-4 text-slate-400 shrink-0 transition-transform group-open:rotate-180" />
                        </summary>
                        <p className="px-4 pb-3.5 text-sm text-slate-600 leading-relaxed">
                          {faq.answer}
                        </p>
                      </details>
                    ))}
                  </div>
                </section>
              )}
            </div>

            {/* 5. Action Button */}
            <div className="pt-2">
              <a
                href={offer.url}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-center gap-2.5 py-4 px-6 bg-brand-red text-white rounded-2xl font-black text-base tracking-wide shadow-xl shadow-red-200/60 hover:bg-red-700 transition-all"
              >
                {offer.buttonText?.trim() || `CLAIM ${offer.amount} REWARD NOW`}{' '}
                <ExternalLink className="w-5 h-5" />
              </a>
            </div>
          </div>
        </div>
      </article>

      {relatedOffers.length > 0 && (
        <section className="max-w-6xl mx-auto px-4 pt-4">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-2xl font-black text-brand-blue flex items-center gap-2.5">
              <Gift className="w-6 h-6 text-brand-red" /> Related Verified Offers
            </h2>
            <a
              href="/#offers"
              onClick={(e) => {
                e.preventDefault();
                onNavigatePath('/#offers');
              }}
              className="text-xs font-black text-brand-red hover:underline uppercase tracking-wider"
            >
              View All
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
                  className="group bg-white rounded-[2rem] overflow-hidden shadow-lg shadow-slate-200/50 border border-slate-100 flex flex-col hover:-translate-y-1.5 transition-all duration-300"
                >
                  <OfferVisual
                    image={item.featuredImage || item.image}
                    imageAlt={item.imageAlt}
                    brand={item.brand}
                    amount={item.amount}
                    color={item.color}
                    name={item.name}
                    badgeText={item.badgeText}
                  />
                  <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                    <div>
                      <h3 className="text-lg font-bold text-slate-800 group-hover:text-brand-blue transition-colors">
                        {item.name}
                      </h3>
                      <p className="text-slate-500 text-sm mt-1 line-clamp-2">{item.desc}</p>
                    </div>
                    <div className="flex items-center justify-between text-xs font-black text-brand-blue pt-2 border-t border-slate-100">
                      <span>{item.category}</span>
                      <span className="inline-flex items-center gap-1 text-brand-red group-hover:translate-x-1 transition-transform">
                        OPEN OFFER <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                </a>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
