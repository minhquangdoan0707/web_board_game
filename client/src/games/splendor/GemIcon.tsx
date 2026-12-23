import { useState } from 'react';
import type { TokenColor } from '@boardgame/shared';
import { GEM_IMAGE_SRC } from './artwork';

interface GemIconProps {
  color: TokenColor;
  className?: string;
}

const GEM_FILL: Record<TokenColor, { main: string; light: string; dark: string; stroke: string }> = {
  white: { main: '#f1f5f9', light: '#ffffff', dark: '#94a3b8', stroke: '#475569' },
  blue: { main: '#2563eb', light: '#93c5fd', dark: '#1e3a8a', stroke: '#172554' },
  green: { main: '#059669', light: '#6ee7b7', dark: '#064e3b', stroke: '#022c22' },
  red: { main: '#dc2626', light: '#fca5a5', dark: '#7f1d1d', stroke: '#450a0a' },
  black: { main: '#334155', light: '#94a3b8', dark: '#0f172a', stroke: '#020617' },
  gold: { main: '#f59e0b', light: '#fef08a', dark: '#92400e', stroke: '#451a03' },
};

function FallbackGemSvg({ color, className }: { color: TokenColor; className: string }) {
  const c = GEM_FILL[color];

  if (color === 'gold') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <circle cx="12" cy="12" r="10" fill={c.main} stroke={c.stroke} strokeWidth="1.5" />
        <circle cx="12" cy="12" r="7" fill={c.light} fillOpacity="0.45" stroke={c.dark} strokeWidth="1" />
        <path
          d="M12 6.5l1.6 3.5 3.8.4-2.8 2.6.8 3.7-3.4-1.9-3.4 1.9.8-3.7-2.8-2.6 3.8-.4L12 6.5z"
          fill={c.dark}
        />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <polygon
        points="6,4 18,4 22,10 12,21 2,10"
        fill={c.main}
        stroke={c.stroke}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <polygon points="6,4 18,4 15,10 9,10" fill={c.light} fillOpacity="0.72" />
      <polygon points="15,10 22,10 12,21" fill={c.dark} fillOpacity="0.65" />
      <polygon points="9,10 15,10 12,21" fill={c.light} fillOpacity="0.22" />
    </svg>
  );
}

export function GemIcon({ color, className = 'h-4 w-4' }: GemIconProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    return <FallbackGemSvg color={color} className={className} />;
  }

  return (
    <img
      src={GEM_IMAGE_SRC[color]}
      alt=""
      aria-hidden="true"
      decoding="async"
      draggable={false}
      onError={() => setImgFailed(true)}
      className={`${className} no-force-dark select-none object-contain drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]`}
    />
  );
}

export const TOKEN_CHIP_BG: Record<TokenColor, string> = {
  gold: 'from-yellow-100 via-amber-400 to-amber-700 border-yellow-100 ring-amber-600/80',
  black: 'from-amber-100 via-stone-200 to-amber-200 border-stone-900 ring-amber-300/75',
  red: 'from-rose-200 via-red-600 to-red-900 border-rose-200 ring-red-950',
  green: 'from-emerald-100 via-emerald-600 to-emerald-900 border-emerald-200 ring-emerald-950',
  blue: 'from-sky-100 via-blue-600 to-blue-900 border-sky-200 ring-blue-950',
  white: 'from-white via-slate-200 to-slate-400 border-white ring-slate-600',
};

export const COST_BADGE_BG: Record<Exclude<TokenColor, 'gold'>, string> = {
  white: 'bg-white text-slate-900 border-slate-500',
  blue: 'bg-blue-600 text-white border-sky-200',
  green: 'bg-emerald-600 text-white border-emerald-200',
  red: 'bg-red-600 text-white border-rose-200',
  black: 'bg-slate-900 text-white border-slate-400',
};
