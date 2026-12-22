import { describe, expect, it } from 'vitest';
import { findSuggestedPlay, type Card, type Rank, type Suit } from '@boardgame/shared';
import { makeCard } from '../../src/games/sam-loc/cards.js';
import {
  canBeat,
  detectInstantWin,
  findHighestLegalSingle,
  hasAnyLegalPlay,
  identifyCombo,
  isChop,
  isForbiddenTwoFinish,
} from '../../src/games/sam-loc/combo.js';

const c = (rank: Rank, suit: Suit = 'S'): Card => makeCard(rank, suit);

describe('Sâm Lốc combo rules', () => {
  it('nhận diện đúng Rác, Đôi, Sám cô, Tứ quý, 2 Tứ quý', () => {
    expect(identifyCombo([c(7)])?.type).toBe('single');
    expect(identifyCombo([c(9, 'S'), c(9, 'H')])?.type).toBe('pair');
    expect(identifyCombo([c(11, 'S'), c(11, 'C'), c(11, 'D')])?.type).toBe('triple');
    expect(
      identifyCombo([c(4, 'S'), c(4, 'C'), c(4, 'D'), c(4, 'H')])?.type,
    ).toBe('four_of_a_kind');
    expect(
      identifyCombo([
        c(4, 'S'),
        c(4, 'C'),
        c(4, 'D'),
        c(4, 'H'),
        c(8, 'S'),
        c(8, 'C'),
        c(8, 'D'),
        c(8, 'H'),
      ])?.type,
    ).toBe('double_four_of_a_kind');
  });

  it('xử lý sảnh A-2-3 nhỏ nhất, 2-3-4, Q-K-A lớn nhất và cấm K-A-2 / Q-K-A-2', () => {
    const a23 = identifyCombo([c(14), c(15), c(3)]);
    const s234 = identifyCombo([c(15), c(3), c(4)]);
    const s345 = identifyCombo([c(3), c(4), c(5)]);
    const qka = identifyCombo([c(12), c(13), c(14)]);

    expect(a23).toMatchObject({ type: 'straight', highRank: 3, length: 3 });
    expect(s234).toMatchObject({ type: 'straight', highRank: 4, length: 3 });
    expect(s345).toMatchObject({ type: 'straight', highRank: 5, length: 3 });
    expect(qka).toMatchObject({ type: 'straight', highRank: 14, length: 3 });

    expect(canBeat(s234!, a23!)).toBe(true);
    expect(canBeat(s345!, s234!)).toBe(true);
    expect(canBeat(qka!, s345!)).toBe(true);

    // Invalid wrapping straights
    expect(identifyCombo([c(13), c(14), c(15)])).toBeNull(); // K-A-2
    expect(identifyCombo([c(12), c(13), c(14), c(15)])).toBeNull(); // Q-K-A-2
    expect(identifyCombo([c(3), c(4)])).toBeNull(); // Too short
  });

  it('không phân biệt chất và không cho sảnh khác độ dài chặn nhau', () => {
    const fiveSpades = identifyCombo([c(5, 'S')])!;
    const fiveHearts = identifyCombo([c(5, 'H')])!;
    expect(canBeat(fiveHearts, fiveSpades)).toBe(false);

    const s3 = identifyCombo([c(3), c(4), c(5)])!;
    const s4 = identifyCombo([c(6), c(7), c(8), c(9)])!;
    expect(canBeat(s4, s3)).toBe(false);
  });

  it('áp dụng đúng luật chặt 2, chặt đôi 2 và chặt tứ quý', () => {
    const two = identifyCombo([c(15, 'H')])!;
    const pairTwo = identifyCombo([c(15, 'S'), c(15, 'H')])!;
    const quad4 = identifyCombo([c(4, 'S'), c(4, 'C'), c(4, 'D'), c(4, 'H')])!;
    const quad9 = identifyCombo([c(9, 'S'), c(9, 'C'), c(9, 'D'), c(9, 'H')])!;
    const doubleQuad = identifyCombo([
      c(4, 'S'),
      c(4, 'C'),
      c(4, 'D'),
      c(4, 'H'),
      c(9, 'S'),
      c(9, 'C'),
      c(9, 'D'),
      c(9, 'H'),
    ])!;

    expect(canBeat(quad4, two)).toBe(true);
    expect(isChop(quad4, two)).toBe(true);

    expect(canBeat(quad4, pairTwo)).toBe(false);
    expect(canBeat(doubleQuad, pairTwo)).toBe(true);
    expect(isChop(doubleQuad, pairTwo)).toBe(true);

    expect(canBeat(quad9, quad4)).toBe(true);
    expect(isChop(quad9, quad4)).toBe(true);
    expect(canBeat(quad4, quad9)).toBe(false);
  });

  it('kiểm tra đúng luật Cấm về 2', () => {
    const singleTwo = identifyCombo([c(15, 'S')])!;
    const pairTwo = identifyCombo([c(15, 'S'), c(15, 'H')])!;
    const singleAce = identifyCombo([c(14, 'S')])!;

    expect(isForbiddenTwoFinish(singleTwo, 1)).toBe(true);
    expect(isForbiddenTwoFinish(pairTwo, 2)).toBe(true);
    expect(isForbiddenTwoFinish(singleTwo, 2)).toBe(false);
    expect(isForbiddenTwoFinish(singleAce, 1)).toBe(false);
  });

  it('nhận diện đủ 5 loại Ăn trắng theo đúng thứ tự ưu tiên', () => {
    const fourTwos: Card[] = [
      c(15, 'S'),
      c(15, 'C'),
      c(15, 'D'),
      c(15, 'H'),
      c(3, 'S'),
      c(4, 'C'),
      c(6, 'D'),
      c(8, 'H'),
      c(10, 'S'),
      c(12, 'C'),
    ];
    expect(detectInstantWin(fourTwos)?.type).toBe('four_twos');

    const dragon: Card[] = [
      c(3, 'S'),
      c(4, 'H'),
      c(5, 'S'),
      c(6, 'H'),
      c(7, 'S'),
      c(8, 'H'),
      c(9, 'S'),
      c(10, 'H'),
      c(11, 'S'),
      c(12, 'H'),
    ];
    expect(detectInstantWin(dragon)?.type).toBe('dragon_straight');

    const sameColor: Card[] = [
      c(3, 'H'),
      c(3, 'D'),
      c(5, 'H'),
      c(7, 'D'),
      c(9, 'H'),
      c(10, 'D'),
      c(11, 'H'),
      c(13, 'D'),
      c(14, 'H'),
      c(15, 'D'),
    ];
    expect(detectInstantWin(sameColor)?.type).toBe('same_color');

    const threeTriples: Card[] = [
      c(3, 'S'),
      c(3, 'C'),
      c(3, 'H'),
      c(6, 'S'),
      c(6, 'C'),
      c(6, 'D'),
      c(9, 'S'),
      c(9, 'H'),
      c(9, 'D'),
      c(12, 'S'),
    ];
    expect(detectInstantWin(threeTriples)?.type).toBe('three_triples');

    const fivePairs: Card[] = [
      c(3, 'S'),
      c(3, 'H'),
      c(5, 'S'),
      c(5, 'H'),
      c(7, 'S'),
      c(7, 'H'),
      c(9, 'S'),
      c(9, 'H'),
      c(11, 'S'),
      c(11, 'H'),
    ];
    expect(detectInstantWin(fivePairs)?.type).toBe('five_pairs');
  });

  it('tìm đúng lá lẻ cao nhất để giữ cửa Báo 1', () => {
    const hand = [c(4), c(9), c(14), c(15)];
    const target = identifyCombo([c(10)])!;
    expect(findHighestLegalSingle(hand, target)?.rank).toBe(15);
    expect(findHighestLegalSingle([c(4), c(9)], target)).toBeNull();
  });

  it('gợi ý đúng khi không còn bài chặn (hasAnyLegalPlay)', () => {
    const targetTwo = identifyCombo([c(15, 'H')])!;
    expect(hasAnyLegalPlay([c(3), c(8), c(14)], targetTwo)).toBe(false);
    expect(
      hasAnyLegalPlay([c(5, 'S'), c(5, 'C'), c(5, 'D'), c(5, 'H')], targetTwo),
    ).toBe(true);
    // Only 2 left on free turn => forbidden finish => false
    expect(hasAnyLegalPlay([c(15, 'S')], null)).toBe(false);
    // Straight beating target
    const targetStraight = identifyCombo([c(3), c(4), c(5)])!;
    expect(hasAnyLegalPlay([c(15), c(3), c(4)], targetStraight)).toBe(false); // 2-3-4 (high 4) cannot beat 3-4-5 (high 5)
    expect(hasAnyLegalPlay([c(4), c(5), c(6)], targetStraight)).toBe(true);
  });

  it('gợi ý đúng nước đánh nhỏ nhất hợp lệ và ưu tiên lá giữ cửa Báo 1', () => {
    const hand = [c(4), c(7), c(10), c(14)];
    const target = identifyCombo([c(6)])!;

    expect(findSuggestedPlay(hand, target)).toEqual(['7S']);
    expect(
      findSuggestedPlay(hand, target, { mustBlockBaoOneCardId: '14S' }),
    ).toEqual(['14S']);
    expect(findSuggestedPlay([c(3), c(4)], identifyCombo([c(15, 'H')])!)).toBeNull();
  });
});
