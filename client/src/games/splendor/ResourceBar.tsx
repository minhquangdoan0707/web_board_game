import {
  GEM_COLORS,
  GEM_LABEL_VI,
  totalTokens,
  type GemColor,
  type GemCounts,
  type TokenCounts,
} from '@boardgame/shared';
import { GemIcon, TOKEN_CHIP_BG } from './GemIcon';

interface ResourceStripProps {
  tokens: TokenCounts;
  bonuses: GemCounts;
  size?: 'normal' | 'modal';
  showTotalMedallion?: boolean;
}

const SLOT_SHELL: Record<GemColor, string> = {
  white: 'border-slate-300/75 bg-gradient-to-r from-slate-300/35 to-slate-700/80',
  blue: 'border-sky-300/70 bg-gradient-to-r from-blue-600/45 to-slate-950/90',
  green: 'border-emerald-300/70 bg-gradient-to-r from-emerald-600/45 to-slate-950/90',
  red: 'border-rose-300/70 bg-gradient-to-r from-red-600/45 to-stone-950/90',
  black: 'border-stone-300/65 bg-gradient-to-r from-stone-600/55 to-stone-950/95',
};

const BONUS_CARD_STYLE: Record<GemColor, string> = {
  white: 'border-white bg-gradient-to-b from-white to-slate-200 text-slate-900',
  blue: 'border-sky-200 bg-gradient-to-b from-sky-400 to-blue-700 text-white',
  green: 'border-emerald-200 bg-gradient-to-b from-emerald-400 to-emerald-800 text-white',
  red: 'border-rose-200 bg-gradient-to-b from-rose-400 to-red-800 text-white',
  black: 'border-stone-300 bg-gradient-to-b from-stone-600 to-stone-950 text-white',
};

export function ResourceStrip({
  tokens,
  bonuses,
  size = 'normal',
  showTotalMedallion = true,
}: ResourceStripProps) {
  const isModal = size === 'modal';
  const heldTotal = totalTokens(tokens);

  const slotHeight = isModal
    ? 'h-10 sm:h-11'
    : 'h-7 [@media(min-height:560px)]:h-9';

  const cardWidth = isModal
    ? 'w-7 sm:w-8 text-sm sm:text-base'
    : 'w-5 [@media(min-height:560px)]:w-6 text-[11px] [@media(min-height:560px)]:text-sm';

  const tokenHalfWidth = isModal
    ? 'w-8 sm:w-9'
    : 'w-6 [@media(min-height:560px)]:w-7';

  const coinSize = isModal
    ? 'h-6 w-6 sm:h-7 sm:w-7'
    : 'h-4 w-4 [@media(min-height:560px)]:h-5 [@media(min-height:560px)]:w-5';

  const tokenText = isModal
    ? 'text-xs sm:text-sm'
    : 'text-[10px] [@media(min-height:560px)]:text-xs';

  return (
    <div className={`flex items-center ${isModal ? 'flex-wrap justify-center gap-1.5 sm:gap-2' : 'gap-1 sm:gap-1.5'}`}>
      {/* Total tokens / 10 medallion */}
      {showTotalMedallion && (
        <div
          title={`Tổng số đá đang cầm: ${heldTotal}/10`}
          className={`flex shrink-0 items-center justify-center rounded-full border-2 bg-[#1a1622] font-mono font-black leading-none shadow-md ${
            isModal
              ? 'h-10 w-10 text-xs sm:h-11 sm:w-11 sm:text-sm'
              : 'h-7 w-7 text-[9px] [@media(min-height:560px)]:h-9 [@media(min-height:560px)]:w-9 [@media(min-height:560px)]:text-[11px]'
          } ${
            heldTotal >= 10
              ? 'border-rose-400 text-rose-200 ring-1 ring-rose-400/50'
              : heldTotal >= 9
                ? 'border-amber-300 text-amber-200'
                : 'border-amber-300/80 text-amber-100'
          }`}
        >
          <span>
            {heldTotal}
            <span className="opacity-65">/10</span>
          </span>
        </div>
      )}

      {/* 5 dual-slot resources: [Permanent card bonus | Normal held token coin] */}
      {GEM_COLORS.map((color) => {
        const bonus = bonuses[color];
        const held = tokens[color];
        return (
          <div
            key={color}
            title={`${GEM_LABEL_VI[color]}: ${bonus} thẻ vĩnh viễn · ${held} viên đá trên tay`}
            className={`flex ${slotHeight} shrink-0 items-stretch overflow-hidden rounded-lg border-[1.5px] p-[2px] shadow-md ${SLOT_SHELL[color]}`}
          >
            {/* Left half: Permanent resource (mini development card) */}
            <div
              className={`flex ${cardWidth} shrink-0 items-center justify-center rounded-[5px] border font-mono font-black leading-none shadow-inner ${BONUS_CARD_STYLE[color]}`}
            >
              <span className={bonus === 0 ? 'opacity-35' : ''}>{bonus}</span>
            </div>

            {/* Right half: Normal held gem token (mini coin + count) */}
            <div
              className={`relative flex ${tokenHalfWidth} shrink-0 items-center justify-center pl-[2px]`}
            >
              <div
                className={`flex ${coinSize} items-center justify-center rounded-full border bg-gradient-to-br shadow-sm ${
                  TOKEN_CHIP_BG[color]
                } ${held === 0 ? 'opacity-35' : 'opacity-95'}`}
              >
                <GemIcon color={color} className="h-[72%] w-[72%]" />
              </div>
              <span
                className={`pointer-events-none absolute inset-0 flex items-center justify-center pl-[2px] font-mono font-black leading-none text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] ${tokenText} ${
                  held === 0 ? 'opacity-40' : ''
                }`}
              >
                {held}
              </span>
            </div>
          </div>
        );
      })}

      {/* Gold (Joker) wild token pill */}
      <div
        title={`Vàng (Joker thay thế mọi màu): ${tokens.gold} viên`}
        className={`flex ${slotHeight} shrink-0 items-center gap-1 rounded-lg border-[1.5px] border-amber-200/85 bg-gradient-to-r from-amber-500/40 to-amber-950/90 px-1.5 shadow-md`}
      >
        <div
          className={`flex ${coinSize} items-center justify-center rounded-full border bg-gradient-to-br shadow-sm ${
            TOKEN_CHIP_BG.gold
          } ${tokens.gold === 0 ? 'opacity-40' : ''}`}
        >
          <GemIcon color="gold" className="h-[72%] w-[72%]" />
        </div>
        <span
          className={`font-mono font-black leading-none text-amber-100 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] ${tokenText} ${
            tokens.gold === 0 ? 'opacity-40' : ''
          }`}
        >
          {tokens.gold}
        </span>
      </div>
    </div>
  );
}
