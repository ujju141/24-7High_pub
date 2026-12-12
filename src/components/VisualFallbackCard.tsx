import React, { useState } from 'react';
import { Coffee, Flame, GlassWater, Sparkles, UtensilsCrossed, Wine } from 'lucide-react';

interface Props {
  src?: string;
  alt: string;
  category: string;
  isAlcoholic?: boolean;
  className?: string;
}

export const MediaVisual: React.FC<Props> = ({
  src,
  alt,
  category,
  isAlcoholic,
  className = 'w-full h-48',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (src && !imgFailed) {
    return (
      <div className={`relative overflow-hidden bg-[#14141B] ${className}`}>
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#09090C]/75 via-transparent to-transparent pointer-events-none" />
      </div>
    );
  }

  const lower = category.toLowerCase();
  const Icon = lower.includes('wine') || lower.includes('champagne')
    ? Wine
    : lower.includes('coffee') || lower.includes('tea')
    ? Coffee
    : lower.includes('starter') || lower.includes('main') || lower.includes('snack') || lower.includes('dessert')
    ? UtensilsCrossed
    : lower.includes('mocktail') || lower.includes('juice') || lower.includes('soft')
    ? GlassWater
    : isAlcoholic
    ? Flame
    : Sparkles;

  return (
    <div
      className={`relative overflow-hidden flex flex-col items-center justify-center px-5 text-center border-b border-white/5 ${className}`}
      style={{
        background: isAlcoholic
          ? 'radial-gradient(circle at 30% 25%, rgba(212, 175, 55, 0.16), rgba(18, 18, 24, 0.96) 70%)'
          : 'radial-gradient(circle at 70% 25%, rgba(139, 92, 246, 0.16), rgba(18, 18, 24, 0.96) 70%)',
      }}
    >
      <div className="w-12 h-12 rounded-full border border-[#D4AF37]/30 bg-[#09090C]/70 flex items-center justify-center text-[#D4AF37] mb-3">
        <Icon className="w-5 h-5" />
      </div>
      <span className="text-[11px] tracking-widest uppercase text-neutral-400 font-medium">
        {category}
      </span>
      <span className="mt-1 text-xs text-neutral-300 line-clamp-1 max-w-[200px]">{alt}</span>
    </div>
  );
};
