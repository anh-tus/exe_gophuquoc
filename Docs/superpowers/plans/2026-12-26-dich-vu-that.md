# Đợt 3: Dịch vụ thật (phần code)

**Spec:** `Docs/KE_HOACH_TIEP_THEO.md`, mục 3.2 và 3.3. Mục 3.1 (phỏng vấn đối tác) là việc của nhóm, dùng `Docs/PHIEU_DOI_TAC.md`.

## Quyết định

- **Ảnh:** trình duyệt của admin thu nhỏ ảnh còn tối đa 1600 px và lưu lại thành JPEG, rồi gửi cho Supply. Bước này cũng bỏ tọa độ GPS và thông tin máy trong ảnh điện thoại. Supply kiểm tra quyền admin, cỡ (≤ 5 MB) và kiểu thật của file, rồi đưa lên bucket R2 công khai. Lý do ở `Docs/ADR-004-listing-photos.md`.
- **Chưa cấu hình R2:** API trả 503, admin vẫn nhập được đường dẫn ảnh. Đặt thiếu một trong năm biến thì service dừng khi khởi động.
- **Tìm kiếm:** bỏ dấu cả câu tìm lẫn nội dung, mọi từ phải có mặt trong tên, mô tả hoặc khu vực. So khớp trong bộ nhớ vì danh mục pilot chỉ vài chục dịch vụ; không cần migration hay extension của Postgres.
- **Đăng bán:** cần tên và mô tả ở cả hai ngôn ngữ, và ít nhất một gói đang mở bán. Dịch vụ đang bán không được xóa trống các mục này. Tạm dừng gói cuối cùng vẫn được, web sẽ tự ẩn dịch vụ.
- **Dữ liệu mẫu:** `partnerRef = DEMO` chỉ hiện và đặt được khi `SHOW_SAMPLE_LISTINGS=true`. `pnpm dev:local` và Compose bật sẵn; nơi khác mặc định ẩn.

## Việc

- [x] 1. Supply: tìm không dấu, điều kiện đăng bán, ẩn dữ liệu mẫu; test với Postgres.
- [x] 2. Supply: `POST /v1/admin/photos`; test với kho giả.
- [x] 3. Trang quản trị: nút tải ảnh, báo mục còn thiếu trước khi đăng bán, ô tìm không dấu.
- [x] 4. OpenAPI 0.8.0, ADR-004, README, compose, phiếu hỏi đối tác.
- [x] 5. Thử trên trình duyệt: nhập một dịch vụ có ảnh, vị trí và lịch 30 ngày; chạy toàn bộ kiểm tra.
