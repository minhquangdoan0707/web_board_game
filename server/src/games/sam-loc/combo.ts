import {
  canBeat,
  getStraightHighRank,
  hasAnyLegalPlay,
  identifyCombo,
  isChop,
  isForbiddenTwoFinish,
  isRedSuit,
  type Card,
  type Combo,
  type InstantWinType,
  type Rank,
} from '@boardgame/shared';
import { sortCards } from './cards.js';

export { canBeat, hasAnyLegalPlay, identifyCombo, isChop, isForbiddenTwoFinish };

export function countTwos(hand: readonly Card[]): number {
  return hand.filter((c) => c.rank === 15).length;
}

export function countQuads(hand: readonly Card[]): number {
  const counts = new Map<Rank, number>();
  for (const card of hand) {
    counts.set(card.rank, (counts.get(card.rank) ?? 0) + 1);
  }
  let quads = 0;
  for (const count of counts.values()) {
    if (count === 4) quads += 1;
  }
  return quads;
}

export function detectInstantWin(
  hand: readonly Card[],
): { type: InstantWinType; priority: number; label: string } | null {
  if (hand.length !== 10) return null;

  const counts = new Map<Rank, number>();
  for (const card of hand) {
    counts.set(card.rank, (counts.get(card.rank) ?? 0) + 1);
  }

  // 1. Tứ quý 2
  if (counts.get(15) === 4) {
    return { type: 'four_twos', priority: 5, label: 'Tứ quý 2' };
  }

  // 2. Sảnh rồng (10 lá liên tiếp)
  if (getStraightHighRank(hand.map((c) => c.rank)) !== null) {
    return { type: 'dragon_straight', priority: 4, label: 'Sảnh rồng' };
  }

  // 3. Đồng màu (10 lá cùng đỏ hoặc cùng đen)
  const redCount = hand.filter((c) => isRedSuit(c.suit)).length;
  if (redCount === 10 || redCount === 0) {
    return { type: 'same_color', priority: 3, label: '10 lá đồng màu' };
  }

  // 4. 3 Sám cô
  let tripleGroups = 0;
  for (const c of counts.values()) {
    if (c >= 3) tripleGroups += 1;
  }
  if (tripleGroups >= 3) {
    return { type: 'three_triples', priority: 2, label: '3 Sám cô' };
  }

  // 5. 5 Đôi
  let pairCount = 0;
  for (const c of counts.values()) {
    pairCount += Math.floor(c / 2);
  }
  if (pairCount >= 5) {
    return { type: 'five_pairs', priority: 1, label: '5 Đôi' };
  }

  return null;
}

export function findHighestLegalSingle(
  hand: readonly Card[],
  targetCombo: Combo | null,
): Card | null {
  if (targetCombo && targetCombo.type !== 'single') return null;

  const sortedDesc = sortCards(hand).reverse();
  if (!targetCombo) {
    return sortedDesc[0] ?? null;
  }

  for (const card of sortedDesc) {
    if (card.rank > targetCombo.highRank) {
      return card;
    }
  }
  return null;
}
