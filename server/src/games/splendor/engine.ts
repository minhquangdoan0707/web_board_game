import {
  GEM_COLORS,
  GEM_LABEL_VI,
  TOKEN_COLORS,
  computePayment,
  emptyGemCounts,
  emptyTokenCounts,
  meetsNobleRequirement,
  totalTokens,
  validateTakeTokens,
  type CardTier,
  type GameActionResult,
  type GemCounts,
  type NobleTile,
  type PlayerInfo,
  type SplendorAction,
  type SplendorCard,
  type SplendorPendingStep,
  type SplendorPlayerPublic,
  type SplendorPlayerView,
  type SplendorResult,
  type SplendorStanding,
  type TokenColor,
  type TokenCounts,
} from '@boardgame/shared';
import { createOfficialNobles, createSplendorDecks, shuffleArray } from './deck.js';

export const SPLENDOR_WIN_POINTS = 15;
export const SPLENDOR_TOKEN_LIMIT = 10;
export const SPLENDOR_MAX_RESERVED = 3;

interface ReservedEntry {
  readonly card: SplendorCard;
  readonly publicFaceUp: boolean;
}

export interface SplendorPlayerState {
  readonly info: PlayerInfo;
  readonly tokens: TokenCounts;
  readonly bonuses: GemCounts;
  readonly purchasedCards: readonly SplendorCard[];
  readonly reserved: readonly ReservedEntry[];
  readonly nobles: readonly NobleTile[];
  readonly points: number;
}

export interface SplendorState {
  readonly phase: 'playing' | 'finished';
  readonly bank: TokenCounts;
  readonly decks: Record<CardTier, readonly SplendorCard[]>;
  readonly market: Record<CardTier, readonly (SplendorCard | null)[]>;
  readonly nobles: readonly NobleTile[];
  readonly seatOrder: readonly string[];
  readonly players: Record<string, SplendorPlayerState>;
  readonly currentTurnIndex: number;
  readonly pendingStep: SplendorPendingStep | null;
  readonly finalRoundTriggered: boolean;
  readonly lastEvent: string | null;
  readonly result: SplendorResult | null;
}

export function initialGemsPerColor(playerCount: number): number {
  if (playerCount <= 2) return 4;
  if (playerCount === 3) return 5;
  return 7;
}

function drawReplacement(
  deck: readonly SplendorCard[],
): { card: SplendorCard | null; nextDeck: readonly SplendorCard[] } {
  if (deck.length === 0) return { card: null, nextDeck: deck };
  return { card: deck[0], nextDeck: deck.slice(1) };
}

function finishGame(state: SplendorState, eventMessage: string): SplendorState {
  const ranked = state.seatOrder
    .map((id) => state.players[id])
    .sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      // Official Splendor tie-breaker: fewest purchased development cards wins
      return a.purchasedCards.length - b.purchasedCards.length;
    });

  const standings: SplendorStanding[] = ranked.map((p, idx) => ({
    playerId: p.info.id,
    nickname: p.info.nickname,
    avatar: p.info.avatar,
    isBot: p.info.isBot,
    points: p.points,
    purchasedCount: p.purchasedCards.length,
    noblesCount: p.nobles.length,
    rank: idx + 1,
  }));

  const winner = standings[0];
  return {
    ...state,
    phase: 'finished',
    pendingStep: null,
    lastEvent: `${eventMessage} ${winner.nickname} giành chiến thắng (${winner.points} điểm)!`,
    result: {
      winnerId: winner.playerId,
      summary: `${winner.nickname} chiến thắng Splendor với ${winner.points} điểm!`,
      standings,
    },
  };
}

function advanceTurn(
  state: SplendorState,
  eventMessage: string,
): SplendorState {
  const currentPlayerId = state.seatOrder[state.currentTurnIndex];
  const currentPlayer = state.players[currentPlayerId];
  const nextFinalTriggered =
    state.finalRoundTriggered || currentPlayer.points >= SPLENDOR_WIN_POINTS;

  const isLastSeat = state.currentTurnIndex === state.seatOrder.length - 1;
  if (nextFinalTriggered && isLastSeat) {
    return finishGame(
      { ...state, finalRoundTriggered: true },
      eventMessage,
    );
  }

  const nextIndex = (state.currentTurnIndex + 1) % state.seatOrder.length;
  const triggerNotice =
    !state.finalRoundTriggered && nextFinalTriggered
      ? ` · ${currentPlayer.info.nickname} đạt ${currentPlayer.points} điểm — VÒNG CUỐI!`
      : '';

  return {
    ...state,
    currentTurnIndex: nextIndex,
    pendingStep: null,
    finalRoundTriggered: nextFinalTriggered,
    lastEvent: `${eventMessage}${triggerNotice}`,
  };
}

function resolveNoblesOrAdvance(
  state: SplendorState,
  playerId: string,
  baseEvent: string,
): SplendorState {
  const player = state.players[playerId];
  const eligible = state.nobles.filter((n) => meetsNobleRequirement(player.bonuses, n));

  if (eligible.length === 1) {
    const noble = eligible[0];
    const updatedPlayer: SplendorPlayerState = {
      ...player,
      nobles: [...player.nobles, noble],
      points: player.points + noble.points,
    };
    const nextState: SplendorState = {
      ...state,
      nobles: state.nobles.filter((n) => n.id !== noble.id),
      players: { ...state.players, [playerId]: updatedPlayer },
    };
    return advanceTurn(
      nextState,
      `${baseEvent} · Quý tộc ${noble.name} ghé thăm (+${noble.points}đ)!`,
    );
  }

  if (eligible.length >= 2) {
    return {
      ...state,
      pendingStep: {
        type: 'choose_noble',
        playerId,
        nobleIds: eligible.map((n) => n.id),
      },
      lastEvent: `${baseEvent} · Chọn 1 Quý tộc ghé thăm (+3đ)!`,
    };
  }

  return advanceTurn(state, baseEvent);
}

export function createSplendorState(
  players: readonly PlayerInfo[],
  options?: { rng?: () => number },
): SplendorState {
  const rng = options?.rng ?? Math.random;
  const ordered = [...players].sort((a, b) => a.seatIndex - b.seatIndex);
  const seatOrder = ordered.map((p) => p.id);

  const gemsEach = initialGemsPerColor(ordered.length);
  const bank: TokenCounts = {
    white: gemsEach,
    blue: gemsEach,
    green: gemsEach,
    red: gemsEach,
    black: gemsEach,
    gold: 5,
  };

  const rawDecks = createSplendorDecks();
  const decks: Record<CardTier, SplendorCard[]> = {
    1: shuffleArray(rawDecks[1], rng),
    2: shuffleArray(rawDecks[2], rng),
    3: shuffleArray(rawDecks[3], rng),
  };

  const market: Record<CardTier, (SplendorCard | null)[]> = { 1: [], 2: [], 3: [] };
  for (const tier of [1, 2, 3] as const) {
    for (let i = 0; i < 4; i += 1) {
      const drawn = drawReplacement(decks[tier]);
      market[tier].push(drawn.card);
      decks[tier] = [...drawn.nextDeck];
    }
  }

  const nobles = shuffleArray(createOfficialNobles(), rng).slice(0, ordered.length + 1);
  const playerStates: Record<string, SplendorPlayerState> = {};
  for (const info of ordered) {
    playerStates[info.id] = {
      info,
      tokens: emptyTokenCounts(),
      bonuses: emptyGemCounts(),
      purchasedCards: [],
      reserved: [],
      nobles: [],
      points: 0,
    };
  }

  return {
    phase: 'playing',
    bank,
    decks,
    market,
    nobles,
    seatOrder,
    players: playerStates,
    currentTurnIndex: 0,
    pendingStep: null,
    finalRoundTriggered: false,
    lastEvent: `Ván Splendor bắt đầu! ${ordered[0].nickname} đi trước.`,
    result: null,
  };
}

export function applySplendorAction(
  state: SplendorState,
  playerId: string,
  action: SplendorAction,
): GameActionResult<SplendorState> {
  if (state.phase === 'finished') {
    return { nextState: state, error: 'Ván Splendor đã kết thúc.' };
  }

  const currentPlayerId = state.seatOrder[state.currentTurnIndex];
  if (playerId !== currentPlayerId) {
    return { nextState: state, error: 'Chưa đến lượt của bạn.' };
  }

  const player = state.players[playerId];
  if (!player) {
    return { nextState: state, error: 'Người chơi không hợp lệ.' };
  }

  // Pending Step 1: Discard excess tokens down to 10
  if (state.pendingStep?.type === 'discard_tokens') {
    if (action.type !== 'discard_tokens') {
      return {
        nextState: state,
        error: `Bạn đang giữ quá ${SPLENDOR_TOKEN_LIMIT} viên đá, hãy trả lại đúng ${state.pendingStep.excess} viên.`,
      };
    }

    const nextTokens: TokenCounts = { ...player.tokens };
    const nextBank: TokenCounts = { ...state.bank };
    let discarded = 0;

    for (const color of TOKEN_COLORS) {
      const amt = action.tokens[color] ?? 0;
      if (!Number.isInteger(amt) || amt < 0 || amt > nextTokens[color]) {
        return { nextState: state, error: `Số lượng đá trả lại không hợp lệ (${GEM_LABEL_VI[color]}).` };
      }
      nextTokens[color] -= amt;
      nextBank[color] += amt;
      discarded += amt;
    }

    if (discarded !== state.pendingStep.excess) {
      return {
        nextState: state,
        error: `Vui lòng trả lại đúng ${state.pendingStep.excess} viên đá.`,
      };
    }

    const nextState: SplendorState = {
      ...state,
      bank: nextBank,
      pendingStep: null,
      players: {
        ...state.players,
        [playerId]: { ...player, tokens: nextTokens },
      },
    };
    return {
      nextState: resolveNoblesOrAdvance(
        nextState,
        playerId,
        `${player.info.nickname} trả lại ${discarded} viên đá`,
      ),
    };
  }

  // Pending Step 2: Choose 1 Noble when >= 2 qualify
  if (state.pendingStep?.type === 'choose_noble') {
    if (action.type !== 'choose_noble') {
      return { nextState: state, error: 'Hãy chọn 1 Quý tộc ghé thăm trước khi hết lượt.' };
    }
    if (!state.pendingStep.nobleIds.includes(action.nobleId)) {
      return { nextState: state, error: 'Quý tộc được chọn không hợp lệ.' };
    }
    const noble = state.nobles.find((n) => n.id === action.nobleId);
    if (!noble) {
      return { nextState: state, error: 'Quý tộc không còn trên bàn.' };
    }
    const updatedPlayer: SplendorPlayerState = {
      ...player,
      nobles: [...player.nobles, noble],
      points: player.points + noble.points,
    };
    const nextState: SplendorState = {
      ...state,
      nobles: state.nobles.filter((n) => n.id !== noble.id),
      players: { ...state.players, [playerId]: updatedPlayer },
      pendingStep: null,
    };
    return {
      nextState: advanceTurn(
        nextState,
        `${player.info.nickname} chọn Quý tộc ${noble.name} (+${noble.points}đ)!`,
      ),
    };
  }

  // Normal Turn Actions
  if (action.type === 'take_tokens') {
    const valid = validateTakeTokens(state.bank, action.tokens);
    if (!valid.ok) {
      return { nextState: state, error: valid.error };
    }

    const nextBank: TokenCounts = { ...state.bank };
    const nextTokens: TokenCounts = { ...player.tokens };
    const summaryParts: string[] = [];

    for (const color of GEM_COLORS) {
      const amt = action.tokens[color] ?? 0;
      if (amt > 0) {
        nextBank[color] -= amt;
        nextTokens[color] += amt;
        summaryParts.push(`${amt} ${GEM_LABEL_VI[color]}`);
      }
    }

    const updatedState: SplendorState = {
      ...state,
      bank: nextBank,
      players: {
        ...state.players,
        [playerId]: { ...player, tokens: nextTokens },
      },
    };

    const excess = totalTokens(nextTokens) - SPLENDOR_TOKEN_LIMIT;
    if (excess > 0) {
      return {
        nextState: {
          ...updatedState,
          pendingStep: { type: 'discard_tokens', playerId, excess },
          lastEvent: `${player.info.nickname} lấy ${summaryParts.join(', ')} — cần trả lại ${excess} viên.`,
        },
      };
    }

    return {
      nextState: resolveNoblesOrAdvance(
        updatedState,
        playerId,
        `${player.info.nickname} lấy ${summaryParts.join(', ')}`,
      ),
    };
  }

  if (action.type === 'reserve_card') {
    if (player.reserved.length >= SPLENDOR_MAX_RESERVED) {
      return { nextState: state, error: 'Bạn chỉ được đặt cọc tối đa 3 thẻ cùng lúc.' };
    }

    const nextDecks = { ...state.decks };
    const nextMarket = {
      1: [...state.market[1]],
      2: [...state.market[2]],
      3: [...state.market[3]],
    };
    let reservedEntry: ReservedEntry;
    let eventDesc: string;

    if (action.source.kind === 'market') {
      let foundTier: CardTier | null = null;
      let foundIdx = -1;
      let foundCard: SplendorCard | null = null;

      for (const tier of [1, 2, 3] as const) {
        const cardIdx = nextMarket[tier].findIndex(
          (c) => c !== null && action.source.kind === 'market' && c.id === action.source.cardId,
        );
        if (cardIdx !== -1) {
          foundTier = tier;
          foundIdx = cardIdx;
          foundCard = nextMarket[tier][cardIdx];
          break;
        }
      }

      if (!foundTier || !foundCard) {
        return { nextState: state, error: 'Không tìm thấy thẻ cần đặt cọc trên bàn.' };
      }

      const drawn = drawReplacement(nextDecks[foundTier]);
      nextMarket[foundTier][foundIdx] = drawn.card;
      nextDecks[foundTier] = drawn.nextDeck;
      reservedEntry = { card: foundCard, publicFaceUp: true };
      eventDesc = `${player.info.nickname} đặt cọc 1 thẻ Cấp ${foundTier}`;
    } else {
      const tier = action.source.tier;
      const drawn = drawReplacement(nextDecks[tier]);
      if (!drawn.card) {
        return { nextState: state, error: `Chồng thẻ Cấp ${tier} đã hết.` };
      }
      nextDecks[tier] = drawn.nextDeck;
      reservedEntry = { card: drawn.card, publicFaceUp: false };
      eventDesc = `${player.info.nickname} rút úp đặt cọc 1 thẻ Cấp ${tier}`;
    }

    const nextBank: TokenCounts = { ...state.bank };
    const nextTokens: TokenCounts = { ...player.tokens };
    if (nextBank.gold > 0) {
      nextBank.gold -= 1;
      nextTokens.gold += 1;
      eventDesc += ' (+1 Vàng)';
    }

    const updatedState: SplendorState = {
      ...state,
      bank: nextBank,
      decks: nextDecks,
      market: nextMarket,
      players: {
        ...state.players,
        [playerId]: {
          ...player,
          tokens: nextTokens,
          reserved: [...player.reserved, reservedEntry],
        },
      },
    };

    const excess = totalTokens(nextTokens) - SPLENDOR_TOKEN_LIMIT;
    if (excess > 0) {
      return {
        nextState: {
          ...updatedState,
          pendingStep: { type: 'discard_tokens', playerId, excess },
          lastEvent: `${eventDesc} — cần trả lại ${excess} viên.`,
        },
      };
    }

    return {
      nextState: resolveNoblesOrAdvance(updatedState, playerId, eventDesc),
    };
  }

  if (action.type === 'buy_card') {
    const nextDecks = { ...state.decks };
    const nextMarket = {
      1: [...state.market[1]],
      2: [...state.market[2]],
      3: [...state.market[3]],
    };
    let nextReserved = player.reserved;
    let targetCard: SplendorCard | null = null;

    if (action.fromReserved) {
      const idx = player.reserved.findIndex((r) => r.card.id === action.cardId);
      if (idx === -1) {
        return { nextState: state, error: 'Bạn không giữ thẻ đặt cọc này.' };
      }
      targetCard = player.reserved[idx].card;
      nextReserved = player.reserved.filter((_, i) => i !== idx);
    } else {
      for (const tier of [1, 2, 3] as const) {
        const idx = nextMarket[tier].findIndex((c) => c?.id === action.cardId);
        if (idx !== -1) {
          targetCard = nextMarket[tier][idx];
          const drawn = drawReplacement(nextDecks[tier]);
          nextMarket[tier][idx] = drawn.card;
          nextDecks[tier] = drawn.nextDeck;
          break;
        }
      }
      if (!targetCard) {
        return { nextState: state, error: 'Không tìm thấy thẻ trên bàn.' };
      }
    }

    const { canAfford, payment } = computePayment(targetCard, player.tokens, player.bonuses);
    if (!canAfford) {
      return { nextState: state, error: 'Bạn chưa đủ đá quý để mua thẻ này.' };
    }

    const nextTokens: TokenCounts = { ...player.tokens };
    const nextBank: TokenCounts = { ...state.bank };
    for (const color of TOKEN_COLORS) {
      nextTokens[color] -= payment[color];
      nextBank[color] += payment[color];
    }

    const nextBonuses: GemCounts = {
      ...player.bonuses,
      [targetCard.bonus]: player.bonuses[targetCard.bonus] + 1,
    };

    const updatedPlayer: SplendorPlayerState = {
      ...player,
      tokens: nextTokens,
      bonuses: nextBonuses,
      purchasedCards: [...player.purchasedCards, targetCard],
      reserved: nextReserved,
      points: player.points + targetCard.points,
    };

    const updatedState: SplendorState = {
      ...state,
      bank: nextBank,
      decks: nextDecks,
      market: nextMarket,
      players: { ...state.players, [playerId]: updatedPlayer },
    };

    const ptsLabel = targetCard.points > 0 ? ` (+${targetCard.points}đ)` : '';
    return {
      nextState: resolveNoblesOrAdvance(
        updatedState,
        playerId,
        `${player.info.nickname} mua thẻ ${GEM_LABEL_VI[targetCard.bonus]} Cấp ${targetCard.tier}${ptsLabel}`,
      ),
    };
  }

  return { nextState: state, error: 'Hành động Splendor không hợp lệ.' };
}

export function getSplendorPlayerView(
  state: SplendorState,
  playerId: string,
): SplendorPlayerView {
  const players: SplendorPlayerPublic[] = state.seatOrder.map((id) => {
    const p = state.players[id];
    return {
      playerId: id,
      nickname: p.info.nickname,
      avatar: p.info.avatar,
      seatIndex: p.info.seatIndex,
      connected: p.info.connected,
      isBot: p.info.isBot,
      points: p.points,
      tokens: { ...p.tokens },
      bonuses: { ...p.bonuses },
      purchasedCount: p.purchasedCards.length,
      reservedCount: p.reserved.length,
      reservedPublicCards: p.reserved.filter((r) => r.publicFaceUp).map((r) => r.card),
      nobles: [...p.nobles],
    };
  });

  const me = state.players[playerId];
  return {
    phase: state.phase,
    bank: { ...state.bank },
    market: {
      1: [...state.market[1]],
      2: [...state.market[2]],
      3: [...state.market[3]],
    },
    deckCounts: {
      1: state.decks[1].length,
      2: state.decks[2].length,
      3: state.decks[3].length,
    },
    nobles: [...state.nobles],
    players,
    myReservedCards: me ? me.reserved.map((r) => r.card) : [],
    currentTurnId: state.phase === 'playing' ? state.seatOrder[state.currentTurnIndex] : null,
    pendingStep: state.pendingStep,
    finalRoundTriggered: state.finalRoundTriggered,
    lastEvent: state.lastEvent,
    result: state.result,
  };
}
