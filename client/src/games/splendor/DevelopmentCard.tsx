import { GEM_COLORS, type GemColor, type SplendorCard } from '@boardgame/shared';
import { getCardArtworkSrc } from './artwork';
import { COST_BADGE_BG, GemIcon } from './GemIcon';

interface DevelopmentCardProps {
  card: SplendorCard;
  affordable?: boolean;
  onClick?: () => void;
  compact?: boolean;
}

const BONUS_BACKDROP: Record<GemColor, string> = {
  white: 'from-slate-300 via-slate-400/90 to-slate-700',
  blue: 'from-sky-400 via-blue-700 to-slate-900',
  green: 'from-emerald-400 via-emerald-700 to-slate-900',
  red: 'from-amber-400 via-red-700 to-rose-950',
  black: 'from-amber-700/80 via-stone-800 to-slate-950',
};

const TIER_STRIP: Record<1 | 2 | 3, string> = {
  1: 'bg-emerald-500/80',
  2: 'bg-amber-400/85',
  3: 'bg-sky-400/85',
};

export function DevelopmentCard({
  card,
  affordable = false,
  onClick,
  compact = false,
}: DevelopmentCardProps) {
  const costs = GEM_COLORS.map((color) => ({ color, count: card.cost[color] })).filter(
    (c) => c.count > 0,
  );

  const className = `group relative flex w-full flex-col justify-between overflow-hidden rounded-lg border-2 text-left transition will-change-transform ${
    compact
      ? 'h-[92px] p-1'
      : 'animate-splendor-card h-full min-h-0 p-1 [@media(min-height:560px)]:p-1.5'
  } bg-gradient-to-br ${BONUS_BACKDROP[card.bonus]} ${
    affordable
      ? 'border-lime-400 shadow-[0_0_14px_rgba(163,230,53,0.8)] ring-1 ring-lime-200'
      : 'border-white/35 shadow-md shadow-black/45'
  } ${onClick ? 'cursor-pointer active:scale-[0.97]' : ''}`;

  const content = (
    <>
      {/* Illustrated Renaissance card artwork */}
      <img
        src={getCardArtworkSrc(card)}
        alt=""
        aria-hidden="true"
        loading="lazy"
        decoding="async"
        draggable={false}
        className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover"
      />
      {/* Subtle bottom-left scrim so circular cost badges pop crisply over paintings */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-black/60 via-black/10 to-transparent"
      />
      {/* Top translucent ivory banner matching Digital Splendor card style */}
      <div className="relative z-10 -mx-1 -mt-1 flex items-center justify-between bg-white/75 px-1 py-[2px] backdrop-blur-[1px] [@media(min-height:560px)]:-mx-1.5 [@media(min-height:560px)]:-mt-1.5 [@media(min-height:560px)]:px-1.5 [@media(min-height:560px)]:py-0.5">
        <span className="font-mono text-xs font-black leading-none text-slate-900 drop-shadow-sm [@media(min-height:560px)]:text-base">
          {card.points > 0 ? card.points : ''}
        </span>
        <GemIcon
          color={card.bonus}
          className={
            compact
              ? 'h-4 w-4'
              : 'h-4 w-4 [@media(min-height:560px)]:h-6 [@media(min-height:560px)]:w-6'
          }
        />
      </div>

      {/* Tiny tier accent bar */}
      <div className={`pointer-events-none absolute bottom-0 right-0 h-1.5 w-6 rounded-tl ${TIER_STRIP[card.tier]}`} />

      {/* Bottom-left circular gem costs */}
      <div className="relative z-10 flex flex-wrap gap-0.5 pt-0.5 [@media(min-height:560px)]:gap-1">
        {costs.map(({ color, count }) => (
          <span
            key={color}
            className={`flex h-3.5 w-3.5 items-center justify-center rounded-full border font-mono text-[9px] font-black leading-none shadow-sm [@media(min-height:560px)]:h-5 [@media(min-height:560px)]:w-5 [@media(min-height:560px)]:text-[11px] ${COST_BADGE_BG[color]}`}
          >
            {count}
          </span>
        ))}
      </div>
    </>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={className}>
        {content}
      </button>
    );
  }

  return <div className={className}>{content}</div>;
}
