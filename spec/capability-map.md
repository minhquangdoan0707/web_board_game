# Capability Map: Web Board Game Hub — V1

Bản đồ phân tách trách nhiệm giữa **nền tảng dùng chung (Hub Core)** và **từng trò chơi độc lập (Game Modules)**. Mọi phụ thuộc chỉ đi theo **một chiều**, không có vòng lặp.

| Module ID | Trách nhiệm | Phụ thuộc |
|---|---|---|
| `hub-core` | Sảnh chọn game, tạo/vào phòng bằng mã phòng ngắn hoặc mã QR, hiển thị link IP mạng LAN, nhập tên & phiên tự kết nối lại (`localStorage`), cài đặt phòng (`betMultiplier`), bảng điểm tổng cộng dồn (`∑ scores === 0`), truyền tải realtime Socket.IO, và khung plugin `GameModule` để gắn thêm game mới | — |
| `game-sam-loc` | Engine xử lý luật Sâm Lốc chạy trên server (chống gian lận/lệch bài), tính điểm zero-sum chuẩn, và giao diện bàn đánh bài ưu tiên màn hình điện thoại dọc (được lazy-load thành chunk JS riêng) | `hub-core` |

**Thứ tự xây dựng:** `hub-core` → `game-sam-loc`

## Đặc tả chi tiết

- [SPEC-hub-core.md](./SPEC-hub-core.md) — Nền tảng Hub đa game, phòng chơi LAN, realtime & tối ưu nền.
- [SPEC-game-sam-loc.md](./SPEC-game-sam-loc.md) — Luật Sâm Lốc chuẩn, bảng điểm zero-sum & giao diện bàn bài mobile.

## Vì sao tách ranh giới này? (Bài học tối ưu web)

1. **Code Splitting / Lazy Loading:** Trình duyệt trên điện thoại khi mở trang chủ chỉ tải code của `hub-core` (rất nhẹ). Code giao diện của `game-sam-loc` chỉ được tải khi người dùng thực sự bấm vào phòng Sâm Lốc. Sau này dù web có 10–20 game, tốc độ mở trang ban đầu vẫn giữ nguyên cực nhanh.
2. **Dễ bảo trì & mở rộng:** Thêm game thứ 2 (ví dụ: *Ma Sói*, *Spyfall*, *Uno*) chỉ cần thêm một thư mục `games/<game-id>` tuân theo hợp đồng `GameModule`, hoàn toàn không phải sửa logic tạo phòng, quét QR hay tự kết nối lại.
3. **An toàn trạng thái:** Engine luật chơi nằm ở server (`server-authoritative`), điện thoại chỉ gửi hành động (ví dụ: "đánh 3 lá này") và nhận trạng thái hiển thị — nhờ vậy không thể xem bài người khác qua DevTools và không bị lệch bài giữa các máy.
