# Kiểm thử tay trước đơn đầu tiên

Rút từ `PROJECT_PLAN.md` mục 12, chỉ gồm luồng đã làm. Chạy trên **bản đã lên internet**, bằng điện thoại thật, với một dịch vụ thử do nhóm tạo. Ghi ngày và tên người thử vào cột cuối.

## Phải thử tay

| # | Việc | Kết quả đúng | Đã thử |
| --- | --- | --- | --- |
| 1 | Khách đăng nhập bằng Google trên iPhone và Android | Vào được, thấy tên mình | |
| 1b | Tạo tài khoản bằng email và mật khẩu, trên điện thoại | Chưa đặt được cho tới khi mở link trong thư; thư không vào mục rác | |
| 1c | Quên mật khẩu | Nhận thư, đặt mật khẩu mới, đăng nhập được | |
| 2 | Đăng nhập trang quản trị bằng tài khoản không phải admin | Báo không có quyền | |
| 3 | Tìm dịch vụ không dấu, bằng tiếng Việt và tiếng Anh | Ra đúng dịch vụ | |
| 4 | Không có dịch vụ mang nhãn “Dữ liệu mẫu” nào trên web | Không thấy | |
| 5 | Đặt một chỗ | Admin nhận **một** email trong 2 phút | |
| 6 | Admin xác nhận | Khách nhận **một** email, đơn chuyển “Đã xác nhận” | |
| 7 | Để một đơn chờ quá 60 phút | Admin nhận email nhắc, đơn nổi lên đầu | |
| 8 | Để một đơn chờ quá 2 giờ | Đơn hết hạn, chỗ được trả lại, khách nhận email | |
| 9 | Khách hủy, rồi admin hủy một đơn khác | Chỗ được trả lại, đúng người nhận email | |
| 10 | Bấm “Đã phục vụ”, chờ 24 giờ | Đơn hoàn thành, khách gửi được đánh giá | |
| 11 | Mở trang “Số liệu” | Có lượt xem, đơn và đánh giá vừa thử | |
| 12 | Tải ảnh chụp bằng điện thoại lên một dịch vụ | Ảnh hiện trên web | |
| 13 | Để web không ai mở qua đêm, sáng đặt thử | Đơn cũ vẫn tự hết hạn, email vẫn gửi | |
| 14 | Gây một lỗi thử, xem sự kiện trong Sentry | Có lỗi, không có tên, email hay số điện thoại | |

Mục 13 là để kiểm tra service có bị ngủ không (xem đợt 2.3 trong `KE_HOACH_TIEP_THEO.md`).

## Đã có test tự động

Hai khách tranh chỗ cuối, trả chỗ khi hủy hoặc hết hạn, email không gửi trùng, mức hoàn 100/50/0%, chỉ đơn hoàn thành mới được đánh giá một lần, điều kiện đăng bán. CI chạy các test này cho mọi PR.

## Chưa làm nên chưa thử

Zalo, magic link, SMS OTP, tài khoản đối tác, nhắc sau 30 phút, chứng từ thanh toán, WebSocket, KYC, chia sẻ lịch trình, cảnh báo thời tiết.
