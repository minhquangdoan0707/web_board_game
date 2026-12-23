import {
  BANG_CARD_INFO,
  BANG_CHARACTERS,
  BANG_ROLE_INFO,
  type BangCardName,
  type BangCharacterId,
  type BangRole,
} from '@boardgame/shared';
import { getBangCardArtworkSrc, getBangCharacterArtworkSrc } from './artwork';

interface BangRulesModalProps {
  onClose: () => void;
}

const CHARACTER_LIST = Object.entries(BANG_CHARACTERS) as Array<
  [BangCharacterId, { name: string; life: number; ability: string }]
>;

const ROLE_LIST: readonly { role: BangRole; color: string; icon: string }[] = [
  { role: 'sheriff', color: 'text-amber-300', icon: '★' },
  { role: 'deputy', color: 'text-sky-300', icon: '🛡️' },
  { role: 'outlaw', color: 'text-rose-300', icon: '💀' },
  { role: 'renegade', color: 'text-purple-300', icon: '🎭' },
];

const CARD_NAMES = Object.keys(BANG_CARD_INFO) as BangCardName[];

export function BangRulesModal({ onClose }: BangRulesModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-3 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="bang-rules-title"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[88dvh] w-full max-w-xl overflow-y-auto rounded-3xl border-2 border-amber-400/60 bg-gradient-to-b from-[#4d2c1b] to-[#23120b] p-4 shadow-2xl"
      >
        <header className="mb-3 flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
              Luật gốc · 4–7 người · 80 lá
            </p>
            <h2 id="bang-rules-title" className="font-western text-lg font-black text-white">
              Cách chơi BANG!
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
            <h3 className="mb-1.5 text-xs font-extrabold uppercase text-amber-300">
              Vai trò (Roles) &amp; Điều kiện thắng
            </h3>
            <ul className="space-y-1">
              {ROLE_LIST.map(({ role, color, icon }) => (
                <li key={role} className="leading-snug">
                  <strong className={`font-western ${color}`}>
                    {icon} {BANG_ROLE_INFO[role].name}:
                  </strong>{' '}
                  {BANG_ROLE_INFO[role].description}
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-2xl border border-amber-300/25 bg-black/25 p-3">
            <h3 className="mb-1 text-xs font-extrabold uppercase text-amber-300">
              Cấu trúc 1 lượt
            </h3>
            <ol className="list-decimal space-y-1 pl-4">
              <li>
                <strong>Kiểm tra đầu lượt (tự động):</strong> <strong>DYNAMITE</strong> (Bích ♠ 2–9 nổ -3 máu), sau đó <strong>JAIL</strong> (lật Cơ ♥ để thoát).
              </li>
              <li>
                <strong>Rút 2 lá bài</strong> từ chồng bài rút (một số nhân vật có cách rút riêng).
              </li>
              <li>
                <strong>Đánh bài:</strong> mỗi lượt chỉ bắn <strong>1 BANG!</strong> (trừ <strong>VOLCANIC</strong> / <strong>Willy the Kid</strong>). Trang bị súng mới sẽ thay súng cũ.
              </li>
              <li>
                <strong>Kết thúc lượt:</strong> bỏ bài dư sao cho số lá trên tay <strong>≤ số máu hiện tại</strong>.
              </li>
            </ol>
          </section>

          <section className="rounded-2xl border border-amber-300/25 bg-black/25 p-3">
            <h3 className="mb-1 text-xs font-extrabold uppercase text-amber-300">
              Khoảng cách &amp; Tầm bắn
            </h3>
            <ul className="list-disc space-y-1 pl-4">
              <li>Mặc định súng <strong>Colt .45 (tầm 1)</strong>. Người ngồi cạnh cách 1, cách 2 ghế là 2...</li>
              <li><strong>MUSTANG / Paul Regret:</strong> người khác thấy bạn xa hơn <strong>+1</strong>.</li>
              <li><strong>SCOPE / Rose Doolan:</strong> bạn thấy người khác gần hơn <strong>-1</strong> (tối thiểu 1).</li>
              <li>Súng: <strong>VOLCANIC</strong> (1, không giới hạn), <strong>SCHOFIELD</strong> (2), <strong>REMINGTON</strong> (3), <strong>REV. CARABINE</strong> (4), <strong>WINCHESTER</strong> (5).</li>
            </ul>
          </section>

          <section className="rounded-2xl border border-amber-300/25 bg-black/25 p-3">
            <h3 className="mb-1 text-xs font-extrabold uppercase text-amber-300">
              Quy tắc tự động hỗ trợ
            </h3>
            <ul className="list-disc space-y-1 pl-4">
              <li><strong>BARREL / Jourdonnais:</strong> tự động lật kiểm tra khi bị bắn.</li>
              <li><strong>Lucky Duke:</strong> tự động lật 2 lá và chọn kết quả có lợi.</li>
              <li><strong>Thoát chết:</strong> tự động dùng <strong>BEER</strong> (khi còn &gt; 2 người) hoặc kỹ năng <strong>Sid Ketchum</strong> nếu sắp hết máu.</li>
              <li><strong>Đếm ngược 30 giây</strong> khi chờ phản ứng — hết giờ sẽ tự chịu đòn / nhận lá đầu tiên.</li>
            </ul>
          </section>

          <section className="rounded-2xl border border-amber-300/25 bg-black/25 p-3">
            <h3 className="mb-1.5 text-xs font-extrabold uppercase text-amber-300">
              22 Loại thẻ bài
            </h3>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {CARD_NAMES.map((name) => {
                const info = BANG_CARD_INFO[name];
                return (
                  <div
                    key={name}
                    className="flex items-start gap-2 rounded-xl border border-white/10 bg-black/25 p-1.5"
                  >
                    <img
                      src={getBangCardArtworkSrc(name)}
                      alt={info.label}
                      loading="lazy"
                      decoding="async"
                      className={`h-10 w-12 shrink-0 rounded border object-cover ${
                        info.color === 'blue' ? 'border-[#0e75c4]' : 'border-[#8a4d22]'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1">
                        <span className="font-western text-[11px] font-black uppercase text-amber-200">
                          {info.label}
                        </span>
                        {info.range !== undefined && (
                          <span className="rounded bg-sky-700 px-1 font-mono text-[9px] font-black text-white">
                            {info.range}
                          </span>
                        )}
                      </div>
                      <p className="text-[10.5px] leading-snug text-amber-50/80">{info.description}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="rounded-2xl border border-amber-300/25 bg-black/25 p-3">
            <h3 className="mb-1.5 text-xs font-extrabold uppercase text-amber-300">
              16 Nhân vật (Characters)
            </h3>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {CHARACTER_LIST.map(([id, info]) => (
                <div
                  key={id}
                  className="flex items-start gap-2 rounded-xl border border-white/10 bg-black/25 p-1.5"
                >
                  <img
                    src={getBangCharacterArtworkSrc(id)}
                    alt={info.name}
                    loading="lazy"
                    decoding="async"
                    className="h-11 w-11 shrink-0 rounded-lg border-2 border-[#a59d6d] bg-[#faf4e4] object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-western truncate text-[11px] font-black uppercase text-amber-200">
                        {info.name}
                      </span>
                      <span className="shrink-0 text-[10px] font-bold text-amber-300">
                        {'●'.repeat(info.life)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[10.5px] leading-snug text-amber-50/80">{info.ability}</p>
                  </div>
                </div>
              ))}
            </div>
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
