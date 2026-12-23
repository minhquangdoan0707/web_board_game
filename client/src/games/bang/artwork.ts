import type { BangCardName, BangCharacterId } from '@boardgame/shared';

export function getBangCardArtworkSrc(name: BangCardName): string {
  return `/images/bang/cards/${name}.webp`;
}

export function getBangCharacterArtworkSrc(characterId: BangCharacterId): string {
  return `/images/bang/characters/${characterId}.webp`;
}
