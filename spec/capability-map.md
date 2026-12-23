# Capability Map: Web Board Game Hub — V2

Bản đồ phân tách trách nhiệm giữa **nền tảng dùng chung (Hub Core)** và **từng trò chơi độc lập (Game Modules)**. Mọi phụ thuộc chỉ đi theo **một chiều**, không có vòng lặp.

| Module ID | Trách nhiệm | Phụ thuộc |
|---|---|---|
| `hub-core` | Sảnh chọn game (có ảnh bìa WebP), tạo/vào phòng bằng mã phòng ngắn hoặc mã QR, hiển thị link LAN/online, nhập tên & avatar (8 mẫu + tải ảnh nén `128×128`), Bot test solo, tự kết nối lại (`localStorage`), cài đặt cược (`supportsBetting`), bảng điểm tổng (`∑ scores === 0`), truyền tải realtime Socket.IO, và khung plugin `GameEngine` | — |
| `game-sam-loc` | Engine luật Sâm Lốc miền Bắc chạy trên server + giao diện bàn ngang 4 hướng Đông–Tây–Nam–Bắc tông đỏ nhung – vàng ánh kim (lazy-loaded chunk riêng) | `hub-core` |
| `game-splendor` | Engine Splendor chuẩn gốc (90 thẻ + 10 Quý tộc + Bot AI, không dùng hệ số cược) + giao diện bàn ngang giống Digital Splendor: thẻ ở giữa, đá quý & Quý tộc bên phải (lazy-loaded chunk riêng) | `hub-core` |
| `game-bang` | Engine BANG! bản gốc (80 lá + 16 nhân vật + vai trò bí mật + Bot AI, 4–7 người, không dùng hệ số cược) + giao diện bàn Viễn Tây responsive (lazy-loaded chunk riêng) | `hub-core` |

**Thứ tự xây dựng:** `hub-core` → `game-sam-loc` → `game-splendor` → `game-bang`

## Đặc tả chi tiết

- [SPEC-hub-core.md](./SPEC-hub-core.md) — Nền tảng Hub đa game, phòng chơi, realtime & tối ưu nền.
- [SPEC-game-sam-loc.md](./SPEC-game-sam-loc.md) — Luật Sâm Lốc chuẩn, bảng điểm zero-sum & giao diện bàn bài ngang.
- [SPEC-game-splendor.md](./SPEC-game-splendor.md) — Luật Splendor chuẩn gốc, Bot AI & giao diện bàn đá quý ngang.
- [SPEC-game-bang.md](./SPEC-game-bang.md) — Luật BANG! bản gốc, Bot AI & giao diện bàn Viễn Tây.
