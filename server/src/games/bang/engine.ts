import {
  BANG_CARD_INFO,
  BANG_CHARACTERS,
  BANG_ROLE_LABEL_VI,
  BANG_SUIT_SYMBOL,
  formatBangRank,
  type BangAction,
  type BangCard,
  type BangCardName,
  type BangCharacterId,
  type BangPendingView,
  type BangPlayerPublic,
  type BangPlayerView,
  type BangResult,
  type BangRole,
  type GameActionResult,
  type PlayerInfo,
} from '@boardgame/shared';
import { createBangDeck, ROLES_BY_COUNT, shuffleArray } from './deck.js';

export const BANG_RESPONSE_TIMEOUT_MS = 30_000;
export const BANG_CHARACTER_SELECT_TIMEOUT_MS = 30_000;
const MAX_LOG_ENTRIES = 12;

export interface BangPlayerState {
  readonly info: PlayerInfo;
  readonly role: BangRole;
  character: BangCharacterId;
  life: number;
  maxLife: number;
  alive: boolean;
  hand: BangCard[];
  inPlay: BangCard[];
}

export type BangPendingInternal =
  | {
      kind: 'bang';
      attackerId: string;
      targets: string[];
      missedRequired: number;
      missedSoFar: number;
      barrelChecked: boolean;
      deadline: number;
    }
  | {
      kind: 'indians';
      attackerId: string;
      targets: string[];
      deadline: number;
    }
  | {
      kind: 'duel';
      attackerId: string;
      targetId: string;
      responderId: string;
      deadline: number;
    }
  | {
      kind: 'general_store';
      cards: BangCard[];
      order: string[];
      deadline: number;
    }
  | {
      kind: 'kit_carlson';
      playerId: string;
      cards: BangCard[];
    };

export interface BangState {
  phase: 'character_select' | 'playing' | 'finished';
  seatOrder: string[];
  players: Record<string, BangPlayerState>;
  deck: BangCard[];
  discard: BangCard[];
  currentTurnId: string | null;
  turnStage: 'draw' | 'play';
  bangsPlayedThisTurn: number;
  characterChoices: Record<string, readonly [BangCharacterId, BangCharacterId]> | null;
  chosenCharacters: Record<string, BangCharacterId | null> | null;
  characterSelectDeadline: number | null;
  pending: BangPendingInternal | null;
  attacksOnSheriff: Record<string, number>;
  log: string[];
  lastEvent: string | null;
  result: BangResult | null;
}

export interface CreateBangOptions {
  rng?: () => number;
  now?: () => number;
  roleOverrides?: Record<string, BangRole>;
  characterOverrides?: Record<string, BangCharacterId>;
  skipCharacterSelect?: boolean;
}

export interface ApplyBangOptions {
  rng?: () => number;
  now?: () => number;
}

const ALL_CHARACTER_IDS = Object.keys(BANG_CHARACTERS) as BangCharacterId[];

function cardShortLabel(card: BangCard): string {
  return `${BANG_CARD_INFO[card.name].label} ${formatBangRank(card.rank)}${BANG_SUIT_SYMBOL[card.suit]}`;
}

function pushLog(state: BangState, message: string): void {
  state.lastEvent = message;
  state.log.push(message);
  if (state.log.length > MAX_LOG_ENTRIES) {
    state.log = state.log.slice(state.log.length - MAX_LOG_ENTRIES);
  }
}

function clonePending(pending: BangPendingInternal | null): BangPendingInternal | null {
  if (!pending) return null;
  switch (pending.kind) {
    case 'bang':
      return { ...pending, targets: [...pending.targets] };
    case 'indians':
      return { ...pending, targets: [...pending.targets] };
    case 'duel':
      return { ...pending };
    case 'general_store':
      return { ...pending, cards: [...pending.cards], order: [...pending.order] };
    case 'kit_carlson':
      return { ...pending, cards: [...pending.cards] };
  }
}

function cloneState(state: BangState): BangState {
  const players: Record<string, BangPlayerState> = {};
  for (const id of state.seatOrder) {
    const p = state.players[id];
    players[id] = {
      ...p,
      hand: [...p.hand],
      inPlay: [...p.inPlay],
    };
  }
  return {
    phase: state.phase,
    seatOrder: [...state.seatOrder],
    players,
    deck: [...state.deck],
    discard: [...state.discard],
    currentTurnId: state.currentTurnId,
    turnStage: state.turnStage,
    bangsPlayedThisTurn: state.bangsPlayedThisTurn,
    characterChoices: state.characterChoices
      ? Object.fromEntries(
          Object.entries(state.characterChoices).map(([k, v]) => [k, [v[0], v[1]] as const]),
        )
      : null,
    chosenCharacters: state.chosenCharacters ? { ...state.chosenCharacters } : null,
    characterSelectDeadline: state.characterSelectDeadline,
    pending: clonePending(state.pending),
    attacksOnSheriff: { ...state.attacksOnSheriff },
    log: [...state.log],
    lastEvent: state.lastEvent,
    result: state.result ? { ...state.result, winnerIds: [...state.result.winnerIds] } : null,
  };
}

function aliveSeatOrder(state: BangState): string[] {
  return state.seatOrder.filter((id) => state.players[id]?.alive);
}

function countAlive(state: BangState): number {
  let n = 0;
  for (const id of state.seatOrder) {
    if (state.players[id]?.alive) n += 1;
  }
  return n;
}

function nextAliveId(state: BangState, fromId: string): string {
  const idx = state.seatOrder.indexOf(fromId);
  if (idx === -1) return fromId;
  for (let step = 1; step <= state.seatOrder.length; step += 1) {
    const candidate = state.seatOrder[(idx + step) % state.seatOrder.length];
    if (state.players[candidate]?.alive) return candidate;
  }
  return fromId;
}

function othersInSeatOrder(state: BangState, startAfterId: string): string[] {
  const idx = state.seatOrder.indexOf(startAfterId);
  if (idx === -1) return [];
  const out: string[] = [];
  for (let step = 1; step < state.seatOrder.length; step += 1) {
    const id = state.seatOrder[(idx + step) % state.seatOrder.length];
    if (state.players[id]?.alive) out.push(id);
  }
  return out;
}

function hasCardInPlay(player: BangPlayerState, name: BangCardName): boolean {
  return player.inPlay.some((c) => c.name === name);
}

export function weaponRange(state: BangState, playerId: string): number {
  const player = state.players[playerId];
  if (!player) return 1;
  for (const card of player.inPlay) {
    const info = BANG_CARD_INFO[card.name];
    if (info.kind === 'weapon' && info.range !== undefined) {
      return info.range;
    }
  }
  return 1;
}

export function computeDistance(state: BangState, fromId: string, toId: string): number {
  if (fromId === toId) return 0;
  const from = state.players[fromId];
  const to = state.players[toId];
  if (!from || !to || !from.alive || !to.alive) return Infinity;

  const alive = aliveSeatOrder(state);
  const i = alive.indexOf(fromId);
  const j = alive.indexOf(toId);
  if (i === -1 || j === -1) return Infinity;

  const diff = Math.abs(i - j);
  let dist = Math.min(diff, alive.length - diff);

  if (hasCardInPlay(to, 'mustang') || to.character === 'paul_regret') {
    dist += 1;
  }
  if (hasCardInPlay(from, 'scope') || from.character === 'rose_doolan') {
    dist -= 1;
  }

  return Math.max(1, dist);
}

function hasUnlimitedBang(player: BangPlayerState): boolean {
  return player.character === 'willy_the_kid' || hasCardInPlay(player, 'volcanic');
}

function drawFromDeck(state: BangState, count: number, rng: () => number): BangCard[] {
  const drawn: BangCard[] = [];
  for (let i = 0; i < count; i += 1) {
    if (state.deck.length === 0) {
      if (state.discard.length === 0) break;
      state.deck = shuffleArray(state.discard, rng);
      state.discard = [];
    }
    const card = state.deck.shift();
    if (!card) break;
    drawn.push(card);
  }
  return drawn;
}

function flipCheck(
  state: BangState,
  playerId: string,
  predicate: (card: BangCard) => boolean,
  rng: () => number,
  label: string,
): boolean {
  const player = state.players[playerId];
  if (!player) return false;
  const flips = player.character === 'lucky_duke' ? 2 : 1;
  const cards = drawFromDeck(state, flips, rng);
  if (cards.length === 0) return false;

  for (const c of cards) {
    state.discard.push(c);
  }

  const matched = cards.some(predicate);
  const shown = cards.map(cardShortLabel).join(', ');
  pushLog(
    state,
    `${player.info.nickname} lật ${label} (${shown}) → ${matched ? 'THÀNH CÔNG' : 'THẤT BẠI'}.`,
  );
  return matched;
}

function isBangLike(card: BangCard, player: BangPlayerState): boolean {
  return card.name === 'bang' || (player.character === 'calamity_janet' && card.name === 'missed');
}

function isMissedLike(card: BangCard, player: BangPlayerState): boolean {
  return card.name === 'missed' || (player.character === 'calamity_janet' && card.name === 'bang');
}

function autoDiscardPriority(name: BangCardName): number {
  switch (name) {
    case 'dynamite':
      return 1;
    case 'saloon':
      return 2;
    case 'volcanic':
      return 3;
    case 'schofield':
      return 4;
    case 'remington':
      return 5;
    case 'rev_carabine':
      return 6;
    case 'winchester':
      return 7;
    case 'scope':
      return 8;
    case 'jail':
      return 9;
    case 'general_store':
      return 10;
    case 'indians':
      return 11;
    case 'duel':
      return 12;
    case 'cat_balou':
      return 13;
    case 'panic':
      return 14;
    case 'gatling':
      return 15;
    case 'stagecoach':
      return 16;
    case 'wells_fargo':
      return 17;
    case 'mustang':
      return 18;
    case 'barrel':
      return 19;
    case 'bang':
      return 20;
    case 'missed':
      return 21;
    case 'beer':
      return 22;
  }
}

function pickLowestIndices(hand: readonly BangCard[], count: number): number[] {
  return hand
    .map((card, idx) => ({ idx, score: autoDiscardPriority(card.name) }))
    .sort((a, b) => a.score - b.score)
    .slice(0, count)
    .map((e) => e.idx);
}

function recordSheriffAttack(state: BangState, attackerId: string, targetId: string): void {
  const target = state.players[targetId];
  if (target && target.role === 'sheriff' && attackerId !== targetId) {
    state.attacksOnSheriff[attackerId] = (state.attacksOnSheriff[attackerId] ?? 0) + 1;
  }
}

function checkWinCondition(state: BangState): boolean {
  if (state.phase === 'finished') return true;

  const all = state.seatOrder.map((id) => state.players[id]);
  const sheriff = all.find((p) => p.role === 'sheriff');
  const alivePlayers = all.filter((p) => p.alive);

  // Case 1: Sheriff is dead
  if (!sheriff || !sheriff.alive) {
    if (alivePlayers.length === 1 && alivePlayers[0].role === 'renegade') {
      const winner = alivePlayers[0];
      state.phase = 'finished';
      state.pending = null;
      state.result = {
        winnerTeam: 'renegade',
        winnerIds: [winner.info.id],
        summary: `Renegade ${winner.info.nickname} là người sống sót cuối cùng và giành chiến thắng!`,
      };
      pushLog(state, state.result.summary);
      return true;
    }
    const outlawIds = all.filter((p) => p.role === 'outlaw').map((p) => p.info.id);
    state.phase = 'finished';
    state.pending = null;
    state.result = {
      winnerTeam: 'outlaws',
      winnerIds: outlawIds,
      summary: 'Sheriff đã bị hạ! Phe Outlaw giành chiến thắng!',
    };
    pushLog(state, state.result.summary);
    return true;
  }

  // Case 2: All outlaws and renegades are dead
  const threatsAlive = alivePlayers.some((p) => p.role === 'outlaw' || p.role === 'renegade');
  if (!threatsAlive) {
    const lawIds = all
      .filter((p) => p.role === 'sheriff' || p.role === 'deputy')
      .map((p) => p.info.id);
    state.phase = 'finished';
    state.pending = null;
    state.result = {
      winnerTeam: 'law',
      winnerIds: lawIds,
      summary: 'Toàn bộ Outlaw & Renegade đã bị loại! Phe Sheriff giành chiến thắng!',
    };
    pushLog(state, state.result.summary);
    return true;
  }

  return false;
}

function removeFromPendingQueues(state: BangState, victimId: string): void {
  const p = state.pending;
  if (!p) return;
  if (p.kind === 'bang' || p.kind === 'indians') {
    const wasFirst = p.targets[0] === victimId;
    p.targets = p.targets.filter((id) => id !== victimId);
    if (p.kind === 'bang' && wasFirst) {
      p.missedSoFar = 0;
      p.barrelChecked = false;
    }
  } else if (p.kind === 'general_store') {
    p.order = p.order.filter((id) => id !== victimId);
  }
}

function eliminatePlayer(
  state: BangState,
  victimId: string,
  sourceId: string | null,
  rng: () => number,
): void {
  const victim = state.players[victimId];
  if (!victim || !victim.alive) return;

  victim.alive = false;
  victim.life = 0;
  pushLog(
    state,
    `💀 ${victim.info.nickname} (${BANG_ROLE_LABEL_VI[victim.role]}) đã bị loại!`,
  );

  // Check if game ended immediately (e.g. Sheriff died or last threat died)
  if (checkWinCondition(state)) {
    return;
  }

  // Transfer victim's cards to alive Vulture Sam, else discard
  const loot = [...victim.hand, ...victim.inPlay];
  victim.hand = [];
  victim.inPlay = [];

  const vultureSam = state.seatOrder
    .map((id) => state.players[id])
    .find((p) => p.alive && p.character === 'vulture_sam' && p.info.id !== victimId);

  if (vultureSam && loot.length > 0) {
    vultureSam.hand.push(...loot);
    pushLog(
      state,
      `${vultureSam.info.nickname} (Vulture Sam) nhặt ${loot.length} lá từ ${victim.info.nickname}.`,
    );
  } else {
    state.discard.push(...loot);
  }

  // Outlaw bounty / Sheriff-killed-Deputy penalty
  if (sourceId && sourceId !== victimId) {
    const source = state.players[sourceId];
    if (source && source.alive) {
      if (victim.role === 'outlaw') {
        const reward = drawFromDeck(state, 3, rng);
        source.hand.push(...reward);
        if (reward.length > 0) {
          pushLog(
            state,
            `${source.info.nickname} hạ Outlaw và được rút thưởng ${reward.length} lá!`,
          );
        }
      } else if (victim.role === 'deputy' && source.role === 'sheriff') {
        const dropped = source.hand.length + source.inPlay.length;
        state.discard.push(...source.hand, ...source.inPlay);
        source.hand = [];
        source.inPlay = [];
        pushLog(
          state,
          `⚠️ Sheriff ${source.info.nickname} bắn nhầm Deputy — mất toàn bộ ${dropped} lá!`,
        );
      }
    }
  }

  removeFromPendingQueues(state, victimId);
}

function dealDamage(
  state: BangState,
  targetId: string,
  amount: number,
  sourceId: string | null,
  rng: () => number,
): void {
  const target = state.players[targetId];
  if (!target || !target.alive || amount <= 0 || state.phase === 'finished') return;

  target.life -= amount;
  pushLog(state, `${target.info.nickname} mất ${amount} máu (còn ${Math.max(0, target.life)}/${target.maxLife}).`);

  // Auto-save when dying
  if (target.life <= 0) {
    if (countAlive(state) > 2) {
      while (target.life <= 0) {
        const beerIdx = target.hand.findIndex((c) => c.name === 'beer');
        if (beerIdx === -1) break;
        const [beer] = target.hand.splice(beerIdx, 1);
        state.discard.push(beer);
        target.life += 1;
        pushLog(state, `🍺 ${target.info.nickname} tự dùng BEER thoát chết (1/${target.maxLife}).`);
      }
    }
    if (target.life <= 0 && target.character === 'sid_ketchum') {
      while (target.life <= 0 && target.hand.length >= 2) {
        const idxs = pickLowestIndices(target.hand, 2).sort((a, b) => b - a);
        for (const i of idxs) {
          state.discard.push(target.hand.splice(i, 1)[0]);
        }
        target.life += 1;
        pushLog(
          state,
          `➕ ${target.info.nickname} (Sid Ketchum) bỏ 2 lá tự hồi máu (1/${target.maxLife}).`,
        );
      }
    }
  }

  if (target.life <= 0) {
    eliminatePlayer(state, targetId, sourceId, rng);
    return;
  }

  // Trigger Bart Cassidy / El Gringo for each life lost when surviving
  if (target.character === 'bart_cassidy') {
    const drawn = drawFromDeck(state, amount, rng);
    target.hand.push(...drawn);
    if (drawn.length > 0) {
      pushLog(state, `${target.info.nickname} (Bart Cassidy) rút ${drawn.length} lá.`);
    }
  } else if (target.character === 'el_gringo' && sourceId && sourceId !== targetId) {
    const source = state.players[sourceId];
    if (source) {
      let stolen = 0;
      for (let i = 0; i < amount; i += 1) {
        if (source.hand.length === 0) break;
        const pickIdx = Math.floor(rng() * source.hand.length);
        target.hand.push(source.hand.splice(pickIdx, 1)[0]);
        stolen += 1;
      }
      if (stolen > 0) {
        pushLog(
          state,
          `${target.info.nickname} (El Gringo) rút ${stolen} lá từ tay ${source.info.nickname}.`,
        );
      }
    }
  }
}

function applySuzyPassive(state: BangState, rng: () => number): void {
  if (state.phase !== 'playing') return;
  for (const id of state.seatOrder) {
    const p = state.players[id];
    if (p.alive && p.character === 'suzy_lafayette' && p.hand.length === 0) {
      const drawn = drawFromDeck(state, 1, rng);
      if (drawn.length > 0) {
        p.hand.push(...drawn);
        pushLog(state, `${p.info.nickname} (Suzy Lafayette) hết bài → tự rút 1 lá.`);
      }
    }
  }
}

function resolveBangQueue(state: BangState, now: () => number, rng: () => number): void {
  while (state.phase === 'playing' && state.pending && state.pending.kind === 'bang') {
    const p = state.pending;
    while (p.targets.length > 0 && !state.players[p.targets[0]]?.alive) {
      p.targets.shift();
      p.missedSoFar = 0;
      p.barrelChecked = false;
    }
    if (p.targets.length === 0) {
      state.pending = null;
      return;
    }

    const defenderId = p.targets[0];
    const defender = state.players[defenderId];

    if (!p.barrelChecked) {
      p.barrelChecked = true;
      if (hasCardInPlay(defender, 'barrel')) {
        if (flipCheck(state, defenderId, (c) => c.suit === 'hearts', rng, 'BARREL')) {
          p.missedSoFar += 1;
        }
      }
      if (p.missedSoFar < p.missedRequired && defender.character === 'jourdonnais') {
        if (flipCheck(state, defenderId, (c) => c.suit === 'hearts', rng, 'Jourdonnais')) {
          p.missedSoFar += 1;
        }
      }
      if (p.missedSoFar >= p.missedRequired) {
        pushLog(state, `🛡️ ${defender.info.nickname} đã né được phát đạn!`);
        p.targets.shift();
        p.missedSoFar = 0;
        p.barrelChecked = false;
        continue;
      }
    }

    p.deadline = now() + BANG_RESPONSE_TIMEOUT_MS;
    return;
  }
}

function resolveIndiansQueue(state: BangState, now: () => number): void {
  while (state.phase === 'playing' && state.pending && state.pending.kind === 'indians') {
    const p = state.pending;
    while (p.targets.length > 0 && !state.players[p.targets[0]]?.alive) {
      p.targets.shift();
    }
    if (p.targets.length === 0) {
      state.pending = null;
      return;
    }
    p.deadline = now() + BANG_RESPONSE_TIMEOUT_MS;
    return;
  }
}

function resolveStoreQueue(state: BangState, now: () => number): void {
  const p = state.pending;
  if (!p || p.kind !== 'general_store') return;
  while (p.order.length > 0 && !state.players[p.order[0]]?.alive) {
    p.order.shift();
  }
  if (p.order.length === 0 || p.cards.length === 0) {
    state.discard.push(...p.cards);
    state.pending = null;
    return;
  }
  p.deadline = now() + BANG_RESPONSE_TIMEOUT_MS;
}

function startTurn(state: BangState, startPlayerId: string, rng: () => number): void {
  let playerId = startPlayerId;
  let guard = 0;

  while (state.phase === 'playing' && guard < 32) {
    guard += 1;
    const player = state.players[playerId];
    if (!player || !player.alive) {
      playerId = nextAliveId(state, playerId);
      continue;
    }

    state.currentTurnId = playerId;
    state.bangsPlayedThisTurn = 0;
    state.turnStage = 'draw';
    state.pending = null;

    // 1. Check Dynamite
    const dynIdx = player.inPlay.findIndex((c) => c.name === 'dynamite');
    if (dynIdx !== -1) {
      const exploded = !flipCheck(
        state,
        playerId,
        (c) => !(c.suit === 'spades' && c.rank >= 2 && c.rank <= 9),
        rng,
        'DYNAMITE',
      );
      const [dynCard] = player.inPlay.splice(dynIdx, 1);
      if (exploded) {
        state.discard.push(dynCard);
        pushLog(state, `💥 DYNAMITE PHÁT NỔ ngay trên tay ${player.info.nickname}!`);
        dealDamage(state, playerId, 3, null, rng);
        if ((state.phase as 'playing' | 'finished') === 'finished') return;
        if (!player.alive) {
          playerId = nextAliveId(state, playerId);
          continue;
        }
      } else {
        const nextId = nextAliveId(state, playerId);
        const nextPlayer = state.players[nextId];
        if (nextPlayer && !hasCardInPlay(nextPlayer, 'dynamite')) {
          nextPlayer.inPlay.push(dynCard);
          pushLog(state, `💣 DYNAMITE chuyển sang ${nextPlayer.info.nickname}.`);
        } else {
          state.discard.push(dynCard);
        }
      }
    }

    // 2. Check Jail
    const jailIdx = player.inPlay.findIndex((c) => c.name === 'jail');
    if (jailIdx !== -1) {
      const [jailCard] = player.inPlay.splice(jailIdx, 1);
      state.discard.push(jailCard);
      const escaped = flipCheck(state, playerId, (c) => c.suit === 'hearts', rng, 'JAIL');
      if (!escaped) {
        pushLog(state, `🔒 ${player.info.nickname} bị mất lượt vì ở trong JAIL.`);
        playerId = nextAliveId(state, playerId);
        continue;
      }
      pushLog(state, `🔓 ${player.info.nickname} thoát khỏi JAIL!`);
    }

    pushLog(state, `Đến lượt của ${player.info.nickname}.`);
    return;
  }
}

function finalizeTurnAfterDeathIfNeeded(state: BangState, rng: () => number): void {
  if (state.phase !== 'playing') return;
  if (state.currentTurnId && !state.players[state.currentTurnId]?.alive) {
    state.pending = null;
    const nextId = nextAliveId(state, state.currentTurnId);
    startTurn(state, nextId, rng);
  }
}

export function getBangActorId(state: BangState): string | null {
  if (state.phase === 'finished') return null;
  if (state.phase === 'character_select') {
    return state.seatOrder.find((id) => !state.chosenCharacters?.[id]) ?? null;
  }
  const p = state.pending;
  if (p) {
    switch (p.kind) {
      case 'kit_carlson':
        return p.playerId;
      case 'bang':
      case 'indians':
        return p.targets[0] ?? null;
      case 'duel':
        return p.responderId;
      case 'general_store':
        return p.order[0] ?? null;
    }
  }
  return state.currentTurnId;
}

function finalizeCharacterSelect(state: BangState, rng: () => number): void {
  for (const id of state.seatOrder) {
    const p = state.players[id];
    const picked =
      state.chosenCharacters?.[id] ?? state.characterChoices?.[id]?.[0] ?? p.character;
    p.character = picked;
    const baseLife = BANG_CHARACTERS[picked].life;
    p.maxLife = baseLife + (p.role === 'sheriff' ? 1 : 0);
    p.life = p.maxLife;
    p.hand = drawFromDeck(state, p.maxLife, rng);
  }
  state.characterChoices = null;
  state.chosenCharacters = null;
  state.characterSelectDeadline = null;
  state.phase = 'playing';

  const sheriffId =
    state.seatOrder.find((id) => state.players[id].role === 'sheriff') ?? state.seatOrder[0];
  pushLog(
    state,
    `Ván BANG! bắt đầu! Sheriff ${state.players[sheriffId].info.nickname} đi trước.`,
  );
  startTurn(state, sheriffId, rng);
}

export function createBangState(
  players: readonly PlayerInfo[],
  opts?: CreateBangOptions,
): BangState {
  const rng = opts?.rng ?? Math.random;
  const now = opts?.now ?? Date.now;
  const ordered = [...players].sort((a, b) => a.seatIndex - b.seatIndex);
  const count = ordered.length;

  const baseRoles = ROLES_BY_COUNT[count];
  if (!baseRoles && !opts?.roleOverrides) {
    throw new Error(`BANG! chỉ hỗ trợ 4–7 người chơi (nhận ${count}).`);
  }

  const shuffledRoles = baseRoles ? shuffleArray(baseRoles, rng) : [];
  const shuffledChars = shuffleArray(ALL_CHARACTER_IDS, rng);
  const deck = shuffleArray(createBangDeck(), rng);
  const playerMap: Record<string, BangPlayerState> = {};
  const seatOrder: string[] = [];
  const attacksOnSheriff: Record<string, number> = {};

  const skipSelect = Boolean(opts?.skipCharacterSelect || opts?.characterOverrides);

  if (skipSelect) {
    const usedChars = new Set<BangCharacterId>();
    if (opts?.characterOverrides) {
      for (const c of Object.values(opts.characterOverrides)) {
        usedChars.add(c);
      }
    }
    const spareChars = shuffledChars.filter((c) => !usedChars.has(c));

    for (let i = 0; i < ordered.length; i += 1) {
      const info = ordered[i];
      const role: BangRole = opts?.roleOverrides?.[info.id] ?? shuffledRoles[i];
      const character: BangCharacterId =
        opts?.characterOverrides?.[info.id] ?? spareChars.shift() ?? shuffledChars[i];
      const baseLife = BANG_CHARACTERS[character].life;
      const maxLife = baseLife + (role === 'sheriff' ? 1 : 0);

      seatOrder.push(info.id);
      attacksOnSheriff[info.id] = 0;
      playerMap[info.id] = {
        info,
        role,
        character,
        life: maxLife,
        maxLife,
        alive: true,
        hand: [],
        inPlay: [],
      };
    }

    const state: BangState = {
      phase: 'playing',
      seatOrder,
      players: playerMap,
      deck,
      discard: [],
      currentTurnId: null,
      turnStage: 'draw',
      bangsPlayedThisTurn: 0,
      characterChoices: null,
      chosenCharacters: null,
      characterSelectDeadline: null,
      pending: null,
      attacksOnSheriff,
      log: [],
      lastEvent: null,
      result: null,
    };

    for (const id of seatOrder) {
      const p = state.players[id];
      p.hand = drawFromDeck(state, p.maxLife, rng);
    }

    const sheriffId =
      seatOrder.find((id) => state.players[id].role === 'sheriff') ?? seatOrder[0];
    pushLog(
      state,
      `Ván BANG! bắt đầu! Sheriff ${state.players[sheriffId].info.nickname} đi trước.`,
    );
    startTurn(state, sheriffId, rng);
    return state;
  }

  // Normal game start: deal 2 unique characters to each player to choose from
  const characterChoices: Record<string, readonly [BangCharacterId, BangCharacterId]> = {};
  const chosenCharacters: Record<string, BangCharacterId | null> = {};

  for (let i = 0; i < ordered.length; i += 1) {
    const info = ordered[i];
    const role: BangRole = opts?.roleOverrides?.[info.id] ?? shuffledRoles[i];
    const c1 = shuffledChars[i * 2];
    const c2 = shuffledChars[i * 2 + 1];

    seatOrder.push(info.id);
    attacksOnSheriff[info.id] = 0;
    characterChoices[info.id] = [c1, c2];
    chosenCharacters[info.id] = null;
    playerMap[info.id] = {
      info,
      role,
      character: c1,
      life: 0,
      maxLife: 0,
      alive: true,
      hand: [],
      inPlay: [],
    };
  }

  const sheriffId =
    seatOrder.find((id) => playerMap[id].role === 'sheriff') ?? seatOrder[0];
  const state: BangState = {
    phase: 'character_select',
    seatOrder,
    players: playerMap,
    deck,
    discard: [],
    currentTurnId: null,
    turnStage: 'draw',
    bangsPlayedThisTurn: 0,
    characterChoices,
    chosenCharacters,
    characterSelectDeadline: now() + BANG_CHARACTER_SELECT_TIMEOUT_MS,
    pending: null,
    attacksOnSheriff,
    log: [],
    lastEvent: null,
    result: null,
  };
  pushLog(
    state,
    `Bắt đầu chọn nhân vật! Mỗi người chọn 1 trong 2 nhân vật (Sheriff: ${playerMap[sheriffId].info.nickname}).`,
  );
  return state;
}

function advancePendingAfterHit(state: BangState, now: () => number, rng: () => number): void {
  const p = state.pending;
  if (!p) return;
  if (p.kind === 'bang') {
    const defenderId = p.targets.shift();
    const attackerId = p.attackerId;
    p.missedSoFar = 0;
    p.barrelChecked = false;
    if (defenderId) {
      dealDamage(state, defenderId, 1, attackerId, rng);
    }
    finalizeTurnAfterDeathIfNeeded(state, rng);
    if (state.phase === 'playing' && state.pending?.kind === 'bang') {
      resolveBangQueue(state, now, rng);
    }
  } else if (p.kind === 'indians') {
    const defenderId = p.targets.shift();
    const attackerId = p.attackerId;
    if (defenderId) {
      dealDamage(state, defenderId, 1, attackerId, rng);
    }
    finalizeTurnAfterDeathIfNeeded(state, rng);
    if (state.phase === 'playing' && state.pending?.kind === 'indians') {
      resolveIndiansQueue(state, now);
    }
  } else if (p.kind === 'duel') {
    const loserId = p.responderId;
    const winnerId = loserId === p.attackerId ? p.targetId : p.attackerId;
    state.pending = null;
    dealDamage(state, loserId, 1, winnerId, rng);
    finalizeTurnAfterDeathIfNeeded(state, rng);
  }
}

export function applyBangAction(
  originalState: BangState,
  playerId: string,
  action: BangAction,
  opts?: ApplyBangOptions,
): GameActionResult<BangState> {
  const rng = opts?.rng ?? Math.random;
  const now = opts?.now ?? Date.now;

  if (originalState.phase === 'finished') {
    return { nextState: originalState, error: 'Ván BANG! đã kết thúc.' };
  }

  // Character selection phase (deal 2 characters per player, choose 1)
  if (originalState.phase === 'character_select') {
    if (action.type === 'timeout') {
      if (playerId !== 'system') {
        return { nextState: originalState, error: 'Hành động không hợp lệ.' };
      }
      const s = cloneState(originalState);
      for (const id of s.seatOrder) {
        if (!s.chosenCharacters?.[id] && s.characterChoices?.[id]) {
          s.chosenCharacters![id] = s.characterChoices[id][0];
        }
      }
      finalizeCharacterSelect(s, rng);
      return { nextState: s };
    }

    if (action.type !== 'choose_character') {
      return { nextState: originalState, error: 'Đang trong giai đoạn chọn nhân vật.' };
    }
    const choices = originalState.characterChoices?.[playerId];
    if (!choices || !originalState.players[playerId]) {
      return { nextState: originalState, error: 'Người chơi không hợp lệ.' };
    }
    if (originalState.chosenCharacters?.[playerId]) {
      return { nextState: originalState, error: 'Bạn đã chọn nhân vật rồi.' };
    }
    if (!choices.includes(action.characterId)) {
      return { nextState: originalState, error: 'Nhân vật không nằm trong 2 lựa chọn của bạn.' };
    }

    const s = cloneState(originalState);
    s.chosenCharacters![playerId] = action.characterId;
    s.players[playerId].character = action.characterId;
    pushLog(s, `${s.players[playerId].info.nickname} đã chọn xong nhân vật.`);

    const allChosen = s.seatOrder.every((id) => Boolean(s.chosenCharacters?.[id]));
    if (allChosen) {
      finalizeCharacterSelect(s, rng);
    }
    return { nextState: s };
  }

  const wrap = (nextState: BangState): GameActionResult<BangState> => {
    applySuzyPassive(nextState, rng);
    if (nextState.phase === 'finished' && nextState.result) {
      return {
        nextState,
        roundFinished: true,
        winnerId: nextState.result.winnerIds[0],
      };
    }
    return { nextState };
  };

  // System timeout
  if (action.type === 'timeout') {
    if (playerId !== 'system') {
      return { nextState: originalState, error: 'Hành động không hợp lệ.' };
    }
    const p = originalState.pending;
    if (!p || p.kind === 'kit_carlson') {
      return { nextState: originalState, error: 'Không có hành động đang chờ.' };
    }
    const s = cloneState(originalState);
    if (p.kind === 'general_store') {
      const store = s.pending;
      if (store && store.kind === 'general_store' && store.order.length > 0 && store.cards.length > 0) {
        const pickerId = store.order.shift()!;
        const card = store.cards.shift()!;
        s.players[pickerId].hand.push(card);
        pushLog(s, `⏰ ${s.players[pickerId].info.nickname} tự nhận ${cardShortLabel(card)} (hết giờ).`);
        resolveStoreQueue(s, now);
      }
      return wrap(s);
    }
    const responderId = getBangActorId(s);
    if (responderId) {
      pushLog(s, `⏰ ${s.players[responderId].info.nickname} hết giờ phản ứng — chịu đòn!`);
    }
    advancePendingAfterHit(s, now, rng);
    return wrap(s);
  }

  const player = originalState.players[playerId];
  if (!player || !player.alive) {
    return { nextState: originalState, error: 'Bạn không thể hành động lúc này.' };
  }

  // Sid Ketchum heal (allowed during own play stage with no pending, OR when current responder)
  if (action.type === 'sid_heal') {
    if (player.character !== 'sid_ketchum') {
      return { nextState: originalState, error: 'Chỉ Sid Ketchum mới dùng được kỹ năng này.' };
    }
    const isOwnPlay =
      !originalState.pending &&
      originalState.currentTurnId === playerId &&
      originalState.turnStage === 'play';
    const isResponder =
      originalState.pending !== null &&
      originalState.pending.kind !== 'general_store' &&
      originalState.pending.kind !== 'kit_carlson' &&
      getBangActorId(originalState) === playerId;
    if (!isOwnPlay && !isResponder) {
      return { nextState: originalState, error: 'Chưa thể dùng kỹ năng hồi máu lúc này.' };
    }
    if (player.life >= player.maxLife) {
      return { nextState: originalState, error: 'Bạn đang đầy máu.' };
    }
    if (action.cardIds.length !== 2 || action.cardIds[0] === action.cardIds[1]) {
      return { nextState: originalState, error: 'Cần chọn đúng 2 lá bài khác nhau để bỏ.' };
    }
    const idxs = action.cardIds.map((id) => player.hand.findIndex((c) => c.id === id));
    if (idxs.some((i) => i === -1)) {
      return { nextState: originalState, error: 'Lá bài không có trên tay bạn.' };
    }
    const s = cloneState(originalState);
    const sp = s.players[playerId];
    for (const i of idxs.sort((a, b) => b - a)) {
      s.discard.push(sp.hand.splice(i, 1)[0]);
    }
    sp.life = Math.min(sp.maxLife, sp.life + 1);
    pushLog(s, `➕ ${sp.info.nickname} (Sid Ketchum) bỏ 2 lá hồi 1 máu (${sp.life}/${sp.maxLife}).`);
    return wrap(s);
  }

  // Pending state handlers
  if (originalState.pending) {
    const expectedActor = getBangActorId(originalState);
    if (playerId !== expectedActor) {
      return { nextState: originalState, error: 'Đang chờ người chơi khác phản ứng.' };
    }
    const pendingKind = originalState.pending.kind;

    if (pendingKind === 'kit_carlson') {
      if (action.type !== 'kit_return') {
        return { nextState: originalState, error: 'Hãy chọn 1 lá bài để trả lại đỉnh chồng bài.' };
      }
      const s = cloneState(originalState);
      const p = s.pending;
      if (!p || p.kind !== 'kit_carlson') {
        return { nextState: originalState, error: 'Trạng thái không hợp lệ.' };
      }
      const returnIdx = p.cards.findIndex((c) => c.id === action.cardId);
      if (returnIdx === -1) {
        return { nextState: originalState, error: 'Lá bài không hợp lệ.' };
      }
      const [returned] = p.cards.splice(returnIdx, 1);
      s.deck.unshift(returned);
      s.players[playerId].hand.push(...p.cards);
      s.pending = null;
      s.turnStage = 'play';
      pushLog(
        s,
        `${s.players[playerId].info.nickname} (Kit Carlson) giữ ${p.cards.length} lá và trả 1 lá lên đỉnh chồng bài.`,
      );
      return wrap(s);
    }

    if (pendingKind === 'general_store') {
      if (action.type !== 'pick_store') {
        return { nextState: originalState, error: 'Hãy chọn 1 lá bài từ GENERAL STORE.' };
      }
      const s = cloneState(originalState);
      const p = s.pending;
      if (!p || p.kind !== 'general_store') {
        return { nextState: originalState, error: 'Trạng thái không hợp lệ.' };
      }
      const cardIdx = p.cards.findIndex((c) => c.id === action.cardId);
      if (cardIdx === -1) {
        return { nextState: originalState, error: 'Lá bài không còn trong GENERAL STORE.' };
      }
      const [picked] = p.cards.splice(cardIdx, 1);
      p.order.shift();
      s.players[playerId].hand.push(picked);
      pushLog(
        s,
        `🏪 ${s.players[playerId].info.nickname} lấy ${cardShortLabel(picked)} từ GENERAL STORE.`,
      );
      resolveStoreQueue(s, now);
      return wrap(s);
    }

    if (action.type === 'take_hit') {
      const s = cloneState(originalState);
      advancePendingAfterHit(s, now, rng);
      return wrap(s);
    }

    if (action.type !== 'respond') {
      return { nextState: originalState, error: 'Hãy phản ứng hoặc chọn Chịu đòn.' };
    }

    const s = cloneState(originalState);
    const sp = s.players[playerId];
    const p = s.pending!;

    // Validate unique owned cardIds
    const uniqueIds = new Set(action.cardIds);
    if (uniqueIds.size !== action.cardIds.length) {
      return { nextState: originalState, error: 'Không thể chọn trùng lá bài.' };
    }
    const cards: BangCard[] = [];
    for (const id of action.cardIds) {
      const c = sp.hand.find((h) => h.id === id);
      if (!c) {
        return { nextState: originalState, error: 'Lá bài không có trên tay bạn.' };
      }
      cards.push(c);
    }

    if (p.kind === 'bang') {
      const needed = p.missedRequired - p.missedSoFar;
      if (cards.length !== needed) {
        return { nextState: originalState, error: `Cần đánh đúng ${needed} lá MISSED!.` };
      }
      if (!cards.every((c) => isMissedLike(c, sp))) {
        return { nextState: originalState, error: 'Chỉ được dùng lá MISSED! để tránh đạn.' };
      }
      sp.hand = sp.hand.filter((c) => !uniqueIds.has(c.id));
      s.discard.push(...cards);
      pushLog(
        s,
        `🛡️ ${sp.info.nickname} đánh ${cards.map(cardShortLabel).join(', ')} để né đạn!`,
      );
      p.targets.shift();
      p.missedSoFar = 0;
      p.barrelChecked = false;
      resolveBangQueue(s, now, rng);
      return wrap(s);
    }

    if (p.kind === 'indians') {
      if (cards.length !== 1 || !isBangLike(cards[0], sp)) {
        return { nextState: originalState, error: 'Cần đánh đúng 1 lá BANG! để chặn INDIANS!.' };
      }
      sp.hand = sp.hand.filter((c) => !uniqueIds.has(c.id));
      s.discard.push(cards[0]);
      pushLog(s, `${sp.info.nickname} đánh ${cardShortLabel(cards[0])} chặn INDIANS!.`);
      p.targets.shift();
      resolveIndiansQueue(s, now);
      return wrap(s);
    }

    if (p.kind === 'duel') {
      if (cards.length !== 1 || !isBangLike(cards[0], sp)) {
        return { nextState: originalState, error: 'Cần đánh đúng 1 lá BANG! để đáp trả DUEL.' };
      }
      sp.hand = sp.hand.filter((c) => !uniqueIds.has(c.id));
      s.discard.push(cards[0]);
      const nextResponder = playerId === p.attackerId ? p.targetId : p.attackerId;
      p.responderId = nextResponder;
      p.deadline = now() + BANG_RESPONSE_TIMEOUT_MS;
      pushLog(
        s,
        `⚔️ ${sp.info.nickname} đáp trả ${cardShortLabel(cards[0])}! Tới lượt ${s.players[nextResponder].info.nickname}.`,
      );
      return wrap(s);
    }

    return { nextState: originalState, error: 'Hành động phản ứng không hợp lệ.' };
  }

  // Normal turn actions
  if (originalState.currentTurnId !== playerId) {
    return { nextState: originalState, error: 'Chưa đến lượt của bạn.' };
  }

  // Draw stage
  if (originalState.turnStage === 'draw') {
    if (action.type !== 'draw') {
      return { nextState: originalState, error: 'Hãy rút bài trước khi hành động.' };
    }
    const s = cloneState(originalState);
    const sp = s.players[playerId];
    const source = action.source;

    if (sp.character === 'kit_carlson') {
      const drawn = drawFromDeck(s, 3, rng);
      if (drawn.length <= 2) {
        sp.hand.push(...drawn);
        s.turnStage = 'play';
        pushLog(s, `${sp.info.nickname} (Kit Carlson) rút ${drawn.length} lá.`);
        return wrap(s);
      }
      s.pending = {
        kind: 'kit_carlson',
        playerId,
        cards: drawn,
      };
      pushLog(s, `${sp.info.nickname} (Kit Carlson) đang xem 3 lá trên cùng.`);
      return wrap(s);
    }

    if (sp.character === 'jesse_jones' && source?.kind === 'player') {
      const target = s.players[source.playerId];
      if (!target || !target.alive || source.playerId === playerId || target.hand.length === 0) {
        return { nextState: originalState, error: 'Người chơi được chọn không có bài để rút.' };
      }
      const idx = Math.floor(rng() * target.hand.length);
      const [stolen] = target.hand.splice(idx, 1);
      const second = drawFromDeck(s, 1, rng);
      sp.hand.push(stolen, ...second);
      s.turnStage = 'play';
      pushLog(
        s,
        `${sp.info.nickname} (Jesse Jones) rút 1 lá từ ${target.info.nickname} và 1 lá từ chồng bài.`,
      );
      return wrap(s);
    }

    if (sp.character === 'pedro_ramirez' && source?.kind === 'discard') {
      if (s.discard.length === 0) {
        return { nextState: originalState, error: 'Chồng bài bỏ đang trống.' };
      }
      const top = s.discard.pop()!;
      const second = drawFromDeck(s, 1, rng);
      sp.hand.push(top, ...second);
      s.turnStage = 'play';
      pushLog(
        s,
        `${sp.info.nickname} (Pedro Ramirez) lấy ${cardShortLabel(top)} từ chồng bỏ và rút 1 lá.`,
      );
      return wrap(s);
    }

    if (sp.character === 'black_jack') {
      const drawn = drawFromDeck(s, 2, rng);
      sp.hand.push(...drawn);
      const second = drawn[1];
      if (second && (second.suit === 'hearts' || second.suit === 'diamonds')) {
        const bonus = drawFromDeck(s, 1, rng);
        sp.hand.push(...bonus);
        pushLog(
          s,
          `${sp.info.nickname} (Black Jack) lật ${cardShortLabel(second)} (đỏ) → rút thêm 1 lá!`,
        );
      } else {
        pushLog(
          s,
          `${sp.info.nickname} (Black Jack) rút ${drawn.length} lá${second ? ` (${cardShortLabel(second)})` : ''}.`,
        );
      }
      s.turnStage = 'play';
      return wrap(s);
    }

    const drawn = drawFromDeck(s, 2, rng);
    sp.hand.push(...drawn);
    s.turnStage = 'play';
    pushLog(s, `${sp.info.nickname} rút ${drawn.length} lá bài.`);
    return wrap(s);
  }

  // Play stage: end turn
  if (action.type === 'end_turn') {
    const needed = Math.max(0, player.hand.length - player.life);
    const uniqueIds = new Set(action.discardIds);
    if (uniqueIds.size !== action.discardIds.length) {
      return { nextState: originalState, error: 'Danh sách bài bỏ bị trùng.' };
    }
    if (action.discardIds.length < needed) {
      return {
        nextState: originalState,
        error: `Cần bỏ thêm ${needed - action.discardIds.length} lá để còn tối đa ${player.life} lá.`,
      };
    }
    if (action.discardIds.length > needed) {
      return {
        nextState: originalState,
        error: `Chỉ cần bỏ đúng ${needed} lá bài.`,
      };
    }
    for (const id of action.discardIds) {
      if (!player.hand.some((c) => c.id === id)) {
        return { nextState: originalState, error: 'Lá bài cần bỏ không có trên tay.' };
      }
    }

    const s = cloneState(originalState);
    const sp = s.players[playerId];
    const dropped = sp.hand.filter((c) => uniqueIds.has(c.id));
    sp.hand = sp.hand.filter((c) => !uniqueIds.has(c.id));
    s.discard.push(...dropped);
    if (dropped.length > 0) {
      pushLog(s, `${sp.info.nickname} bỏ ${dropped.length} lá và kết thúc lượt.`);
    } else {
      pushLog(s, `${sp.info.nickname} kết thúc lượt.`);
    }
    const nextId = nextAliveId(s, playerId);
    startTurn(s, nextId, rng);
    return wrap(s);
  }

  // Play stage: play card
  if (action.type !== 'play') {
    return { nextState: originalState, error: 'Hành động không hợp lệ.' };
  }

  const cardIdx = player.hand.findIndex((c) => c.id === action.cardId);
  if (cardIdx === -1) {
    return { nextState: originalState, error: 'Không tìm thấy lá bài trên tay bạn.' };
  }
  const card = player.hand[cardIdx];
  const cardInfo = BANG_CARD_INFO[card.name];

  const s = cloneState(originalState);
  const sp = s.players[playerId];
  const playCard = () => {
    const idx = sp.hand.findIndex((c) => c.id === card.id);
    return sp.hand.splice(idx, 1)[0];
  };

  // Missed (only Calamity Janet may play as BANG!)
  if (card.name === 'missed' && sp.character !== 'calamity_janet') {
    return { nextState: originalState, error: 'Không thể chủ động đánh lá MISSED!.' };
  }

  // BANG! (or Calamity Janet's Missed! as BANG!)
  if (card.name === 'bang' || (card.name === 'missed' && sp.character === 'calamity_janet')) {
    if (!hasUnlimitedBang(sp) && sp.inPlay.every((c) => c.name !== 'volcanic') && s.bangsPlayedThisTurn >= 1) {
      return { nextState: originalState, error: 'Mỗi lượt chỉ được bắn 1 BANG!.' };
    }
    const targetId = action.targetId;
    if (!targetId || targetId === playerId) {
      return { nextState: originalState, error: 'Vui lòng chọn mục tiêu hợp lệ.' };
    }
    const target = s.players[targetId];
    if (!target || !target.alive) {
      return { nextState: originalState, error: 'Mục tiêu không còn sống.' };
    }
    const dist = computeDistance(s, playerId, targetId);
    const range = weaponRange(s, playerId);
    if (dist > range) {
      return {
        nextState: originalState,
        error: `Mục tiêu ngoài tầm bắn (khoảng cách ${dist}, tầm súng ${range}).`,
      };
    }

    const spent = playCard();
    s.discard.push(spent);
    s.bangsPlayedThisTurn += 1;
    recordSheriffAttack(s, playerId, targetId);

    const missedRequired = sp.character === 'slab_the_killer' ? 2 : 1;
    pushLog(
      s,
      `💥 ${sp.info.nickname} bắn ${cardShortLabel(spent)} vào ${target.info.nickname}${missedRequired > 1 ? ' (cần 2 MISSED!)' : ''}!`,
    );
    s.pending = {
      kind: 'bang',
      attackerId: playerId,
      targets: [targetId],
      missedRequired,
      missedSoFar: 0,
      barrelChecked: false,
      deadline: now() + BANG_RESPONSE_TIMEOUT_MS,
    };
    resolveBangQueue(s, now, rng);
    return wrap(s);
  }

  // Beer
  if (card.name === 'beer') {
    if (countAlive(s) <= 2) {
      return { nextState: originalState, error: 'Không thể dùng BEER khi chỉ còn 2 người sống.' };
    }
    if (sp.life >= sp.maxLife) {
      return { nextState: originalState, error: 'Bạn đang đầy máu.' };
    }
    s.discard.push(playCard());
    sp.life = Math.min(sp.maxLife, sp.life + 1);
    pushLog(s, `🍺 ${sp.info.nickname} dùng BEER hồi 1 máu (${sp.life}/${sp.maxLife}).`);
    return wrap(s);
  }

  // Saloon
  if (card.name === 'saloon') {
    s.discard.push(playCard());
    for (const id of s.seatOrder) {
      const p = s.players[id];
      if (p.alive && p.life < p.maxLife) {
        p.life += 1;
      }
    }
    pushLog(s, `🍻 ${sp.info.nickname} đánh SALOON — mọi người còn sống hồi 1 máu!`);
    return wrap(s);
  }

  // Stagecoach / Wells Fargo
  if (card.name === 'stagecoach' || card.name === 'wells_fargo') {
    const amount = card.name === 'stagecoach' ? 2 : 3;
    s.discard.push(playCard());
    const drawn = drawFromDeck(s, amount, rng);
    sp.hand.push(...drawn);
    pushLog(s, `${sp.info.nickname} đánh ${cardInfo.label} và rút ${drawn.length} lá.`);
    return wrap(s);
  }

  // Panic! / Cat Balou
  if (card.name === 'panic' || card.name === 'cat_balou') {
    const targetId = action.targetId;
    if (!targetId || targetId === playerId) {
      return { nextState: originalState, error: 'Vui lòng chọn đối thủ hợp lệ.' };
    }
    const target = s.players[targetId];
    if (!target || !target.alive) {
      return { nextState: originalState, error: 'Mục tiêu không còn sống.' };
    }
    if (card.name === 'panic' && computeDistance(s, playerId, targetId) > 1) {
      return { nextState: originalState, error: 'PANIC! chỉ dùng được với người cách tối đa 1.' };
    }

    const tc = action.targetCard ?? { zone: 'hand' as const };
    let taken: BangCard | null = null;

    if (tc.zone === 'hand') {
      if (target.hand.length === 0) {
        return { nextState: originalState, error: 'Mục tiêu không còn bài trên tay.' };
      }
      const idx = Math.floor(rng() * target.hand.length);
      taken = target.hand.splice(idx, 1)[0];
    } else {
      const idx = target.inPlay.findIndex((c) => c.id === tc.cardId);
      if (idx === -1) {
        return { nextState: originalState, error: 'Không tìm thấy lá trang bị đó.' };
      }
      taken = target.inPlay.splice(idx, 1)[0];
    }

    s.discard.push(playCard());
    recordSheriffAttack(s, playerId, targetId);

    if (card.name === 'panic') {
      sp.hand.push(taken);
      pushLog(
        s,
        `🤏 ${sp.info.nickname} dùng PANIC! lấy 1 lá ${tc.zone === 'hand' ? 'trên tay' : cardShortLabel(taken)} của ${target.info.nickname}.`,
      );
    } else {
      s.discard.push(taken);
      pushLog(
        s,
        `🐈 ${sp.info.nickname} dùng CAT BALOU loại bỏ ${tc.zone === 'hand' ? '1 lá trên tay' : cardShortLabel(taken)} của ${target.info.nickname}.`,
      );
    }
    return wrap(s);
  }

  // Duel
  if (card.name === 'duel') {
    const targetId = action.targetId;
    if (!targetId || targetId === playerId) {
      return { nextState: originalState, error: 'Vui lòng chọn đối thủ để DUEL.' };
    }
    const target = s.players[targetId];
    if (!target || !target.alive) {
      return { nextState: originalState, error: 'Mục tiêu không còn sống.' };
    }
    s.discard.push(playCard());
    recordSheriffAttack(s, playerId, targetId);
    s.pending = {
      kind: 'duel',
      attackerId: playerId,
      targetId,
      responderId: targetId,
      deadline: now() + BANG_RESPONSE_TIMEOUT_MS,
    };
    pushLog(s, `⚔️ ${sp.info.nickname} thách DUEL với ${target.info.nickname}!`);
    return wrap(s);
  }

  // General Store
  if (card.name === 'general_store') {
    s.discard.push(playCard());
    const order = [playerId, ...othersInSeatOrder(s, playerId)];
    const cards = drawFromDeck(s, order.length, rng);
    s.pending = {
      kind: 'general_store',
      cards,
      order,
      deadline: now() + BANG_RESPONSE_TIMEOUT_MS,
    };
    pushLog(s, `🏪 ${sp.info.nickname} mở GENERAL STORE (${cards.length} lá)!`);
    resolveStoreQueue(s, now);
    return wrap(s);
  }

  // Indians!
  if (card.name === 'indians') {
    s.discard.push(playCard());
    const targets = othersInSeatOrder(s, playerId);
    s.pending = {
      kind: 'indians',
      attackerId: playerId,
      targets,
      deadline: now() + BANG_RESPONSE_TIMEOUT_MS,
    };
    pushLog(s, `🏹 ${sp.info.nickname} đánh INDIANS! tấn công toàn bộ bàn!`);
    resolveIndiansQueue(s, now);
    return wrap(s);
  }

  // Gatling
  if (card.name === 'gatling') {
    s.discard.push(playCard());
    const targets = othersInSeatOrder(s, playerId);
    s.pending = {
      kind: 'bang',
      attackerId: playerId,
      targets,
      missedRequired: 1,
      missedSoFar: 0,
      barrelChecked: false,
      deadline: now() + BANG_RESPONSE_TIMEOUT_MS,
    };
    pushLog(s, `🔥 ${sp.info.nickname} xả súng GATLING vào toàn bộ đối thủ!`);
    resolveBangQueue(s, now, rng);
    return wrap(s);
  }

  // Jail (blue card placed on target)
  if (card.name === 'jail') {
    const targetId = action.targetId;
    if (!targetId || targetId === playerId) {
      return { nextState: originalState, error: 'Vui lòng chọn người chơi khác để đặt JAIL.' };
    }
    const target = s.players[targetId];
    if (!target || !target.alive) {
      return { nextState: originalState, error: 'Mục tiêu không còn sống.' };
    }
    if (target.role === 'sheriff') {
      return { nextState: originalState, error: 'Không thể đặt JAIL lên Sheriff.' };
    }
    if (hasCardInPlay(target, 'jail')) {
      return { nextState: originalState, error: 'Người này đang có JAIL rồi.' };
    }
    target.inPlay.push(playCard());
    pushLog(s, `🔒 ${sp.info.nickname} đặt JAIL lên ${target.info.nickname}!`);
    return wrap(s);
  }

  // Weapons (replace old weapon)
  if (cardInfo.kind === 'weapon') {
    const oldWeaponIdx = sp.inPlay.findIndex((c) => BANG_CARD_INFO[c.name].kind === 'weapon');
    if (oldWeaponIdx !== -1) {
      s.discard.push(sp.inPlay.splice(oldWeaponIdx, 1)[0]);
    }
    sp.inPlay.push(playCard());
    pushLog(s, `🔫 ${sp.info.nickname} trang bị súng ${cardInfo.label} (tầm ${cardInfo.range}).`);
    return wrap(s);
  }

  // Other blue equipment (barrel, dynamite, mustang, scope)
  if (cardInfo.color === 'blue') {
    if (hasCardInPlay(sp, card.name)) {
      return { nextState: originalState, error: `Bạn đã có ${cardInfo.label} trước mặt rồi.` };
    }
    sp.inPlay.push(playCard());
    pushLog(s, `${cardInfo.icon} ${sp.info.nickname} đặt ${cardInfo.label} trước mặt.`);
    return wrap(s);
  }

  return { nextState: originalState, error: 'Không thể đánh lá bài này.' };
}

export function getBangPlayerView(state: BangState, playerId: string): BangPlayerView {
  const me = state.players[playerId];
  const myRange = me ? weaponRange(state, playerId) : 1;
  const finished = state.phase === 'finished';

  const selecting = state.phase === 'character_select';

  const players: BangPlayerPublic[] = state.seatOrder.map((id) => {
    const p = state.players[id];
    const showRole = finished || id === playerId || !p.alive || p.role === 'sheriff';
    const dist =
      !selecting && me && me.alive && p.alive && id !== playerId
        ? computeDistance(state, playerId, id)
        : null;
    const shownChar = selecting
      ? id === playerId
        ? (state.chosenCharacters?.[id] ?? null)
        : null
      : p.character;
    return {
      playerId: id,
      nickname: p.info.nickname,
      avatar: p.info.avatar,
      seatIndex: p.info.seatIndex,
      connected: p.info.connected,
      isBot: p.info.isBot,
      alive: p.alive,
      life: p.life,
      maxLife: p.maxLife,
      character: shownChar,
      role: showRole ? p.role : null,
      handCount: p.hand.length,
      inPlay: [...p.inPlay],
      distanceFromMe: dist,
      inRangeOfMe: dist !== null && dist <= myRange,
    };
  });

  let pending: BangPendingView | null = null;
  if (state.pending) {
    const p = state.pending;
    switch (p.kind) {
      case 'bang':
        pending = {
          kind: 'bang',
          responderId: p.targets[0] ?? '',
          attackerId: p.attackerId,
          missedRequired: p.missedRequired,
          missedSoFar: p.missedSoFar,
          deadline: p.deadline,
        };
        break;
      case 'indians':
        pending = {
          kind: 'indians',
          responderId: p.targets[0] ?? '',
          attackerId: p.attackerId,
          deadline: p.deadline,
        };
        break;
      case 'duel':
        pending = {
          kind: 'duel',
          responderId: p.responderId,
          attackerId: p.responderId === p.attackerId ? p.targetId : p.attackerId,
          deadline: p.deadline,
        };
        break;
      case 'general_store':
        pending = {
          kind: 'general_store',
          responderId: p.order[0] ?? '',
          storeCards: [...p.cards],
          deadline: p.deadline,
        };
        break;
      case 'kit_carlson':
        pending = {
          kind: 'kit_carlson',
          responderId: p.playerId,
          kitCards: p.playerId === playerId ? [...p.cards] : undefined,
          deadline: null,
        };
        break;
    }
  }

  return {
    phase: state.phase,
    players,
    myRole: me ? me.role : null,
    myHand: me ? [...me.hand] : [],
    myWeaponRange: myRange,
    bangsPlayedThisTurn: state.bangsPlayedThisTurn,
    unlimitedBang: me && !selecting ? hasUnlimitedBang(me) : false,
    currentTurnId: state.phase === 'playing' ? state.currentTurnId : null,
    turnStage: state.turnStage,
    characterSelect: selecting
      ? {
          myChoices: state.characterChoices?.[playerId] ?? null,
          myChosen: state.chosenCharacters?.[playerId] ?? null,
          chosenPlayerIds: state.seatOrder.filter((id) => Boolean(state.chosenCharacters?.[id])),
          deadline: state.characterSelectDeadline,
        }
      : null,
    pending,
    deckCount: state.deck.length,
    discardTop: state.discard.length > 0 ? state.discard[state.discard.length - 1] : null,
    log: [...state.log],
    lastEvent: state.lastEvent,
    result: state.result,
  };
}
