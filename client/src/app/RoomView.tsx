import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { BET_PRESETS, type RoomPublicState } from '@boardgame/shared';
import { GameRulesLoader } from '../components/GameRulesLoader';
import {
  BookOpenIcon,
  BotIcon,
  CheckIcon,
  CopyIcon,
  LogOutIcon,
  PlayIcon,
  PlusIcon,
  UsersIcon,
} from '../components/HubIcons';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { Scoreboard } from '../components/Scoreboard';
import { copyTextToClipboard } from '../utils/clipboard';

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
  const openSeatsCount = Math.max(0, room.gameMeta.maxPlayers - room.players.length);

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(inviteUrl);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const applyCustomBet = () => {
    const parsed = Number(customBet);
    if (!Number.isInteger(parsed) || parsed < 1) return;
    onUpdateBet(parsed);
  };

  return (
    <main className="hub-motion mx-auto flex min-h-dvh w-full max-w-4xl flex-col gap-5 px-4 py-5 sm:px-6 lg:py-8">
      {/* Room Header Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#121824] p-3.5 sm:p-4">
        <div className="flex min-w-0 items-center gap-3.5">
          <div className="h-14 w-24 shrink-0 overflow-hidden rounded-xl border border-white/[0.08] bg-[#182030]">
            {room.gameMeta.coverImage ? (
              <img
                src={room.gameMeta.coverImage}
                alt={room.gameMeta.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-xs font-semibold text-slate-300">
                {room.gameMeta.name}
              </div>
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-lg font-bold tracking-[-0.01em] text-slate-100">
                {room.gameMeta.name}
              </h1>
              <span className="rounded-full border border-white/[0.08] bg-[#182030] px-2.5 py-0.5 text-xs font-medium text-slate-300 tabular-nums">
                Ván {room.roundNumber + 1}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <span className="font-mono text-base font-bold tracking-[0.16em] text-amber-300 tabular-nums">
                #{room.code}
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 tabular-nums">
                <UsersIcon className="h-3.5 w-3.5" />
                {room.players.length}/{room.gameMeta.maxPlayers}
              </span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setShowRules(true)}
            className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#182030] px-3.5 text-xs font-semibold text-slate-200 transition hover:border-white/25 hover:bg-[#1f293d] active:scale-[0.98]"
          >
            <BookOpenIcon className="h-4 w-4 text-slate-300" />
            <span>Luật chơi</span>
          </button>
          <button
            type="button"
            onClick={onLeaveRoom}
            className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/20 active:scale-[0.98]"
          >
            <LogOutIcon className="h-4 w-4" />
            <span>Rời phòng</span>
          </button>
        </div>
      </header>

      {/* Main 2-Column Content */}
      <div className="grid flex-1 grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
        {/* Left/Main Column */}
        <div className="space-y-4">
          {/* Players List */}
          <section className="rounded-2xl border border-white/[0.08] bg-[#121824] p-4 sm:p-5">
            <div className="mb-3.5 flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-100 tabular-nums">
                Người chơi ({room.players.length}/{room.gameMeta.maxPlayers})
              </h2>
              {isHost && !isFull && (
                <button
                  type="button"
                  onClick={onAddBot}
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-sky-400/35 bg-sky-500/15 px-3 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/25 active:scale-[0.97]"
                >
                  <PlusIcon className="h-3.5 w-3.5" />
                  <span>Thêm Bot</span>
                </button>
              )}
            </div>

            <ul className="space-y-2">
              {room.players.map((player) => (
                <li
                  key={player.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-[#182030] px-3.5 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="relative shrink-0">
                      <PlayerAvatar
                        nickname={player.nickname}
                        avatar={player.avatar}
                        isBot={player.isBot}
                        className="h-10 w-10 text-sm ring-1 ring-white/20"
                        emojiClassName="text-xl"
                      />
                      <span
                        className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#182030] ${
                          player.connected ? 'bg-emerald-400' : 'bg-slate-500'
                        }`}
                        aria-hidden="true"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-sm font-semibold text-slate-100">
                          {player.nickname}
                        </span>
                        {player.id === currentPlayerId && (
                          <span className="shrink-0 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
                            Bạn
                          </span>
                        )}
                        {player.isHost && (
                          <span className="shrink-0 rounded-full border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                            Chủ phòng
                          </span>
                        )}
                        {player.isBot && (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-sky-400/30 bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold text-sky-200">
                            <BotIcon className="h-3 w-3" />
                            Bot
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 tabular-nums">
                        Ghế {player.seatIndex + 1}
                      </p>
                    </div>
                  </div>

                  {isHost && player.isBot && (
                    <button
                      type="button"
                      onClick={() => onRemoveBot(player.id)}
                      aria-label={`Xóa ${player.nickname}`}
                      className="min-h-[36px] shrink-0 cursor-pointer rounded-lg border border-white/[0.1] bg-[#121824] px-3 text-xs font-medium text-rose-200 transition hover:border-rose-400/40 hover:bg-rose-500/15 active:scale-[0.97]"
                    >
                      Xóa
                    </button>
                  )}
                </li>
              ))}

              {Array.from({ length: openSeatsCount }).map((_, idx) => {
                const seatNum = room.players.length + idx + 1;
                return (
                  <li
                    key={`open-seat-${seatNum}`}
                    className="flex items-center justify-between rounded-xl border border-dashed border-white/[0.1] bg-[#0b0f17]/40 px-3.5 py-2.5 text-slate-500"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full border border-dashed border-white/15 bg-[#121824] text-xs font-medium tabular-nums">
                        {seatNum}
                      </div>
                      <span className="text-sm">Ghế trống</span>
                    </div>
                    {isHost && idx === 0 && (
                      <button
                        type="button"
                        onClick={onAddBot}
                        className="cursor-pointer text-xs font-medium text-sky-300 hover:text-sky-200"
                      >
                        + Thêm Bot
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>

            {isHost && room.players.length < room.gameMeta.minPlayers && (
              <p className="mt-3 text-xs text-slate-400">
                Cần tối thiểu {room.gameMeta.minPlayers} người chơi. Bạn có thể bấm{' '}
                <strong className="font-semibold text-slate-200">Thêm Bot</strong> để chơi thử ngay.
              </p>
            )}
          </section>

          {/* Betting Multiplier Settings */}
          {room.gameMeta.supportsBetting && (
            <section className="rounded-2xl border border-white/[0.08] bg-[#121824] p-4 sm:p-5">
              <div className="mb-3.5 flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-100">Hệ số điểm</h2>
                <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-0.5 font-mono text-sm font-bold text-amber-300 tabular-nums">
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
                      className={`min-h-[44px] cursor-pointer rounded-xl border font-mono text-sm font-semibold tabular-nums transition disabled:cursor-not-allowed disabled:opacity-55 ${
                        active
                          ? 'border-amber-400 bg-amber-500 text-slate-950'
                          : 'border-white/[0.08] bg-[#182030] text-slate-200 hover:border-white/20 hover:bg-[#1f293d]'
                      }`}
                    >
                      x{preset}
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
                    className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-white/[0.1] bg-[#0b0f17] px-3.5 font-mono text-base text-slate-100 tabular-nums outline-none focus:border-amber-400/70"
                  />
                  <button
                    type="button"
                    onClick={applyCustomBet}
                    className="min-h-[44px] shrink-0 cursor-pointer rounded-xl border border-white/[0.12] bg-[#182030] px-4 text-sm font-medium text-slate-100 transition hover:bg-[#1f293d] active:scale-[0.98]"
                  >
                    Áp dụng
                  </button>
                </div>
              ) : (
                <p className="mt-2.5 text-xs text-slate-400">
                  Chỉ chủ phòng có thể thay đổi hệ số điểm trước khi bắt đầu ván.
                </p>
              )}
            </section>
          )}

          {/* Cumulative Scoreboard */}
          {room.gameMeta.supportsBetting && (
            <Scoreboard
              players={room.players}
              currentPlayerId={currentPlayerId}
              isHost={isHost}
              onResetScores={onResetScores}
            />
          )}
        </div>

        {/* Right Column: QR Invite Card */}
        <aside className="rounded-2xl border border-white/[0.08] bg-[#121824] p-4 sm:p-5 lg:sticky lg:top-6">
          <h2 className="text-base font-semibold text-slate-100">Mời bạn vào phòng</h2>
          <p className="mt-1 text-xs text-slate-400">
            Quét mã QR bằng điện thoại cùng Wi-Fi để tham gia trực tiếp bàn{' '}
            <span className="font-mono font-semibold text-amber-300">#{room.code}</span>.
          </p>

          <div className="my-4 flex justify-center">
            <div className="rounded-2xl bg-white p-3">
              <QRCodeSVG value={inviteUrl} size={160} level="M" />
            </div>
          </div>

          <div className="space-y-2.5">
            <code className="block overflow-x-auto whitespace-nowrap rounded-xl border border-white/[0.08] bg-[#0b0f17] px-3 py-2.5 text-center font-mono text-[11px] text-sky-300">
              {inviteUrl}
            </code>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-slate-100 px-4 text-sm font-semibold text-slate-950 transition hover:bg-white active:scale-[0.98]"
            >
              {copied ? <CheckIcon className="h-4 w-4" /> : <CopyIcon className="h-4 w-4" />}
              <span>{copied ? 'Đã sao chép link!' : 'Sao chép link mời'}</span>
            </button>
          </div>
        </aside>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-400/35 bg-rose-500/10 px-4 py-3 text-sm font-medium text-rose-100"
        >
          {error}
        </div>
      )}

      {/* Start Action Bar (sticky on mobile, natural bottom row on desktop so it never covers content) */}
      <div className="sticky bottom-0 -mx-4 border-t border-white/[0.08] bg-[#0b0f17]/95 px-4 py-3 backdrop-blur-md sm:static sm:mx-0 sm:rounded-2xl sm:border sm:bg-[#121824] sm:p-3 sm:backdrop-blur-none">
        {isHost ? (
          <button
            type="button"
            disabled={!canStart || busy}
            onClick={onStartGame}
            className="inline-flex min-h-[50px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 text-base font-bold text-slate-950 transition hover:bg-amber-400 active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-400"
          >
            {canStart && <PlayIcon className="h-4 w-4" />}
            <span>
              {busy
                ? 'Đang bắt đầu...'
                : canStart
                  ? `Bắt đầu ${room.gameMeta.name}`
                  : `Cần tối thiểu ${room.gameMeta.minPlayers} người chơi`}
            </span>
          </button>
        ) : (
          <div className="flex min-h-[50px] items-center justify-center rounded-xl border border-white/[0.08] bg-[#182030] px-4 text-sm font-medium text-slate-300">
            Đang chờ chủ phòng bắt đầu ván...
          </div>
        )}
      </div>

      <GameRulesLoader
        gameId={showRules ? room.settings.gameId : null}
        betMultiplier={room.settings.betMultiplier}
        playerCount={Math.max(2, room.players.length)}
        onClose={() => setShowRules(false)}
      />
    </main>
  );
}
