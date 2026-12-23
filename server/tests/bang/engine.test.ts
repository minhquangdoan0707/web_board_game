import { describe, expect, it } from 'vitest';
import type { BangCard, BangCardName, PlayerInfo } from '@boardgame/shared';
import { chooseBangBotAction } from '../../src/games/bang/bot.js';
import { createBangDeck, ROLES_BY_COUNT } from '../../src/games/bang/deck.js';
import {
  applyBangAction,
  computeDistance,
  createBangState,
  getBangActorId,
  getBangPlayerView,
  type BangState,
} from '../../src/games/bang/engine.js';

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

function makeSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function countAllCards(state: BangState): number {
  let total = state.deck.length + state.discard.length;
  for (const id of state.seatOrder) {
    const p = state.players[id];
    total += p.hand.length + p.inPlay.length;
  }
  if (state.pending?.kind === 'general_store') {
    total += state.pending.cards.length;
  } else if (state.pending?.kind === 'kit_carlson') {
    total += state.pending.cards.length;
  }
  return total;
}

function card(id: string, name: BangCardName, suit: BangCard['suit'] = 'hearts', rank = 7): BangCard {
  return { id, name, suit, rank };
}

describe('BANG! base game engine', () => {
  it('1. tạo đúng bộ 80 lá gốc với số lượng từng loại chính xác', () => {
    const deck = createBangDeck();
    expect(deck).toHaveLength(80);
    const counts: Record<string, number> = {};
    for (const c of deck) {
      counts[c.name] = (counts[c.name] ?? 0) + 1;
    }
    expect(counts).toEqual({
      bang: 25,
      missed: 12,
      beer: 6,
      saloon: 1,
      stagecoach: 2,
      wells_fargo: 1,
      panic: 4,
      cat_balou: 4,
      duel: 3,
      general_store: 2,
      indians: 2,
      gatling: 1,
      barrel: 2,
      dynamite: 1,
      jail: 3,
      mustang: 2,
      scope: 1,
      volcanic: 2,
      schofield: 3,
      remington: 1,
      rev_carabine: 1,
      winchester: 1,
    });
  });

  it('2. phát 2 nhân vật riêng cho mỗi người để chọn; sau khi chọn đủ thì Sheriff +1 máu, cầm bài = maxLife và đi trước', () => {
    for (const count of [4, 5, 6, 7]) {
      let state = createBangState(makePlayers(count), { rng: makeSeededRng(100 + count) });
      expect(state.phase).toBe('character_select');
      expect(countAllCards(state)).toBe(80);
      const roles = state.seatOrder.map((id) => state.players[id].role).sort();
      expect(roles).toEqual([...ROLES_BY_COUNT[count]].sort());

      // All 2 * count offered characters must be distinct
      const allOffered = state.seatOrder.flatMap((id) => [...state.characterChoices![id]]);
      expect(new Set(allOffered).size).toBe(count * 2);

      // Reject choosing a character not offered to the player
      const firstId = state.seatOrder[0];
      const notOffered = (['bart_cassidy', 'black_jack', 'calamity_janet', 'el_gringo', 'willy_the_kid', 'rose_doolan', 'sid_ketchum', 'lucky_duke', 'paul_regret', 'pedro_ramirez', 'jesse_jones', 'jourdonnais', 'kit_carlson', 'slab_the_killer', 'suzy_lafayette', 'vulture_sam'] as const).find(
        (c) => !state.characterChoices![firstId].includes(c),
      )!;
      const badPick = applyBangAction(state, firstId, {
        type: 'choose_character',
        characterId: notOffered,
      });
      expect(badPick.error).toBeTruthy();

      // View during character_select hides other players' character choices
      const firstView = getBangPlayerView(state, firstId);
      expect(firstView.characterSelect?.myChoices).toHaveLength(2);
      expect(firstView.players.find((p) => p.playerId === state.seatOrder[1])?.character).toBeNull();

      // Each player picks one of their 2 characters
      for (const id of state.seatOrder) {
        const picked = state.characterChoices![id][1];
        const res = applyBangAction(state, id, { type: 'choose_character', characterId: picked });
        expect(res.error).toBeUndefined();
        state = res.nextState;
      }

      expect(state.phase).toBe('playing');
      const sheriffId = state.seatOrder.find((id) => state.players[id].role === 'sheriff')!;
      expect(state.currentTurnId).toBe(sheriffId);
      expect(state.turnStage).toBe('draw');
      expect(state.players[sheriffId].life).toBe(state.players[sheriffId].maxLife);
      for (const id of state.seatOrder) {
        const p = state.players[id];
        expect(p.hand).toHaveLength(p.maxLife);
      }
      expect(countAllCards(state)).toBe(80);
    }
  });

  it('2b. hết giờ chọn nhân vật từ system tự chọn nhân vật đầu tiên và bắt đầu ván', () => {
    const initial = createBangState(makePlayers(4), { rng: makeSeededRng(205) });
    expect(initial.phase).toBe('character_select');
    const badTimeout = applyBangAction(initial, 'p1', { type: 'timeout' });
    expect(badTimeout.error).toBeTruthy();

    const started = applyBangAction(initial, 'system', { type: 'timeout' });
    expect(started.error).toBeUndefined();
    expect(started.nextState.phase).toBe('playing');
    expect(countAllCards(started.nextState)).toBe(80);
  });

  it('3. view ẩn bài trên tay và vai trò bí mật của người khác (công khai Cảnh sát trưởng & bản thân)', () => {
    const state = createBangState(makePlayers(5), {
      rng: makeSeededRng(7),
      skipCharacterSelect: true,
      roleOverrides: {
        p1: 'sheriff',
        p2: 'deputy',
        p3: 'outlaw',
        p4: 'outlaw',
        p5: 'renegade',
      },
    });
    const viewP3 = getBangPlayerView(state, 'p3');
    expect(viewP3.myRole).toBe('outlaw');
    expect(viewP3.players.find((p) => p.playerId === 'p1')?.role).toBe('sheriff');
    expect(viewP3.players.find((p) => p.playerId === 'p3')?.role).toBe('outlaw');
    expect(viewP3.players.find((p) => p.playerId === 'p2')?.role).toBeNull();
    expect(viewP3.players.find((p) => p.playerId === 'p4')?.role).toBeNull();
    expect(viewP3.players.find((p) => p.playerId === 'p5')?.role).toBeNull();
  });

  it('4. tính khoảng cách đúng (5 người), Mustang +1, Scope -1 và chặn BANG! ngoài tầm', () => {
    const base = createBangState(makePlayers(5), {
      rng: makeSeededRng(11),
      roleOverrides: {
        p1: 'sheriff',
        p2: 'deputy',
        p3: 'outlaw',
        p4: 'outlaw',
        p5: 'renegade',
      },
      characterOverrides: {
        p1: 'bart_cassidy',
        p2: 'black_jack',
        p3: 'kit_carlson',
        p4: 'lucky_duke',
        p5: 'suzy_lafayette',
      },
    });
    expect(computeDistance(base, 'p1', 'p2')).toBe(1);
    expect(computeDistance(base, 'p1', 'p5')).toBe(1);
    expect(computeDistance(base, 'p1', 'p3')).toBe(2);
    expect(computeDistance(base, 'p1', 'p4')).toBe(2);

    const modded: BangState = {
      ...base,
      turnStage: 'play',
      players: {
        ...base.players,
        p1: { ...base.players.p1, hand: [card('b1', 'bang')], inPlay: [card('s1', 'scope')] },
        p2: { ...base.players.p2, inPlay: [card('m1', 'mustang')] },
      },
    };
    expect(computeDistance(modded, 'p1', 'p2')).toBe(1); // 1 + 1 - 1 = 1
    expect(computeDistance(modded, 'p1', 'p3')).toBe(1); // 2 - 1 = 1 (min 1)
    expect(computeDistance(modded, 'p3', 'p2')).toBe(2); // 1 + 1 = 2

    // Without scope, BANG! from p1 to p3 (dist 2) with Colt .45 (range 1) rejected
    const outOfRange = applyBangAction(
      { ...base, turnStage: 'play', players: { ...base.players, p1: { ...base.players.p1, hand: [card('b1', 'bang')] } } },
      'p1',
      { type: 'play', cardId: 'b1', targetId: 'p3' },
    );
    expect(outOfRange.error).toBeTruthy();
  });

  it('5. luồng BANG! → Né! / chịu đòn, chặn BANG! thứ 2, Volcanic bắn nhiều lần, Slab cần 2 Né!', () => {
    const base = createBangState(makePlayers(4), {
      rng: makeSeededRng(21),
      roleOverrides: { p1: 'sheriff', p2: 'outlaw', p3: 'outlaw', p4: 'renegade' },
      characterOverrides: {
        p1: 'bart_cassidy',
        p2: 'black_jack',
        p3: 'kit_carlson',
        p4: 'suzy_lafayette',
      },
    });

    const playState: BangState = {
      ...base,
      turnStage: 'play',
      players: {
        ...base.players,
        p1: { ...base.players.p1, hand: [card('b1', 'bang'), card('b2', 'bang')] },
        p2: { ...base.players.p2, hand: [card('m1', 'missed')] },
      },
    };

    // Shot 1 → p2 dodges with missed
    const shot1 = applyBangAction(playState, 'p1', { type: 'play', cardId: 'b1', targetId: 'p2' });
    expect(shot1.error).toBeUndefined();
    expect(shot1.nextState.pending?.kind).toBe('bang');
    const dodged = applyBangAction(shot1.nextState, 'p2', { type: 'respond', cardIds: ['m1'] });
    expect(dodged.error).toBeUndefined();
    expect(dodged.nextState.players.p2.life).toBe(base.players.p2.maxLife);

    // Shot 2 rejected without Volcanic
    const shot2Blocked = applyBangAction(dodged.nextState, 'p1', { type: 'play', cardId: 'b2', targetId: 'p2' });
    expect(shot2Blocked.error).toBeTruthy();

    // With Volcanic, shot 2 allowed and take_hit deals 1 damage
    const withVolcanic: BangState = {
      ...dodged.nextState,
      players: {
        ...dodged.nextState.players,
        p1: { ...dodged.nextState.players.p1, inPlay: [card('v1', 'volcanic')] },
      },
    };
    const shot2 = applyBangAction(withVolcanic, 'p1', { type: 'play', cardId: 'b2', targetId: 'p2' });
    expect(shot2.error).toBeUndefined();
    const hit = applyBangAction(shot2.nextState, 'p2', { type: 'take_hit' });
    expect(hit.nextState.players.p2.life).toBe(base.players.p2.maxLife - 1);

    // Slab the Killer requires 2 missed
    const slabBase = createBangState(makePlayers(4), {
      rng: makeSeededRng(22),
      roleOverrides: { p1: 'sheriff', p2: 'outlaw', p3: 'outlaw', p4: 'renegade' },
      characterOverrides: {
        p1: 'slab_the_killer',
        p2: 'black_jack',
        p3: 'kit_carlson',
        p4: 'suzy_lafayette',
      },
    });
    const slabShot = applyBangAction(
      {
        ...slabBase,
        turnStage: 'play',
        players: {
          ...slabBase.players,
          p1: { ...slabBase.players.p1, hand: [card('sb', 'bang')] },
          p2: { ...slabBase.players.p2, hand: [card('sm1', 'missed'), card('sm2', 'missed')] },
        },
      },
      'p1',
      { type: 'play', cardId: 'sb', targetId: 'p2' },
    );
    expect(slabShot.nextState.pending?.kind === 'bang' && slabShot.nextState.pending.missedRequired).toBe(2);
    const oneMissed = applyBangAction(slabShot.nextState, 'p2', { type: 'respond', cardIds: ['sm1'] });
    expect(oneMissed.error).toBeTruthy();
    const twoMissed = applyBangAction(slabShot.nextState, 'p2', { type: 'respond', cardIds: ['sm1', 'sm2'] });
    expect(twoMissed.error).toBeUndefined();
    expect(twoMissed.nextState.pending).toBeNull();
  });

  it('6. Bia bị chặn khi đầy máu hoặc còn 2 người sống; tự cứu người sắp chết bằng Bia', () => {
    const base = createBangState(makePlayers(4), {
      rng: makeSeededRng(31),
      roleOverrides: { p1: 'sheriff', p2: 'outlaw', p3: 'outlaw', p4: 'renegade' },
      characterOverrides: {
        p1: 'bart_cassidy',
        p2: 'black_jack',
        p3: 'kit_carlson',
        p4: 'suzy_lafayette',
      },
    });
    // Full life rejected
    const fullErr = applyBangAction(
      { ...base, turnStage: 'play', players: { ...base.players, p1: { ...base.players.p1, hand: [card('br', 'beer')] } } },
      'p1',
      { type: 'play', cardId: 'br' },
    );
    expect(fullErr.error).toBeTruthy();

    // Only 2 alive rejected
    const twoAlive: BangState = {
      ...base,
      turnStage: 'play',
      players: {
        ...base.players,
        p1: { ...base.players.p1, life: 2, hand: [card('br', 'beer')] },
        p3: { ...base.players.p3, alive: false, life: 0 },
        p4: { ...base.players.p4, alive: false, life: 0 },
      },
    };
    const twoErr = applyBangAction(twoAlive, 'p1', { type: 'play', cardId: 'br' });
    expect(twoErr.error).toBeTruthy();

    // Dying auto-saved by beer when > 2 alive
    const dyingState: BangState = {
      ...base,
      turnStage: 'play',
      players: {
        ...base.players,
        p1: { ...base.players.p1, hand: [card('bb', 'bang')] },
        p2: { ...base.players.p2, life: 1, hand: [card('br2', 'beer')] },
      },
    };
    const shot = applyBangAction(dyingState, 'p1', { type: 'play', cardId: 'bb', targetId: 'p2' });
    const hit = applyBangAction(shot.nextState, 'p2', { type: 'take_hit' });
    expect(hit.nextState.players.p2.alive).toBe(true);
    expect(hit.nextState.players.p2.life).toBe(1);
    expect(hit.nextState.players.p2.hand).toHaveLength(0);
  });

  it('7. Nhà tù chặn bỏ tù Cảnh sát trưởng & lật không phải Cơ thì mất lượt; Thuốc nổ ♠2–9 nổ -3 máu', () => {
    const base = createBangState(makePlayers(4), {
      rng: makeSeededRng(41),
      roleOverrides: { p1: 'sheriff', p2: 'outlaw', p3: 'outlaw', p4: 'renegade' },
      characterOverrides: {
        p1: 'bart_cassidy',
        p2: 'black_jack',
        p3: 'kit_carlson',
        p4: 'suzy_lafayette',
      },
    });
    // Cannot jail Sheriff
    const jailSheriff = applyBangAction(
      {
        ...base,
        currentTurnId: 'p2',
        turnStage: 'play',
        players: { ...base.players, p2: { ...base.players.p2, hand: [card('j1', 'jail')] } },
      },
      'p2',
      { type: 'play', cardId: 'j1', targetId: 'p1' },
    );
    expect(jailSheriff.error).toBeTruthy();

    // Jail skips turn on non-hearts
    const jailed: BangState = {
      ...base,
      currentTurnId: 'p1',
      turnStage: 'play',
      deck: [card('sp', 'bang', 'spades', 5), ...base.deck],
      players: {
        ...base.players,
        p1: { ...base.players.p1, hand: [] },
        p2: { ...base.players.p2, inPlay: [card('j2', 'jail')] },
      },
    };
    const ended = applyBangAction(jailed, 'p1', { type: 'end_turn', discardIds: [] });
    expect(ended.nextState.currentTurnId).toBe('p3');

    // Dynamite explodes on spades 2–9 for 3 damage
    const dynState: BangState = {
      ...base,
      currentTurnId: 'p1',
      turnStage: 'play',
      deck: [card('boom', 'bang', 'spades', 7), ...base.deck],
      players: {
        ...base.players,
        p1: { ...base.players.p1, hand: [] },
        p2: { ...base.players.p2, life: 4, hand: [], inPlay: [card('d1', 'dynamite')] },
      },
    };
    const dynEnded = applyBangAction(dynState, 'p1', { type: 'end_turn', discardIds: [] });
    expect(dynEnded.nextState.players.p2.life).toBe(1);
    expect(dynEnded.nextState.players.p2.inPlay.some((c) => c.name === 'dynamite')).toBe(false);
  });

  it('8. hạ Kẻ cướp được +3 lá; Cảnh sát trưởng bắn nhầm Phó cảnh sát mất toàn bộ bài', () => {
    const base = createBangState(makePlayers(4), {
      rng: makeSeededRng(51),
      roleOverrides: { p1: 'sheriff', p2: 'outlaw', p3: 'deputy', p4: 'renegade' },
      characterOverrides: {
        p1: 'bart_cassidy',
        p2: 'black_jack',
        p3: 'kit_carlson',
        p4: 'suzy_lafayette',
      },
    });
    // Kill outlaw p2
    const outlawKill: BangState = {
      ...base,
      turnStage: 'play',
      players: {
        ...base.players,
        p1: { ...base.players.p1, hand: [card('k1', 'bang')] },
        p2: { ...base.players.p2, life: 1, hand: [] },
      },
    };
    const s1 = applyBangAction(outlawKill, 'p1', { type: 'play', cardId: 'k1', targetId: 'p2' });
    const s2 = applyBangAction(s1.nextState, 'p2', { type: 'take_hit' });
    expect(s2.nextState.players.p2.alive).toBe(false);
    expect(s2.nextState.players.p1.hand).toHaveLength(3);

    // Sheriff kills deputy p3 (using scope to reach seat distance 2)
    const deputyKill: BangState = {
      ...base,
      turnStage: 'play',
      players: {
        ...base.players,
        p1: { ...base.players.p1, hand: [card('k2', 'bang'), card('extra', 'beer')], inPlay: [card('sc', 'scope')] },
        p3: { ...base.players.p3, life: 1, hand: [] },
      },
    };
    const d1 = applyBangAction(deputyKill, 'p1', { type: 'play', cardId: 'k2', targetId: 'p3' });
    const d2 = applyBangAction(d1.nextState, 'p3', { type: 'take_hit' });
    expect(d2.nextState.players.p3.alive).toBe(false);
    expect(d2.nextState.players.p1.hand).toHaveLength(0);
    expect(d2.nextState.players.p1.inPlay).toHaveLength(0);
  });

  it('9. đủ 3 điều kiện thắng: Kẻ cướp, Kẻ phản bội, và phe Cảnh sát', () => {
    const base = createBangState(makePlayers(4), {
      rng: makeSeededRng(61),
      roleOverrides: { p1: 'sheriff', p2: 'outlaw', p3: 'outlaw', p4: 'renegade' },
      characterOverrides: {
        p1: 'bart_cassidy',
        p2: 'black_jack',
        p3: 'kit_carlson',
        p4: 'suzy_lafayette',
      },
    });

    // Outlaws win when sheriff dies while others alive
    const sOutlaw: BangState = {
      ...base,
      currentTurnId: 'p2',
      turnStage: 'play',
      players: {
        ...base.players,
        p1: { ...base.players.p1, life: 1, hand: [] },
        p2: { ...base.players.p2, hand: [card('ob', 'bang')] },
      },
    };
    const o1 = applyBangAction(sOutlaw, 'p2', { type: 'play', cardId: 'ob', targetId: 'p1' });
    const o2 = applyBangAction(o1.nextState, 'p1', { type: 'take_hit' });
    expect(o2.roundFinished).toBe(true);
    expect(o2.nextState.result?.winnerTeam).toBe('outlaws');

    // Renegade wins when last alive after killing sheriff
    const sRen: BangState = {
      ...base,
      currentTurnId: 'p4',
      turnStage: 'play',
      players: {
        ...base.players,
        p1: { ...base.players.p1, life: 1, hand: [] },
        p2: { ...base.players.p2, alive: false, life: 0 },
        p3: { ...base.players.p3, alive: false, life: 0 },
        p4: { ...base.players.p4, hand: [card('rb', 'bang')] },
      },
    };
    const r1 = applyBangAction(sRen, 'p4', { type: 'play', cardId: 'rb', targetId: 'p1' });
    const r2 = applyBangAction(r1.nextState, 'p1', { type: 'take_hit' });
    expect(r2.roundFinished).toBe(true);
    expect(r2.nextState.result?.winnerTeam).toBe('renegade');
    expect(r2.nextState.result?.winnerIds).toEqual(['p4']);

    // Law wins when all outlaws & renegade dead
    const sLaw: BangState = {
      ...base,
      currentTurnId: 'p1',
      turnStage: 'play',
      players: {
        ...base.players,
        p1: { ...base.players.p1, hand: [card('lb', 'bang')], inPlay: [card('lsc', 'scope')] },
        p2: { ...base.players.p2, alive: false, life: 0 },
        p3: { ...base.players.p3, alive: false, life: 0 },
        p4: { ...base.players.p4, life: 1, hand: [] },
      },
    };
    const l1 = applyBangAction(sLaw, 'p1', { type: 'play', cardId: 'lb', targetId: 'p4' });
    const l2 = applyBangAction(l1.nextState, 'p4', { type: 'take_hit' });
    expect(l2.roundFinished).toBe(true);
    expect(l2.nextState.result?.winnerTeam).toBe('law');
  });

  it('10. hết giờ phản ứng từ system gây 1 sát thương; người chơi thường không gửi được timeout', () => {
    const base = createBangState(makePlayers(4), {
      rng: makeSeededRng(71),
      roleOverrides: { p1: 'sheriff', p2: 'outlaw', p3: 'outlaw', p4: 'renegade' },
      characterOverrides: {
        p1: 'bart_cassidy',
        p2: 'black_jack',
        p3: 'kit_carlson',
        p4: 'suzy_lafayette',
      },
    });
    const shot = applyBangAction(
      { ...base, turnStage: 'play', players: { ...base.players, p1: { ...base.players.p1, hand: [card('tb', 'bang')] } } },
      'p1',
      { type: 'play', cardId: 'tb', targetId: 'p2' },
    );
    const badTimeout = applyBangAction(shot.nextState, 'p1', { type: 'timeout' });
    expect(badTimeout.error).toBeTruthy();

    const sysTimeout = applyBangAction(shot.nextState, 'system', { type: 'timeout' });
    expect(sysTimeout.error).toBeUndefined();
    expect(sysTimeout.nextState.players.p2.life).toBe(base.players.p2.maxLife - 1);
  });

  it('11. mô phỏng 20 ván toàn Bot (4/5/6/7 người × 5) luôn kết thúc và bảo toàn đủ 80 lá bài', () => {
    for (const count of [4, 5, 6, 7]) {
      for (let game = 0; game < 5; game += 1) {
        const rng = makeSeededRng(1000 * count + game * 37);
        let state = createBangState(makePlayers(count), { rng });
        let steps = 0;
        while (state.phase !== 'finished' && steps < 6000) {
          const actorId = getBangActorId(state);
          expect(actorId).not.toBeNull();
          const action = chooseBangBotAction(state, actorId!);
          expect(action).not.toBeNull();
          const res = applyBangAction(state, actorId!, action!, { rng });
          if (res.error) {
            throw new Error(
              `Bot error (count=${count}, game=${game}, step=${steps}, actor=${actorId}, action=${JSON.stringify(action)}): ${res.error}`,
            );
          }
          state = res.nextState;
          expect(countAllCards(state)).toBe(80);
          steps += 1;
        }
        expect(state.phase).toBe('finished');
        expect(state.result).not.toBeNull();
      }
    }
  });
});
