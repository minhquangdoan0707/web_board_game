# Web Board Game Hub (Local LAN · Mobile-First)

Nền tảng tổng hợp board game chạy **local qua Wi-Fi/LAN** (không cần đăng nhập, không cần database), thiết kế theo kiến trúc plugin dễ mở rộng từng game một. Phiên bản **V1** đi kèm trò chơi **Sâm Lốc chuẩn miền Bắc** (2–4 người, có Bot AI tự đánh để test 1 mình).

---

## Cách chạy & chơi cùng bạn bè (3 bước)

> Trên Windows PowerShell, dùng **`npm.cmd`** (tránh lỗi ExecutionPolicy với `npm.ps1`).

1. **Cài đặt (lần đầu):**
   ```powershell
   npm.cmd install
   npm.cmd run build
   ```
2. **Khởi động server LAN (1 cổng duy nhất):**
   ```powershell
   npm.cmd run start
   ```
3. **Mở trên điện thoại cùng Wi-Fi:** Quét **mã QR** hiện trên Terminal (hoặc truy cập `http://<IP-LAN>:3000`).

> **Lưu ý Windows Firewall:** Lần đầu chạy, nếu Windows hỏi quyền cho **Node.js**, tick chọn **Private networks** → **Allow** để điện thoại cùng Wi-Fi kết nối được.

---

## Tính năng nổi bật (V1)

- **Kiến trúc mở đa game (`hub-core` → `game-*`):** Tạo/vào phòng mã ngắn + QR code, chọn hệ số cược (`1, 2, 5, 10, 20` hoặc nhập tùy ý), tự kết nối lại qua `localStorage`, bảng điểm cộng dồn luôn bảo đảm **`∑ = 0`**, nút **Đặt lại 0** cho chủ phòng, và **thêm/xóa Bot** để test solo.
- **Sâm Lốc chuẩn miền Bắc (server-authoritative):**
  - Bàn màn hình ngang 4 hướng **Đông – Tây – Nam – Bắc** tông đỏ nhung – vàng ánh kim, quân bài nền trắng sắc nét, cố định thứ tự layer khi chọn bài.
  - Hiệu ứng đánh bài theo đúng hướng người đánh, cảnh báo **`BÁO!`** khi còn 1 lá, nút **`Gợi ý`** thông minh, tự nhắc **`NÊN BỎ LƯỢT`** khi không có bài chặn.
  - Đầy đủ luật: Ăn trắng (5 loại), Báo Sâm (`12s`) & Đền Sâm trả 100% cho riêng người chặn, Báo 1 & Đền làng, Cấm về 2 (Thối 2), Chặt chồng tính tức thì.
  - Nút **`!`** góc phải xem nhanh luật & bảng điểm tính động theo hệ số cược phòng.
  - Âm thanh hiệu ứng **0 KB** (Web Audio API) + giữ sáng màn hình (**Screen Wake Lock API**).
- **BANG! bản gốc (4–7 người, Bot AI):** Đủ bộ 80 lá, 16 nhân vật với kỹ năng riêng, vai trò ẩn (Cảnh sát trưởng, Phó cảnh sát, Kẻ cướp, Kẻ phản bội), tự động Thùng gỗ/Lucky Duke/thoát chết bằng Bia và đếm ngược 30 giây phản ứng.

---

## Tóm tắt tối ưu web đã áp dụng

| Hạng mục | Trước | Sau |
|---|---|---|
| Ảnh bìa Sâm Lốc | JPG `618.9 KB` | WebP `44.8 KB` (**giảm 92.8%**) |
| Quân bài (52 lá) | 52 file ảnh nặng | SVG/HTML vector trắng tinh (**0 KB ảnh**) |
| Âm thanh hiệu ứng | File MP3 | Web Audio API (**0 KB**) |
| Code Splitting | Gom chung 1 bundle | Trang chủ **`~96 KB` gzip**, chunk `sam-loc` tải lười riêng |
| Caching & Nén | Không cấu hình | `gzip` + `immutable` 1 năm cho `/assets/*` + `no-store` cho `index.html` |

---

## Lệnh phát triển

- `npm.cmd run dev` — Chạy song song server (3000) và Vite dev (5173).
- `npm.cmd run build` — Build `shared`, `client`, `server`.
- `npm.cmd test` — Chạy unit & property tests (Vitest).
- `npm.cmd run typecheck` — Kiểm tra TypeScript strict trên cả 3 workspace.

---

## Đưa lên mạng miễn phí (1 link HTTPS cố định trên Render)

Dự án đã có sẵn [render.yaml](./render.yaml), endpoint `/health` và tự động nhận diện URL công cộng cho mã QR / link mời.

1. Đẩy thư mục dự án lên một repo **GitHub** (công khai hoặc riêng tư đều được):
   ```powershell
   git init
   git add .
   git commit -m "Initial Board Game Hub V1"
   git branch -M main
   git remote add origin https://github.com/<ten-cua-ban>/<ten-repo>.git
   git push -u origin main
   ```
2. Đăng nhập [render.com](https://render.com) bằng GitHub → bấm **New +** → **Blueprint** → chọn repo vừa đẩy.
3. Render tự đọc `render.yaml` và tạo dịch vụ miễn phí → bấm **Apply**.
4. Chờ ~2–3 phút là có **1 link cố định `https://<ten-app>.onrender.com`** dùng được ở mọi Wi-Fi, 4G, và **Thêm vào Màn hình chính iPhone** không bao giờ chết link!

> *Lưu ý gói miễn phí của Render:* Nếu 15 phút không có ai mở web, server sẽ tạm ngủ; lần mở đầu tiên sau khi ngủ mất khoảng **30–50 giây** để thức dậy, sau đó chơi mượt bình thường.

---

## Cách thêm Game thứ 2 (3 bước)

1. Khai báo types trong `shared/src/games/<game-id>.ts` và thêm `GameId` vào `shared/src/hub.ts`.
2. Cài đặt `GameEngine` tại `server/src/games/<game-id>/` và đăng ký vào `server/src/games/registry.ts`.
3. Tạo UI tại `client/src/games/<game-id>/` và đăng ký `React.lazy(...)` vào `client/src/games/registry.ts`.
