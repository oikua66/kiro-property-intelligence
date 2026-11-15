import { randomUUID } from 'node:crypto';
import { DataType, newDb } from 'pg-mem';
import type { Pool } from 'pg';

/**
 * In-memory Postgres (pg-mem) for offline tests: no network, no remote database.
 * The DDL mirrors the columns used by the repository (see infra/database/neon/*.sql). pg-mem cannot run the real
 * migration files (GIN indexes, plpgsql), so a separate test checks that the migration contains every column used here.
 */
export function createTestPool(): { pool: Pool; caseId: string; otherCaseId: string; itemId: string; otherItemId: string } {
  const db = newDb({ autoCreateForeignKeyIndices: true });
  db.public.registerFunction({ name: 'gen_random_uuid', returns: DataType.uuid, implementation: () => randomUUID(), impure: true });
  let tick = 0;
  db.public.registerFunction({ name: 'clock_timestamp', returns: DataType.timestamptz, implementation: () => new Date(Date.UTC(2026, 10, 11, 12, 0, 0, ++tick)), impure: true });
  db.public.none(`
    create table inspection_cases (id uuid primary key default gen_random_uuid());
    create table case_checklist_items (id uuid primary key default gen_random_uuid(), case_id uuid not null references inspection_cases(id));
    create table case_events (id uuid primary key default gen_random_uuid(), case_id uuid not null references inspection_cases(id),
      event_type text not null, payload jsonb not null default '{}', created_at timestamptz not null default clock_timestamp());
    create table seller_questions (id uuid primary key default gen_random_uuid(), case_id uuid not null references inspection_cases(id),
      item_id uuid references case_checklist_items(id), question_text text not null, lang text not null default 'ru',
      priority text not null default 'normal' check (priority in ('low','normal','high')),
      created_at timestamptz not null default clock_timestamp(),
      status text not null default 'open' check (status in ('open','answered','no_answer')),
      version integer not null default 1, updated_at timestamptz not null default clock_timestamp(), deleted_at timestamptz);
    create table seller_answers (id uuid primary key default gen_random_uuid(), case_id uuid not null references inspection_cases(id),
      question_id uuid not null references seller_questions(id), answer_text text not null, lang text not null default 'ru',
      source text not null default 'typed' check (source in ('typed','voice','document')),
      created_at timestamptz not null default clock_timestamp(),
      verification text not null default 'seller_claim' check (verification = 'seller_claim'));
  `);
  const caseId = randomUUID(), otherCaseId = randomUUID(), itemId = randomUUID(), otherItemId = randomUUID();
  db.public.none(`insert into inspection_cases(id) values ('${caseId}'), ('${otherCaseId}');
    insert into case_checklist_items(id, case_id) values ('${itemId}', '${caseId}'), ('${otherItemId}', '${otherCaseId}');`);
  const { Pool: MemPool } = db.adapters.createPg();
  return { pool: new MemPool() as unknown as Pool, caseId, otherCaseId, itemId, otherItemId };
}
