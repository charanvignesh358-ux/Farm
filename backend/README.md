# FarmXT Supabase backend

This service adds a secure API to the supplied static FarmXT frontend. It is deliberately separate from the existing HTML so it can be configured and deployed without overwriting the frontend's current localStorage prototype.

## Quick start

1. Create a Supabase project.
2. In the Supabase SQL editor, run [`supabase/migrations/20261225_001_farmxt_schema.sql`](./supabase/migrations/20261225_001_farmxt_schema.sql), then [`supabase/migrations/20261225_002_service_role_grants.sql`](./supabase/migrations/20261225_002_service_role_grants.sql). The second file is safe and also required for an already-created project.
3. In Supabase Auth, enable phone sign-in and configure an SMS provider. Add the allowed site URL(s) to Auth redirect URLs.
4. Copy `.env.example` to `.env` and set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and the **server-only** `SUPABASE_SERVICE_ROLE_KEY`.
5. Run `npm install`, then `npm test` and `npm run dev`.

The service listens on `http://localhost:3001` by default and serves the supplied
static FarmXT website at `http://localhost:3001/final.html`. Do not open the HTML
files directly with `file:///...`; browser security blocks those pages from using
the API. `GET /health` is public.

## API outline

| Area | Endpoint |
| --- | --- |
| Authentication | `POST /api/auth/request-otp`, `POST /api/auth/verify-otp` |
| Profile | `GET /api/me`, `PUT /api/me/profile` |
| Listings | `GET /api/listings`, `GET /api/listings/:id`, `POST /api/listings` |
| Orders | `POST /api/orders`, `GET /api/orders/mine`, `PATCH /api/orders/:id/cancel` |
| Buyer requirements | `GET /api/requirements`, `POST /api/requirements` |
| Farmer inventory | `GET /api/listings/mine`, `PATCH /api/listings/:id` |
| Farmer order actions | `PATCH /api/orders/:id/farmer-status` |
| Reports | `POST /api/reports` |
| Favorites | `GET /api/favorites`, `POST /api/favorites/:listingId`, `DELETE /api/favorites/:listingId` |
| Admin | `GET /api/admin/dashboard`, `GET /api/admin/users`, `PATCH /api/admin/users/:id`, `GET /api/admin/orders`, `GET /api/admin/listings`, `PATCH /api/admin/listings/:id`, `GET /api/admin/reports`, `PATCH /api/admin/orders/:id/status` |

All non-public endpoints require `Authorization: Bearer <Supabase access token>`. The server checks the token and role even though the database also has RLS policies.

## Connecting the supplied HTML

The existing pages currently use localStorage. Include `frontend-api.js` before a page's existing script and replace a localStorage write with the matching `window.FarmXTApi` call. Do this one page at a time after the Supabase credentials and SMS provider are live. A service-role key must never be added to an HTML file.

Example:

```html
<script src="frontend-api.js"></script>
```

For authenticated calls, save only the Supabase access token in memory or use the official Supabase browser client session handling. The included helper accepts a token supplied by the caller; it does not persist secrets.

## Deployment notes

- Configure `CORS_ORIGIN` with the exact frontend origin(s), comma-separated. Do not use `*` in production.
- Run the migration before deploying the API.
- Keep `SUPABASE_SERVICE_ROLE_KEY` only in the API host's secret store.
- The `farm-documents` bucket is private; listing images are public by design.
- Aadhaar verification is intentionally not implemented. It requires an approved provider and explicit privacy/legal design; only a verification status and document metadata are stored.
