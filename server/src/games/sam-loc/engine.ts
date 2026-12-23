import {
  formatComboLabel,
  type Card,
  type GameActionResult,
  type PlayerInfo,
  type RoundResult,
  type SamLocAction,
  type SamLocOpponentView,
  type SamLocPhase,
  type SamLocPlayerView,
  type ScoreDeltaMap,
  type TrickState,
} from '@boardgame/shared';
import { dealHands, findSmallestCardOwner, sortCards } from './cards.js';
import {
  canBeat,
  detectInstantWin,
  findHighestLegalSingle,
  identifyCombo,
  isChop,
  isForbiddenTwoFinish,
} from './combo.js';
import {
  buildBaoSamSuccessResult,
  buildDenSamResult,
  buildInstantWinResult,
  buildNormalOrDenLangResult,
  scoreChat,
} from './scoring.js';

export const BAO_SAM_WINDOW_MS = 12_000;

export interface PendingChat {
  readonly offenderId: string;
  readonly chopperId: string;
  readonly count: number;
}

export interface SamLocState {
  readonly phase: SamLocPhase;
  readonly players: readonly PlayerInfo[];
  readonly seatOrder: readonly string[];
  readonly hands: Record<string, readonly Card[]>;
  readonly cardsPlayedCount: Record<string, number>;
  readonly isFirstRoundOfRoom: boolean;
  readonly openingPlayerId: string;
  readonly mustIncludeCardId: string | null;
  readonly baoSamDeadline: number | null;
  readonly baoSamResponses: Record<string, 'pending' | 'declared' | 'declined'>;
  readonly samDeclarerId: string | null;
  readonly currentTurnId: string | null;
  readonly currentTrick: TrickState | null;
  readonly passedPlayerIds: readonly string[];
  readonly baoOnePlayerIds: readonly string[];
  readonly failedToBlockBaoOneId: string | null;
  readonly pendingChat: PendingChat | null;
  readonly chatDeltas: ScoreDeltaMap;
  readonly lastEvent: string | null;
  readonly roundResult: RoundResult | null;
}

function mergeDeltaMaps(a: ScoreDeltaMap, b: ScoreDeltaMap): ScoreDeltaMap {
  const out: ScoreDeltaMap = { ...a };
  for (const [k, v] of Object.entries(b)) {
    out[k] = (out[k] ?? 0) + v;
  }
  return out;
}

function nextPlayerId(seatOrder: readonly string[], currentId: string): string {
  const idx = seatOrder.indexOf(currentId);
  return seatOrder[(idx + 1) % seatOrder.length];
}

function findNextActivePlayer(
  seatOrder: readonly string[],
  currentId: string,
  passedSet: Set<string>,
): string {
  let cursor = nextPlayerId(seatOrder, currentId);
  for (let i = 0; i < seatOrder.length; i += 1) {
    if (!passedSet.has(cursor)) return cursor;
    cursor = nextPlayerId(seatOrder, cursor);
  }
  return currentId;
}

function updatePlayerTotalScores(
  players: readonly PlayerInfo[],
  deltas: ScoreDeltaMap,
): PlayerInfo[] {
  return players.map((p) => ({
    ...p,
    totalScore: p.totalScore + (deltas[p.id] ?? 0),
  }));
}

function isPlayerKeeperOfBaoOne(state: SamLocState, playerId: string): boolean {
  if (state.phase !== 'playing') return false;
  if (state.samDeclarerId) return false;
  const nextId = nextPlayerId(state.seatOrder, playerId);
  if (!state.baoOnePlayerIds.includes(nextId)) return false;
  if (!state.currentTrick) return true;
  return state.currentTrick.combo.type === 'single';
}

function getMustBlockBaoOneCardId(state: SamLocState, playerId: string): string | null {
  if (!isPlayerKeeperOfBaoOne(state, playerId)) return null;
  const hand = state.hands[playerId] ?? [];
  const highest = findHighestLegalSingle(hand, state.currentTrick?.combo ?? null);
  return highest?.id ?? null;
}

function settlePendingChat(
  state: SamLocState,
  betMultiplier: number,
): { pendingChat: null; chatDeltas: ScoreDeltaMap; settledDeltas: ScoreDeltaMap } {
  if (!state.pendingChat) {
    return { pendingChat: null, chatDeltas: state.chatDeltas, settledDeltas: {} };
  }
  const settled = scoreChat(
    state.pendingChat.offenderId,
    state.pendingChat.chopperId,
    state.pendingChat.count,
    betMultiplier,
  );
  return {
    pendingChat: null,
    chatDeltas: mergeDeltaMaps(state.chatDeltas, settled),
    settledDeltas: settled,
  };
}

export function createSamLocState(
  players: readonly PlayerInfo[],
  betMultiplier: number,
  options?: {
    previousWinnerId?: string;
    rng?: () => number;
    now?: number;
    predealtHands?: Record<string, Card[]>;
  },
): SamLocState {
  const orderedPlayers = [...players].sort((a, b) => a.seatIndex - b.seatIndex);
  const seatOrder = orderedPlayers.map((p) => p.id);
  const hands = options?.predealtHands
    ? Object.fromEntries(
        Object.entries(options.predealtHands).map(([id, cards]) => [id, sortCards(cards)]),
      )
    : dealHands(seatOrder, options?.rng);

  const cardsPlayedCount: Record<string, number> = {};
  const baoSamResponses: Record<string, 'pending' | 'declared' | 'declined'> = {};
  const chatDeltas: ScoreDeltaMap = {};
  for (const id of seatOrder) {
    cardsPlayedCount[id] = 0;
    baoSamResponses[id] = 'pending';
    chatDeltas[id] = 0;
  }

  // Check Ăn trắng immediately after dealing (strict priority order)
  let bestInstant: { playerId: string; priority: number; label: string } | null = null;
  for (const id of seatOrder) {
    const win = detectInstantWin(hands[id]);
    if (win && (!bestInstant || win.priority > bestInstant.priority)) {
      bestInstant = { playerId: id, priority: win.priority, label: win.label };
    }
  }

  const prevWinnerValid =
    options?.previousWinnerId && seatOrder.includes(options.previousWinnerId);
  const isFirstRoundOfRoom = !prevWinnerValid;
  const smallest = findSmallestCardOwner(hands);
  const openingPlayerId = isFirstRoundOfRoom ? smallest.playerId : options!.previousWinnerId!;
  const mustIncludeCardId = isFirstRoundOfRoom ? smallest.card.id : null;

  if (bestInstant) {
    const { deltas, result } = buildInstantWinResult(
      orderedPlayers,
      hands,
      bestInstant.playerId,
      bestInstant.label,
      betMultiplier,
      chatDeltas,
    );
    return {
      phase: 'finished',
      players: updatePlayerTotalScores(orderedPlayers, deltas),
      seatOrder,
      hands,
      cardsPlayedCount,
      isFirstRoundOfRoom,
      openingPlayerId,
      mustIncludeCardId: null,
      baoSamDeadline: null,
      baoSamResponses,
      samDeclarerId: null,
      currentTurnId: null,
      currentTrick: null,
      passedPlayerIds: [],
      baoOnePlayerIds: [],
      failedToBlockBaoOneId: null,
      pendingChat: null,
      chatDeltas,
      lastEvent: result.summary,
      roundResult: result,
    };
  }

  const now = options?.now ?? Date.now();
  return {
    phase: 'bao_sam',
    players: orderedPlayers,
    seatOrder,
    hands,
    cardsPlayedCount,
    isFirstRoundOfRoom,
    openingPlayerId,
    mustIncludeCardId,
    baoSamDeadline: now + BAO_SAM_WINDOW_MS,
    baoSamResponses,
    samDeclarerId: null,
    currentTurnId: openingPlayerId,
    currentTrick: null,
    passedPlayerIds: [],
    baoOnePlayerIds: [],
    failedToBlockBaoOneId: null,
    pendingChat: null,
    chatDeltas,
    lastEvent: 'Pha Báo Sâm (Xin làng): chọn Báo Sâm hoặc Không báo!',
    roundResult: null,
  };
}

export function applySamLocAction(
  state: SamLocState,
  playerId: string,
  action: SamLocAction,
  betMultiplier: number,
): GameActionResult<SamLocState> {
  if (state.phase === 'finished') {
    return { nextState: state, error: 'Ván đấu đã kết thúc.' };
  }

  // Handle Báo Sâm timeout (server internal event)
  if (action.type === 'bao_sam_timeout') {
    if (state.phase !== 'bao_sam') {
      return { nextState: state };
    }
    const nextResponses = { ...state.baoSamResponses };
    for (const id of state.seatOrder) {
      if (nextResponses[id] === 'pending') nextResponses[id] = 'declined';
    }
    const opener = state.players.find((p) => p.id === state.openingPlayerId)!;
    return {
      nextState: {
        ...state,
        phase: 'playing',
        baoSamDeadline: null,
        baoSamResponses: nextResponses,
        currentTurnId: state.openingPlayerId,
        lastEvent: `Hết giờ Báo Sâm — ${opener.nickname} đi trước!`,
      },
    };
  }

  // Handle Báo Sâm player response
  if (action.type === 'bao_sam') {
    if (state.phase !== 'bao_sam') {
      return { nextState: state, error: 'Đã qua pha Báo Sâm.' };
    }
    if (!state.seatOrder.includes(playerId)) {
      return { nextState: state, error: 'Người chơi không hợp lệ.' };
    }

    const player = state.players.find((p) => p.id === playerId)!;
    if (action.declare) {
      const nextResponses = { ...state.baoSamResponses };
      for (const id of state.seatOrder) {
        if (id === playerId) nextResponses[id] = 'declared';
        else if (nextResponses[id] === 'pending') nextResponses[id] = 'declined';
      }
      return {
        nextState: {
          ...state,
          phase: 'playing',
          baoSamDeadline: null,
          baoSamResponses: nextResponses,
          samDeclarerId: playerId,
          currentTurnId: playerId,
          mustIncludeCardId: null, // Báo Sâm được ưu tiên đánh tự do lượt đầu
          lastEvent: `${player.nickname} đã Báo Sâm (Xin làng)!`,
        },
      };
    }

    const nextResponses = { ...state.baoSamResponses, [playerId]: 'declined' as const };
    const allDeclined = state.seatOrder.every((id) => nextResponses[id] === 'declined');
    if (allDeclined) {
      const opener = state.players.find((p) => p.id === state.openingPlayerId)!;
      return {
        nextState: {
          ...state,
          phase: 'playing',
          baoSamDeadline: null,
          baoSamResponses: nextResponses,
          currentTurnId: state.openingPlayerId,
          lastEvent: `Không ai Báo Sâm — ${opener.nickname} đi trước!`,
        },
      };
    }

    return {
      nextState: {
        ...state,
        baoSamResponses: nextResponses,
      },
    };
  }

  if (state.phase !== 'playing') {
    return { nextState: state, error: 'Chưa đến pha đánh bài.' };
  }

  if (state.currentTurnId !== playerId) {
    return { nextState: state, error: 'Chưa đến lượt của bạn.' };
  }

  const player = state.players.find((p) => p.id === playerId)!;
  const hand = state.hands[playerId] ?? [];

  if (action.type === 'pass') {
    const onlyTwosLeft = hand.length > 0 && hand.every((c) => c.rank === 15);
    if (!state.currentTrick && !onlyTwosLeft) {
      return { nextState: state, error: 'Bạn đang cầm cái, bắt buộc phải đánh bài!' };
    }

    // If holding only 2s on a free turn, pass the lead to the next player so the game never deadlocks
    if (!state.currentTrick) {
      const nextTurn = findNextActivePlayer(state.seatOrder, playerId, new Set());
      const nextPlayer = state.players.find((p) => p.id === nextTurn)!;
      return {
        nextState: {
          ...state,
          currentTurnId: nextTurn,
          passedPlayerIds: [],
          lastEvent: `${player.nickname} chỉ còn 2 — cấm về 2, nhường lượt cho ${nextPlayer.nickname}!`,
        },
      };
    }

    // Track keeper failing to block Báo 1
    let failedKeeper = state.failedToBlockBaoOneId;
    const mustBlockId = getMustBlockBaoOneCardId(state, playerId);
    if (mustBlockId) {
      failedKeeper = playerId;
    }

    const passedSet = new Set(state.passedPlayerIds);
    passedSet.add(playerId);

    // Check if trick resets (everyone except trick owner has passed)
    const activeOthers = state.seatOrder.filter(
      (id) => id !== state.currentTrick!.ownerId && !passedSet.has(id),
    );
    if (activeOthers.length === 0) {
      const settled = settlePendingChat(state, betMultiplier);
      const nextTurn = state.currentTrick.ownerId;
      const nextPlayer = state.players.find((p) => p.id === nextTurn)!;
      const settledEvent =
        Object.keys(settled.settledDeltas).length > 0
          ? `Vòng mới — chốt chặt! ${nextPlayer.nickname} đi trước.`
          : `Mọi người bỏ lượt — ${nextPlayer.nickname} ra bài mới!`;

      // Preserve failedKeeper when the trick resets directly to a Báo 1 player
      const keepFailedKeeper = state.baoOnePlayerIds.includes(nextTurn) ? failedKeeper : null;

      return {
        nextState: {
          ...state,
          players: updatePlayerTotalScores(state.players, settled.settledDeltas),
          currentTrick: null,
          passedPlayerIds: [],
          currentTurnId: nextTurn,
          pendingChat: settled.pendingChat,
          chatDeltas: settled.chatDeltas,
          failedToBlockBaoOneId: keepFailedKeeper,
          lastEvent: settledEvent,
        },
        scoreDeltas:
          Object.keys(settled.settledDeltas).length > 0 ? settled.settledDeltas : undefined,
      };
    }

    const nextTurn = findNextActivePlayer(state.seatOrder, playerId, passedSet);
    return {
      nextState: {
        ...state,
        passedPlayerIds: [...passedSet],
        currentTurnId: nextTurn,
        failedToBlockBaoOneId: failedKeeper,
        lastEvent: `${player.nickname} bỏ lượt`,
      },
    };
  }

  // Handle play cards
  const uniqueIds = new Set(action.cardIds);
  if (uniqueIds.size !== action.cardIds.length || action.cardIds.length === 0) {
    return { nextState: state, error: 'Lựa chọn lá bài không hợp lệ.' };
  }

  const handMap = new Map(hand.map((c) => [c.id, c]));
  const selectedCards: Card[] = [];
  for (const id of action.cardIds) {
    const card = handMap.get(id);
    if (!card) {
      return { nextState: state, error: 'Bạn không giữ lá bài đã chọn.' };
    }
    selectedCards.push(card);
  }

  const combo = identifyCombo(selectedCards);
  if (!combo) {
    return { nextState: state, error: 'Bộ bài không hợp lệ (chỉ đánh Rác, Đôi, Sám, Sảnh >= 3 hoặc Tứ quý).' };
  }

  if (state.mustIncludeCardId && !uniqueIds.has(state.mustIncludeCardId)) {
    return { nextState: state, error: 'Lượt mở màn ván đầu phải có lá nhỏ nhất trên bàn!' };
  }

  if (state.currentTrick && !canBeat(combo, state.currentTrick.combo)) {
    return { nextState: state, error: 'Bộ bài bạn chọn không chặn được bài trên bàn.' };
  }

  if (isForbiddenTwoFinish(combo, hand.length)) {
    return { nextState: state, error: 'Không thể về bằng 2 (Thối 2).' };
  }

  // Track Báo 1 keeper violation before updating hand
  let nextFailedKeeper = state.failedToBlockBaoOneId;
  const mustBlockId = getMustBlockBaoOneCardId(state, playerId);
  if (mustBlockId && combo.type === 'single') {
    if (combo.cards[0].id !== mustBlockId) {
      nextFailedKeeper = playerId;
    } else {
      nextFailedKeeper = null;
    }
  } else if (combo.type !== 'single' && state.currentTrick === null) {
    nextFailedKeeper = null;
  }

  // Check if this play blocks a Báo Sâm declarer => Đền Sâm immediately!
  if (state.samDeclarerId && playerId !== state.samDeclarerId) {
    const nextHands: Record<string, readonly Card[]> = {
      ...state.hands,
      [playerId]: hand.filter((c) => !uniqueIds.has(c.id)),
    };
    const nextPlayed = {
      ...state.cardsPlayedCount,
      [playerId]: (state.cardsPlayedCount[playerId] ?? 0) + combo.cards.length,
    };
    const settled = settlePendingChat(state, betMultiplier);
    const { deltas, result } = buildDenSamResult(
      state.players,
      nextHands,
      state.samDeclarerId,
      playerId,
      betMultiplier,
      settled.chatDeltas,
    );
    const totalImmediate = mergeDeltaMaps(settled.settledDeltas, deltas);

    return {
      nextState: {
        ...state,
        phase: 'finished',
        players: updatePlayerTotalScores(state.players, totalImmediate),
        hands: nextHands,
        cardsPlayedCount: nextPlayed,
        currentTrick: { ownerId: playerId, ownerName: player.nickname, combo },
        currentTurnId: null,
        pendingChat: null,
        chatDeltas: settled.chatDeltas,
        lastEvent: result.summary,
        roundResult: result,
      },
      scoreDeltas: totalImmediate,
      roundFinished: true,
      winnerId: playerId,
    };
  }

  // Track chặt / chặt chồng
  let nextPendingChat = state.pendingChat;
  let eventMessage = `${player.nickname} đánh ${formatComboLabel(combo)}`;
  if (state.currentTrick && isChop(combo, state.currentTrick.combo)) {
    const prevCount =
      state.pendingChat && state.pendingChat.chopperId === state.currentTrick.ownerId
        ? state.pendingChat.count
        : 0;
    nextPendingChat = {
      offenderId: state.currentTrick.ownerId,
      chopperId: playerId,
      count: prevCount + 1,
    };
    eventMessage =
      prevCount > 0
        ? `Chặt chồng! ${player.nickname} chặt ${state.currentTrick.ownerName} (x${prevCount + 1})!`
        : `${player.nickname} chặt ${formatComboLabel(state.currentTrick.combo)} của ${state.currentTrick.ownerName}!`;
  }

  const remainingHand = hand.filter((c) => !uniqueIds.has(c.id));
  const nextHands: Record<string, readonly Card[]> = {
    ...state.hands,
    [playerId]: remainingHand,
  };
  const nextPlayed = {
    ...state.cardsPlayedCount,
    [playerId]: (state.cardsPlayedCount[playerId] ?? 0) + combo.cards.length,
  };

  // Update Báo 1 flag
  const nextBaoOne = new Set(state.baoOnePlayerIds);
  if (remainingHand.length === 1) {
    nextBaoOne.add(playerId);
    eventMessage = `${player.nickname} BÁO 1!`;
  } else {
    nextBaoOne.delete(playerId);
  }

  // Check winning move
  if (remainingHand.length === 0) {
    const settled = settlePendingChat(
      { ...state, pendingChat: nextPendingChat },
      betMultiplier,
    );
    const { deltas, result } = state.samDeclarerId === playerId
      ? buildBaoSamSuccessResult(
          state.players,
          nextHands,
          playerId,
          betMultiplier,
          settled.chatDeltas,
        )
      : buildNormalOrDenLangResult(
          state.players,
          nextHands,
          nextPlayed,
          playerId,
          betMultiplier,
          settled.chatDeltas,
          nextFailedKeeper && nextFailedKeeper !== playerId ? nextFailedKeeper : undefined,
        );

    const totalImmediate = mergeDeltaMaps(settled.settledDeltas, deltas);

    return {
      nextState: {
        ...state,
        phase: 'finished',
        players: updatePlayerTotalScores(state.players, totalImmediate),
        hands: nextHands,
        cardsPlayedCount: nextPlayed,
        mustIncludeCardId: null,
        currentTrick: { ownerId: playerId, ownerName: player.nickname, combo },
        currentTurnId: null,
        baoOnePlayerIds: [...nextBaoOne],
        pendingChat: null,
        chatDeltas: settled.chatDeltas,
        lastEvent: result.summary,
        roundResult: result,
      },
      scoreDeltas: totalImmediate,
      roundFinished: true,
      winnerId: playerId,
    };
  }

  // Advance turn
  const passedSet = new Set(state.passedPlayerIds);
  passedSet.delete(playerId);
  const nextTurn = findNextActivePlayer(state.seatOrder, playerId, passedSet);

  // If clearing a failed keeper flag when someone else (not the Báo 1 player) takes over
  if (
    nextFailedKeeper &&
    nextFailedKeeper !== playerId &&
    !state.baoOnePlayerIds.includes(playerId)
  ) {
    nextFailedKeeper = null;
  }

  return {
    nextState: {
      ...state,
      hands: nextHands,
      cardsPlayedCount: nextPlayed,
      mustIncludeCardId: null,
      currentTrick: { ownerId: playerId, ownerName: player.nickname, combo },
      passedPlayerIds: [...passedSet],
      baoOnePlayerIds: [...nextBaoOne],
      currentTurnId: nextTurn,
      pendingChat: nextPendingChat,
      failedToBlockBaoOneId: nextFailedKeeper,
      lastEvent: eventMessage,
    },
  };
}

export function getSamLocPlayerView(state: SamLocState, playerId: string): SamLocPlayerView {
  const myIndex = state.seatOrder.indexOf(playerId);
  const orderedOpponentIds: string[] = [];
  if (myIndex !== -1) {
    for (let i = 1; i < state.seatOrder.length; i += 1) {
      orderedOpponentIds.push(state.seatOrder[(myIndex + i) % state.seatOrder.length]);
    }
  }

  const opponents: SamLocOpponentView[] = orderedOpponentIds.map((id) => {
    const info = state.players.find((p) => p.id === id)!;
    return {
      playerId: id,
      nickname: info.nickname,
      avatar: info.avatar,
      seatIndex: info.seatIndex,
      connected: info.connected,
      isBot: info.isBot,
      totalScore: info.totalScore,
      cardCount: state.hands[id]?.length ?? 0,
      hasPassed: state.passedPlayerIds.includes(id),
      isBaoOne: state.baoOnePlayerIds.includes(id),
      isSamDeclarer: state.samDeclarerId === id,
      baoSamResponse: state.baoSamResponses[id] ?? 'pending',
    };
  });

  const mustBlockBaoOneCardId =
    state.currentTurnId === playerId ? getMustBlockBaoOneCardId(state, playerId) : null;

  return {
    phase: state.phase,
    isFirstRoundOfRoom: state.isFirstRoundOfRoom,
    mustIncludeCardId: state.currentTurnId === playerId ? state.mustIncludeCardId : null,
    myHand: state.hands[playerId] ?? [],
    opponents,
    baoSamDeadline: state.baoSamDeadline,
    myBaoSamResponse: state.baoSamResponses[playerId] ?? 'pending',
    samDeclarerId: state.samDeclarerId,
    currentTurnId: state.currentTurnId,
    currentTrick: state.currentTrick,
    passedPlayerIds: state.passedPlayerIds,
    baoOnePlayerIds: state.baoOnePlayerIds,
    mustBlockBaoOneCardId,
    lastEvent: state.lastEvent,
    roundResult: state.roundResult,
  };
}
