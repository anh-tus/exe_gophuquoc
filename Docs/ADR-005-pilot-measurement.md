# ADR 005: Đo phễu tại chỗ, báo lỗi qua Sentry

Status: accepted on 2026-12-26 cho giai đoạn pilot. Thay phần PostHog trong `PROJECT_PLAN.md` mục Stack cho tới hết pilot.

## Bối cảnh

Trước đơn đầu tiên, nhóm cần biết khách dừng ở bước nào (xem → đặt → xác nhận → hoàn thành) và biết ngay khi web lỗi, mà không gửi thông tin cá nhân ra ngoài.

## Quyết định

**Phễu tính từ dữ liệu của GOPU, không dùng PostHog.**

- Ba bước sau đã nằm trong `Booking` và `BookingAudit`. Chỉ thiếu lượt xem, nên Supply thêm bảng `ListingView`: dịch vụ, ngày, số lượt.
- Không có cookie, mã khách hay địa chỉ IP trong bảng này. Trình duyệt nhớ trong `sessionStorage` rằng tab đã được tính hôm nay.
- PostHog sẽ cần thêm tài khoản, phần xin phép theo dõi và việc lọc dữ liệu, trong khi mục tiêu pilot chỉ là 10 đơn.

**Lỗi gửi về Sentry, chỉ khi có DSN.** `SENTRY_DSN` cho ba service, `NEXT_PUBLIC_SENTRY_DSN` cho website, `VITE_SENTRY_DSN` cho trang quản trị.

- Tắt các integration mặc định vì chúng tự thu request, console và tên máy.
- Service gửi: loại lỗi, stack, `correlationId`, tên service. **Không gửi message**, vì Prisma đưa dữ liệu của bản ghi vào đó. Khách đọc `correlationId` là tìm được lỗi trong Sentry và log.
- Trình duyệt gửi thêm message đã che email và số điện thoại, và đường dẫn đã bỏ query. Cấu hình `userInfo: false` để Sentry không lưu địa chỉ IP của khách.
- Chỉ báo lỗi không lường trước. Các câu trả lời như 404, 409 không phải là lỗi.

## Hệ quả

- Lượt xem không phải số người: một người mở hai tab được tính hai lần. Ai cũng gọi được API đếm nên con số có thể bị thổi phồng. Chỉ dùng để so sánh giữa các dịch vụ và các tuần, không dùng làm số người dùng khi pitch.
- Không biết khách từ đâu tới, và không theo được một khách qua các bước. Nếu sau pilot cần các việc này, xem lại PostHog.
- Bộ lọc che theo mẫu, nên tên người trong message lỗi của trình duyệt vẫn có thể lọt qua. Không viết code đưa dữ liệu khách vào message của lỗi.
- Lỗi phía server của Next.js (hiện chỉ có trợ lý AI đang tắt) chưa được gửi về Sentry.
- Stack của website là bản đã nén. Tải source map lên Sentry khi có tài khoản.
