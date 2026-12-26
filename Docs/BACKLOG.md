# Backlog kỹ thuật — các khoảng trống đã rà soát

Cập nhật: 2026-12-26. Danh sách này bổ sung cho `PROJECT_PLAN.md`: plan nói **sản phẩm** cần gì, file này nói **code hiện tại còn thiếu gì** để đạt được điều đó.

Đánh dấu `[x]` khi xong và ghi ngày. Mỗi mục nên có PR riêng, không gộp.

## P0 — Chặn luồng nghiệp vụ

- [x] **Nối public web với backend thật.** 2026-12-26.
      Danh mục, chi tiết, đăng nhập, đặt chỗ và đơn của tôi đều dùng API. Đặt chỗ đi qua `POST /v1/bookings/requests` theo ADR-003.
- [ ] **Trợ lý AI và lịch trình đọc từ Supply.** (Trang chủ đã xong, 2026-12-26.)
      Hai phần này vẫn dùng `app/catalog.ts`; đổi giá hoặc ngừng bán trong trang quản trị chưa ảnh hưởng tới chúng.
- [x] **Tự hết hạn đơn và trả chỗ.** 2026-12-26, `maintenance.service.ts` chạy mỗi phút.
- [ ] **Outbox publisher và thông báo.**
      `outboxEvent` được ghi nhưng chưa có bộ gửi, nên khách và admin phải tự mở trang để thấy thay đổi.
      Xong khi: event được đẩy đi ít nhất một lần (at-least-once) và có email/Zalo cho đơn mới, xác nhận, hủy.
- [x] **Xác nhận/từ chối + escalation 60 phút.** 2026-12-26, admin làm thay đối tác. Tài khoản đối tác chưa có.
- [x] **Bổ sung endpoint còn thiếu vào OpenAPI.** 2026-12-26. Bước diff trong CI thuộc mục CI bên dưới.

## P1 — Chất lượng và an toàn

- [ ] **CI.** `.github/workflows/ci.yml` đã có (2026-12-26): Prisma, lint, typecheck, build, test với Postgres. Còn lại: chạy lần đầu trên GitHub, bật bảo vệ nhánh, thêm OpenAPI diff.
- [x] **ESLint.** 2026-12-26, `pnpm lint` ở gốc repo. `no-explicit-any` tạm tắt cho `booking.service.ts` và `supply.service.ts`, bật lại khi có ValidationPipe.
- [ ] **Format toàn bộ bằng Prettier.** Đã có cấu hình. Chạy `pnpm format` trong một PR riêng sau khi gộp nhánh, rồi thêm `pnpm format:check` vào CI.
- [ ] **Rate limit AI theo tài khoản/IP.** `app/api/assistant/chat/route.ts` dùng mảng trong bộ nhớ (12 req/phút cho tất cả). Cần 5 req/phút mỗi tài khoản, lưu ngoài process.
- [ ] **Cost guard cho AI.** Đếm token, trần ngân sách tháng, cảnh báo 70%/90%, circuit breaker về template planner.
- [ ] **ValidationPipe + exception filter toàn cục.** Hiện mỗi controller tự validate `unknown`; error shape không khớp `ErrorResponse { code, message, correlationId }` trong OpenAPI.
- [ ] **Correlation ID + structured log.** `packages/observability` mới là stub; log đang dùng `console.*` rải rác.
- [ ] **Health check có kiểm tra dependency.** `/v1/health` hiện trả `{ status: 'ok' }` vô điều kiện, kể cả khi DB chết.
- [x] **BookingService dùng PrismaService.** 2026-12-26.
- [ ] **Validate env lúc khởi động.** Thiếu biến thì fail-fast thay vì trả 503 rải rác lúc runtime.
- [x] **Test cho phần rủi ro tiền/tồn kho.** 2026-12-26. Test cần database chỉ chạy khi đặt `SUPPLY_TEST_DATABASE_URL` / `BOOKING_TEST_DATABASE_URL`; CI phải đặt hai biến này.
- [x] **Xoá `*.spec.ts` chết.** 2026-12-26, các trường hợp còn thiếu đã chuyển vào `test/domain.cjs`.
- [ ] **Pagination.** `listings` dùng `take: 100` cứng, `bookings` trả toàn bộ.

## P2 — Đã xử lý trong đợt rà soát này

- [x] Xoá 9 component landing không còn trong cây import (`AiPlanResultView`, `SmartHero`, `ServiceEcosystem`, `CuratedSpots`, `PriceStandardTable`, `AiPlannerSection`, `AppDownloadCta`, `ExclusivePromoBanner`, `LiveWeatherStrip`) và `data/landing-data.ts` — nguồn dữ liệu dịch vụ thứ hai. 2026-11-02.
- [x] Gộp logic gọi AI vào `lib/assistant-client.ts`; gộp copy song ngữ vào `lib/i18n.ts`. 2026-11-02.
- [x] Tách widget chat nổi khỏi `home-landing.tsx` thành `components/landing/MiniChatWidget.tsx` (1325 → 1061 dòng) và làm widget song ngữ. 2026-11-02.
- [x] Sửa ngày mặc định `2026-05-15` (đã ở quá khứ) thành "ngày mai" theo múi giờ người dùng, thêm `min` cho input ngày. 2026-11-02.
- [x] Thay 8 chỗ `alert()` bằng toast (`components/ui/Toast.tsx`) hoặc hành động thật (mở Google Maps). 2026-11-02.
- [x] `<img>` → `next/image` (3 chỗ), thêm `sizes` và `fill`. 2026-11-02.
- [x] `ExtensionCleaner` chỉ chạy ở dev; đồng bộ `<html lang>` theo ngôn ngữ đang chọn; bổ sung metadata/OpenGraph. 2026-11-02.
- [x] Thêm `pretest: pnpm build` cho supply/booking để `pnpm test` chạy được từ clean checkout. 2026-11-02.

## P3 — Tài liệu

- [x] Viết lại `README.md` theo trạng thái thật (bảng "Đã có / Demo / Chưa có"). 2026-11-02.
- [x] `Docs/ADR-002-ai-assistant-placement.md`: lý do AI nằm ở Next.js route và điều kiện để chuyển sang Booking Service. 2026-11-02.
- [x] Cập nhật `AGENTS.md` khi có lint/CI thật. 2026-12-26.
- [ ] Bổ sung sơ đồ luồng booking (hold → deposit → confirm) vào `Docs/` bằng PlantUML hoặc Mermaid.
- [ ] Ghi ADR cho quyết định "một database, ba schema ở local" và "ba database riêng ở production".

## Ghi chú i18n

**Đã xong 2026-12-26:** `home-landing.tsx` được thay bằng `components/home/Home.tsx`, chuỗi nằm trong `lib/i18n.ts`. Ghi chú cũ: public web tự nhận là song ngữ nhưng `home-landing.tsx` vẫn còn nhiều chuỗi tiếng Việt viết cứng; `lang` chỉ ảnh hưởng một phần màn hình. Phần đã tách (widget chat, toast, header) dùng `lib/i18n.ts`. Việc chuyển toàn bộ landing sang dictionary nên làm cùng lúc với việc nối API thật, vì nội dung sẽ đổi theo dữ liệu.
