interface SplendorRulesModalProps {
  onClose: () => void;
}

export function SplendorRulesModal({ onClose }: SplendorRulesModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="splendor-rules-title"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-3xl border-2 border-amber-300/60 bg-gradient-to-b from-[#4f3041] to-[#261620] p-4 shadow-2xl"
      >
        <header className="mb-3 flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
              Luật gốc · 2–4 người
            </p>
            <h2 id="splendor-rules-title" className="text-lg font-black text-white">
              Cách chơi Splendor
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hướng dẫn"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-black/35 text-sm font-black text-white active:scale-[0.95]"
          >
            ✕
          </button>
        </header>

        <div className="space-y-2.5 text-xs leading-relaxed text-amber-50/90">
          <section className="rounded-2xl border border-amber-300/25 bg-black/25 p-3">
            <h3 className="mb-1 text-xs font-extrabold uppercase text-amber-300">
              4 hành động mỗi lượt (chọn 1)
            </h3>
            <ul className="list-disc space-y-1 pl-4">
              <li><strong>Lấy 3 đá khác màu</strong> (không lấy Vàng; nếu bàn ít hơn 3 màu thì lấy tối đa số màu còn lại).</li>
              <li><strong>Lấy 2 đá cùng màu</strong> (chỉ khi chồng đó đang còn <strong>≥ 4 viên</strong>).</li>
              <li><strong>Đặt cọc (Reserve)</strong> 1 thẻ trên bàn hoặc rút úp từ chồng 1/2/3 (tối đa <strong>3 thẻ</strong>) + nhận <strong>1 Vàng</strong> nếu còn.</li>
              <li><strong>Mua 1 thẻ</strong> trên bàn hoặc từ ngăn đặt cọc. Thẻ sáng <span className="font-bold text-lime-300">viền xanh lá</span> là thẻ bạn đủ đá mua!</li>
            </ul>
          </section>

          <section className="rounded-2xl border border-amber-300/25 bg-black/25 p-3">
            <h3 className="mb-1 text-xs font-extrabold uppercase text-amber-300">
              Giới hạn &amp; Quý tộc
            </h3>
            <ul className="list-disc space-y-1 pl-4">
              <li><strong>Tối đa 10 viên đá:</strong> Cuối lượt quá 10 viên (tính cả Vàng) phải trả bớt về ngân hàng.</li>
              <li><strong>Giảm giá vĩnh viễn:</strong> Mỗi thẻ đã mua giảm 1 chi phí màu tương ứng cho các thẻ mua sau.</li>
              <li><strong>Quý tộc (+3 điểm):</strong> Tự động ghé thăm khi đủ số thẻ thưởng (bonus) yêu cầu. Tối đa 1 Quý tộc/lượt.</li>
            </ul>
          </section>

          <section className="rounded-2xl border border-amber-300/25 bg-black/25 p-3">
            <h3 className="mb-1 text-xs font-extrabold uppercase text-amber-300">
              Chiến thắng &amp; Phân định hòa
            </h3>
            <p>
              Khi có người đạt <strong>≥ 15 điểm uy tín</strong>, bàn đánh nốt hết vòng để mọi người có cùng số lượt. Cao điểm nhất thắng; nếu bằng điểm, người <strong>mua ít thẻ hơn</strong> thắng!
            </p>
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
