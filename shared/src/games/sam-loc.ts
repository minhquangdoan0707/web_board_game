export type Suit = 'S' | 'C' | 'D' | 'H'; // Bích < Nhép < Rô < Cơ
export type Rank = 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15; // 11=J, 12=Q, 13=K, 14=A, 15=2

export interface Card {
  readonly id: string;
  readonly suit: Suit;
  readonly rank: Rank;
}

export type ComboType =
  | 'single'
  | 'pair'
  | 'triple'
  | 'straight'
  | 'four_of_a_kind'
  | 'double_four_of_a_kind';

export interface Combo {
  readonly type: ComboType;
  readonly cards: readonly Card[];
  readonly highRank: Rank;
  readonly length: number;
}

export type InstantWinType =
  | 'four_twos'
  | 'dragon_straight'
  | 'same_color'
  | 'three_triples'
  | 'five_pairs';

export type SamLocAction =
  | { readonly type: 'bao_sam'; readonly declare: boolean }
  | { readonly type: 'bao_sam_timeout' }
  | { readonly type: 'play'; readonly cardIds: readonly string[] }
  | { readonly type: 'pass' };

export type SamLocPhase = 'bao_sam' | 'playing' | 'finished';

export type RoundEndReason =
  | 'normal'
  | 'instant_win'
  | 'bao_sam_success'
  | 'den_sam'
  | 'den_lang';

export interface PlayerRoundBreakdown {
  readonly playerId: string;
  readonly nickname: string;
  readonly delta: number;
  readonly remainingCards: number;
  readonly tags: readonly string[];
  readonly revealedHand: readonly Card[];
}

export interface RoundResult {
  readonly reason: RoundEndReason;
  readonly winnerId: string;
  readonly summary: string;
  readonly breakdowns: readonly PlayerRoundBreakdown[];
  readonly totalDeltaCheck: number;
}

export interface SamLocOpponentView {
  readonly playerId: string;
  readonly nickname: string;
  readonly avatar?: string;
  readonly seatIndex: number;
  readonly connected: boolean;
  readonly isBot: boolean;
  readonly totalScore: number;
  readonly cardCount: number;
  readonly hasPassed: boolean;
  readonly isBaoOne: boolean;
  readonly isSamDeclarer: boolean;
  readonly baoSamResponse: 'pending' | 'declared' | 'declined';
}

export interface TrickState {
  readonly ownerId: string;
  readonly ownerName: string;
  readonly combo: Combo;
}

export interface SamLocPlayerView {
  readonly phase: SamLocPhase;
  readonly isFirstRoundOfRoom: boolean;
  readonly mustIncludeCardId: string | null;
  readonly myHand: readonly Card[];
  readonly opponents: readonly SamLocOpponentView[];
  readonly baoSamDeadline: number | null;
  readonly myBaoSamResponse: 'pending' | 'declared' | 'declined';
  readonly samDeclarerId: string | null;
  readonly currentTurnId: string | null;
  readonly currentTrick: TrickState | null;
  readonly passedPlayerIds: readonly string[];
  readonly baoOnePlayerIds: readonly string[];
  readonly mustBlockBaoOneCardId: string | null;
  readonly lastEvent: string | null;
  readonly roundResult: RoundResult | null;
}

export const RANK_LABEL: Record<Rank, string> = {
  3: '3',
  4: '4',
  5: '5',
  6: '6',
  7: '7',
  8: '8',
  9: '9',
  10: '10',
  11: 'J',
  12: 'Q',
  13: 'K',
  14: 'A',
  15: '2',
};

export const SUIT_SYMBOL: Record<Suit, string> = {
  S: '♠',
  C: '♣',
  D: '♦',
  H: '♥',
};

export function isRedSuit(suit: Suit): boolean {
  return suit === 'D' || suit === 'H';
}

export function formatComboLabel(combo: Combo): string {
  const rankText = RANK_LABEL[combo.highRank];
  switch (combo.type) {
    case 'single':
      return `Lá ${rankText}`;
    case 'pair':
      return `Đôi ${rankText}`;
    case 'triple':
      return `Sám ${rankText}`;
    case 'straight':
      return `Sảnh ${combo.length} lá`;
    case 'four_of_a_kind':
      return `Tứ quý ${rankText}`;
    case 'double_four_of_a_kind':
      return '2 Tứ quý';
  }
}

const SHARED_SUIT_POWER: Record<Suit, number> = {
  S: 0,
  C: 1,
  D: 2,
  H: 3,
};

function sortCardsAsc(cards: readonly Card[]): Card[] {
  return [...cards].sort((a, b) =>
    a.rank !== b.rank ? a.rank - b.rank : SHARED_SUIT_POWER[a.suit] - SHARED_SUIT_POWER[b.suit],
  );
}

// Straight order: normal (3..14), or low wrap A-2-3... / 2-3-4... (rejects K-A-2 & Q-K-A-2)
export function getStraightHighRank(ranks: readonly Rank[]): Rank | null {
  const len = ranks.length;
  if (len < 3) return null;

  const unique = new Set(ranks);
  if (unique.size !== len) return null;

  const sorted = [...ranks].sort((a, b) => a - b);
  if (!unique.has(15)) {
    for (let i = 1; i < sorted.length; i += 1) {
      if (sorted[i] !== sorted[i - 1] + 1) return null;
    }
    return sorted[sorted.length - 1];
  }

  const lowValues = [...ranks]
    .map((r) => (r === 14 ? 1 : r === 15 ? 2 : r))
    .sort((a, b) => a - b);

  if (lowValues[0] !== 1 && lowValues[0] !== 2) return null;

  for (let i = 1; i < lowValues.length; i += 1) {
    if (lowValues[i] !== lowValues[i - 1] + 1) return null;
  }

  return lowValues[lowValues.length - 1] as Rank;
}

export function identifyCombo(inputCards: readonly Card[]): Combo | null {
  const cards = sortCardsAsc(inputCards);
  const len = cards.length;
  if (len === 0) return null;

  if (len === 1) {
    return { type: 'single', cards, highRank: cards[0].rank, length: 1 };
  }

  const counts = new Map<Rank, number>();
  for (const card of cards) {
    counts.set(card.rank, (counts.get(card.rank) ?? 0) + 1);
  }

  if (counts.size === 1) {
    const rank = cards[0].rank;
    if (len === 2) return { type: 'pair', cards, highRank: rank, length: 2 };
    if (len === 3) return { type: 'triple', cards, highRank: rank, length: 3 };
    if (len === 4) return { type: 'four_of_a_kind', cards, highRank: rank, length: 4 };
    return null;
  }

  if (len === 8 && counts.size === 2 && [...counts.values()].every((c) => c === 4)) {
    const highRank = Math.max(...counts.keys()) as Rank;
    return { type: 'double_four_of_a_kind', cards, highRank, length: 8 };
  }

  const highRank = getStraightHighRank(cards.map((c) => c.rank));
  if (highRank !== null) {
    return { type: 'straight', cards, highRank, length: len };
  }

  return null;
}

export function canBeat(challenger: Combo, target: Combo): boolean {
  if (challenger.type === 'four_of_a_kind' && target.type === 'single' && target.highRank === 15) {
    return true;
  }

  if (
    challenger.type === 'double_four_of_a_kind' &&
    target.type === 'pair' &&
    target.highRank === 15
  ) {
    return true;
  }

  if (challenger.type === 'four_of_a_kind' && target.type === 'four_of_a_kind') {
    return challenger.highRank > target.highRank;
  }

  if (challenger.type !== target.type) return false;
  if (challenger.length !== target.length) return false;

  return challenger.highRank > target.highRank;
}

export function isChop(challenger: Combo, target: Combo): boolean {
  return (
    (challenger.type === 'four_of_a_kind' &&
      ((target.type === 'single' && target.highRank === 15) ||
        target.type === 'four_of_a_kind')) ||
    (challenger.type === 'double_four_of_a_kind' &&
      target.type === 'pair' &&
      target.highRank === 15)
  );
}

export function isForbiddenTwoFinish(combo: Combo, handLength: number): boolean {
  return combo.cards.length === handLength && combo.cards.every((c) => c.rank === 15);
}

export function hasAnyLegalPlay(hand: readonly Card[], target: Combo | null): boolean {
  if (hand.length === 0) return false;

  // Leading a free turn: legal as long as player doesn't hold ONLY 2s
  if (!target) {
    return hand.some((c) => c.rank !== 15);
  }

  const counts = new Map<Rank, number>();
  const sampleByRank = new Map<Rank, Card[]>();
  for (const card of hand) {
    counts.set(card.rank, (counts.get(card.rank) ?? 0) + 1);
    const list = sampleByRank.get(card.rank) ?? [];
    list.push(card);
    sampleByRank.set(card.rank, list);
  }

  const quadRanks = [...counts.entries()].filter(([, cnt]) => cnt === 4).map(([rank]) => rank);

  if (target.type === 'single') {
    for (const [rank, cards] of sampleByRank.entries()) {
      const combo = identifyCombo([cards[0]]);
      if (combo && canBeat(combo, target) && !isForbiddenTwoFinish(combo, hand.length)) {
        return true;
      }
      if (rank === 15) continue;
    }
    if (target.highRank === 15 && quadRanks.length > 0) return true;
    return false;
  }

  if (target.type === 'pair') {
    for (const [, cards] of sampleByRank.entries()) {
      if (cards.length < 2) continue;
      const combo = identifyCombo(cards.slice(0, 2));
      if (combo && canBeat(combo, target) && !isForbiddenTwoFinish(combo, hand.length)) {
        return true;
      }
    }
    if (target.highRank === 15 && quadRanks.length >= 2) return true;
    return false;
  }

  if (target.type === 'triple') {
    for (const [, cards] of sampleByRank.entries()) {
      if (cards.length < 3) continue;
      const combo = identifyCombo(cards.slice(0, 3));
      if (combo && canBeat(combo, target) && !isForbiddenTwoFinish(combo, hand.length)) {
        return true;
      }
    }
    return false;
  }

  if (target.type === 'four_of_a_kind') {
    return quadRanks.some((r) => r > target.highRank);
  }

  if (target.type === 'straight') {
    const needLen = target.length;
    if (hand.length < needLen) return false;

    // Check normal straights (3..14)
    const normalRanks = [...counts.keys()].filter((r) => r <= 14).sort((a, b) => a - b);
    for (let i = 0; i <= normalRanks.length - needLen; i += 1) {
      let ok = true;
      for (let j = 1; j < needLen; j += 1) {
        if (normalRanks[i + j] !== normalRanks[i + j - 1] + 1) {
          ok = false;
          break;
        }
      }
      if (ok && normalRanks[i + needLen - 1] > target.highRank) return true;
    }

    // Check low straights starting with A-2-3... (1,2,3...) or 2-3-4... (2,3,4...)
    const lowSet = new Set<number>(
      [...counts.keys()].map((r) => (r === 14 ? 1 : r === 15 ? 2 : r)),
    );
    for (const start of [1, 2]) {
      let ok = true;
      for (let j = 0; j < needLen; j += 1) {
        if (!lowSet.has(start + j)) {
          ok = false;
          break;
        }
      }
      if (ok && start + needLen - 1 > target.highRank) return true;
    }

    return false;
  }

  return false;
}

export function findSuggestedPlay(
  hand: readonly Card[],
  target: Combo | null,
  options?: {
    mustIncludeCardId?: string | null;
    mustBlockBaoOneCardId?: string | null;
  },
): string[] | null {
  if (hand.length === 0) return null;

  // Mandatory Báo 1 highest single card hint
  if (options?.mustBlockBaoOneCardId) {
    const card = hand.find((c) => c.id === options.mustBlockBaoOneCardId);
    if (card) return [card.id];
  }

  const groups = new Map<Rank, Card[]>();
  for (const card of sortCardsAsc(hand)) {
    const list = groups.get(card.rank) ?? [];
    list.push(card);
    groups.set(card.rank, list);
  }

  const candidates: Combo[] = [];
  const pushIfLegal = (cards: Card[]) => {
    const combo = identifyCombo(cards);
    if (!combo) return;
    if (isForbiddenTwoFinish(combo, hand.length)) return;
    if (target && !canBeat(combo, target)) return;
    if (
      options?.mustIncludeCardId &&
      !combo.cards.some((c) => c.id === options.mustIncludeCardId)
    ) {
      return;
    }
    candidates.push(combo);
  };

  for (const cards of groups.values()) {
    pushIfLegal([cards[0]]);
    if (cards.length >= 2) pushIfLegal(cards.slice(0, 2));
    if (cards.length >= 3) pushIfLegal(cards.slice(0, 3));
    if (cards.length === 4) pushIfLegal(cards.slice(0, 4));
  }

  const quads = [...groups.values()].filter((g) => g.length === 4);
  if (quads.length >= 2 && target?.type === 'pair' && target.highRank === 15) {
    pushIfLegal([...quads[0], ...quads[1]]);
  }

  // Normal straights (3..14)
  const normalRanks = [...groups.keys()].filter((r) => r <= 14).sort((a, b) => a - b);
  for (let start = 0; start < normalRanks.length; start += 1) {
    const seq: Card[] = [groups.get(normalRanks[start])![0]];
    for (let end = start + 1; end < normalRanks.length; end += 1) {
      if (normalRanks[end] !== normalRanks[end - 1] + 1) break;
      seq.push(groups.get(normalRanks[end])![0]);
      if (seq.length >= 3 && (!target || (target.type === 'straight' && target.length === seq.length))) {
        pushIfLegal([...seq]);
      }
    }
  }

  // Low straights (A-2-3... and 2-3-4...)
  const lowLookup = new Map<number, Card>();
  for (const [rank, cards] of groups.entries()) {
    lowLookup.set(rank === 14 ? 1 : rank === 15 ? 2 : rank, cards[0]);
  }
  for (const start of [1, 2]) {
    const seq: Card[] = [];
    for (let v = start; v <= 13; v += 1) {
      const card = lowLookup.get(v);
      if (!card) break;
      seq.push(card);
      if (seq.length >= 3 && (!target || (target.type === 'straight' && target.length === seq.length))) {
        pushIfLegal([...seq]);
      }
    }
  }

  if (candidates.length === 0) return null;

  candidates.sort((a, b) => {
    if (!target) {
      if (a.length !== b.length) return b.length - a.length;
      return a.highRank - b.highRank;
    }
    const aQuad = a.type === 'four_of_a_kind' || a.type === 'double_four_of_a_kind' ? 1 : 0;
    const bQuad = b.type === 'four_of_a_kind' || b.type === 'double_four_of_a_kind' ? 1 : 0;
    if (aQuad !== bQuad) return aQuad - bQuad;
    return a.highRank - b.highRank;
  });

  return candidates[0].cards.map((c) => c.id);
}
