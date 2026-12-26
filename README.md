# GOPU — Go Phu Quoc, Go Paradise!

Monorepo cho đồ án EXE. **GOPU** lấy Phú Quốc làm điểm khởi đầu; định hướng dài hạn là mở rộng thương hiệu đến những điểm du lịch khác. MVP hiện tại chỉ phục vụ Phú Quốc. Logo gốc: `frontend/public-web/public/brand/gopu-logo.png`.

Tài liệu cần đọc trước khi code: [`PROJECT_PLAN.md`](./PROJECT_PLAN.md) (phạm vi, nghiệp vụ, roadmap), [`Docs/KE_HOACH_TIEP_THEO.md`](./Docs/KE_HOACH_TIEP_THEO.md) (việc cần làm tiếp), [`AGENTS.md`](./AGENTS.md) (quy ước kiến trúc), [`Docs/`](./Docs) (ADR và backlog).

## Trạng thái hiện tại

Đọc bảng này trước khi tin vào bất kỳ màn hình nào. "Demo" nghĩa là dữ liệu nằm trong trình duyệt, không có backend phía sau.

| Phần | Trạng thái | Ghi chú |
| --- | --- | --- |
| `frontend/public-web` | **Đã có** | Trang chủ, danh mục, đăng nhập bằng Google hoặc email và mật khẩu, đặt chỗ, đơn của tôi, đánh giá, thời tiết Open-Meteo, tỷ giá USD/VND. Chat GOPU AI (Gemini), lịch trình và nhà hàng mẫu **mặc định tắt**, bật bằng `ASSISTANT_ENABLED=true` |
| Dữ liệu dịch vụ trên web | **API thật, nội dung mẫu** | Danh mục đọc từ Supply. 15 dịch vụ seed có nhãn “Dữ liệu mẫu”. Trang chủ cũng đọc từ Supply; trợ lý AI, lịch trình và nhà hàng vẫn dùng `app/catalog.ts` |
| Đặt chỗ trên web | **Đã có** | Yêu cầu giữ chỗ 2 giờ, admin xác nhận, khách trả trực tiếp đối tác. Xem `Docs/ADR-003-partner-direct-booking.md` |
| `backend/identity-service` | **Đã có** | Firebase ID token → JWT nội bộ, `GET/PATCH /v1/auth/me`, quyền `ADMIN` theo danh sách email |
| `backend/supply-service` | **Đã có** | Listing/offering/slot, số chỗ còn lại, hold có idempotency + transaction Serializable, API quản trị |
| `backend/booking-service` | **Đã có luồng yêu cầu** | Yêu cầu, xác nhận, từ chối, hủy, tự hết hạn, review; email qua Resend khi đã cấu hình; SEPay chỉ **sandbox** |
| `frontend/zalo-mini` | **Shell** | Chỉ `main.tsx` + CSS, chưa có màn hình |
| `frontend/operations-portal` | **Đã có** | Đăng nhập admin, xử lý đơn, quản lý dịch vụ, ảnh (dán đường dẫn, hoặc tải lên khi đã cấu hình R2), vị trí, giá, lịch nhiều ngày và số liệu phễu. Chưa có tài khoản riêng cho đối tác |
| Thanh toán production | **Chưa bật** | Legal gate chưa xong; SEPay chỉ chạy sandbox, `PAYMENT_PRIVATE_STORAGE_URL` trống thì endpoint fail closed |
| CI, lint, format | **Có file, chưa chạy trên GitHub** | `.github/workflows/ci.yml` chạy cho mọi PR; ESLint và Prettier cấu hình ở gốc repo. Chưa format toàn bộ code |
| Thông báo Zalo, weather risk, partner portal | **Chưa có** | Xem `Docs/BACKLOG.md` |

Các khoảng trống P0/P1 đã rà soát được ghi ở [`Docs/BACKLOG.md`](./Docs/BACKLOG.md) kèm thứ tự ưu tiên.

## Yêu cầu

- Node.js 20.19+ và pnpm 9.15.9 (qua Corepack) nếu chạy trực tiếp trên máy.
- Docker Desktop đang chạy nếu dùng Docker Compose.

## Chạy đầy đủ chức năng trên máy (nên dùng)

Cần Docker Desktop và file `.env` ở thư mục gốc có `POSTGRES_PASSWORD`. Không cần tài khoản Firebase: đăng nhập dùng Firebase Auth emulator.

```powershell
pnpm install
docker compose up -d --wait postgres
pnpm dev:local
```

`dev:local` chạy migration, thêm dữ liệu mẫu cho 30 ngày tới, rồi bật ba service, website, trang quản trị và emulator. Tắt `pnpm dev:web` trước để tránh trùng cổng 3000. Chỉ chạy với database trên localhost.

- Website: http://localhost:3000. Bấm **Đăng nhập** → **Tạo tài khoản**, rồi mở link xác minh hiện trong cửa sổ đang chạy lệnh; hoặc **Tiếp tục với Google** → **Add new account** → nhập email bất kỳ.
- Quản trị: http://localhost:5174. Đăng nhập Google bằng `admin@gopu.local` (admin không dùng được mật khẩu, xem [ADR-006](./Docs/ADR-006-email-password-sign-in.md)).
- `pnpm db:setup` chỉ chạy migration và thêm dữ liệu mẫu.

## Chạy toàn bộ stack bằng Docker

Tạo `.env` từ `.env.example` rồi đặt mật khẩu riêng cho `POSTGRES_PASSWORD` (ký tự an toàn cho URL). Đặt thêm `FIREBASE_PROJECT_ID`, `IDENTITY_JWT_SECRET` (≥ 32 byte) và `SUPPLY_SERVICE_KEY` (một chuỗi ngẫu nhiên): thiếu một biến thì service cần nó sẽ dừng ngay, xem tên biến bằng `docker compose logs`. Giữ `.env` ngoài Git.

```powershell
docker compose up --build -d
docker compose ps
```

Mở http://localhost:3000. Xem log bằng `docker compose logs -f`; dừng bằng `docker compose down` (volume `postgres-data` được giữ lại).

Compose chạy public web, Identity, Supply, Booking và PostgreSQL. Đăng nhập trong Compose cần dự án Firebase thật và thông tin xác thực phía server, chưa được cấu hình sẵn; để thử đủ luồng hãy dùng `pnpm dev:local`. Zalo Mini App và operations portal **chưa** nằm trong Compose. Database Docker là `trip_trip` với ba schema `identity`, `supply`, `booking`, mở tại `127.0.0.1:5433` để xem bằng pgAdmin; PostgreSQL trên máy bạn ở cổng 5432 vẫn tách biệt.

`docker/postgres/init/001-schemas.sql` chỉ tạo schema khi volume mới được khởi tạo. **Compose không chạy Prisma migration** — chạy migration thủ công vào database dev đã chọn (xem bên dưới).

## Chạy trực tiếp trên máy

```powershell
corepack enable
pnpm install
pnpm dev:web
```

| Ứng dụng | Mặc định |
| --- | --- |
| Zalo Mini App shell (Vite) | http://localhost:5173 |
| Public web (Next.js) | http://localhost:3000 |
| Operations portal (Vite) | http://localhost:5174 |
| Identity API | http://localhost:3101/v1/health |
| Supply API | http://localhost:3102/v1/health |
| Booking API | http://localhost:3103/v1/health |

`pnpm dev:web`, `pnpm dev:zalo`, `pnpm dev:portal`, `pnpm dev:services`, hoặc `pnpm dev` cho tất cả. Các lệnh này **không có đăng nhập** nếu chưa tự đặt biến Firebase; muốn đăng nhập trên máy, dùng `pnpm dev:local`. Đừng chạy public web trực tiếp và container cùng lúc trên cổng 3000.

Backend chạy trực tiếp **không tự nạp** `.env` ở gốc repo. Khi cần chạy service ngoài Docker, export biến môi trường trong shell hoặc dùng `dotenv-cli`; đừng sửa code để đọc file `.env` riêng.

Health endpoint kiểm tra cả database và trả `503` khi mất kết nối. Service thiếu biến bắt buộc sẽ dừng ngay khi khởi động và in tên biến còn thiếu.

## Biến môi trường

Toàn bộ danh sách ở [`.env.example`](./.env.example). Nhóm chính:

| Nhóm | Biến |
| --- | --- |
| Database local | `IDENTITY_DATABASE_URL`, `SUPPLY_DATABASE_URL`, `BOOKING_DATABASE_URL` |
| Auth | `FIREBASE_PROJECT_ID`, `GOOGLE_APPLICATION_CREDENTIALS`, `IDENTITY_JWT_SECRET` (≥ 32 byte), `IDENTITY_ADMIN_EMAILS` (email quản trị, cách nhau bằng dấu phẩy) |
| Gọi nội bộ giữa service | `IDENTITY_SERVICE_URL`, `SUPPLY_SERVICE_URL`, `INTERNAL_SERVICE_KEY`, `SUPPLY_SERVICE_KEY`, `SUPPLY_ADMIN_KEY` |
| SEPay sandbox | `SEPAY_MODE`, `SEPAY_SANDBOX_MERCHANT_ID`, `SEPAY_SANDBOX_SECRET_KEY`, `SEPAY_SANDBOX_IPN_SECRET`, `PUBLIC_WEB_ORIGIN` |
| Email (Booking) | `RESEND_API_KEY`, `EMAIL_FROM` (ví dụ `GOPU <don@ten-mien>`), `BOOKING_NOTIFY_EMAILS` (admin nhận báo đơn, cách nhau bằng dấu phẩy). Đặt đủ ba biến hoặc bỏ cả ba |
| Dữ liệu mẫu (Supply) | `SHOW_SAMPLE_LISTINGS`: `true` mới hiện và cho đặt dịch vụ mẫu. `pnpm dev:local` và Compose bật sẵn; **không bật ở bản thật** |
| Ảnh dịch vụ (Supply) | `R2_ENDPOINT`, `R2_PHOTO_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `PHOTO_PUBLIC_URL`. Đặt đủ năm biến hoặc bỏ cả năm, xem [ADR-004](./Docs/ADR-004-listing-photos.md) |
| AI (chỉ server) | `ASSISTANT_ENABLED` (`true` mới bật), `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_FALLBACK_MODEL` — đặt trong `frontend/public-web/.env.local` |
| Báo lỗi (Sentry) | `SENTRY_DSN` (ba service), `NEXT_PUBLIC_SENTRY_DSN` (website), `VITE_SENTRY_DSN` (trang quản trị). Bỏ trống là tắt, xem [ADR-005](./Docs/ADR-005-pilot-measurement.md) |
| Public web | `NEXT_PUBLIC_IDENTITY_API_URL`, `NEXT_PUBLIC_SUPPLY_API_URL`, `NEXT_PUBLIC_BOOKING_API_URL`, `NEXT_PUBLIC_FIREBASE_*` |
| Operations portal | `VITE_IDENTITY_API_URL`, `VITE_SUPPLY_API_URL`, `VITE_BOOKING_API_URL`, `VITE_FIREBASE_*` |
| CORS | `PUBLIC_WEB_ORIGIN` (mặc định `http://localhost:3000`), `OPERATIONS_PORTAL_ORIGIN` (mặc định `http://localhost:5174`) |
| Test với database | `SUPPLY_TEST_DATABASE_URL`, `BOOKING_TEST_DATABASE_URL`: database bỏ đi được, đã migrate. Không đặt thì các test này được bỏ qua |

`GEMINI_API_KEY` tuyệt đối không đặt sau tiền tố `NEXT_PUBLIC_` và không commit.

## Database và migration

Local: một database `trip_trip`, ba schema, mỗi service chỉ nhận URL tới schema của mình.

| Service | Schema | Biến |
| --- | --- | --- |
| Identity | `identity` | `IDENTITY_DATABASE_URL` |
| Supply | `supply` | `SUPPLY_DATABASE_URL` |
| Booking | `booking` | `BOOKING_DATABASE_URL` |

Migration đã có sẵn trong `backend/*/prisma/migrations`. Chỉ chạy với database local/dev đã xác nhận tên:

```powershell
pnpm --filter @pqlc/identity-service exec prisma migrate dev --schema prisma/schema.prisma
pnpm --filter @pqlc/supply-service exec prisma migrate dev --schema prisma/schema.prisma
pnpm --filter @pqlc/booking-service exec prisma migrate dev --schema prisma/schema.prisma
```

Không chạy migration production từ máy phát triển. Kiểm tra schema bằng `pnpm prisma:validate`: không kết nối DB, nhưng cần đặt ba biến `*_DATABASE_URL`.

## Kiểm tra trước khi bàn giao

```powershell
pnpm lint                     # toàn repo
pnpm typecheck                # tất cả package
pnpm build                    # build toàn monorepo
pnpm prisma:validate          # validate 3 schema

pnpm test                     # tất cả package, hoặc chạy riêng từng package:
pnpm --filter @pqlc/public-web test
pnpm --filter @pqlc/identity-service test
pnpm --filter @pqlc/supply-service test    # có pretest: build trước khi chạy
pnpm --filter @pqlc/booking-service test   # có pretest: build trước khi chạy
```

Backend test chạy trên `dist/` nên cần build trước — các package đã có `pretest` lo việc này. Test giữ chỗ và đặt chỗ cần `SUPPLY_TEST_DATABASE_URL`, `BOOKING_TEST_DATABASE_URL`: ở máy bạn, thiếu biến thì chúng được bỏ qua; trong CI, thiếu biến thì lỗi.

Không chạy `pnpm format` trong PR tính năng: code cũ chưa được format, nên việc đó làm một lần trong PR riêng.

## Bản đồ tài liệu

| Tài liệu | Nội dung |
| --- | --- |
| `PROJECT_PLAN.md` | Phạm vi MVP, nghiệp vụ, KPI, roadmap 16 tuần, rủi ro |
| `AGENTS.md` | Quy ước kiến trúc, ranh giới service/database, quy trình thay đổi |
| `Docs/ADR-001-customer-booking.md` | Ranh giới booking, state machine, thanh toán sandbox |
| `Docs/ADR-002-ai-assistant-placement.md` | Vì sao trợ lý AI đang nằm ở Next.js route thay vì booking-service |
| `Docs/ADR-003-partner-direct-booking.md` | Luồng yêu cầu đặt chỗ, trạng thái đơn, phân quyền admin |
| `Docs/BACKLOG.md` | Các khoảng trống đã rà soát (P0/P1) và thứ tự ưu tiên |
| `frontend/public-web/DESIGN.md` | Màu, typography, quy tắc thị giác của public web |
| `frontend/public-web/PRODUCT.md` | Người dùng, nguyên tắc nội dung (không trình bày dữ liệu chưa xác minh như dữ liệu thật) |

## Nguyên tắc

- Mỗi service sở hữu schema riêng; không đọc chéo database, chỉ trao đổi qua API/event.
- OpenAPI ở `packages/api-contracts/openapi.yaml` là nguồn hợp đồng. Thêm hoặc đổi endpoint thì sửa file này trong cùng PR.
- Không commit `.env`, secret, dữ liệu khách hàng hoặc chứng từ thanh toán.
- Không hiển thị giá/giờ/chỗ chưa xác minh như dữ liệu thật. Dữ liệu minh họa phải được đánh dấu trong UI.
- AI chỉ đề xuất; không có tool tạo/huỷ/thanh toán booking.

## Mã nguồn

Repository: [anh-tus/exe_gophuquoc](https://github.com/anh-tus/exe_gophuquoc), nhánh chính `main`.

```powershell
git clone https://github.com/anh-tus/exe_gophuquoc.git
cd exe_gophuquoc
```
