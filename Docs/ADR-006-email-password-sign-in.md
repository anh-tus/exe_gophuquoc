# ADR 006: Đăng ký bằng email và mật khẩu

Status: accepted on 2026-12-26. Bổ sung cho mục đăng nhập trong `PROJECT_PLAN.md`; Google vẫn giữ.

## Bối cảnh

Web chỉ có đăng nhập Google, nên khách không có hoặc không muốn dùng Google thì không đặt được.

## Các cách đã cân nhắc

| Cách | Được | Mất |
| --- | --- | --- |
| **Email và mật khẩu (nhóm chọn)** | Quen thuộc với khách | Cần xác minh email và quên mật khẩu |
| Link qua email | Không có mật khẩu | Phải mở hộp thư mỗi lần đăng nhập |
| Tự lưu mật khẩu ở Identity | Không phụ thuộc Firebase | Tự chịu trách nhiệm băm, chống dò, đặt lại mật khẩu |

## Quyết định

- Firebase Auth giữ mật khẩu và gửi email. GOPU không nhận, lưu hay ghi log mật khẩu.
- **Phải xác minh email trước khi dùng.** Identity trả 403 cho tài khoản mật khẩu chưa xác minh. Nếu không, ai cũng tạo được nhiều tài khoản bằng email giả để giữ chỗ, vượt qua giới hạn 5 yêu cầu mỗi tài khoản.
- **Admin chỉ đăng nhập bằng Google.** Người khác có thể đăng ký trước bằng email của admin và chờ admin bấm nhầm link xác minh; Firebase sau đó gộp hai cách đăng nhập vào một tài khoản. Vì vậy Identity trả 403, không cấp token nào, cho email trong `IDENTITY_ADMIN_EMAILS` nếu đăng nhập bằng mật khẩu hoặc bằng một tài khoản Google mang email khác (gắn thêm vào sau). Phiên đã cấp cho khách cũng không thành quyền admin về sau: token của admin có dấu riêng, và `/auth/me` cần cả dấu đó lẫn quyền trong database.
- Mật khẩu ít nhất 8 ký tự. Sai email hay sai mật khẩu đều hiện cùng một câu; quên mật khẩu cũng không cho biết email có tài khoản hay không.
- Form nằm trong hộp thoại trên trang đang xem, nên khách không mất ngày, giờ và số người đã chọn.

## Hệ quả

- Khi cập nhật bản này, admin đang đăng nhập bị từ chối quyền cho tới khi phiên được cấp lại (tối đa một giờ, hoặc đăng xuất rồi đăng nhập lại).
- Khi có dự án Firebase thật: bật **Email/Password**, đặt độ dài mật khẩu tối thiểu 8 trong Password policy (web chỉ kiểm tra ở trình duyệt), và sửa mẫu email sang tiếng Việt.
- Trên máy, trình giả lập không gửi email. Link xác minh và link đặt lại mật khẩu hiện trong cửa sổ đang chạy `pnpm dev:local`.
- Đăng ký vẫn cho biết một email đã có tài khoản hay chưa. Chấp nhận, vì khách cần biết để chuyển sang đăng nhập.
