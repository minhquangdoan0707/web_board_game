# Implementation Plan: Web Board Game Hub & Sâm Lốc — V1

Source specs: [capability-map.md](../spec/capability-map.md), [SPEC-hub-core.md](../spec/SPEC-hub-core.md), [SPEC-game-sam-loc.md](../spec/SPEC-game-sam-loc.md)

## Overview

Xây dựng một web tổng hợp board game chạy **local qua mạng LAN (Wi-Fi)** theo hướng **mobile-first (cầm dọc 1 tay)**, bắt đầu với module nền `hub-core` và trò chơi đầu tiên `game-sam-loc`. Mọi logic luật chơi và tính điểm chạy trên server (`server-authoritative`) với bất biến bắt buộc **tổng điểm luôn bằng 0 (`∑ scores === 0`)** xuyên suốt các ván; giao diện từng game được tách chunk bằng `React.lazy()` để giữ tốc độ mở trang ban đầu cực nhanh trên điện thoại.

## Architecture Decisions

- **Monorepo NPM Workspaces (`shared/`, `server/`, `client/`):** Dùng chung hợp đồng TypeScript strict giữa frontend và backend; chạy mọi lệnh npm bằng `npm.cmd` trên Windows PowerShell do `ExecutionPolicy` chặn `npm.ps1`.
- **Server-authoritative `GameEngine` plugin interface:** Server giữ toàn bộ trạng thái phòng, xáo bài, kiểm tra hợp lệ nước đánh và tính điểm. Hàm `getPlayerView(state, playerId)` chỉ trả phần thông tin người đó được phép xem (không bao giờ gửi bài đối thủ xuống client).
- **Code Splitting per game (`React.lazy()` + `Suspense`):** `client/src/games/registry.ts` dùng dynamic `import()` cho từng game để bundle trang chủ luôn nhẹ (`< 150KB` gzip) ngay cả khi mở rộng nhiều game sau này.
- **Lưu RAM trên server + `localStorage` reconnect token trên client:** Không cần cài database cho bản local; khi điện thoại khóa màn hình hoặc reload trang, client tự gửi `reconnectToken` để ngồi lại đúng ghế và giữ nguyên điểm.
- **Quân bài SVG/DOM siêu nhẹ:** Vẽ bài bằng HTML/CSS/SVG vector gọn nhẹ thay vì 52 file ảnh PNG/WebP, đảm bảo tải tức thì trên Wi-Fi yếu và animate mượt 60fps bằng `transform` / `opacity`.
- **Cài đặt đã chốt:** Mức cược mặc định `betMultiplier = 1` (preset gọn: `1, 2, 5, 10, 20` + nhập tùy ý); không giới hạn thời gian mỗi lượt đánh (chỉ giới hạn `12s` cho pha **Báo Sâm** đầu ván).

## Dependency Graph

```text
shared/ (hub types, GameEngine, sam-loc types)
    │
    ├── server/ (RoomManager + ScoreLedger + LAN/QR bootstrap)
    │       │
    │       └── server/src/games/sam-loc/ (cards, combo, scoring, engine, index)
    │
    └── client/ (Hub UI: Lobby, QR, Room, Scoreboard, Reconnect)
            │
            └── client/src/games/sam-loc/ (lazy-loaded: PlayingCard, Table, Controls, Result)
```

## Task List

Chi tiết tiêu chí nghiệm thu, bước kiểm chứng và danh sách file nằm trong [todo.md](./todo.md).

### Phase 1: Foundation & Hub Core
- [ ] Task 1: Khởi tạo monorepo workspaces (`shared`, `server`, `client`), TypeScript strict, Vite + Tailwind CSS v4, Vitest.
- [ ] Task 2: Định nghĩa hợp đồng `shared/src/hub.ts` và xây dựng `RoomManager` + `ScoreLedger` kèm unit tests.
- [ ] Task 3: Dựng server Express + Socket.IO bind `0.0.0.0`, tự dò IPv4 LAN, in URL + QR trên terminal và nối sự kiện phòng chơi + `GameRegistry`.
- [ ] Task 4: Dựng giao diện `hub-core` Mobile-first (nhập tên, tạo/vào phòng mã ngắn & QR, phòng chờ chỉnh `betMultiplier`, bảng điểm tổng `∑ = 0`, tự reconnect qua `localStorage`, khung `React.lazy` cho game).

### Checkpoint 1: Hub Core
- [ ] Tất cả unit tests của `hub-core` pass, build sạch.
- [ ] 2+ thiết bị/tab cùng mạng vào chung phòng qua link/QR, đổi được `betMultiplier`, reload tự reconnect đúng ghế.

### Phase 2: Game Sâm Lốc
- [ ] Task 5: Xây dựng `cards.ts` và `combo.ts` cho Sâm Lốc kèm unit tests.
- [ ] Task 6: Xây dựng `scoring.ts`, `engine.ts` và `index.ts` cho Sâm Lốc (đầy đủ luật đặc biệt + property test zero-sum).
- [ ] Task 7: Xây dựng giao diện bàn Sâm Lốc dọc Mobile-first và tích hợp lazy-load vào `hub-core`.

### Checkpoint 2: Game Sâm Lốc End-to-End
- [ ] 2–4 điện thoại chơi trọn vẹn nhiều ván Sâm Lốc liên tiếp trên LAN không lỗi, không lệch bài, không treo lượt.
- [ ] Mọi luật đặc biệt (`Ăn trắng`, `Báo Sâm`, `Đền Sâm trả riêng người chặn`, `Báo 1 & Đền làng`, `Cấm về 2`, `Chặt chồng`) và bất biến `∑ scores === 0` đúng 100%.

### Phase 3: Optimization & Verification
- [ ] Task 8: Tối ưu bản production local (bật gzip/cache), đo dung lượng bundle trang chủ `< 150KB` gzip & xác nhận chunk `game-sam-loc` tách riêng, kiểm tra mobile viewport `375×667` & `430×932`, kiểm tra không rò rỉ bài đối thủ qua Socket.IO.

### Checkpoint 3: V1 Complete
- [ ] Toàn bộ tiêu chí chức năng & tối ưu trong Spec đạt yêu cầu, sẵn sàng chơi thật cùng bạn bè.

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| PowerShell chặn `npm.ps1` do `ExecutionPolicy` | Med | Dùng nhất quán `npm.cmd` (và `npx.cmd`) trong mọi script và hướng dẫn. |
| Windows Firewall chặn cổng LAN khiến điện thoại không truy cập được | High | Server bind `0.0.0.0`, lọc đúng IPv4 LAN thật (bỏ qua adapter ảo/loopback), ghi chú ngắn lệnh mở port hoặc cho phép Node.js trên Private Network. |
| Điện thoại khóa màn hình / đổi app làm rớt kết nối Socket.IO giữa ván | High | Lưu `{ playerId, reconnectToken, nickname, roomCode }` trong `localStorage`; khi reconnect server giữ nguyên `seatIndex`, bài trên tay và `totalScore`. |
| Sai sót luật đặc biệt Sâm Lốc (Đền Sâm, Đền làng, Chặt chồng, sảnh `A-2-3`, cấm `K-A-2`) | High | Cô lập engine thành pure TypeScript ở `server/src/games/sam-loc/`, phủ unit tests cho mọi edge-case và chạy `assertZeroSum()` sau mọi biến động điểm. |
| Bấm nhầm trên màn hình điện thoại nhỏ (quên chặn Báo 1, chọn nhầm lá 2 cuối) | Med | Vùng chạm `>= 44px`, tự highlight lá bắt buộc chặn khi giữ cửa Báo 1, khóa nút Đánh kèm cảnh báo rõ khi phạm luật Cấm về 2. |

## Open Questions

- Không còn câu hỏi mở (đã chốt toàn bộ theo `SPEC-hub-core.md` và `SPEC-game-sam-loc.md`).
