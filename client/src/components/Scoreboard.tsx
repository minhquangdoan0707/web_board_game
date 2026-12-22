import type { PlayerInfo } from '@boardgame/shared';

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
    <section className="rounded-2xl border border-amber-300/30 bg-[#3a070d]/80 p-4 shadow-lg backdrop-blur-md">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-xs font-bold uppercase tracking-widest text-amber-200">
          Bảng điểm tổng
        </h2>
        <div className="flex items-center gap-1.5">
          {isHost && hasAnyScore && onResetScores && (
            <button
              type="button"
              onClick={onResetScores}
              className="rounded-full border border-white/25 bg-black/35 px-2.5 py-0.5 text-[11px] font-bold text-amber-100 active:scale-[0.96]"
            >
              Đặt lại 0
            </button>
          )}
          <span
            className={`rounded-full border px-2.5 py-0.5 font-mono text-xs font-bold ${
              sum === 0
                ? 'border-amber-300/40 bg-amber-400/15 text-amber-200'
                : 'border-rose-300/50 bg-rose-500/30 text-white'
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
              ? 'text-amber-300'
              : player.totalScore < 0
                ? 'text-rose-200'
                : 'text-white/85';

          return (
            <li
              key={player.id}
              className={`flex items-center justify-between rounded-xl border px-3 py-2.5 ${
                isMe
                  ? 'border-amber-300/60 bg-amber-400/15'
                  : 'border-white/10 bg-black/25'
              }`}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-black/35 font-mono text-xs font-bold text-amber-200">
                  {index + 1}
                </span>
                <span className="truncate text-sm font-semibold text-white">
                  {player.nickname}
                </span>
                {player.isBot && (
                  <span className="shrink-0 rounded-md bg-sky-500/25 px-1.5 py-0.5 text-[10px] font-bold uppercase text-sky-100">
                    BOT
                  </span>
                )}
                {isMe && (
                  <span className="shrink-0 rounded-md bg-amber-400/25 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-200">
                    Bạn
                  </span>
                )}
              </div>
              <span className={`font-mono text-base font-extrabold tabular-nums ${scoreColor}`}>
                {player.totalScore > 0 ? `+${player.totalScore}` : player.totalScore}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
