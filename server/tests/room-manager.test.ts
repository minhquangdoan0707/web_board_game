import { describe, expect, it } from 'vitest';
import type { GameEngine } from '@boardgame/shared';
import { RoomManager } from '../src/rooms/room-manager.js';

const mockEngine: GameEngine<{ secretByPlayer: Record<string, string>; turn: number }, { mySecret: string; turn: number }, { type: 'score'; deltas: Record<string, number> } | { type: 'win' }> = {
  meta: {
    id: 'sam-loc',
    name: 'Sâm Lốc',
    description: 'Game test',
    minPlayers: 2,
    maxPlayers: 4,
    supportsBetting: true,
  },
  createInitialState(players) {
    const secretByPlayer: Record<string, string> = {};
    players.forEach((p, idx) => {
      secretByPlayer[p.id] = `secret-${idx}`;
    });
    return { secretByPlayer, turn: 1 };
  },
  applyAction(state, _playerId, action) {
    if (action.type === 'score') {
      return {
        nextState: { ...state, turn: state.turn + 1 },
        scoreDeltas: action.deltas,
      };
    }
    return {
      nextState: state,
      roundFinished: true,
      winnerId: Object.keys(state.secretByPlayer)[0],
    };
  },
  getPlayerView(state, playerId) {
    return {
      mySecret: state.secretByPlayer[playerId] ?? '',
      turn: state.turn,
    };
  },
};

function createManager() {
  return new RoomManager((id) => (id === 'sam-loc' ? mockEngine : undefined));
}

describe('RoomManager', () => {
  it('tạo phòng hợp lệ với mã 4 ký tự, điểm ban đầu 0 và bet mặc định 1', () => {
    const manager = createManager();
    const res = manager.createRoom({ nickname: '  Minh  ' });

    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.room.code).toMatch(/^[A-Z2-9]{4}$/);
    expect(res.room.settings).toEqual({ gameId: 'sam-loc', betMultiplier: 1 });
    expect(res.room.players).toHaveLength(1);
    expect(res.room.players[0]).toMatchObject({
      nickname: 'Minh',
      seatIndex: 0,
      isHost: true,
      totalScore: 0,
      connected: true,
    });
  });

  it('từ chối nickname rỗng hoặc quá 16 ký tự', () => {
    const manager = createManager();
    expect(manager.createRoom({ nickname: '   ' }).ok).toBe(false);
    expect(manager.createRoom({ nickname: '12345678901234567' }).ok).toBe(false);
  });

  it('cho phép tối đa maxPlayers người vào phòng và chặn người thứ 5', () => {
    const manager = createManager();
    const created = manager.createRoom({ nickname: 'P1' });
    if (!created.ok) throw new Error('create failed');
    const code = created.room.code;

    expect(manager.joinRoom({ roomCode: code, nickname: 'P2' }).ok).toBe(true);
    expect(manager.joinRoom({ roomCode: code, nickname: 'P3' }).ok).toBe(true);
    expect(manager.joinRoom({ roomCode: code, nickname: 'P4' }).ok).toBe(true);
    const fifth = manager.joinRoom({ roomCode: code, nickname: 'P5' });

    expect(fifth.ok).toBe(false);
  });

  it('chỉ chủ phòng được đổi betMultiplier và chỉ nhận số nguyên dương', () => {
    const manager = createManager();
    const p1 = manager.createRoom({ nickname: 'Host' });
    if (!p1.ok) throw new Error('create failed');
    const p2 = manager.joinRoom({ roomCode: p1.room.code, nickname: 'Guest' });
    if (!p2.ok) throw new Error('join failed');

    expect(manager.updateSettings(p1.room.code, p2.session.playerId, { betMultiplier: 5 }).ok).toBe(false);
    expect(manager.updateSettings(p1.room.code, p1.session.playerId, { betMultiplier: 0 }).ok).toBe(false);
    expect(manager.updateSettings(p1.room.code, p1.session.playerId, { betMultiplier: -2 }).ok).toBe(false);
    expect(manager.updateSettings(p1.room.code, p1.session.playerId, { betMultiplier: 1.5 }).ok).toBe(false);

    const updated = manager.updateSettings(p1.room.code, p1.session.playerId, { betMultiplier: 10 });
    expect(updated.ok).toBe(true);
    if (updated.ok) {
      expect(updated.room.settings.betMultiplier).toBe(10);
    }
  });

  it('reconnect giữ nguyên seatIndex, totalScore và không sinh người chơi trùng', () => {
    const manager = createManager();
    const p1 = manager.createRoom({ nickname: 'Host' });
    if (!p1.ok) throw new Error('create failed');
    const p2 = manager.joinRoom({ roomCode: p1.room.code, nickname: 'An' });
    if (!p2.ok) throw new Error('join failed');

    manager.applyScoreDeltas(p1.room.code, {
      [p1.session.playerId]: 20,
      [p2.session.playerId]: -20,
    });

    manager.disconnectPlayer(p2.session.playerId);
    const reconnected = manager.reconnectPlayer({
      roomCode: p1.room.code,
      playerId: p2.session.playerId,
      reconnectToken: p2.session.reconnectToken,
    });

    expect(reconnected.ok).toBe(true);
    if (!reconnected.ok) return;

    expect(reconnected.room.players).toHaveLength(2);
    const p2Info = reconnected.room.players.find((p) => p.id === p2.session.playerId);
    expect(p2Info).toMatchObject({ seatIndex: 1, totalScore: -20, connected: true });
  });

  it('chuyển quyền chủ phòng khi chủ phòng mất kết nối hoặc rời phòng', () => {
    const manager = createManager();
    const p1 = manager.createRoom({ nickname: 'Host' });
    if (!p1.ok) throw new Error('create failed');
    const p2 = manager.joinRoom({ roomCode: p1.room.code, nickname: 'Guest' });
    if (!p2.ok) throw new Error('join failed');

    const afterDisconnect = manager.disconnectPlayer(p1.session.playerId);
    expect(afterDisconnect?.players.find((p) => p.id === p2.session.playerId)?.isHost).toBe(true);

    const afterLeave = manager.leaveRoom(p2.session.playerId);
    expect(afterLeave?.room?.players.find((p) => p.id === p1.session.playerId)?.isHost).toBe(true);
  });

  it('từ chối scoreDeltas vi phạm bất biến zero-sum', () => {
    const manager = createManager();
    const p1 = manager.createRoom({ nickname: 'A' });
    if (!p1.ok) throw new Error('create failed');
    const p2 = manager.joinRoom({ roomCode: p1.room.code, nickname: 'B' });
    if (!p2.ok) throw new Error('join failed');

    expect(() =>
      manager.applyScoreDeltas(p1.room.code, {
        [p1.session.playerId]: 15,
        [p2.session.playerId]: -10,
      }),
    ).toThrow(/zero-sum/i);

    const okRoom = manager.applyScoreDeltas(p1.room.code, {
      [p1.session.playerId]: 15,
      [p2.session.playerId]: -15,
    });
    const sum = okRoom.players.reduce((acc, p) => acc + p.totalScore, 0);
    expect(sum).toBe(0);
  });

  it('cô lập gameView riêng cho từng người chơi khi đang chơi', () => {
    const manager = createManager();
    const p1 = manager.createRoom({ nickname: 'A' });
    if (!p1.ok) throw new Error('create failed');
    const p2 = manager.joinRoom({ roomCode: p1.room.code, nickname: 'B' });
    if (!p2.ok) throw new Error('join failed');

    expect(manager.startGame(p1.room.code, p1.session.playerId).ok).toBe(true);

    const view1 = manager.getPlayerGameView(p1.room.code, p1.session.playerId) as { mySecret: string };
    const view2 = manager.getPlayerGameView(p1.room.code, p2.session.playerId) as { mySecret: string };
    expect(view1.mySecret).toBe('secret-0');
    expect(view2.mySecret).toBe('secret-1');
  });

  it('cho phép chủ phòng thêm/xóa Bot, tôn trọng maxPlayers và không chuyển host cho Bot', () => {
    const manager = createManager();
    const host = manager.createRoom({ nickname: 'Minh' });
    if (!host.ok) throw new Error('create failed');
    const code = host.room.code;

    const add1 = manager.addBot(code, host.session.playerId);
    expect(add1.ok).toBe(true);
    if (!add1.ok) return;
    const bot1 = add1.room.players.find((p) => p.isBot);
    expect(bot1).toMatchObject({ nickname: 'Bot Tí', isBot: true, isHost: false, connected: true });

    // Non-host không thêm được bot
    const guest = manager.joinRoom({ roomCode: code, nickname: 'An' });
    if (!guest.ok) throw new Error('join failed');
    expect(manager.addBot(code, guest.session.playerId).ok).toBe(false);

    // Đủ 4 chỗ -> chặn bot vượt maxPlayers
    expect(manager.addBot(code, host.session.playerId).ok).toBe(true);
    expect(manager.addBot(code, host.session.playerId).ok).toBe(false);

    // Ngắt kết nối host -> host chuyển sang người thật (An), không phải Bot
    const afterHostDc = manager.disconnectPlayer(host.session.playerId);
    expect(afterHostDc?.players.find((p) => p.id === guest.session.playerId)?.isHost).toBe(true);
    expect(afterHostDc?.players.filter((p) => p.isBot).every((b) => !b.isHost)).toBe(true);

    // Xóa bot thành công khi điểm = 0
    if (bot1) {
      expect(manager.removeBot(code, guest.session.playerId, bot1.id).ok).toBe(true);
    }

    // Khi người thật cuối cùng rời phòng, phòng tự xóa dù còn Bot
    manager.leaveRoom(host.session.playerId);
    const finalLeave = manager.leaveRoom(guest.session.playerId);
    expect(finalLeave?.room).toBeNull();
  });

  it('cho phép chủ phòng đặt lại điểm về 0 và xóa Bot sau khi reset', () => {
    const manager = createManager();
    const host = manager.createRoom({ nickname: 'Minh' });
    if (!host.ok) throw new Error('create failed');
    const code = host.room.code;

    const added = manager.addBot(code, host.session.playerId);
    if (!added.ok) throw new Error('addBot failed');
    const bot = added.room.players.find((p) => p.isBot)!;

    manager.applyScoreDeltas(code, {
      [host.session.playerId]: 20,
      [bot.id]: -20,
    });

    // Cannot remove bot with non-zero score
    expect(manager.removeBot(code, host.session.playerId, bot.id).ok).toBe(false);

    // Reset scores => all 0, then bot can be removed
    const reset = manager.resetScores(code, host.session.playerId);
    expect(reset.ok).toBe(true);
    if (reset.ok) {
      expect(reset.room.players.every((p) => p.totalScore === 0)).toBe(true);
      expect(reset.room.roundNumber).toBe(0);
    }
    expect(manager.removeBot(code, host.session.playerId, bot.id).ok).toBe(true);
  });

  it('lưu avatar preset/base64 hợp lệ và loại bỏ avatar không an toàn hoặc quá lớn', () => {
    const manager = createManager();
    const okPreset = manager.createRoom({ nickname: 'Minh', avatar: 'preset:dragon' });
    expect(okPreset.ok).toBe(true);
    if (!okPreset.ok) return;
    expect(okPreset.room.players[0].avatar).toBe('preset:dragon');

    const safeImg = 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=';
    const okImg = manager.joinRoom({ roomCode: okPreset.room.code, nickname: 'An', avatar: safeImg });
    expect(okImg.ok).toBe(true);
    if (okImg.ok) {
      expect(okImg.room.players.find((p) => p.nickname === 'An')?.avatar).toBe(safeImg);
    }

    const badSvg = manager.joinRoom({
      roomCode: okPreset.room.code,
      nickname: 'Bad',
      avatar: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
    });
    expect(badSvg.ok).toBe(true);
    if (badSvg.ok) {
      expect(badSvg.room.players.find((p) => p.nickname === 'Bad')?.avatar).toBeUndefined();
    }

    const tooBig = manager.joinRoom({
      roomCode: okPreset.room.code,
      nickname: 'Big',
      avatar: `data:image/jpeg;base64,${'A'.repeat(50_000)}`,
    });
    expect(tooBig.ok).toBe(true);
    if (tooBig.ok) {
      expect(tooBig.room.players.find((p) => p.nickname === 'Big')?.avatar).toBeUndefined();
    }
  });
});
