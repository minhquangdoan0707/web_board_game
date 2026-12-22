# Prompt Master: Làm & Tối ưu Web Board Game (Local Mobile-First)

Tài liệu này có 2 phần:
1. **Công thức viết Prompt chuẩn** để bạn hiểu cách đặt yêu cầu đúng khi làm và tối ưu bất kỳ trang web nào.
2. **Bộ Prompt hoàn chỉnh cho dự án Web Board Game Hub + Sâm Lốc**, có thể dùng ngay làm kim chỉ nam triển khai từng bước (hoặc mang sang bất kỳ công cụ AI nào khác).

---

## Phần 1: Công thức 6 khối để viết Prompt làm & tối ưu web chuẩn

Thay vì nói chung chung *"Làm cho tôi web chơi bài đẹp và nhanh"*, hãy luôn viết prompt đủ 6 khối sau:

1. **Mục tiêu & Ràng buộc (Objective & Constraints)**
   - Ai dùng? Dùng trên thiết bị nào? Chạy ở đâu (local/online)?
   - *Cái gì KHÔNG làm (Out of scope)* để tránh làm thừa, rối code.
2. **Kiến trúc mở (Architecture & Boundaries)**
   - Tách phần dùng chung (core) và phần mở rộng (plugin/module) để sau này dễ thêm tính năng mới.
   - Quy định rõ: logic quan trọng (luật chơi, điểm số) chạy ở đâu (server-authoritative).
3. **Luật nghiệp vụ & Bất biến (Rules & Invariants)**
   - Liệt kê cụ thể từng luật và các điều kiện **không bao giờ được phép sai** (ví dụ: `∑ điểm toàn bàn === 0`, cấm gửi bài đối thủ xuống client).
4. **Trải nghiệm người dùng (UX Mobile-first)**
   - Thiết kế cho màn hình dọc nào (360px–430px), vùng chạm tối thiểu (`>= 44px`), trạng thái loading/error/reconnect, chống bấm nhầm.
5. **Tiêu chí tối ưu đo đếm được (Optimization Targets)**
   - Không nói *"web nhanh"* — hãy ghi con số cụ thể:
     - `initial JS < 150KB gzip` (dùng Code Splitting / Lazy Loading).
     - `LCP < 1.5s` (trên LAN), `INP < 100ms`, `CLS < 0.05`.
     - Dùng vector/SVG/DOM nhẹ thay cho hàng chục ảnh nặng; animate bằng `transform`/`opacity`.
     - Bật gzip/brotli + cache file tĩnh có hash; lưu session để reconnect nhanh.
6. **Kiểm thử & Nghiệm thu (Verification)**
   - Yêu cầu viết unit test cho logic cốt lõi trước khi hoàn tất, và liệt kê cách test thực tế trên thiết bị thật.

---

## Phần 2: Bộ Prompt chuẩn cho dự án Web Board Game Hub + Sâm Lốc

### Prompt 1 — Dựng nền tảng `hub-core` (Đa game, Local LAN, Mobile-first)

```text
Bạn là kỹ sư full-stack chuyên tối ưu web hiệu năng cao.
Hãy xây dựng module `hub-core` cho Web Board Game Hub chạy LOCAL qua mạng LAN (Wi-Fi), theo đúng đặc tả trong `spec/capability-map.md` và `spec/SPEC-hub-core.md`.

Mục tiêu & Ràng buộc:
- Người dùng: 2–4 người bạn, mỗi người cầm 1 điện thoại riêng truy cập qua trình duyệt.
- Không làm tài khoản/đăng nhập, không database, không chat, không deploy Internet.
- Bind server vào `0.0.0.0` và tự dò IPv4 LAN thật để hiển thị URL + mã QR cho điện thoại quét là vào ngay.
- Trên Windows PowerShell, luôn dùng `npm.cmd` khi chạy lệnh npm.

Yêu cầu kiến trúc:
- Stack: Monorepo workspaces (`shared/`, `server/`, `client/`) dùng React 19 + TypeScript + Vite + Tailwind CSS + Node.js + Express + Socket.IO + Vitest.
- Thiết kế interface `GameEngine` dùng chung và `registry.ts` ở cả server lẫn client.
- Client phải dùng `React.lazy()` + `Suspense` để code-split riêng từng game (không gộp game vào bundle trang chủ).
- Hỗ trợ: nhập nickname (1–16 ký tự), tạo/vào phòng bằng mã ngắn 4–6 ký tự hoặc link QR, chọn `betMultiplier` (> 0), bảng điểm tổng cộng dồn bắt đầu từ 0 với bất biến `∑ totalScore === 0`.
- Lưu `{ playerId, reconnectToken, nickname, roomCode }` vào `localStorage` để khi khóa màn hình hoặc reload điện thoại sẽ tự kết nối lại đúng chỗ ngồi trong < 2 giây.

Tối ưu & Kiểm thử:
- Bundle trang chủ < 150KB gzip, font nội dung >= 16px, vùng chạm >= 44×44px, CLS < 0.05.
- Viết unit test Vitest cho tạo/vào phòng, reconnect, chuyển host, và chặn `scoreDeltas` vi phạm zero-sum.
- Chạy `npm.cmd test` và `npm.cmd run build` xanh trước khi hoàn thành.
```

### Prompt 2 — Dựng `game-sam-loc` (Engine luật chuẩn + Bàn bài dọc Mobile)

```text
Hãy xây dựng module `game-sam-loc` cắm vào `hub-core` theo đúng đặc tả trong `spec/SPEC-game-sam-loc.md`.

Yêu cầu Engine (pure TypeScript, server-authoritative):
- Đặt tại `server/src/games/sam-loc/`, tách rõ `cards.ts`, `combo.ts`, `scoring.ts`, `engine.ts`, `index.ts`.
- Luật Sâm Lốc chuẩn miền Bắc (2–4 người, 10 lá/người, không phân biệt chất `3 < ... < K < A < 2`):
  - Bộ hợp lệ: Rác, Đôi, Sám cô, Sảnh (>= 3 lá; `A-2-3` nhỏ nhất, `Q-K-A` lớn nhất; cấm `K-A-2`), Tứ quý.
  - Chặt: 1 Tứ quý chặt 1 lá 2; 2 Tứ quý chặt đôi 2; Tứ quý lớn chặt Tứ quý nhỏ; chặt chồng dồn về người bị chặt cuối (`15 × số lần chặt × bet` tính ngay).
  - Ăn trắng (ưu tiên): Tứ quý 2 > Sảnh rồng > 10 lá đồng màu > 3 Sám cô > 5 Đôi (`20 × bet` / mỗi nhà).
  - Báo Sâm (cửa sổ 12s đầu ván): thành công ăn `20 × bet` / nhà; thất bại (**Đền Sâm**) trả trọn `20 × (N - 1) × bet` cho RIÊNG người chặn được (các nhà khác = 0).
  - Báo 1 & Đền làng: tự bật khi còn 1 lá; người giữ cửa bắt buộc đánh lá lớn nhất chặn được, nếu vi phạm mà nhà Báo 1 về nhất → đền thay cả làng.
  - Cấm về 2 (Thối 2): chặn không cho đánh `2`/bộ 2 làm lượt cuối (trừ Tứ quý 2 ăn trắng). Kẹt toàn 2 buộc bỏ lượt và chịu phạt thối 2 (`5 × bet / con 2`).
- Bảng điểm zero-sum nhân với `betMultiplier` (Thắng thường: số lá × bet, Thối 2: 5, Thối Tứ quý: 10, Cóng: 15, Chặt: 15, Ăn trắng/Sâm: 20). Luôn gọi `assertZeroSum(deltas)` trước khi trả điểm.
- Tuyệt đối không lộ bài đối thủ trong `getPlayerView`.

Yêu cầu UI Mobile-first (lazy-loaded):
- Bố cục màn hình dọc (`360px–430px`): đối thủ trên, bàn đánh giữa, bài trên tay + nút lớn phía dưới.
- Vẽ quân bài bằng HTML/CSS/SVG nhẹ (không dùng 52 file ảnh nặng).
- Có highlight lá bắt buộc chặn khi giữ cửa Báo 1, cảnh báo rõ *"Không thể về bằng 2 (Thối 2)"*, và animation dùng `transform`/`opacity` mượt 60fps.
- Cuối ván có bảng kê chi tiết từng khoản `+ / -` và tổng điểm cộng dồn kèm dòng kiểm tra `∑ = 0`.

Kiểm thử:
- Viết unit test đầy đủ cho từng luật đặc biệt + property test đảm bảo `∑ scoreDeltas === 0`.
- Kiểm chứng `game-sam-loc` được Vite tách thành chunk JS riêng khi chạy `npm.cmd run build`.
```

### Prompt 3 — Đo lường & Tối ưu sau khi chạy được bản đầu (Optimization Audit)

```text
Hãy kiểm tra và tối ưu hiệu năng thực tế cho web Board Game Hub + Sâm Lốc vừa xây:
1. Chạy `npm.cmd run build` và phân tích dung lượng từng chunk JS/CSS (xác nhận trang chủ < 150KB gzip và `game-sam-loc` là chunk lazy-loaded riêng).
2. Kiểm tra Core Web Vitals trên viewport mobile (375×667 và 412×915): LCP < 1.5s, INP < 100ms, CLS < 0.05.
3. Kiểm tra accessibility cơ bản: kích thước vùng chạm >= 44×44px, độ tương phản chữ/nền (nhất là quân bài đỏ/đen), font input >= 16px, focus state rõ ràng.
4. Kiểm tra rò rỉ dữ liệu & bảo mật cơ bản: xác nhận payload Socket.IO không bao giờ chứa bài của người khác trước khi kết thúc ván.
5. Liệt kê rõ các điểm còn chậm/nặng (kèm số đo trước và sau), chỉ sửa đúng những chỗ cần tối ưu.
```
