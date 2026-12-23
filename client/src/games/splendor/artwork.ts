import { GEM_COLORS, type SplendorCard, type TokenColor } from '@boardgame/shared';

export const GEM_IMAGE_SRC: Record<TokenColor, string> = {
  white: '/images/splendor/gems/gem-white.webp',
  blue: '/images/splendor/gems/gem-blue.webp',
  green: '/images/splendor/gems/gem-green.webp',
  red: '/images/splendor/gems/gem-red.webp',
  black: '/images/splendor/gems/gem-black.webp',
  gold: '/images/splendor/gems/gem-gold.webp',
};

export function getCardArtworkSrc(card: SplendorCard): string {
  const colorIdx = GEM_COLORS.indexOf(card.bonus);
  const trailing = Number.parseInt(card.id.split('-').pop() ?? '1', 10);
  const variant = ((Math.max(0, colorIdx) + (Number.isFinite(trailing) ? trailing : 1)) % 3) + 1;
  return `/images/splendor/cards/card-t${card.tier}-${variant}.webp`;
}

export function getNobleArtworkSrc(nobleId: string): string {
  const parsed = Number.parseInt(nobleId.split('-').pop() ?? '1', 10);
  const num = Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
  const variant = ((num - 1) % 5) + 1;
  return `/images/splendor/nobles/noble-${variant}.webp`;
}
