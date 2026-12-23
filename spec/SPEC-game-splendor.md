# Spec: Game Splendor — V1

## Objective

Thêm trò chơi **Splendor** (2–4 người chơi, có **Bot AI tự chơi** để test solo) vào Hub theo kiến trúc plugin `GameEngine`, tách riêng chunk bằng `React.lazy()`. Trò chơi tuân thủ **100% luật gốc Splendor**, **không sử dụng hệ số cược (`supportsBetting: false`)**, và sử dụng **giao diện màn hình ngang** mô phỏng trực quan bản Digital Splendor: **thẻ phát triển nằm ở giữa, đá quý & Quý tộc nằm bên phải**.

## Luật Splendor chuẩn gốc

1. **Thiết lập theo số người chơi:**
   - **5 màu đá thường:** Kim cương (`white`), Sapphire (`blue`), Ngọc lục bảo (`green`), Ruby (`red`), Mã não (`black`) + đá **Vàng Joker (`gold`)**.
   - `2` người: **4** viên/màu, **3** Quý tộc · `3` người: **5** viên/màu, **4** Quý tộc · `4` người: **7** viên/màu, **5** Quý tộc. Luôn có **5 Vàng**.
   - **90 thẻ phát triển gốc:** Cấp 1 (`40` lá), Cấp 2 (`30` lá), Cấp 3 (`20` lá); mỗi cấp lật **4 thẻ** trên bàn.
   - **10 thẻ Quý tộc gốc:** mỗi thẻ trị giá **3 điểm uy tín**.

2. **4 hành động mỗi lượt (chọn đúng 1):**
   - **Lấy 3 viên đá khác màu** *(không lấy Vàng; nếu bàn chỉ còn 1–2 màu có đá thì được lấy tối đa số màu còn lại)*.
   - **Lấy 2 viên đá cùng màu** *(chỉ khi chồng đó đang có **`≥ 4` viên**)*.
   - **Đặt cọc (Reserve)** 1 thẻ trên bàn hoặc rút úp từ chồng cấp 1/2/3 (tối đa **3 thẻ đặt cọc** trên tay) + nhận **1 Vàng** nếu ngân hàng còn.
   - **Mua 1 thẻ** trên bàn hoặc từ thẻ đã đặt cọc (trừ giảm giá vĩnh viễn từ thẻ đã mua; dùng Vàng thay cho mọi màu thiếu).

3. **Giới hạn 10 viên đá:** Cuối lượt nếu cầm quá `10` viên (tính cả Vàng), bắt buộc trả bớt về ngân hàng cho đủ `10`.

4. **Quý tộc ghé thăm:** Cuối lượt nếu đủ số bonus yêu cầu của Quý tộc, nhận ngay Quý tộc đó (**+3 điểm**, tối đa 1 Quý tộc/lượt; đủ nhiều Quý tộc cùng lúc thì được chọn).

5. **Kết thúc & Phân định hòa:** Khi ai đó đạt **`≥ 15` điểm uy tín**, đánh nốt hết vòng để mọi người có **cùng số lượt**. Cao điểm nhất thắng; bằng điểm thì người **mua ít thẻ hơn** thắng.

## Giao diện màn hình ngang (Digital Splendor style)

- **Nền bàn:** Tông tím mận Phục Hưng ấm (`#523847 → #2c1c25`), thanh bảng người chơi xanh đen viền vàng sang trọng.
- **Bên trái:** Đối thủ ở góc trên trái (avatar, vòng điểm vàng, bảng bonus/đá mini, số thẻ đặt cọc) · 3 chồng thẻ rút dọc theo cạnh trái bàn (`Cấp 3` xanh dương, `Cấp 2` vàng, `Cấp 1` xanh lá) · Avatar + điểm uy tín của bạn ở góc dưới trái.
- **Ở giữa:** Lưới **3×4 thẻ phát triển** (`Cấp 3` trên → `Cấp 1` dưới). Thẻ đủ tiền mua tự động sáng **viền xanh lá cây**. Chạm vào thẻ để mở hộp **Mua** / **Đặt cọc** kèm chi tiết thanh toán.
- **Bên phải (2 cột dọc):**
  - Cột đá quý (bên trong): 6 chồng xu đá bóng đẹp (`Vàng`, `Đen`, `Đỏ`, `Xanh lá`, `Xanh dương`, `Trắng`) kèm số lượng còn lại. Chạm để chọn lấy đá kèm thanh xác nhận **Lấy đá / Hủy**.
  - Cột Quý tộc (ngoài cùng bên phải): thẻ Quý tộc hiển thị yêu cầu bonus và số `3` điểm uy tín.
- **Phía dưới giữa:** Bảng tài nguyên của bạn (`X/10` đá, 5 ô bonus+đá theo màu, ô Vàng, và nút mở ngăn **Thẻ đặt cọc**).
- **Tiện ích góc trên:** Nút **`⛶`** Toàn màn hình, **`🔊`** Âm thanh 0 KB, **`!`** Luật chơi, và `Phòng chờ` (chủ phòng).

## Success Criteria

- [ ] Bộ 90 thẻ gốc (40/30/20) + 10 Quý tộc đầy đủ và kiểm chứng bằng unit test.
- [ ] Luật lấy 3 đá / 2 đá (`>= 4`), đặt cọc (`<= 3`), mua + giảm giá + Vàng, trả đá về 10, Quý tộc (tự động & chọn), kết thúc hết vòng `>= 15` điểm và tie-break ít thẻ hơn đều có unit test pass.
- [ ] Mô phỏng 10 ván 4 Bot liên tiếp hoàn tất không lỗi, **bảo toàn tổng số đá quý** sau mọi lượt.
- [ ] `supportsBetting: false` — không hiện hệ số cược trong phòng chờ Splendor.
- [ ] Chunk `splendor-*.js` được lazy-load riêng; JS trang chủ vẫn `<= 150 KB` gzip; ảnh bìa WebP `<= 250 KB`.
