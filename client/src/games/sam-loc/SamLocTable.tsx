import { useEffect, useMemo, useRef, useState } from 'react';
import {
  canBeat,
  findSuggestedPlay,
  formatComboLabel,
  hasAnyLegalPlay,
  identifyCombo,
  isChop,
  type Card,
  type RoomPublicState,
  type SamLocOpponentView,
  type SamLocPlayerView,
  type TrickState,
} from '@boardgame/shared';
import { useFullscreen } from '../../hooks/useFullscreen';
import { useWakeLock } from '../../hooks/useWakeLock';
import { HandControls } from './HandControls';
import { PlayingCard } from './PlayingCard';
import { RoundResultModal } from './RoundResultModal';
import { RulesModal } from './RulesModal';
import {
  isSoundMuted,
  playBaoAlert,
  playCardTick,
  playChopImpact,
  playRoundWin,
  setSoundMuted,
} from './sound';

interface SamLocTableProps {
  room: RoomPublicState;
  currentPlayerId: string;
  view: SamLocPlayerView;
  error: string | null;
  onAction: (action: unknown) => void;
  onStartNextRound: () => void;
  onReturnLobby: () => void;
}

type Direction = 'north' | 'east' | 'west' | 'south';

const DIRECTION_ANIM_CLASS: Record<Direction, string> = {
  south: 'animate-card-from-south',
  north: 'animate-card-from-north',
  east: 'animate-card-from-east',
  west: 'animate-card-from-west',
};

const DIRECTION_ARROW: Record<Direction, string> = {
  south: '↑',
  north: '↓',
  east: '←',
  west: '→',
};

/* Classic Royal Blue ornate card back; pulses red-gold when player is Báo 1 */
function CardBackCount({ count, isBaoOne = false }: { count: number; isBaoOne?: boolean }) {
  return (
    <div className="relative shrink-0">
      {isBaoOne && (
        <span
          aria-hidden="true"
          className="animate-bao-ring pointer-events-none absolute -inset-1 rounded-md border-2 border-amber-300 bg-red-500/30"
        />
      )}
      <div
        className={`relative flex h-12 w-9 items-center justify-center rounded-[5px] border-2 shadow-[0_3px_10px_rgba(0,0,0,0.45)] sm:h-14 sm:w-10 ${
          isBaoOne
            ? 'border-amber-300 bg-gradient-to-br from-red-500 via-red-700 to-red-950 shadow-[0_0_16px_rgba(245,158,11,0.75)]'
            : 'border-white bg-gradient-to-br from-[#4760b3] via-[#2c4087] to-[#1e2c61]'
        }`}
        title={`Còn ${count} lá`}
      >
        <div
          className={`pointer-events-none absolute inset-[3px] rounded-[2px] border bg-[repeating-linear-gradient(45deg,rgba(255,255,255,0.08)_0px,rgba(255,255,255,0.08)_2px,transparent_2px,transparent_5px)] ${
            isBaoOne ? 'border-amber-200/70' : 'border-indigo-200/50'
          }`}
        />
        <span
          className={`relative flex h-6 w-6 items-center justify-center rounded-full font-mono text-xs font-black text-white shadow-inner sm:text-sm ${
            isBaoOne ? 'bg-red-950/95 ring-1 ring-amber-300' : 'bg-[#1a2654]/90'
          }`}
        >
          {count}
        </span>
      </div>
    </div>
  );
}

/* Round blue-and-gold alarm clock badge shown in table center during Báo Sâm */
function CountdownClock({ deadline }: { deadline: number | null }) {
  const [secondsLeft, setSecondsLeft] = useState(12);

  useEffect(() => {
    if (!deadline) return;
    const tick = () => {
      setSecondsLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    };
    tick();
    const id = window.setInterval(tick, 200);
    return () => window.clearInterval(id);
  }, [deadline]);

  return (
    <div className="relative flex h-16 w-16 items-center justify-center rounded-full border-[4px] border-amber-300 bg-gradient-to-b from-[#60b6ff] via-[#257ae2] to-[#144ca3] shadow-[0_6px_22px_rgba(0,0,0,0.5),inset_0_2px_4px_rgba(255,255,255,0.55)] sm:h-20 sm:w-20">
      <div className="pointer-events-none absolute -top-2.5 h-2 w-8 rounded-full border border-slate-300 bg-gradient-to-b from-white to-slate-300 shadow" />
      <div className="pointer-events-none absolute -left-1.5 -top-1.5 h-4 w-4 -rotate-45 rounded-t-full border border-amber-200 bg-gradient-to-b from-slate-100 to-slate-400" />
      <div className="pointer-events-none absolute -right-1.5 -top-1.5 h-4 w-4 rotate-45 rounded-t-full border border-amber-200 bg-gradient-to-b from-slate-100 to-slate-400" />
      <span className="font-mono text-2xl font-black text-white drop-shadow sm:text-3xl">
        {secondsLeft}
      </span>
    </div>
  );
}

function OpponentSeat({
  opp,
  direction,
  isTurn,
  phase,
}: {
  opp: SamLocOpponentView;
  direction: 'north' | 'east' | 'west';
  isTurn: boolean;
  phase: SamLocPlayerView['phase'];
}) {
  const initial = opp.nickname.slice(0, 1).toUpperCase();
  const stampText = (() => {
    if (phase === 'bao_sam' && opp.baoSamResponse === 'declined') return 'HỦY BÁO';
    if (opp.isSamDeclarer) return 'BÁO SÂM';
    if (opp.hasPassed && !opp.isBaoOne) return 'BỎ LƯỢT';
    return null;
  })();

  const avatarBlock = (
    <div className="relative flex flex-col items-center">
      {opp.isBaoOne && (
        <span
          aria-hidden="true"
          className="animate-bao-ring pointer-events-none absolute top-0 h-12 w-12 rounded-full border-[3px] border-amber-300 bg-red-500/25 sm:h-14 sm:w-14"
        />
      )}
      <div
        className={`relative flex h-12 w-12 items-center justify-center rounded-full text-base font-black shadow-[0_4px_12px_rgba(0,0,0,0.45)] transition sm:h-14 sm:w-14 ${
          opp.isBot
            ? 'bg-gradient-to-b from-sky-200 via-sky-500 to-blue-800 text-white'
            : 'bg-gradient-to-b from-amber-100 via-amber-400 to-amber-700 text-[#3a1a00]'
        } ${
          opp.isBaoOne
            ? 'ring-[3.5px] ring-red-400 shadow-[0_0_22px_rgba(239,68,68,0.9)]'
            : isTurn
              ? 'ring-[3.5px] ring-amber-300 shadow-[0_0_20px_rgba(252,211,77,0.75)]'
              : 'ring-2 ring-white/75'
        }`}
      >
        {opp.isBot ? 'B' : initial}

        {/* Vivid glowing "BÁO" badge when opponent has 1 card left */}
        {opp.isBaoOne && (
          <span className="animate-bao-pop pointer-events-none absolute -top-3.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border-2 border-amber-300 bg-gradient-to-b from-red-500 to-red-700 px-2.5 py-0.5 text-[11px] font-black tracking-wider text-white shadow-[0_0_16px_rgba(239,68,68,0.95)]">
            BÁO!
          </span>
        )}

        {/* Classic bold outlined stamp overlaying the avatar */}
        {stampText && (
          <span className="stamp-text pointer-events-none absolute inset-x-[-10px] top-1/2 -translate-y-1/2 text-center text-[11px] font-black leading-none tracking-tight sm:text-xs">
            {stampText}
          </span>
        )}

        {/* Overlapping dark nameplate strip matching classic layout */}
        <div className="absolute -bottom-1.5 left-1/2 max-w-[82px] -translate-x-1/2 truncate rounded-full bg-black/75 px-2.5 py-0.5 text-[10px] font-bold leading-none text-white shadow">
          {opp.nickname}
        </div>
      </div>

      {/* Vibrant golden score directly underneath */}
      <span className="mt-2.5 font-mono text-xs font-extrabold tabular-nums text-amber-300 drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)] sm:text-sm">
        {opp.totalScore > 0 ? `+${opp.totalScore}` : opp.totalScore}
      </span>
    </div>
  );

  const cardStack = <CardBackCount count={opp.cardCount} isBaoOne={opp.isBaoOne} />;

  if (direction === 'east') {
    return (
      <div className="flex items-center gap-2 sm:gap-3">
        {cardStack}
        {avatarBlock}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 sm:gap-3">
      {avatarBlock}
      {cardStack}
    </div>
  );
}

function trickKey(trick: TrickState | null): string {
  if (!trick) return '';
  return `${trick.ownerId}:${trick.combo.cards.map((c) => c.id).join(',')}`;
}

export function SamLocTable({
  room,
  currentPlayerId,
  view,
  error,
  onAction,
  onStartNextRound,
  onReturnLobby,
}: SamLocTableProps) {
  useWakeLock(true);
  const { supported: fsSupported, isFullscreen, toggleFullscreen } = useFullscreen();

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [sortDesc, setSortDesc] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [muted, setMuted] = useState(() => isSoundMuted());
  const prevPhaseRef = useRef(view.phase);

  const toggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      setSoundMuted(next);
      return next;
    });
  };

  const prevTrickRef = useRef<TrickState | null>(null);
  const lastKeyRef = useRef<string>('');
  const [ghostTrick, setGhostTrick] = useState<TrickState | null>(null);

  // Trigger sound effect when any player newly drops to 1 card (no center banner blocking cards)
  const prevBaoOneRef = useRef<Set<string>>(new Set());

  const baoOneKey = view.baoOnePlayerIds.join(',');
  useEffect(() => {
    const prevSet = prevBaoOneRef.current;
    const currentSet = new Set(view.baoOnePlayerIds);
    const newlyBao = view.baoOnePlayerIds.find((id) => !prevSet.has(id));
    prevBaoOneRef.current = currentSet;

    if (newlyBao && view.phase === 'playing') {
      playBaoAlert();
    }
  }, [baoOneKey, view.phase, view.baoOnePlayerIds]);

  const currentKey = trickKey(view.currentTrick);
  useEffect(() => {
    if (currentKey === lastKeyRef.current) return;
    if (!view.currentTrick) {
      setGhostTrick(null);
      prevTrickRef.current = null;
      lastKeyRef.current = '';
      return;
    }
    if (prevTrickRef.current) {
      setGhostTrick(prevTrickRef.current);
      if (isChop(view.currentTrick.combo, prevTrickRef.current.combo)) {
        playChopImpact();
      } else {
        playCardTick();
      }
    } else {
      playCardTick();
    }
    prevTrickRef.current = view.currentTrick;
    lastKeyRef.current = currentKey;
  }, [currentKey, view.currentTrick]);

  useEffect(() => {
    if (prevPhaseRef.current !== 'finished' && view.phase === 'finished') {
      playRoundWin();
    }
    prevPhaseRef.current = view.phase;
  }, [view.phase]);

  const me = room.players.find((p) => p.id === currentPlayerId);
  const isHost = Boolean(me?.isHost);
  const isMyTurn = view.phase === 'playing' && view.currentTurnId === currentPlayerId;
  const iAmBaoOne = view.baoOnePlayerIds.includes(currentPlayerId);
  const iAmSamDeclarer = view.samDeclarerId === currentPlayerId;

  useEffect(() => {
    const handSet = new Set(view.myHand.map((c) => c.id));
    setSelectedIds((prev) => prev.filter((id) => handSet.has(id)));
  }, [view.myHand]);

  const displayedHand = useMemo(() => {
    const list = [...view.myHand];
    if (sortDesc) list.reverse();
    return list;
  }, [view.myHand, sortDesc]);

  const seats = useMemo(() => {
    const opps = view.opponents;
    if (opps.length === 1) {
      return { north: opps[0], east: null, west: null };
    }
    if (opps.length === 2) {
      return { north: null, east: opps[0], west: opps[1] };
    }
    return { east: opps[0] ?? null, north: opps[1] ?? null, west: opps[2] ?? null };
  }, [view.opponents]);

  const getPlayerDirection = (playerId: string): Direction => {
    if (playerId === currentPlayerId) return 'south';
    if (seats.north?.playerId === playerId) return 'north';
    if (seats.east?.playerId === playerId) return 'east';
    if (seats.west?.playerId === playerId) return 'west';
    return 'north';
  };

  const toggleCard = (cardId: string) => {
    setSelectedIds((prev) =>
      prev.includes(cardId) ? prev.filter((id) => id !== cardId) : [...prev, cardId],
    );
  };

  const selectedCards: Card[] = useMemo(() => {
    const map = new Map(view.myHand.map((c) => [c.id, c]));
    return selectedIds.map((id) => map.get(id)!).filter(Boolean);
  }, [selectedIds, view.myHand]);

  const selectedCombo = useMemo(
    () => (selectedCards.length > 0 ? identifyCombo(selectedCards) : null),
    [selectedCards],
  );

  const isForbiddenTwo =
    selectedCards.length > 0 &&
    selectedCards.length === view.myHand.length &&
    selectedCards.every((c) => c.rank === 15);

  const onlyTwosLeft =
    view.myHand.length > 0 && view.myHand.every((c) => c.rank === 15);

  const mustIncludeMissing =
    Boolean(view.mustIncludeCardId) &&
    selectedIds.length > 0 &&
    !selectedIds.includes(view.mustIncludeCardId!);

  const hasLegalMove = useMemo(
    () => (isMyTurn ? hasAnyLegalPlay(view.myHand, view.currentTrick?.combo ?? null) : true),
    [isMyTurn, view.myHand, view.currentTrick],
  );

  const suggestPass = isMyTurn && Boolean(view.currentTrick) && !hasLegalMove;

  const selectedIsLegal = Boolean(
    selectedCombo &&
      (!view.currentTrick || canBeat(selectedCombo, view.currentTrick.combo)) &&
      !isForbiddenTwo &&
      !mustIncludeMissing,
  );

  const playLabel = (() => {
    if (!selectedCombo || !selectedIsLegal) return 'ĐÁNH BÀI';
    if (view.currentTrick && isChop(selectedCombo, view.currentTrick.combo)) {
      return `CHẶT ${formatComboLabel(selectedCombo)}`;
    }
    return `ĐÁNH ${formatComboLabel(selectedCombo)}`;
  })();

  const warningText = (() => {
    if (!isMyTurn) return null;
    if (isForbiddenTwo || onlyTwosLeft) {
      return 'Không thể về bằng 2 (Thối 2) — hãy bấm Bỏ lượt.';
    }
    if (suggestPass) {
      return 'Không có bài chặn được — bạn nên bấm Bỏ lượt.';
    }
    if (view.mustBlockBaoOneCardId) {
      return 'Giữ cửa Báo 1: bắt buộc chặn bằng lá lớn nhất viền vàng!';
    }
    if (view.mustIncludeCardId) {
      return 'Lượt đầu ván 1: bắt buộc đánh kèm lá nhỏ nhất viền vàng.';
    }
    return null;
  })();

  const handlePlay = () => {
    if (!isMyTurn || !selectedIsLegal) return;
    onAction({ type: 'play', cardIds: selectedIds });
  };

  const suggestedIds = useMemo(
    () =>
      isMyTurn
        ? findSuggestedPlay(view.myHand, view.currentTrick?.combo ?? null, {
            mustIncludeCardId: view.mustIncludeCardId,
            mustBlockBaoOneCardId: view.mustBlockBaoOneCardId,
          })
        : null,
    [
      isMyTurn,
      view.myHand,
      view.currentTrick,
      view.mustIncludeCardId,
      view.mustBlockBaoOneCardId,
    ],
  );

  const handleHint = () => {
    if (suggestedIds) {
      setSelectedIds(suggestedIds);
    }
  };

  const totalScoreSum = room.players.reduce((s, p) => s + p.totalScore, 0);
  const currentDirection: Direction = view.currentTrick
    ? getPlayerDirection(view.currentTrick.ownerId)
    : 'south';

  const myInitial = (me?.nickname ?? 'B').slice(0, 1).toUpperCase();

  return (
    <main className="relative mx-auto flex h-dvh w-full max-w-5xl flex-col justify-between overflow-hidden px-2 py-2 sm:px-4 sm:py-3">
      {/* Large Royal Crimson Oval Table Frame matching the YouTube reference */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-3 inset-y-4 rounded-[3rem] border-2 border-amber-400/50 bg-[radial-gradient(ellipse_at_center,#a81824_0%,#850f19_58%,#59080f_100%)] shadow-[inset_0_0_55px_rgba(0,0,0,0.42),0_12px_36px_rgba(0,0,0,0.45)] sm:inset-x-6 sm:inset-y-5 sm:rounded-[4.5rem]"
      />

      {/* Portrait hint on narrow phones */}
      <div className="relative z-20 mb-1 items-center justify-center rounded-full border border-amber-300/40 bg-black/45 px-3 py-1 text-center text-[11px] font-semibold text-amber-200 portrait:flex landscape:hidden sm:hidden">
        Xoay ngang điện thoại để chơi bàn đỏ 4 hướng đẹp nhất
      </div>

      {/* Top Row: Minimal HUD + Bắc (North) + Lobby Button */}
      <header className="relative z-10 grid grid-cols-[1fr_auto_1fr] items-start gap-2">
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="rounded-full border border-amber-300/40 bg-black/45 px-2.5 py-0.5 font-mono text-xs font-black tracking-wider text-amber-200">
            {room.code}
          </span>
          <span className="rounded-full bg-amber-400 px-2 py-0.5 font-mono text-[10px] font-black text-[#3a1a00]">
            x{room.settings.betMultiplier}
          </span>
          <span className="hidden rounded-full bg-black/40 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-100/90 sm:inline-flex">
            ∑={totalScoreSum}
          </span>
        </div>

        <div className="flex justify-center">
          {seats.north ? (
            <OpponentSeat
              opp={seats.north}
              direction="north"
              phase={view.phase}
              isTurn={view.phase === 'playing' && view.currentTurnId === seats.north.playerId}
            />
          ) : (
            <span className="pt-1 text-xs font-bold uppercase tracking-widest text-amber-200/70">
              Sâm Lốc · Ván {room.roundNumber}
            </span>
          )}
        </div>

        <div className="flex items-center justify-end gap-1.5 pt-0.5">
          {fsSupported && (
            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
              title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
              className="flex h-[36px] w-[36px] items-center justify-center rounded-full border-2 border-amber-200/55 bg-black/40 text-sm font-black text-amber-100 shadow-md active:scale-[0.95]"
            >
              {isFullscreen ? '⤡' : '⛶'}
            </button>
          )}
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            title={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            className="flex h-[36px] w-[36px] items-center justify-center rounded-full border-2 border-amber-200/55 bg-black/40 text-xs font-bold text-amber-100 shadow-md active:scale-[0.95]"
          >
            {muted ? '🔇' : '🔊'}
          </button>
          <button
            type="button"
            onClick={() => setShowRules(true)}
            aria-label="Luật chơi và cách tính điểm"
            title="Luật chơi & Tính điểm"
            className="flex h-[36px] w-[36px] items-center justify-center rounded-full border-2 border-amber-300/80 bg-gradient-to-b from-[#a51c28] to-[#680b14] text-sm font-black text-amber-200 shadow-md active:scale-[0.95]"
          >
            !
          </button>
          {isHost && (
            <button
              type="button"
              onClick={onReturnLobby}
              className="flex min-h-[36px] items-center rounded-full border-2 border-amber-200/60 bg-gradient-to-b from-[#a51c28] to-[#680b14] px-3 text-[11px] font-extrabold text-white shadow-md active:scale-[0.96]"
            >
              Phòng chờ
            </button>
          )}
        </div>
      </header>

      {/* Middle Arena: Tây (West) — Center Action / Trick Area — Đông (East) */}
      <section className="relative z-10 grid min-h-0 flex-1 grid-cols-[112px_1fr_112px] items-center gap-1 sm:grid-cols-[164px_1fr_164px] sm:gap-2">
        <div className="flex items-center justify-start pl-1">
          {seats.west && (
            <OpponentSeat
              opp={seats.west}
              direction="west"
              phase={view.phase}
              isTurn={view.phase === 'playing' && view.currentTurnId === seats.west.playerId}
            />
          )}
        </div>

        {/* Center of the Royal Crimson Table */}
        <div className="relative flex h-full flex-col items-center justify-center gap-2 px-2">
          {view.lastEvent && view.phase !== 'bao_sam' && (
            <div className="max-w-[95%] truncate rounded-full border border-amber-300/35 bg-black/40 px-3 py-0.5 text-center text-[11px] font-semibold text-amber-100 shadow sm:text-xs">
              {view.lastEvent}
            </div>
          )}

          {view.phase === 'bao_sam' ? (
            <CountdownClock deadline={view.baoSamDeadline} />
          ) : view.currentTrick ? (
            <div className="relative flex items-center justify-center">
              {ghostTrick && trickKey(ghostTrick) !== currentKey && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -translate-y-2 scale-[0.86] opacity-30"
                >
                  <div className="flex items-center justify-center -space-x-3">
                    {ghostTrick.combo.cards.map((card) => (
                      <PlayingCard key={`ghost-${card.id}`} card={card} size="md" />
                    ))}
                  </div>
                </div>
              )}

              <div
                key={currentKey}
                className={`relative z-10 flex flex-col items-center gap-1.5 ${DIRECTION_ANIM_CLASS[currentDirection]}`}
              >
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/60 bg-black/65 px-2.5 py-0.5 text-[10px] font-bold text-amber-200 shadow sm:text-[11px]">
                  <span className="font-mono text-amber-300">
                    {DIRECTION_ARROW[currentDirection]}
                  </span>
                  <span>{view.currentTrick.ownerName}</span>
                  <span className="text-white/40">·</span>
                  <span className="text-white">
                    {formatComboLabel(view.currentTrick.combo)}
                  </span>
                </span>
                <div className="flex items-center justify-center -space-x-2 sm:-space-x-1">
                  {view.currentTrick.combo.cards.map((card, i) => (
                    <div key={card.id} style={{ zIndex: i }} className="relative">
                      <PlayingCard card={card} size="md" />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <p className="text-center text-xs font-medium text-amber-100/75">
              Bàn trống — ai cầm cái ra bài mới
            </p>
          )}
        </div>

        <div className="flex items-center justify-end pr-1">
          {seats.east && (
            <OpponentSeat
              opp={seats.east}
              direction="east"
              phase={view.phase}
              isTurn={view.phase === 'playing' && view.currentTurnId === seats.east.playerId}
            />
          )}
        </div>
      </section>

      {/* Bottom Area: Warning + Glossy Action Pills + Nam Avatar + Pure White Fixed-Layer Hand */}
      <section className="relative z-10 flex flex-col gap-1.5 pb-1">
        {warningText && (
          <div className="flex justify-center">
            <span
              role="alert"
              className="rounded-full border border-amber-300/70 bg-black/65 px-3.5 py-1 text-center text-[11px] font-bold text-amber-200 shadow"
            >
              {warningText}
            </span>
          </div>
        )}

        {error && (
          <div className="pointer-events-none fixed left-1/2 top-14 z-40 -translate-x-1/2 rounded-full border-2 border-rose-300 bg-rose-900/95 px-4 py-1.5 text-center text-xs font-bold text-white shadow-xl">
            {error}
          </div>
        )}

        <HandControls
          phase={view.phase}
          isMyTurn={isMyTurn}
          canPass={Boolean(view.currentTrick) || onlyTwosLeft}
          suggestPass={suggestPass}
          canHint={Boolean(suggestedIds && suggestedIds.length > 0)}
          selectedCount={selectedIds.length}
          playLabel={playLabel}
          canPlay={selectedIsLegal}
          myBaoSamResponse={view.myBaoSamResponse}
          onBaoSam={(declare) => onAction({ type: 'bao_sam', declare })}
          onPlay={handlePlay}
          onPass={() => onAction({ type: 'pass' })}
          onHint={handleHint}
          onClear={() => setSelectedIds([])}
          onSort={() => setSortDesc((prev) => !prev)}
        />

        <div className="flex items-end justify-between gap-2 px-1 pt-2 sm:px-2">
          {/* Nam (Current player) avatar cleanly at bottom-left */}
          <div className="relative hidden shrink-0 flex-col items-center pb-1 sm:flex">
            {iAmBaoOne && (
              <span
                aria-hidden="true"
                className="animate-bao-ring pointer-events-none absolute top-0 h-12 w-12 rounded-full border-[3px] border-amber-300 bg-red-500/25"
              />
            )}
            <div
              className={`relative flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-b from-amber-100 via-amber-400 to-amber-700 text-base font-black text-[#3a1a00] shadow-lg ${
                iAmBaoOne
                  ? 'ring-[3.5px] ring-red-400 shadow-[0_0_22px_rgba(239,68,68,0.9)]'
                  : isMyTurn
                    ? 'ring-[3.5px] ring-amber-300 shadow-[0_0_20px_rgba(252,211,77,0.85)]'
                    : 'ring-2 ring-white/80'
              }`}
            >
              {myInitial}
              {iAmBaoOne && (
                <span className="animate-bao-pop pointer-events-none absolute -top-3.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border-2 border-amber-300 bg-gradient-to-b from-red-500 to-red-700 px-2.5 py-0.5 text-[11px] font-black tracking-wider text-white shadow-[0_0_16px_rgba(239,68,68,0.95)]">
                  BÁO!
                </span>
              )}
              {iAmSamDeclarer && !iAmBaoOne && (
                <span className="stamp-text absolute -top-2 whitespace-nowrap text-[10px] font-black">
                  BÁO SÂM
                </span>
              )}
              <div className="absolute -bottom-1.5 left-1/2 max-w-[88px] -translate-x-1/2 truncate rounded-full bg-black/80 px-2.5 py-0.5 text-[10px] font-bold leading-none text-white">
                {me?.nickname}
              </div>
            </div>
            <span className="mt-2.5 font-mono text-xs font-extrabold tabular-nums text-amber-300 drop-shadow">
              {(me?.totalScore ?? 0) > 0 ? `+${me?.totalScore}` : (me?.totalScore ?? 0)}
            </span>
          </div>

          {/* Pure white hand with strictly fixed zIndex: index so selected cards NEVER cover neighbors */}
          <div className="flex flex-1 items-end justify-center pb-0.5">
            {displayedHand.map((card, index) => {
              const isSelected = selectedIds.includes(card.id);
              const isHighlighted =
                card.id === view.mustIncludeCardId ||
                card.id === view.mustBlockBaoOneCardId;
              return (
                <div
                  key={card.id}
                  style={{ zIndex: index }}
                  className={`relative ${
                    index === 0 ? '' : '-ml-[24px] landscape:-ml-[18px] sm:-ml-[20px]'
                  }`}
                >
                  <PlayingCard
                    card={card}
                    size="lg"
                    selected={isSelected}
                    highlighted={isHighlighted}
                    onClick={() => toggleCard(card.id)}
                  />
                </div>
              );
            })}
          </div>

          {/* Balance spacer on sm+ so hand stays dead-center */}
          <div className="hidden w-12 shrink-0 sm:block" />
        </div>
      </section>

      {showRules && (
        <RulesModal
          betMultiplier={room.settings.betMultiplier}
          playerCount={room.players.length}
          onClose={() => setShowRules(false)}
        />
      )}

      {view.phase === 'finished' && view.roundResult && (
        <RoundResultModal
          result={view.roundResult}
          players={room.players}
          currentPlayerId={currentPlayerId}
          isHost={isHost}
          onNextRound={onStartNextRound}
          onReturnLobby={onReturnLobby}
        />
      )}
    </main>
  );
}
