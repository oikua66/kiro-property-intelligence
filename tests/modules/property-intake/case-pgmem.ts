import { randomUUID } from 'node:crypto';
import { DataType, newDb } from 'pg-mem';
import type { Pool } from 'pg';

/**
 * In-memory Postgres with the columns the M3 + Inspection Case repositories use. Offline, no remote database.
 * pg-mem cannot run the real migration files (GIN, plpgsql); the column set mirrors infra/database/neon/*.sql.
 */
export function createCasePool(): Pool {
  const db = newDb({ autoCreateForeignKeyIndices: true });
  db.public.registerFunction({ name: 'gen_random_uuid', returns: DataType.uuid, implementation: () => randomUUID(), impure: true });
  db.public.registerFunction({ name: 'pg_advisory_xact_lock', args: [DataType.bigint], returns: DataType.integer, implementation: () => 0 });
  // pg-mem has no GUCs: set_config is a no-op here (RLS itself is tested on PGlite)
  db.public.registerFunction({ name: 'set_config', args: [DataType.text, DataType.text, DataType.bool], returns: DataType.text, implementation: (_k: string, v: string) => v, impure: true });
  let tick = 0;
  db.public.registerFunction({ name: 'clock_timestamp', returns: DataType.timestamptz, implementation: () => new Date(Date.now() + ++tick), impure: true });
  db.public.none(`
    create table properties (id uuid primary key default gen_random_uuid(), schema_version text not null default '0.1', current_record jsonb not null,
      created_at timestamptz not null default clock_timestamp(), updated_at timestamptz not null default clock_timestamp());
    create table property_sources (id uuid primary key default gen_random_uuid(), property_id uuid not null references properties(id) on delete cascade,
      source_type text not null, source_url text, external_id text, source_name text, raw_payload jsonb,
      retrieved_at timestamptz not null default clock_timestamp(), created_at timestamptz not null default clock_timestamp());
    create table property_events (id uuid primary key default gen_random_uuid(), property_id uuid not null references properties(id) on delete cascade,
      event_type text not null, payload jsonb not null default '{}', created_at timestamptz not null default clock_timestamp());
    create table property_snapshots (id uuid primary key default gen_random_uuid(), property_id uuid not null references properties(id) on delete cascade,
      schema_version text not null, record jsonb not null, reason text, created_at timestamptz not null default clock_timestamp());
    create table property_conflicts (id uuid primary key default gen_random_uuid(), property_id uuid not null references properties(id) on delete cascade,
      field_path text not null, claims jsonb not null, status text not null default 'open', resolution jsonb,
      created_at timestamptz not null default clock_timestamp(), resolved_at timestamptz);
    create table inspection_cases (id uuid primary key default gen_random_uuid(), property_id uuid not null references properties(id),
      status text not null default 'open', lang text not null default 'ru', profile jsonb not null, version integer not null default 1,
      access_hash text, created_at timestamptz not null default clock_timestamp(), updated_at timestamptz not null default clock_timestamp());
    create table inspection_sessions (id uuid primary key default gen_random_uuid(), case_id uuid not null references inspection_cases(id) on delete cascade,
      status text not null default 'active', lang text not null default 'ru', started_at timestamptz not null default clock_timestamp(), ended_at timestamptz);
    create table case_checklist_items (id uuid primary key default gen_random_uuid(), case_id uuid not null references inspection_cases(id) on delete cascade,
      session_id uuid not null references inspection_sessions(id) on delete cascade, code text not null, section text not null, title text not null,
      guidance text not null default '', source_rule text not null default 'manual', status text not null default 'not_checked', comment text not null default '',
      element text not null default 'general', title_i18n jsonb not null default '{}', guidance_i18n jsonb not null default '{}', basis text not null default 'general',
      created_at timestamptz not null default clock_timestamp(), updated_at timestamptz not null default clock_timestamp(), unique (session_id, code));
    create table inspection_evidence (id uuid primary key default gen_random_uuid(), case_id uuid not null, item_id uuid, kind text not null,
      storage_key text not null, mime_type text, sha256 text, captured_at timestamptz not null default clock_timestamp(),
      created_at timestamptz not null default clock_timestamp(), size_bytes bigint, status text not null default 'stored', deleted_at timestamptz,
      storage_backend text not null default 'unknown', storage_removed boolean not null default false);
    create table case_events (id uuid primary key default gen_random_uuid(), case_id uuid not null references inspection_cases(id) on delete cascade,
      event_type text not null, payload jsonb not null default '{}', created_at timestamptz not null default clock_timestamp());
    -- K-016 v0.2 (mirrors infra/database/neon/20261119000000_accounts_portfolios_v0_1.sql; the partial unique index on the
    -- default portfolio is not supported by pg-mem and is enforced by the repository code path that creates it)
    create table accounts (id uuid primary key default gen_random_uuid(), auth_user_id text not null unique, email text not null unique, email_verified_at timestamptz,
      lang text not null default 'ru', status text not null default 'active', created_at timestamptz not null default clock_timestamp());
    create table client_portfolios (id uuid primary key default gen_random_uuid(), owner_type text not null default 'account',
      owner_account_id uuid references accounts(id) on delete cascade, owner_workspace_id uuid, name text not null default '',
      is_default boolean not null default false, created_at timestamptz not null default clock_timestamp());
    create table portfolio_entries (id uuid primary key default gen_random_uuid(), portfolio_id uuid not null references client_portfolios(id) on delete cascade,
      case_id uuid not null unique references inspection_cases(id) on delete cascade, property_id uuid not null references properties(id),
      created_by_account_id uuid references accounts(id) on delete set null, created_at timestamptz not null default clock_timestamp());
    -- K-017 v0.2 (mirrors infra/database/neon/20261119010000_case_materials_v0_1.sql)
    create table case_materials (id uuid primary key default gen_random_uuid(), case_id uuid not null references inspection_cases(id) on delete cascade,
      source_id text not null, kind text not null, role text not null, source_class text not null, label text not null, mime_type text, size_bytes integer, sha256 text,
      storage_key text, storage_backend text, extraction text not null, note text not null default '', masking_version text,
      pd_status text not null default 'not_scanned', ai_allowed boolean not null default false, sent_to_ai boolean not null default false,
      status text not null default 'stored', deleted_at timestamptz, created_at timestamptz not null default clock_timestamp(), unique (case_id, source_id));
    create table material_derivatives (id uuid primary key default gen_random_uuid(), material_id uuid not null references case_materials(id) on delete cascade,
      kind text not null, storage_key text, sha256 text, masking_version text not null, detectors jsonb not null default '{}', ai_allowed boolean not null default false,
      reviewed_by_account_id uuid, reviewed_at timestamptz, created_at timestamptz not null default clock_timestamp(), unique (material_id, kind, masking_version));
    create table ai_analysis_runs (id uuid primary key default gen_random_uuid(), created_at timestamptz not null default clock_timestamp(),
      account_id uuid, case_id uuid, provider text not null, model text, input_chars integer not null, outcome text not null);
    create table account_deletion_requests (id uuid primary key default gen_random_uuid(), account_id uuid not null references accounts(id) on delete cascade,
      status text not null default 'requested', requested_at timestamptz not null default clock_timestamp());
    create table processing_confirmations (id uuid primary key default gen_random_uuid(), account_id uuid not null references accounts(id) on delete cascade,
      case_id uuid, terms_version text not null, scope text not null default 'materials', fictional_declared boolean not null default false,
      materials_count integer not null default 0, confirmed_at timestamptz not null default clock_timestamp());
  `);
  const { Pool: MemPool } = db.adapters.createPg();
  return new MemPool() as unknown as Pool;
}
