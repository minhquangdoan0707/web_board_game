import {
  GEM_COLORS,
  totalTokens,
  type SplendorCard,
  type SplendorPlayerPublic,
} from '@boardgame/shared';
import { PlayerAvatar } from '../../components/PlayerAvatar';
import { getNobleArtworkSrc } from './artwork';
import { DevelopmentCard } from './DevelopmentCard';
import { COST_BADGE_BG } from './GemIcon';
import { ResourceStrip } from './ResourceBar';

interface PlayerInspectModalProps {
  player: SplendorPlayerPublic;
  isMe: boolean;
  isCurrentTurn: boolean;
  myReservedCards?: readonly SplendorCard[];
  onSelectReservedCard?: (card: SplendorCard) => void;
  onClose: () => void;
}

export function PlayerInspectModal({
  player,
  isMe,
  isCurrentTurn,
  myReservedCards = [],
  onSelectReservedCard,
  onClose,
}: PlayerInspectModalProps) {
  const heldTotal = totalTokens(player.tokens);
  const publicReserved = isMe ? myReservedCards : player.reservedPublicCards;
  const hiddenReservedCount = isMe
    ? 0
    : Math.max(0, player.reservedCount - player.reservedPublicCards.length);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Thông tin người chơi ${player.nickname}`}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-3xl border-2 border-amber-300/65 bg-gradient-to-b from-[#4f3041] to-[#24141d] p-3.5 text-white shadow-2xl sm:p-4"
      >
        {/* Header: Avatar, name, status badges, close */}
        <header className="flex items-start justify-between gap-2 border-b border-white/15 pb-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <PlayerAvatar
              nickname={player.nickname}
              avatar={player.avatar}
              isBot={player.isBot}
              className={`h-11 w-11 shrink-0 text-base ${
                isCurrentTurn
                  ? 'ring-[3px] ring-amber-300 shadow-[0_0_12px_rgba(252,211,77,0.7)]'
                  : 'ring-2 ring-white/50'
              }`}
              emojiClassName="text-2xl"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h2 className="truncate text-base font-black text-amber-100">
                  {player.nickname}
                </h2>
                {isMe && (
                  <span className="rounded-full bg-amber-400/25 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                    Bạn
                  </span>
                )}
                {player.isBot && (
                  <span className="rounded-full bg-sky-400/25 px-2 py-0.5 text-[10px] font-bold text-sky-200">
                    Bot
                  </span>
                )}
                {isCurrentTurn && (
                  <span className="rounded-full bg-lime-400/25 px-2 py-0.5 text-[10px] font-bold text-lime-200">
                    Đang tới lượt
                  </span>
                )}
                {!player.connected && !player.isBot && (
                  <span className="rounded-full bg-rose-500/30 px-2 py-0.5 text-[10px] font-bold text-rose-200">
                    Mất kết nối
                  </span>
                )}
              </div>

              {/* Compact summary stats */}
              <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono text-[11px] font-bold text-amber-100/90">
                <span className="text-amber-300">{player.points} điểm</span>
                <span>• {player.purchasedCount} thẻ đã mua</span>
                <span>• {heldTotal}/10 đá</span>
                <span>• {player.nobles.length} Quý tộc</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/20 bg-black/40 text-xs font-black text-white active:scale-[0.95]"
          >
            ✕
          </button>
        </header>

        {/* Resources breakdown with clear permanent vs normal legend */}
        <section className="mt-3 rounded-2xl border border-white/10 bg-black/25 p-2.5">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold text-amber-100/80">
            <span className="uppercase tracking-wide text-amber-200">Tài nguyên hiện có</span>
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-3 w-2.5 rounded-[2px] border border-white/80 bg-emerald-500" />
                Thẻ vĩnh viễn
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-3 w-3 rounded-full border border-white/80 bg-gradient-to-br from-emerald-200 to-emerald-700" />
                Đá trên tay
              </span>
            </div>
          </div>
          <ResourceStrip
            tokens={player.tokens}
            bonuses={player.bonuses}
            size="modal"
            showTotalMedallion
          />
        </section>

        {/* 2-column details: Reserved cards & Collected nobles */}
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {/* Reserved cards */}
          <section className="rounded-2xl border border-white/10 bg-black/25 p-2.5">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-[11px] font-black uppercase text-amber-200">
                Thẻ đang đặt cọc ({player.reservedCount}/3)
              </h3>
              {isMe && publicReserved.length > 0 && (
                <span className="text-[10px] text-amber-100/70">Chạm để mua</span>
              )}
            </div>

            {player.reservedCount === 0 ? (
              <p className="py-3 text-center text-xs text-amber-100/60">
                Chưa đặt cọc thẻ nào
              </p>
            ) : (
              <div className="grid grid-cols-3 gap-1.5">
                {publicReserved.map((card) => (
                  <DevelopmentCard
                    key={card.id}
                    card={card}
                    compact
                    onClick={isMe && onSelectReservedCard ? () => onSelectReservedCard(card) : undefined}
                  />
                ))}
                {Array.from({ length: hiddenReservedCount }).map((_, idx) => (
                  <div
                    key={`hidden-${idx}`}
                    title="Thẻ rút úp từ chồng bài (bí mật)"
                    className="flex h-[92px] flex-col items-center justify-center rounded-lg border-2 border-dashed border-amber-200/40 bg-gradient-to-br from-slate-700 to-slate-900 p-1 text-center shadow-inner"
                  >
                    <span className="text-xl font-black text-amber-200/75">?</span>
                    <span className="mt-0.5 text-[9px] font-bold text-amber-100/70">
                      Thẻ rút úp
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Collected nobles */}
          <section className="rounded-2xl border border-white/10 bg-black/25 p-2.5">
            <h3 className="mb-2 text-[11px] font-black uppercase text-amber-200">
              Quý tộc đã sở hữu ({player.nobles.length})
            </h3>

            {player.nobles.length === 0 ? (
              <p className="py-3 text-center text-xs text-amber-100/60">
                Chưa chiêu mộ Quý tộc nào
              </p>
            ) : (
              <ul className="space-y-1.5">
                {player.nobles.map((noble) => {
                  const reqs = GEM_COLORS.map((color) => ({
                    color,
                    count: noble.requirement[color],
                  })).filter((r) => r.count > 0);
                  return (
                    <li
                      key={noble.id}
                      className="flex items-center gap-2 rounded-xl border border-amber-200/35 bg-black/35 p-1.5"
                    >
                      <img
                        src={getNobleArtworkSrc(noble.id)}
                        alt={noble.name}
                        loading="lazy"
                        decoding="async"
                        className="h-10 w-10 shrink-0 rounded-lg border border-amber-200/60 object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate text-xs font-bold text-white">
                            {noble.name}
                          </span>
                          <span className="shrink-0 rounded bg-amber-400/25 px-1.5 py-0.5 font-mono text-[10px] font-black text-amber-200">
                            +{noble.points}đ
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-1">
                          {reqs.map(({ color, count }) => (
                            <span
                              key={color}
                              className={`flex h-4 w-4 items-center justify-center rounded-[3px] border font-mono text-[9px] font-black leading-none ${COST_BADGE_BG[color]}`}
                            >
                              {count}
                            </span>
                          ))}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
