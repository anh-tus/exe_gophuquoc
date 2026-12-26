# Đợt 2: Mở web an toàn (phần code)

**Spec:** `Docs/KE_HOACH_TIEP_THEO.md`, mục 2.1, 2.2, 2.4. Mục 2.3 (triển khai) cần tài khoản của nhóm nên không nằm ở đây.

## Quyết định

- **Khởi động:** mỗi service có `src/platform.ts` giống nhau (kiểm tra biến, dạng lỗi, health). Dockerfile chỉ đóng gói `backend/`, nên chép một file nhỏ rẻ hơn thêm một package phải build trước.
- **Lỗi API:** `{ code, message, correlationId }`. Lỗi không lường trước trả câu chung; log chỉ có mã, tên lỗi và stack, không có message vì Prisma đưa dữ liệu vào đó.
- **AI:** `ASSISTANT_ENABLED=true` ở server mới bật. Khi tắt, API trả 404 và web ẩn lịch trình, nút thêm vào lịch, phần nhà hàng mẫu.
- **Email:** Resend, theo `PROJECT_PLAN.md`. Gửi từ `OutboxEvent`, khóa chống trùng là ID của event. Thử lại sau 1, 3, 7, 15… phút, bỏ sau 24 giờ vì Resend chỉ nhớ khóa 24 giờ và vì tin cũ gây hiểu nhầm.
- **Người nhận:** admin nhận khi có đơn mới, đơn quá 60 phút, khách tự hủy. Khách nhận khi đơn được xác nhận, bị GOPU hủy, hết hạn. Khách tự hủy thì không gửi cho khách. Mỗi tài khoản tối đa 5 yêu cầu đang chờ và 20 yêu cầu mỗi ngày, vì địa chỉ email chưa được xác minh.
- **Nội dung:** email cho admin không có tên hay số điện thoại khách, chỉ có liên kết tới trang quản trị.

## Việc

- [x] 1. `platform.ts`, `/v1/health` có kiểm tra database, test cho ba service.
- [x] 2. Công tắc AI, test cho đường dẫn `?view=itinerary`.
- [x] 3. `contactEmail`, `contactLocale` (migration, API, form đặt chỗ, trang quản trị).
- [x] 4. `notifications.ts` và test: đúng người nhận, không gửi trùng, thử lại, bỏ tin đã lỗi thời.
- [x] 5. OpenAPI 0.7.0, ADR-003, README, compose.
- [x] 6. Thử trọn luồng với hộp thư giả, chạy toàn bộ kiểm tra.
