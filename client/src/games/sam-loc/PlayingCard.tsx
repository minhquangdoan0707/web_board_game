import { RANK_LABEL, SUIT_SYMBOL, isRedSuit, type Card } from '@boardgame/shared';

interface PlayingCardProps {
  card: Card;
  selected?: boolean;
  highlighted?: boolean;
  size?: 'sm' | 'md' | 'lg';
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<PlayingCardProps['size']>, string> = {
  sm: 'h-12 w-9 rounded-[5px] p-0.5',
  md: 'h-[72px] w-[50px] rounded-[6px] p-1 sm:h-[82px] sm:w-[58px]',
  lg: 'h-[94px] w-[64px] rounded-[6px] p-1.5 landscape:h-[100px] landscape:w-[68px] sm:h-[116px] sm:w-[80px]',
};

export function PlayingCard({
  card,
  selected = false,
  highlighted = false,
  size = 'lg',
  onClick,
  disabled = false,
  className = '',
}: PlayingCardProps) {
  const red = isRedSuit(card.suit);
  const rank = RANK_LABEL[card.rank];
  const suit = SUIT_SYMBOL[card.suit];
  const isFaceCard = card.rank === 11 || card.rank === 12 || card.rank === 13;

  const baseStyle = `playing-card-face relative flex shrink-0 select-none flex-col items-start justify-start overflow-hidden border leading-none shadow-[0_3px_10px_rgba(0,0,0,0.35)] transition-transform duration-150 will-change-transform ${
    SIZE_CLASSES[size]
  } ${red ? 'text-[#dc1f2b]' : 'text-[#000000]'} ${
    selected
      ? '-translate-y-4 border-amber-400 shadow-[0_8px_18px_rgba(245,158,11,0.5)] ring-2 ring-amber-300'
      : highlighted
        ? 'border-amber-400 ring-2 ring-amber-300'
        : 'border-[#cbd5e1]'
  } ${className}`;

  const inner = (
    <>
      {/* Left corner strip — stays cleanly visible when cards overlap */}
      <div className="relative z-10 flex flex-col items-center leading-none">
        <span
          className={
            size === 'sm'
              ? 'text-[12px] font-bold tracking-tight'
              : size === 'md'
                ? 'text-[16px] font-bold tracking-tight sm:text-[18px]'
                : 'text-[22px] font-bold tracking-tight sm:text-[26px]'
          }
        >
          {rank}
        </span>
        <span
          className={
            size === 'sm'
              ? 'mt-0.5 text-[11px] leading-none'
              : size === 'md'
                ? 'mt-0.5 text-[14px] leading-none sm:text-[15px]'
                : 'mt-0.5 text-[17px] leading-none sm:text-[20px]'
          }
        >
          {suit}
        </span>
      </div>

      {/* Subtle gold royal crown accent for J / Q / K */}
      {isFaceCard && size !== 'sm' && (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 16"
          className={`pointer-events-none absolute right-1.5 top-1.5 ${
            size === 'md' ? 'h-3 w-4' : 'h-4 w-5'
          } text-amber-500/85`}
          fill="currentColor"
        >
          <path d="M2 13L0.5 3.5L6.5 8L12 1.5L17.5 8L23.5 3.5L22 13H2ZM2.5 14.5H21.5V16H2.5V14.5Z" />
        </svg>
      )}

      {/* Large crisp suit pip anchored bottom-right matching the YouTube screenshot */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-0.5 right-1 leading-none ${
          size === 'sm'
            ? 'text-[20px]'
            : size === 'md'
              ? 'text-[30px] sm:text-[34px]'
              : 'text-[42px] sm:text-[54px]'
        }`}
      >
        {suit}
      </div>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-pressed={selected}
        aria-label={`${rank}${suit}`}
        style={{ backgroundColor: '#ffffff', colorScheme: 'light' }}
        className={`${baseStyle} active:scale-[0.97] disabled:cursor-default`}
      >
        {inner}
      </button>
    );
  }

  return (
    <div style={{ backgroundColor: '#ffffff', colorScheme: 'light' }} className={baseStyle}>
      {inner}
    </div>
  );
}
