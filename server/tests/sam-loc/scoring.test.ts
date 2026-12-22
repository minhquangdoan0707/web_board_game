import { describe, expect, it } from 'vitest';
import type { Card, PlayerInfo, Rank, Suit } from '@boardgame/shared';
import { makeCard } from '../../src/games/sam-loc/cards.js';
import {
  buildBaoSamSuccessResult,
  buildDenSamResult,
  buildInstantWinResult,
  buildNormalOrDenLangResult,
  scoreChat,
} from '../../src/games/sam-loc/scoring.js';

const c = (rank: Rank, suit: Suit = 'S'): Card => makeCard(rank, suit);

const players4: PlayerInfo[] = [
  { id: 'p1', nickname: 'Minh', seatIndex: 0, connected: true, isHost: true, isBot: false, totalScore: 0 },
  { id: 'p2', nickname: 'An', seatIndex: 1, connected: true, isHost: false, isBot: false, totalScore: 0 },
  { id: 'p3', nickname: 'Bình', seatIndex: 2, connected: true, isHost: false, isBot: false, totalScore: 0 },
  { id: 'p4', nickname: 'Chi', seatIndex: 3, connected: true, isHost: false, isBot: false, totalScore: 0 },
];

const sum = (map: Record<string, number>) => Object.values(map).reduce((a, b) => a + b, 0);

describe('Sâm Lốc zero-sum scoring', () => {
  it('tính thắng thường, thối 2, thối tứ quý và cóng nhân hệ số cược', () => {
    const hands: Record<string, Card[]> = {
      p1: [],
      p2: [c(4), c(5), c(15, 'H')], // 3 lá + thối 1 con 2 => (3 + 5) * 2 = 16
      p3: [
        c(6, 'S'),
        c(6, 'C'),
        c(6, 'D'),
        c(6, 'H'),
        c(7),
      ], // 5 lá + thối 1 tứ quý => (5 + 10) * 2 = 30
      p4: [c(3), c(4), c(5), c(6), c(7), c(8), c(9), c(10), c(11), c(15, 'S')], // cóng (0 lá đánh) + 1 con 2 => (15 + 5) * 2 = 40
    };
    const played = { p1: 10, p2: 7, p3: 5, p4: 0 };

    const { deltas, result } = buildNormalOrDenLangResult(
      players4,
      hands,
      played,
      'p1',
      2,
      { p1: 0, p2: 0, p3: 0, p4: 0 },
    );

    expect(deltas).toEqual({ p1: 86, p2: -16, p3: -30, p4: -40 });
    expect(sum(deltas)).toBe(0);
    expect(result.totalDeltaCheck).toBe(0);
  });

  it('tính Đền Sâm trả 100% 20 * (N - 1) * bet cho riêng người chặn', () => {
    const hands: Record<string, Card[]> = {
      p1: [c(3), c(4)],
      p2: [c(5), c(6)],
      p3: [c(7), c(8)],
      p4: [c(9), c(10)],
    };
    const { deltas, result } = buildDenSamResult(
      players4,
      hands,
      'p1',
      'p3',
      5,
      { p1: 0, p2: 0, p3: 0, p4: 0 },
    );

    // 20 * (4 - 1) * 5 = 300
    expect(deltas).toEqual({ p1: -300, p2: 0, p3: 300, p4: 0 });
    expect(sum(deltas)).toBe(0);
    expect(result.reason).toBe('den_sam');
    expect(result.winnerId).toBe('p3');
  });

  it('tính Đền làng gánh toàn bộ điểm thua của làng', () => {
    const hands: Record<string, Card[]> = {
      p1: [],
      p2: [c(4), c(5)], // 2 lá
      p3: [c(6), c(15, 'H')], // 2 + 5 = 7
      p4: [c(7), c(8), c(9)], // 3 lá
    };
    const played = { p1: 10, p2: 8, p3: 8, p4: 7 };
    const { deltas, result } = buildNormalOrDenLangResult(
      players4,
      hands,
      played,
      'p1',
      1,
      { p1: 0, p2: 0, p3: 0, p4: 0 },
      'p2',
    );

    // Tổng làng = 2 + 7 + 3 = 12
    expect(deltas).toEqual({ p1: 12, p2: -12, p3: 0, p4: 0 });
    expect(sum(deltas)).toBe(0);
    expect(result.reason).toBe('den_lang');
  });

  it('tính Ăn trắng, Báo Sâm thành công và Chặt chồng luôn zero-sum', () => {
    const emptyHands = { p1: [], p2: [c(3)], p3: [c(4)], p4: [c(5)] };
    const instant = buildInstantWinResult(
      players4,
      emptyHands,
      'p1',
      'Sảnh rồng',
      3,
      { p1: 0, p2: 0, p3: 0, p4: 0 },
    );
    expect(instant.deltas).toEqual({ p1: 180, p2: -60, p3: -60, p4: -60 });
    expect(sum(instant.deltas)).toBe(0);

    const sam = buildBaoSamSuccessResult(
      players4,
      emptyHands,
      'p2',
      2,
      { p1: 0, p2: 0, p3: 0, p4: 0 },
    );
    expect(sam.deltas).toEqual({ p1: -40, p2: 120, p3: -40, p4: -40 });
    expect(sum(sam.deltas)).toBe(0);

    const chop = scoreChat('p2', 'p4', 2, 10);
    expect(chop).toEqual({ p2: -300, p4: 300 });
    expect(sum(chop)).toBe(0);
  });
});
