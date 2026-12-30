# FarmXT backend implementation record

## 2026-12-25 — completed slices

1. Foundation — added Express API configuration, strict environment validation, CORS allow-listing, JSON limits, structured errors, health endpoint, and a server-only Supabase client.
2. Identity and profiles — added phone OTP request/verify endpoints, role-restricted profile changes, private document uploads, and schema triggers that prevent self-service admin sign-up.
3. Listings — added public listing read/search endpoints and farmer-only multipart image uploads with MIME, size, ownership, and stock validation.
4. Orders — added client-only order creation and cancellation, with PostgreSQL functions that lock each listing before stock decrement/release.
5. Requirements/admin — added bulk-buyer requirement publishing, farmer/buyer reads, admin dashboard counts, and administrator-only order-status changes.

## Checks performed

- `npm install`: installed runtime dependencies and generated `package-lock.json`; the audit reported 0 vulnerabilities. The deprecated Multer 1 package was then replaced with maintained Multer 2.
- `npm test`: 7/7 validation tests passed. They cover phone normalization, safe role denial, existing-user OTP, server-promoted administrator OTP, listing inventory/type, duplicate order lines, and past delivery dates.
- `npm run check`: Node syntax checks passed for the API entrypoints and validation module.
- Application-load smoke check: imported the full Express application with installed dependencies successfully.
- HTTP smoke check: started the application on a loopback ephemeral port and received `200 {"status":"ok"}` from `GET /health`.
- Manual schema review: application tables enable RLS, private documents and public listing-images buckets are created, and RPC execution is granted only to `service_role`.

## Required before live use

1. Enable/configure Supabase phone authentication with an SMS provider.
2. Set real server environment secrets from `.env.example`; do not commit `.env`.
3. Create the first administrator manually by changing a trusted profile's role in the Supabase SQL editor. There is no public admin creation endpoint.
4. Configure a production frontend origin and deploy the API before using these browser pages outside localhost.

## 2026-12-25 — Supabase compatibility adjustment

- The first live SQL-editor attempt showed Supabase Storage's `owner_id` column is text in this project, while `auth.uid()` is UUID. The migration now casts `auth.uid()` to text in the two Storage ownership policies. The failed statement batch was atomic; a verification query confirmed no FarmXT tables, buckets, or policies were created before the correction.
- The schema models role, produce type, order status, and payment method as constrained text columns, preserving the permitted values without coupling the API to PostgreSQL enum types.

## 2026-12-25 — live Supabase deployment

- Created the `FarmXT-Backend` Supabase project and applied `supabase/migrations/20261225_001_farmxt_schema.sql` successfully.
- Ran a live verification query. It returned `profiles`, `listings`, `orders`, and `bulk_requirements`; both `listing-images` and `farm-documents` storage buckets exist; and the Storage update-ownership policy exists.
- Corrected the farmer order-read policy before deployment so it compares each order item against the outer order ID.

## 2026-12-25 — frontend integration and live follow-up

- Added `farmxt-auth.js` and `farmxt-features.js`. The farmer, client, and bulk-buyer signup/login pages now request and verify real Supabase SMS OTPs; the legacy dashboard keys are retained only as a display compatibility mirror after verification.
- Connected farmer listings, public marketplace reads, bulk-buyer requirements, client checkout/cancellation, and admin dashboard counts to the API. The former browser-generated OTP and local admin-password flow are no longer used.
- Updated the migration with explicit `service_role` table/sequence grants. A live query exposed the missing grant on the already-deployed project; this grant still needs applying in the Supabase SQL editor. The dashboard session is currently signed out, so it could not be applied automatically.
- Local runtime checks passed: `GET /health` returned `200 {"status":"ok"}`. The live listings request reached Supabase and correctly identified the missing database grant.

## 2026-12-30 — remaining slices (farmer orders, admin directories, reports, favorites)

6. Farmer order lifecycle — `PATCH /api/orders/:id/farmer-status` with `accept`, `reject`, and `ship`. Reject restores listing stock through `farmer_update_order_status`. Farmer orders page now loads from `/api/orders/mine`.
7. Farmer listings — `GET /api/listings/mine` and farmer `PATCH /api/listings/:id` for quantity, price, name, and active flag.
8. Administrator directories — list/edit farmers and clients, list/update/deactivate listings, list/update orders. User accounts are not hard-deleted.
9. Reports — authenticated `POST /api/reports` and admin `GET /api/admin/reports`.
10. Favorites — `favorite_listings` table plus client GET/POST/DELETE endpoints, wired from marketplace and favorites pages.

### SQL to apply

Run `supabase/migrations/20261230_003_remaining_features.sql` in the Supabase SQL editor after the 2026-12-25 migrations.

### Checks performed this slice

- `npm test`: 11/11 passed (previous 7 plus farmer order actions, report payload, and admin listing patch including zero stock).
- `npm run check`: Node syntax passed for server, app, validation, orders, listings, admin, reports, and favorites.
- Application-load smoke check: created the Express app in-process and received `200 {"status":"ok"}` from `GET /health`.

## 2026-12-30 — interests, tracking, profiles

- Added `requirement_interests` migration and buyer/farmer interest endpoints.
- Wired bulk-buyer dashboard, farmer interest button, track-order page, and profile saves.
- Checks for this slice are the follow-up `npm test` and `npm run check`.

## 2026-12-30 — payments and community

- Added test payment records that refuse card and bank secrets and require the amount to match the client's order.
- Added community posts, one like per member, and comments.
- Wired `payment.html` and `community_feed.html`.
- Migration: `20261230_005_payments_and_community.sql`.
