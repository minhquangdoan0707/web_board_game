import type { SamLocPhase } from '@boardgame/shared';

interface HandControlsProps {
  phase: SamLocPhase;
  isMyTurn: boolean;
  canPass: boolean;
  suggestPass: boolean;
  canHint: boolean;
  selectedCount: number;
  playLabel: string;
  canPlay: boolean;
  myBaoSamResponse: 'pending' | 'declared' | 'declined';
  onBaoSam: (declare: boolean) => void;
  onPlay: () => void;
  onPass: () => void;
  onHint: () => void;
  onClear: () => void;
  onSort: () => void;
}

export function HandControls({
  phase,
  isMyTurn,
  canPass,
  suggestPass,
  canHint,
  selectedCount,
  playLabel,
  canPlay,
  myBaoSamResponse,
  onBaoSam,
  onPlay,
  onPass,
  onHint,
  onClear,
  onSort,
}: HandControlsProps) {
  if (phase === 'bao_sam') {
    if (myBaoSamResponse !== 'pending') {
      return (
        <div className="flex min-h-[44px] items-center justify-center">
          <span className="rounded-full border border-amber-300/35 bg-black/40 px-4 py-1.5 text-xs font-semibold text-amber-200 backdrop-blur-sm">
            Đã trả lời — đang chờ những người khác...
          </span>
        </div>
      );
    }

    return (
      <div className="flex items-center justify-center gap-3 sm:gap-5">
        <button
          type="button"
          onClick={() => onBaoSam(true)}
          className="btn-gloss-gold min-h-[44px] min-w-[128px] rounded-full px-6 text-sm font-black uppercase tracking-wide transition active:scale-[0.96] sm:min-w-[152px] sm:text-base"
        >
          BÁO SÂM
        </button>
        <button
          type="button"
          onClick={() => onBaoSam(false)}
          className="btn-gloss-blue min-h-[44px] min-w-[128px] rounded-full px-6 text-sm font-black uppercase tracking-wide transition active:scale-[0.96] sm:min-w-[152px] sm:text-base"
        >
          HỦY BÁO
        </button>
      </div>
    );
  }

  return (
    <div className="flex w-full items-center justify-between gap-2 px-1 sm:px-3">
      {/* Left side (left thumb): BỎ LƯỢT + Xếp */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          disabled={!isMyTurn || !canPass}
          onClick={onPass}
          className={`min-h-[44px] min-w-[100px] rounded-full px-4 text-xs font-black uppercase tracking-wide transition active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-35 sm:min-w-[128px] sm:px-5 sm:text-sm ${
            suggestPass ? 'btn-gloss-red animate-pulse ring-2 ring-amber-300' : 'btn-gloss-blue'
          }`}
        >
          {suggestPass ? 'NÊN BỎ LƯỢT' : 'BỎ LƯỢT'}
        </button>

        <button
          type="button"
          onClick={onSort}
          className="min-h-[36px] rounded-full border border-amber-200/35 bg-black/35 px-3 text-[11px] font-bold text-amber-100 backdrop-blur-sm active:scale-[0.96]"
        >
          Xếp
        </button>
      </div>

      {/* Right side (right thumb): Bỏ chọn + Gợi ý + ĐÁNH BÀI */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        {selectedCount > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="min-h-[36px] rounded-full border border-white/25 bg-black/35 px-3 text-[11px] font-bold text-white backdrop-blur-sm active:scale-[0.96]"
          >
            Bỏ chọn
          </button>
        )}

        <button
          type="button"
          disabled={!isMyTurn || !canHint}
          onClick={onHint}
          className="min-h-[36px] rounded-full border border-amber-300/50 bg-amber-400/20 px-3 text-[11px] font-bold text-amber-100 backdrop-blur-sm active:scale-[0.96] disabled:opacity-35"
        >
          Gợi ý
        </button>

        <button
          type="button"
          disabled={!isMyTurn || !canPlay}
          onClick={onPlay}
          className="btn-gloss-gold min-h-[44px] min-w-[112px] rounded-full px-4 text-xs font-black uppercase tracking-wide transition active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-40 sm:min-w-[144px] sm:px-5 sm:text-sm"
        >
          {playLabel}
        </button>
      </div>
    </div>
  );
}
