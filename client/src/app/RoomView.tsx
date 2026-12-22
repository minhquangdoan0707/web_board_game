import { lazy, Suspense, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { BET_PRESETS, type RoomPublicState } from '@boardgame/shared';
import { Scoreboard } from '../components/Scoreboard';

const LazyRulesModal = lazy(() =>
  import('../games/sam-loc/RulesModal').then((m) => ({ default: m.RulesModal })),
);

interface RoomViewProps {
  room: RoomPublicState;
  currentPlayerId: string;
  lanUrl: string;
  error: string | null;
  busy: boolean;
  onUpdateBet: (betMultiplier: number) => void;
  onResetScores: () => void;
  onAddBot: () => void;
  onRemoveBot: (botId: string) => void;
  onStartGame: () => void;
  onLeaveRoom: () => void;
}

export function RoomView({
  room,
  currentPlayerId,
  lanUrl,
  error,
  busy,
  onUpdateBet,
  onResetScores,
  onAddBot,
  onRemoveBot,
  onStartGame,
  onLeaveRoom,
}: RoomViewProps) {
  const me = room.players.find((p) => p.id === currentPlayerId);
  const isHost = Boolean(me?.isHost);
  const [customBet, setCustomBet] = useState(String(room.settings.betMultiplier));
  const [copied, setCopied] = useState(false);
  const [showRules, setShowRules] = useState(false);

  const inviteUrl = `${lanUrl.replace(/\/$/, '')}/?room=${room.code}`;
  const isFull = room.players.length >= room.gameMeta.maxPlayers;
  const canStart = isHost && room.players.length >= room.gameMeta.minPlayers;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be blocked on non-HTTPS LAN origins
    }
  };

  const applyCustomBet = () => {
    const parsed = Number(customBet);
    if (!Number.isInteger(parsed) || parsed < 1) return;
    onUpdateBet(parsed);
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-3.5 px-4 py-5">
      <header className="rounded-2xl border-2 border-amber-300/35 bg-[#3a070d]/85 p-3.5 shadow-xl backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="h-14 w-20 shrink-0 overflow-hidden rounded-xl border border-amber-200/40 bg-[#5a0912]">
            {room.gameMeta.coverImage ? (
              <img
                src={room.gameMeta.coverImage}
                alt={room.gameMeta.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-xs font-bold text-amber-200">
                {room.gameMeta.name}
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
              {room.gameMeta.name} · Ván {room.roundNumber + 1}
            </p>
            <div className="flex items-baseline gap-2">
              <h1 className="font-mono text-2xl font-black tracking-widest text-white">
                {room.code}
              </h1>
              <span className="rounded-full bg-black/35 px-2 py-0.5 text-[11px] font-semibold text-amber-100">
                {room.players.length}/{room.gameMeta.maxPlayers}
              </span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowRules(true)}
              aria-label="Luật chơi và cách tính điểm"
              className="flex h-[40px] w-[40px] items-center justify-center rounded-full border-2 border-amber-300/70 bg-black/40 text-base font-black text-amber-200 active:scale-[0.95]"
            >
              !
            </button>
            <button
              type="button"
              onClick={onLeaveRoom}
              className="min-h-[40px] rounded-full border border-amber-200/40 bg-black/35 px-3.5 text-xs font-bold text-white active:scale-[0.97]"
            >
              Rời
            </button>
          </div>
        </div>
      </header>

      <section className="flex items-center gap-3.5 rounded-2xl border border-amber-300/30 bg-[#3a070d]/80 p-3.5 shadow-lg backdrop-blur-md">
        <div className="shrink-0 rounded-xl bg-white p-2 shadow">
          <QRCodeSVG value={inviteUrl} size={86} level="M" />
        </div>
        <div className="min-w-0 flex-1 space-y-1.5">
          <p className="text-sm font-bold text-white">Mời bạn quét mã QR</p>
          <p className="break-all font-mono text-[11px] leading-snug text-amber-100/75">
            {inviteUrl}
          </p>
          <button
            type="button"
            onClick={handleCopy}
            className="btn-gloss-blue min-h-[40px] w-full rounded-full px-3 text-xs font-black uppercase active:scale-[0.98]"
          >
            {copied ? 'Đã copy link!' : 'Copy link mời'}
          </button>
        </div>
      </section>

      <section className="rounded-2xl border border-amber-300/30 bg-[#3a070d]/80 p-4 shadow-lg backdrop-blur-md">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-widest text-amber-200">
            Hệ số điểm (Cược)
          </h2>
          <span className="rounded-full bg-amber-400 px-2.5 py-0.5 font-mono text-sm font-black text-[#3a1a00]">
            x{room.settings.betMultiplier}
          </span>
        </div>

        <div className="grid grid-cols-5 gap-2">
          {BET_PRESETS.map((preset) => {
            const active = room.settings.betMultiplier === preset;
            return (
              <button
                key={preset}
                type="button"
                disabled={!isHost}
                onClick={() => {
                  setCustomBet(String(preset));
                  onUpdateBet(preset);
                }}
                className={`min-h-[44px] rounded-xl font-mono text-sm font-black transition ${
                  active
                    ? 'btn-gloss-gold'
                    : 'border border-amber-200/25 bg-black/30 text-amber-100 hover:border-amber-300/60'
                } disabled:opacity-60`}
              >
                {preset}
              </button>
            );
          })}
        </div>

        {isHost ? (
          <div className="mt-3 flex gap-2">
            <input
              type="number"
              min={1}
              step={1}
              inputMode="numeric"
              value={customBet}
              onChange={(e) => setCustomBet(e.target.value)}
              aria-label="Hệ số điểm tùy chỉnh"
              className="min-h-[44px] flex-1 rounded-full border border-amber-300/30 bg-black/35 px-4 font-mono text-base text-white outline-none focus:border-amber-300"
            />
            <button
              type="button"
              onClick={applyCustomBet}
              className="min-h-[44px] rounded-full border border-amber-200/40 bg-black/40 px-4 text-xs font-bold text-amber-100 active:scale-[0.98]"
            >
              Áp dụng
            </button>
          </div>
        ) : (
          <p className="mt-2.5 text-xs text-amber-100/75">
            Chỉ chủ phòng có thể thay đổi hệ số điểm trước khi bắt đầu ván.
          </p>
        )}
      </section>

      <section className="rounded-2xl border border-amber-300/30 bg-[#3a070d]/80 p-4 shadow-lg backdrop-blur-md">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-widest text-amber-200">
            Người chơi ({room.players.length}/{room.gameMeta.maxPlayers})
          </h2>
          {isHost && !isFull && (
            <button
              type="button"
              onClick={onAddBot}
              className="btn-gloss-blue min-h-[38px] rounded-full px-3.5 text-xs font-black active:scale-[0.97]"
            >
              + Thêm Bot
            </button>
          )}
        </div>

        <ul className="space-y-2">
          {room.players.map((player) => {
            const initial = player.nickname.slice(0, 1).toUpperCase();
            return (
              <li
                key={player.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/25 px-3 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <div
                    className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-black shadow ${
                      player.isBot
                        ? 'bg-gradient-to-b from-sky-200 to-blue-700 text-white'
                        : 'bg-gradient-to-b from-amber-100 to-amber-500 text-[#3a1a00]'
                    }`}
                  >
                    {player.isBot ? 'B' : initial}
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#3a070d] ${
                        player.connected ? 'bg-emerald-400' : 'bg-slate-400'
                      }`}
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-bold text-white">
                        {player.nickname}
                      </span>
                      {player.isHost && (
                        <span className="shrink-0 rounded-md bg-amber-400/25 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-200">
                          Host
                        </span>
                      )}
                      {player.isBot && (
                        <span className="shrink-0 rounded-md bg-sky-500/25 px-1.5 py-0.5 text-[10px] font-bold uppercase text-sky-100">
                          Bot
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-amber-100/70">Ghế {player.seatIndex + 1}</p>
                  </div>
                </div>

                {isHost && player.isBot && (
                  <button
                    type="button"
                    onClick={() => onRemoveBot(player.id)}
                    aria-label={`Xóa ${player.nickname}`}
                    className="min-h-[36px] shrink-0 rounded-full border border-white/25 bg-black/35 px-3 text-xs font-bold text-rose-100 active:scale-[0.97]"
                  >
                    Xóa
                  </button>
                )}
              </li>
            );
          })}
        </ul>

        {isHost && room.players.length < room.gameMeta.minPlayers && (
          <p className="mt-2.5 text-center text-xs text-amber-200/90">
            Mẹo: bấm <strong className="font-bold text-white">+ Thêm Bot</strong> để chơi thử 1 mình ngay không cần máy thứ 2.
          </p>
        )}
      </section>

      <Scoreboard
        players={room.players}
        currentPlayerId={currentPlayerId}
        isHost={isHost}
        onResetScores={onResetScores}
      />

      {showRules && (
        <Suspense fallback={null}>
          <LazyRulesModal
            betMultiplier={room.settings.betMultiplier}
            playerCount={Math.max(2, room.players.length)}
            onClose={() => setShowRules(false)}
          />
        </Suspense>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-amber-300/50 bg-black/45 px-3.5 py-2.5 text-sm font-medium text-amber-100"
        >
          {error}
        </div>
      )}

      <div className="sticky bottom-0 pb-2 pt-1">
        {isHost ? (
          <button
            type="button"
            disabled={!canStart || busy}
            onClick={onStartGame}
            className="btn-gloss-gold min-h-[52px] w-full rounded-full text-base font-black uppercase tracking-wide transition active:scale-[0.985] disabled:opacity-50"
          >
            {canStart
              ? `Bắt đầu ${room.gameMeta.name}`
              : `Cần tối thiểu ${room.gameMeta.minPlayers} người chơi`}
          </button>
        ) : (
          <div className="flex min-h-[52px] items-center justify-center rounded-full border border-amber-300/30 bg-black/35 text-sm font-semibold text-amber-100 backdrop-blur-md">
            Đang chờ chủ phòng bắt đầu ván...
          </div>
        )}
      </div>
    </main>
  );
}
