interface RulesModalProps {
  betMultiplier: number;
  playerCount: number;
  onClose: () => void;
}

export function RulesModal({ betMultiplier, playerCount, onClose }: RulesModalProps) {
  const nLosers = Math.max(1, playerCount - 1);
  const b = betMultiplier;

  const scoringRows = [
    { label: 'Thắng thường', detail: `Mỗi nhà thua trả: số lá còn lại × ${b}` },
    { label: 'Thối 2', detail: `Phạt thêm +${5 * b} điểm / mỗi con 2` },
    { label: 'Thối Tứ quý', detail: `Phạt thêm +${10 * b} điểm / mỗi Tứ quý` },
    { label: 'Thua Cóng (chưa đánh lá nào)', detail: `${15 * b} điểm (+ thối 2 / Tứ quý nếu có)` },
    { label: 'Chặt 2 / Chặt Tứ quý', detail: `${15 * b} điểm / lần chặt (chặt chồng dồn về người cuối)` },
    { label: 'Ăn trắng / Báo Sâm thành công', detail: `Mỗi nhà thua trả ${20 * b} điểm` },
    { label: 'Đền Sâm (Báo Sâm bị chặn)', detail: `Trả trọn ${20 * nLosers * b} điểm cho RIÊNG người chặn` },
    { label: 'Đền làng (bỏ chặn Báo 1)', detail: 'Người giữ cửa đền thay toàn bộ làng' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sam-loc-rules-title"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-3xl border-2 border-amber-300/60 bg-gradient-to-b from-[#6b0d16] to-[#3c050a] p-4 shadow-2xl"
      >
        <header className="mb-3 flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
              Hướng dẫn nhanh · Hệ số x{b}
            </p>
            <h2 id="sam-loc-rules-title" className="text-lg font-black text-white">
              Luật Sâm Lốc &amp; Tính Điểm
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hướng dẫn"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/25 bg-black/35 text-sm font-black text-white active:scale-[0.96]"
          >
            ✕
          </button>
        </header>

        <div className="space-y-3 text-xs leading-relaxed text-amber-50/90">
          <section className="rounded-2xl border border-amber-300/25 bg-black/25 p-3">
            <h3 className="mb-1.5 text-xs font-extrabold uppercase tracking-wide text-amber-300">
              1. Bộ bài &amp; Thứ tự
            </h3>
            <ul className="list-disc space-y-1 pl-4">
              <li>2–4 người, mỗi người <strong>10 lá</strong>. Không phân biệt chất khi chặt.</li>
              <li>Thứ tự lá: <strong>3 &lt; 4 &lt; ... &lt; K &lt; A &lt; 2</strong>.</li>
              <li>Bộ hợp lệ: Rác, Đôi, Sám cô, Tứ quý, <strong>Sảnh ≥ 3 lá</strong> (nhỏ nhất <strong>A-2-3</strong>, lớn nhất <strong>Q-K-A</strong>, cấm <strong>K-A-2</strong>).</li>
              <li><strong>1 Tứ quý</strong> chặt 1 con <strong>2</strong>; <strong>2 Tứ quý</strong> chặt Đôi <strong>2</strong>.</li>
              <li><strong>Cấm về 2:</strong> không được đánh con 2 (hoặc đôi/sám 2) làm lượt cuối.</li>
            </ul>
          </section>

          <section className="rounded-2xl border border-amber-300/25 bg-black/25 p-3">
            <h3 className="mb-1.5 text-xs font-extrabold uppercase tracking-wide text-amber-300">
              2. Ăn trắng (theo thứ tự ưu tiên)
            </h3>
            <p>
              <strong>Tứ quý 2</strong> &gt; <strong>Sảnh rồng (10 lá liên tiếp)</strong> &gt;{' '}
              <strong>10 lá đồng màu</strong> &gt; <strong>3 Sám cô</strong> &gt;{' '}
              <strong>5 Đôi</strong>.
            </p>
          </section>

          <section className="rounded-2xl border border-amber-300/25 bg-black/25 p-3">
            <div className="mb-1.5 flex items-center justify-between">
              <h3 className="text-xs font-extrabold uppercase tracking-wide text-amber-300">
                3. Bảng điểm Zero-Sum (∑ = 0)
              </h3>
              <span className="rounded-full bg-amber-400 px-2 py-0.5 font-mono text-[10px] font-black text-[#3a1a00]">
                x{b}
              </span>
            </div>
            <ul className="divide-y divide-white/10">
              {scoringRows.map((row) => (
                <li key={row.label} className="flex flex-col py-1.5">
                  <span className="font-bold text-white">{row.label}</span>
                  <span className="text-[11px] text-amber-100/85">{row.detail}</span>
                </li>
              ))}
            </ul>
          </section>

          <button
            type="button"
            onClick={onClose}
            className="btn-gloss-gold min-h-[44px] w-full rounded-full text-sm font-black uppercase active:scale-[0.98]"
          >
            Đã hiểu!
          </button>
        </div>
      </div>
    </div>
  );
}
