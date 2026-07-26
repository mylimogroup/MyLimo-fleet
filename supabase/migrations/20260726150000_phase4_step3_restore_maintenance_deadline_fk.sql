-- Phase 4 Step 3 — restore maintenance ownership FK on vehicle_deadlines.
-- Apply manually in Supabase SQL Editor AFTER Step 3 code is verified.
-- Do not apply until maintenance persistence is enabled and QA'd.
--
-- Step 2 dropped this FK so vehicles could write source_maintenance_id
-- before maintenance rows existed. With Step 3, insert maintenance first.

-- Clear orphan links left from the mock/hybrid period (safe no-op if clean).
update public.vehicle_deadlines d
set source_maintenance_id = null
where source_maintenance_id is not null
  and not exists (
    select 1
    from public.maintenance_records m
    where m.id = d.source_maintenance_id
  );

alter table public.vehicle_deadlines
  drop constraint if exists vehicle_deadlines_source_maintenance_id_fkey;

alter table public.vehicle_deadlines
  add constraint vehicle_deadlines_source_maintenance_id_fkey
  foreign key (source_maintenance_id)
  references public.maintenance_records (id)
  on delete set null;
