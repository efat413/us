import { useEffect, useState } from 'react';
import { Gift, TrendingUp } from 'lucide-react';

interface OfferVisualProps {
  image: string;
  brand: string;
  amount: string;
  color: string;
  name: string;
  badgeText?: string;
}

export function OfferVisual({ image, brand, amount, color, name, badgeText }: OfferVisualProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [image]);

  const showImage = Boolean(image && !imgFailed);

  return (
    <div
      className="w-full aspect-[16/10] sm:aspect-[4/3] relative overflow-hidden flex items-center justify-center bg-slate-100"
      style={{ backgroundColor: color ? `${color}14` : undefined }}
    >
      {showImage ? (
        <>
          <img
            src={image}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover blur-2xl scale-110 opacity-35 pointer-events-none select-none"
          />
          <img
            src={image}
            alt={name}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="relative z-10 w-full h-full object-contain transition-transform duration-500 group-hover:scale-[1.03]"
          />
        </>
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
        <div className="flex items-center gap-1 px-3 py-1 rounded-full bg-black/50 backdrop-blur-md border border-white/20 text-white text-[10px] font-bold uppercase">
          <TrendingUp className="w-3 h-3" /> {badgeText || 'HIGH DEMAND'}
        </div>
      </div>
    </div>
  );
}
