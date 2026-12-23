import { describe, expect, it } from 'vitest';
import {
  TOKEN_COLORS,
  totalTokens,
  type PlayerInfo,
  type TokenCounts,
} from '@boardgame/shared';
import { createOfficialNobles, createSplendorDecks } from '../../src/games/splendor/deck.js';
import { chooseSplendorBotAction } from '../../src/games/splendor/bot.js';
import {
  applySplendorAction,
  createSplendorState,
  getSplendorPlayerView,
  initialGemsPerColor,
  type SplendorState,
} from '../../src/games/splendor/engine.js';

function makePlayers(count: number): PlayerInfo[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `p${idx + 1}`,
    nickname: `Player ${idx + 1}`,
    seatIndex: idx,
    connected: true,
    isHost: idx === 0,
    isBot: true,
    totalScore: 0,
  }));
}

function sumAllTokens(state: SplendorState): TokenCounts {
  const sums: TokenCounts = { white: 0, blue: 0, green: 0, red: 0, black: 0, gold: 0 };
  for (const c of TOKEN_COLORS) {
    sums[c] += state.bank[c];
    for (const id of state.seatOrder) {
      sums[c] += state.players[id].tokens[c];
    }
  }
  return sums;
}

describe('Splendor official rules engine', () => {
  it('tạo đúng bộ 90 thẻ gốc (40/30/20) và 10 Quý tộc', () => {
    const decks = createSplendorDecks();
    expect(decks[1]).toHaveLength(40);
    expect(decks[2]).toHaveLength(30);
    expect(decks[3]).toHaveLength(20);
    expect(createOfficialNobles()).toHaveLength(10);
  });

  it('chia đá quý và Quý tộc đúng theo số người chơi (2 / 3 / 4)', () => {
    for (const [count, gems, nobles] of [
      [2, 4, 3],
      [3, 5, 4],
      [4, 7, 5],
    ] as const) {
      const state = createSplendorState(makePlayers(count));
      expect(state.bank).toEqual({
        white: gems,
        blue: gems,
        green: gems,
        red: gems,
        black: gems,
        gold: 5,
      });
      expect(state.nobles).toHaveLength(nobles);
      expect(state.market[1]).toHaveLength(4);
      expect(state.market[2]).toHaveLength(4);
      expect(state.market[3]).toHaveLength(4);
    }
  });

  it('kiểm tra luật lấy 3 đá khác màu, 2 đá cùng màu (>= 4) và từ chối khi < 4', () => {
    const s2 = createSplendorState(makePlayers(2));
    // 2-player bank starts at 4 => taking 2 same is valid once
    const r1 = applySplendorAction(s2, 'p1', {
      type: 'take_tokens',
      tokens: { red: 2 },
    });
    expect(r1.error).toBeUndefined();
    expect(r1.nextState.bank.red).toBe(2);

    // Now red bank is 2 (< 4) => taking 2 red must be rejected
    const r2 = applySplendorAction(r1.nextState, 'p2', {
      type: 'take_tokens',
      tokens: { red: 2 },
    });
    expect(r2.error).toBeTruthy();

    // Taking 3 distinct colors is valid
    const r3 = applySplendorAction(r1.nextState, 'p2', {
      type: 'take_tokens',
      tokens: { white: 1, blue: 1, green: 1 },
    });
    expect(r3.error).toBeUndefined();
  });

  it('đặt cọc tối đa 3 thẻ, nhận 1 vàng và ẩn thẻ rút úp khỏi đối thủ', () => {
    let state = createSplendorState(makePlayers(2));
    // p1 reserves blind from deck tier 3
    let res = applySplendorAction(state, 'p1', {
      type: 'reserve_card',
      source: { kind: 'deck', tier: 3 },
    });
    expect(res.error).toBeUndefined();
    state = res.nextState;
    expect(state.players.p1.tokens.gold).toBe(1);
    expect(state.players.p1.reserved).toHaveLength(1);

    const p2View = getSplendorPlayerView(state, 'p2');
    const p1Public = p2View.players.find((p) => p.playerId === 'p1')!;
    expect(p1Public.reservedCount).toBe(1);
    expect(p1Public.reservedPublicCards).toHaveLength(0);

    const p1View = getSplendorPlayerView(state, 'p1');
    expect(p1View.myReservedCards).toHaveLength(1);
  });

  it('bắt buộc trả bớt đá khi vượt quá 10 viên cuối lượt', () => {
    let state = createSplendorState(makePlayers(4));
    state = {
      ...state,
      players: {
        ...state.players,
        p1: {
          ...state.players.p1,
          tokens: { white: 2, blue: 2, green: 2, red: 2, black: 1, gold: 0 }, // 9 tokens
        },
      },
    };
    const res = applySplendorAction(state, 'p1', {
      type: 'take_tokens',
      tokens: { white: 1, blue: 1, green: 1 }, // => 12 tokens (excess 2)
    });
    expect(res.error).toBeUndefined();
    expect(res.nextState.pendingStep).toEqual({
      type: 'discard_tokens',
      playerId: 'p1',
      excess: 2,
    });

    const badDiscard = applySplendorAction(res.nextState, 'p1', {
      type: 'discard_tokens',
      tokens: { white: 1 },
    });
    expect(badDiscard.error).toBeTruthy();

    const okDiscard = applySplendorAction(res.nextState, 'p1', {
      type: 'discard_tokens',
      tokens: { white: 1, blue: 1 },
    });
    expect(okDiscard.error).toBeUndefined();
    expect(totalTokens(okDiscard.nextState.players.p1.tokens)).toBe(10);
    expect(okDiscard.nextState.pendingStep).toBeNull();
  });

  it('kích hoạt vòng cuối khi đạt >= 15 điểm và phân định hòa bằng ít thẻ hơn', () => {
    let state = createSplendorState(makePlayers(2));
    const freeCard = {
      id: 'test-15',
      tier: 3 as const,
      bonus: 'white' as const,
      points: 5,
      cost: { white: 0, blue: 0, green: 0, red: 0, black: 0 },
    };
    state = {
      ...state,
      market: {
        ...state.market,
        3: [freeCard, ...state.market[3].slice(1)],
      },
      players: {
        ...state.players,
        p1: {
          ...state.players.p1,
          points: 10,
          purchasedCards: Array.from({ length: 4 }, (_, i) => ({ ...freeCard, id: `a${i}`, points: 0 })),
        },
        p2: {
          ...state.players.p2,
          points: 15,
          purchasedCards: Array.from({ length: 6 }, (_, i) => ({ ...freeCard, id: `b${i}`, points: 0 })),
        },
      },
    };

    const res = applySplendorAction(state, 'p1', {
      type: 'buy_card',
      cardId: 'test-15',
    });
    expect(res.error).toBeUndefined();
    expect(res.nextState.finalRoundTriggered).toBe(true);
    expect(res.nextState.phase).toBe('playing'); // p2 still gets their equal turn!

    const p2Turn = applySplendorAction(res.nextState, 'p2', {
      type: 'take_tokens',
      tokens: { white: 1, blue: 1, green: 1 },
    });
    expect(p2Turn.nextState.phase).toBe('finished');
    // Both tied at 15 pts; p1 has 5 cards < p2's 6 cards => p1 wins!
    expect(p2Turn.nextState.result?.winnerId).toBe('p1');
  });

  it('mô phỏng 10 ván 4 Bot liên tiếp luôn kết thúc và bảo toàn tuyệt đối tổng đá quý', () => {
    const players = makePlayers(4);
    const startGemCount = initialGemsPerColor(4);
    let seed = 1337;
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    for (let game = 0; game < 10; game += 1) {
      let state = createSplendorState(players, { rng });
      let steps = 0;

      while (state.phase === 'playing' && steps < 600) {
        steps += 1;
        const activeId = state.seatOrder[state.currentTurnIndex];
        const action = chooseSplendorBotAction(state, activeId);
        if (!action) {
          throw new Error(`Bot không tìm thấy nước đi ở ván ${game + 1}, bước ${steps}`);
        }
        const res = applySplendorAction(state, activeId, action);
        expect(res.error).toBeUndefined();
        state = res.nextState;

        const supply = sumAllTokens(state);
        expect(supply).toEqual({
          white: startGemCount,
          blue: startGemCount,
          green: startGemCount,
          red: startGemCount,
          black: startGemCount,
          gold: 5,
        });
      }

      expect(state.phase).toBe('finished');
      expect(state.result?.standings[0].points).toBeGreaterThanOrEqual(15);
    }
  });
});
