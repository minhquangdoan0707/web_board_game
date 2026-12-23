# Spec: Game BANG! — V1

## Objective

Thêm trò chơi **BANG!** bản gốc (4–7 người chơi, có **Bot AI tự chơi** để test solo) vào Hub theo kiến trúc plugin `GameEngine`, tách riêng chunk bằng `React.lazy()`. Trò chơi tuân thủ **luật gốc BANG!** (80 lá, 16 nhân vật, vai trò ẩn), **không sử dụng hệ số cược (`supportsBetting: false`)**, **giữ nguyên tên gốc tiếng Anh** cho toàn bộ 22 loại thẻ, 16 nhân vật và 4 vai trò (`Sheriff`, `Deputy`, `Outlaw`, `Renegade`) kèm **mô tả tiếng Việt**, và dùng bộ **38 ảnh minh họa WebP** (22 lá + 16 chân dung nhân vật sepia) tải lười theo đúng kiến trúc của Splendor.

## Luật BANG! chuẩn gốc

1. **Thiết lập theo số người chơi (4–7):**
   - `4` người: 1 Cảnh sát trưởng, 1 Kẻ phản bội, 2 Kẻ cướp.
   - `5` người: +1 Phó cảnh sát.
   - `6` người: +1 Kẻ cướp.
   - `7` người: +1 Phó cảnh sát.
   - **Sheriff** công khai vai trò, được **+1 máu tối đa** và đi trước. Các vai trò khác được giữ bí mật cho tới khi bị loại hoặc kết thúc ván.
   - **Chọn nhân vật mở màn (30s):** đầu mỗi ván, mỗi người được phát **2 nhân vật khác nhau** (từ 16 nhân vật gốc) để tự chọn lấy 1 nhân vật phù hợp với vai trò của mình trước khi chia bài khởi đầu. Bot tự chọn theo vai trò.

2. **Bộ bài 80 lá gốc:**
   - Bài nâu (dùng 1 lần): BANG! (25), Né! (12), Bia (6), Quán rượu (1), Xe ngựa (2), Wells Fargo (1), Cướp! (4), Cat Balou (4), Đấu súng (3), Cửa hàng (2), Thổ dân! (2), Gatling (1).
   - Bài xanh (đặt trước mặt): Thùng gỗ (2), Thuốc nổ (1), Nhà tù (3), Mustang (2), Ống ngắm (1), Volcanic (2), Schofield (3), Remington (1), Rev. Carabine (1), Winchester (1).

3. **Cấu trúc lượt:**
   - Kiểm tra đầu lượt: **Thuốc nổ** (lật Bích ♠ 2–9 nổ -3 máu, không thì chuyển sang người kế), rồi **Nhà tù** (lật Cơ ♥ thoát, không thì mất lượt).
   - **Rút bài:** mặc định rút 2 lá (hỗ trợ Jesse Jones, Pedro Ramirez, Black Jack, Kit Carlson).
   - **Đánh bài:** mặc định mỗi lượt 1 lá **BANG!** (trừ Volcanic / Willy the Kid). Tầm bắn mặc định Colt .45 = 1.
   - **Kết thúc lượt:** bỏ bài dư sao cho số lá trên tay `≤` số máu hiện tại.

4. **Điều kiện thắng:**
   - **Phe Cảnh sát (Cảnh sát trưởng + Phó cảnh sát):** loại hết Kẻ cướp & Kẻ phản bội.
   - **Phe Kẻ cướp:** hạ gục Cảnh sát trưởng (kể cả khi Kẻ cướp đã chết).
   - **Kẻ phản bội:** là người sống sót cuối cùng sau khi Cảnh sát trưởng bị hạ.

## Đơn giản hóa cho trải nghiệm realtime LAN

- **Thùng gỗ / Jourdonnais:** tự động lật kiểm tra khi bị bắn.
- **Lucky Duke:** tự động lật 2 lá và chọn kết quả có lợi.
- **Thoát chết:** khi máu về `≤ 0`, tự động dùng **Bia** (nếu còn `> 2` người sống) hoặc kỹ năng **Sid Ketchum** bỏ 2 lá để giữ lại 1 máu.
- **Đếm ngược 30 giây:** khi chờ người chơi phản ứng (`BANG!`, `Gatling`, `Thổ dân!`, `Đấu súng`, `Cửa hàng`), hết giờ sẽ tự chịu đòn hoặc nhận lá đầu tiên.

## Giao diện

- Tông màu miền Viễn Tây (nâu sa mạc, gỗ, vàng hổ phách), hỗ trợ cả điện thoại ngang và dọc.
- Phía trên: lưới tối đa 6 đối thủ (avatar, nhân vật, máu, số lá, trang bị, vai trò khi công khai, khoảng cách `d=X`, hiệu ứng sáng khi đến lượt hoặc làm mục tiêu).
- Ở giữa: chồng bài rút, chồng bài bỏ, thanh báo trạng thái chờ có đếm ngược, nhật ký diễn biến.
- Phía dưới: thông tin bản thân (vai trò bí mật, nhân vật, máu, tầm súng, trang bị), thanh nút hành động theo ngữ cảnh và hàng bài trên tay.
- Tiện ích góc trên: Toàn màn hình (`⛶`), Âm thanh 0 KB (`🔊`), Luật chơi (`!`), và nút `Phòng chờ` (chủ phòng).

## Success Criteria

- [ ] Bộ bài đúng 80 lá với số lượng từng loại chính xác theo luật gốc.
- [ ] Chia vai trò 4/5/6/7 đúng, ẩn vai trò & bài tay đối thủ trong view.
- [ ] Unit test pass cho khoảng cách (Mustang/Scope), BANG!/Né!/Volcanic/Slab, Bia, Nhà tù, Thuốc nổ, thưởng/phạt hạ người, 3 điều kiện thắng, và timeout 30s.
- [ ] Mô phỏng 20 ván toàn Bot (4/5/6/7 × 5) đều kết thúc không lỗi và bảo toàn đúng 80 lá bài sau mọi hành động.
- [ ] Chunk `bang-*.js` được lazy-load riêng; initial JS `<= 150 KB` gzip; `bang-cover.webp` `<= 250 KB`.
