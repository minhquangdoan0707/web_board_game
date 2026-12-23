import crypto from 'node:crypto';
import {
  DEFAULT_BET_MULTIPLIER,
  assertZeroSum,
  normalizeNickname,
  sanitizeAvatar,
  validateBetMultiplier,
  type GameEngine,
  type GameId,
  type GameMeta,
  type PlayerInfo,
  type RoomPublicState,
  type RoomSettings,
  type ScoreDeltaMap,
  type SessionCredentials,
} from '@boardgame/shared';

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_CODE_LENGTH = 4;
const BOT_NAMES = ['Bot Tí', 'Bot Sửu', 'Bot Dần', 'Bot Mão', 'Bot Thìn', 'Bot Tỵ', 'Bot Ngọ'] as const;

interface InternalPlayer {
  id: string;
  nickname: string;
  avatar?: string;
  reconnectToken: string;
  seatIndex: number;
  connected: boolean;
  isHost: boolean;
  isBot: boolean;
  totalScore: number;
}

interface InternalRoom {
  code: string;
  phase: 'lobby' | 'playing';
  settings: RoomSettings;
  players: InternalPlayer[];
  roundNumber: number;
  lastWinnerId?: string;
  gameState: unknown;
}

export interface RoomActionOutcome {
  room: RoomPublicState;
  error?: string;
  scoreDeltas?: ScoreDeltaMap;
  roundFinished?: boolean;
  winnerId?: string;
}

export type GameEngineLookup = (gameId: GameId) => GameEngine | undefined;

export class RoomManager {
  private readonly rooms = new Map<string, InternalRoom>();
  private readonly playerToRoom = new Map<string, string>();
  private readonly getEngine: GameEngineLookup;

  constructor(getEngine: GameEngineLookup) {
    this.getEngine = getEngine;
  }

  private generateRoomCode(): string {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      let code = '';
      for (let i = 0; i < ROOM_CODE_LENGTH; i += 1) {
        code += ROOM_CODE_ALPHABET[crypto.randomInt(0, ROOM_CODE_ALPHABET.length)];
      }
      if (!this.rooms.has(code)) {
        return code;
      }
    }
    throw new Error('Không thể tạo mã phòng mới, vui lòng thử lại.');
  }

  private getMeta(gameId: GameId): GameMeta {
    const engine = this.getEngine(gameId);
    if (!engine) {
      throw new Error(`Không tìm thấy game "${gameId}".`);
    }
    return engine.meta;
  }

  private toPlayerInfo(player: InternalPlayer): PlayerInfo {
    return {
      id: player.id,
      nickname: player.nickname,
      avatar: player.avatar,
      seatIndex: player.seatIndex,
      connected: player.connected,
      isHost: player.isHost,
      isBot: player.isBot,
      totalScore: player.totalScore,
    };
  }

  private toPublicState(room: InternalRoom): RoomPublicState {
    const sortedPlayers = [...room.players]
      .sort((a, b) => a.seatIndex - b.seatIndex)
      .map((p) => this.toPlayerInfo(p));

    return {
      code: room.code,
      phase: room.phase,
      settings: { ...room.settings },
      players: sortedPlayers,
      roundNumber: room.roundNumber,
      gameMeta: this.getMeta(room.settings.gameId),
      lastWinnerId: room.lastWinnerId,
    };
  }

  private nextAvailableSeat(room: InternalRoom): number {
    const used = new Set(room.players.map((p) => p.seatIndex));
    let seat = 0;
    while (used.has(seat)) {
      seat += 1;
    }
    return seat;
  }

  private ensureHost(room: InternalRoom): void {
    const humans = room.players.filter((p) => !p.isBot);
    if (humans.length === 0) return;

    const currentHost = humans.find((p) => p.isHost);
    if (currentHost && currentHost.connected) return;

    const nextHost =
      humans
        .filter((p) => p.connected)
        .sort((a, b) => a.seatIndex - b.seatIndex)[0] ??
      [...humans].sort((a, b) => a.seatIndex - b.seatIndex)[0];

    for (const p of room.players) {
      p.isHost = !p.isBot && p.id === nextHost.id;
    }
  }

  createRoom(input: {
    nickname: string;
    avatar?: string;
    gameId?: GameId;
    betMultiplier?: number;
  }): { ok: true; session: SessionCredentials; room: RoomPublicState } | { ok: false; error: string } {
    const nick = normalizeNickname(input.nickname);
    if (!nick.ok) return nick;
    const avatar = sanitizeAvatar(input.avatar);

    const gameId: GameId = input.gameId ?? 'sam-loc';
    const engine = this.getEngine(gameId);
    if (!engine) {
      return { ok: false, error: 'Trò chơi chưa được hỗ trợ.' };
    }

    const betRaw = input.betMultiplier ?? DEFAULT_BET_MULTIPLIER;
    const bet = validateBetMultiplier(betRaw);
    if (!bet.ok) return bet;

    const code = this.generateRoomCode();
    const playerId = crypto.randomUUID();
    const reconnectToken = crypto.randomBytes(16).toString('hex');

    const host: InternalPlayer = {
      id: playerId,
      nickname: nick.value,
      avatar,
      reconnectToken,
      seatIndex: 0,
      connected: true,
      isHost: true,
      isBot: false,
      totalScore: 0,
    };

    const room: InternalRoom = {
      code,
      phase: 'lobby',
      settings: { gameId, betMultiplier: bet.value },
      players: [host],
      roundNumber: 0,
      gameState: null,
    };

    this.rooms.set(code, room);
    this.playerToRoom.set(playerId, code);

    return {
      ok: true,
      session: {
        playerId,
        reconnectToken,
        roomCode: code,
        nickname: nick.value,
        avatar,
      },
      room: this.toPublicState(room),
    };
  }

  joinRoom(input: {
    roomCode: string;
    nickname: string;
    avatar?: string;
  }): { ok: true; session: SessionCredentials; room: RoomPublicState } | { ok: false; error: string } {
    const code = typeof input.roomCode === 'string' ? input.roomCode.trim().toUpperCase() : '';
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, error: `Không tìm thấy phòng "${code}".` };
    }

    const nick = normalizeNickname(input.nickname);
    if (!nick.ok) return nick;
    const avatar = sanitizeAvatar(input.avatar);

    const meta = this.getMeta(room.settings.gameId);
    if (room.players.length >= meta.maxPlayers) {
      return { ok: false, error: `Phòng đã đầy (tối đa ${meta.maxPlayers} người).` };
    }

    if (room.phase === 'playing') {
      return { ok: false, error: 'Phòng đang đánh ván hiện tại, vui lòng chờ ván sau.' };
    }

    const playerId = crypto.randomUUID();
    const reconnectToken = crypto.randomBytes(16).toString('hex');
    const player: InternalPlayer = {
      id: playerId,
      nickname: nick.value,
      avatar,
      reconnectToken,
      seatIndex: this.nextAvailableSeat(room),
      connected: true,
      isHost: false,
      isBot: false,
      totalScore: 0,
    };

    room.players.push(player);
    this.playerToRoom.set(playerId, code);
    this.ensureHost(room);

    return {
      ok: true,
      session: {
        playerId,
        reconnectToken,
        roomCode: code,
        nickname: nick.value,
        avatar,
      },
      room: this.toPublicState(room),
    };
  }

  reconnectPlayer(input: {
    roomCode: string;
    playerId: string;
    reconnectToken: string;
  }):
    | { ok: true; session: SessionCredentials; room: RoomPublicState; gameView: unknown }
    | { ok: false; error: string } {
    const code = typeof input.roomCode === 'string' ? input.roomCode.trim().toUpperCase() : '';
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, error: 'Phòng không còn tồn tại.' };
    }

    const player = room.players.find((p) => p.id === input.playerId);
    if (!player || player.reconnectToken !== input.reconnectToken) {
      return { ok: false, error: 'Phiên chơi không hợp lệ hoặc đã hết hạn.' };
    }

    player.connected = true;
    this.playerToRoom.set(player.id, code);
    this.ensureHost(room);

    return {
      ok: true,
      session: {
        playerId: player.id,
        reconnectToken: player.reconnectToken,
        roomCode: code,
        nickname: player.nickname,
        avatar: player.avatar,
      },
      room: this.toPublicState(room),
      gameView: this.getPlayerGameView(code, player.id),
    };
  }

  disconnectPlayer(playerId: string): RoomPublicState | null {
    const code = this.playerToRoom.get(playerId);
    if (!code) return null;
    const room = this.rooms.get(code);
    if (!room) return null;

    const player = room.players.find((p) => p.id === playerId);
    if (!player) return null;

    player.connected = false;
    this.ensureHost(room);
    return this.toPublicState(room);
  }

  leaveRoom(playerId: string): { roomCode: string; room: RoomPublicState | null } | null {
    const code = this.playerToRoom.get(playerId);
    if (!code) return null;
    const room = this.rooms.get(code);
    this.playerToRoom.delete(playerId);
    if (!room) return null;

    const idx = room.players.findIndex((p) => p.id === playerId);
    if (idx === -1) return null;

    room.players.splice(idx, 1);

    if (room.players.length === 0 || room.players.every((p) => p.isBot)) {
      this.rooms.delete(code);
      return { roomCode: code, room: null };
    }

    if (room.phase === 'playing') {
      room.phase = 'lobby';
      room.gameState = null;
    }

    this.ensureHost(room);
    return { roomCode: code, room: this.toPublicState(room) };
  }

  addBot(
    roomCode: string,
    actorId: string,
  ): { ok: true; room: RoomPublicState } | { ok: false; error: string } {
    const room = this.rooms.get(roomCode.toUpperCase());
    if (!room) {
      return { ok: false, error: 'Không tìm thấy phòng.' };
    }

    const actor = room.players.find((p) => p.id === actorId);
    if (!actor || !actor.isHost) {
      return { ok: false, error: 'Chỉ chủ phòng mới có quyền thêm Bot.' };
    }

    if (room.phase === 'playing') {
      return { ok: false, error: 'Không thể thêm Bot khi đang trong ván.' };
    }

    const meta = this.getMeta(room.settings.gameId);
    if (room.players.length >= meta.maxPlayers) {
      return { ok: false, error: `Phòng đã đầy (tối đa ${meta.maxPlayers} người).` };
    }

    const usedNames = new Set(room.players.map((p) => p.nickname));
    const botName =
      BOT_NAMES.find((name) => !usedNames.has(name)) ?? `Bot ${room.players.length + 1}`;

    const bot: InternalPlayer = {
      id: `bot-${crypto.randomUUID()}`,
      nickname: botName,
      reconnectToken: '',
      seatIndex: this.nextAvailableSeat(room),
      connected: true,
      isHost: false,
      isBot: true,
      totalScore: 0,
    };

    room.players.push(bot);
    return { ok: true, room: this.toPublicState(room) };
  }

  removeBot(
    roomCode: string,
    actorId: string,
    botId: string,
  ): { ok: true; room: RoomPublicState } | { ok: false; error: string } {
    const room = this.rooms.get(roomCode.toUpperCase());
    if (!room) {
      return { ok: false, error: 'Không tìm thấy phòng.' };
    }

    const actor = room.players.find((p) => p.id === actorId);
    if (!actor || !actor.isHost) {
      return { ok: false, error: 'Chỉ chủ phòng mới có quyền xóa Bot.' };
    }

    if (room.phase === 'playing') {
      return { ok: false, error: 'Không thể xóa Bot khi đang trong ván.' };
    }

    const idx = room.players.findIndex((p) => p.id === botId);
    if (idx === -1 || !room.players[idx].isBot) {
      return { ok: false, error: 'Không tìm thấy Bot này trong phòng.' };
    }

    if (room.players[idx].totalScore !== 0) {
      return { ok: false, error: 'Không thể xóa Bot đã có điểm để giữ tổng bàn bằng 0.' };
    }

    room.players.splice(idx, 1);
    return { ok: true, room: this.toPublicState(room) };
  }

  updateSettings(
    roomCode: string,
    actorId: string,
    patch: { betMultiplier?: number; gameId?: GameId },
  ): { ok: true; room: RoomPublicState } | { ok: false; error: string } {
    const room = this.rooms.get(roomCode.toUpperCase());
    if (!room) {
      return { ok: false, error: 'Không tìm thấy phòng.' };
    }

    const actor = room.players.find((p) => p.id === actorId);
    if (!actor || !actor.isHost) {
      return { ok: false, error: 'Chỉ chủ phòng mới có quyền đổi cài đặt.' };
    }

    if (room.phase === 'playing') {
      return { ok: false, error: 'Không thể đổi cài đặt khi đang trong ván.' };
    }

    let nextGameId = room.settings.gameId;
    if (patch.gameId !== undefined) {
      if (!this.getEngine(patch.gameId)) {
        return { ok: false, error: 'Trò chơi chưa được hỗ trợ.' };
      }
      nextGameId = patch.gameId;
    }

    let nextBet = room.settings.betMultiplier;
    if (patch.betMultiplier !== undefined) {
      const validated = validateBetMultiplier(patch.betMultiplier);
      if (!validated.ok) return validated;
      nextBet = validated.value;
    }

    room.settings = { gameId: nextGameId, betMultiplier: nextBet };
    return { ok: true, room: this.toPublicState(room) };
  }

  resetScores(
    roomCode: string,
    actorId: string,
  ): { ok: true; room: RoomPublicState } | { ok: false; error: string } {
    const room = this.rooms.get(roomCode.toUpperCase());
    if (!room) {
      return { ok: false, error: 'Không tìm thấy phòng.' };
    }

    const actor = room.players.find((p) => p.id === actorId);
    if (!actor || !actor.isHost) {
      return { ok: false, error: 'Chỉ chủ phòng mới có quyền đặt lại điểm.' };
    }

    if (room.phase === 'playing') {
      return { ok: false, error: 'Chỉ có thể đặt lại điểm khi ở phòng chờ.' };
    }

    for (const p of room.players) {
      p.totalScore = 0;
    }
    room.roundNumber = 0;
    room.lastWinnerId = undefined;

    return { ok: true, room: this.toPublicState(room) };
  }

  applyScoreDeltas(roomCode: string, deltas: ScoreDeltaMap): RoomPublicState {
    const room = this.rooms.get(roomCode.toUpperCase());
    if (!room) {
      throw new Error(`Không tìm thấy phòng "${roomCode}".`);
    }

    assertZeroSum(deltas);

    for (const [playerId, delta] of Object.entries(deltas)) {
      const player = room.players.find((p) => p.id === playerId);
      if (!player) {
        throw new Error(`Không tìm thấy người chơi "${playerId}" trong phòng "${roomCode}".`);
      }
      if (!Number.isInteger(delta)) {
        throw new Error(`Biến động điểm phải là số nguyên (nhận ${delta}).`);
      }
    }

    for (const [playerId, delta] of Object.entries(deltas)) {
      const player = room.players.find((p) => p.id === playerId)!;
      player.totalScore += delta;
    }

    const totalSum = room.players.reduce((acc, p) => acc + p.totalScore, 0);
    if (totalSum !== 0) {
      throw new Error(`Vi phạm bất biến zero-sum toàn phòng: tổng = ${totalSum}`);
    }

    return this.toPublicState(room);
  }

  startGame(roomCode: string, actorId: string): { ok: true; room: RoomPublicState } | { ok: false; error: string } {
    const room = this.rooms.get(roomCode.toUpperCase());
    if (!room) {
      return { ok: false, error: 'Không tìm thấy phòng.' };
    }

    const actor = room.players.find((p) => p.id === actorId);
    if (!actor || !actor.isHost) {
      return { ok: false, error: 'Chỉ chủ phòng mới có quyền bắt đầu ván mới.' };
    }

    const engine = this.getEngine(room.settings.gameId);
    if (!engine) {
      return { ok: false, error: 'Trò chơi chưa được hỗ trợ.' };
    }

    if (room.players.length < engine.meta.minPlayers) {
      return {
        ok: false,
        error: `Cần ít nhất ${engine.meta.minPlayers} người để bắt đầu ${engine.meta.name}.`,
      };
    }

    if (room.players.length > engine.meta.maxPlayers) {
      return {
        ok: false,
        error: `Tối đa ${engine.meta.maxPlayers} người chơi cho ${engine.meta.name}.`,
      };
    }

    const sortedPlayers = [...room.players]
      .sort((a, b) => a.seatIndex - b.seatIndex)
      .map((p) => this.toPlayerInfo(p));

    room.phase = 'playing';
    room.roundNumber += 1;
    room.gameState = engine.createInitialState(sortedPlayers, room.settings, room.lastWinnerId);

    return { ok: true, room: this.toPublicState(room) };
  }

  applyGameAction(roomCode: string, playerId: string, action: unknown): RoomActionOutcome {
    const room = this.rooms.get(roomCode.toUpperCase());
    if (!room) {
      throw new Error('Không tìm thấy phòng.');
    }

    if (room.phase !== 'playing' || room.gameState == null) {
      return { room: this.toPublicState(room), error: 'Ván chơi chưa bắt đầu.' };
    }

    const engine = this.getEngine(room.settings.gameId);
    if (!engine) {
      return { room: this.toPublicState(room), error: 'Không tìm thấy engine trò chơi.' };
    }

    const result = engine.applyAction(room.gameState, playerId, action, room.settings.betMultiplier);
    if (result.error) {
      return { room: this.toPublicState(room), error: result.error };
    }

    room.gameState = result.nextState;

    if (result.scoreDeltas && Object.keys(result.scoreDeltas).length > 0) {
      this.applyScoreDeltas(room.code, result.scoreDeltas);
    }

    if (result.roundFinished) {
      room.lastWinnerId = result.winnerId;
    }

    return {
      room: this.toPublicState(room),
      scoreDeltas: result.scoreDeltas,
      roundFinished: result.roundFinished,
      winnerId: result.winnerId,
    };
  }

  returnToLobby(roomCode: string, actorId: string): { ok: true; room: RoomPublicState } | { ok: false; error: string } {
    const room = this.rooms.get(roomCode.toUpperCase());
    if (!room) {
      return { ok: false, error: 'Không tìm thấy phòng.' };
    }

    const actor = room.players.find((p) => p.id === actorId);
    if (!actor || !actor.isHost) {
      return { ok: false, error: 'Chỉ chủ phòng mới có quyền đưa cả phòng về sảnh chờ.' };
    }

    room.phase = 'lobby';
    room.gameState = null;
    return { ok: true, room: this.toPublicState(room) };
  }

  getRoomPublicState(roomCode: string): RoomPublicState | null {
    const room = this.rooms.get(roomCode.toUpperCase());
    return room ? this.toPublicState(room) : null;
  }

  getRoomCodeForPlayer(playerId: string): string | null {
    return this.playerToRoom.get(playerId) ?? null;
  }

  getPlayerGameView(roomCode: string, playerId: string): unknown {
    const room = this.rooms.get(roomCode.toUpperCase());
    if (!room || room.phase !== 'playing' || room.gameState == null) {
      return null;
    }
    const engine = this.getEngine(room.settings.gameId);
    if (!engine) return null;
    return engine.getPlayerView(room.gameState, playerId);
  }

  getPlayerIdsInRoom(roomCode: string): string[] {
    const room = this.rooms.get(roomCode.toUpperCase());
    return room ? room.players.map((p) => p.id) : [];
  }

  getRawGameState(roomCode: string): unknown {
    const room = this.rooms.get(roomCode.toUpperCase());
    return room && room.phase === 'playing' ? room.gameState : null;
  }
}
