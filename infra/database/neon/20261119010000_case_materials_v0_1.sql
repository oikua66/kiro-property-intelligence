-- K-017: case materials (documents, texts, images, prepared sets) and AI analysis runs. Additive only (new tables).
-- NOT applied to any remote database by this change. Apply to the Neon `development` branch only after owner approval.
-- Originals live only in EvidenceStorage (key cases/<case>/materials/<id>.<ext>); this table holds metadata, no content.

create table if not exists public.case_materials (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.inspection_cases(id) on delete cascade,
  source_id text not null,                                   -- id used in the overview citations
  kind text not null check (kind in ('text','pdf','image','url','sample')),
  role text not null check (role in ('listing','seller','official')),
  label text not null,
  mime_type text,
  size_bytes integer,
  sha256 text,
  storage_key text,                                          -- null when nothing is stored (url)
  storage_backend text,
  extraction text not null check (extraction in ('text','extracted','no_text','unreadable','not_analysed','not_supported')),
  note text not null default '',
  sent_to_ai boolean not null default false,                 -- true only when this material's masked text went to an external AI
  status text not null default 'stored' check (status in ('stored','failed','not_stored')),
  created_at timestamptz not null default now(),
  unique (case_id, source_id)
);
create index if not exists idx_case_materials_case on public.case_materials(case_id, created_at);

-- Spending cap and audit of external AI calls. No prompt, no answer, no personal data.
create table if not exists public.ai_analysis_runs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  account_id uuid references public.accounts(id) on delete set null,
  case_id uuid references public.inspection_cases(id) on delete set null,
  provider text not null,
  model text,
  input_chars integer not null,
  outcome text not null check (outcome in ('used','failed'))
);
create index if not exists idx_ai_analysis_runs_day on public.ai_analysis_runs(created_at);
