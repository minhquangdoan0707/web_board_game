export type GameId = 'sam-loc' | 'splendor' | 'bang';

export const BET_PRESETS = [1, 2, 5, 10, 20] as const;
export const DEFAULT_BET_MULTIPLIER = 1;
export const MAX_BET_MULTIPLIER = 100_000;
export const MAX_NICKNAME_LENGTH = 16;
export const MAX_AVATAR_DATA_LENGTH = 48_000;

export interface AvatarPreset {
  readonly id: string;
  readonly emoji: string;
  readonly bg: string;
  readonly label: string;
}

export const AVATAR_PRESETS: readonly AvatarPreset[] = [
  { id: 'dragon', emoji: '🐉', bg: 'from-amber-400 to-red-600', label: 'Rồng' },
  { id: 'tiger', emoji: '🐯', bg: 'from-orange-300 to-amber-600', label: 'Hổ' },
  { id: 'fox', emoji: '🦊', bg: 'from-orange-400 to-rose-600', label: 'Cáo' },
  { id: 'panda', emoji: '🐼', bg: 'from-slate-100 to-slate-400', label: 'Gấu trúc' },
  { id: 'cat', emoji: '😎', bg: 'from-yellow-300 to-amber-500', label: 'Ngầu' },
  { id: 'crown', emoji: '👑', bg: 'from-yellow-200 to-amber-600', label: 'Vua' },
  { id: 'fire', emoji: '🔥', bg: 'from-rose-400 to-red-700', label: 'Lửa' },
  { id: 'star', emoji: '🍀', bg: 'from-emerald-300 to-teal-700', label: 'May mắn' },
];

const VALID_PRESET_IDS = new Set(AVATAR_PRESETS.map((p) => p.id));
const SAFE_DATA_IMAGE_REGEX = /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/;

export function sanitizeAvatar(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;

  if (trimmed.startsWith('preset:')) {
    const id = trimmed.slice('preset:'.length);
    return VALID_PRESET_IDS.has(id) ? `preset:${id}` : undefined;
  }

  if (trimmed.length <= MAX_AVATAR_DATA_LENGTH && SAFE_DATA_IMAGE_REGEX.test(trimmed)) {
    return trimmed;
  }

  return undefined;
}

export interface GameMeta {
  readonly id: GameId;
  readonly name: string;
  readonly description: string;
  readonly minPlayers: number;
  readonly maxPlayers: number;
  readonly supportsBetting: boolean;
  readonly coverImage?: string;
}

export interface PlayerInfo {
  readonly id: string;
  readonly nickname: string;
  readonly avatar?: string;
  readonly seatIndex: number;
  readonly connected: boolean;
  readonly isHost: boolean;
  readonly isBot: boolean;
  readonly totalScore: number;
}

export interface RoomSettings {
  readonly gameId: GameId;
  readonly betMultiplier: number;
}

export type ScoreDeltaMap = Record<string, number>;

export interface GameActionResult<TState = unknown> {
  readonly nextState: TState;
  readonly scoreDeltas?: ScoreDeltaMap;
  readonly roundFinished?: boolean;
  readonly winnerId?: string;
  readonly error?: string;
}

export interface GameEngine<TState = unknown, TPublicView = unknown, TAction = unknown> {
  readonly meta: GameMeta;
  createInitialState(
    players: readonly PlayerInfo[],
    settings: RoomSettings,
    previousWinnerId?: string,
  ): TState;
  applyAction(
    state: TState,
    playerId: string,
    action: TAction,
    betMultiplier: number,
  ): GameActionResult<TState>;
  getPlayerView(state: TState, playerId: string): TPublicView;
}

export interface RoomPublicState {
  readonly code: string;
  readonly phase: 'lobby' | 'playing';
  readonly settings: RoomSettings;
  readonly players: readonly PlayerInfo[];
  readonly roundNumber: number;
  readonly gameMeta: GameMeta;
  readonly lastWinnerId?: string;
}

export interface SessionCredentials {
  readonly playerId: string;
  readonly reconnectToken: string;
  readonly roomCode: string;
  readonly nickname: string;
  readonly avatar?: string;
}

export type AckResult<T = void> =
  | ({ readonly ok: true } & (T extends void ? object : { readonly data: T }))
  | { readonly ok: false; readonly error: string };

export interface ServerInfoResponse {
  readonly lanUrl: string;
  readonly port: number;
  readonly games: readonly GameMeta[];
}

export interface ClientToServerEvents {
  'room:create': (
    payload: { nickname: string; avatar?: string; gameId?: GameId; betMultiplier?: number },
    ack: (res: AckResult<{ session: SessionCredentials; room: RoomPublicState }>) => void,
  ) => void;
  'room:join': (
    payload: { roomCode: string; nickname: string; avatar?: string },
    ack: (res: AckResult<{ session: SessionCredentials; room: RoomPublicState }>) => void,
  ) => void;
  'room:reconnect': (
    payload: { roomCode: string; playerId: string; reconnectToken: string },
    ack: (
      res: AckResult<{
        session: SessionCredentials;
        room: RoomPublicState;
        gameView: unknown;
      }>,
    ) => void,
  ) => void;
  'room:leave': (ack: (res: AckResult) => void) => void;
  'room:reset-scores': (ack: (res: AckResult<{ room: RoomPublicState }>) => void) => void;
  'room:add-bot': (ack: (res: AckResult<{ room: RoomPublicState }>) => void) => void;
  'room:remove-bot': (
    payload: { botId: string },
    ack: (res: AckResult<{ room: RoomPublicState }>) => void,
  ) => void;
  'room:update-settings': (
    payload: { betMultiplier?: number; gameId?: GameId },
    ack: (res: AckResult<{ room: RoomPublicState }>) => void,
  ) => void;
  'game:start': (ack: (res: AckResult) => void) => void;
  'game:action': (
    payload: { action: unknown },
    ack: (res: AckResult) => void,
  ) => void;
  'game:return-lobby': (ack: (res: AckResult) => void) => void;
}

export interface ServerToClientEvents {
  'room:state': (room: RoomPublicState) => void;
  'game:view': (view: unknown) => void;
}

export function assertZeroSum(deltas: ScoreDeltaMap): void {
  const sum = Object.values(deltas).reduce((acc, value) => acc + value, 0);
  if (sum !== 0) {
    throw new Error(`Vi phạm bất biến zero-sum: tổng điểm biến động = ${sum} (bắt buộc bằng 0)`);
  }
}

export function normalizeNickname(raw: unknown): { ok: true; value: string } | { ok: false; error: string } {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Tên hiển thị không hợp lệ.' };
  }
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (trimmed.length < 1) {
    return { ok: false, error: 'Vui lòng nhập tên hiển thị.' };
  }
  if (trimmed.length > MAX_NICKNAME_LENGTH) {
    return { ok: false, error: `Tên hiển thị tối đa ${MAX_NICKNAME_LENGTH} ký tự.` };
  }
  return { ok: true, value: trimmed };
}

export function validateBetMultiplier(
  raw: unknown,
): { ok: true; value: number } | { ok: false; error: string } {
  if (typeof raw !== 'number' || !Number.isInteger(raw) || raw < 1 || raw > MAX_BET_MULTIPLIER) {
    return {
      ok: false,
      error: `Hệ số điểm phải là số nguyên từ 1 đến ${MAX_BET_MULTIPLIER.toLocaleString('vi-VN')}.`,
    };
  }
  return { ok: true, value: raw };
}
