import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  Gift,
  Lock,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { OfferItem } from '../types/cms';
import { OfferVisual } from './OfferVisual';

interface OfferDetailPageProps {
  offer: OfferItem | null;
  relatedOffers: OfferItem[];
  loading: boolean;
  isAdmin: boolean;
  getOfferPath: (offerId: string) => string;
  onBackToOffers: () => void;
  onSelectOffer: (offerId: string) => void;
  onEditOffer: (offerId: string) => void;
}

export function OfferDetailPage({
  offer,
  relatedOffers,
  loading,
  isAdmin,
  getOfferPath,
  onBackToOffers,
  onSelectOffer,
  onEditOffer,
}: OfferDetailPageProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setImgFailed(false);
    setCopied(false);
  }, [offer?.id, offer?.image]);

  if (!offer) {
    return (
      <section className="max-w-4xl mx-auto px-4 py-20 min-h-[60vh] flex items-center justify-center">
        <div className="bg-white rounded-[2.5rem] p-10 md:p-14 shadow-xl shadow-slate-200/60 border border-slate-100 text-center space-y-6 w-full">
          <div className="w-16 h-16 rounded-2xl bg-brand-blue/10 text-brand-blue flex items-center justify-center mx-auto">
            <Gift className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h2 className="text-3xl font-black text-brand-blue">
              {loading ? 'Loading Offer Details...' : 'Offer Not Found'}
            </h2>
            <p className="text-slate-500 max-w-md mx-auto">
              {loading
                ? 'Please wait while we verify the latest availability for this reward.'
                : 'This reward listing may have expired or been moved. Browse all currently verified US offers below.'}
            </p>
          </div>
          <div>
            <button
              type="button"
              onClick={onBackToOffers}
              className="inline-flex items-center gap-2 px-6 py-3.5 bg-brand-blue text-white rounded-2xl font-black text-sm hover:bg-brand-red transition-colors shadow-lg"
            >
              <ArrowLeft className="w-4 h-4" /> BROWSE ALL OFFERS
            </button>
          </div>
        </div>
      </section>
    );
  }

  const offerPath = getOfferPath(offer.id);
  const showImage = Boolean(offer.image && !imgFailed);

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
      <section className="max-w-6xl mx-auto px-4 pt-10 pb-16">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <button
            type="button"
            onClick={onBackToOffers}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-black text-brand-blue hover:bg-slate-50 transition-colors shadow-xs"
          >
            <ArrowLeft className="w-4 h-4" /> BACK TO ALL OFFERS
          </button>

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

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch"
        >
          {/* Left Visual & Quick Summary Column */}
          <div className="lg:col-span-5 flex flex-col gap-6 h-full">
            <div className="relative shrink-0 rounded-[2rem] overflow-hidden shadow-2xl shadow-slate-200/70 border border-slate-100 bg-white">
              {showImage ? (
                <img
                  src={offer.image}
                  alt={offer.name}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-auto block"
                />
              ) : (
                <div
                  className="w-full aspect-[16/9] p-10 flex flex-col justify-between text-white"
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
                    <div className="text-5xl font-black tracking-tight">{offer.amount}</div>
                    <div className="text-sm text-white/80 mt-2 font-medium">{offer.name}</div>
                  </div>
                </div>
              )}

              <div className="absolute top-4 left-4 sm:top-5 sm:left-5 z-20 flex flex-wrap gap-2">
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black/55 backdrop-blur-md border border-white/20 text-white text-[11px] font-bold uppercase">
                  <Sparkles className="w-3.5 h-3.5 text-yellow-400" />
                  {offer.badgeText || 'HIGH DEMAND'}
                </span>
                {!offer.active && (
                  <span className="px-3 py-1.5 rounded-full bg-amber-500 text-white text-[11px] font-black uppercase">
                    HIDDEN
                  </span>
                )}
              </div>
            </div>

            <div className="flex-1 bg-white rounded-[2rem] p-6 md:p-7 shadow-xl shadow-slate-200/60 border border-slate-100 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-black uppercase tracking-widest text-brand-blue">
                    Reward Snapshot
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-green-600 uppercase">
                    <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                    Verified Live
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Reward Value
                    </div>
                    <div className="mt-1 text-lg font-black text-brand-red">
                      {offer.amount}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Total Claimed
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 text-lg font-black text-brand-blue">
                      <Users className="w-4 h-4 text-brand-red shrink-0" />
                      {offer.claimed}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Eligibility
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 text-xs font-bold text-slate-800">
                      <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
                      US Residents 18+
                    </div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Entry Cost
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 text-xs font-bold text-slate-800">
                      <ShieldCheck className="w-4 h-4 text-brand-blue shrink-0" />
                      100% Free Entry
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-green-600 shrink-0" />
                  Manual Partner Audit
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-brand-blue shrink-0" />
                  24–72h Digital Dispatch
                </span>
              </div>
            </div>
          </div>

          {/* Right Details Panel */}
          <div className="lg:col-span-7 h-full bg-white rounded-[2rem] p-8 md:p-10 shadow-2xl shadow-slate-200/70 border border-slate-100 flex flex-col justify-between space-y-8">
            <div className="space-y-6">
              <div className="flex flex-wrap items-center gap-3">
                <span className="px-3 py-1 rounded-full bg-brand-blue/10 text-brand-blue text-xs font-black uppercase tracking-wider">
                  {offer.brand}
                </span>
                <span className="px-3 py-1 rounded-full bg-red-50 text-brand-red text-xs font-black uppercase tracking-wider">
                  Value: {offer.amount}
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-green-600 uppercase">
                  <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                  Available Now
                </span>
              </div>

              <div>
                <h2 className="text-3xl md:text-4xl font-black text-slate-900 tracking-tight">
                  {offer.name}
                </h2>
                <p className="mt-4 text-slate-600 text-base md:text-lg leading-relaxed">
                  {offer.desc}
                </p>
              </div>

              <div className="p-5 md:p-6 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-3.5">
                <h3 className="text-xs font-black uppercase tracking-widest text-brand-blue">
                  How to Claim Your Reward
                </h3>
                <ol className="space-y-3 text-sm text-slate-600">
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-brand-blue text-white text-xs font-black flex items-center justify-center shrink-0 mt-0.5">
                      1
                    </span>
                    <span>
                      <strong className="font-bold text-slate-800">Get Started:</strong> Visit the official reward or offer registration page.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-brand-blue text-white text-xs font-black flex items-center justify-center shrink-0 mt-0.5">
                      2
                    </span>
                    <span>
                      <strong className="font-bold text-slate-800">Complete Verification:</strong> Enter your valid email address and complete the required verification steps.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-brand-blue text-white text-xs font-black flex items-center justify-center shrink-0 mt-0.5">
                      3
                    </span>
                    <span>
                      <strong className="font-bold text-slate-800">Receive Confirmation:</strong> Get your claim confirmation and further instructions once the process is successfully completed.
                    </span>
                  </li>
                </ol>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-semibold text-slate-700">
                <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-slate-50/80 border border-slate-100">
                  <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
                  <span>No purchase or credit card required</span>
                </div>
                <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-slate-50/80 border border-slate-100">
                  <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
                  <span>Official {offer.brand} partner portal</span>
                </div>
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <a
                href={offer.url}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-center gap-2.5 py-4 px-6 bg-brand-red text-white rounded-2xl font-black text-base tracking-wide shadow-xl shadow-red-200/60 hover:bg-red-700 transition-all"
              >
                CLAIM {offer.amount} REWARD NOW <ExternalLink className="w-5 h-5" />
              </a>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium text-slate-400 px-1">
                <span className="inline-flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5 text-green-600" /> 256-Bit SSL Encrypted Redirect
                </span>
                <span className="font-mono truncate max-w-full">{offerPath}</span>
              </div>
            </div>
          </div>
        </motion.div>
      </section>

      {relatedOffers.length > 0 && (
        <section className="max-w-6xl mx-auto px-4 pt-4">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-2xl font-black text-brand-blue flex items-center gap-2.5">
              <Gift className="w-6 h-6 text-brand-red" /> More Verified Offers
            </h3>
            <button
              type="button"
              onClick={onBackToOffers}
              className="text-xs font-black text-brand-red hover:underline uppercase tracking-wider"
            >
              View All
            </button>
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
                    image={item.image}
                    brand={item.brand}
                    amount={item.amount}
                    color={item.color}
                    name={item.name}
                    badgeText={item.badgeText}
                  />
                  <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                    <div>
                      <h4 className="text-lg font-bold text-slate-800 group-hover:text-brand-blue transition-colors">
                        {item.name}
                      </h4>
                      <p className="text-slate-500 text-sm mt-1 line-clamp-2">{item.desc}</p>
                    </div>
                    <div className="flex items-center justify-between text-xs font-black text-brand-blue pt-2 border-t border-slate-100">
                      <span>{item.claimed} claimed</span>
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
