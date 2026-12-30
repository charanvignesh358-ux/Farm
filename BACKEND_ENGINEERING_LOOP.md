# FarmXT backend engineering loop

## Working prompt

You are the backend engineer for an existing static FarmXT frontend. Build a secure, maintainable Supabase-backed API without replacing or damaging the frontend. Work in small vertical slices. For every slice: (1) identify the exact frontend data contract, (2) implement database schema, authorization, and endpoint together, (3) validate inputs and enforce ownership/roles server-side, (4) run the smallest relevant automated check, (5) record the result and any remaining integration work. Never store passwords, Aadhaar numbers, document contents, or access tokens in localStorage. Use Supabase Auth for sessions, Storage for uploads, and Row Level Security as a second line of defense. Do not expose the Supabase service-role key to the browser. Stop once the agreed work is complete or the working-context budget reaches 90%; write a plain-text handoff describing what was built, what was verified, and what still needs configuration.

## Completed slices (already in this repo)

1. Platform foundation: environment configuration, health check, request validation, error responses, Supabase client, and schema migration.
2. Identity and profiles: phone OTP request/verification, roles, and protected profile updates.
3. Farmer listings: image upload to Storage and public listing search/read endpoints.
4. Buyer ordering: stock-safe order creation, order history, and cancellation rules.
5. Bulk requirements and administrator dashboard counters plus admin order-status updates.

## Remaining slices for this loop

6. Farmer order lifecycle: load a farmer's order items from Supabase; accept, reject (restore stock), and ship with ownership checks.
7. Farmer own listings: `GET /api/listings/mine` so dashboards can show live inventory.
8. Administrator directories: list farmers, clients, listings, and orders; allow name/village edits; deactivate listings instead of deleting accounts.
9. Safety reports: authenticated report create and administrator report read.
10. Client favorites: persist favorite listings in Supabase instead of localStorage.

## Acceptance checks

- New SQL is additive, valid PostgreSQL for Supabase, and enables RLS on new tables.
- Protected routes reject missing/invalid tokens and unauthorized roles.
- Farmer status changes are limited to owned pending/confirmed orders and restore stock on reject.
- Automated unit tests cover new validation rules; source files pass syntax checks.
- A handoff log names each completed slice and the checks run.
