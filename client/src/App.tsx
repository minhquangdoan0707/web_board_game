import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import type { GameId, GameMeta, RoomPublicState, ServerInfoResponse } from '@boardgame/shared';
import { LobbyView } from './app/LobbyView';
import { RoomView } from './app/RoomView';
import { GAME_COMPONENTS } from './games/registry';
import { useSession } from './hooks/useSession';
import { useSocket } from './hooks/useSocket';

const FALLBACK_GAMES: readonly GameMeta[] = [
  {
    id: 'sam-loc',
    name: 'Sâm Lốc',
    description: 'Bài truyền thống miền Bắc (2–4 người, 10 lá). Đầy đủ Ăn trắng, Báo Sâm, Đền Sâm, Báo 1 & Thối 2.',
    minPlayers: 2,
    maxPlayers: 4,
    supportsBetting: true,
    coverImage: '/images/sam-loc-cover.webp',
  },
  {
    id: 'splendor',
    name: 'Splendor',
    description: 'Board game đá quý Phục Hưng (2–4 người). Đủ 90 thẻ gốc, 10 Quý tộc, giới hạn 10 đá & Bot AI tự chơi.',
    minPlayers: 2,
    maxPlayers: 4,
    supportsBetting: false,
    coverImage: '/images/splendor-cover.webp',
  },
  {
    id: 'bang',
    name: 'BANG!',
    description: 'Đấu súng miền Viễn Tây (4–7 người). Vai trò bí mật, 16 nhân vật, đủ 80 lá gốc & Bot AI tự chơi.',
    minPlayers: 4,
    maxPlayers: 7,
    supportsBetting: false,
    coverImage: '/images/bang-cover.webp',
  },
];

export function App() {
  const { session, saveSession, clearSession } = useSession();
  const [room, setRoom] = useState<RoomPublicState | null>(null);
  const [gameView, setGameView] = useState<unknown>(null);
  const [games, setGames] = useState<readonly GameMeta[]>(FALLBACK_GAMES);
  const [lanUrl, setLanUrl] = useState<string>(window.location.origin);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const errorTimerRef = useRef<number | null>(null);

  const showError = useCallback((message: string) => {
    setError(message);
    if (errorTimerRef.current) window.clearTimeout(errorTimerRef.current);
    errorTimerRef.current = window.setTimeout(() => setError(null), 2800);
  }, []);

  useEffect(
    () => () => {
      if (errorTimerRef.current) window.clearTimeout(errorTimerRef.current);
    },
    [],
  );

  const initialRoomCode = (() => {
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') ?? '').toUpperCase().slice(0, 6);
  })();

  useEffect(() => {
    let active = true;
    fetch('/api/server-info')
      .then((res) => (res.ok ? (res.json() as Promise<ServerInfoResponse>) : null))
      .then((info) => {
        if (!active || !info) return;
        setLanUrl(info.lanUrl);
        if (info.games.length > 0) setGames(info.games);
      })
      .catch(() => {
        // Fallback to window.location.origin silently
      });
    return () => {
      active = false;
    };
  }, []);

  const handleReconnectSuccess = useCallback(
    (data: { session: NonNullable<typeof session>; room: RoomPublicState; gameView: unknown }) => {
      saveSession(data.session);
      setRoom(data.room);
      setGameView(data.gameView);
      setError(null);
    },
    [saveSession],
  );

  const handleReconnectFailed = useCallback(() => {
    clearSession();
    setRoom(null);
    setGameView(null);
  }, [clearSession]);

  const { socketRef, connected, reconnecting } = useSocket({
    session,
    onRoomState: setRoom,
    onGameView: setGameView,
    onReconnectSuccess: handleReconnectSuccess,
    onReconnectFailed: handleReconnectFailed,
  });

  const handleCreateRoom = (nickname: string, gameId: GameId, avatar: string) => {
    const socket = socketRef.current;
    if (!socket) return;
    setError(null);
    setBusy(true);
    socket.emit('room:create', { nickname, gameId, avatar }, (res) => {
      setBusy(false);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      saveSession(res.data.session);
      setRoom(res.data.room);
      setGameView(null);
    });
  };

  const handleJoinRoom = (roomCode: string, nickname: string, avatar: string) => {
    const socket = socketRef.current;
    if (!socket) return;
    setError(null);
    setBusy(true);
    socket.emit('room:join', { roomCode, nickname, avatar }, (res) => {
      setBusy(false);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      saveSession(res.data.session);
      setRoom(res.data.room);
      setGameView(null);
    });
  };

  const handleUpdateBet = (betMultiplier: number) => {
    const socket = socketRef.current;
    if (!socket) return;
    setError(null);
    socket.emit('room:update-settings', { betMultiplier }, (res) => {
      if (!res.ok) setError(res.error);
    });
  };

  const handleResetScores = () => {
    const socket = socketRef.current;
    if (!socket) return;
    setError(null);
    socket.emit('room:reset-scores', (res) => {
      if (!res.ok) showError(res.error);
    });
  };

  const handleAddBot = () => {
    const socket = socketRef.current;
    if (!socket) return;
    setError(null);
    socket.emit('room:add-bot', (res) => {
      if (!res.ok) showError(res.error);
    });
  };

  const handleRemoveBot = (botId: string) => {
    const socket = socketRef.current;
    if (!socket) return;
    setError(null);
    socket.emit('room:remove-bot', { botId }, (res) => {
      if (!res.ok) showError(res.error);
    });
  };

  const handleStartGame = () => {
    const socket = socketRef.current;
    if (!socket) return;
    setError(null);
    setBusy(true);
    socket.emit('game:start', (res) => {
      setBusy(false);
      if (!res.ok) setError(res.error);
    });
  };

  const handleLeaveRoom = () => {
    const socket = socketRef.current;
    if (socket) {
      socket.emit('room:leave', () => {});
    }
    clearSession();
    setRoom(null);
    setGameView(null);
    setError(null);
  };

  const handleGameAction = (action: unknown) => {
    const socket = socketRef.current;
    if (!socket) return;
    setError(null);
    socket.emit('game:action', { action }, (res) => {
      if (!res.ok) showError(res.error);
    });
  };

  const handleReturnLobby = () => {
    const socket = socketRef.current;
    if (!socket) return;
    socket.emit('game:return-lobby', (res) => {
      if (!res.ok) setError(res.error);
    });
  };

  useEffect(() => {
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (!metaTheme) return;
    if (room?.phase === 'playing') {
      const gameColors: Record<GameId, string> = {
        'sam-loc': '#4f090f',
        splendor: '#25171f',
        bang: '#1c0d07',
      };
      metaTheme.setAttribute('content', gameColors[room.settings.gameId]);
    } else {
      metaTheme.setAttribute('content', '#0b0f17');
    }
  }, [room?.phase, room?.settings.gameId]);

  const banner = reconnecting ? (
    <div className="fixed inset-x-0 top-0 z-50 border-b border-amber-300/30 bg-amber-500 px-3 py-1.5 text-center text-xs font-semibold text-slate-950">
      Đang kết nối lại phòng chơi...
    </div>
  ) : null;

  if (!room || !session) {
    return (
      <>
        {banner}
        <LobbyView
          games={games}
          lanUrl={lanUrl}
          initialNickname={session?.nickname ?? ''}
          initialRoomCode={initialRoomCode}
          connected={connected}
          error={error}
          busy={busy}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
        />
      </>
    );
  }

  if (room.phase === 'playing') {
    const GameComponent = GAME_COMPONENTS[room.settings.gameId];
    return (
      <div className={`min-h-dvh w-full game-world-${room.settings.gameId}`}>
        {banner}
        <Suspense
          fallback={
            <main className="flex min-h-dvh items-center justify-center p-6 text-sm text-slate-200">
              Đang tải bàn chơi {room.gameMeta.name}...
            </main>
          }
        >
          <GameComponent
            room={room}
            currentPlayerId={session.playerId}
            gameView={gameView}
            error={error}
            onAction={handleGameAction}
            onStartNextRound={handleStartGame}
            onReturnLobby={handleReturnLobby}
          />
        </Suspense>
      </div>
    );
  }

  return (
    <>
      {banner}
      <RoomView
        room={room}
        currentPlayerId={session.playerId}
        lanUrl={lanUrl}
        error={error}
        busy={busy}
        onUpdateBet={handleUpdateBet}
        onResetScores={handleResetScores}
        onAddBot={handleAddBot}
        onRemoveBot={handleRemoveBot}
        onStartGame={handleStartGame}
        onLeaveRoom={handleLeaveRoom}
      />
    </>
  );
}
