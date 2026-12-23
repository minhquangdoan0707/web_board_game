import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BANG_CARD_INFO,
  BANG_CHARACTERS,
  BANG_ROLE_INFO,
  type BangCard,
  type BangCharacterId,
  type BangPlayerPublic,
  type BangPlayerView,
  type BangRole,
  type BangTargetCard,
  type RoomPublicState,
} from '@boardgame/shared';
import { useFullscreen } from '../../hooks/useFullscreen';
import { useWakeLock } from '../../hooks/useWakeLock';
import {
  isSoundMuted,
  playBaoAlert,
  playCardTick,
  playChopImpact,
  playRoundWin,
  setSoundMuted,
} from '../sam-loc/sound';
import { getBangCharacterArtworkSrc } from './artwork';
import { BangCardView } from './BangCard';
import { BangRulesModal } from './BangRulesModal';

interface BangTableProps {
  room: RoomPublicState;
  currentPlayerId: string;
  view: BangPlayerView;
  error: string | null;
  onAction: (action: unknown) => void;
  onStartNextRound: () => void;
  onReturnLobby: () => void;
}

const ROLE_BADGE_CLS: Record<BangRole, string> = {
  sheriff: 'border-amber-300 bg-amber-500/30 text-amber-100',
  deputy: 'border-sky-300 bg-sky-500/30 text-sky-100',
  outlaw: 'border-rose-300 bg-rose-500/30 text-rose-100',
  renegade: 'border-purple-300 bg-purple-500/30 text-purple-100',
};

const ROLE_ICON: Record<BangRole, string> = {
  sheriff: '★',
  deputy: '🛡️',
  outlaw: '💀',
  renegade: '🎭',
};

function needsTarget(card: BangCard, isCalamity: boolean): boolean {
  if (card.name === 'missed' && isCalamity) return true;
  return (
    card.name === 'bang' ||
    card.name === 'panic' ||
    card.name === 'cat_balou' ||
    card.name === 'duel' ||
    card.name === 'jail'
  );
}

function isValidTarget(
  card: BangCard,
  target: BangPlayerPublic,
  isCalamity: boolean,
): boolean {
  if (!target.alive) return false;
  if (card.name === 'bang' || (card.name === 'missed' && isCalamity)) {
    return target.inRangeOfMe;
  }
  if (card.name === 'panic') {
    return (
      target.distanceFromMe !== null &&
      target.distanceFromMe <= 1 &&
      (target.handCount > 0 || target.inPlay.length > 0)
    );
  }
  if (card.name === 'cat_balou') {
    return target.handCount > 0 || target.inPlay.length > 0;
  }
  if (card.name === 'duel') {
    return true;
  }
  if (card.name === 'jail') {
    return target.role !== 'sheriff' && !target.inPlay.some((c) => c.name === 'jail');
  }
  return false;
}

function useCountdownSeconds(deadline: number | null | undefined): number | null {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!deadline) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [deadline]);
  if (!deadline) return null;
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}

function BulletGlyph({ filled, vertical = false }: { filled: boolean; vertical?: boolean }) {
  return (
    <svg
      viewBox={vertical ? '0 0 24 10' : '0 0 10 20'}
      aria-hidden="true"
      className={vertical ? 'h-3 w-7 shrink-0' : 'h-3.5 w-2 shrink-0'}
    >
      {vertical ? (
        <path
          d="M2 2 H15 L22 5 L15 8 H2 Z"
          fill={filled ? '#eab308' : '#3b2b1d'}
          stroke={filled ? '#fef08a' : '#786248'}
          strokeWidth="1.2"
          opacity={filled ? 1 : 0.45}
        />
      ) : (
        <path
          d="M2 18 V7 L5 2 L8 7 V18 Z"
          fill={filled ? '#eab308' : '#3b2b1d'}
          stroke={filled ? '#fef08a' : '#786248'}
          strokeWidth="1"
          opacity={filled ? 1 : 0.4}
        />
      )}
    </svg>
  );
}

function BulletLife({ life, maxLife }: { life: number; maxLife: number }) {
  const clamped = Math.max(0, Math.min(life, maxLife));
  return (
    <span
      className="inline-flex items-center gap-[2px]"
      aria-label={`Máu ${clamped}/${maxLife}`}
      title={`Máu ${clamped}/${maxLife}`}
    >
      {Array.from({ length: maxLife }).map((_, i) => (
        <BulletGlyph key={i} filled={i < clamped} />
      ))}
      <span className="ml-1 font-mono text-[10px] font-black text-amber-200/90">
        {clamped}/{maxLife}
      </span>
    </span>
  );
}

function CharacterCardModal({
  characterId,
  nickname,
  life,
  maxLife,
  role,
  onClose,
}: {
  characterId: BangCharacterId;
  nickname: string;
  life: number;
  maxLife: number;
  role: BangRole | null;
  onClose: () => void;
}) {
  const info = BANG_CHARACTERS[characterId];
  const clamped = Math.max(0, Math.min(life, maxLife));
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="no-force-dark relative w-[250px] rounded-2xl bg-white p-[6px] text-stone-900 shadow-[0_24px_48px_rgba(0,0,0,0.75)]"
      >
        <div className="relative flex flex-col items-center rounded-xl border-[6px] border-[#9e9666] bg-[#faf4e4] px-3 pb-3 pt-2.5">
          <span aria-hidden="true" className="pointer-events-none absolute -top-1 left-5 h-1.5 w-3 rounded-full bg-white" />
          <span aria-hidden="true" className="pointer-events-none absolute -bottom-1 right-6 h-1.5 w-3 rounded-full bg-white" />

          <h2 className="font-western text-center text-base font-black uppercase tracking-wide text-stone-950">
            {info.name}
          </h2>
          <p className="text-[10px] font-bold text-stone-600">{nickname}</p>

          {/* Sepia portrait + golden bullet stack on the right (matching classic BANG! card) */}
          <div className="relative mt-2 w-full">
            <div className="overflow-hidden rounded-md border border-[#9e9666]/80 bg-[#f3ead3] shadow-inner">
              <img
                src={getBangCharacterArtworkSrc(characterId)}
                alt={info.name}
                decoding="async"
                className="h-[178px] w-full object-cover"
              />
            </div>
            <div className="absolute -right-2.5 top-2 flex flex-col gap-1">
              {Array.from({ length: maxLife }).map((_, i) => (
                <div
                  key={i}
                  className="-rotate-12 drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)]"
                >
                  <BulletGlyph filled={i < clamped} vertical />
                </div>
              ))}
            </div>
          </div>

          <p className="mt-2.5 text-center text-xs font-semibold leading-snug text-stone-800">
            {info.ability}
          </p>

          {role && (
            <div className="mt-2.5 w-full rounded-xl border border-stone-300 bg-white/80 p-2 text-center">
              <p className="font-western text-xs font-black uppercase text-stone-900">
                {ROLE_ICON[role]} {BANG_ROLE_INFO[role].name}
              </p>
              <p className="mt-0.5 text-[10.5px] leading-snug text-stone-700">
                {BANG_ROLE_INFO[role].description}
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className="mt-3 w-full rounded-full border border-[#8a4d22] bg-[#8a4d22] py-1.5 text-xs font-black uppercase text-amber-50 active:scale-95"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}

export function BangTable({
  room,
  currentPlayerId,
  view,
  error,
  onAction,
  onStartNextRound,
  onReturnLobby,
}: BangTableProps) {
  useWakeLock(true);
  const { isFullscreen, supported: fsSupported, toggleFullscreen } = useFullscreen();
  const [muted, setMuted] = useState(() => isSoundMuted());
  const [showRules, setShowRules] = useState(false);

  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [inspectPlayer, setInspectPlayer] = useState<BangPlayerPublic | null>(null);
  const [targetPickerCard, setTargetPickerCard] = useState<BangCard | null>(null);
  const [jesseMode, setJesseMode] = useState(false);
  const [zonePicker, setZonePicker] = useState<{ card: BangCard; target: BangPlayerPublic } | null>(null);
  const [discardMode, setDiscardMode] = useState(false);
  const [discardIds, setDiscardIds] = useState<string[]>([]);
  const [sidMode, setSidMode] = useState(false);
  const [sidIds, setSidIds] = useState<string[]>([]);
  const [respondIds, setRespondIds] = useState<string[]>([]);

  const lastLogRef = useRef<string | null>(null);
  const prevFinishedRef = useRef(false);

  const me = view.players.find((p) => p.playerId === currentPlayerId) ?? null;
  const isHost = Boolean(room.players.find((p) => p.id === currentPlayerId)?.isHost);
  const myChar = me?.character ? BANG_CHARACTERS[me.character] : null;
  const isCalamity = me?.character === 'calamity_janet';
  const isJesse = me?.character === 'jesse_jones';
  const isPedro = me?.character === 'pedro_ramirez';
  const isSid = me?.character === 'sid_ketchum';
  const aliveCount = view.players.filter((p) => p.alive).length;

  const opponents = useMemo(() => {
    const idx = view.players.findIndex((p) => p.playerId === currentPlayerId);
    if (idx === -1) return view.players;
    const ordered: BangPlayerPublic[] = [];
    for (let i = 1; i < view.players.length; i += 1) {
      ordered.push(view.players[(idx + i) % view.players.length]);
    }
    return ordered;
  }, [view.players, currentPlayerId]);

  const pending = view.pending;
  const isMyPending = Boolean(pending && pending.responderId === currentPlayerId);
  const isMyTurn = view.phase === 'playing' && !pending && view.currentTurnId === currentPlayerId;
  const isDrawStage = isMyTurn && view.turnStage === 'draw';
  const isPlayStage = isMyTurn && view.turnStage === 'play';

  const selectedCard = useMemo(
    () => (selectedCardId ? view.myHand.find((c) => c.id === selectedCardId) ?? null : null),
    [selectedCardId, view.myHand],
  );

  const neededDiscard = me ? Math.max(0, view.myHand.length - me.life) : 0;
  const countdown = useCountdownSeconds(
    view.phase === 'character_select'
      ? (view.characterSelect?.deadline ?? null)
      : (pending?.deadline ?? null),
  );

  const activeActorId = pending ? pending.responderId : view.currentTurnId;
  const activeActor = view.players.find((p) => p.playerId === activeActorId) ?? null;

  useEffect(() => {
    if (!isPlayStage) {
      setSelectedCardId(null);
      setTargetPickerCard(null);
      setZonePicker(null);
      setDiscardMode(false);
      setDiscardIds([]);
    }
    if (!isDrawStage) {
      setJesseMode(false);
    }
    if (!isMyPending) {
      setRespondIds([]);
    }
    if (!isPlayStage && !isMyPending) {
      setSidMode(false);
      setSidIds([]);
    }
  }, [isPlayStage, isDrawStage, isMyPending, pending?.kind, pending?.responderId]);

  useEffect(() => {
    if (view.lastEvent && view.lastEvent !== lastLogRef.current) {
      lastLogRef.current = view.lastEvent;
      if (view.lastEvent.includes('💥') || view.lastEvent.includes('🔥')) {
        playChopImpact();
      } else if (view.lastEvent.includes('💀') || view.lastEvent.includes('⚠️')) {
        playBaoAlert();
      } else {
        playCardTick();
      }
    }
  }, [view.lastEvent]);

  useEffect(() => {
    if (view.phase === 'finished' && !prevFinishedRef.current) {
      playRoundWin();
    }
    prevFinishedRef.current = view.phase === 'finished';
  }, [view.phase]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
  };

  const getValidTargetsForCard = (card: BangCard): BangPlayerPublic[] =>
    opponents.filter((op) => isValidTarget(card, op, isCalamity));

  const getPlayDisabledReason = (card: BangCard): string | null => {
    if (view.phase !== 'playing') return 'Ván chơi chưa bắt đầu.';
    if (pending) return 'Đang chờ phản ứng.';
    if (!isPlayStage || !me || !me.alive) return 'Chưa đến lượt đánh bài của bạn.';
    const info = BANG_CARD_INFO[card.name];
    if (card.name === 'missed' && !isCalamity) {
      return 'Chỉ dùng MISSED! khi bị bắn.';
    }
    if (card.name === 'bang' || (card.name === 'missed' && isCalamity)) {
      if (!view.unlimitedBang && view.bangsPlayedThisTurn >= 1) {
        return 'Mỗi lượt chỉ được bắn 1 BANG!.';
      }
      if (getValidTargetsForCard(card).length === 0) {
        return 'Không có đối thủ trong tầm bắn.';
      }
      return null;
    }
    if (card.name === 'beer') {
      if (aliveCount <= 2) return 'Không dùng được BEER khi chỉ còn 2 người sống.';
      if (me.life >= me.maxLife) return 'Bạn đang đầy máu.';
      return null;
    }
    if (info.color === 'blue' && info.kind !== 'weapon' && card.name !== 'jail') {
      if (me.inPlay.some((c) => c.name === card.name)) {
        return `Bạn đã trang bị ${info.label} rồi.`;
      }
      return null;
    }
    if (needsTarget(card, isCalamity)) {
      if (getValidTargetsForCard(card).length === 0) {
        return card.name === 'panic'
          ? 'Không có đối thủ cách tối đa 1.'
          : 'Không có đối thủ hợp lệ.';
      }
    }
    return null;
  };

  const canPlayCardNow = (card: BangCard): boolean => getPlayDisabledReason(card) === null;

  const playCardOnTarget = (card: BangCard, op: BangPlayerPublic) => {
    if (card.name === 'panic' || card.name === 'cat_balou') {
      if (op.inPlay.length > 0 && op.handCount > 0) {
        setZonePicker({ card, target: op });
        setTargetPickerCard(null);
        return;
      }
      const targetCard: BangTargetCard =
        op.handCount > 0
          ? { zone: 'hand' }
          : { zone: 'inPlay', cardId: op.inPlay[0].id };
      onAction({ type: 'play', cardId: card.id, targetId: op.playerId, targetCard });
      setTargetPickerCard(null);
      setSelectedCardId(null);
      return;
    }
    onAction({ type: 'play', cardId: card.id, targetId: op.playerId });
    setTargetPickerCard(null);
    setSelectedCardId(null);
  };

  const handlePrimaryPlayClick = () => {
    if (!selectedCard || !canPlayCardNow(selectedCard)) return;
    if (!needsTarget(selectedCard, isCalamity)) {
      onAction({ type: 'play', cardId: selectedCard.id });
      setSelectedCardId(null);
      return;
    }
    const targets = getValidTargetsForCard(selectedCard);
    if (targets.length === 1) {
      playCardOnTarget(selectedCard, targets[0]);
    } else if (targets.length > 1) {
      setTargetPickerCard(selectedCard);
    }
  };

  const handleCardTap = (card: BangCard) => {
    if (sidMode) {
      setSidIds((prev) =>
        prev.includes(card.id)
          ? prev.filter((id) => id !== card.id)
          : prev.length < 2
            ? [...prev, card.id]
            : prev,
      );
      return;
    }
    if (discardMode) {
      setDiscardIds((prev) =>
        prev.includes(card.id)
          ? prev.filter((id) => id !== card.id)
          : prev.length < neededDiscard
            ? [...prev, card.id]
            : prev,
      );
      return;
    }
    if (selectedCardId === card.id) {
      setSelectedCardId(null);
      return;
    }
    setSelectedCardId(card.id);
    playCardTick();
  };

  const handleOpponentTap = (op: BangPlayerPublic) => {
    if (jesseMode && op.alive && op.handCount > 0) {
      onAction({ type: 'draw', source: { kind: 'player', playerId: op.playerId } });
      setJesseMode(false);
      return;
    }
    if (isPlayStage && selectedCard && needsTarget(selectedCard, isCalamity)) {
      if (isValidTarget(selectedCard, op, isCalamity)) {
        playCardOnTarget(selectedCard, op);
        return;
      }
    }
    // Otherwise tapping an opponent opens their sepia Character Card preview!
    setInspectPlayer(op);
  };

  const handleEndTurnClick = () => {
    if (!isPlayStage) return;
    if (neededDiscard === 0) {
      onAction({ type: 'end_turn', discardIds: [] });
      return;
    }
    setSelectedCardId(null);
    setSidMode(false);
    setSidIds([]);
    setDiscardMode(true);
    setDiscardIds([]);
  };

  const handleConfirmDiscard = () => {
    if (discardIds.length !== neededDiscard) return;
    onAction({ type: 'end_turn', discardIds });
    setDiscardMode(false);
    setDiscardIds([]);
  };

  const handleConfirmSidHeal = () => {
    if (sidIds.length !== 2) return;
    onAction({ type: 'sid_heal', cardIds: sidIds });
    setSidMode(false);
    setSidIds([]);
  };

  const isSelectingTarget = Boolean(
    isPlayStage && selectedCard && needsTarget(selectedCard, isCalamity),
  );

  const responseNeededCount =
    pending?.kind === 'bang'
      ? Math.max(1, (pending.missedRequired ?? 1) - (pending.missedSoFar ?? 0))
      : 1;

  const isValidResponseCard = (card: BangCard): boolean => {
    if (!pending) return false;
    if (pending.kind === 'bang') {
      return card.name === 'missed' || (isCalamity && card.name === 'bang');
    }
    if (pending.kind === 'indians' || pending.kind === 'duel') {
      return card.name === 'bang' || (isCalamity && card.name === 'missed');
    }
    return false;
  };

  const toggleRespondCard = (card: BangCard) => {
    if (!isValidResponseCard(card)) return;
    setRespondIds((prev) => {
      if (prev.includes(card.id)) return prev.filter((id) => id !== card.id);
      if (prev.length >= responseNeededCount) {
        return responseNeededCount === 1 ? [card.id] : [...prev.slice(1), card.id];
      }
      return [...prev, card.id];
    });
  };

  const attackerName = pending?.attackerId
    ? view.players.find((p) => p.playerId === pending.attackerId)?.nickname ?? 'Đối thủ'
    : 'Đối thủ';

  const canSidHealNow =
    Boolean(isSid && me && me.alive && me.life < me.maxLife && view.myHand.length >= 2) &&
    (isPlayStage || (isMyPending && (pending?.kind === 'bang' || pending?.kind === 'indians' || pending?.kind === 'duel')));

  return (
    <main className="relative flex min-h-dvh w-full flex-col overflow-x-hidden bg-[radial-gradient(ellipse_at_top,#6b3d22_0%,#3b1f12_52%,#1c0d07_100%)] text-amber-50">
      {/* Top utility bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-amber-400/25 bg-[#221109]/85 px-2.5 py-1.5 backdrop-blur-md">
        <div className="flex min-w-0 items-center gap-2">
          <span className="font-western text-sm font-black tracking-wide text-amber-300">
            🤠 BANG!
          </span>
          <span className="rounded-full border border-amber-300/30 bg-black/35 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-100">
            #{room.code}
          </span>
          <span className="hidden truncate text-[11px] text-amber-100/80 sm:inline">
            {aliveCount}/{view.players.length} sống
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {fsSupported && (
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              aria-label="Toàn màn hình"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-amber-300/30 bg-black/35 text-xs text-amber-100 active:scale-95"
            >
              {isFullscreen ? '🗗' : '⛶'}
            </button>
          )}
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-amber-300/30 bg-black/35 text-xs text-amber-100 active:scale-95"
          >
            {muted ? '🔇' : '🔊'}
          </button>
          <button
            type="button"
            onClick={() => setShowRules(true)}
            aria-label="Luật chơi BANG!"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-amber-300/40 bg-amber-500/20 text-xs font-black text-amber-200 active:scale-95"
          >
            !
          </button>
          {isHost && (
            <button
              type="button"
              onClick={onReturnLobby}
              className="rounded-full border border-amber-300/35 bg-black/35 px-2.5 py-1 text-[11px] font-bold text-amber-100 active:scale-95"
            >
              Phòng chờ
            </button>
          )}
        </div>
      </header>

      {/* Phase 0: 2-Character Selection */}
      {view.phase === 'character_select' && view.characterSelect ? (
        <section className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center gap-4 px-3 py-5">
          <div className="text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/40 bg-black/35 px-3.5 py-1 text-xs font-bold text-amber-200">
              <span>Chọn nhân vật mở màn</span>
              {countdown !== null && (
                <span className="rounded-full bg-amber-500/25 px-2 py-0.5 font-mono text-amber-300">
                  {countdown}s
                </span>
              )}
            </div>
            <h1 className="font-western mt-2 text-2xl font-black uppercase tracking-wide text-white sm:text-3xl">
              Chọn 1 trong 2 nhân vật
            </h1>
            {(() => {
              const sheriffPlayer = view.players.find((p) => p.role === 'sheriff');
              return (
                <p className="mt-1 text-xs text-amber-100/80">
                  {sheriffPlayer
                    ? `★ Sheriff ván này là ${sheriffPlayer.nickname} (đi trước, +1 máu tối đa)`
                    : 'Đang chờ tất cả người chơi chọn nhân vật...'}
                </p>
              );
            })()}
          </div>

          {/* Your secret role banner */}
          {view.myRole && (
            <div className="flex w-full max-w-xl flex-col items-center gap-1 rounded-2xl border border-amber-300/45 bg-black/40 px-4 py-2.5 text-center shadow-lg">
              <span
                className={`font-western inline-flex items-center gap-1 rounded-full border px-3 py-0.5 text-xs font-black uppercase ${ROLE_BADGE_CLS[view.myRole]}`}
              >
                <span aria-hidden="true">{ROLE_ICON[view.myRole]}</span>
                Vai trò của bạn: {BANG_ROLE_INFO[view.myRole].name}
              </span>
              <p className="text-xs text-amber-50/90">
                {BANG_ROLE_INFO[view.myRole].description}
              </p>
            </div>
          )}

          {/* Player readiness pills */}
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {view.players.map((p) => {
              const done = view.characterSelect!.chosenPlayerIds.includes(p.playerId);
              return (
                <span
                  key={p.playerId}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                    done
                      ? 'border-lime-400/60 bg-lime-950/60 text-lime-200'
                      : 'border-amber-200/25 bg-black/35 text-amber-100/75'
                  }`}
                >
                  <span>{done ? '✓' : '⏳'}</span>
                  <span>{p.nickname}</span>
                  {p.role === 'sheriff' && <span className="text-amber-300">★</span>}
                </span>
              );
            })}
          </div>

          {/* 2 Sepia Character Choice Cards */}
          {view.characterSelect.myChoices ? (
            <div className="grid w-full max-w-2xl grid-cols-1 gap-4 sm:grid-cols-2">
              {view.characterSelect.myChoices.map((charId) => {
                const info = BANG_CHARACTERS[charId];
                const isSheriff = view.myRole === 'sheriff';
                const startLife = info.life + (isSheriff ? 1 : 0);
                const myChosen = view.characterSelect!.myChosen;
                const isPicked = myChosen === charId;
                const isOtherPicked = Boolean(myChosen && myChosen !== charId);

                return (
                  <div
                    key={charId}
                    className={`no-force-dark relative flex flex-col rounded-2xl bg-white p-[6px] text-stone-900 shadow-2xl transition ${
                      isPicked
                        ? 'scale-[1.02] ring-4 ring-lime-400'
                        : isOtherPicked
                          ? 'opacity-45 grayscale-[0.35]'
                          : 'hover:-translate-y-1 hover:ring-2 hover:ring-amber-300'
                    }`}
                  >
                    <div className="relative flex flex-1 flex-col items-center rounded-xl border-[6px] border-[#9e9666] bg-[#faf4e4] px-3 pb-3 pt-2.5">
                      <span aria-hidden="true" className="pointer-events-none absolute -top-1 left-5 h-1.5 w-3 rounded-full bg-white" />
                      <span aria-hidden="true" className="pointer-events-none absolute -bottom-1 right-6 h-1.5 w-3 rounded-full bg-white" />

                      <h2 className="font-western text-center text-base font-black uppercase tracking-wide text-stone-950">
                        {info.name}
                      </h2>
                      <p className="text-[10.5px] font-bold text-stone-600">
                        {startLife} máu{isSheriff ? ' (đã +1 Sheriff)' : ''}
                      </p>

                      <div className="relative mt-2 w-full">
                        <div className="overflow-hidden rounded-md border border-[#9e9666]/80 bg-[#f3ead3] shadow-inner">
                          <img
                            src={getBangCharacterArtworkSrc(charId)}
                            alt={info.name}
                            decoding="async"
                            className="h-[190px] w-full object-cover"
                          />
                        </div>
                        <div className="absolute -right-2.5 top-2 flex flex-col gap-1">
                          {Array.from({ length: startLife }).map((_, i) => (
                            <div
                              key={i}
                              className="-rotate-12 drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)]"
                            >
                              <BulletGlyph filled vertical />
                            </div>
                          ))}
                        </div>
                      </div>

                      <p className="mt-2.5 min-h-[44px] text-center text-xs font-semibold leading-snug text-stone-800">
                        {info.ability}
                      </p>

                      <button
                        type="button"
                        disabled={Boolean(myChosen)}
                        onClick={() => onAction({ type: 'choose_character', characterId: charId })}
                        className={`mt-3 min-h-[42px] w-full rounded-full px-3 text-xs font-black uppercase transition active:scale-95 ${
                          isPicked
                            ? 'border-2 border-lime-600 bg-lime-600 text-white'
                            : 'btn-gloss-gold disabled:opacity-50'
                        }`}
                      >
                        {isPicked ? '✓ Đã chọn — Đang chờ...' : `Chọn ${info.name}`}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-amber-100/80">Đang chờ bắt đầu ván...</p>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-300/60 bg-rose-950/90 px-3 py-1.5 text-xs font-bold text-rose-100 shadow-lg"
            >
              {error}
            </div>
          )}
        </section>
      ) : (
        <>
      {/* Opponents grid */}
      <section className="mx-auto grid w-full max-w-6xl grid-cols-2 gap-1.5 p-2 sm:grid-cols-3 lg:grid-cols-6">
        {opponents.map((op) => {
          const isTurn = activeActorId === op.playerId && view.phase === 'playing';
          const targetable =
            (jesseMode && op.alive && op.handCount > 0) ||
            (isSelectingTarget && selectedCard ? isValidTarget(selectedCard, op, isCalamity) : false);
          const charInfo = op.character ? BANG_CHARACTERS[op.character] : null;

          return (
            <button
              key={op.playerId}
              type="button"
              onClick={() => handleOpponentTap(op)}
              className={`flex cursor-pointer flex-col gap-1 rounded-2xl border p-2 text-left transition ${
                !op.alive
                  ? 'border-white/10 bg-black/45 opacity-55 grayscale'
                  : targetable
                    ? 'animate-pulse border-lime-300 bg-lime-950/60 ring-2 ring-lime-300/80 shadow-[0_0_18px_rgba(163,230,53,0.45)]'
                    : isTurn
                      ? 'border-amber-300 bg-[#3a1f10]/90 ring-2 ring-amber-300/80 shadow-[0_0_16px_rgba(251,191,36,0.45)]'
                      : 'border-amber-200/20 bg-[#26140b]/80 hover:border-amber-300/45'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <div className="no-force-dark relative h-10 w-10 shrink-0 overflow-hidden rounded-lg border-2 border-[#a59d6d] bg-[#faf4e4] shadow-sm">
                  {op.character && (
                    <img
                      src={getBangCharacterArtworkSrc(op.character)}
                      alt={charInfo?.name ?? op.character}
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                      className="h-full w-full object-cover"
                    />
                  )}
                  {!op.alive && (
                    <span
                      className="absolute inset-0 flex items-center justify-center bg-black/55 text-base"
                      aria-label="Đã bị loại"
                    >
                      💀
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate text-[11px] font-black text-white">
                      {op.nickname}
                    </span>
                    {op.alive && op.distanceFromMe !== null && (
                      <span
                        className={`shrink-0 rounded px-1 py-0.5 font-mono text-[9px] font-black ${
                          op.inRangeOfMe
                            ? 'bg-lime-500/25 text-lime-200'
                            : 'bg-black/40 text-amber-200/80'
                        }`}
                        title="Khoảng cách từ bạn"
                      >
                        d={op.distanceFromMe}
                      </span>
                    )}
                  </div>
                  <p className="font-western truncate text-[9.5px] font-bold uppercase text-amber-200/90">
                    {charInfo?.name ?? 'Đang chọn...'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-1 text-[10px]">
                <BulletLife life={op.life} maxLife={op.maxLife} />
                <span className="rounded bg-black/35 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-100">
                  🃏 {op.handCount}
                </span>
              </div>

              {op.role && (
                <span
                  className={`font-western inline-flex w-fit items-center gap-1 rounded-full border px-1.5 py-0.5 text-[9px] font-extrabold uppercase ${ROLE_BADGE_CLS[op.role]}`}
                >
                  <span aria-hidden="true">{ROLE_ICON[op.role]}</span>
                  {BANG_ROLE_INFO[op.role].name}
                </span>
              )}

              {op.inPlay.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {op.inPlay.map((eq) => (
                    <BangCardView key={eq.id} card={eq} compact />
                  ))}
                </div>
              )}

              {targetable && (
                <span className="mt-0.5 text-center text-[10px] font-black uppercase text-lime-200">
                  {jesseMode ? '👆 Rút bài từ người này' : '🎯 Chọn mục tiêu'}
                </span>
              )}
            </button>
          );
        })}
      </section>

      {/* Center table: deck, discard, pending banner, log, and detailed card preview */}
      <section className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center gap-2 px-2 py-1">
        {pending && view.phase === 'playing' && (
          <div className="w-full max-w-xl rounded-2xl border border-amber-300/60 bg-amber-950/80 px-3 py-1.5 text-center text-xs font-bold text-amber-100 shadow-lg">
            {pending.kind === 'bang' &&
              `💥 ${attackerName} đang bắn ${activeActor?.nickname ?? ''}${
                (pending.missedRequired ?? 1) > 1 ? ` (cần ${pending.missedRequired} MISSED!)` : ''
              }`}
            {pending.kind === 'indians' &&
              `🏹 INDIANS! đang chờ ${activeActor?.nickname ?? ''} đánh BANG!`}
            {pending.kind === 'duel' &&
              `⚔️ DUEL: chờ ${activeActor?.nickname ?? ''} đáp trả BANG!`}
            {pending.kind === 'general_store' &&
              `🏪 GENERAL STORE: chờ ${activeActor?.nickname ?? ''} chọn bài`}
            {pending.kind === 'kit_carlson' &&
              `🔍 ${activeActor?.nickname ?? ''} (Kit Carlson) đang chọn giữ 2/3 lá`}
            {countdown !== null && (
              <span className="ml-2 rounded-full bg-black/45 px-2 py-0.5 font-mono text-[11px] text-amber-300">
                {countdown}s
              </span>
            )}
          </div>
        )}

        <div className="flex w-full max-w-5xl flex-wrap items-center justify-center gap-3 rounded-3xl border border-amber-300/25 bg-black/25 p-3 backdrop-blur-sm">
          {/* Deck */}
          <div className="flex flex-col items-center gap-1">
            <div className="no-force-dark flex h-[142px] w-[92px] flex-col items-center justify-center rounded-xl border-4 border-[#e9d5b0] bg-[repeating-linear-gradient(45deg,#6e391a,#6e391a_8px,#5c2e14_8px,#5c2e14_16px)] shadow-lg">
              <span aria-hidden="true" className="text-2xl drop-shadow">⭐</span>
              <span className="font-western mt-0.5 text-[10px] font-black tracking-wider text-amber-200">
                BANG!
              </span>
              <span className="mt-1 rounded-full bg-black/50 px-2 py-0.5 font-mono text-sm font-black text-amber-200">
                {view.deckCount}
              </span>
            </div>
            <span className="text-[10px] font-bold uppercase text-amber-200/80">Chồng rút</span>
          </div>

          {/* Discard top */}
          <div className="flex flex-col items-center gap-1">
            {view.discardTop ? (
              <BangCardView card={view.discardTop} />
            ) : (
              <div className="flex h-[142px] w-[92px] items-center justify-center rounded-xl border-2 border-dashed border-amber-200/30 text-[10px] text-amber-200/50">
                Trống
              </div>
            )}
            <span className="text-[10px] font-bold uppercase text-amber-200/80">Chồng bỏ</span>
          </div>

          {/* Log */}
          <div className="min-w-[200px] flex-1 rounded-2xl border border-amber-200/15 bg-black/35 p-2.5">
            <p className="mb-1 text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
              Diễn biến
            </p>
            <ul className="max-h-[120px] space-y-0.5 overflow-y-auto text-[11px] leading-snug text-amber-50/90">
              {view.log.slice(-6).reverse().map((line, i) => (
                <li key={`${i}-${line.slice(0, 12)}`} className={i === 0 ? 'font-bold text-amber-200' : 'opacity-80'}>
                  {line}
                </li>
              ))}
            </ul>
          </div>

          {/* Full-size preview of currently selected card + explicit Play / Target buttons */}
          {selectedCard && !discardMode && !sidMode && (
            <div className="flex max-w-[230px] flex-col items-center gap-1.5">
              <BangCardView card={selectedCard} detailed />
              {(() => {
                const reason = getPlayDisabledReason(selectedCard);
                const validTargets = getValidTargetsForCard(selectedCard);
                const needTgt = needsTarget(selectedCard, isCalamity);
                if (!reason && !needTgt) {
                  return (
                    <button
                      type="button"
                      onClick={handlePrimaryPlayClick}
                      className="btn-gloss-gold min-h-[38px] w-full rounded-full px-4 text-xs font-black uppercase shadow-lg active:scale-95"
                    >
                      ▶ Đánh {BANG_CARD_INFO[selectedCard.name].label}
                    </button>
                  );
                }
                if (!reason && needTgt) {
                  return (
                    <div className="flex w-full flex-col gap-1">
                      {validTargets.map((op) => (
                        <button
                          key={op.playerId}
                          type="button"
                          onClick={() => playCardOnTarget(selectedCard, op)}
                          className="w-full rounded-full border border-lime-300 bg-lime-700/90 px-3 py-1.5 text-[11px] font-black text-white shadow transition hover:bg-lime-600 active:scale-95"
                        >
                          🎯 Đánh vào {op.nickname}
                        </button>
                      ))}
                      <p className="text-center text-[9.5px] text-lime-200/80">
                        hoặc bấm trực tiếp ô đối thủ phía trên
                      </p>
                    </div>
                  );
                }
                return (
                  <p className="w-full rounded-xl border border-amber-300/30 bg-black/50 px-2.5 py-1 text-center text-[10.5px] font-semibold text-amber-200">
                    {reason}
                  </p>
                );
              })()}
              <button
                type="button"
                onClick={() => setSelectedCardId(null)}
                className="rounded-full border border-white/25 bg-black/50 px-3 py-0.5 text-[10px] font-bold text-amber-100 active:scale-95"
              >
                Bỏ chọn
              </button>
            </div>
          )}
        </div>

        {/* Inline error toast */}
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-300/60 bg-rose-950/90 px-3 py-1.5 text-xs font-bold text-rose-100 shadow-lg"
          >
            {error}
          </div>
        )}
      </section>

      {/* Bottom: My status + action bar + hand */}
      <section className="sticky bottom-0 z-20 border-t border-amber-300/30 bg-[#201008]/95 px-2 pb-2 pt-2 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2">
          {/* My status + action buttons */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            {me && (
              <button
                type="button"
                onClick={() => setInspectPlayer(me)}
                className="flex min-w-0 cursor-pointer items-center gap-2 rounded-xl p-0.5 text-left transition hover:bg-white/5"
                title="Chạm để xem thẻ nhân vật & vai trò"
              >
                <div className="no-force-dark relative h-11 w-11 shrink-0 overflow-hidden rounded-lg border-2 border-[#a59d6d] bg-[#faf4e4] shadow">
                  {me.character && (
                    <img
                      src={getBangCharacterArtworkSrc(me.character)}
                      alt={myChar?.name ?? me.character}
                      decoding="async"
                      draggable={false}
                      className="h-full w-full object-cover"
                    />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate text-xs font-black text-white">{me.nickname}</span>
                    {view.myRole && (
                      <span
                        title={BANG_ROLE_INFO[view.myRole].description}
                        className={`font-western inline-flex items-center gap-0.5 rounded-full border px-1.5 py-0.5 text-[9.5px] font-extrabold uppercase ${ROLE_BADGE_CLS[view.myRole]}`}
                      >
                        <span aria-hidden="true">{ROLE_ICON[view.myRole]}</span>
                        {BANG_ROLE_INFO[view.myRole].name}
                      </span>
                    )}
                    <BulletLife life={me.life} maxLife={me.maxLife} />
                    <span className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-[10px] font-bold text-sky-200">
                      🔫 Tầm {view.myWeaponRange}
                    </span>
                  </div>
                  {myChar && (
                    <p className="truncate text-[10.5px] text-amber-200/90">
                      <strong className="font-western uppercase">{myChar.name}:</strong>{' '}
                      {myChar.ability}
                    </p>
                  )}
                </div>
              </button>
            )}

            {/* Turn action controls */}
            <div className="flex flex-wrap items-center gap-1.5">
              {isDrawStage && (
                <>
                  <button
                    type="button"
                    onClick={() => onAction({ type: 'draw', source: { kind: 'deck' } })}
                    className="btn-gloss-gold rounded-full px-4 py-1.5 text-xs font-black uppercase active:scale-95"
                  >
                    Rút bài
                  </button>
                  {isJesse && opponents.some((o) => o.alive && o.handCount > 0) && (
                    <button
                      type="button"
                      onClick={() => setJesseMode((v) => !v)}
                      className={`rounded-full border px-3 py-1.5 text-xs font-bold active:scale-95 ${
                        jesseMode
                          ? 'border-lime-300 bg-lime-700 text-white'
                          : 'border-amber-300/50 bg-black/40 text-amber-100'
                      }`}
                    >
                      {jesseMode ? 'Hủy chọn' : 'Rút từ đối thủ'}
                    </button>
                  )}
                  {isPedro && view.discardTop && (
                    <button
                      type="button"
                      onClick={() => onAction({ type: 'draw', source: { kind: 'discard' } })}
                      className="rounded-full border border-sky-300/60 bg-sky-900/70 px-3 py-1.5 text-xs font-bold text-sky-100 active:scale-95"
                    >
                      Lấy lá chồng bỏ
                    </button>
                  )}
                </>
              )}

              {isPlayStage && !discardMode && !sidMode && (
                <>
                  <button
                    type="button"
                    disabled={!selectedCard || !canPlayCardNow(selectedCard)}
                    onClick={handlePrimaryPlayClick}
                    className="btn-gloss-gold rounded-full px-4 py-1.5 text-xs font-black uppercase shadow active:scale-95 disabled:opacity-40"
                    title={selectedCard ? (getPlayDisabledReason(selectedCard) ?? 'Đánh lá bài đã chọn') : 'Hãy chọn 1 lá bài trên tay'}
                  >
                    {selectedCard
                      ? `Đánh ${BANG_CARD_INFO[selectedCard.name].label}`
                      : 'Đánh bài'}
                  </button>
                  {canSidHealNow && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCardId(null);
                        setSidMode(true);
                        setSidIds([]);
                      }}
                      className="rounded-full border border-rose-300/60 bg-rose-900/70 px-3 py-1.5 text-xs font-bold text-rose-100 active:scale-95"
                    >
                      +1 máu (bỏ 2 lá)
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleEndTurnClick}
                    className="rounded-full border border-amber-300/50 bg-amber-900/70 px-3.5 py-1.5 text-xs font-black text-amber-100 active:scale-95"
                  >
                    Kết thúc lượt{neededDiscard > 0 ? ` (bỏ ${neededDiscard})` : ''}
                  </button>
                </>
              )}

              {discardMode && (
                <>
                  <span className="text-[11px] font-bold text-amber-200">
                    Chọn bỏ {discardIds.length}/{neededDiscard} lá
                  </span>
                  <button
                    type="button"
                    disabled={discardIds.length !== neededDiscard}
                    onClick={handleConfirmDiscard}
                    className="rounded-full border border-amber-300 bg-amber-600 px-3.5 py-1.5 text-xs font-black text-white disabled:opacity-45"
                  >
                    Xác nhận bỏ
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDiscardMode(false);
                      setDiscardIds([]);
                    }}
                    className="rounded-full border border-white/25 bg-black/40 px-3 py-1.5 text-xs font-bold text-white"
                  >
                    Hủy
                  </button>
                </>
              )}

              {sidMode && (
                <>
                  <span className="text-[11px] font-bold text-rose-200">
                    Chọn 2 lá bỏ ({sidIds.length}/2)
                  </span>
                  <button
                    type="button"
                    disabled={sidIds.length !== 2}
                    onClick={handleConfirmSidHeal}
                    className="rounded-full border border-rose-300 bg-rose-600 px-3.5 py-1.5 text-xs font-black text-white disabled:opacity-45"
                  >
                    Hồi 1 máu
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSidMode(false);
                      setSidIds([]);
                    }}
                    className="rounded-full border border-white/25 bg-black/40 px-3 py-1.5 text-xs font-bold text-white"
                  >
                    Hủy
                  </button>
                </>
              )}

              {!isMyTurn && !isMyPending && view.phase === 'playing' && (
                <span className="text-[11px] font-semibold text-amber-200/80">
                  {activeActor ? `Đang chờ ${activeActor.nickname}...` : 'Đang chờ...'}
                </span>
              )}
            </div>
          </div>

          {/* My equipped cards */}
          {me && me.inPlay.length > 0 && (
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[10px] font-bold uppercase text-sky-300">Trang bị:</span>
              {me.inPlay.map((eq) => (
                <BangCardView key={eq.id} card={eq} compact />
              ))}
            </div>
          )}

          {/* Hand */}
          <div className="flex items-end gap-2 overflow-x-auto pb-1 pt-2.5">
            {view.myHand.length === 0 ? (
              <p className="py-4 text-xs text-amber-200/60">Bạn không còn lá bài nào trên tay.</p>
            ) : (
              view.myHand.map((card) => {
                const isSelected =
                  selectedCardId === card.id ||
                  discardIds.includes(card.id) ||
                  sidIds.includes(card.id);
                const playable = discardMode || sidMode || canPlayCardNow(card);
                return (
                  <BangCardView
                    key={card.id}
                    card={card}
                    selected={isSelected}
                    playable={isPlayStage && !discardMode && !sidMode && playable}
                    dimmed={isPlayStage && !discardMode && !sidMode && !playable}
                    onClick={() => handleCardTap(card)}
                  />
                );
              })
            )}
          </div>
        </div>
      </section>

      {/* Character Card Inspector Modal */}
      {inspectPlayer && inspectPlayer.character && (
        <CharacterCardModal
          characterId={inspectPlayer.character}
          nickname={inspectPlayer.nickname}
          life={inspectPlayer.life}
          maxLife={inspectPlayer.maxLife}
          role={inspectPlayer.playerId === currentPlayerId ? view.myRole : inspectPlayer.role}
          onClose={() => setInspectPlayer(null)}
        />
      )}

      {/* Target Picker Modal (when clicking Đánh bài on a targeted card with multiple targets) */}
      {targetPickerCard && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm"
          onClick={() => setTargetPickerCard(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl border-2 border-lime-300/60 bg-[#2f190d] p-4 shadow-2xl"
          >
            <h3 className="font-western text-sm font-black uppercase text-amber-200">
              Chọn mục tiêu cho {BANG_CARD_INFO[targetPickerCard.name].label}
            </h3>
            <div className="mt-3 flex flex-col gap-2">
              {getValidTargetsForCard(targetPickerCard).map((op) => (
                <button
                  key={op.playerId}
                  type="button"
                  onClick={() => playCardOnTarget(targetPickerCard, op)}
                  className="flex items-center justify-between gap-2 rounded-xl border border-lime-300/40 bg-black/35 px-3 py-2 text-left text-xs font-bold text-white transition hover:border-lime-300 hover:bg-lime-950/60 active:scale-[0.98]"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    {op.character && (
                      <img
                        src={getBangCharacterArtworkSrc(op.character)}
                        alt={BANG_CHARACTERS[op.character].name}
                        className="h-8 w-8 shrink-0 rounded-md border border-[#a59d6d] bg-[#faf4e4] object-cover"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="truncate">{op.nickname}</p>
                      <p className="font-western truncate text-[10px] text-amber-200/80">
                        {op.character ? BANG_CHARACTERS[op.character].name : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5 text-[10px]">
                    <span className="rounded bg-black/45 px-1.5 py-0.5 font-mono text-amber-200">
                      d={op.distanceFromMe}
                    </span>
                    <span className="font-mono text-rose-200">
                      {op.life}/{op.maxLife}
                    </span>
                  </div>
                </button>
              ))}
              <button
                type="button"
                onClick={() => setTargetPickerCard(null)}
                className="rounded-xl border border-white/20 bg-black/40 px-3 py-2 text-xs font-bold text-white"
              >
                Hủy
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PANIC! / CAT BALOU zone picker */}
      {zonePicker && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm"
          onClick={() => setZonePicker(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl border-2 border-amber-300/60 bg-[#2f190d] p-4 shadow-2xl"
          >
            <h3 className="font-western text-sm font-black text-amber-200">
              {BANG_CARD_INFO[zonePicker.card.name].label} → {zonePicker.target.nickname}
            </h3>
            <p className="mt-1 text-xs text-amber-50/80">Chọn lá bài muốn lấy / loại bỏ:</p>
            <div className="mt-3 flex flex-col gap-2">
              {zonePicker.target.handCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onAction({
                      type: 'play',
                      cardId: zonePicker.card.id,
                      targetId: zonePicker.target.playerId,
                      targetCard: { zone: 'hand' },
                    });
                    setZonePicker(null);
                    setSelectedCardId(null);
                  }}
                  className="rounded-xl border border-amber-300/50 bg-amber-900/60 px-3 py-2 text-xs font-bold text-amber-100 hover:bg-amber-800"
                >
                  🃏 Bài trên tay (ngẫu nhiên · đang có {zonePicker.target.handCount} lá)
                </button>
              )}
              {zonePicker.target.inPlay.map((eq) => (
                <button
                  key={eq.id}
                  type="button"
                  onClick={() => {
                    onAction({
                      type: 'play',
                      cardId: zonePicker.card.id,
                      targetId: zonePicker.target.playerId,
                      targetCard: { zone: 'inPlay', cardId: eq.id },
                    });
                    setZonePicker(null);
                    setSelectedCardId(null);
                  }}
                  className="rounded-xl border border-sky-300/50 bg-sky-900/60 px-3 py-2 text-xs font-bold text-sky-100 hover:bg-sky-800"
                >
                  {BANG_CARD_INFO[eq.name].label} (trước mặt)
                </button>
              ))}
              <button
                type="button"
                onClick={() => setZonePicker(null)}
                className="rounded-xl border border-white/20 bg-black/40 px-3 py-2 text-xs font-bold text-white"
              >
                Hủy
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Response modal (bang / indians / duel) */}
      {isMyPending &&
        pending &&
        (pending.kind === 'bang' || pending.kind === 'indians' || pending.kind === 'duel') && (
          <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/65 p-3 backdrop-blur-[2px] sm:items-center">
            <div className="w-full max-w-xl rounded-3xl border-2 border-rose-400/70 bg-gradient-to-b from-[#4a1c14] to-[#240b07] p-4 shadow-2xl">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-black text-white">
                  {pending.kind === 'bang' &&
                    `💥 ${attackerName} bắn bạn! Cần ${responseNeededCount} MISSED!`}
                  {pending.kind === 'indians' &&
                    `🏹 INDIANS! Hãy đánh 1 BANG!`}
                  {pending.kind === 'duel' &&
                    `⚔️ DUEL với ${attackerName}! Đánh 1 BANG!`}
                </h2>
                {countdown !== null && (
                  <span className="rounded-full bg-black/50 px-2.5 py-1 font-mono text-xs font-black text-amber-300">
                    {countdown}s
                  </span>
                )}
              </div>

              <div className="mt-3 flex items-end gap-2 overflow-x-auto pb-1 pt-2.5">
                {view.myHand.map((card) => {
                  const ok = isValidResponseCard(card);
                  return (
                    <BangCardView
                      key={card.id}
                      card={card}
                      selected={respondIds.includes(card.id)}
                      playable={ok}
                      dimmed={!ok}
                      onClick={ok ? () => toggleRespondCard(card) : undefined}
                    />
                  );
                })}
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={respondIds.length !== responseNeededCount}
                  onClick={() => {
                    onAction({ type: 'respond', cardIds: respondIds });
                    setRespondIds([]);
                  }}
                  className="btn-gloss-gold flex-1 rounded-full py-2 text-xs font-black uppercase disabled:opacity-40"
                >
                  Đỡ ({respondIds.length}/{responseNeededCount})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onAction({ type: 'take_hit' });
                    setRespondIds([]);
                  }}
                  className="flex-1 rounded-full border border-rose-300/60 bg-rose-900/80 py-2 text-xs font-black uppercase text-rose-100 active:scale-95"
                >
                  Chịu đòn (-1 máu)
                </button>
              </div>
              {canSidHealNow && (
                <button
                  type="button"
                  onClick={() => setSidMode((v) => !v)}
                  className="mt-2 w-full rounded-full border border-amber-300/40 bg-black/35 py-1.5 text-[11px] font-bold text-amber-200"
                >
                  {sidMode ? 'Đóng chọn hồi máu' : 'Kỹ năng Sid Ketchum: bỏ 2 lá hồi 1 máu'}
                </button>
              )}
            </div>
          </div>
        )}

      {/* GENERAL STORE modal */}
      {pending?.kind === 'general_store' && pending.storeCards && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-3xl border-2 border-amber-300/60 bg-gradient-to-b from-[#4a2b17] to-[#231209] p-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-western text-base font-black text-amber-200">
                🏪 GENERAL STORE ({isMyPending ? 'Đến lượt bạn chọn!' : `Đang chờ ${activeActor?.nickname ?? ''}...`})
              </h2>
              {countdown !== null && (
                <span className="rounded-full bg-black/45 px-2 py-0.5 font-mono text-xs text-amber-300">
                  {countdown}s
                </span>
              )}
            </div>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              {pending.storeCards.map((card) => (
                <BangCardView
                  key={card.id}
                  card={card}
                  playable={isMyPending}
                  onClick={
                    isMyPending ? () => onAction({ type: 'pick_store', cardId: card.id }) : undefined
                  }
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Kit Carlson modal */}
      {pending?.kind === 'kit_carlson' && isMyPending && pending.kitCards && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border-2 border-amber-300/60 bg-gradient-to-b from-[#4a2b17] to-[#231209] p-4 shadow-2xl">
            <h2 className="font-western text-base font-black text-amber-200">
              🔍 Kit Carlson — Chọn 1 lá TRẢ LẠI đỉnh chồng bài
            </h2>
            <p className="mt-1 text-xs text-amber-100/80">2 lá còn lại sẽ được giữ trên tay bạn.</p>
            <div className="mt-3 flex justify-center gap-2.5">
              {pending.kitCards.map((card) => (
                <BangCardView
                  key={card.id}
                  card={card}
                  playable
                  onClick={() => onAction({ type: 'kit_return', cardId: card.id })}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Game Result Modal */}
      {view.phase === 'finished' && view.result && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border-2 border-amber-300/70 bg-gradient-to-b from-[#4f2c17] to-[#221008] p-5 text-center shadow-2xl">
            <p className="text-xs font-bold uppercase tracking-widest text-amber-300">
              Kết thúc ván BANG!
            </p>
            <h2 className="mt-1 text-lg font-black text-white">{view.result.summary}</h2>

            <ul className="mt-3 space-y-1.5 text-left">
              {view.players.map((p) => {
                const isWinner = view.result!.winnerIds.includes(p.playerId);
                return (
                  <li
                    key={p.playerId}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 text-xs ${
                      isWinner
                        ? 'border-amber-300/70 bg-amber-500/20 text-white'
                        : 'border-white/10 bg-black/30 text-amber-100/80'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      {p.character && (
                        <img
                          src={getBangCharacterArtworkSrc(p.character)}
                          alt={BANG_CHARACTERS[p.character].name}
                          loading="lazy"
                          decoding="async"
                          className="h-8 w-8 shrink-0 rounded-md border border-[#a59d6d] bg-[#faf4e4] object-cover"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="truncate font-bold">
                          {isWinner ? '🏆 ' : p.alive ? '' : '💀 '}
                          {p.nickname}
                        </p>
                        <p className="font-western truncate text-[10px] uppercase opacity-80">
                          {p.character ? BANG_CHARACTERS[p.character].name : ''}
                        </p>
                      </div>
                    </div>
                    {p.role && (
                      <span
                        className={`font-western shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-extrabold uppercase ${ROLE_BADGE_CLS[p.role]}`}
                      >
                        {ROLE_ICON[p.role]} {BANG_ROLE_INFO[p.role].name}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>

            <div className="mt-4 flex flex-col gap-2">
              {isHost ? (
                <>
                  <button
                    type="button"
                    onClick={onStartNextRound}
                    className="btn-gloss-gold min-h-[46px] w-full rounded-full text-sm font-black uppercase active:scale-95"
                  >
                    Ván mới
                  </button>
                  <button
                    type="button"
                    onClick={onReturnLobby}
                    className="min-h-[40px] w-full rounded-full border border-amber-300/40 bg-black/35 text-xs font-bold text-amber-100 active:scale-95"
                  >
                    Về phòng chờ
                  </button>
                </>
              ) : (
                <p className="rounded-full border border-amber-300/30 bg-black/35 py-2.5 text-xs font-semibold text-amber-100">
                  Đang chờ chủ phòng bắt đầu ván mới...
                </p>
              )}
            </div>
          </div>
        </div>
      )}

        </>
      )}

      {showRules && <BangRulesModal onClose={() => setShowRules(false)} />}
    </main>
  );
}
