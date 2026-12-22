# Spec: Hub Core — V1

## Objective

Xây dựng nền tảng **Hub đa game chạy trên mạng LAN** cho phép bạn và nhóm bạn mở trình duyệt trên điện thoại (cùng Wi-Fi) để vào phòng chơi chung tức thì, quản lý mức cược/hệ số điểm, giữ bảng điểm tổng **zero-sum** (`∑ scores === 0`) xuyên suốt nhiều ván, và cung cấp **kiến trúc plugin** để sau này gắn thêm từng board game mới mà không phải viết lại phần lõi.

### User Stories chính
- Là **chủ phòng**, tôi muốn chạy 1 lệnh trên máy tính để mở server local, thấy ngay địa chỉ IP mạng LAN và mã QR để bạn bè quét bằng điện thoại là vào được web.
- Là **người chơi**, tôi muốn chỉ cần nhập tên hiển thị (không đăng nhập), tạo phòng hoặc nhập mã phòng 4–6 ký tự (hoặc bấm link mời) là ngồi vào bàn ngay.
- Là **chủ phòng**, tôi muốn chọn trò chơi và thiết lập **mức cược / hệ số điểm (`betMultiplier`)** trước khi bắt đầu ván đấu.
- Là **người chơi trên điện thoại**, nếu lỡ tắt màn hình, đổi app hoặc tải lại trang giữa ván, tôi muốn web tự kết nối lại đúng chỗ ngồi và ván bài đang chơi.
- Là **lập trình viên (đang học)**, tôi muốn thêm game thứ 2 chỉ bằng cách cài đặt đúng interface `GameModule` và đăng ký vào registry, đồng thời UI game đó tự động được **code-split (lazy load)**.

## Tech Stack

- **Frontend (`client/`):** React 19 + TypeScript + Vite + Tailwind CSS v4 (mobile-first) + `socket.io-client` + `qrcode.react` (hoặc render SVG QR nhẹ).
- **Backend (`server/`):** Node.js (v26+) + Express + Socket.IO + TypeScript (`tsx` khi dev).
- **Shared (`shared/`):** TypeScript types/interfaces dùng chung giữa `client` và `server`.
- **Lưu trữ trạng thái:**
  - Server: Lưu trực tiếp trong **RAM (`Map<string, RoomState>`)** — không cần cài Database cho bản local.
  - Client: Lưu `{ playerId, reconnectToken, nickname, roomCode }` trong **`localStorage`** để tự khôi phục phiên.
- **Testing:** Vitest (unit/integration cho room manager & scoring invariants).

## Commands

> **Lưu ý trên Windows PowerShell:** Máy hiện chặn thực thi `npm.ps1` theo `ExecutionPolicy`, vì vậy mọi lệnh đều dùng **`npm.cmd`** (hoặc `npx.cmd`).

```text
Install:   npm.cmd install
Dev:       npm.cmd run dev          # Chạy song song server LAN + Vite dev server (bind 0.0.0.0)
Build:     npm.cmd run build        # Build shared/client/server để kiểm tra tối ưu & bundle size
Start:     npm.cmd run start        # Chạy bản production local qua 1 cổng duy nhất (phục vụ cả static + Socket.IO)
Test:      npm.cmd test             # Chạy Vitest
Test Cov:  npm.cmd test -- --coverage
Typecheck: npm.cmd run typecheck    # tsc --noEmit
```

## Project Structure

```text
d:\Project\web_board_game\
├── client/                       # Frontend React + Vite + Tailwind
│   ├── src/
│   │   ├── app/                  # Router/màn hình chính (Sảnh, Tạo/Vào phòng, Phòng chờ)
│   │   ├── components/           # UI dùng chung (Button, Modal, QRCard, Scoreboard, Toast)
│   │   ├── hooks/                # useSocket, useSession, useWakeLock
│   │   ├── games/                # Plugin UI từng game (lazy-loaded)
│   │   │   ├── registry.ts       # Danh sách game + dynamic import()
│   │   │   └── sam-loc/          # UI bàn Sâm Lốc (xem SPEC-game-sam-loc.md)
│   │   └── main.tsx
│   └── index.html
├── server/                       # Backend Node.js + Express + Socket.IO
│   ├── src/
│   │   ├── index.ts              # Khởi động HTTP/Socket.IO, bind 0.0.0.0, in LAN URL + QR
│   │   ├── rooms/                # RoomManager (tạo/vào phòng, reconnect, betMultiplier, scoreboard)
│   │   ├── games/                # Plugin engine từng game (server-authoritative)
│   │   │   ├── registry.ts       # Đăng ký engine theo gameId
│   │   │   └── sam-loc/          # Engine luật Sâm Lốc
│   │   └── utils/                # Lấy IPv4 LAN, sinh mã phòng & token
│   └── tests/                    # Test RoomManager, reconnect & zero-sum scoreboard
├── shared/                       # Hợp đồng TypeScript dùng chung
│   └── src/
│       ├── hub.ts                # RoomState, PlayerInfo, GameModule, ScoreLedger
│       └── games/                # Payload types riêng của từng game
├── docs/                         # Tài liệu intent & prompt
├── spec/                         # Bản đồ kiến trúc & đặc tả kỹ thuật
└── package.json                  # NPM Workspaces (shared, server, client)
```

## Code Style

Dùng TypeScript `strict: true`, đặt tên rõ nghĩa (`camelCase` cho biến/hàm, `PascalCase` cho type/component, `kebab-case` cho tên thư mục/file module). Thiết kế giao diện plugin nhỏ gọn, bất biến theo `gameId`:

```ts
export type GameId = 'sam-loc';

export interface PlayerInfo {
  id: string;
  nickname: string;
  seatIndex: number;
  connected: boolean;
  isHost: boolean;
  totalScore: number; // Điểm cộng dồn từ đầu phòng; ban đầu = 0; ∑ totalScore === 0
}

export interface RoomSettings {
  gameId: GameId;
  betMultiplier: number; // Hệ số điểm / mức cược (vd: 1, 2, 5, 10, 20, 50, 100)
}

export interface ScoreDeltaMap {
  [playerId: string]: number; // Bắt buộc: tổng mọi giá trị === 0
}

export interface GameEngine<TState = unknown, TPublicView = unknown, TAction = unknown> {
  readonly id: GameId;
  readonly minPlayers: number;
  readonly maxPlayers: number;
  createInitialState(players: PlayerInfo[], settings: RoomSettings, previousWinnerId?: string): TState;
  applyAction(
    state: TState,
    playerId: string,
    action: TAction,
    betMultiplier: number,
  ): {
    nextState: TState;
    scoreDeltas?: ScoreDeltaMap; // Phát sinh khi có chặt tức thì hoặc kết thúc ván
    roundFinished?: boolean;
    winnerId?: string;
    error?: string;
  };
  getPlayerView(state: TState, playerId: string): TPublicView; // Ẩn thông tin bí mật (bài đối thủ)
}
```

## Testing Strategy

- **Framework:** Vitest.
- **Vị trí test:** `server/tests/*.test.ts`.
- **Trọng tâm kiểm thử:**
  - Tạo phòng, giới hạn `minPlayers` / `maxPlayers`, chặn trùng mã phòng.
  - Tự kết nối lại (`reconnectToken`) giữ đúng `seatIndex` và `totalScore`, không tạo người chơi bóng ma.
  - Kiểm tra **chuyển tiếp chủ phòng (host transfer)** khi chủ phòng mất kết nối hoặc rời phòng.
  - Kiểm tra hàm cập nhật bảng điểm luôn **từ chối hoặc báo lỗi** nếu `∑ scoreDeltas !== 0`.
  - Mục tiêu coverage phần `server/src/rooms`: >= 85%.
- **Kiểm tra thực tế:** Mở tối thiểu 2–4 tab trình duyệt (hoặc điện thoại thật cùng Wi-Fi) để kiểm chứng luồng QR → nhập tên → tạo/vào phòng → tắt màn hình → mở lại.

## Boundaries

- **Always (Luôn làm):**
  - Validate toàn bộ dữ liệu từ client gửi lên server (type, độ dài nickname, `betMultiplier > 0`, quyền chủ phòng).
  - Bind server vào `0.0.0.0` và tự dò IPv4 LAN thật (bỏ qua loopback/virtual adapter nếu có) để in ra URL + QR truy cập từ điện thoại.
  - Giữ bất biến `∑ player.totalScore === 0` sau mọi lần áp dụng `scoreDeltas`.
  - Không gửi dữ liệu riêng tư của người chơi khác (như lá bài trên tay) xuống client qua Socket.IO.
  - Chạy `npm.cmd test` và `npm.cmd run build` trước khi chốt một mốc tính năng.
- **Ask first (Hỏi trước):**
  - Cài thêm dependency nặng (> 50KB gzip).
  - Đổi cấu trúc thư mục workspaces hoặc thêm database/lưu trữ đĩa cứng.
  - Thay đổi cấu hình mạng/firewall hoặc mở tunnel ra ngoài Internet.
- **Never (Không bao giờ làm):**
  - Hardcode địa chỉ IP LAN cố định trong code.
  - Lưu secret/token nhạy cảm vào Git.
  - Xóa hoặc bỏ qua (skip) test đang fail để build xanh giả.
  - Tin tưởng dữ liệu điểm hoặc lá bài do client tự tính và gửi lên.

## Success Criteria

### Chức năng
- [ ] Chạy `npm.cmd run start` (hoặc `npm.cmd run dev`) hiển thị URL LAN (`http://<IP>:PORT`) và mã QR ngay trên terminal lẫn trong giao diện tạo phòng.
- [ ] Điện thoại cùng Wi-Fi mở link/quét QR vào được trang chủ, nhập nickname (1–16 ký tự), tạo/vào phòng bằng mã phòng ngắn (4–6 ký tự) trong < 5 giây.
- [ ] Chủ phòng đổi được `betMultiplier` (preset nhanh + nhập số nguyên dương tùy ý) trước mỗi ván và mọi người trong phòng thấy cập nhật tức thì.
- [ ] Khi bắt đầu phòng, tất cả người chơi có `totalScore = 0`; bảng điểm tổng hiển thị rõ ai `+`, ai `-`, và dòng tổng kiểm tra luôn bằng `0`.
- [ ] Khóa màn hình / reload trang điện thoại và mở lại sẽ tự động khôi phục đúng chỗ ngồi trong **< 2 giây** sau khi kết nối lại.
- [ ] Đăng ký game qua `registry.ts` tách rõ `hub-core` khỏi `game-sam-loc`.

### Hiệu năng & Tối ưu web (đo bằng Chrome DevTools / Lighthouse / Vite build)
- [ ] **Bundle trang chủ (initial JS):** `< 150KB` (gzip), tách chunk riêng (`lazy` + `Suspense`) cho từng game trong `client/src/games/`.
- [ ] **LCP (Largest Contentful Paint) trên LAN:** `< 1.5s`.
- [ ] **INP (Interaction to Next Paint) trên mobile:** `< 100ms`.
- [ ] **CLS (Cumulative Layout Shift):** `< 0.05`.
- [ ] Nút bấm và vùng chạm tối thiểu `44×44px`, font nội dung tối thiểu `16px` để tránh iOS tự zoom khi nhập tên.
- [ ] Bật nén gzip/brotli khi phục vụ static production và cache hợp lý cho file JS/CSS có hash tên file.

## Out of Scope (Deferred)

- **Tài khoản / đăng nhập / avatar tải lên:** V1 không cần vì chỉ chơi local với bạn bè quen biết; chuyển sang V2 nếu đưa lên online công cộng.
- **Database bền vững (SQLite/PostgreSQL):** V1 lưu RAM cho gọn nhẹ; chấp nhận reset phòng khi tắt server local.
- **Khung chat / voice / sticker phức tạp:** Khi ngồi chơi chung hoặc gọi nhau đã đủ; để dành V2.
- **Deploy Internet / HTTPS công cộng:** V1 chạy 100% LAN theo đúng mục tiêu ban đầu.
- **Chế độ khán giả (Spectator):** V1 chỉ hỗ trợ người chơi ngồi ghế trong phòng.

## Open Questions

- **Cài đặt đã chốt:** Mức cược mặc định là `1`, preset hiển thị gọn dạng số nguyên dương (`1, 2, 5, 10, 20`) kèm ô nhập số nguyên dương tùy ý.
- **Mở rộng UX V1.1:** Hỗ trợ chủ phòng **thêm/xóa Bot** ngay trong phòng chờ để tự test 1 mình không cần nhiều máy (Bot không bao giờ giữ quyền host, phòng tự xóa khi người thật cuối cùng rời đi), và thẻ game có **ảnh minh họa `aspect-video`** tạo bằng công cụ sinh ảnh.
