import {
  assertZeroSum,
  type Card,
  type PlayerInfo,
  type PlayerRoundBreakdown,
  type RoundEndReason,
  type RoundResult,
  type ScoreDeltaMap,
} from '@boardgame/shared';
import { countQuads, countTwos } from './combo.js';

export const SCORE_FACTOR = {
  THOI_TWO: 5,
  THOI_QUAD: 10,
  CONG: 15,
  CHAT: 15,
  AN_TRANG: 20,
  BAO_SAM: 20,
} as const;

function zeroMap(players: readonly PlayerInfo[]): ScoreDeltaMap {
  const map: ScoreDeltaMap = {};
  for (const p of players) {
    map[p.id] = 0;
  }
  return map;
}

function addDeltaMaps(a: ScoreDeltaMap, b: ScoreDeltaMap): ScoreDeltaMap {
  const merged: ScoreDeltaMap = { ...a };
  for (const [id, value] of Object.entries(b)) {
    merged[id] = (merged[id] ?? 0) + value;
  }
  assertZeroSum(merged);
  return merged;
}

export function scoreChat(
  offenderId: string,
  chopperId: string,
  chopCount: number,
  betMultiplier: number,
): ScoreDeltaMap {
  const amount = SCORE_FACTOR.CHAT * chopCount * betMultiplier;
  const deltas: ScoreDeltaMap = {
    [offenderId]: -amount,
    [chopperId]: amount,
  };
  assertZeroSum(deltas);
  return deltas;
}

export function buildInstantWinResult(
  players: readonly PlayerInfo[],
  hands: Record<string, readonly Card[]>,
  winnerId: string,
  instantLabel: string,
  betMultiplier: number,
  chatDeltas: ScoreDeltaMap,
): { deltas: ScoreDeltaMap; result: RoundResult } {
  const deltas = zeroMap(players);
  const perLoser = SCORE_FACTOR.AN_TRANG * betMultiplier;
  const tagsByPlayer: Record<string, string[]> = {};

  for (const p of players) {
    if (p.id === winnerId) {
      tagsByPlayer[p.id] = [`Ăn trắng: ${instantLabel}`];
    } else {
      deltas[p.id] -= perLoser;
      deltas[winnerId] += perLoser;
      tagsByPlayer[p.id] = [`Thua Ăn trắng (-${perLoser})`];
    }
  }

  assertZeroSum(deltas);
  const totalDeltas = addDeltaMaps(deltas, chatDeltas);
  const winner = players.find((p) => p.id === winnerId)!;

  return {
    deltas,
    result: {
      reason: 'instant_win',
      winnerId,
      summary: `${winner.nickname} Ăn trắng (${instantLabel})!`,
      breakdowns: players.map((p) => ({
        playerId: p.id,
        nickname: p.nickname,
        delta: totalDeltas[p.id] ?? 0,
        remainingCards: hands[p.id]?.length ?? 0,
        tags: tagsByPlayer[p.id] ?? [],
        revealedHand: hands[p.id] ?? [],
      })),
      totalDeltaCheck: Object.values(totalDeltas).reduce((s, v) => s + v, 0),
    },
  };
}

export function buildBaoSamSuccessResult(
  players: readonly PlayerInfo[],
  hands: Record<string, readonly Card[]>,
  winnerId: string,
  betMultiplier: number,
  chatDeltas: ScoreDeltaMap,
): { deltas: ScoreDeltaMap; result: RoundResult } {
  const deltas = zeroMap(players);
  const perLoser = SCORE_FACTOR.BAO_SAM * betMultiplier;
  const tagsByPlayer: Record<string, string[]> = {};

  for (const p of players) {
    if (p.id === winnerId) {
      tagsByPlayer[p.id] = ['Báo Sâm thành công'];
    } else {
      deltas[p.id] -= perLoser;
      deltas[winnerId] += perLoser;
      tagsByPlayer[p.id] = [`Thua Báo Sâm (-${perLoser})`];
    }
  }

  assertZeroSum(deltas);
  const totalDeltas = addDeltaMaps(deltas, chatDeltas);
  const winner = players.find((p) => p.id === winnerId)!;

  return {
    deltas,
    result: {
      reason: 'bao_sam_success',
      winnerId,
      summary: `${winner.nickname} Báo Sâm thành công!`,
      breakdowns: players.map((p) => ({
        playerId: p.id,
        nickname: p.nickname,
        delta: totalDeltas[p.id] ?? 0,
        remainingCards: hands[p.id]?.length ?? 0,
        tags: tagsByPlayer[p.id] ?? [],
        revealedHand: hands[p.id] ?? [],
      })),
      totalDeltaCheck: Object.values(totalDeltas).reduce((s, v) => s + v, 0),
    },
  };
}

export function buildDenSamResult(
  players: readonly PlayerInfo[],
  hands: Record<string, readonly Card[]>,
  declarerId: string,
  blockerId: string,
  betMultiplier: number,
  chatDeltas: ScoreDeltaMap,
): { deltas: ScoreDeltaMap; result: RoundResult } {
  const deltas = zeroMap(players);
  const otherCount = Math.max(1, players.length - 1);
  const penalty = SCORE_FACTOR.BAO_SAM * otherCount * betMultiplier;

  deltas[declarerId] -= penalty;
  deltas[blockerId] += penalty;
  assertZeroSum(deltas);

  const totalDeltas = addDeltaMaps(deltas, chatDeltas);
  const declarer = players.find((p) => p.id === declarerId)!;
  const blocker = players.find((p) => p.id === blockerId)!;

  return {
    deltas,
    result: {
      reason: 'den_sam',
      winnerId: blockerId,
      summary: `${blocker.nickname} bắt Sâm thành công! ${declarer.nickname} đền trọn làng.`,
      breakdowns: players.map((p) => {
        const tags: string[] = [];
        if (p.id === blockerId) tags.push(`Bắt Sâm (+${penalty})`);
        else if (p.id === declarerId) tags.push(`Đền Sâm (-${penalty})`);
        else tags.push('Hòa (0)');

        return {
          playerId: p.id,
          nickname: p.nickname,
          delta: totalDeltas[p.id] ?? 0,
          remainingCards: hands[p.id]?.length ?? 0,
          tags,
          revealedHand: hands[p.id] ?? [],
        };
      }),
      totalDeltaCheck: Object.values(totalDeltas).reduce((s, v) => s + v, 0),
    },
  };
}

export function buildNormalOrDenLangResult(
  players: readonly PlayerInfo[],
  hands: Record<string, readonly Card[]>,
  cardsPlayedCount: Record<string, number>,
  winnerId: string,
  betMultiplier: number,
  chatDeltas: ScoreDeltaMap,
  denLangKeeperId?: string,
): { deltas: ScoreDeltaMap; result: RoundResult } {
  const deltas = zeroMap(players);
  const tagsByPlayer: Record<string, string[]> = {};
  let totalVillageLoss = 0;

  for (const p of players) {
    if (p.id === winnerId) {
      tagsByPlayer[p.id] = ['Về nhất'];
      continue;
    }

    const hand = hands[p.id] ?? [];
    const played = cardsPlayedCount[p.id] ?? 0;
    const isCong = played === 0;
    const twoCount = countTwos(hand);
    const quadCount = countQuads(hand);

    const tags: string[] = [];
    let loss = 0;

    if (isCong) {
      const congFee = SCORE_FACTOR.CONG * betMultiplier;
      loss += congFee;
      tags.push(`Cóng (-${congFee})`);
    } else {
      const cardFee = hand.length * betMultiplier;
      loss += cardFee;
      tags.push(`Còn ${hand.length} lá (-${cardFee})`);
    }

    if (twoCount > 0) {
      const twoFee = twoCount * SCORE_FACTOR.THOI_TWO * betMultiplier;
      loss += twoFee;
      tags.push(`Thối ${twoCount} con 2 (-${twoFee})`);
    }

    if (quadCount > 0) {
      const quadFee = quadCount * SCORE_FACTOR.THOI_QUAD * betMultiplier;
      loss += quadFee;
      tags.push(`Thối ${quadCount} Tứ quý (-${quadFee})`);
    }

    if (denLangKeeperId) {
      totalVillageLoss += loss;
      tagsByPlayer[p.id] = p.id === denLangKeeperId ? [] : ['Được miễn (Đền làng)'];
    } else {
      deltas[p.id] -= loss;
      deltas[winnerId] += loss;
      tagsByPlayer[p.id] = tags;
    }
  }

  let reason: RoundEndReason = 'normal';
  const winner = players.find((p) => p.id === winnerId)!;
  let summary = `${winner.nickname} về nhất!`;

  if (denLangKeeperId) {
    reason = 'den_lang';
    deltas[denLangKeeperId] -= totalVillageLoss;
    deltas[winnerId] += totalVillageLoss;
    tagsByPlayer[denLangKeeperId] = [`Đền làng (-${totalVillageLoss})`];
    const keeper = players.find((p) => p.id === denLangKeeperId)!;
    summary = `${keeper.nickname} bỏ chặn Báo 1 — đền thay cả làng cho ${winner.nickname}!`;
  }

  assertZeroSum(deltas);
  const totalDeltas = addDeltaMaps(deltas, chatDeltas);

  const breakdowns: PlayerRoundBreakdown[] = players.map((p) => {
    const tags = [...(tagsByPlayer[p.id] ?? [])];
    const chatDelta = chatDeltas[p.id] ?? 0;
    if (chatDelta > 0) tags.push(`Chặt (+${chatDelta})`);
    if (chatDelta < 0) tags.push(`Bị chặt (${chatDelta})`);

    return {
      playerId: p.id,
      nickname: p.nickname,
      delta: totalDeltas[p.id] ?? 0,
      remainingCards: hands[p.id]?.length ?? 0,
      tags,
      revealedHand: hands[p.id] ?? [],
    };
  });

  return {
    deltas,
    result: {
      reason,
      winnerId,
      summary,
      breakdowns,
      totalDeltaCheck: Object.values(totalDeltas).reduce((s, v) => s + v, 0),
    },
  };
}
