import {
  BANG_CARD_INFO,
  BANG_SUIT_SYMBOL,
  formatBangRank,
  type BangCard,
} from '@boardgame/shared';
import { getBangCardArtworkSrc } from './artwork';

interface BangCardViewProps {
  card: BangCard;
  selected?: boolean;
  playable?: boolean;
  dimmed?: boolean;
  compact?: boolean;
  detailed?: boolean;
  onClick?: () => void;
}

export function BangCardView({
  card,
  selected = false,
  playable = false,
  dimmed = false,
  compact = false,
  detailed = false,
  onClick,
}: BangCardViewProps) {
  const info = BANG_CARD_INFO[card.name];
  const isBlue = info.color === 'blue';
  const isRedSuit = card.suit === 'hearts' || card.suit === 'diamonds';
  const suitSym = BANG_SUIT_SYMBOL[card.suit];
  const rankText = formatBangRank(card.rank);
  const artSrc = getBangCardArtworkSrc(card.name);

  if (compact) {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={!onClick}
        title={`${info.label} — ${info.description}`}
        className={`no-force-dark inline-flex items-center gap-1 rounded-md border bg-white px-1.5 py-0.5 text-[10px] font-black leading-tight shadow-sm transition ${
          isBlue
            ? 'border-[#0e75c4] text-[#0c4a6e]'
            : 'border-[#7c4622] text-[#451a03]'
        } ${onClick ? 'cursor-pointer hover:brightness-105 active:scale-95' : 'cursor-default'}`}
      >
        <img
          src={artSrc}
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          draggable={false}
          className="h-4 w-4 shrink-0 rounded-[2px] border border-black/15 object-cover"
        />
        <span className="font-western max-w-[82px] truncate uppercase">{info.label}</span>
        {info.range !== undefined && (
          <span className="rounded bg-[#0e75c4] px-1 font-mono text-[9px] font-black text-white">
            {info.range}
          </span>
        )}
      </button>
    );
  }

  const innerBorder = isBlue ? 'border-[#0e75c4]' : 'border-[#8a4d22]';
  const innerBg = isBlue ? 'bg-[#f6fbff]' : 'bg-[#fbf6eb]';
  const cornerDot = isBlue ? 'bg-[#0e75c4]' : 'bg-[#8a4d22]';

  if (detailed) {
    return (
      <div
        className="no-force-dark relative flex w-[204px] shrink-0 select-none flex-col rounded-2xl bg-white p-[5px] text-stone-900 shadow-[0_18px_40px_rgba(0,0,0,0.65)] ring-1 ring-black/15"
      >
        <div
          className={`relative flex flex-1 flex-col items-center rounded-xl border-[5px] px-2.5 pb-6 pt-2 ${innerBorder} ${innerBg}`}
        >
          {/* Decorative distressed notches echoing classic BANG! card borders */}
          <span aria-hidden="true" className={`pointer-events-none absolute -top-1 left-4 h-1.5 w-3 rounded-full bg-white`} />
          <span aria-hidden="true" className={`pointer-events-none absolute -top-1 right-6 h-1.5 w-2 rounded-full bg-white`} />
          <span aria-hidden="true" className={`pointer-events-none absolute -bottom-1 right-5 h-1.5 w-3 rounded-full bg-white`} />
          <span aria-hidden="true" className={`pointer-events-none absolute -right-1 top-8 h-3 w-1.5 rounded-full bg-white`} />
          <span aria-hidden="true" className={`pointer-events-none absolute -left-1 bottom-12 h-2.5 w-1.5 rounded-full bg-white`} />

          {/* Header: English title + optional weapon range */}
          <div className="mb-1.5 flex w-full items-center justify-center gap-1.5">
            <h3 className="font-western text-center text-[15px] font-black uppercase leading-tight text-stone-950">
              {info.label}
            </h3>
            {info.range !== undefined && (
              <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full border border-stone-900 bg-white px-1 font-mono text-[11px] font-black text-stone-950 shadow-sm">
                {info.range}
              </span>
            )}
          </div>

          {/* Card illustration */}
          <div className="w-full overflow-hidden rounded-[4px] border border-stone-400/70 bg-stone-200 shadow-inner">
            <img
              src={artSrc}
              alt={info.label}
              loading="lazy"
              decoding="async"
              draggable={false}
              className="h-[126px] w-full object-cover"
            />
          </div>

          {/* Vietnamese description */}
          <p className="mt-2 px-0.5 text-center text-[11.5px] font-medium leading-snug text-stone-800">
            {info.description}
          </p>

          {/* Bottom-left rank + suit corner */}
          <div
            className={`absolute -bottom-0.5 left-1.5 flex items-center gap-0.5 rounded-t-md bg-white px-1.5 py-0.5 font-mono text-sm font-black leading-none shadow-sm ${
              isRedSuit ? 'text-red-700' : 'text-stone-950'
            }`}
          >
            <span>{rankText}</span>
            <span className="text-[15px]">{suitSym}</span>
          </div>

          {/* Tiny card-type indicator bottom-right */}
          <span
            className={`absolute bottom-1 right-1.5 rounded px-1 py-[1px] text-[8px] font-extrabold uppercase tracking-wider text-white ${cornerDot}`}
          >
            {info.kind === 'weapon' ? `TẦM ${info.range}` : isBlue ? 'TRANG BỊ' : 'DÙNG 1 LẦN'}
          </span>
        </div>
      </div>
    );
  }

  const stateCls = selected
    ? 'z-20 -translate-y-2.5 ring-2 ring-amber-300 shadow-[0_10px_24px_rgba(251,191,36,0.65)]'
    : playable
      ? 'hover:-translate-y-1 ring-2 ring-lime-400 shadow-[0_4px_14px_rgba(163,230,53,0.45)]'
      : dimmed
        ? 'opacity-50 grayscale-[0.25]'
        : 'shadow-md shadow-black/45';

  const El = onClick ? 'button' : 'div';

  return (
    <El
      {...(onClick ? { type: 'button' as const, onClick } : {})}
      title={`${info.label} — ${info.description}`}
      className={`no-force-dark relative flex h-[142px] w-[92px] shrink-0 select-none flex-col rounded-xl bg-white p-[3px] text-stone-900 transition [@media(min-height:620px)]:h-[160px] [@media(min-height:620px)]:w-[104px] ${stateCls} ${
        onClick ? 'cursor-pointer active:scale-95' : ''
      }`}
    >
      <div
        className={`relative flex h-full w-full flex-col items-center rounded-[9px] border-[3px] px-1 pb-4 pt-1 ${innerBorder} ${innerBg}`}
      >
        {/* Distressed edge notches */}
        <span aria-hidden="true" className="pointer-events-none absolute -top-[2px] left-2.5 h-[3px] w-2 rounded-full bg-white" />
        <span aria-hidden="true" className="pointer-events-none absolute -bottom-[2px] right-3 h-[3px] w-2 rounded-full bg-white" />

        {/* Original English title */}
        <div className="mb-0.5 flex w-full items-center justify-center gap-0.5 px-0.5">
          <span
            className={`font-western truncate font-black uppercase leading-tight text-stone-950 ${
              info.label.length > 9
                ? 'text-[7.5px] [@media(min-height:620px)]:text-[8.5px]'
                : 'text-[9.5px] [@media(min-height:620px)]:text-[10.5px]'
            }`}
          >
            {info.label}
          </span>
          {info.range !== undefined && (
            <span className="inline-flex h-3.5 min-w-[14px] shrink-0 items-center justify-center rounded-full border border-stone-900 bg-white px-[2px] font-mono text-[8px] font-black leading-none text-stone-950">
              {info.range}
            </span>
          )}
        </div>

        {/* Card artwork */}
        <div className="w-full overflow-hidden rounded-[3px] border border-stone-400/60 bg-stone-200">
          <img
            src={artSrc}
            alt={info.label}
            loading="lazy"
            decoding="async"
            draggable={false}
            className="h-[58px] w-full object-cover [@media(min-height:620px)]:h-[68px]"
          />
        </div>

        {/* Vietnamese description snippet */}
        <p className="mt-1 line-clamp-3 w-full px-0.5 text-center text-[7.5px] font-medium leading-[1.2] text-stone-800 [@media(min-height:620px)]:text-[8px]">
          {info.description}
        </p>

        {/* Bottom-left rank + suit corner */}
        <span
          className={`absolute -bottom-[1px] left-1 flex items-center gap-[1px] rounded-t bg-white px-1 py-[1px] font-mono text-[10px] font-black leading-none shadow-sm [@media(min-height:620px)]:text-[11px] ${
            isRedSuit ? 'text-red-700' : 'text-stone-950'
          }`}
        >
          {rankText}
          <span className="text-[11px]">{suitSym}</span>
        </span>
      </div>
    </El>
  );
}
