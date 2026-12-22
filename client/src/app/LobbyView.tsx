import { useState, type FormEvent } from 'react';
import type { GameId, GameMeta } from '@boardgame/shared';

interface LobbyViewProps {
  games: readonly GameMeta[];
  initialNickname: string;
  initialRoomCode: string;
  connected: boolean;
  error: string | null;
  busy: boolean;
  onCreateRoom: (nickname: string, gameId: GameId) => void;
  onJoinRoom: (roomCode: string, nickname: string) => void;
}

export function LobbyView({
  games,
  initialNickname,
  initialRoomCode,
  connected,
  error,
  busy,
  onCreateRoom,
  onJoinRoom,
}: LobbyViewProps) {
  const [nickname, setNickname] = useState(initialNickname);
  const [roomCode, setRoomCode] = useState(initialRoomCode);
  const [selectedGame, setSelectedGame] = useState<GameId>(games[0]?.id ?? 'sam-loc');

  const handleCreate = () => {
    onCreateRoom(nickname, selectedGame);
  };

  const handleJoin = (e: FormEvent) => {
    e.preventDefault();
    onJoinRoom(roomCode, nickname);
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-6">
      <header className="mb-5 text-center">
        <div className="mb-2.5 inline-flex items-center gap-2 rounded-full border border-amber-300/40 bg-black/35 px-3.5 py-1 text-xs font-semibold text-amber-200 backdrop-blur-md">
          <span
            className={`h-2 w-2 rounded-full ${
              connected ? 'bg-amber-300 shadow-[0_0_8px_#fcd34d]' : 'animate-pulse bg-rose-300'
            }`}
          />
          {connected ? 'Sẵn sàng · Mạng LAN Wi-Fi' : 'Đang kết nối server...'}
        </div>
        <h1 className="bg-gradient-to-b from-amber-100 via-amber-300 to-amber-500 bg-clip-text text-3xl font-black tracking-tight text-transparent drop-shadow">
          Board Game Hub
        </h1>
        <p className="mt-1 text-sm text-amber-100/80">
          Rủ bạn bè vào chơi ngay trên điện thoại · Không cần tài khoản
        </p>
      </header>

      <div className="space-y-4 rounded-3xl border-2 border-amber-300/35 bg-[#3a070d]/85 p-4 shadow-2xl shadow-black/45 backdrop-blur-xl">
        <div>
          <label
            htmlFor="nickname"
            className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-amber-200"
          >
            Tên hiển thị của bạn
          </label>
          <input
            id="nickname"
            type="text"
            maxLength={16}
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            placeholder="Ví dụ: Minh, Linh, Tuấn..."
            autoComplete="nickname"
            className="min-h-[48px] w-full rounded-2xl border border-amber-300/30 bg-black/35 px-4 text-base text-white placeholder-amber-100/40 outline-none transition focus:border-amber-300 focus:ring-2 focus:ring-amber-300/30"
          />
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-200">
              Chọn trò chơi
            </span>
            <span className="text-[11px] font-medium text-amber-100/70">
              {games.length} tựa game
            </span>
          </div>

          <div className="space-y-3">
            {games.map((game) => {
              const active = selectedGame === game.id;
              return (
                <button
                  key={game.id}
                  type="button"
                  onClick={() => setSelectedGame(game.id)}
                  className={`group relative block w-full overflow-hidden rounded-2xl border-2 text-left transition active:scale-[0.99] ${
                    active
                      ? 'border-amber-300 shadow-lg shadow-amber-500/25'
                      : 'border-white/20 hover:border-amber-300/60'
                  }`}
                >
                  <div className="relative aspect-video w-full overflow-hidden bg-[#5a0912]">
                    {game.coverImage && (
                      <img
                        src={game.coverImage}
                        alt={`Minh họa trò chơi ${game.name}`}
                        fetchPriority="high"
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#2a0407]/95 via-[#2a0407]/45 to-transparent" />

                    <div className="absolute right-3 top-3">
                      <span className="rounded-full border border-amber-200/50 bg-black/55 px-2.5 py-0.5 text-[11px] font-bold text-amber-200 backdrop-blur-md">
                        {game.minPlayers}–{game.maxPlayers} người
                      </span>
                    </div>

                    <div className="absolute inset-x-0 bottom-0 p-3.5">
                      <div className="flex items-center gap-2">
                        <span className="text-lg font-black tracking-tight text-white drop-shadow">
                          {game.name}
                        </span>
                        {active && (
                          <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-black uppercase text-[#3a1a00]">
                            Đang chọn
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-amber-50/90">
                        {game.description}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-amber-300/50 bg-black/45 px-3.5 py-2.5 text-sm font-medium text-amber-100"
          >
            {error}
          </div>
        )}

        <button
          type="button"
          disabled={!connected || busy}
          onClick={handleCreate}
          className="btn-gloss-gold min-h-[52px] w-full rounded-full text-base font-black uppercase tracking-wide transition active:scale-[0.985] disabled:opacity-50"
        >
          {busy ? 'Đang xử lý...' : 'Tạo phòng mới'}
        </button>

        <div className="relative py-1 text-center">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-amber-200/20" />
          </div>
          <span className="relative bg-[#3a070d] px-3 text-[11px] font-semibold uppercase tracking-widest text-amber-200/75">
            hoặc vào phòng có sẵn
          </span>
        </div>

        <form onSubmit={handleJoin} className="flex gap-2">
          <input
            type="text"
            maxLength={6}
            value={roomCode}
            onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
            placeholder="MÃ PHÒNG"
            aria-label="Mã phòng"
            autoCapitalize="characters"
            className="min-h-[48px] flex-1 rounded-full border border-amber-300/35 bg-black/35 px-4 text-center font-mono text-base font-black uppercase tracking-widest text-amber-200 placeholder-amber-100/40 outline-none focus:border-amber-300"
          />
          <button
            type="submit"
            disabled={!connected || busy}
            className="btn-gloss-blue min-h-[48px] shrink-0 rounded-full px-6 text-sm font-black uppercase transition active:scale-[0.98] disabled:opacity-50"
          >
            Vào phòng
          </button>
        </form>
      </div>
    </main>
  );
}
