import type { Card, Rank, Suit } from '@boardgame/shared';

export const SUITS_ORDER: readonly Suit[] = ['S', 'C', 'D', 'H'];
export const RANKS_ORDER: readonly Rank[] = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];
export const CARDS_PER_PLAYER = 10;

export const SUIT_POWER: Record<Suit, number> = {
  S: 0,
  C: 1,
  D: 2,
  H: 3,
};

export function makeCard(rank: Rank, suit: Suit): Card {
  return { id: `${rank}${suit}`, rank, suit };
}

export function createDeck(): Card[] {
  const deck: Card[] = [];
  for (const rank of RANKS_ORDER) {
    for (const suit of SUITS_ORDER) {
      deck.push(makeCard(rank, suit));
    }
  }
  return deck;
}

export function shuffleDeck(deck: readonly Card[], rng: () => number = Math.random): Card[] {
  const copy = [...deck];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function compareCardForOpening(a: Card, b: Card): number {
  if (a.rank !== b.rank) return a.rank - b.rank;
  return SUIT_POWER[a.suit] - SUIT_POWER[b.suit];
}

export function sortCards(cards: readonly Card[]): Card[] {
  return [...cards].sort(compareCardForOpening);
}

export function dealHands(
  playerIds: readonly string[],
  rng: () => number = Math.random,
): Record<string, Card[]> {
  const shuffled = shuffleDeck(createDeck(), rng);
  const hands: Record<string, Card[]> = {};
  let cursor = 0;

  for (const id of playerIds) {
    hands[id] = sortCards(shuffled.slice(cursor, cursor + CARDS_PER_PLAYER));
    cursor += CARDS_PER_PLAYER;
  }

  return hands;
}

export function findSmallestCardOwner(hands: Record<string, readonly Card[]>): {
  playerId: string;
  card: Card;
} {
  let bestPlayerId = '';
  let bestCard: Card | null = null;

  for (const [playerId, hand] of Object.entries(hands)) {
    for (const card of hand) {
      if (!bestCard || compareCardForOpening(card, bestCard) < 0) {
        bestCard = card;
        bestPlayerId = playerId;
      }
    }
  }

  if (!bestCard) {
    throw new Error('Không tìm thấy lá bài nhỏ nhất trên bàn.');
  }

  return { playerId: bestPlayerId, card: bestCard };
}
