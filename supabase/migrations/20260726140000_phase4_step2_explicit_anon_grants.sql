-- Phase 4 Step 2 — explicit privileges for pre-auth anon/authenticated access.
-- Run in Supabase SQL Editor if vehicles writes still return:
--   permission denied for table vehicles (42501)

grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete on table public.vehicles to anon, authenticated, service_role;
grant select, insert, update, delete on table public.vehicle_documents to anon, authenticated, service_role;
grant select, insert, update, delete on table public.vehicle_costs to anon, authenticated, service_role;
grant select, insert, update, delete on table public.vehicle_deadlines to anon, authenticated, service_role;
grant select, insert, update, delete on table public.vehicle_history to anon, authenticated, service_role;
grant select, insert, update, delete on table public.drivers to anon, authenticated, service_role;
grant select, insert, update, delete on table public.driver_documents to anon, authenticated, service_role;
grant select, insert, update, delete on table public.driver_assignments to anon, authenticated, service_role;
grant select, insert, update, delete on table public.driver_leaves to anon, authenticated, service_role;
grant select, insert, update, delete on table public.maintenance_records to anon, authenticated, service_role;
grant select, insert, update, delete on table public.maintenance_attachments to anon, authenticated, service_role;

-- Confirm grants (optional check query):
-- select grantee, table_name, privilege_type
-- from information_schema.role_table_grants
-- where table_schema = 'public' and table_name = 'vehicles' and grantee in ('anon','authenticated')
-- order by grantee, privilege_type;
