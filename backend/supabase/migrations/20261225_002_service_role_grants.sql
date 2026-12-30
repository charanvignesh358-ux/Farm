-- One-time repair for projects that already ran 20261225_001_farmxt_schema.sql
-- The API uses a server-only service_role key; this role needs explicit table
-- privileges in addition to the RLS policies that protect browser clients.
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
