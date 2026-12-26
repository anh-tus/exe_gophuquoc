# Supply Service

Supply owns listings, offerings, dated inventory slots, and holds in the `supply` PostgreSQL schema. Admins create and publish inventory. Public readers only see published listings and active offerings. `prisma/seed.cjs` adds sample inventory tagged `partnerRef: DEMO` to a localhost database only.

## Local configuration

- `SUPPLY_DATABASE_URL`: PostgreSQL connection using `?schema=supply`.
- `SUPPLY_SERVICE_KEY`: private key shared with Booking Service for hold creation and transitions.
- `IDENTITY_SERVICE_URL`: used to verify that a signed-in account is an admin.
- `SUPPLY_ADMIN_KEY`: private admin API key for pilot inventory management. Do not expose it to browser clients.
- `SHOW_SAMPLE_LISTINGS`: only `true` shows listings tagged `DEMO` and lets customers book them. Leave it unset in production.
- `R2_ENDPOINT`, `R2_PHOTO_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `PHOTO_PUBLIC_URL`: photo upload, all or none. See `Docs/ADR-004-listing-photos.md`.

Keys are required; an unset key rejects protected requests. Run `pnpm --filter @pqlc/supply-service prisma:generate` after installing dependencies. Apply the service-owned migration only to the selected local or development database; never run it automatically against production.

## API

All paths start with `/v1`.

- `GET /listings` filters by `category` (`STAY`, `TOUR`, `TRANSPORT`, `SPA`, `LAUNDRY`), `query`, `area`, `date` (YYYY-MM-DD in Phú Quốc time), `minPriceVnd`, `maxPriceVnd`, and `guests`. `query` ignores accents and case.
- `GET /listings/:id` returns one published listing, offerings, and future slots.
- `POST /listings/:id/views` counts one view per listing and day, with nothing about the visitor. `GET /admin/views?days=30` returns the totals to admins.
- `POST /holds` requires `X-Service-Key` and `{offeringId,dateTime,quantity,idempotencyKey,bookingId?}`. The exact date-time must exist as an unblocked slot. The reply includes `id`, `expiresAt`, `unitPriceVnd`, `totalPriceVnd`, `category`, `cancellationPolicy`, `partnerRef`, and `status`. The trusted partner reference lets Booking validate the coupon sponsor. This is a 15-minute inventory hold, not a confirmed booking.
- `POST /holds/:id/confirm`, `/release`, and `/extend` require `X-Service-Key`. Release is repeatable and also returns the places of a confirmed hold. Extend succeeds at most once while active and unexpired, for up to two hours.
- `GET`/`POST /admin/listings`, `PATCH /admin/listings/:id`, `POST /admin/listings/:id/offerings`, `PATCH /admin/offerings/:id`, and `POST /admin/offerings/:id/slots` require a GOPU bearer token whose role is `ADMIN`, or `X-Admin-Key` from a server-side script.

- `POST /admin/photos` takes the photo as the request body and returns its public `url`.

Publishing needs a name and description in both languages and an active offering. Listings carry an optional meeting point (both languages together) and `minAge` (0 means every age). Offerings carry `includesVi`/`includesEn`, two lists of the same items in the same order. Null or an empty list means the partner has not told us yet, and clients must say so. Changing an offering's `cancellation` does not affect existing holds or bookings.

Hold creation uses a serializable database transaction and a unique idempotency key. Inventory counts confirmed holds and unexpired active holds. Expired holds stop consuming inventory even before their stored state is updated. The `capacity` on a slot cannot be reduced below reservations already made.

Pilot operations still need a scheduler to mark old active holds as `EXPIRED` for reporting; capacity calculation does not depend on that scheduler. Partner listing proposals and approval workflow need a separate authenticated partner/admin interface before exposing pilot inventory management outside trusted operators.
