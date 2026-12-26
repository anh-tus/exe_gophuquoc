# ADR 003: Yêu cầu đặt chỗ, khách trả trực tiếp cho đối tác

Status: accepted for development on 2026-12-26. Bổ sung cho ADR-001; luồng đặt cọc SEPay sandbox giữ nguyên.

## Bối cảnh

Legal gate để thu cọc chưa xong, nên luồng đặt chỗ dùng được đầu tiên không thể phụ thuộc vào thanh toán. Khách cần gửi yêu cầu, GOPU/đối tác xác nhận, khách trả tiền trực tiếp khi dùng dịch vụ.

## Quyết định

`POST /v1/bookings/requests` nhận `offeringId`, `startsAt`, `quantity`, `contactName`, `contactPhone`, `note?`. Yêu cầu chỉ có `message` (concierge) vẫn được chấp nhận như trước, nhưng không giữ chỗ và không thể xác nhận bằng API.

### Trạng thái

| Từ | Sang | Ai | Điều kiện và tác động |
| --- | --- | --- | --- |
| (mới) | `PENDING_PARTNER` | Khách | Giữ chỗ, gia hạn hold lên 2 giờ, lưu giá, tên dịch vụ và tên gói tại lúc đặt |
| `PENDING_PARTNER` | `ESCALATED` | Hệ thống | Quá 60 phút chưa phản hồi |
| `PENDING_PARTNER`, `ESCALATED` | `CONFIRMED` | Admin | Còn hạn; xác nhận hold ở Supply trước, rồi mới đổi trạng thái |
| `PENDING_PARTNER`, `ESCALATED` | `CANCELLED` | Admin hoặc khách | Admin phải ghi lý do; trả chỗ |
| `PENDING_PARTNER`, `ESCALATED` | `EXPIRED` | Hệ thống | Quá hạn hold (2 giờ); trả chỗ |
| `AWAITING_DEPOSIT` | `EXPIRED` | Hệ thống | Quá hạn hold (15 phút, luồng SEPay sandbox) |
| `CONFIRMED` | `CANCELLED` | Admin hoặc khách | Trước giờ bắt đầu; trả chỗ |
| `CONFIRMED` | `SERVICE_DELIVERED` | Admin | Sau giờ bắt đầu |
| `SERVICE_DELIVERED` | `COMPLETED` | Hệ thống | Sau 24 giờ |

Pilot chỉ có một quyền Admin; admin xác nhận thay đối tác. Tài khoản đối tác là việc sau.

### Tính nhất quán

- **Idempotency:** `Idempotency-Key` là duy nhất theo khách. Cùng key, khác nội dung thì trả `409`.
- **Chuyển trạng thái:** cập nhật có điều kiện theo trạng thái cũ, trong cùng transaction với audit và outbox. Hai người thao tác cùng lúc thì chỉ một người thành công.
- **Trả chỗ:** khi hủy hoặc hết hạn, booking được đánh dấu `holdReleasePending` trong cùng transaction. Hệ thống gọi Supply ngay; nếu lỗi, tác vụ định kỳ thử lại đến khi thành công. Release ở Supply là idempotent và nhận cả hold đã `CONFIRMED`.
- **Tác vụ định kỳ** chạy trong Booking Service mỗi phút. Mọi bước đều có điều kiện nên chạy nhiều instance vẫn an toàn.

Outbox vẫn chỉ được ghi, chưa có bộ gửi. Chưa có thông báo email/Zalo.

### Phân quyền

Identity giữ `role` (`CUSTOMER`, `ADMIN`). Khi đăng nhập, email **đã xác minh** nằm trong `IDENTITY_ADMIN_EMAILS` thì được `ADMIN`, ngược lại là `CUSTOMER`. Supply và Booking hỏi `GET /v1/auth/me` ở mỗi request quản trị, không tự đọc JWT. `SUPPLY_ADMIN_KEY` vẫn dùng cho script máy chủ, không được đưa vào trình duyệt.

### Dữ liệu cá nhân

Tên và số điện thoại liên hệ chỉ nằm trong bảng `Booking`, không ghi vào log, audit, outbox hay gửi cho AI.

### Tương thích client

Hợp đồng lên `0.3.0`. Các trường mới chỉ được thêm vào phản hồi, request cũ vẫn chạy. Thay đổi hành vi duy nhất: `cancel` không còn nhận đơn `SERVICE_DELIVERED` hoặc đơn đã bắt đầu (trả `409`).

Hợp đồng `0.4.0` (2026-12-26) thêm `meetingPointVi`, `meetingPointEn`, `minAge` cho dịch vụ và `includesVi`, `includesEn` cho gói. Chỉ thêm trường, client cũ bỏ qua được. `null` hoặc danh sách rỗng nghĩa là chưa có thông tin, client phải nói rõ thay vì đoán.

Hợp đồng `0.5.0` (2026-12-26) thêm `offeringTitleVi`, `offeringTitleEn` vào đơn: tên gói tại lúc đặt. Đơn cũ và yêu cầu hỗ trợ trả `null`, client bỏ qua dòng này.

Hợp đồng `0.6.0` (2026-12-26) thêm `POST /admin/offerings/{id}/schedule` để mở nhiều giờ cùng lúc. Khi tạo hoặc sửa dịch vụ, API nay từ chối ảnh không phải `https` và tọa độ chỉ có một số; khi sửa, từ chối thêm tên hoặc khu vực để trống. Chỉ client quản trị bị ảnh hưởng. Trang chi tiết trả tối đa 500 giờ sắp tới mỗi gói thay vì 120.

## Giới hạn đã chấp nhận

- Mỗi booking ứng với một slot; lưu trú nhiều đêm phải đặt từng đêm.
- Nhà hàng nằm ngoài phạm vi MVP, web chỉ giới thiệu.
- Hạn 60 phút chưa tính giờ làm việc.
