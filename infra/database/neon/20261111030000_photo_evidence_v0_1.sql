-- K-005: photo evidence metadata (files live in a private object store, never in Postgres).
-- Additive/idempotent. Apply ONLY to the Neon `development` branch until MASTER approves otherwise.

alter table public.inspection_evidence add column if not exists size_bytes bigint;
alter table public.inspection_evidence add column if not exists status text not null default 'stored';
alter table public.inspection_evidence add column if not exists deleted_at timestamptz;
alter table public.inspection_evidence add column if not exists storage_backend text not null default 'unknown';
alter table public.inspection_evidence add column if not exists storage_removed boolean not null default false;

alter table public.inspection_evidence drop constraint if exists inspection_evidence_status_check;
alter table public.inspection_evidence
  add constraint inspection_evidence_status_check check (status in ('pending','stored','deleted'));
alter table public.inspection_evidence drop constraint if exists inspection_evidence_size_check;
alter table public.inspection_evidence
  add constraint inspection_evidence_size_check check (size_bytes is null or (size_bytes > 0 and size_bytes <= 10485760));

-- The same image cannot be attached twice to one checklist item (deleted rows do not count).
create unique index if not exists uq_evidence_item_sha
  on public.inspection_evidence(item_id, sha256) where status <> 'deleted' and item_id is not null;
create index if not exists idx_evidence_item on public.inspection_evidence(item_id) where status <> 'deleted';
create index if not exists idx_evidence_status on public.inspection_evidence(status, created_at);
