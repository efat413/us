import { useEffect, useState } from 'react';
import { Gift, ShieldCheck } from 'lucide-react';

interface OfferVisualProps {
  image: string;
  imageAlt?: string;
  brand: string;
  amount: string;
  color: string;
  name: string;
  badgeText?: string;
  priority?: boolean;
}

export function OfferVisual({
  image,
  imageAlt,
  brand,
  amount,
  color,
  name,
  badgeText,
  priority = false,
}: OfferVisualProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [image]);

  const showImage = Boolean(image && !imgFailed);
  const altText = imageAlt?.trim() || `${name} – ${brand} ${amount} verified US reward`;

  return (
    <div className="w-full relative overflow-hidden aspect-[16/9] bg-slate-100">
      {showImage ? (
        <img
          src={image}
          alt={altText}
          width={800}
          height={450}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={priority ? 'high' : 'auto'}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover block transition-opacity duration-300 group-hover:opacity-95"
        />
      ) : (
        <div
          className="w-full h-full p-7 flex flex-col justify-between text-white"
          style={{
            background: `linear-gradient(135deg, ${color || '#002868'} 0%, #0F172A 100%)`,
          }}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold tracking-wider uppercase text-white/80">{brand}</span>
            <Gift className="w-5 h-5 text-white/80" />
          </div>
          <div>
            <div className="text-4xl font-black tracking-tight">{amount}</div>
            <div className="text-xs text-white/75 mt-1">{name}</div>
          </div>
        </div>
      )}
      <div className="absolute top-3 right-3 z-20">
        <div className="flex items-center gap-1 px-3 py-1 rounded-full bg-black/55 backdrop-blur-md border border-white/20 text-white text-[10px] font-bold uppercase">
          <ShieldCheck className="w-3 h-3 text-emerald-300" /> {badgeText || 'VERIFIED LISTING'}
        </div>
      </div>
    </div>
  );
}
