# Statement of Intent: Web Board Game Hub (Local Mobile-First)

- **Ngày chốt:** 2026-12-23
- **Trạng thái:** Đã xác nhận (Confirmed)

## Tóm tắt mục tiêu

- **Kết quả (Outcome):** Một web tổng hợp board game chạy **local** (qua Wi-Fi/LAN) có kiến trúc plugin mở để thêm từng game một. Phiên bản V1 triển khai game đầu tiên là **Sâm Lốc**, đi kèm bộ **Đặc tả (Spec)** và **Bộ Prompt chuẩn** để người dùng vừa xây sản phẩm thật vừa học cách thiết kế và tối ưu web.
- **Người dùng (User):** Chủ dự án và nhóm bạn bè; mỗi người sử dụng **một chiếc điện thoại riêng** để vào chung phòng chơi qua trình duyệt.
- **Mục tiêu lúc này (Why now):** Có ngay một bản Sâm Lốc chơi mượt cùng bạn bè trong mạng local, đồng thời thực hành trọn vẹn quy trình xây dựng và tối ưu hiệu năng/UX web từ đầu.
- **Tiêu chí thành công (Success):**
  - Chạy server local bằng 1 lệnh trên máy tính.
  - 2–4 điện thoại cùng Wi-Fi mở trình duyệt (hoặc quét mã QR) → nhập tên → tạo/vào phòng → chọn mức cược/hệ số điểm (`betMultiplier`) → đánh trọn vẹn nhiều ván Sâm Lốc mượt mà.
  - Điểm ban đầu mọi người là `0`, cộng/trừ xuyên suốt nhiều ván theo nguyên tắc **tổng điểm luôn bằng 0** (`∑ scores === 0`).
  - Khung kiến trúc sẵn sàng gắn thêm game thứ 2 mà không phải viết lại phần phòng chơi/kết nối.
- **Ràng buộc (Constraint):**
  - Ưu tiên tuyệt đối cho màn hình điện thoại (**mobile-first**, cầm dọc 1 tay thoải mái).
  - Vào chơi tức thì, không đăng ký/đăng nhập rườm rà.
  - Chạy hoàn toàn local trên mạng LAN.
- **Ngoài phạm vi bản đầu (Out of scope — V1):**
  - Không làm hệ thống tài khoản/đăng nhập.
  - Không làm ví xu ảo hay nạp/rút.
  - Không làm khung chat phức tạp.
  - Chưa triển khai (deploy) lên server công cộng.
  - Chưa làm các game khác ngoài Sâm Lốc ở V1.
