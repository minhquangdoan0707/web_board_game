import type { PlayerInfo } from '@boardgame/shared';
import { BotIcon, RotateCcwIcon } from './HubIcons';

interface ScoreboardProps {
  players: readonly PlayerInfo[];
  currentPlayerId: string;
  isHost?: boolean;
  onResetScores?: () => void;
}

export function Scoreboard({ players, currentPlayerId, isHost = false, onResetScores }: ScoreboardProps) {
  const sorted = [...players].sort((a, b) => b.totalScore - a.totalScore || a.seatIndex - b.seatIndex);
  const sum = players.reduce((acc, p) => acc + p.totalScore, 0);
  const hasAnyScore = players.some((p) => p.totalScore !== 0);

  return (
    <section className="rounded-2xl border border-white/[0.08] bg-[#121824] p-4 sm:p-5">
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-100">Bảng điểm tổng</h2>
        <div className="flex items-center gap-2">
          {isHost && hasAnyScore && onResetScores && (
            <button
              type="button"
              onClick={onResetScores}
              className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#182030] px-2.5 text-xs font-medium text-slate-200 transition hover:border-white/25 hover:bg-[#1f293d] active:scale-[0.97]"
            >
              <RotateCcwIcon className="h-3.5 w-3.5" />
              <span>Đặt lại 0</span>
            </button>
          )}
          <span
            className={`rounded-full border px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums ${
              sum === 0
                ? 'border-emerald-400/30 bg-emerald-500/15 text-emerald-200'
                : 'border-rose-400/40 bg-rose-500/20 text-rose-100'
            }`}
          >
            ∑ = {sum}
          </span>
        </div>
      </div>

      <ul className="space-y-2">
        {sorted.map((player, index) => {
          const isMe = player.id === currentPlayerId;
          const scoreColor =
            player.totalScore > 0
              ? 'text-emerald-300'
              : player.totalScore < 0
                ? 'text-rose-300'
                : 'text-slate-300';

          return (
            <li
              key={player.id}
              className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 ${
                isMe
                  ? 'border-amber-400/35 bg-amber-500/10'
                  : 'border-white/[0.06] bg-[#182030]'
              }`}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0b0f17] font-mono text-xs font-semibold text-slate-300 tabular-nums">
                  {index + 1}
                </span>
                <span className="truncate text-sm font-semibold text-slate-100">
                  {player.nickname}
                </span>
                {player.isBot && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-sky-400/30 bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-sky-200">
                    <BotIcon className="h-3 w-3" />
                    Bot
                  </span>
                )}
                {isMe && (
                  <span className="shrink-0 rounded-full border border-amber-400/35 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200">
                    Bạn
                  </span>
                )}
              </div>
              <span className={`font-mono text-base font-bold tabular-nums ${scoreColor}`}>
                {player.totalScore > 0 ? `+${player.totalScore}` : player.totalScore}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
