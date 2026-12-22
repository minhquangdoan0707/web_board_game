import { describe, expect, it } from 'vitest';
import { assertZeroSum, type Card, type PlayerInfo, type Rank, type Suit } from '@boardgame/shared';
import { makeCard } from '../../src/games/sam-loc/cards.js';
import { chooseBotAction } from '../../src/games/sam-loc/bot.js';
import {
  applySamLocAction,
  createSamLocState,
  getSamLocPlayerView,
} from '../../src/games/sam-loc/engine.js';

const c = (rank: Rank, suit: Suit = 'S'): Card => makeCard(rank, suit);

const makePlayers = (count: number): PlayerInfo[] =>
  Array.from({ length: count }, (_, idx) => ({
    id: `p${idx + 1}`,
    nickname: `Player ${idx + 1}`,
    seatIndex: idx,
    connected: true,
    isHost: idx === 0,
    isBot: true,
    totalScore: 0,
  }));

describe('Sâm Lốc state machine engine', () => {
  it('phát hiện Ăn trắng ngay khi chia bài và không lộ bài đối thủ khi đang đánh', () => {
    const players = makePlayers(2);
    const instantState = createSamLocState(players, 1, {
      predealtHands: {
        p1: [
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
        ],
        p2: [
          c(3, 'C'),
          c(5, 'C'),
          c(7, 'C'),
          c(9, 'C'),
          c(11, 'C'),
          c(13, 'C'),
          c(3, 'D'),
          c(6, 'D'),
          c(8, 'D'),
          c(14, 'D'),
        ],
      },
    });

    expect(instantState.phase).toBe('finished');
    expect(instantState.roundResult?.reason).toBe('instant_win');
    expect(instantState.players.reduce((s, p) => s + p.totalScore, 0)).toBe(0);

    // Non-instant hand hides opponent cards completely
    const normalState = createSamLocState(players, 1, {
      predealtHands: {
        p1: [c(3, 'S'), c(4, 'C'), c(5, 'D'), c(7, 'H'), c(8, 'S'), c(9, 'C'), c(10, 'D'), c(12, 'H'), c(13, 'S'), c(14, 'C')],
        p2: [c(3, 'H'), c(4, 'D'), c(6, 'S'), c(7, 'C'), c(8, 'D'), c(9, 'H'), c(11, 'S'), c(12, 'C'), c(13, 'D'), c(15, 'H')],
      },
    });
    const view1 = getSamLocPlayerView(normalState, 'p1');
    expect(view1.myHand).toHaveLength(10);
    expect(view1.opponents[0].cardCount).toBe(10);
    expect('hand' in (view1.opponents[0] as object)).toBe(false);
    expect(view1.roundResult).toBeNull();
  });

  it('Báo Sâm bị chặn => kết thúc ngay và Đền Sâm trả 100% cho người chặn', () => {
    const players = makePlayers(3);
    let state = createSamLocState(players, 2, {
      predealtHands: {
        p1: [c(3, 'S'), c(5, 'C'), c(7, 'D'), c(8, 'H'), c(10, 'S'), c(11, 'C'), c(12, 'D'), c(13, 'H'), c(14, 'S'), c(14, 'C')],
        p2: [c(3, 'C'), c(4, 'D'), c(6, 'H'), c(7, 'S'), c(9, 'C'), c(10, 'D'), c(11, 'H'), c(12, 'S'), c(13, 'C'), c(15, 'H')],
        p3: [c(3, 'D'), c(4, 'H'), c(5, 'S'), c(6, 'C'), c(8, 'D'), c(9, 'H'), c(10, 'C'), c(11, 'D'), c(12, 'H'), c(13, 'S')],
      },
    });

    // p1 declares Báo Sâm
    let res = applySamLocAction(state, 'p1', { type: 'bao_sam', declare: true }, 2);
    expect(res.error).toBeUndefined();
    state = res.nextState;
    expect(state.samDeclarerId).toBe('p1');
    expect(state.currentTurnId).toBe('p1');

    // p1 plays single 3S
    res = applySamLocAction(state, 'p1', { type: 'play', cardIds: ['3S'] }, 2);
    expect(res.error).toBeUndefined();
    state = res.nextState;

    // p2 blocks with 15H => Đền Sâm immediately!
    res = applySamLocAction(state, 'p2', { type: 'play', cardIds: ['15H'] }, 2);
    expect(res.error).toBeUndefined();
    expect(res.nextState.phase).toBe('finished');
    expect(res.nextState.roundResult?.reason).toBe('den_sam');
    // 20 * (3 - 1) * 2 = 80 from p1 to p2, p3 = 0
    expect(res.scoreDeltas).toEqual({ p1: -80, p2: 80, p3: 0 });
    assertZeroSum(res.scoreDeltas!);
  });

  it('cấm đánh 2 làm lượt cuối cùng để về nhất', () => {
    const players = makePlayers(2);
    let state = createSamLocState(players, 1, {
      previousWinnerId: 'p1',
      predealtHands: {
        p1: [c(15, 'H')],
        p2: [c(4, 'S'), c(5, 'C')],
      },
    });
    state = applySamLocAction(state, 'p1', { type: 'bao_sam', declare: false }, 1).nextState;
    state = applySamLocAction(state, 'p2', { type: 'bao_sam', declare: false }, 1).nextState;

    const blocked = applySamLocAction(state, 'p1', { type: 'play', cardIds: ['15H'] }, 1);
    expect(blocked.error).toMatch(/Không thể về bằng 2/i);
  });

  it('Báo 1 & Đền làng khi người giữ cửa bỏ chặn lá lẻ và nhà Báo 1 về nhất', () => {
    const players = makePlayers(3);
    let state = createSamLocState(players, 1, {
      previousWinnerId: 'p1',
      predealtHands: {
        p1: [c(4, 'S'), c(9, 'H')], // p1 plays 4S -> Báo 1 (còn 9H)
        p2: [c(6, 'C'), c(7, 'D'), c(8, 'S')],
        p3: [c(5, 'D'), c(12, 'S'), c(14, 'C')], // p3 sits right before p1 (keeper of Báo 1!)
      },
    });
    state = applySamLocAction(state, 'p1', { type: 'bao_sam', declare: false }, 1).nextState;
    state = applySamLocAction(state, 'p2', { type: 'bao_sam', declare: false }, 1).nextState;
    state = applySamLocAction(state, 'p3', { type: 'bao_sam', declare: false }, 1).nextState;

    // p1 plays 4S -> p1 is now Báo 1
    state = applySamLocAction(state, 'p1', { type: 'play', cardIds: ['4S'] }, 1).nextState;
    expect(state.baoOnePlayerIds).toContain('p1');

    // p2 passes
    state = applySamLocAction(state, 'p2', { type: 'pass' }, 1).nextState;

    // p3 (keeper!) holds 14C which beats 4S, yet passes
    const viewP3 = getSamLocPlayerView(state, 'p3');
    expect(viewP3.mustBlockBaoOneCardId).toBe('14C');
    state = applySamLocAction(state, 'p3', { type: 'pass' }, 1).nextState;

    // Trick resets to p1 -> p1 plays 9H to win -> p3 pays Đền làng!
    const winRes = applySamLocAction(state, 'p1', { type: 'play', cardIds: ['9H'] }, 1);
    expect(winRes.error).toBeUndefined();
    expect(winRes.nextState.phase).toBe('finished');
    expect(winRes.nextState.roundResult?.reason).toBe('den_lang');
    // p2 and p3 both played 0 cards => both Cóng (15 + 15 = 30) => p3 pays 30 Đền làng to p1, p2 pays 0
    expect(winRes.scoreDeltas).toEqual({ p1: 30, p2: 0, p3: -30 });
    assertZeroSum(winRes.scoreDeltas!);
  });

  it('Chặt chồng dồn tiền về người bị chặt cuối cùng và luôn zero-sum', () => {
    const players = makePlayers(3);
    let state = createSamLocState(players, 1, {
      previousWinnerId: 'p1',
      predealtHands: {
        p1: [c(15, 'H'), c(3, 'S')],
        p2: [c(5, 'S'), c(5, 'C'), c(5, 'D'), c(5, 'H'), c(6, 'S')],
        p3: [c(9, 'S'), c(9, 'C'), c(9, 'D'), c(9, 'H'), c(10, 'S')],
      },
    });
    state = applySamLocAction(state, 'p1', { type: 'bao_sam', declare: false }, 1).nextState;
    state = applySamLocAction(state, 'p2', { type: 'bao_sam', declare: false }, 1).nextState;
    state = applySamLocAction(state, 'p3', { type: 'bao_sam', declare: false }, 1).nextState;

    // p1 plays 2
    state = applySamLocAction(state, 'p1', { type: 'play', cardIds: ['15H'] }, 1).nextState;
    // p2 chops with Quad 5
    state = applySamLocAction(state, 'p2', { type: 'play', cardIds: ['5S', '5C', '5D', '5H'] }, 1).nextState;
    // p3 counter-chops with Quad 9
    state = applySamLocAction(state, 'p3', { type: 'play', cardIds: ['9S', '9C', '9D', '9H'] }, 1).nextState;
    // p1 & p2 pass => trick resets, chop settles: p2 pays 15 * 2 = 30 to p3!
    state = applySamLocAction(state, 'p1', { type: 'pass' }, 1).nextState;
    const settleRes = applySamLocAction(state, 'p2', { type: 'pass' }, 1);
    expect(settleRes.scoreDeltas).toEqual({ p2: -30, p3: 30 });
    assertZeroSum(settleRes.scoreDeltas!);
  });

  it('mô phỏng 20 ván Bot-vs-Bot liên tiếp luôn giữ bất biến tổng điểm = 0', () => {
    const players = makePlayers(4);
    let seed = 42;
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    let runningPlayers = players;
    let prevWinner: string | undefined;

    for (let round = 0; round < 20; round += 1) {
      let state = createSamLocState(runningPlayers, 2, {
        previousWinnerId: prevWinner,
        rng,
      });

      let steps = 0;
      while (state.phase !== 'finished' && steps < 400) {
        steps += 1;
        const actorId =
          state.phase === 'bao_sam'
            ? state.seatOrder.find((id) => state.baoSamResponses[id] === 'pending')!
            : state.currentTurnId!;
        const action = chooseBotAction(state, actorId);
        if (!action) {
          throw new Error(`Bot không chọn được nước đi ở ván ${round + 1}, bước ${steps}`);
        }
        const res = applySamLocAction(state, actorId, action, 2);
        expect(res.error).toBeUndefined();
        if (res.scoreDeltas) {
          assertZeroSum(res.scoreDeltas);
        }
        state = res.nextState;
      }

      expect(state.phase).toBe('finished');
      const total = state.players.reduce((acc, p) => acc + p.totalScore, 0);
      expect(total).toBe(0);
      runningPlayers = [...state.players];
      prevWinner = state.roundResult?.winnerId;
    }
  });
});
