import {
  GEM_COLORS,
  TOKEN_COLORS,
  computePayment,
  totalTokens,
  type GemColor,
  type SplendorAction,
  type SplendorCard,
  type TokenCounts,
} from '@boardgame/shared';
import { SPLENDOR_MAX_RESERVED, type SplendorState } from './engine.js';

function missingTokensForCard(
  card: SplendorCard,
  tokens: TokenCounts,
  bonuses: Record<GemColor, number>,
): { totalMissing: number; needs: Record<GemColor, number> } {
  const needs: Record<GemColor, number> = {
    white: 0,
    blue: 0,
    green: 0,
    red: 0,
    black: 0,
  };
  let totalMissing = 0;

  for (const color of GEM_COLORS) {
    const net = Math.max(0, card.cost[color] - bonuses[color]);
    const deficit = Math.max(0, net - tokens[color]);
    needs[color] = deficit;
    totalMissing += deficit;
  }

  return { totalMissing, needs };
}

export function chooseSplendorBotAction(
  state: SplendorState,
  botId: string,
): SplendorAction | null {
  if (state.phase !== 'playing') return null;
  if (state.seatOrder[state.currentTurnIndex] !== botId) return null;

  const bot = state.players[botId];
  if (!bot) return null;

  // Step 1: Discard excess tokens down to 10 (keep gold, drop colors with most surplus)
  if (state.pendingStep?.type === 'discard_tokens' && state.pendingStep.playerId === botId) {
    let remaining = state.pendingStep.excess;
    const discard: Partial<TokenCounts> = {};
    const orderedColors = [...TOKEN_COLORS].sort((a, b) => {
      if (a === 'gold') return 1;
      if (b === 'gold') return -1;
      return bot.tokens[b] - bot.tokens[a];
    });

    for (const color of orderedColors) {
      if (remaining <= 0) break;
      const take = Math.min(bot.tokens[color], remaining);
      if (take > 0) {
        discard[color] = take;
        remaining -= take;
      }
    }
    return { type: 'discard_tokens', tokens: discard };
  }

  // Step 2: Choose first eligible noble
  if (state.pendingStep?.type === 'choose_noble' && state.pendingStep.playerId === botId) {
    return { type: 'choose_noble', nobleId: state.pendingStep.nobleIds[0] };
  }

  // Step 3: Buy the highest-value affordable card (prefer higher prestige, then lower tier/bonus synergy)
  const marketCards: SplendorCard[] = [
    ...state.market[3],
    ...state.market[2],
    ...state.market[1],
  ].filter((c): c is SplendorCard => c !== null);

  const affordableOptions: Array<{ card: SplendorCard; fromReserved: boolean; score: number }> = [];
  const scoreCard = (card: SplendorCard) => {
    const nobleHelp = state.nobles.reduce(
      (sum, n) => sum + (bot.bonuses[card.bonus] < n.requirement[card.bonus] ? 1.5 : 0),
      0,
    );
    return card.points * 10 + nobleHelp + (4 - card.tier) * 0.5;
  };

  for (const r of bot.reserved) {
    if (computePayment(r.card, bot.tokens, bot.bonuses).canAfford) {
      affordableOptions.push({ card: r.card, fromReserved: true, score: scoreCard(r.card) + 1 });
    }
  }
  for (const card of marketCards) {
    if (computePayment(card, bot.tokens, bot.bonuses).canAfford) {
      affordableOptions.push({ card, fromReserved: false, score: scoreCard(card) });
    }
  }

  if (affordableOptions.length > 0) {
    affordableOptions.sort((a, b) => b.score - a.score);
    const best = affordableOptions[0];
    return { type: 'buy_card', cardId: best.card.id, fromReserved: best.fromReserved };
  }

  // Step 4: Take tokens targeting the closest reachable card
  const targetCards = [...marketCards].sort((a, b) => {
    const ma = missingTokensForCard(a, bot.tokens, bot.bonuses).totalMissing;
    const mb = missingTokensForCard(b, bot.tokens, bot.bonuses).totalMissing;
    if (ma !== mb) return ma - mb;
    return b.points - a.points;
  });

  const target = targetCards[0];
  const colorPriority = new Map<GemColor, number>();
  for (const c of GEM_COLORS) colorPriority.set(c, 0);
  if (target) {
    const { needs } = missingTokensForCard(target, bot.tokens, bot.bonuses);
    for (const c of GEM_COLORS) {
      colorPriority.set(c, (colorPriority.get(c) ?? 0) + needs[c] * 3);
    }
  }
  for (const card of targetCards.slice(1, 5)) {
    const { needs } = missingTokensForCard(card, bot.tokens, bot.bonuses);
    for (const c of GEM_COLORS) {
      colorPriority.set(c, (colorPriority.get(c) ?? 0) + needs[c]);
    }
  }

  const availableColors = GEM_COLORS.filter((c) => state.bank[c] > 0).sort(
    (a, b) => (colorPriority.get(b) ?? 0) - (colorPriority.get(a) ?? 0),
  );

  // Take 2 same if a high-priority color needs >= 2 and bank has >= 4 and won't badly overflow
  if (totalTokens(bot.tokens) <= 8) {
    for (const c of availableColors) {
      const needed = target ? missingTokensForCard(target, bot.tokens, bot.bonuses).needs[c] : 0;
      if (needed >= 2 && state.bank[c] >= 4) {
        return { type: 'take_tokens', tokens: { [c]: 2 } };
      }
    }
  }

  // Otherwise take up to 3 distinct colors
  if (availableColors.length > 0 && totalTokens(bot.tokens) < 10) {
    const chosen: Partial<Record<GemColor, number>> = {};
    for (const c of availableColors.slice(0, 3)) {
      chosen[c] = 1;
    }
    return { type: 'take_tokens', tokens: chosen };
  }

  // Step 5: Reserve a valuable card if allowed
  if (bot.reserved.length < SPLENDOR_MAX_RESERVED) {
    const highCard = marketCards.sort((a, b) => b.points - a.points)[0];
    if (highCard) {
      return { type: 'reserve_card', source: { kind: 'market', cardId: highCard.id } };
    }
    for (const tier of [1, 2, 3] as const) {
      if (state.decks[tier].length > 0) {
        return { type: 'reserve_card', source: { kind: 'deck', tier } };
      }
    }
  }

  // Last resort: take 3 distinct tokens even if it triggers discard
  if (availableColors.length > 0) {
    const chosen: Partial<Record<GemColor, number>> = {};
    for (const c of availableColors.slice(0, 3)) {
      chosen[c] = 1;
    }
    return { type: 'take_tokens', tokens: chosen };
  }

  return null;
}
