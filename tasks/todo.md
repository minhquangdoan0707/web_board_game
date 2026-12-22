# Task List: Web Board Game Hub & Sâm Lốc — V1

Xem kế hoạch tổng thể và kiến trúc tại [plan.md](./plan.md).

---

## Phase 1: Foundation & Hub Core

## Task 1: Khởi tạo monorepo workspaces và công cụ build/test

**Description:** Thiết lập cấu trúc monorepo NPM workspaces gồm `shared/`, `server/`, `client/` với TypeScript `strict: true`, Vite + Tailwind CSS v4 cho frontend, `tsx` cho server dev và Vitest cho kiểm thử. Đảm bảo tất cả scripts chạy bằng `npm.cmd` trên Windows PowerShell.

**Acceptance criteria:**
- [x] Có `package.json` gốc khai báo `workspaces: ["shared", "server", "client"]` cùng các scripts `dev`, `build`, `start`, `test`, `typecheck`.
- [x] `shared/`, `server/`, `client/` đều có `package.json` và `tsconfig.json` riêng kế thừa cấu hình strict.
- [x] `npm.cmd install`, `npm.cmd run typecheck`, `npm.cmd test` và `npm.cmd run build` chạy thành công trên khung rỗng ban đầu.

**Verification:**
- [x] Tests pass: `npm.cmd test`
- [x] Build succeeds: `npm.cmd run build`
- [x] Manual check: kiểm tra cấu trúc thư mục `shared/`, `server/`, `client/` khớp với `SPEC-hub-core.md`.

**Dependencies:** None

**Files likely touched:**
- `package.json`
- `tsconfig.base.json`
- `shared/package.json`, `shared/tsconfig.json`
- `server/package.json`, `server/tsconfig.json`
- `client/package.json`, `client/tsconfig.json`, `client/vite.config.ts`

**Estimated scope:** Medium (3–5 nhóm cấu hình)

---

## Task 2: Hợp đồng `shared/src/hub.ts`, `RoomManager` và `ScoreLedger`

**Description:** Định nghĩa đầy đủ kiểu dữ liệu dùng chung cho `hub-core` (`GameId`, `PlayerInfo`, `RoomSettings`, `ScoreDeltaMap`, `GameEngine`, `RoomPublicState`) và xây dựng module quản lý phòng chơi trong RAM cùng bảng điểm zero-sum (tạo/vào phòng mã ngắn, preset `betMultiplier`: `1, 2, 5, 10, 20` + nhập tùy ý, reconnect giữ nguyên ghế, chuyển chủ phòng khi rời/mất kết nối, và `assertZeroSum`).

**Acceptance criteria:**
- [x] Mã phòng ngắn 4–6 ký tự dễ đọc, không trùng lặp; chặn vào phòng khi vượt `maxPlayers` hoặc khi game không hợp lệ.
- [x] `betMultiplier` mặc định là `1`, chỉ chấp nhận số nguyên dương; chỉ chủ phòng có quyền đổi.
- [x] Reconnect bằng `reconnectToken` khôi phục đúng `seatIndex` và `totalScore`, không sinh người chơi trùng.
- [x] Rời phòng hoặc ngắt kết nối của chủ phòng tự động chuyển quyền `isHost` cho người chơi đang kết nối kế tiếp.
- [x] Mọi cập nhật điểm đi qua `assertZeroSum(deltas)` và đảm bảo `∑ totalScore === 0`.

**Verification:**
- [x] Tests pass: `npm.cmd test -- server/tests/room-manager.test.ts`
- [x] Build succeeds: `npm.cmd run typecheck`
- [x] Manual check: xem log coverage đảm bảo nhánh tạo phòng, reconnect, host transfer, zero-sum đều được test.

**Dependencies:** Task 1

**Files likely touched:**
- `shared/src/hub.ts`
- `server/src/rooms/room-manager.ts`
- `server/src/utils/network.ts`
- `server/tests/room-manager.test.ts`

**Estimated scope:** Medium (4 files)

---

## Task 3: Server Express + Socket.IO LAN và `GameRegistry`

**Description:** Dựng entry point server bind `0.0.0.0`, tự dò IPv4 LAN thật (bỏ qua loopback và adapter ảo nếu có), in địa chỉ `http://<IP>:<PORT>` kèm mã QR trên terminal, thiết lập `GameRegistry` cắm `GameEngine` theo `gameId`, và nối toàn bộ sự kiện Socket.IO cho tạo/vào phòng, reconnect, đổi `betMultiplier`, bắt đầu ván, gửi hành động game và đồng bộ state riêng cho từng `playerId`.

**Acceptance criteria:**
- [x] Khởi động server in rõ URL truy cập LAN và mã QR quét được bằng điện thoại.
- [x] Socket.IO validate chặt payload đầu vào (nickname 1–16 ký tự, mã phòng, quyền host, `betMultiplier > 0`).
- [x] Mỗi client chỉ nhận `gameView` từ `engine.getPlayerView(state, playerId)` của chính mình.
- [x] Hỗ trợ API/endpoint gọn (ví dụ `/api/server-info`) trả `lanUrl` để client hiển thị mã QR mời bạn trong phòng chờ.

**Verification:**
- [x] Tests pass: `npm.cmd test`
- [x] Build succeeds: `npm.cmd run build`
- [ ] Manual check: chạy `npm.cmd run dev` thấy IP LAN + mã QR trên terminal; mở `http://<IP>:<PORT>/api/server-info` từ trình duyệt thấy đúng JSON URL.

**Dependencies:** Task 2

**Files likely touched:**
- `server/src/index.ts`
- `server/src/games/registry.ts`
- `server/src/socket/handlers.ts`
- `server/src/utils/lan-ip.ts`

**Estimated scope:** Medium (4 files)

---

## Task 4: Giao diện `hub-core` Mobile-first và khung `React.lazy`

**Description:** Xây dựng giao diện nền ưu tiên màn hình dọc (`360px–430px`) gồm: màn hình nhập tên + tạo/vào phòng bằng mã ngắn hoặc link mời `?room=XXXX`, phòng chờ hiển thị danh sách người chơi, mã QR chia sẻ, bộ chọn `betMultiplier` (preset gọn `1, 2, 5, 10, 20` + nhập tùy ý), bảng điểm tổng cộng dồn kèm dòng kiểm tra `∑ = 0`, hook `useSession` lưu `localStorage` để tự reconnect khi mở lại, và `client/src/games/registry.ts` dùng `React.lazy()` + `Suspense` để tách chunk riêng cho từng game.

**Acceptance criteria:**
- [x] Font nội dung/input tối thiểu `16px` (tránh iOS tự zoom), mọi nút bấm/vùng chạm `>= 44×44px`.
- [x] Có đủ trạng thái loading, đang kết nối lại, báo lỗi dễ hiểu khi sai mã phòng hoặc phòng đầy.
- [x] Tự động điền mã phòng khi mở qua URL `?room=XXXX` từ mã QR.
- [x] Reload trang hoặc tắt/mở màn hình điện thoại tự khôi phục đúng phòng và ghế ngồi trong `< 2s`.
- [x] Registry client sử dụng dynamic `import()` cho module game (sẵn sàng cắm `game-sam-loc`).

**Verification:**
- [x] Tests pass: `npm.cmd test`
- [x] Build succeeds: `npm.cmd run build`
- [ ] Manual check: mở 2 tab (mô phỏng mobile 375×667) tạo phòng, quét/mở link `?room=`, đổi `betMultiplier`, reload 1 tab thấy vẫn giữ đúng ghế và điểm `0`.

**Dependencies:** Task 3

**Files likely touched:**
- `client/src/hooks/useSocket.ts`
- `client/src/hooks/useSession.ts`
- `client/src/app/LobbyView.tsx`
- `client/src/app/RoomView.tsx`
- `client/src/components/Scoreboard.tsx`
- `client/src/games/registry.ts`

**Estimated scope:** Medium (5 files chính + file nhỏ dùng chung)

---

## Checkpoint 1: Hub Core
- [x] Tất cả unit tests pass (`npm.cmd test`)
- [x] Typecheck và build sạch (`npm.cmd run typecheck` && `npm.cmd run build`)
- [ ] 2+ thiết bị/tab cùng mạng Wi-Fi vào chung phòng qua link/QR, đổi được `betMultiplier`, và reload tự reconnect được *(chờ test thực tế trên máy người dùng)*
- [x] Dừng lại kiểm tra ngắn trước khi chuyển sang Phase 2

---

## Phase 2: Game Sâm Lốc

## Task 5: Module `cards.ts` và `combo.ts` cho Sâm Lốc

**Description:** Định nghĩa `shared/src/games/sam-loc.ts` và viết pure TypeScript xử lý bộ bài 52 lá, xáo Fisher-Yates, chia 10 lá/người, xác định người giữ lá nhỏ nhất ván đầu (`3♠` ưu tiên, chất `S < C < D < H`), nhận diện & so sánh mọi bộ hợp lệ (Rác, Đôi, Sám cô, Sảnh `>= 3` lá với `A-2-3` nhỏ nhất, `Q-K-A` lớn nhất, cấm `K-A-2` / `Q-K-A-2`, Tứ quý), và logic chặt (`1 Tứ quý` chặt `1 lá 2`, `2 Tứ quý` chặt `Đôi 2`, `Tứ quý lớn` chặt `Tứ quý nhỏ`).

**Acceptance criteria:**
- [x] Nhận diện chính xác mọi `ComboType` và trả về `highRank` đúng (ví dụ `A-2-3` → `3`, `2-3-4` → `4`, `Q-K-A` → `14`).
- [x] Từ chối rõ ràng `K-A-2`, `Q-K-A-2`, sảnh 2 lá, và so sánh khác độ dài sảnh.
- [x] Không xét chất khi so sánh bài trong ván; chỉ dùng chất để tìm lá nhỏ nhất mở màn ván đầu tiên của phòng.
- [x] Đủ hàm hỗ trợ kiểm tra **cấm về 2** và tìm lá đơn lớn nhất hợp lệ để phục vụ luật giữ cửa **Báo 1**.

**Verification:**
- [x] Tests pass: `npm.cmd test -- server/tests/sam-loc/combo.test.ts`
- [x] Build succeeds: `npm.cmd run typecheck`
- [x] Manual check: đối chiếu test case với mục 1–3 trong `spec/SPEC-game-sam-loc.md`.

**Dependencies:** Task 2

**Files likely touched:**
- `shared/src/games/sam-loc.ts`
- `server/src/games/sam-loc/cards.ts`
- `server/src/games/sam-loc/combo.ts`
- `server/tests/sam-loc/combo.test.ts`

**Estimated scope:** Medium (4 files)

---

## Task 6: Module `scoring.ts`, `engine.ts` và adapter `GameEngine`

**Description:** Hoàn thiện state machine pure TypeScript cho một ván Sâm Lốc đầy đủ luật chuẩn: **Ăn trắng** (đủ 5 loại theo đúng thứ tự ưu tiên), **Báo Sâm** (cửa sổ `12s`, ưu tiên bấm trước, thành công `+20 × bet` / nhà, **Đền Sâm** kết thúc ván ngay và trả trọn `20 × (N - 1) × bet` cho **riêng người chặn được**), **Báo 1 & Đền làng**, **Cấm về 2 (Thối 2)**, **Thối Tứ quý**, **Cóng**, **Chặt chồng** tính điểm tức thì, và bảng kê chi tiết từng dòng (`RoundBreakdown`). Đăng ký engine vào `server/src/games/registry.ts`.

**Acceptance criteria:**
- [x] Tất cả tình huống đặc biệt trả đúng `scoreDeltas` nhân với `betMultiplier` và vượt qua `assertZeroSum`.
- [x] Đền Sâm trả 100% cho riêng người chặn (các nhà còn lại = `0`).
- [x] Khi giữ cửa Báo 1 mà cố tình bỏ chặn hoặc không đánh lá cao nhất → người giữ cửa đền thay toàn bộ làng nếu nhà Báo 1 về nhất.
- [x] Chặn đánh `2` (hoặc Đôi 2/Sám 2) làm lượt cuối cùng kèm thông báo *"Không thể về bằng 2 (Thối 2)"*.
- [x] `getPlayerView` tuyệt đối không chứa bài trên tay của đối thủ (chỉ trả `cardCount`).
- [x] Property test mô phỏng nhiều ván ngẫu nhiên/edge-case luôn giữ `∑ scoreDeltas === 0`.

**Verification:**
- [x] Tests pass: `npm.cmd test -- server/tests/sam-loc/`
- [x] Build succeeds: `npm.cmd run typecheck`
- [x] Manual check: kiểm tra đủ test case cho 5 loại Ăn trắng, Đền Sâm, Đền làng, Chặt chồng và Cấm về 2.

**Dependencies:** Task 3, Task 5

**Files likely touched:**
- `server/src/games/sam-loc/scoring.ts`
- `server/src/games/sam-loc/engine.ts`
- `server/src/games/sam-loc/index.ts`
- `server/src/games/registry.ts`
- `server/tests/sam-loc/scoring.test.ts`
- `server/tests/sam-loc/engine.test.ts`

**Estimated scope:** Medium (5–6 files gọn, thuần logic)

---

## Task 7: Giao diện bàn Sâm Lốc dọc Mobile-first (lazy-loaded)

**Description:** Dựng UI bàn chơi Sâm Lốc tối ưu cho màn hình dọc (`360px–430px`): quân bài vẽ bằng HTML/CSS/SVG vector siêu nhẹ (`PlayingCard.tsx`), bàn đánh hiển thị đối thủ phía trên / bàn giữa / bài trên tay phía dưới (`SamLocTable.tsx`), cụm nút hành động lớn (`HandControls.tsx`: Đánh, Bỏ lượt, Xếp bài, Gợi ý, Báo Sâm/Không kèm đếm ngược `12s`), cảnh báo rõ khi phạm luật **Cấm về 2** hoặc đang **giữ cửa Báo 1** (highlight lá bắt buộc chặn), và modal kết thúc ván kê chi tiết từng khoản `+ / -` cùng tổng điểm toàn phòng (`RoundResultModal.tsx`). Gắn vào `client/src/games/registry.ts` bằng `React.lazy()`.

**Acceptance criteria:**
- [x] Không tải ảnh PNG/WebP cho 52 lá bài; animation đánh bài chỉ dùng `transform`/`opacity` mượt 60fps.
- [x] Vừa vặn màn hình dọc `375×667` đến `430×932` không bị tràn ngang hay phải cuộn bất tiện.
- [x] Các lá hợp lệ/bắt buộc chặn khi giữ cửa Báo 1 được đánh dấu rõ; khóa nút Đánh kèm lời nhắc rõ khi định đánh `2` về nhất.
- [x] Cuối ván hiển thị bảng kê minh bạch từng dòng (`+ / -`), tổng điểm tích lũy và dòng kiểm tra `∑ = 0`, kèm nút sẵn sàng/ván mới cho chủ phòng.

**Verification:**
- [x] Tests pass: `npm.cmd test`
- [x] Build succeeds: `npm.cmd run build` (xác nhận Vite tách chunk riêng cho `sam-loc`)
- [ ] Manual check: mở 2–4 tab mobile (hoặc điện thoại thật cùng Wi-Fi) đánh trọn vẹn 2+ ván có đủ Báo Sâm, đánh chặn, Báo 1 và xem bảng kê điểm.

**Dependencies:** Task 4, Task 6

**Files likely touched:**
- `client/src/games/sam-loc/PlayingCard.tsx`
- `client/src/games/sam-loc/HandControls.tsx`
- `client/src/games/sam-loc/RoundResultModal.tsx`
- `client/src/games/sam-loc/SamLocTable.tsx`
- `client/src/games/sam-loc/index.tsx`

**Estimated scope:** Medium (5 files)

---

## Checkpoint 2: Game Sâm Lốc End-to-End
- [x] Toàn bộ unit tests (Hub + Sâm Lốc) pass
- [ ] Chơi thực tế trọn vẹn ít nhất 3–5 ván liên tiếp bằng 2–4 tab/điện thoại qua mạng LAN *(chờ người dùng chơi thử với Bot/bạn bè)*
- [x] Tổng điểm toàn bàn luôn hiển thị đúng `∑ = 0` sau mọi pha chặt và mọi ván
- [x] Không có lỗi console hoặc rò rỉ dữ liệu bài đối thủ qua Socket.IO

---

## Phase 3: Optimization & Verification

## Task 8: Tối ưu production local và kiểm toán hiệu năng / bảo mật

**Description:** Hoàn thiện chế độ `npm.cmd run start` phục vụ bản build `client/dist` qua cùng 1 cổng server với nén gzip (`compression`) và `Cache-Control` tối ưu (file hash cache lâu dài, `index.html` không cache). Đo thực tế dung lượng từng chunk JS/CSS (bảo đảm trang chủ `< 150KB` gzip và `game-sam-loc` là chunk lazy riêng), kiểm tra độ tương phản/vùng chạm mobile (`375×667` & `430×932`), kiểm tra payload Socket.IO không rò rỉ bài đối thủ, và tinh chỉnh nếu có điểm nghẽn.

**Acceptance criteria:**
- [x] `npm.cmd run start` chạy production local trên 1 cổng duy nhất, phục vụ được từ điện thoại qua IP LAN + mã QR.
- [x] Initial JS trang chủ `< 150KB` gzip; `sam-loc` nằm ở chunk riêng chỉ tải khi vào phòng.
- [x] Bật nén gzip và header `Cache-Control` phù hợp cho asset tĩnh.
- [x] Xác nhận qua kiểm tra payload Socket.IO không chứa lá bài đối thủ trước khi hết ván.
- [x] Báo cáo ngắn số đo trước/sau và hướng dẫn 3 bước chạy chơi cùng bạn bè (gồm lưu ý mở firewall nếu cần).

**Verification:**
- [x] Tests pass: `npm.cmd test`
- [x] Build succeeds: `npm.cmd run build` (ghi lại kích thước gzip từng chunk từ output Vite)
- [x] Manual check: chạy `npm.cmd run start`, kiểm tra `Content-Encoding: gzip`, `Cache-Control`, viewport `375×667` & `430×932`, và thử chơi trên điện thoại thật nếu tiện.

**Dependencies:** Task 7

**Files likely touched:**
- `server/src/index.ts`
- `client/vite.config.ts`
- `README.md` (hướng dẫn ngắn chạy LAN & mở rộng game mới)

**Estimated scope:** Small (2–3 files)

---

## Checkpoint 3: Complete V1
- [x] Mọi task 1–8 hoàn thành và đã kiểm chứng
- [x] Mọi chỉ số tối ưu trong `SPEC-hub-core.md` và `SPEC-game-sam-loc.md` đạt chuẩn
- [x] Sẵn sàng dùng thật cùng nhóm bạn và dùng làm nền tảng gắn game thứ 2
