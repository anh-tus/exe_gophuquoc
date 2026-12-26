# Hướng dẫn cho agent và người phát triển

## Phạm vi starter

Đây là khung codebase. Không coi placeholder là nghiệp vụ đã triển khai. Không tự thêm payment, AI planner, booking workflow hay provider integration khi chưa có yêu cầu và quyết định sản phẩm tương ứng.

Trạng thái thật của từng phần nằm ở bảng đầu `README.md`. Hai điểm dễ nhầm nhất:

- Trợ lý AI, lịch trình và nhà hàng trên public web vẫn dùng `app/catalog.ts`; trang chủ, danh mục và đặt chỗ đã gọi backend.
- `frontend/zalo-mini` chỉ là shell. `frontend/operations-portal` chỉ dành cho admin, chưa có tài khoản đối tác.

Khoảng trống đã rà soát: `Docs/BACKLOG.md`. Quyết định về trợ lý AI: `Docs/ADR-002-ai-assistant-placement.md`.

## Kiến trúc
- Monorepo dùng pnpm workspace và Turborepo.
- Ứng dụng giao diện nằm trong `frontend/`; backend service nằm trong `backend/`; thư viện dùng chung nằm trong `packages/`.
- Frontend: Zalo Mini App React/Vite; public website Next.js; operations portal React/Vite.
- Backend: ba NestJS service độc lập; Identity, Supply và Booking sở hữu database/schema riêng.
- REST API version `/v1`; OpenAPI ở `packages/api-contracts` là nguồn sự thật.
- Không import persistence layer hoặc Prisma client của service khác. Trao đổi giữa service qua API/event contract, không đọc chéo database.
- Không thêm dependency vòng tròn giữa packages.

## Quy tắc dữ liệu và bảo mật

- Dùng biến môi trường cho secret; cập nhật `.env.example` bằng giá trị giả, không đưa secret thật vào git.
- Không ghi token, PII, payment payload hoặc nội dung xác thực vào log.
- Khi triển khai booking/payment: thiết kế idempotency, trạng thái rõ ràng, transaction/outbox và audit trước khi code.
- AI không được tự xác nhận booking hoặc thanh toán; dữ liệu gửi model phải tối thiểu hóa.
- Migration chỉ chạy với database local/dev đã chọn rõ; không chạy migration production tự động từ máy phát triển.

## Quy trình thay đổi

- Thay đổi API phải cập nhật OpenAPI và ghi chú tương thích client. Nếu endpoint đang chạy mà chưa có trong `openapi.yaml`, bổ sung cùng PR.
- Thay đổi schema phải nằm trong service sở hữu dữ liệu, kèm migration trong `backend/<service>/prisma/migrations`.
- Trước khi bàn giao, chạy trong phạm vi đã sửa (CI chạy lại tất cả cho mỗi PR):
  - `pnpm lint`
  - `pnpm typecheck`
  - `pnpm --filter <package> build`
  - `pnpm --filter <package> test` (supply/booking có `pretest: pnpm build`)
  - `pnpm prisma:validate` nếu chạm schema (cần ba biến `*_DATABASE_URL`)
  - Code cũ **chưa được format**: không chạy `pnpm format` trong PR tính năng, và đừng ghi là đã kiểm tra format.
  - Nếu test cần database bị bỏ qua ở máy bạn, nêu rõ trong mô tả PR.
- Tài liệu sản phẩm và quyết định nằm trong `PROJECT_PLAN.md` hoặc ADR; cập nhật khi quyết định nền tảng thay đổi.
- Chuỗi hiển thị mới cho trợ lý AI, toast, header đặt trong `frontend/public-web/lib/i18n.ts`, không thêm ternary ngôn ngữ rải rác.
