export type GemColor = 'white' | 'blue' | 'green' | 'red' | 'black';
export type TokenColor = GemColor | 'gold';
export type CardTier = 1 | 2 | 3;

export const GEM_COLORS: readonly GemColor[] = ['white', 'blue', 'green', 'red', 'black'];
export const TOKEN_COLORS: readonly TokenColor[] = ['gold', 'black', 'red', 'green', 'blue', 'white'];

export const GEM_LABEL_VI: Record<TokenColor, string> = {
  white: 'Kim cương',
  blue: 'Sapphire',
  green: 'Lục bảo',
  red: 'Ruby',
  black: 'Mã não',
  gold: 'Vàng',
};

export type GemCounts = Record<GemColor, number>;
export type TokenCounts = Record<TokenColor, number>;

export interface SplendorCard {
  readonly id: string;
  readonly tier: CardTier;
  readonly bonus: GemColor;
  readonly points: number;
  readonly cost: GemCounts;
}

export interface NobleTile {
  readonly id: string;
  readonly name: string;
  readonly points: number;
  readonly requirement: GemCounts;
}

export type SplendorAction =
  | { readonly type: 'take_tokens'; readonly tokens: Partial<Record<GemColor, number>> }
  | {
      readonly type: 'reserve_card';
      readonly source: { readonly kind: 'market'; readonly cardId: string } | { readonly kind: 'deck'; readonly tier: CardTier };
    }
  | { readonly type: 'buy_card'; readonly cardId: string; readonly fromReserved?: boolean }
  | { readonly type: 'discard_tokens'; readonly tokens: Partial<TokenCounts> }
  | { readonly type: 'choose_noble'; readonly nobleId: string };

export type SplendorPendingStep =
  | { readonly type: 'discard_tokens'; readonly playerId: string; readonly excess: number }
  | { readonly type: 'choose_noble'; readonly playerId: string; readonly nobleIds: readonly string[] };

export interface SplendorPlayerPublic {
  readonly playerId: string;
  readonly nickname: string;
  readonly avatar?: string;
  readonly seatIndex: number;
  readonly connected: boolean;
  readonly isBot: boolean;
  readonly points: number;
  readonly tokens: TokenCounts;
  readonly bonuses: GemCounts;
  readonly purchasedCount: number;
  readonly reservedCount: number;
  readonly reservedPublicCards: readonly SplendorCard[];
  readonly nobles: readonly NobleTile[];
}

export interface SplendorStanding {
  readonly playerId: string;
  readonly nickname: string;
  readonly avatar?: string;
  readonly isBot: boolean;
  readonly points: number;
  readonly purchasedCount: number;
  readonly noblesCount: number;
  readonly rank: number;
}

export interface SplendorResult {
  readonly winnerId: string;
  readonly summary: string;
  readonly standings: readonly SplendorStanding[];
}

export interface SplendorPlayerView {
  readonly phase: 'playing' | 'finished';
  readonly bank: TokenCounts;
  readonly market: Record<CardTier, readonly (SplendorCard | null)[]>;
  readonly deckCounts: Record<CardTier, number>;
  readonly nobles: readonly NobleTile[];
  readonly players: readonly SplendorPlayerPublic[];
  readonly myReservedCards: readonly SplendorCard[];
  readonly currentTurnId: string | null;
  readonly pendingStep: SplendorPendingStep | null;
  readonly finalRoundTriggered: boolean;
  readonly lastEvent: string | null;
  readonly result: SplendorResult | null;
}

export function emptyGemCounts(): GemCounts {
  return { white: 0, blue: 0, green: 0, red: 0, black: 0 };
}

export function emptyTokenCounts(): TokenCounts {
  return { white: 0, blue: 0, green: 0, red: 0, black: 0, gold: 0 };
}

export function totalTokens(tokens: TokenCounts): number {
  return (
    tokens.white +
    tokens.blue +
    tokens.green +
    tokens.red +
    tokens.black +
    tokens.gold
  );
}

export function computePayment(
  card: SplendorCard,
  tokens: TokenCounts,
  bonuses: GemCounts,
): { canAfford: boolean; payment: TokenCounts; goldNeeded: number } {
  const payment: TokenCounts = emptyTokenCounts();
  let goldNeeded = 0;

  for (const color of GEM_COLORS) {
    const netCost = Math.max(0, card.cost[color] - bonuses[color]);
    const payFromColor = Math.min(netCost, tokens[color]);
    payment[color] = payFromColor;
    goldNeeded += netCost - payFromColor;
  }

  payment.gold = goldNeeded;
  return {
    canAfford: goldNeeded <= tokens.gold,
    payment,
    goldNeeded,
  };
}

export function meetsNobleRequirement(bonuses: GemCounts, noble: NobleTile): boolean {
  for (const color of GEM_COLORS) {
    if (bonuses[color] < noble.requirement[color]) return false;
  }
  return true;
}

export function validateTakeTokens(
  bank: TokenCounts,
  requested: Partial<Record<GemColor, number>>,
): { ok: true } | { ok: false; error: string } {
  const entries = GEM_COLORS.map((color) => [color, requested[color] ?? 0] as const).filter(
    ([, count]) => count !== 0,
  );

  if (entries.length === 0) {
    return { ok: false, error: 'Vui lòng chọn đá quý cần lấy.' };
  }

  for (const [color, count] of entries) {
    if (!Number.isInteger(count) || count < 0 || count > 2) {
      return { ok: false, error: `Số lượng đá ${GEM_LABEL_VI[color]} không hợp lệ.` };
    }
    if (bank[color] < count) {
      return { ok: false, error: `Ngân hàng không đủ đá ${GEM_LABEL_VI[color]}.` };
    }
  }

  const total = entries.reduce((sum, [, count]) => sum + count, 0);

  // Rule A: Take 2 of the same color (requires >= 4 in bank)
  if (entries.length === 1 && entries[0][1] === 2) {
    const [color] = entries[0];
    if (bank[color] < 4) {
      return {
        ok: false,
        error: `Chỉ được lấy 2 viên ${GEM_LABEL_VI[color]} khi ngân hàng còn từ 4 viên trở lên.`,
      };
    }
    return { ok: true };
  }

  // Rule B: Take up to 3 different colors (1 each; < 3 allowed only when fewer colors remain)
  if (entries.every(([, count]) => count === 1) && total >= 1 && total <= 3) {
    const availableDistinctColors = GEM_COLORS.filter((c) => bank[c] > 0).length;
    if (total < 3 && total < availableDistinctColors) {
      return { ok: false, error: 'Hãy chọn đủ 3 màu đá khác nhau.' };
    }
    return { ok: true };
  }

  return {
    ok: false,
    error: 'Chỉ được lấy 3 đá khác màu hoặc 2 đá cùng màu (khi còn ≥ 4 viên).',
  };
}
