# Đăng ký bằng email và mật khẩu

**Spec:** `Docs/ADR-006-email-password-sign-in.md`

- [x] 1. Identity: `FirebaseTokenVerifier.verify` trả thêm `provider`; `createSession` trả 403 khi `provider` là `password` và email chưa xác minh; và 403 cho mật khẩu với email admin. Test trước.
- [x] 2. `lib/i18n.ts`: chuỗi hai ngôn ngữ và `authErrorText(code, copy)`. Test trước.
- [x] 3. `lib/auth.tsx`: trạng thái `unverified`; `signIn()` mở hộp thoại; thêm đăng nhập, đăng ký, gửi lại link, kiểm tra xác minh, quên mật khẩu.
- [x] 4. `components/site/AuthDialog.tsx`: đăng nhập, tạo tài khoản, quên mật khẩu, chờ xác minh, thử lại khi mất kết nối.
- [x] 5. OpenAPI 0.10.0, README, danh sách kiểm thử tay.
- [x] 6. Thử trên trình duyệt: đăng ký → bị chặn → xác minh → vào được; sai mật khẩu; đặt lại mật khẩu; Google; admin bằng mật khẩu bị từ chối quyền; form đặt chỗ giữ nội dung.
