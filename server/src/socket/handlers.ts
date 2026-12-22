import type { Server, Socket } from 'socket.io';
import type { ClientToServerEvents, ServerToClientEvents } from '@boardgame/shared';
import type { RoomManager } from '../rooms/room-manager.js';
import { chooseBotAction } from '../games/sam-loc/bot.js';
import type { SamLocState } from '../games/sam-loc/engine.js';

type TypedIO = Server<ClientToServerEvents, ServerToClientEvents>;
type TypedSocket = Socket<ClientToServerEvents, ServerToClientEvents>;

interface SocketState {
  playerId: string | null;
  roomCode: string | null;
}

export function registerSocketHandlers(io: TypedIO, roomManager: RoomManager): void {
  const playerSockets = new Map<string, string>();
  const roomTimers = new Map<string, NodeJS.Timeout>();

  function clearRoomTimer(roomCode: string): void {
    const existing = roomTimers.get(roomCode);
    if (existing) {
      clearTimeout(existing);
      roomTimers.delete(roomCode);
    }
  }

  function emitGameViews(roomCode: string): void {
    const playerIds = roomManager.getPlayerIdsInRoom(roomCode);
    for (const playerId of playerIds) {
      const socketId = playerSockets.get(playerId);
      if (!socketId) continue;
      const view = roomManager.getPlayerGameView(roomCode, playerId);
      if (view !== null) {
        io.to(socketId).emit('game:view', view);
      }
    }
  }

  function scheduleRoomAutomation(roomCode: string): void {
    clearRoomTimer(roomCode);
    const room = roomManager.getRoomPublicState(roomCode);
    if (!room || room.phase !== 'playing' || room.settings.gameId !== 'sam-loc') return;

    const rawState = roomManager.getRawGameState(roomCode) as SamLocState | null;
    if (!rawState || rawState.phase === 'finished') return;

    if (rawState.phase === 'bao_sam') {
      const pendingBot = rawState.players.find(
        (p) => p.isBot && rawState.baoSamResponses[p.id] === 'pending',
      );
      if (pendingBot) {
        const timer = setTimeout(() => {
          roomTimers.delete(roomCode);
          const botAction = chooseBotAction(rawState, pendingBot.id);
          if (!botAction) return;
          const outcome = roomManager.applyGameAction(roomCode, pendingBot.id, botAction);
          if (!outcome.error) {
            io.to(roomCode).emit('room:state', outcome.room);
            emitGameViews(roomCode);
            scheduleRoomAutomation(roomCode);
          }
        }, 400);
        roomTimers.set(roomCode, timer);
        return;
      }

      if (rawState.baoSamDeadline) {
        const waitMs = Math.max(0, rawState.baoSamDeadline - Date.now());
        const timer = setTimeout(() => {
          roomTimers.delete(roomCode);
          const outcome = roomManager.applyGameAction(roomCode, 'system', {
            type: 'bao_sam_timeout',
          });
          if (!outcome.error) {
            io.to(roomCode).emit('room:state', outcome.room);
            emitGameViews(roomCode);
            scheduleRoomAutomation(roomCode);
          }
        }, waitMs);
        roomTimers.set(roomCode, timer);
      }
      return;
    }

    if (rawState.phase === 'playing' && rawState.currentTurnId) {
      const activePlayer = rawState.players.find((p) => p.id === rawState.currentTurnId);
      if (activePlayer?.isBot) {
        const timer = setTimeout(() => {
          roomTimers.delete(roomCode);
          const latestState = roomManager.getRawGameState(roomCode) as SamLocState | null;
          if (!latestState || latestState.phase !== 'playing') return;
          const botAction = chooseBotAction(latestState, activePlayer.id);
          if (!botAction) return;
          const outcome = roomManager.applyGameAction(roomCode, activePlayer.id, botAction);
          if (!outcome.error) {
            io.to(roomCode).emit('room:state', outcome.room);
            emitGameViews(roomCode);
            scheduleRoomAutomation(roomCode);
          }
        }, 850);
        roomTimers.set(roomCode, timer);
      }
    }
  }

  function bindPlayerSocket(socket: TypedSocket, state: SocketState, playerId: string, roomCode: string): void {
    const prevSocketId = playerSockets.get(playerId);
    if (prevSocketId && prevSocketId !== socket.id) {
      const oldSocket = io.sockets.sockets.get(prevSocketId);
      if (oldSocket) {
        oldSocket.leave(roomCode);
      }
    }
    state.playerId = playerId;
    state.roomCode = roomCode;
    playerSockets.set(playerId, socket.id);
    socket.join(roomCode);
  }

  io.on('connection', (socket) => {
    const state: SocketState = { playerId: null, roomCode: null };

    socket.on('room:create', (payload, ack) => {
      try {
        const res = roomManager.createRoom({
          nickname: payload?.nickname,
          gameId: payload?.gameId,
          betMultiplier: payload?.betMultiplier,
        });
        if (!res.ok) {
          ack({ ok: false, error: res.error });
          return;
        }
        bindPlayerSocket(socket, state, res.session.playerId, res.room.code);
        ack({ ok: true, data: { session: res.session, room: res.room } });
        io.to(res.room.code).emit('room:state', res.room);
      } catch (err) {
        ack({ ok: false, error: err instanceof Error ? err.message : 'Lỗi tạo phòng.' });
      }
    });

    socket.on('room:join', (payload, ack) => {
      try {
        const res = roomManager.joinRoom({
          roomCode: payload?.roomCode,
          nickname: payload?.nickname,
        });
        if (!res.ok) {
          ack({ ok: false, error: res.error });
          return;
        }
        bindPlayerSocket(socket, state, res.session.playerId, res.room.code);
        ack({ ok: true, data: { session: res.session, room: res.room } });
        io.to(res.room.code).emit('room:state', res.room);
      } catch (err) {
        ack({ ok: false, error: err instanceof Error ? err.message : 'Lỗi vào phòng.' });
      }
    });

    socket.on('room:reconnect', (payload, ack) => {
      try {
        const res = roomManager.reconnectPlayer({
          roomCode: payload?.roomCode,
          playerId: payload?.playerId,
          reconnectToken: payload?.reconnectToken,
        });
        if (!res.ok) {
          ack({ ok: false, error: res.error });
          return;
        }
        bindPlayerSocket(socket, state, res.session.playerId, res.room.code);
        ack({
          ok: true,
          data: {
            session: res.session,
            room: res.room,
            gameView: res.gameView,
          },
        });
        io.to(res.room.code).emit('room:state', res.room);
      } catch (err) {
        ack({ ok: false, error: err instanceof Error ? err.message : 'Lỗi kết nối lại.' });
      }
    });

    socket.on('room:leave', (ack) => {
      try {
        if (!state.playerId) {
          ack({ ok: true });
          return;
        }
        const playerId = state.playerId;
        const oldRoomCode = state.roomCode;
        const result = roomManager.leaveRoom(playerId);
        if (playerSockets.get(playerId) === socket.id) {
          playerSockets.delete(playerId);
        }
        if (oldRoomCode) {
          socket.leave(oldRoomCode);
          clearRoomTimer(oldRoomCode);
        }
        state.playerId = null;
        state.roomCode = null;
        if (result?.room) {
          io.to(result.roomCode).emit('room:state', result.room);
        }
        ack({ ok: true });
      } catch (err) {
        ack({ ok: false, error: err instanceof Error ? err.message : 'Lỗi rời phòng.' });
      }
    });

    socket.on('room:reset-scores', (ack) => {
      try {
        if (!state.playerId || !state.roomCode) {
          ack({ ok: false, error: 'Bạn chưa ở trong phòng.' });
          return;
        }
        const res = roomManager.resetScores(state.roomCode, state.playerId);
        if (!res.ok) {
          ack({ ok: false, error: res.error });
          return;
        }
        io.to(state.roomCode).emit('room:state', res.room);
        ack({ ok: true, data: { room: res.room } });
      } catch (err) {
        ack({ ok: false, error: err instanceof Error ? err.message : 'Lỗi đặt lại điểm.' });
      }
    });

    socket.on('room:add-bot', (ack) => {
      try {
        if (!state.playerId || !state.roomCode) {
          ack({ ok: false, error: 'Bạn chưa ở trong phòng.' });
          return;
        }
        const res = roomManager.addBot(state.roomCode, state.playerId);
        if (!res.ok) {
          ack({ ok: false, error: res.error });
          return;
        }
        io.to(state.roomCode).emit('room:state', res.room);
        ack({ ok: true, data: { room: res.room } });
      } catch (err) {
        ack({ ok: false, error: err instanceof Error ? err.message : 'Lỗi thêm Bot.' });
      }
    });

    socket.on('room:remove-bot', (payload, ack) => {
      try {
        if (!state.playerId || !state.roomCode) {
          ack({ ok: false, error: 'Bạn chưa ở trong phòng.' });
          return;
        }
        const res = roomManager.removeBot(state.roomCode, state.playerId, payload?.botId);
        if (!res.ok) {
          ack({ ok: false, error: res.error });
          return;
        }
        io.to(state.roomCode).emit('room:state', res.room);
        ack({ ok: true, data: { room: res.room } });
      } catch (err) {
        ack({ ok: false, error: err instanceof Error ? err.message : 'Lỗi xóa Bot.' });
      }
    });

    socket.on('room:update-settings', (payload, ack) => {
      try {
        if (!state.playerId || !state.roomCode) {
          ack({ ok: false, error: 'Bạn chưa ở trong phòng.' });
          return;
        }
        const res = roomManager.updateSettings(state.roomCode, state.playerId, {
          betMultiplier: payload?.betMultiplier,
          gameId: payload?.gameId,
        });
        if (!res.ok) {
          ack({ ok: false, error: res.error });
          return;
        }
        io.to(state.roomCode).emit('room:state', res.room);
        ack({ ok: true, data: { room: res.room } });
      } catch (err) {
        ack({ ok: false, error: err instanceof Error ? err.message : 'Lỗi cập nhật cài đặt.' });
      }
    });

    socket.on('game:start', (ack) => {
      try {
        if (!state.playerId || !state.roomCode) {
          ack({ ok: false, error: 'Bạn chưa ở trong phòng.' });
          return;
        }
        const res = roomManager.startGame(state.roomCode, state.playerId);
        if (!res.ok) {
          ack({ ok: false, error: res.error });
          return;
        }
        io.to(state.roomCode).emit('room:state', res.room);
        emitGameViews(state.roomCode);
        scheduleRoomAutomation(state.roomCode);
        ack({ ok: true });
      } catch (err) {
        ack({ ok: false, error: err instanceof Error ? err.message : 'Không thể bắt đầu ván.' });
      }
    });

    socket.on('game:action', (payload, ack) => {
      try {
        if (!state.playerId || !state.roomCode) {
          ack({ ok: false, error: 'Bạn chưa ở trong phòng.' });
          return;
        }
        const outcome = roomManager.applyGameAction(state.roomCode, state.playerId, payload?.action);
        if (outcome.error) {
          ack({ ok: false, error: outcome.error });
          return;
        }
        io.to(state.roomCode).emit('room:state', outcome.room);
        emitGameViews(state.roomCode);
        scheduleRoomAutomation(state.roomCode);
        ack({ ok: true });
      } catch (err) {
        ack({ ok: false, error: err instanceof Error ? err.message : 'Hành động không hợp lệ.' });
      }
    });

    socket.on('game:return-lobby', (ack) => {
      try {
        if (!state.playerId || !state.roomCode) {
          ack({ ok: false, error: 'Bạn chưa ở trong phòng.' });
          return;
        }
        clearRoomTimer(state.roomCode);
        const res = roomManager.returnToLobby(state.roomCode, state.playerId);
        if (!res.ok) {
          ack({ ok: false, error: res.error });
          return;
        }
        io.to(state.roomCode).emit('room:state', res.room);
        ack({ ok: true });
      } catch (err) {
        ack({ ok: false, error: err instanceof Error ? err.message : 'Không thể quay về phòng chờ.' });
      }
    });

    socket.on('disconnect', () => {
      if (!state.playerId) return;
      const currentSocketId = playerSockets.get(state.playerId);
      if (currentSocketId !== socket.id) return;

      playerSockets.delete(state.playerId);
      const updatedRoom = roomManager.disconnectPlayer(state.playerId);
      if (updatedRoom) {
        io.to(updatedRoom.code).emit('room:state', updatedRoom);
      }
    });
  });
}
