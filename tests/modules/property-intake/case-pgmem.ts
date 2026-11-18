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
  `);
  const { Pool: MemPool } = db.adapters.createPg();
  return new MemPool() as unknown as Pool;
}
