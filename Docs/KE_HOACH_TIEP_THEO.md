# Kế hoạch phát triển tiếp

Cập nhật: 2026-12-26, tính từ nhánh `Dương`. Phạm vi sản phẩm vẫn theo [`PROJECT_PLAN.md`](../PROJECT_PLAN.md); việc kỹ thuật chi tiết ở [`BACKLOG.md`](./BACKLOG.md). File này chỉ trả lời: **làm gì trước, và khi nào thì coi là xong**.

## Đang ở đâu

Luồng tìm dịch vụ → đặt chỗ → admin xác nhận → phục vụ → hoàn thành đã chạy trên web, ở máy cá nhân, bằng dữ liệu mẫu.

Còn thiếu để có 10 đơn thật (mục tiêu pilot):

1. Nhánh `Dương` đang chờ gộp vào `develop` (PR 1). CI đã đạt trên GitHub 2026-12-26.
2. Web chưa chạy trên internet, chưa đăng nhập bằng Google thật.
3. Email báo đơn đã có code, nhưng chưa có tài khoản Resend nên chưa gửi thật.
4. Chưa có đối tác thật. Trang quản trị đã nhập đủ thông tin, ảnh, vị trí và lịch nhiều ngày; tải ảnh lên còn chờ tài khoản R2.
5. Báo lỗi qua Sentry đã có code, còn chờ tài khoản.
6. Trợ lý AI và lịch trình vẫn đọc danh mục mẫu, nên mặc định đã tắt.

## Các cách đã cân nhắc

| Cách | Được | Mất |
| --- | --- | --- |
| **Tạm tắt AI trên bản công khai, bật lại sau pilot (đã chọn)** | Ra internet sớm, không rủi ro chi phí hay thông tin sai | Pilot chưa có AI |
| Sửa AI trước khi ra internet | Pilot có đủ AI | Chậm đặt chỗ và nguồn cung, vốn được `PROJECT_PLAN.md` ưu tiên hơn |
| Giữ thứ tự cũ, AI vẫn mở | Không tốn việc | Khách thấy giá chưa xác minh; ai cũng gọi được Gemini, không có trần chi phí |

## Thứ tự làm

| Đợt | Kết quả | Phụ thuộc |
| --- | --- | --- |
| 1. Nền chung | Một nhánh chung, PR làm hỏng luồng đặt chỗ bị chặn | Không |
| 2. Mở web an toàn | Người ngoài nhóm đặt được, admin nhận email, AI tạm tắt | 1 |
| 3. Dịch vụ thật | 5 đối tác, 20 dịch vụ nhập bằng trang quản trị | 1; phỏng vấn đối tác làm **ngay từ bây giờ** |
| 4. Pilot | 10 đơn hoàn thành, có đánh giá | 2, 3 |
| 5. Bật lại AI | Chỉ gợi ý dịch vụ đang bán, có trần chi phí | 3 |

Đợt 2 và 3 làm song song được.

- Nếu sắp demo hoặc chấm điểm: chỉ làm đợt 1, 2 và vài dịch vụ thật.
- Nếu AI bắt buộc khi chấm: đưa đợt 5 lên ngay sau đợt 2.

---

## Đợt 1: Nền chung

Chi tiết: [`superpowers/plans/2026-12-26-nen-chung.md`](./superpowers/plans/2026-12-26-nen-chung.md).

- **CI** chạy cho mọi PR: Prisma, lint, typecheck, build, test, có Postgres thật. Thiếu database thì test giữ chỗ phải **lỗi**, không được bỏ qua.
- **ESLint và Prettier** dùng chung một cấu hình. Format toàn bộ trong một PR riêng, sau khi gộp nhánh.
- **Gộp nhánh:** PR `Dương` → `develop`. Nhánh này đã chứa toàn bộ `main`, `develop` và `Huy`.
- **Không merge `anh-tu`.** Nhánh đó có thư mục cache `.next-dev-backup-…` trong lịch sử và sửa các file giao diện `Dương` đã thay. Đã rà soát phần còn lại:
  - *Bỏ* `generateInstantConciergeReply`: khi Gemini chậm hơn 1,5 giây, nó trả lời thời tiết viết cứng ("nắng ráo, biển êm") như thể là hiện tại. Khách đi biển có thể tin.
  - *Bỏ* `map-url.ts`: web đã có bản đồ đảo và liên kết Google Maps.
  - *Để sang đợt 5* phần AI hỏi lại kèm lựa chọn (`choices`) và mô tả `/api/assistant/chat` trong OpenAPI.
  - *Để sang đợt 5* biến Gemini trong `compose.yaml` và phần README đi kèm.
  - *Để sang đợt 3* tìm kiếm không dấu ("bai sao" ra "Bãi Sao") trong `catalog-filter.ts`. Phải làm ở Supply vì danh mục nay tìm qua API.
  - *Bỏ* lọc theo điểm đánh giá: chưa có đánh giá thật, điểm trong danh mục mẫu là số minh họa.
  - Anh Tú xác nhận có cần giữ `price-table-view.tsx` và `SelectMenu.tsx` không.
- **Bảo vệ nhánh** trên GitHub: CI đạt và một người duyệt mới được merge. Chủ repo phải tự bật.

*Xong khi:* cả nhóm tách nhánh từ `develop`, và một PR cố tình làm hỏng test giữ chỗ bị chặn.

## Đợt 2: Mở web an toàn

Phần code: [`superpowers/plans/2026-12-26-mo-web-an-toan.md`](./superpowers/plans/2026-12-26-mo-web-an-toan.md).

**2.1 Service báo lỗi sớm** (xong 2026-12-26)
- Thiếu biến môi trường bắt buộc thì service dừng khi khởi động và ghi **tên** biến, không ghi giá trị.
- `/v1/health` kiểm tra database, trả 503 khi mất kết nối.
- Lỗi API theo đúng `ErrorResponse { code, message, correlationId }` trong OpenAPI.

**2.2 Tắt AI trên bản công khai** (xong 2026-12-26)
- Một công tắc phía server, mặc định **tắt**. Khi tắt, API trợ lý từ chối trước khi gọi Gemini và web ẩn lối vào trợ lý, lịch trình.
- Các chỗ khác không hiện khách sạn hay nhà hàng có tên thật kèm giá chưa xác minh.

**2.3 Triển khai** (chưa làm, cần tài khoản của nhóm)
- Theo `PROJECT_PLAN.md`: web ở Vercel, trang quản trị ở Cloudflare Pages, service ở Render, Postgres ở Neon.
- Migration chạy bằng lệnh có người bấm, không tự chạy khi deploy.
- Tạo project Firebase thật, bật đăng nhập Google, đặt `IDENTITY_ADMIN_EMAILS`.
- **Kiểm tra trước với Render free:** service ngủ thì bộ hẹn giờ mỗi phút của Booking cũng ngừng, đơn sẽ không tự hết hạn hoặc báo quá 60 phút. Cần gói không ngủ cho Booking, hoặc một lịch bên ngoài gọi endpoint bảo trì có khóa.

**2.4 Thông báo qua email** (code xong 2026-12-26, còn tài khoản Resend và tên miền gửi)
- Bộ gửi đọc `OutboxEvent`, gửi ít nhất một lần, thử lại khi lỗi, không gửi trùng khi thử lại.
- Admin nhận email khi có đơn mới và khi đơn quá 60 phút. Khách nhận khi đơn được xác nhận, bị GOPU hủy hoặc hết hạn. Khách tự hủy thì báo cho admin.
- Payload của outbox không chứa tên hay số điện thoại (ADR-003), nên email lấy thông tin lúc gửi và không ghi vào log.

*Xong khi:* một người ngoài nhóm đặt bằng điện thoại, admin nhận email rồi xác nhận, khách nhận email kết quả.

## Đợt 3: Dịch vụ thật

Phần code: [`superpowers/plans/2026-12-26-dich-vu-that.md`](./superpowers/plans/2026-12-26-dich-vu-that.md).

**3.1 Việc ngoài code, bắt đầu ngay**
- Phỏng vấn nhà cung cấp, chốt 5 đối tác. Với mỗi dịch vụ, hỏi đủ: giá, giờ, số chỗ, điểm hẹn, giới hạn tuổi, những gì đã gồm, chính sách hủy, ảnh được phép dùng, người liên hệ xác nhận đơn. Dùng [phiếu hỏi đối tác](./PHIEU_DOI_TAC.md).

**3.2 Trang quản trị nhập đủ dữ liệu thật**
- [x] Sửa tên, mô tả, khu vực; nhập tọa độ từ Google Maps; ảnh bằng đường dẫn `https`. 2026-12-26.
- [x] Tạo lịch theo khoảng ngày, thứ trong tuần và nhiều giờ. 2026-12-26.
- [x] Tải ảnh lên trực tiếp, lưu ở Cloudflare R2 ([ADR-004](./ADR-004-listing-photos.md)). Code xong 2026-12-26, còn tài khoản R2.
- [x] Khách tìm không dấu vẫn ra dịch vụ đúng. 2026-12-26.

**3.3 Điều kiện đăng bán** (xong 2026-12-26)
- Supply từ chối `PUBLISHED` khi thiếu tên hoặc mô tả ở một trong hai ngôn ngữ, hoặc chưa có gói đang mở bán.
- Dịch vụ `partnerRef = DEMO` chỉ hiện và đặt được khi `SHOW_SAMPLE_LISTINGS=true`; mặc định ẩn.

*Xong khi:* một thành viên không viết code nhập xong một dịch vụ thật, có ảnh, vị trí và lịch 30 ngày.

## Đợt 4: Pilot

Phần code: [`superpowers/plans/2026-12-26-pilot.md`](./superpowers/plans/2026-12-26-pilot.md).

- [x] **Trước đơn đầu tiên:** màn hình đánh giá sau khi hoàn thành, Sentry, và đo phễu xem → đặt → xác nhận → hoàn thành, không gửi thông tin cá nhân ([ADR-005](./ADR-005-pilot-measurement.md)). Code xong 2026-12-26, còn tài khoản Sentry.
- [ ] Chạy [bộ kiểm thử tay](./KIEM_THU_PILOT.md) trên bản đã lên internet.
- [ ] Phỏng vấn khách và đối tác sau khi dùng, tổng hợp cho phần pitch.

*Xong khi:* 5 đối tác, 20 dịch vụ, 50 tài khoản và 10 đơn hoàn thành.

## Đợt 5: Bật lại AI

- Trợ lý và lịch trình đọc dịch vụ đang bán từ Supply. Mã dịch vụ AI trả về phải nằm trong danh sách vừa gửi, và mở đúng trang để đặt.
- Giới hạn 5 yêu cầu/phút mỗi tài khoản, lưu ngoài process. Đếm chi phí theo tháng, cảnh báo ở 70% và 90%, chạm trần 300.000đ thì chuyển sang lịch trình mẫu.
- AI hỏi lại kèm 2–4 lựa chọn (ý tưởng từ `anh-tu`), bổ sung OpenAPI.
- Bộ golden test: 100% đúng schema, mã dịch vụ và an toàn; ít nhất 85% tình huống đúng lịch.

*Xong khi:* admin ngừng bán một dịch vụ thì lượt gợi ý kế tiếp không còn dịch vụ đó.

---

## Chia việc

| Vai trò | Bắt đầu với | Tiếp theo |
| --- | --- | --- |
| Product/UX | 3.1 đối tác | Nhập dữ liệu thật, tuyển khách pilot |
| Frontend | 2.2 tắt AI | 3.2 trang quản trị, màn hình đánh giá |
| Backend/DevOps | Đợt 1 | 2.1, 2.3, 2.4, 3.3 |

## Nhóm cần quyết định

1. **Zalo Mini App.** Tiêu chí nghiệm thu yêu cầu đặt được trên Zalo **và** web, nhưng hiện chỉ có khung rỗng. Đề xuất: chạy pilot bằng web trước, hỏi giảng viên xem Zalo có bắt buộc không. Nếu bắt buộc, làm song song đợt 3 vì còn phải chờ Zalo xét duyệt.
2. **Tài khoản riêng cho đối tác.** Đề xuất: hoãn, admin xác nhận thay cho 5 đối tác đầu.
3. **Dịch vụ gửi email và lưu ảnh.** Cần tài khoản đứng tên nhóm.

## Chưa làm trong kế hoạch này

Thanh toán thật (chờ legal gate, khách vẫn trả trực tiếp đối tác), coupon, subscription, đối soát, WebSocket và cảnh báo thời tiết.
