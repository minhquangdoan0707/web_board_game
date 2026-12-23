import { useEffect, useMemo, useRef, useState } from 'react';
import {
  GEM_COLORS,
  GEM_LABEL_VI,
  TOKEN_COLORS,
  computePayment,
  emptyGemCounts,
  emptyTokenCounts,
  totalTokens,
  validateTakeTokens,
  type CardTier,
  type GemColor,
  type NobleTile,
  type RoomPublicState,
  type SplendorCard,
  type SplendorPlayerPublic,
  type SplendorPlayerView,
  type TokenColor,
  type TokenCounts,
} from '@boardgame/shared';
import { PlayerAvatar } from '../../components/PlayerAvatar';
import { useFullscreen } from '../../hooks/useFullscreen';
import { useWakeLock } from '../../hooks/useWakeLock';
import {
  isSoundMuted,
  playCardBuy,
  playCardTick,
  playGemClink,
  playNobleVisit,
  playRoundWin,
  playTurnChime,
  setSoundMuted,
} from '../sam-loc/sound';
import { getNobleArtworkSrc } from './artwork';
import { DevelopmentCard } from './DevelopmentCard';
import { COST_BADGE_BG, GemIcon, TOKEN_CHIP_BG } from './GemIcon';
import { PlayerInspectModal } from './PlayerInspectModal';
import { ResourceStrip } from './ResourceBar';
import { SplendorRulesModal } from './SplendorRulesModal';

interface SplendorTableProps {
  room: RoomPublicState;
  currentPlayerId: string;
  view: SplendorPlayerView;
  error: string | null;
  onAction: (action: unknown) => void;
  onStartNextRound: () => void;
  onReturnLobby: () => void;
}

const DECK_STYLES: Record<CardTier, string> = {
  3: 'from-sky-500 via-blue-700 to-blue-950 border-sky-200',
  2: 'from-amber-300 via-amber-500 to-amber-800 border-amber-100',
  1: 'from-emerald-400 via-emerald-600 to-emerald-950 border-emerald-200',
};

function NobleCard({
  noble,
  selectable,
  almostReady = false,
  dense,
  onClick,
}: {
  noble: NobleTile;
  selectable: boolean;
  almostReady?: boolean;
  dense: boolean;
  onClick?: () => void;
}) {
  const reqs = GEM_COLORS.map((color) => ({ color, count: noble.requirement[color] })).filter(
    (r) => r.count > 0,
  );

  const sizeCls = dense
    ? 'h-[clamp(36px,12.5dvh,64px)] w-[clamp(36px,12.5dvh,64px)]'
    : 'h-[clamp(42px,15.5dvh,74px)] w-[clamp(42px,15.5dvh,74px)]';

  const cls = `relative flex ${sizeCls} shrink-0 flex-col justify-between overflow-hidden rounded-lg border-2 bg-gradient-to-br from-[#e7d8c5] via-[#cbb59a] to-[#6e5240] p-0.5 text-left shadow-md transition active:scale-[0.95] [@media(min-height:560px)]:p-1 ${
    selectable
      ? 'animate-pulse cursor-pointer border-amber-300 ring-2 ring-amber-300 shadow-[0_0_16px_rgba(252,211,77,0.85)]'
      : almostReady
        ? 'cursor-pointer border-amber-300/90 shadow-[0_0_8px_rgba(252,211,77,0.5)]'
        : 'cursor-pointer border-amber-200/60 hover:border-amber-200'
  }`;

  const body = (
    <>
      <img
        src={getNobleArtworkSrc(noble.id)}
        alt={noble.name}
        loading="lazy"
        decoding="async"
        draggable={false}
        className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white/80 via-white/35 to-transparent"
      />
      <div className="relative z-10 flex flex-col gap-[2px] [@media(min-height:560px)]:gap-0.5">
        {reqs.map(({ color, count }) => (
          <span
            key={color}
            className={`flex h-3 w-3 items-center justify-center rounded-[3px] border font-mono text-[8px] font-black leading-none shadow-sm [@media(min-height:560px)]:h-4 [@media(min-height:560px)]:w-4 [@media(min-height:560px)]:text-[10px] ${COST_BADGE_BG[color]}`}
          >
            {count}
          </span>
        ))}
      </div>
      <span className="absolute bottom-0.5 right-1 z-10 font-mono text-xs font-black leading-none text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] [@media(min-height:560px)]:text-base">
        {noble.points}
      </span>
    </>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} title={noble.name} className={cls}>
        {body}
      </button>
    );
  }
  return (
    <div title={noble.name} className={cls}>
      {body}
    </div>
  );
}

function OpponentCompactCard({
  player,
  isTurn,
  onInspect,
}: {
  player: SplendorPlayerPublic;
  isTurn: boolean;
  onInspect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onInspect}
      title={`Xem chi tiết ${player.nickname}`}
      className={`flex items-center gap-1.5 rounded-xl border bg-[#1d1420]/85 px-2 py-1 text-left backdrop-blur-sm transition hover:bg-[#2d1e32]/90 active:scale-[0.97] ${
        isTurn
          ? 'border-amber-300 ring-1 ring-amber-300 shadow-[0_0_12px_rgba(252,211,77,0.55)]'
          : 'border-white/15 hover:border-amber-200/50'
      }`}
    >
      <div className="relative shrink-0">
        <PlayerAvatar
          nickname={player.nickname}
          avatar={player.avatar}
          isBot={player.isBot}
          className="h-7 w-7 text-xs ring-1 ring-white/50 [@media(min-height:560px)]:h-8 [@media(min-height:560px)]:w-8"
          emojiClassName="text-base"
        />
        <span className="absolute -right-1.5 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full border border-amber-200 bg-amber-500 px-0.5 font-mono text-[10px] font-black text-slate-950 shadow">
          {player.points}
        </span>
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-1">
          <span className="max-w-[66px] truncate text-[10px] font-bold text-white">
            {player.nickname}
          </span>
          <span className="font-mono text-[9px] text-amber-200/80">
            {totalTokens(player.tokens)}/10
          </span>
          {player.reservedCount > 0 && (
            <span className="rounded bg-amber-400/20 px-1 font-mono text-[8px] font-bold text-amber-200">
              C{player.reservedCount}
            </span>
          )}
        </div>
        <div className="mt-0.5 flex items-center gap-0.5">
          {GEM_COLORS.map((color) => {
            const b = player.bonuses[color];
            const t = player.tokens[color];
            return (
              <span
                key={color}
                className={`flex h-3.5 min-w-[19px] items-center justify-center rounded-[3px] border px-0.5 font-mono text-[9px] font-bold leading-none ${COST_BADGE_BG[color]}`}
                title={`${GEM_LABEL_VI[color]}: ${b} thẻ vĩnh viễn / ${t} đá trên tay`}
              >
                <span className={b === 0 ? 'opacity-40' : ''}>{b}</span>
                <span className={`ml-[1px] text-[7px] ${t === 0 ? 'opacity-30' : 'opacity-85'}`}>
                  ·{t}
                </span>
              </span>
            );
          })}
          {player.tokens.gold > 0 && (
            <span className="flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-amber-400 px-0.5 font-mono text-[8px] font-black text-slate-950">
              {player.tokens.gold}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}

export function SplendorTable({
  room,
  currentPlayerId,
  view,
  error,
  onAction,
  onStartNextRound,
  onReturnLobby,
}: SplendorTableProps) {
  useWakeLock(true);
  const { supported: fsSupported, isFullscreen, toggleFullscreen } = useFullscreen();

  const [selectedTokens, setSelectedTokens] = useState<Partial<Record<GemColor, number>>>({});
  const [discardTokens, setDiscardTokens] = useState<Partial<TokenCounts>>({});
  const [inspectedCard, setInspectedCard] = useState<{
    card: SplendorCard;
    fromReserved: boolean;
  } | null>(null);
  const [inspectedPlayerId, setInspectedPlayerId] = useState<string | null>(null);
  const [inspectedNoble, setInspectedNoble] = useState<NobleTile | null>(null);
  const [eventLog, setEventLog] = useState<Array<{ id: number; text: string }>>([]);
  const [liveToast, setLiveToast] = useState<string | null>(null);
  const [celebrationBanner, setCelebrationBanner] = useState<{
    title: string;
    subtitle: string;
  } | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [showReservedDrawer, setShowReservedDrawer] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [muted, setMuted] = useState(() => isSoundMuted());

  const prevEventRef = useRef<string | null>(null);
  const prevPhaseRef = useRef(view.phase);
  const prevIsMyTurnRef = useRef(false);
  const eventSeqRef = useRef(0);

  useEffect(() => {
    if (!view.lastEvent || view.lastEvent === prevEventRef.current) return;
    const text = view.lastEvent;
    prevEventRef.current = text;

    eventSeqRef.current += 1;
    const seq = eventSeqRef.current;
    setEventLog((prev) => [{ id: seq, text }, ...prev].slice(0, 8));
    setLiveToast(text);

    if (text.includes('Quý tộc')) {
      playNobleVisit();
      setCelebrationBanner({ title: '👑 Quý tộc ghé thăm!', subtitle: text });
    } else if (text.includes('VÒNG CUỐI')) {
      playNobleVisit();
      setCelebrationBanner({ title: '🔥 VÒNG CUỐI (15+ điểm)!', subtitle: text });
    } else if (text.includes('mua thẻ')) {
      playCardBuy();
    } else if (text.includes('lấy đá') || text.includes('đặt cọc')) {
      playGemClink();
    } else {
      playCardTick();
    }
  }, [view.lastEvent]);

  useEffect(() => {
    if (!liveToast) return;
    const timer = window.setTimeout(() => setLiveToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [liveToast]);

  useEffect(() => {
    if (!celebrationBanner) return;
    const timer = window.setTimeout(() => setCelebrationBanner(null), 2000);
    return () => window.clearTimeout(timer);
  }, [celebrationBanner]);

  useEffect(() => {
    if (prevPhaseRef.current !== 'finished' && view.phase === 'finished') {
      playRoundWin();
    }
    prevPhaseRef.current = view.phase;
  }, [view.phase]);

  const toggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      setSoundMuted(next);
      return next;
    });
  };

  const me = view.players.find((p) => p.playerId === currentPlayerId);
  const myRoomPlayer = room.players.find((p) => p.id === currentPlayerId);
  const isHost = Boolean(myRoomPlayer?.isHost);
  const opponents = view.players.filter((p) => p.playerId !== currentPlayerId);
  const isMyTurn = view.phase === 'playing' && view.currentTurnId === currentPlayerId;
  const mustDiscard =
    view.pendingStep?.type === 'discard_tokens' &&
    view.pendingStep.playerId === currentPlayerId
      ? view.pendingStep
      : null;
  const mustChooseNoble =
    view.pendingStep?.type === 'choose_noble' &&
    view.pendingStep.playerId === currentPlayerId
      ? view.pendingStep
      : null;

  // Gentle turn ping + short vibration on Android when it becomes your turn
  useEffect(() => {
    if (view.phase === 'playing' && isMyTurn && !prevIsMyTurnRef.current) {
      playTurnChime();
      try {
        navigator.vibrate?.(30);
      } catch {
        // Ignore unsupported vibration API
      }
    }
    prevIsMyTurnRef.current = isMyTurn;
  }, [isMyTurn, view.phase]);

  // Reset token selection when turn changes
  useEffect(() => {
    setSelectedTokens({});
    setDiscardTokens({});
    if (!isMyTurn) setInspectedCard(null);
  }, [isMyTurn, view.currentTurnId]);

  const selectedTokenTotal = useMemo(
    () => GEM_COLORS.reduce((sum, c) => sum + (selectedTokens[c] ?? 0), 0),
    [selectedTokens],
  );

  const distinctPickedColors = useMemo(
    () => GEM_COLORS.filter((c) => (selectedTokens[c] ?? 0) > 0),
    [selectedTokens],
  );
  const hasDoublePick = distinctPickedColors.some((c) => selectedTokens[c] === 2);

  const takeValidation = useMemo(
    () => validateTakeTokens(view.bank, selectedTokens),
    [view.bank, selectedTokens],
  );

  const excessAfterTake = useMemo(() => {
    const currentTotal = me ? totalTokens(me.tokens) : 0;
    return Math.max(0, currentTotal + selectedTokenTotal - 10);
  }, [me, selectedTokenTotal]);

  const selectionHint = useMemo(() => {
    if (selectedTokenTotal === 0) return null;
    if (takeValidation.ok) {
      if (excessAfterTake > 0) {
        return `⚠️ Vượt 10 đá — cần trả lại ${excessAfterTake} viên sau khi lấy`;
      }
      return 'Bấm "Lấy" để xác nhận';
    }
    if (selectedTokenTotal === 1 && distinctPickedColors.length === 1) {
      const pickedColor = distinctPickedColors[0];
      if (view.bank[pickedColor] >= 4) {
        return 'Chọn thêm 2 màu khác hoặc bấm lại để lấy 2';
      }
      return 'Chọn thêm 2 màu khác';
    }
    if (selectedTokenTotal === 2 && distinctPickedColors.length === 2) {
      return 'Chọn thêm 1 màu khác';
    }
    return null;
  }, [selectedTokenTotal, takeValidation.ok, excessAfterTake, distinctPickedColors, view.bank]);

  const handleToggleBankToken = (color: TokenColor) => {
    if (!isMyTurn || mustDiscard || mustChooseNoble) return;
    if (color === 'gold') return;
    if (view.bank[color] <= 0) return;

    playGemClink();
    setSelectedTokens((prev) => {
      const next: Partial<Record<GemColor, number>> = { ...prev };
      const cur = next[color] ?? 0;
      const otherColors = GEM_COLORS.filter((c) => c !== color && (next[c] ?? 0) > 0);

      if (cur === 0) {
        if (otherColors.length >= 3) return prev;
        if (otherColors.some((c) => next[c] === 2)) return prev;
        next[color] = 1;
      } else if (cur === 1) {
        // Clicking the same color a 2nd time picks 2-of-a-kind if alone & bank >= 4
        if (otherColors.length === 0 && view.bank[color] >= 4) {
          next[color] = 2;
        } else {
          delete next[color];
        }
      } else {
        delete next[color];
      }
      return next;
    });
  };

  const handleConfirmTakeTokens = () => {
    if (!takeValidation.ok) return;
    onAction({ type: 'take_tokens', tokens: selectedTokens });
    setSelectedTokens({});
  };

  const discardSum = useMemo(
    () => TOKEN_COLORS.reduce((sum, c) => sum + (discardTokens[c] ?? 0), 0),
    [discardTokens],
  );

  const adjustDiscard = (color: TokenColor, delta: 1 | -1) => {
    if (!me || !mustDiscard) return;
    setDiscardTokens((prev) => {
      const cur = prev[color] ?? 0;
      const nextVal = cur + delta;
      if (nextVal < 0 || nextVal > me.tokens[color]) return prev;
      if (delta === 1 && discardSum >= mustDiscard.excess) return prev;
      return { ...prev, [color]: nextVal };
    });
  };

  const inspectedPlayer =
    inspectedPlayerId !== null
      ? view.players.find((p) => p.playerId === inspectedPlayerId) ?? null
      : null;

  return (
    <main className="relative mx-auto flex h-dvh max-h-dvh w-full max-w-6xl flex-col justify-between overflow-hidden bg-[radial-gradient(ellipse_at_center,#6c4c5d_0%,#422c38_58%,#25171f_100%)] px-1.5 py-1 text-white [@media(min-height:560px)]:px-3 [@media(min-height:560px)]:py-2">
      {/* Non-blocking portrait hint */}
      <div className="portrait:flex landscape:hidden sm:hidden mb-1 items-center justify-center rounded-full border border-amber-300/40 bg-black/50 px-3 py-0.5 text-[11px] font-semibold text-amber-200">
        Xoay ngang điện thoại để chơi Splendor trọn bàn đẹp nhất
      </div>

      {/* Error Toast */}
      {error && (
        <div className="pointer-events-none fixed left-1/2 top-12 z-50 -translate-x-1/2 rounded-full border-2 border-rose-300 bg-rose-900/95 px-4 py-1.5 text-center text-xs font-bold text-white shadow-xl">
          {error}
        </div>
      )}

      {/* Mobile live action toast (auto-fades after 2.6s) */}
      {liveToast && !error && (
        <div className="pointer-events-none fixed left-1/2 top-10 z-30 max-w-[85vw] -translate-x-1/2 truncate rounded-full border border-amber-300/45 bg-black/75 px-3 py-1 text-[11px] font-semibold text-amber-100 shadow-lg backdrop-blur-sm lg:hidden">
          {liveToast}
        </div>
      )}

      {/* Brief celebratory banner for Noble visits & Final Round */}
      {celebrationBanner && (
        <div className="animate-splendor-banner pointer-events-none fixed left-1/2 top-1/2 z-40 max-w-[90vw] rounded-2xl border-2 border-amber-300 bg-gradient-to-b from-[#5d374c]/95 to-[#281520]/95 px-5 py-2.5 text-center shadow-[0_0_28px_rgba(252,211,77,0.65)] backdrop-blur-sm">
          <p className="text-sm font-black text-amber-200 sm:text-base">
            {celebrationBanner.title}
          </p>
          <p className="mt-0.5 max-w-[320px] truncate text-[11px] font-semibold text-white/90">
            {celebrationBanner.subtitle}
          </p>
        </div>
      )}

      {/* Smart token-picking hint / early >10 warning */}
      {selectionHint && (
        <div
          className={`pointer-events-none fixed bottom-12 left-1/2 z-30 max-w-[92vw] -translate-x-1/2 truncate rounded-full border px-3 py-1 text-[11px] font-bold shadow-lg backdrop-blur-sm ${
            excessAfterTake > 0 && takeValidation.ok
              ? 'border-rose-300 bg-rose-950/90 text-rose-100'
              : 'border-amber-300/60 bg-black/80 text-amber-100'
          }`}
        >
          {selectionHint}
        </div>
      )}

      {/* Top Row: Opponents (left) + Status (center) + Utility icons (right) */}
      <header className="relative z-10 flex shrink-0 items-center justify-between gap-2 pb-0.5 [@media(min-height:560px)]:pb-1">
        <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto">
          {opponents.map((opp) => (
            <OpponentCompactCard
              key={opp.playerId}
              player={opp}
              isTurn={view.phase === 'playing' && view.currentTurnId === opp.playerId}
              onInspect={() => setInspectedPlayerId(opp.playerId)}
            />
          ))}
        </div>

        <div className="hidden shrink-0 items-center gap-1.5 rounded-full border border-amber-300/35 bg-black/40 px-3 py-1 text-[11px] font-semibold text-amber-100 lg:flex">
          {view.finalRoundTriggered && (
            <span className="rounded bg-rose-500 px-1.5 py-0.5 text-[9px] font-black uppercase text-white">
              Vòng cuối
            </span>
          )}
          <span className="max-w-[260px] truncate">{view.lastEvent}</span>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {fsSupported && (
            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
              className="flex h-7 w-7 items-center justify-center rounded-full border border-amber-200/50 bg-black/40 text-xs font-black text-amber-100 active:scale-[0.95] [@media(min-height:560px)]:h-8 [@media(min-height:560px)]:w-8"
            >
              {isFullscreen ? '⤡' : '⛶'}
            </button>
          )}
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            className="flex h-7 w-7 items-center justify-center rounded-full border border-amber-200/50 bg-black/40 text-xs font-bold text-amber-100 active:scale-[0.95] [@media(min-height:560px)]:h-8 [@media(min-height:560px)]:w-8"
          >
            {muted ? '🔇' : '🔊'}
          </button>
          <button
            type="button"
            onClick={() => setShowHistory(true)}
            aria-label="Lịch sử nước đi"
            title="Lịch sử nước đi gần nhất"
            className="flex h-7 w-7 items-center justify-center rounded-full border border-amber-200/50 bg-black/40 text-xs font-bold text-amber-100 active:scale-[0.95] [@media(min-height:560px)]:h-8 [@media(min-height:560px)]:w-8"
          >
            📜
          </button>
          <button
            type="button"
            onClick={() => setShowRules(true)}
            aria-label="Luật chơi Splendor"
            className="flex h-7 w-7 items-center justify-center rounded-full border border-amber-300/80 bg-[#5e3a4c] text-xs font-black text-amber-200 active:scale-[0.95] [@media(min-height:560px)]:h-8 [@media(min-height:560px)]:w-8"
          >
            !
          </button>
          {isHost && (
            <button
              type="button"
              onClick={onReturnLobby}
              className="min-h-[28px] rounded-full border border-amber-200/55 bg-black/45 px-2.5 text-[11px] font-bold text-white active:scale-[0.96] [@media(min-height:560px)]:min-h-[32px]"
            >
              Phòng chờ
            </button>
          )}
        </div>
      </header>

      {/* Main Arena: [Decks] [3×4 Market Cards Center] [Gem Tokens + Nobles Right] */}
      <section className="relative z-10 grid min-h-0 flex-1 grid-cols-[44px_1fr_auto] items-stretch gap-1.5 overflow-hidden py-0.5 sm:grid-cols-[54px_1fr_auto] [@media(min-height:560px)]:gap-3">
        {/* Left: 3 Stacked Draw Decks */}
        <div className="flex h-full min-h-0 flex-col justify-between gap-1 py-0.5 [@media(min-height:560px)]:gap-1.5">
          {([3, 2, 1] as const).map((tier) => (
            <button
              key={tier}
              type="button"
              disabled={!isMyTurn || Boolean(mustDiscard) || Boolean(mustChooseNoble) || view.deckCounts[tier] === 0 || (me?.reservedCount ?? 0) >= 3}
              onClick={() =>
                onAction({ type: 'reserve_card', source: { kind: 'deck', tier } })
              }
              title={`Rút úp đặt cọc thẻ Cấp ${tier} (+1 Vàng nếu còn)`}
              className={`flex min-h-0 flex-1 flex-col items-center justify-center rounded-lg border-2 bg-gradient-to-br text-white shadow-lg transition active:scale-[0.95] disabled:opacity-55 ${DECK_STYLES[tier]}`}
            >
              <span className="text-[9px] font-black uppercase opacity-85">C{tier}</span>
              <span className="font-mono text-sm font-black leading-none sm:text-base">
                {view.deckCounts[tier]}
              </span>
            </button>
          ))}
        </div>

        {/* Center: 3×4 Development Cards Grid */}
        <div className="grid h-full min-h-0 grid-rows-3 gap-1 [@media(min-height:560px)]:gap-2">
          {([3, 2, 1] as const).map((tier) => (
            <div key={tier} className="grid h-full min-h-0 grid-cols-4 gap-1 [@media(min-height:560px)]:gap-2">
              {view.market[tier].map((card, idx) => {
                if (!card) {
                  return (
                    <div
                      key={`empty-${tier}-${idx}`}
                      className="rounded-lg border border-dashed border-white/15 bg-black/15"
                    />
                  );
                }
                const affordable =
                  isMyTurn &&
                  !mustDiscard &&
                  !mustChooseNoble &&
                  Boolean(me && computePayment(card, me.tokens, me.bonuses).canAfford);

                return (
                  <DevelopmentCard
                    key={card.id}
                    card={card}
                    affordable={affordable}
                    onClick={() => setInspectedCard({ card, fromReserved: false })}
                  />
                );
              })}
            </div>
          ))}
        </div>

        {/* Right Side: Column 1 = Gem Tokens, Column 2 = Noble Tiles */}
        <div className="flex h-full min-h-0 items-center gap-1.5 pl-0.5 [@media(min-height:560px)]:gap-3">
          {/* Inner-Right: 6 Glossy Gem Token Chips */}
          <div className="flex h-full min-h-0 flex-col items-center justify-between py-0.5">
            {TOKEN_COLORS.map((color) => {
              const count = view.bank[color];
              const picked = color === 'gold' ? 0 : (selectedTokens[color] ?? 0);
              const canAddMore =
                picked > 0 || (distinctPickedColors.length < 3 && !hasDoublePick);
              const dimmedForSelection =
                isMyTurn && selectedTokenTotal > 0 && color !== 'gold' && !canAddMore;
              const disabled =
                !isMyTurn ||
                Boolean(mustDiscard) ||
                Boolean(mustChooseNoble) ||
                color === 'gold' ||
                count <= 0;

              return (
                <button
                  key={color}
                  type="button"
                  disabled={disabled}
                  onClick={() => handleToggleBankToken(color)}
                  aria-label={`${GEM_LABEL_VI[color]} (còn ${count})`}
                  className="group relative flex items-center gap-1 active:scale-[0.94] disabled:cursor-default"
                >
                  <div
                    className={`relative flex h-[clamp(26px,9.5dvh,46px)] w-[clamp(26px,9.5dvh,46px)] items-center justify-center rounded-full border-2 bg-gradient-to-br shadow-[0_3px_8px_rgba(0,0,0,0.5)] ring-1 transition ${
                      TOKEN_CHIP_BG[color]
                    } ${picked > 0 ? 'scale-105 ring-2 ring-amber-300' : ''} ${
                      count === 0 ? 'opacity-30' : dimmedForSelection ? 'opacity-45' : ''
                    }`}
                  >
                    <GemIcon color={color} className="h-[68%] w-[68%]" />
                    {picked > 0 && (
                      <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-300 font-mono text-[10px] font-black text-slate-950 shadow">
                        +{picked}
                      </span>
                    )}
                  </div>
                  <span className="w-3 text-left font-mono text-[11px] font-black text-amber-100 drop-shadow [@media(min-height:560px)]:text-xs">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Far-Right: Noble Tiles Column */}
          <div className="flex h-full min-h-0 flex-col items-center justify-center gap-1 [@media(min-height:560px)]:gap-1.5">
            {view.nobles.map((noble) => {
              const selectable = Boolean(
                mustChooseNoble && mustChooseNoble.nobleIds.includes(noble.id),
              );
              const missingCount = me
                ? GEM_COLORS.reduce(
                    (sum, c) => sum + Math.max(0, noble.requirement[c] - me.bonuses[c]),
                    0,
                  )
                : 99;
              const almostReady = !selectable && missingCount === 1;
              return (
                <NobleCard
                  key={noble.id}
                  noble={noble}
                  selectable={selectable}
                  almostReady={almostReady}
                  dense={view.nobles.length >= 5}
                  onClick={() => {
                    if (selectable) {
                      onAction({ type: 'choose_noble', nobleId: noble.id });
                    } else {
                      setInspectedNoble(noble);
                    }
                  }}
                />
              );
            })}
          </div>
        </div>
      </section>

      {/* Bottom Bar: My Avatar (left) + Navy/Gold Resource Dashboard (center) + Confirm Token Pick */}
      <footer className="relative z-10 flex shrink-0 items-center justify-between gap-2 pt-0.5 [@media(min-height:560px)]:pt-1">
        {/* Current Player Avatar + Gold Prestige Medallion (tap to view profile) */}
        <button
          type="button"
          onClick={() => setInspectedPlayerId(currentPlayerId)}
          title="Xem thông tin & Quý tộc của bạn"
          className="flex shrink-0 items-center gap-1.5 rounded-full pr-1 text-left transition hover:bg-white/10 active:scale-[0.96]"
        >
          <div className="relative">
            <PlayerAvatar
              nickname={me?.nickname ?? 'Bạn'}
              avatar={me?.avatar}
              className={`h-8 w-8 text-sm [@media(min-height:560px)]:h-11 [@media(min-height:560px)]:w-11 ${
                isMyTurn
                  ? 'ring-[3px] ring-amber-300 shadow-[0_0_16px_rgba(252,211,77,0.75)]'
                  : 'ring-2 ring-white/60'
              }`}
              emojiClassName="text-2xl"
            />
            <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full border border-amber-200 bg-amber-400 px-1 font-mono text-[11px] font-black text-slate-950 shadow">
              {me?.points ?? 0}
            </span>
          </div>
          <span className="hidden max-w-[82px] truncate text-xs font-bold text-amber-100 sm:inline">
            {me?.nickname}
          </span>
        </button>

        {/* Bottom-Center Player Permanent Bonus & Normal Token Dashboard */}
        <div className="flex min-w-0 items-center gap-1.5 overflow-x-auto rounded-2xl border-2 border-amber-300/60 bg-[#121728]/90 px-2 py-0.5 shadow-xl sm:gap-2 sm:px-2.5 [@media(min-height:560px)]:py-1">
          <ResourceStrip
            tokens={me?.tokens ?? emptyTokenCounts()}
            bonuses={me?.bonuses ?? emptyGemCounts()}
            size="normal"
            showTotalMedallion
          />

          <button
            type="button"
            onClick={() => setShowReservedDrawer(true)}
            className="min-h-[26px] shrink-0 rounded-full border border-amber-300/50 bg-amber-400/20 px-2 text-[11px] font-bold text-amber-100 active:scale-[0.96] sm:px-2.5 [@media(min-height:560px)]:min-h-[30px]"
          >
            Cọc ({view.myReservedCards.length}/3)
          </button>
        </div>

        {/* Right: Confirm Take Tokens or Turn Indicator */}
        <div className="flex shrink-0 items-center gap-1.5">
          {selectedTokenTotal > 0 ? (
            <>
              <button
                type="button"
                onClick={() => setSelectedTokens({})}
                className="min-h-[36px] rounded-full border border-white/25 bg-black/45 px-3 text-[11px] font-bold text-white"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={!takeValidation.ok}
                onClick={handleConfirmTakeTokens}
                className="btn-gloss-gold min-h-[38px] rounded-full px-3.5 text-xs font-black uppercase disabled:opacity-40"
              >
                Lấy ({selectedTokenTotal})
              </button>
            </>
          ) : (
            <span
              className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
                isMyTurn
                  ? 'bg-lime-400/25 text-lime-200 ring-1 ring-lime-300/70'
                  : 'bg-black/35 text-amber-100/70'
              }`}
            >
              {mustChooseNoble
                ? 'Chọn Quý tộc!'
                : mustDiscard
                  ? `Trả ${mustDiscard.excess} đá!`
                  : isMyTurn
                    ? 'Lượt bạn!'
                    : 'Chờ lượt...'}
            </span>
          )}
        </div>
      </footer>

      {/* Card Action Modal (Buy / Reserve) */}
      {inspectedCard && me && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
          onClick={() => setInspectedCard(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex w-full max-w-xs flex-col items-center gap-3 rounded-3xl border-2 border-amber-300/60 bg-gradient-to-b from-[#4f3041] to-[#261620] p-4 shadow-2xl"
          >
            <div className="h-36 w-28">
              <DevelopmentCard
                card={inspectedCard.card}
                compact={false}
                affordable={computePayment(inspectedCard.card, me.tokens, me.bonuses).canAfford}
              />
            </div>

            {(() => {
              const pay = computePayment(inspectedCard.card, me.tokens, me.bonuses);
              const costEntries = TOKEN_COLORS.filter((c) => pay.payment[c] > 0);
              return (
                <>
                  <div className="text-center text-xs text-amber-100/90">
                    <p className="font-bold">
                      Thẻ Cấp {inspectedCard.card.tier} · Bonus{' '}
                      {GEM_LABEL_VI[inspectedCard.card.bonus]}
                      {inspectedCard.card.points > 0 ? ` · +${inspectedCard.card.points}đ` : ''}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center justify-center gap-1">
                      <span className="text-[11px] opacity-80">Trả thực tế:</span>
                      {costEntries.length === 0 ? (
                        <span className="font-bold text-lime-300">Miễn phí!</span>
                      ) : (
                        costEntries.map((c) => (
                          <span
                            key={c}
                            className="inline-flex items-center gap-0.5 rounded-full bg-black/40 px-2 py-0.5 font-mono text-[11px] font-bold"
                          >
                            <GemIcon color={c} className="h-3 w-3" />
                            {pay.payment[c]}
                          </span>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="flex w-full gap-2">
                    <button
                      type="button"
                      disabled={!isMyTurn || Boolean(mustDiscard) || Boolean(mustChooseNoble) || !pay.canAfford}
                      onClick={() => {
                        onAction({
                          type: 'buy_card',
                          cardId: inspectedCard.card.id,
                          fromReserved: inspectedCard.fromReserved,
                        });
                        setInspectedCard(null);
                      }}
                      className="btn-gloss-gold min-h-[44px] flex-1 rounded-full text-xs font-black uppercase disabled:opacity-35"
                    >
                      Mua thẻ
                    </button>
                    {!inspectedCard.fromReserved && (
                      <button
                        type="button"
                        disabled={!isMyTurn || Boolean(mustDiscard) || Boolean(mustChooseNoble) || me.reservedCount >= 3}
                        onClick={() => {
                          onAction({
                            type: 'reserve_card',
                            source: { kind: 'market', cardId: inspectedCard.card.id },
                          });
                          setInspectedCard(null);
                        }}
                        className="btn-gloss-blue min-h-[44px] flex-1 rounded-full text-xs font-black uppercase disabled:opacity-35"
                      >
                        Đặt cọc
                      </button>
                    )}
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* Reserved Cards Drawer */}
      {showReservedDrawer && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
          onClick={() => setShowReservedDrawer(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl border-2 border-amber-300/60 bg-gradient-to-b from-[#4f3041] to-[#261620] p-4 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-black uppercase text-amber-200">
                Thẻ đã đặt cọc ({view.myReservedCards.length}/3)
              </h2>
              <button
                type="button"
                onClick={() => setShowReservedDrawer(false)}
                className="h-8 w-8 rounded-full bg-black/40 text-xs font-black text-white"
              >
                ✕
              </button>
            </div>
            {view.myReservedCards.length === 0 ? (
              <p className="py-4 text-center text-xs text-amber-100/70">
                Chưa có thẻ đặt cọc. Chạm thẻ trên bàn hoặc chồng rút bên trái để đặt cọc (+1 Vàng).
              </p>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {view.myReservedCards.map((card) => (
                  <DevelopmentCard
                    key={card.id}
                    card={card}
                    compact
                    affordable={Boolean(
                      isMyTurn && me && computePayment(card, me.tokens, me.bonuses).canAfford,
                    )}
                    onClick={() => {
                      setShowReservedDrawer(false);
                      setInspectedCard({ card, fromReserved: true });
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Discard Excess Tokens Modal (> 10 limit) */}
      {mustDiscard && me && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm space-y-3 rounded-3xl border-2 border-amber-300 bg-[#3a2230] p-4 text-center shadow-2xl">
            <h2 className="text-base font-black text-amber-200">
              Vượt quá 10 viên đá! Trả lại {mustDiscard.excess} viên
            </h2>
            <div className="grid grid-cols-3 gap-2">
              {TOKEN_COLORS.map((color) => {
                const owned = me.tokens[color];
                const chosen = discardTokens[color] ?? 0;
                return (
                  <div
                    key={color}
                    className="flex flex-col items-center gap-1 rounded-xl border border-white/15 bg-black/30 p-2"
                  >
                    <GemIcon color={color} className="h-6 w-6" />
                    <span className="font-mono text-[10px] text-amber-100/80">
                      Có: {owned}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={chosen <= 0}
                        onClick={() => adjustDiscard(color, -1)}
                        className="h-7 w-7 rounded-full bg-white/15 font-black disabled:opacity-30"
                      >
                        −
                      </button>
                      <span className="w-4 font-mono text-sm font-black text-amber-300">
                        {chosen}
                      </span>
                      <button
                        type="button"
                        disabled={chosen >= owned || discardSum >= mustDiscard.excess}
                        onClick={() => adjustDiscard(color, 1)}
                        className="h-7 w-7 rounded-full bg-amber-400/30 font-black disabled:opacity-30"
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            <button
              type="button"
              disabled={discardSum !== mustDiscard.excess}
              onClick={() => {
                onAction({ type: 'discard_tokens', tokens: discardTokens });
                setDiscardTokens({});
              }}
              className="btn-gloss-gold min-h-[44px] w-full rounded-full text-sm font-black uppercase disabled:opacity-40"
            >
              Xác nhận trả ({discardSum}/{mustDiscard.excess})
            </button>
          </div>
        </div>
      )}

      {/* Rules Modal */}
      {showRules && <SplendorRulesModal onClose={() => setShowRules(false)} />}

      {/* Recent Move History Modal */}
      {showHistory && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
          onClick={() => setShowHistory(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl border-2 border-amber-300/60 bg-gradient-to-b from-[#4f3041] to-[#261620] p-4 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-black uppercase text-amber-200">
                Lịch sử nước đi gần nhất
              </h2>
              <button
                type="button"
                onClick={() => setShowHistory(false)}
                aria-label="Đóng"
                className="h-8 w-8 rounded-full bg-black/40 text-xs font-black text-white"
              >
                ✕
              </button>
            </div>
            {eventLog.length === 0 ? (
              <p className="py-4 text-center text-xs text-amber-100/70">
                Chưa có nước đi nào được ghi lại.
              </p>
            ) : (
              <ul className="max-h-[60dvh] space-y-1.5 overflow-y-auto">
                {eventLog.map((entry, idx) => (
                  <li
                    key={entry.id}
                    className={`rounded-xl border px-3 py-1.5 text-xs ${
                      idx === 0
                        ? 'border-amber-300/60 bg-amber-400/15 font-bold text-amber-100'
                        : 'border-white/10 bg-black/25 text-amber-100/80'
                    }`}
                  >
                    {entry.text}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Noble Inspect Modal (progress tracker) */}
      {inspectedNoble && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
          onClick={() => setInspectedNoble(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs space-y-3 rounded-3xl border-2 border-amber-300/65 bg-gradient-to-b from-[#4f3041] to-[#261620] p-4 text-center shadow-2xl"
          >
            <img
              src={getNobleArtworkSrc(inspectedNoble.id)}
              alt={inspectedNoble.name}
              className="mx-auto h-32 w-32 rounded-2xl border-2 border-amber-300/80 object-cover shadow-xl"
            />
            <div>
              <h2 className="text-base font-black text-amber-200">{inspectedNoble.name}</h2>
              <p className="text-xs font-bold text-white/85">
                +{inspectedNoble.points} điểm uy tín (tự động ghé thăm khi đủ thẻ vĩnh viễn)
              </p>
            </div>
            <ul className="space-y-1.5 text-left">
              {GEM_COLORS.filter((c) => inspectedNoble.requirement[c] > 0).map((color) => {
                const need = inspectedNoble.requirement[color];
                const have = me?.bonuses[color] ?? 0;
                const done = have >= need;
                return (
                  <li
                    key={color}
                    className={`flex items-center justify-between rounded-xl border px-3 py-1.5 text-xs ${
                      done
                        ? 'border-lime-300/60 bg-lime-500/15 text-lime-100'
                        : 'border-white/15 bg-black/30 text-amber-100'
                    }`}
                  >
                    <span className="flex items-center gap-2 font-bold">
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded-[3px] border font-mono text-[9px] font-black ${COST_BADGE_BG[color]}`}
                      >
                        {need}
                      </span>
                      {GEM_LABEL_VI[color]}
                    </span>
                    <span className="font-mono font-black">
                      {have}/{need} {done ? '✓' : `(thiếu ${need - have})`}
                    </span>
                  </li>
                );
              })}
            </ul>
            <button
              type="button"
              onClick={() => setInspectedNoble(null)}
              className="min-h-[38px] w-full rounded-full border border-white/25 bg-black/40 text-xs font-bold text-white"
            >
              Đóng
            </button>
          </div>
        </div>
      )}

      {/* Player Inspect Modal (opponents & self) */}
      {inspectedPlayer && (
        <PlayerInspectModal
          player={inspectedPlayer}
          isMe={inspectedPlayer.playerId === currentPlayerId}
          isCurrentTurn={
            view.phase === 'playing' && view.currentTurnId === inspectedPlayer.playerId
          }
          myReservedCards={
            inspectedPlayer.playerId === currentPlayerId ? view.myReservedCards : undefined
          }
          onSelectReservedCard={(card) => {
            setInspectedPlayerId(null);
            setInspectedCard({ card, fromReserved: true });
          }}
          onClose={() => setInspectedPlayerId(null)}
        />
      )}

      {/* End of Game Standings Modal */}
      {view.phase === 'finished' && view.result && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md space-y-3 rounded-3xl border-2 border-amber-300 bg-gradient-to-b from-[#4f3041] to-[#24141d] p-4 shadow-2xl">
            <header className="text-center">
              <span className="inline-flex rounded-full bg-amber-400/20 px-3 py-0.5 text-[11px] font-bold uppercase text-amber-200">
                Kết thúc ván Splendor
              </span>
              <h2 className="mt-1.5 text-lg font-black text-white">{view.result.summary}</h2>
            </header>

            <ul className="space-y-2">
              {view.result.standings.map((s) => (
                <li
                  key={s.playerId}
                  className={`flex items-center justify-between rounded-2xl border p-2.5 ${
                    s.rank === 1
                      ? 'border-amber-300 bg-amber-400/20'
                      : 'border-white/15 bg-black/25'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-black/40 font-mono text-xs font-black text-amber-300">
                      #{s.rank}
                    </span>
                    <PlayerAvatar
                      nickname={s.nickname}
                      avatar={s.avatar}
                      isBot={s.isBot}
                      className="h-8 w-8 text-xs"
                      emojiClassName="text-lg"
                    />
                    <div>
                      <p className="text-sm font-bold text-white">{s.nickname}</p>
                      <p className="text-[10px] text-amber-100/75">
                        {s.purchasedCount} thẻ · {s.noblesCount} Quý tộc
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-lg font-black text-amber-300">
                    {s.points}đ
                  </span>
                </li>
              ))}
            </ul>

            {isHost ? (
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onReturnLobby}
                  className="btn-gloss-blue min-h-[44px] rounded-full text-xs font-black uppercase"
                >
                  Phòng chờ
                </button>
                <button
                  type="button"
                  onClick={onStartNextRound}
                  className="btn-gloss-gold min-h-[44px] rounded-full text-xs font-black uppercase"
                >
                  Ván mới
                </button>
              </div>
            ) : (
              <p className="rounded-full bg-black/30 py-2.5 text-center text-xs text-amber-100">
                Đang chờ chủ phòng bắt đầu ván mới...
              </p>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
