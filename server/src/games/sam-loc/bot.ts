import type { Card, Combo, Rank, SamLocAction } from '@boardgame/shared';
import { sortCards } from './cards.js';
import { canBeat, identifyCombo, isForbiddenTwoFinish } from './combo.js';
import type { SamLocState } from './engine.js';

function groupByRank(hand: readonly Card[]): Map<Rank, Card[]> {
  const groups = new Map<Rank, Card[]>();
  for (const card of sortCards(hand)) {
    const list = groups.get(card.rank) ?? [];
    list.push(card);
    groups.set(card.rank, list);
  }
  return groups;
}

function generateCandidates(hand: readonly Card[], target: Combo | null): Combo[] {
  const groups = groupByRank(hand);
  const candidates: Combo[] = [];

  const pushIfValid = (cards: Card[]) => {
    const combo = identifyCombo(cards);
    if (!combo) return;
    if (isForbiddenTwoFinish(combo, hand.length)) return;
    if (target && !canBeat(combo, target)) return;
    candidates.push(combo);
  };

  // Singles, pairs, triples, quads
  for (const cards of groups.values()) {
    pushIfValid([cards[0]]);
    if (cards.length >= 2) pushIfValid(cards.slice(0, 2));
    if (cards.length >= 3) pushIfValid(cards.slice(0, 3));
    if (cards.length === 4) pushIfValid(cards.slice(0, 4));
  }

  // Double quads to beat pair of 2s
  const quads = [...groups.values()].filter((g) => g.length === 4);
  if (quads.length >= 2 && target?.type === 'pair' && target.highRank === 15) {
    pushIfValid([...quads[0], ...quads[1]]);
  }

  // Straights (3..hand.length) in standard order 3..14 (A)
  const uniqueNormalRanks = [...groups.keys()].filter((r) => r <= 14).sort((a, b) => a - b);
  for (let start = 0; start < uniqueNormalRanks.length; start += 1) {
    const seq: Card[] = [groups.get(uniqueNormalRanks[start])![0]];
    for (let end = start + 1; end < uniqueNormalRanks.length; end += 1) {
      if (uniqueNormalRanks[end] !== uniqueNormalRanks[end - 1] + 1) break;
      seq.push(groups.get(uniqueNormalRanks[end])![0]);
      if (seq.length >= 3) {
        if (!target || (target.type === 'straight' && target.length === seq.length)) {
          pushIfValid([...seq]);
        }
      }
    }
  }

  return candidates;
}

export function chooseBotAction(state: SamLocState, botId: string): SamLocAction | null {
  if (state.phase === 'bao_sam') {
    if (state.baoSamResponses[botId] === 'pending') {
      return { type: 'bao_sam', declare: false };
    }
    return null;
  }

  if (state.phase !== 'playing' || state.currentTurnId !== botId) {
    return null;
  }

  const hand = state.hands[botId] ?? [];
  if (hand.length === 0) return null;

  const target = state.currentTrick?.combo ?? null;
  let candidates = generateCandidates(hand, target);

  if (state.mustIncludeCardId) {
    candidates = candidates.filter((combo) =>
      combo.cards.some((c) => c.id === state.mustIncludeCardId),
    );
  }

  if (candidates.length === 0) {
    return { type: 'pass' };
  }

  // Respect Báo 1 keeper rule: if next player has 1 card, play highest legal single
  const mySeatIdx = state.seatOrder.indexOf(botId);
  const nextId = state.seatOrder[(mySeatIdx + 1) % state.seatOrder.length];
  if (
    !state.samDeclarerId &&
    state.baoOnePlayerIds.includes(nextId) &&
    (!target || target.type === 'single')
  ) {
    const singles = candidates
      .filter((c) => c.type === 'single')
      .sort((a, b) => b.highRank - a.highRank);
    if (singles.length > 0) {
      return { type: 'play', cardIds: singles[0].cards.map((c) => c.id) };
    }
  }

  // When leading, prefer longer combos first (clear hand faster) then lowest highRank
  // When responding, prefer lowest highRank (save strong cards)
  candidates.sort((a, b) => {
    if (!target) {
      if (a.length !== b.length) return b.length - a.length;
      return a.highRank - b.highRank;
    }
    const aAvoidQuad = a.type === 'four_of_a_kind' ? 1 : 0;
    const bAvoidQuad = b.type === 'four_of_a_kind' ? 1 : 0;
    if (aAvoidQuad !== bAvoidQuad) return aAvoidQuad - bAvoidQuad;
    return a.highRank - b.highRank;
  });

  return { type: 'play', cardIds: candidates[0].cards.map((c) => c.id) };
}
