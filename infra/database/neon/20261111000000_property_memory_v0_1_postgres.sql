-- M3 Property Memory v0.1 for plain PostgreSQL (Neon).
-- Adapted from infra/database/migrations/*supabase* originals (kept unchanged).
-- Differences: no RLS, no service_role/anon grants, no RPC functions
-- (atomic writes run as a single transaction inside NeonPropertyMemoryRepository).
-- Table and column names are identical to the Supabase schema.
-- Apply ONLY to the isolated test branch until MASTER approves otherwise.

create table if not exists public.properties (
  id uuid primary key default gen_random_uuid(),
  schema_version text not null default '0.1',
  current_record jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.property_sources (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  source_type text not null,
  source_url text,
  external_id text,
  source_name text,
  raw_payload jsonb,
  retrieved_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.property_events (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.property_snapshots (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  schema_version text not null,
  record jsonb not null,
  reason text,
  created_at timestamptz not null default now()
);

create table if not exists public.property_conflicts (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  field_path text not null,
  claims jsonb not null,
  status text not null default 'open' check (status in ('open','resolved','dismissed')),
  resolution jsonb,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create index if not exists idx_property_sources_property_id on public.property_sources(property_id);
create index if not exists idx_property_sources_external_id on public.property_sources(external_id) where external_id is not null;
create index if not exists idx_property_events_property_id_created_at on public.property_events(property_id, created_at desc);
create index if not exists idx_property_snapshots_property_id_created_at on public.property_snapshots(property_id, created_at desc);
create index if not exists idx_property_conflicts_property_id_status on public.property_conflicts(property_id, status);
create index if not exists idx_properties_current_record_gin on public.properties using gin(current_record);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_properties_updated_at on public.properties;
create trigger trg_properties_updated_at
before update on public.properties
for each row execute function public.set_updated_at();

comment on table public.properties is 'M3 canonical storage for M0 PropertyRecord JSON. Business schema remains defined by repository contract.';
comment on table public.property_sources is 'Source claims/provenance associated with a property.';
comment on table public.property_events is 'Append-only domain/audit events for property memory.';
comment on table public.property_snapshots is 'Historical snapshots of canonical PropertyRecord state.';
comment on table public.property_conflicts is 'Unresolved or resolved contradictory claims retained without silent overwrite.';
