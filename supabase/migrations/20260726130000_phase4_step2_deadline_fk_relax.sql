-- Phase 4 Step 2 follow-up migration
-- 1) Relax deadline ownership FKs until maintenance records are persisted.
-- 2) Grant anon/authenticated table access for pre-auth development
--    (RLS/auth policies intentionally deferred).

alter table public.vehicle_deadlines
  drop constraint if exists vehicle_deadlines_source_maintenance_id_fkey;

alter table public.vehicle_deadlines
  drop constraint if exists vehicle_deadlines_source_document_id_fkey;

grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete on all tables in schema public
  to anon, authenticated, service_role;

grant usage, select, update on all sequences in schema public
  to anon, authenticated, service_role;

alter default privileges in schema public
  grant select, insert, update, delete on tables
  to anon, authenticated, service_role;

alter default privileges in schema public
  grant usage, select, update on sequences
  to anon, authenticated, service_role;
