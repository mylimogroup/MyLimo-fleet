-- MyLimo Fleet — Phase 4 Step 1 foundation schema
-- Aligns with Phase 1–3 domain models (documents, costs/VAT, deadlines ownership,
-- maintenance sync links, manual operational_status).
-- Auth / RLS policies intentionally deferred.

create extension if not exists "pgcrypto";

-- ─── Vehicles ───────────────────────────────────────────────────────────────

create table if not exists public.vehicles (
  id uuid primary key default gen_random_uuid(),
  license_plate text not null,
  brand text not null,
  model text not null,
  version text not null default '',
  year integer not null default 0,
  first_registration_date date,
  vin text not null default '',
  current_mileage integer not null default 0 check (current_mileage >= 0),
  last_mileage_update_date date,
  notes text not null default '',
  purchase_date date,
  purchase_price numeric(12, 2),
  operational_status text not null default 'available'
    check (
      operational_status in (
        'available',
        'in_service',
        'in_maintenance',
        'out_of_service',
        'unavailable'
      )
    ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint vehicles_license_plate_unique unique (license_plate)
);

create index if not exists vehicles_operational_status_idx
  on public.vehicles (operational_status);

-- ─── Vehicle documents (Phase 1) ────────────────────────────────────────────

create table if not exists public.vehicle_documents (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles (id) on delete cascade,
  category text not null,
  document_number text not null default '',
  issue_date date,
  expiration_date date,
  issuer text not null default '',
  cost numeric(12, 2),
  notes text not null default '',
  pdf_url text,
  pdf_name text,
  file_storage_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists vehicle_documents_vehicle_id_idx
  on public.vehicle_documents (vehicle_id);

create index if not exists vehicle_documents_category_idx
  on public.vehicle_documents (vehicle_id, category);

-- ─── Vehicle costs + Italian VAT (Costs module) ─────────────────────────────

create table if not exists public.vehicle_costs (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles (id) on delete cascade,
  date date not null,
  category text not null,
  description text not null default '',
  supplier text not null default '',
  net_amount numeric(12, 2),
  vat_amount numeric(12, 2),
  vat_rate numeric(5, 2),
  total_amount numeric(12, 2) not null,
  mileage integer,
  notes text not null default '',
  invoice_pdf_url text,
  invoice_pdf_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists vehicle_costs_vehicle_id_idx
  on public.vehicle_costs (vehicle_id);

create index if not exists vehicle_costs_date_idx
  on public.vehicle_costs (vehicle_id, date desc);

-- ─── Vehicle deadlines (document / maintenance / manual ownership) ──────────

create table if not exists public.vehicle_deadlines (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles (id) on delete cascade,
  category text not null,
  label text not null,
  due_date date,
  target_mileage integer,
  notes text not null default '',
  source_maintenance_id uuid,
  source_document_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint vehicle_deadlines_source_exclusivity check (
    not (
      source_maintenance_id is not null
      and source_document_id is not null
    )
  )
);

create index if not exists vehicle_deadlines_vehicle_id_idx
  on public.vehicle_deadlines (vehicle_id);

create index if not exists vehicle_deadlines_source_maintenance_idx
  on public.vehicle_deadlines (source_maintenance_id)
  where source_maintenance_id is not null;

create index if not exists vehicle_deadlines_source_document_idx
  on public.vehicle_deadlines (source_document_id)
  where source_document_id is not null;

-- ─── Vehicle history ────────────────────────────────────────────────────────

create table if not exists public.vehicle_history (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles (id) on delete cascade,
  type text not null,
  description text not null,
  timestamp timestamptz not null default now()
);

create index if not exists vehicle_history_vehicle_id_idx
  on public.vehicle_history (vehicle_id, timestamp desc);

-- ─── Drivers ────────────────────────────────────────────────────────────────

create table if not exists public.drivers (
  id uuid primary key default gen_random_uuid(),
  photo_url text,
  first_name text not null,
  last_name text not null,
  email text not null default '',
  phone text not null default '',
  date_of_birth date,
  address text not null default '',
  tax_code text not null default '',
  languages text[] not null default '{}',
  driving_license_number text not null default '',
  driving_license_expiration date,
  cqc_expiration date,
  ncc_license_number text,
  ncc_license_expiration date,
  medical_certificate_expiration date,
  status text not null default 'active',
  assigned_vehicle_id uuid references public.vehicles (id) on delete set null,
  hire_date date,
  contract_type text not null default 'employee',
  employee_id text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists drivers_status_idx on public.drivers (status);

create table if not exists public.driver_documents (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references public.drivers (id) on delete cascade,
  name text not null,
  type text not null,
  category text not null,
  url text not null,
  uploaded_at timestamptz not null default now()
);

create index if not exists driver_documents_driver_id_idx
  on public.driver_documents (driver_id);

create table if not exists public.driver_assignments (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references public.drivers (id) on delete cascade,
  vehicle_id uuid not null references public.vehicles (id) on delete cascade,
  start_date date not null,
  end_date date,
  notes text not null default ''
);

create index if not exists driver_assignments_driver_id_idx
  on public.driver_assignments (driver_id);

create table if not exists public.driver_leaves (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references public.drivers (id) on delete cascade,
  type text not null,
  start_date date not null,
  end_date date not null,
  status text not null default 'approved',
  notes text not null default ''
);

create index if not exists driver_leaves_driver_id_idx
  on public.driver_leaves (driver_id);

-- ─── Maintenance (Phase 2) ──────────────────────────────────────────────────

create table if not exists public.maintenance_records (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles (id) on delete cascade,
  category text not null,
  status text not null
    check (status in ('completed', 'cancelled')),
  description text not null default '',
  workshop text not null default '',
  completed_date date not null,
  mileage integer not null check (mileage >= 0),
  labour_cost numeric(12, 2) not null default 0,
  total_cost numeric(12, 2) not null default 0,
  notes text not null default '',
  invoice_pdf_url text,
  invoice_pdf_name text,
  tire_details jsonb,
  recurrence jsonb,
  generated_deadline_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists maintenance_records_vehicle_id_idx
  on public.maintenance_records (vehicle_id);

create index if not exists maintenance_records_completed_date_idx
  on public.maintenance_records (vehicle_id, completed_date desc);

-- Optional FK from deadlines → maintenance (added after both tables exist)
alter table public.vehicle_deadlines
  drop constraint if exists vehicle_deadlines_source_maintenance_id_fkey;

alter table public.vehicle_deadlines
  add constraint vehicle_deadlines_source_maintenance_id_fkey
  foreign key (source_maintenance_id)
  references public.maintenance_records (id)
  on delete set null;

alter table public.vehicle_deadlines
  drop constraint if exists vehicle_deadlines_source_document_id_fkey;

alter table public.vehicle_deadlines
  add constraint vehicle_deadlines_source_document_id_fkey
  foreign key (source_document_id)
  references public.vehicle_documents (id)
  on delete set null;

create table if not exists public.maintenance_attachments (
  id uuid primary key default gen_random_uuid(),
  maintenance_id uuid not null
    references public.maintenance_records (id) on delete cascade,
  name text not null,
  type text not null,
  url text not null,
  uploaded_at timestamptz not null default now()
);

create index if not exists maintenance_attachments_maintenance_id_idx
  on public.maintenance_attachments (maintenance_id);

-- NOTE: RLS / auth policies are intentionally not created in Step 1.
-- Apply migration in Supabase SQL editor or via supabase db push.
