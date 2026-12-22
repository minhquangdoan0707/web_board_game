# Spec: Game Sâm Lốc — V1

## Objective

Xây dựng module game **Sâm Lốc chuẩn miền Bắc** (2–4 người chơi, chạy server-authoritative trên nền `hub-core`) kèm giao diện bàn đánh bài **mobile-first (màn hình dọc, cầm 1 tay thoải mái)**. Trọng tâm của bản V1 là **đúng luật tuyệt đối**, **tính điểm zero-sum minh bạch (`∑ scores === 0`)** có bảng kê chi tiết cuối ván, và **thao tác mượt, khó bấm nhầm** trên màn hình điện thoại.

## Luật chơi Sâm Lốc chuẩn (V1)

### 1. Bộ bài, thứ tự & chia bài
- Bộ bài Tây **52 lá**, mỗi người chơi được chia **10 lá**.
- Số người chơi: **2–4 người** (chuẩn nhất 4 người).
- **Không phân biệt chất** khi so sánh lớn nhỏ. Thứ tự giá trị lá bài tăng dần:
  `3 < 4 < 5 < 6 < 7 < 8 < 9 < 10 < J < Q < K < A < 2`.
- *Ngoại lệ duy nhất dùng chất:* Xác định người đi trước ở **ván đầu tiên của phòng** — ai giữ lá nhỏ nhất bàn đi trước (ưu tiên `3♠` nếu có, nếu không ai giữ `3♠` thì so theo thứ tự lá nhỏ nhất hiện có: `Bích < Nhép < Rô < Cơ`).

### 2. Các bộ bài hợp lệ
- **Rác (Single):** 1 lá lẻ.
- **Đôi (Pair):** 2 lá cùng giá trị.
- **Sám cô (Triple):** 3 lá cùng giá trị.
- **Sảnh (Straight):** Từ **3 lá liên tiếp trở lên**.
  - Sảnh nhỏ nhất: `A-2-3` (rồi `2-3-4`, `3-4-5`, ...).
  - Sảnh lớn nhất: `Q-K-A` (hoặc dây dài kết thúc bằng `A`).
  - **Không hợp lệ:** `K-A-2` hoặc sảnh vòng qua `A-2` không bắt đầu từ `A` (ví dụ `Q-K-A-2`).
  - Chặn sảnh yêu cầu **cùng độ dài** và lá cao nhất lớn hơn.
- **Tứ quý (Four of a kind):** 4 lá cùng giá trị.

### 3. Luật chặt
- **1 Tứ quý** chặt được **1 lá 2**.
- **2 Tứ quý** chặt được **Đôi 2** (chỉ áp dụng khi một người giữ đủ 2 Tứ quý đánh cùng lúc).
- **Tứ quý lớn** chặt được **Tứ quý nhỏ**.
- **Chặt chồng:** Tiền chặt cộng dồn ngay trong ván; nếu A đánh 2 → B chặt Tứ quý → C chặt Tứ quý lớn hơn, thì **B** (người bị chặt cuối cùng) phải trả tiền chặt dồn (`15 × số lần chặt × bet`) cho **C** (A thoát bị chặt).
- *Lưu ý kỹ thuật:* Điểm chặt cộng/trừ **ngay khi nước chặt hoàn tất** (khi kết thúc vòng chặt), luôn đảm bảo `∑ scoreDeltas === 0`.

### 4. Thứ tự đi trước
- **Ván đầu tiên của phòng:** Người giữ lá nhỏ nhất trên bàn đánh trước (và bắt buộc phải có mặt lá nhỏ nhất đó trong lượt đánh đầu tiên).
- **Từ ván 2 trở đi:** Người **thắng ván trước** đánh trước (trừ trường hợp có người **Báo Sâm** thành công giành quyền đi trước).

### 5. Ăn trắng (tự động kiểm tra ngay sau khi chia bài)
Nếu có người sở hữu một trong các bộ bài sau, ván kết thúc ngay lập tức không cần đánh. Thứ tự ưu tiên khi nhiều người cùng ăn trắng:
1. **Tứ quý 2**
2. **Sảnh rồng** (10 lá liên tiếp)
3. **Đồng màu** (10 lá cùng đỏ `♥♦` hoặc cùng đen `♠♣`)
4. **3 Sám cô**
5. **5 Đôi**

### 6. Báo Sâm (Xin làng) & Đền Sâm
- Ngay sau khi chia bài (nếu không ai Ăn trắng), bàn mở cửa sổ **Báo Sâm trong 10–15 giây** (mặc định `12s`, có đếm ngược trên màn hình).
- Mọi người chọn **"Báo Sâm"** hoặc **"Không"** (nếu tất cả bấm "Không", vào ván ngay lập tức không cần chờ hết giờ).
- Nếu nhiều người cùng Báo Sâm: ưu tiên người bấm Báo Sâm **trước** (hoặc người có quyền đi trước ván đó nếu server nhận đồng thời).
- **Diễn biến:** Người Báo Sâm được đi trước và phải đánh hết 10 lá liên tiếp mà **không ai chặn được bất kỳ lượt nào** (vẫn tuân thủ luật cấm về 2).
- **Báo Sâm thành công:** Thắng toàn bộ làng, nhận **`+20 × bet`** từ mỗi người chơi còn lại.
- **Báo Sâm thất bại (Đền Sâm — chuẩn luật online miền Bắc):** Ván kết thúc **ngay lập tức** khi có người chặn được một lượt của người Báo Sâm. Người Báo Sâm phải đền toàn bộ **`20 × (N - 1) × bet` trả thẳng 100% cho RIÊNG người chặn được** (với `N` là số người trong bàn; các người chơi khác không mất và không được điểm: `0`).

### 7. Báo 1 & Đền làng (Giữ cửa)
- Khi một người đánh xong và trên tay chỉ còn **đúng 1 lá**, hệ thống **tự động bật cờ "Báo 1"** (hiển thị rõ biểu tượng cảnh báo + rung/âm nhẹ tùy chọn cho cả bàn).
- **Trách nhiệm giữ cửa:** Người chơi ngồi **ngay trước** người Báo 1 (theo chiều đánh) khi đến lượt chặn lá lẻ trước người Báo 1 **bắt buộc phải đánh lá lớn nhất trên tay** nếu có lá chặn được.
- Server tự động kiểm tra: nếu người giữ cửa bỏ qua hoặc đánh lá nhỏ hơn lá lớn nhất (dù có thể chặn lớn hơn), và ngay lượt sau người Báo 1 về nhất thành công → người giữ cửa phạm lỗi **Đền làng**, phải **trả thay toàn bộ điểm thua (lá còn lại + thối) của tất cả nhà thua khác** cho người về nhất.
- *Gợi ý UX mobile:* Trên màn hình người giữ cửa, UI tự động đánh dấu rõ lá bắt buộc phải chặn để bạn bè không bị đền làng do bấm nhầm.

### 8. Cấm về 2 (Thối 2)
- Luật Sâm Lốc **nghiêm cấm** đánh lá `2` (hoặc Đôi 2, Sám 2) làm lượt cuối cùng để về nhất. *(Ngoại lệ duy nhất: **Tứ quý 2** lúc mới chia bài → tính là **Ăn trắng**).*
- **Xử lý theo chuẩn game online:**
  - Nếu người chơi chọn toàn lá `2` làm lượt đánh hết bài, server từ chối và UI khóa nút **Đánh** kèm cảnh báo rõ: **"Không thể về bằng 2 (Thối 2)"**.
  - Nếu trên tay người chơi **chỉ còn duy nhất lá `2` (hoặc đôi/sám 2)**, người chơi buộc phải **Bỏ lượt** chờ người khác về nhất, và khi kết thúc ván sẽ bị phạt **Thối 2** (`5 × bet / con 2`).

## Bảng tính điểm Zero-Sum (`∑ scores === 0`)

- Khi tạo phòng, mọi người chơi bắt đầu ở mức **`0` điểm**.
- Chủ phòng chọn hệ số điểm / mức cược **`bet`** (`betMultiplier > 0`). Mọi biến động điểm đều nhân với `bet`.
- **Bất biến bắt buộc (Invariant):** Sau mỗi lần chặt tức thì và sau mỗi ván kết thúc, **`∑ playerScoreDelta === 0`** và **`∑ roomTotalScore === 0`**.

| Tình huống | Người trả | Người nhận | Công thức (nhân với `bet`) | Ghi chú |
|---|---|---|---|---|
| **Thắng thường** | Từng nhà thua | Người về nhất | `số lá còn lại × bet` | + cộng thêm phạt thối (nếu có) |
| **Thối 2** | Nhà còn giữ `2` khi hết ván | Người về nhất | `5 × số lá 2 × bet` | Áp dụng cả cho nhà bị Cóng |
| **Thối Tứ quý** | Nhà còn giữ Tứ quý khi hết ván | Người về nhất | `10 × số Tứ quý × bet` | Áp dụng cả cho nhà bị Cóng |
| **Thua Cóng** | Nhà chưa đánh ra lá nào | Người về nhất | `15 × bet` | + cộng thêm Thối 2 / Thối Tứ quý (nếu có) |
| **Chặt 2 / Chặt Tứ quý** | Người bị chặt cuối cùng | Người chặt thắng | `15 × số lần chặt × bet` | Tính ngay trong ván; chặt chồng dồn về người cuối |
| **Ăn trắng** | Từng nhà thua | Người ăn trắng | `20 × bet` / mỗi nhà | Không tính thêm thối/cóng |
| **Báo Sâm thành công** | Từng nhà thua | Người báo Sâm | `20 × bet` / mỗi nhà | Không tính thêm thối/cóng |
| **Đền Sâm (bị chặn)** | Người báo Sâm | **Riêng người chặn được** | `20 × (N - 1) × bet` | Các nhà khác trong bàn = `0` |
| **Đền làng (bỏ chặn Báo 1)** | Người giữ cửa vi phạm | Người về nhất | Tổng (số lá + thối) của mọi nhà thua | Các nhà thua còn lại = `0` |

## Tech Stack & Dependencies

Kế thừa toàn bộ stack của `SPEC-hub-core.md`:
- Engine luật chơi: TypeScript thuần (không phụ thuộc React/Socket/DOM) đặt tại `server/src/games/sam-loc/` — cực dễ unit test.
- Giao diện: React + Tailwind CSS đặt tại `client/src/games/sam-loc/` — được **lazy-load** qua `React.lazy()`.
- **Tối ưu hình ảnh quân bài:** Vẽ quân bài bằng **HTML/CSS/SVG vector gọn nhẹ** (không tải 52 file ảnh PNG/WebP nặng) để mở bàn tức thì trên Wi-Fi yếu và giữ animation mượt 60fps.

## Project Structure

```text
shared/src/games/sam-loc.ts          # Types: Card, Combo, SamLocAction, SamLocPlayerView, RoundBreakdown
server/src/games/sam-loc/
├── cards.ts                         # Tạo bộ 52 lá, xáo bài Fisher-Yates, chia 10 lá
├── combo.ts                         # Phân tích & so sánh bộ bài (Rác/Đôi/Sám/Sảnh/Tứ quý)
├── scoring.ts                       # Tính điểm zero-sum + assertZeroSum()
├── engine.ts                        # State machine hoàn chỉnh của 1 ván Sâm Lốc
└── index.ts                         # Adapter triển khai interface GameEngine từ hub-core
server/tests/sam-loc/
├── combo.test.ts                    # Test mọi trường hợp sảnh A-2-3, Q-K-A, cấm K-A-2, chặt 2
├── scoring.test.ts                  # Test mọi công thức điểm & invariant ∑ scores === 0
└── engine.test.ts                   # Test luồng đầy đủ: ăn trắng, báo sâm, đền sâm, báo 1, cấm về 2
client/src/games/sam-loc/
├── index.tsx                        # Entry point được lazy-load
├── SamLocTable.tsx                  # Bố cục bàn dọc mobile-first (đối thủ trên, bàn giữa, tay dưới)
├── PlayingCard.tsx                  # Component quân bài SVG/DOM siêu nhẹ
├── HandControls.tsx                 # Thanh nút hành động (Đánh / Bỏ lượt / Xếp bài / Báo Sâm)
└── RoundResultModal.tsx             # Bảng kê chi tiết từng khoản + / - của ván và tổng điểm
```

## Code Style

Logic luật chơi viết dạng **pure function** (không mutate state cũ), trả về lỗi tiếng Việt dễ hiểu cho người chơi:

```ts
export type Suit = 'S' | 'C' | 'D' | 'H'; // Bích < Nhép < Rô < Cơ
export type Rank = 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15; // 11=J,12=Q,13=K,14=A,15=2

export interface Card {
  readonly suit: Suit;
  readonly rank: Rank;
}

export type ComboType = 'single' | 'pair' | 'triple' | 'straight' | 'four_of_a_kind';

export interface Combo {
  readonly type: ComboType;
  readonly cards: readonly Card[];
  readonly highRank: Rank; // Giá trị đại diện để so sánh (vd: A-2-3 có highRank = 3)
  readonly length: number;
}

export function assertZeroSum(deltas: Record<string, number>): void {
  const sum = Object.values(deltas).reduce((acc, v) => acc + v, 0);
  if (sum !== 0) {
    throw new Error(`Vi phạm bất biến zero-sum: tổng điểm = ${sum}`);
  }
}
```

## Testing Strategy

- **Unit tests (bắt buộc 100% logic luật):**
  - Sảnh hợp lệ: `A-2-3`, `2-3-4`, `Q-K-A`, `3-4-5-6-7`.
  - Sảnh không hợp lệ: `K-A-2`, `Q-K-A-2`, `2-3` (thiếu lá).
  - So sánh cùng loại: không xét chất; sảnh khác độ dài không chặn được nhau.
  - Chặt: 1 Tứ quý chặt 1 lá 2; 2 Tứ quý chặt đôi 2; Tứ quý lớn chặt Tứ quý nhỏ; chặt chồng dồn tiền về người bị chặt cuối.
  - Ăn trắng: đủ 5 loại và đúng thứ tự ưu tiên khi 2 nhà cùng ăn trắng.
  - Báo Sâm & Đền Sâm: kiểm tra Đền Sâm trả 100% `20 * (N - 1) * bet` cho riêng người chặn, các nhà còn lại `0`.
  - Báo 1 & Đền làng: bỏ chặn hoặc đánh không phải lá cao nhất khi giữ cửa → đền thay cả làng.
  - Cấm về 2: không cho đánh `2` (hoặc đôi/sám 2) ở lượt cuối cùng.
  - **Zero-sum property test:** Mô phỏng hàng chục ván ngẫu nhiên/edge-case và assert `assertZeroSum(deltas)` sau mọi nước chặt và mọi kết quả ván.

## Landscape UX & Tối ưu

- **Bố cục màn hình ngang 4 hướng (Đông – Tây – Nam – Bắc):**
  - Người chơi hiện tại luôn ngồi ở hướng **Nam** (phía dưới); đối thủ xếp lần lượt ở **Đông** (phải), **Bắc** (trên), **Tây** (trái) tùy số người trong bàn (`2` người: Nam–Bắc; `3` người: Nam–Đông–Tây; `4` người: đủ Đông–Tây–Nam–Bắc).
  - Chính giữa: Bàn nỉ xanh ngọc hiển thị bài vừa đánh và thông báo sự kiện (*"Tứ quý chặt 2!"*, *"Báo Sâm!"*).
  - Phía dưới: Bài trên tay dàn ngang thoải mái (tối đa 10 lá) + thanh nút hành động 1 dòng gọn gàng (`Xếp bài`, `Bỏ chọn`, `Bỏ lượt`, `Đánh`, hoặc `Báo Sâm!` / `Không báo` kèm đếm ngược `12s`).
  - **Cố định thứ tự layer (z-index) quân bài:** Mỗi lá bài giữ nguyên stacking order theo vị trí trái → phải (`zIndex: index`) kể cả khi đang được chọn, giúp lá được chọn nhô lên rõ ràng nhưng **không bao giờ che khuất lá bài kế bên**.
- **Hỗ trợ chống bấm nhầm:**
  - Vùng chạm đủ lớn (`>= 44px`).
  - **Tự động highlight viền vàng** lá bắt buộc đánh mở màn ván 1 hoặc giữ cửa **Báo 1**, và cảnh báo rõ nếu vi phạm **Cấm về 2**.
  - Không làm giật bố cục (dùng `transform` / `opacity` GPU-composited cho animation đánh bài để đạt 60fps trên điện thoại tầm trung).
- **Minh bạch điểm số:**
  - Cuối ván hiện bảng kê chi tiết từng dòng (ví dụ: *Về nhất +24, Thối 2 -5, Bị chặt -15...*) và tổng điểm cộng dồn toàn phòng kèm dòng tổng kiểm tra `∑ = 0`.

## Boundaries

- **Always (Luôn làm):**
  - Giữ engine Sâm Lốc là pure TypeScript ở `server/src/games/sam-loc/`, không dính UI.
  - Kiểm tra mọi nước đánh ở server; không bao giờ tin tính hợp lệ từ client.
  - Ẩn danh sách bài trên tay của đối thủ trong `getPlayerView` (chỉ trả `cardCount`).
  - Chạy `assertZeroSum` trước khi trả bất kỳ `scoreDeltas` nào.
- **Ask first (Hỏi trước):**
  - Thay đổi hệ số phạt chuẩn (`20 / 15 / 10 / 5`).
  - Thêm hiệu ứng âm thanh nặng hoặc ảnh PNG/SVG lớn cho lá bài.
  - Thêm tùy chọn biến thể luật mới (ví dụ: cho phép đánh 2 cuối hoặc đổi cách chia Đền Sâm).
- **Never (Không bao giờ làm):**
  - Gửi bài của người này xuống thiết bị của người khác khi ván chưa kết thúc.
  - Cho phép dùng `2` (hoặc bộ 2) đánh kết thúc ván.
  - Để xảy ra trường hợp `∑ scoreDeltas !== 0`.

## Success Criteria

- [ ] 2–4 điện thoại chơi trọn vẹn ít nhất 5 ván Sâm Lốc liên tiếp không lỗi, không lệch bài, không treo lượt.
- [ ] Mọi trường hợp đặc biệt (`Ăn trắng`, `Báo Sâm`, `Đền Sâm trả riêng người chặn`, `Báo 1 & Đền làng`, `Cấm về 2`, `Thối 2`, `Thối Tứ quý`, `Cóng`, `Chặt chồng`) đều có unit test pass.
- [ ] Sau mọi nước chặt và mọi ván kết thúc, tổng điểm toàn bàn **luôn bằng đúng `0`**.
- [ ] Giao diện đọc rõ và thao tác được bằng 1 tay trên màn hình dọc `375×667` (iPhone SE) đến `430×932` (điện thoại màn lớn) mà không phải cuộn ngang/dọc bất tiện.
- [ ] Chunk JS của `game-sam-loc` được lazy-load riêng khi vào phòng Sâm Lốc (không nằm trong bundle trang chủ).

## Out of Scope (Deferred)

- **Chơi với Bot/AI:** V1 chỉ dành cho người chơi thật trong phòng local.
- **Cài đặt bật/tắt từng biến thể luật riêng (House Rules toggles):** V1 dùng 1 bộ luật chuẩn miền Bắc đã chốt; có thể mở thêm ở V2 nếu nhóm muốn tùy biến.
- **Lịch sử replay từng nước đánh của các ván cũ:** V1 chỉ giữ bảng kê chi tiết ván vừa xong và điểm tổng cộng dồn.
- **Hiệu ứng âm thanh phức tạp / nhạc nền:** V1 tập trung vào tốc độ, mượt mà và rõ ràng; âm thanh nhẹ để V2.

## Open Questions

- **Đã chốt:** Không giới hạn thời gian mỗi lượt đánh để nhóm bạn chơi thoải mái; chỉ giữ đếm ngược `12s` cho pha **Báo Sâm** đầu ván.
