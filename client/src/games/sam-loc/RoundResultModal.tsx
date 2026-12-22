import type { PlayerInfo, RoundResult } from '@boardgame/shared';
import { PlayingCard } from './PlayingCard';

interface RoundResultModalProps {
  result: RoundResult;
  players: readonly PlayerInfo[];
  currentPlayerId: string;
  isHost: boolean;
  onNextRound: () => void;
  onReturnLobby: () => void;
}

export function RoundResultModal({
  result,
  players,
  currentPlayerId,
  isHost,
  onNextRound,
  onReturnLobby,
}: RoundResultModalProps) {
  const totalSum = players.reduce((acc, p) => acc + p.totalScore, 0);

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/65 p-3 backdrop-blur-sm sm:items-center">
      <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl border-2 border-amber-300/60 bg-gradient-to-b from-[#6b0d16] to-[#3c050a] p-4 shadow-2xl">
        <header className="mb-3 text-center">
          <span className="inline-flex items-center rounded-full border border-amber-300/60 bg-amber-400/20 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-200">
            Kết thúc ván
          </span>
          <h2 className="mt-2 text-lg font-black text-white drop-shadow">{result.summary}</h2>
          <p className="mt-0.5 font-mono text-xs text-amber-200/90">
            Kiểm tra ván: ∑ = {result.totalDeltaCheck} · Tổng phòng: ∑ = {totalSum}
          </p>
        </header>

        <ul className="space-y-2">
          {result.breakdowns.map((item) => {
            const p = players.find((pl) => pl.id === item.playerId);
            const isMe = item.playerId === currentPlayerId;
            const deltaColor =
              item.delta > 0
                ? 'text-amber-300'
                : item.delta < 0
                  ? 'text-rose-200'
                  : 'text-white/80';

            return (
              <li
                key={item.playerId}
                className={`rounded-2xl border p-3 ${
                  item.playerId === result.winnerId
                    ? 'border-amber-300/75 bg-amber-400/15'
                    : isMe
                      ? 'border-white/30 bg-black/30'
                      : 'border-white/15 bg-black/20'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-bold text-white">
                        {item.nickname}
                      </span>
                      {p?.isBot && (
                        <span className="rounded bg-sky-500/30 px-1.5 py-0.5 text-[10px] font-bold text-sky-100">
                          BOT
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {item.tags.map((tag, i) => (
                        <span
                          key={`${item.playerId}-${i}`}
                          className="rounded-md bg-black/35 px-1.5 py-0.5 text-[10px] font-semibold text-amber-100"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={`font-mono text-base font-black tabular-nums ${deltaColor}`}>
                      {item.delta > 0 ? `+${item.delta}` : item.delta}
                    </div>
                    <div className="font-mono text-[11px] text-amber-100/75">
                      Tổng: {p ? (p.totalScore > 0 ? `+${p.totalScore}` : p.totalScore) : 0}
                    </div>
                  </div>
                </div>

                {item.revealedHand.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {item.revealedHand.map((card) => (
                      <PlayingCard key={card.id} card={card} size="sm" />
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        <div className="mt-4">
          {isHost ? (
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={onReturnLobby}
                className="btn-gloss-blue min-h-[46px] rounded-full text-sm font-black uppercase active:scale-[0.97]"
              >
                Phòng chờ
              </button>
              <button
                type="button"
                onClick={onNextRound}
                className="btn-gloss-gold min-h-[46px] rounded-full text-sm font-black uppercase active:scale-[0.97]"
              >
                Ván mới
              </button>
            </div>
          ) : (
            <p className="rounded-full border border-white/15 bg-black/30 py-3 text-center text-xs font-semibold text-amber-100">
              Đang chờ chủ phòng chia ván tiếp theo...
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
