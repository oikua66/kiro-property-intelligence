-- Inspection Case v0.1 foundation (Your Little Engineer).
-- Additive only: references public.properties (M3), does not alter M0/M3 tables.
-- Idempotent. Apply ONLY to the isolated Neon test branch until MASTER approves otherwise.
-- Observations/estimates are preliminary; no certified conclusions are stored.

create table if not exists public.inspection_cases (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id),
  status text not null default 'open' check (status in ('open','in_inspection','reported','closed')),
  lang text not null default 'ru' check (lang in ('ru','sr','en')),
  profile jsonb not null,          -- PropertyProfile (case-level; M0 record lives in properties)
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.inspection_sessions (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.inspection_cases(id) on delete cascade,
  status text not null default 'active' check (status in ('active','completed','abandoned')),
  lang text not null default 'ru' check (lang in ('ru','sr','en')),
  started_at timestamptz not null default now(),
  ended_at timestamptz
);

create table if not exists public.case_checklist_items (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.inspection_cases(id) on delete cascade,
  session_id uuid not null references public.inspection_sessions(id) on delete cascade,
  code text not null,
  section text not null,
  title text not null,
  guidance text not null default '',
  source_rule text not null default 'manual',
  status text not null default 'unchecked' check (status in ('unchecked','ok','attention','not_accessible')),
  comment text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, code)
);

create table if not exists public.inspection_evidence (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.inspection_cases(id) on delete cascade,
  item_id uuid references public.case_checklist_items(id) on delete set null,
  kind text not null check (kind in ('photo','document','audio')),
  storage_key text not null,
  mime_type text,
  sha256 text,
  captured_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.visual_observations (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.inspection_cases(id) on delete cascade,
  evidence_id uuid not null references public.inspection_evidence(id) on delete cascade,
  observation_text text not null,   -- preliminary wording only: observed / possible / recommended follow-up
  confidence numeric check (confidence is null or (confidence >= 0 and confidence <= 1)),
  ai_generated boolean not null default true,
  model text,
  prompt_version text,
  reviewed_by_user boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.seller_questions (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.inspection_cases(id) on delete cascade,
  item_id uuid references public.case_checklist_items(id) on delete set null,
  question_text text not null,
  lang text not null default 'ru' check (lang in ('ru','sr','en')),
  priority text not null default 'normal' check (priority in ('low','normal','high')),
  created_at timestamptz not null default now()
);

create table if not exists public.seller_answers (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.inspection_cases(id) on delete cascade,
  question_id uuid not null references public.seller_questions(id) on delete cascade,
  answer_text text not null,
  lang text not null default 'ru' check (lang in ('ru','sr','en')),
  source text not null default 'typed' check (source in ('typed','voice','document')),
  created_at timestamptz not null default now()
);

create table if not exists public.renovation_estimates (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.inspection_cases(id) on delete cascade,
  scope text not null,
  quantity numeric,
  unit text,
  assumptions jsonb not null default '[]'::jsonb,
  label text not null default 'indicative' check (label = 'indicative'),  -- never a binding quotation
  created_at timestamptz not null default now()
);

create table if not exists public.captured_documents (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.inspection_cases(id) on delete cascade,
  evidence_id uuid references public.inspection_evidence(id) on delete set null,
  doc_type text not null,
  pages integer,
  ocr_text text,
  pdf_storage_key text,
  created_at timestamptz not null default now()
);

create table if not exists public.expert_review_packages (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.inspection_cases(id) on delete cascade,
  target_expert text,
  contents jsonb not null default '{}'::jsonb,
  generated_at timestamptz not null default now()
);

create table if not exists public.inspection_reports (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.inspection_cases(id) on delete cascade,
  snapshot_id uuid references public.property_snapshots(id),
  html_storage_key text,
  pdf_storage_key text,
  disclaimer_version text not null default '0.1',
  generated_at timestamptz not null default now()
);

create table if not exists public.case_events (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.inspection_cases(id) on delete cascade,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default clock_timestamp()  -- distinct per statement, keeps event order stable
);

create index if not exists idx_inspection_cases_property on public.inspection_cases(property_id);
create index if not exists idx_inspection_sessions_case on public.inspection_sessions(case_id);
create index if not exists idx_case_checklist_items_case on public.case_checklist_items(case_id);
create index if not exists idx_inspection_evidence_case on public.inspection_evidence(case_id);
create index if not exists idx_visual_observations_case on public.visual_observations(case_id);
create index if not exists idx_seller_questions_case on public.seller_questions(case_id);
create index if not exists idx_seller_answers_question on public.seller_answers(question_id);
create index if not exists idx_case_events_case_created on public.case_events(case_id, created_at desc);

drop trigger if exists trg_inspection_cases_updated_at on public.inspection_cases;
create trigger trg_inspection_cases_updated_at
before update on public.inspection_cases
for each row execute function public.set_updated_at();

drop trigger if exists trg_case_checklist_items_updated_at on public.case_checklist_items;
create trigger trg_case_checklist_items_updated_at
before update on public.case_checklist_items
for each row execute function public.set_updated_at();
