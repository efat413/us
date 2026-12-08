import { useEffect, useState } from 'react';
import { Gift, ShieldCheck } from 'lucide-react';
import {
  buildOfferAltText,
  getBannerAspectMeta,
  type BannerAspectRatio,
  type BannerFitMode,
  type BannerFocusPosition,
} from '../types/cms';

interface OfferVisualProps {
  image: string;
  brand: string;
  amount: string;
  color: string;
  name: string;
  category?: string;
  badgeText?: string;
  priority?: boolean;
  aspectRatio?: BannerAspectRatio;
  fitMode?: BannerFitMode;
  focusPosition?: BannerFocusPosition;
}

const OBJECT_POS_CLASS: Record<BannerFocusPosition, string> = {
  center: 'object-center',
  top: 'object-top',
  bottom: 'object-bottom',
};

export function OfferVisual({
  image,
  brand,
  amount,
  color,
  name,
  category = 'Rewards',
  badgeText,
  priority = false,
  aspectRatio = '16/9',
  fitMode = 'cover',
  focusPosition = 'center',
}: OfferVisualProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [image]);

  const showImage = Boolean(image && !imgFailed);
  const altText = buildOfferAltText({ name, brand, amount, category });
  // Keep grid cards uniform even when single-offer page is set to 'auto'
  const cardAspect: BannerAspectRatio = aspectRatio === 'auto' ? '16/9' : aspectRatio;
  const aspectMeta = getBannerAspectMeta(cardAspect);
  const isContain = fitMode === 'contain';

  return (
    <div
      className={`w-full relative overflow-hidden ${aspectMeta.aspectClass || 'aspect-[16/9]'} ${
        isContain ? 'bg-slate-50 border-b border-slate-100' : 'bg-slate-100'
      }`}
    >
      {showImage ? (
        <img
          src={image}
          alt={altText}
          width={Math.round(aspectMeta.width * (800 / 1200))}
          height={Math.round(aspectMeta.height * (800 / 1200))}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={priority ? 'high' : 'auto'}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`w-full h-full block transition-opacity duration-200 group-hover:opacity-95 ${
            isContain
              ? 'object-contain object-center'
              : `object-cover ${OBJECT_POS_CLASS[focusPosition] || 'object-center'}`
          }`}
        />
      ) : (
        <div
          className="w-full h-full p-7 flex flex-col justify-between text-white"
          style={{
            background: `linear-gradient(135deg, ${color || '#002868'} 0%, #0F172A 100%)`,
          }}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wide text-white/85">{brand}</span>
            <Gift className="w-5 h-5 text-white/80" aria-hidden="true" />
          </div>
          <div>
            <div className="font-display text-4xl font-black tracking-tight tabular-nums font-mono">
              {amount}
            </div>
            <div className="text-xs text-white/80 mt-1">{name}</div>
          </div>
        </div>
      )}
      {badgeText?.trim() && !isContain && (
        <div
          className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/70 via-black/25 to-transparent pointer-events-none flex items-end px-4 pb-2.5"
          aria-hidden="true"
        >
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-white/95 truncate">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
            {badgeText.trim()}
          </span>
        </div>
      )}
    </div>
  );
}
