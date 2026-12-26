# ADR 004: Ảnh dịch vụ nằm trên Cloudflare R2

Status: accepted on 2026-12-26. Chưa chạy với bucket thật, vì nhóm chưa có tài khoản.

## Bối cảnh

Admin cần đưa ảnh của đối tác lên mà không phải tự tìm chỗ lưu. `PROJECT_PLAN.md` đã chọn R2 cho KYC và chứng từ, nhưng đó là bucket **riêng tư**; ảnh dịch vụ thì ai cũng xem được.

## Quyết định

- Dùng một bucket R2 **riêng cho ảnh công khai**, với khóa chỉ dùng được cho bucket đó. Không dùng chung bucket hay khóa với KYC.
- Trình duyệt gửi ảnh qua Supply (`POST /v1/admin/photos`), không gửi thẳng lên R2. Supply kiểm tra được quyền, cỡ và loại file thật, và không cần mở CORS cho bucket. Mỗi ảnh thường chỉ vài trăm KB nên phần truyền thêm không đáng kể.
- Trang quản trị vẽ lại ảnh thành JPEG tối đa 1600 px trước khi gửi. Tọa độ GPS và thông tin máy trong ảnh gốc không rời khỏi máy admin.
- Mỗi lần tải là một tên mới, nên ảnh được cache lâu dài và đổi ảnh có hiệu lực ngay.
- Gọi R2 bằng API S3, ký bằng `aws4fetch`.

## Hệ quả

- Ảnh bị thay vẫn nằm lại trong bucket. Chấp nhận trong pilot; dọn khi cần.
- API chỉ kiểm tra phần đầu file. Người có quyền admin gọi thẳng API vẫn có thể gửi ảnh còn thông tin vị trí.
- Chỉ dùng ảnh đối tác đã cho phép; phần mềm không kiểm tra được điều này.

## Cấu hình

1. Tạo bucket, bật truy cập công khai qua tên miền riêng (ví dụ `images.<tên-miền>`). Địa chỉ `r2.dev` bị giới hạn tốc độ, chỉ nên dùng để thử.
2. Tạo API token quyền *Object Read & Write*, giới hạn đúng bucket này.
3. Đặt cho Supply: `R2_ENDPOINT` (địa chỉ S3 API trong trang R2, không kèm tên bucket), `R2_PHOTO_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `PHOTO_PUBLIC_URL`. Thiếu một biến thì service dừng khi khởi động; bỏ cả năm thì admin vẫn dán được đường dẫn ảnh.
