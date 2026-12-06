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
    <div className="w-full relative overflow-hidden">
      {showImage ? (
        <img
          src={image}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-auto block transition-opacity duration-300 group-hover:opacity-95"
        />
      ) : (
        <div
          className="w-full aspect-[16/9] p-7 flex flex-col justify-between text-white"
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
