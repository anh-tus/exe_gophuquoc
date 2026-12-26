# Kế hoạch phát triển tiếp

Cập nhật: 2026-12-26, tính từ nhánh `Dương`. Phạm vi sản phẩm vẫn theo [`PROJECT_PLAN.md`](../PROJECT_PLAN.md); việc kỹ thuật chi tiết ở [`BACKLOG.md`](./BACKLOG.md). File này chỉ trả lời: **làm gì trước, và khi nào thì coi là xong**.

## Đang ở đâu

Luồng tìm dịch vụ → đặt chỗ → admin xác nhận → phục vụ → hoàn thành đã chạy trên web, ở máy cá nhân, bằng dữ liệu mẫu.

Còn thiếu để có 10 đơn thật (mục tiêu pilot):

1. Code của nhóm đang nằm ở nhiều nhánh, chưa có CI.
2. Web chưa chạy trên internet, chưa đăng nhập bằng Google thật.
3. Không ai được báo khi có đơn mới, trong khi hạn trả lời là 60 phút.
4. Chưa có đối tác thật. Trang quản trị chưa nhập được ảnh, tọa độ và chưa sửa được tên, mô tả sau khi tạo.
5. Trợ lý AI và lịch trình vẫn đọc danh mục mẫu, có thể gợi ý dịch vụ đã ngừng bán.

## Thứ tự làm

| Giai đoạn | Kết quả | Phụ thuộc |
| --- | --- | --- |
| 1. Gộp code và CI | Một nhánh chung, mọi PR được kiểm tra tự động | Không |
| 2. Bản chạy thử trên internet | Người ngoài nhóm đặt được, admin nhận được email | 1 |
| 3. Nguồn cung thật | 5 đối tác, 20 dịch vụ nhập bằng trang quản trị | 1; phỏng vấn đối tác làm **ngay từ bây giờ** |
| 4. AI dùng dữ liệu thật | Lịch trình chỉ gợi ý dịch vụ đang bán | 1, nên sau 3 |
| 5. Pilot | 10 đơn hoàn thành, có đánh giá | 2, 3 |

Giai đoạn 2 và 3 làm song song được. Nếu thiếu thời gian, bỏ giai đoạn 4 trước: `PROJECT_PLAN.md` ưu tiên luồng đặt chỗ và nguồn cung thật hơn AI.

---

## Giai đoạn 1: Gộp code và CI

**1.1 Chốt nhánh chung**
- Mở PR `Dương` → `develop`. Nhánh này đã chứa toàn bộ `main`, `develop` và `Huy`, nên không có xung đột.
- **Không merge thẳng `anh-tu`.** Nhánh đó có thư mục cache `.next-dev-backup-…` nặng hàng chục MB, merge vào là nằm mãi trong lịch sử git. Nó cũng sửa 8 file giao diện mà `Dương` đã xóa và thay bằng bản mới.
- Chuyển tay những phần còn giá trị từ `anh-tu`: `app/api/assistant/logic.ts` và test (AI hỏi lại kèm lựa chọn), phần `/api/assistant/chat` trong OpenAPI, `app/map-url.ts` và test. Anh Tú xác nhận còn phần nào cần giữ, ví dụ `price-table-view.tsx`.
- Thêm `.next-dev-backup-*/` và phần trạng thái công cụ trong `.claude/` vào `.gitignore`.

*Xong khi:* cả nhóm tách nhánh từ `develop`, test của các phần chuyển sang đều đạt.

**1.2 CI** (`.github/workflows/ci.yml`)
- Chạy cho mọi PR: `pnpm install --frozen-lockfile`, `prisma:generate`, `prisma:validate`, `pnpm typecheck`, build và test từng package.
- Có Postgres service và hai database tạm cho `SUPPLY_TEST_DATABASE_URL`, `BOOKING_TEST_DATABASE_URL`. Thiếu hai biến này thì test giữ chỗ bị **bỏ qua mà CI vẫn xanh**, nên phải cho job lỗi khi có test bị skip.
- Bật bảo vệ nhánh: CI đạt và một người duyệt mới được merge.

*Xong khi:* một PR cố tình làm hỏng test giữ chỗ bị chặn.

**1.3 ESLint và Prettier**
- Một cấu hình chung trong `packages/config`, mỗi package có script `lint`, thêm vào CI. Format toàn bộ trong một PR riêng, ngay sau 1.1 để tránh xung đột.

## Giai đoạn 2: Bản chạy thử trên internet

**2.1 Service báo lỗi sớm**
- Thiếu biến môi trường bắt buộc thì service dừng khi khởi động và ghi **tên** biến, không ghi giá trị.
- `/v1/health` kiểm tra database, trả 503 khi mất kết nối.
- Lỗi API theo đúng `ErrorResponse { code, message, correlationId }` trong OpenAPI.

**2.2 Triển khai**
- Theo `PROJECT_PLAN.md`: web ở Vercel, trang quản trị ở Cloudflare Pages, service ở Render, Postgres ở Neon.
- Migration chạy bằng lệnh có người bấm, không tự chạy khi deploy.
- Tạo project Firebase thật, bật đăng nhập Google, đặt `IDENTITY_ADMIN_EMAILS`.
- **Kiểm tra trước với Render free:** service ngủ thì bộ hẹn giờ mỗi phút của Booking cũng ngừng, đơn sẽ không tự hết hạn hoặc báo quá 60 phút. Cần gói không ngủ cho Booking, hoặc một lịch bên ngoài gọi endpoint bảo trì có khóa.

**2.3 Thông báo qua email**
- Bộ gửi đọc `OutboxEvent`, gửi ít nhất một lần, thử lại khi lỗi, không gửi trùng khi thử lại.
- Admin nhận email khi có đơn mới và khi đơn quá 60 phút. Khách nhận khi đơn được xác nhận, bị hủy hoặc hết hạn.
- Payload của outbox không chứa tên hay số điện thoại (ADR-003), nên email lấy thông tin lúc gửi và không ghi vào log.

*Giai đoạn xong khi:* một người ngoài nhóm đặt bằng điện thoại, admin nhận email rồi xác nhận, khách nhận email kết quả.

## Giai đoạn 3: Nguồn cung thật

**3.1 Việc ngoài code, bắt đầu ngay**
- Phỏng vấn nhà cung cấp, chốt 5 đối tác. Với mỗi dịch vụ, hỏi đủ: giá, giờ, số chỗ, điểm hẹn, giới hạn tuổi, những gì đã gồm, chính sách hủy, ảnh được phép dùng, người liên hệ xác nhận đơn.

**3.2 Trang quản trị nhập đủ dữ liệu thật**
- Sửa được tên, mô tả, khu vực sau khi tạo. API đã hỗ trợ, form chưa có.
- Nhập tọa độ và ảnh. Ảnh cần chỗ lưu trữ: đề xuất Cloudflare R2 vì `PROJECT_PLAN.md` đã chọn cho KYC, dùng bucket riêng cho ảnh công khai; ghi vào ADR.
- Tạo lịch theo khoảng ngày thay vì từng giờ một, vì 20 dịch vụ × 30 ngày không nhập tay nổi.

**3.3 Điều kiện đăng bán**
- Supply từ chối `PUBLISHED` khi thiếu tên hoặc mô tả ở một trong hai ngôn ngữ, hoặc chưa có gói đang mở bán. Đây là tiêu chí nghiệm thu trong `PROJECT_PLAN.md` nhưng API chưa kiểm tra.
- Bản chạy thật không hiện dịch vụ `partnerRef = DEMO`.

*Giai đoạn xong khi:* một thành viên không viết code nhập xong một dịch vụ thật, có ảnh, vị trí và lịch 30 ngày.

## Giai đoạn 4: AI dùng dữ liệu thật

- Trợ lý và lịch trình đọc dịch vụ đang bán từ Supply. `app/catalog.ts` chỉ còn phần nhà hàng.
- AI chỉ trả về mã dịch vụ có trong danh sách vừa gửi. Mục trong lịch trình mở đúng trang chi tiết để đặt.
- Giới hạn 5 yêu cầu/phút mỗi tài khoản, lưu ngoài process. Đếm chi phí theo tháng, cảnh báo ở 70% và 90%, chạm trần 300.000đ thì chuyển sang lịch trình mẫu.
- Bộ golden test: 100% đúng schema, mã dịch vụ và an toàn; ít nhất 85% tình huống đúng lịch.

*Xong khi:* admin ngừng bán một dịch vụ thì lượt gợi ý kế tiếp không còn dịch vụ đó.

## Giai đoạn 5: Pilot

- Màn hình đánh giá sau khi hoàn thành. API đã có, web chưa có.
- Sentry để bắt lỗi và đo phễu xem → đặt → xác nhận → hoàn thành, không gửi thông tin cá nhân.
- Chạy bộ kiểm thử tay trong `PROJECT_PLAN.md` mục 12, phần thuộc các luồng đã làm.
- Phỏng vấn khách và đối tác sau khi dùng, tổng hợp cho phần pitch.

*Xong khi:* 5 đối tác, 20 dịch vụ, 50 tài khoản và 10 đơn hoàn thành.

---

## Chia việc

| Vai trò | Bắt đầu với | Tiếp theo |
| --- | --- | --- |
| Product/UX | 3.1 đối tác | Nhập dữ liệu thật, tuyển khách pilot |
| Frontend | 1.1 gộp nhánh | 3.2 trang quản trị, màn hình đánh giá |
| Backend/DevOps | 1.2 CI | 2.1 đến 2.3, 3.3 |

## Nhóm cần quyết định

1. **Zalo Mini App.** Tiêu chí nghiệm thu yêu cầu đặt được trên Zalo **và** web, nhưng hiện chỉ có khung rỗng. Đề xuất: chạy pilot bằng web trước, hỏi giảng viên xem Zalo có bắt buộc không. Nếu bắt buộc, làm song song giai đoạn 3 vì còn phải chờ Zalo xét duyệt.
2. **Tài khoản riêng cho đối tác.** Đề xuất: hoãn, admin xác nhận thay cho 5 đối tác đầu.
3. **Dịch vụ gửi email và lưu ảnh.** Cần tài khoản đứng tên nhóm.

## Chưa làm trong đợt này

Thanh toán thật (chờ legal gate, khách vẫn trả trực tiếp đối tác), coupon, subscription, đối soát, WebSocket và cảnh báo thời tiết.
