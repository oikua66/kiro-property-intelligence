-- K-017 (revised in K-018, 2026-11-20, before any application): case materials, protected working copies, AI runs.
-- NOT applied to any remote database. Apply to the Neon `development` branch only after owner approval.
-- Originals live only in EvidenceStorage (key cases/<case>/materials/<id>.<ext>); protected copies under
-- cases/<case>/derived/<material>/...; these tables hold metadata only, never document content.
-- Source classes (owner decision D10): public = listings/open sources, private = user's own documents and photos,
-- mixed = register extracts, seller messages. Design: final-db-design-2026-11-20.md F.3, F.4.

create table if not exists public.case_materials (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.inspection_cases(id) on delete cascade,
  source_id text not null,                                   -- id used in the overview citations
  kind text not null check (kind in ('text','pdf','image','url','sample')),
  role text not null check (role in ('listing','seller','official','private')),
  source_class text not null check (source_class in ('public','private','mixed')),
  label text not null,
  mime_type text,
  size_bytes integer,
  sha256 text,
  storage_key text,                                          -- null when nothing is stored (url)
  storage_backend text,
  extraction text not null check (extraction in ('text','extracted','no_text','unreadable','not_analysed','not_supported')),
  note text not null default '',
  masking_version text,
  pd_status text not null default 'not_scanned' check (pd_status in ('not_scanned','clear','findings','blocked')),
  ai_allowed boolean not null default false,                 -- only true when the protected copy may go to an external AI
  sent_to_ai boolean not null default false,                 -- true only when this material's protected text went to an external AI
  status text not null default 'stored' check (status in ('stored','failed','not_stored')),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  unique (case_id, source_id)
);
create index if not exists idx_case_materials_case on public.case_materials(case_id, created_at);

-- Protected working copies (masked text today; redacted images / OCR text only when those exist).
create table if not exists public.material_derivatives (
  id uuid primary key default gen_random_uuid(),
  material_id uuid not null references public.case_materials(id) on delete cascade,
  kind text not null check (kind in ('extracted_text','masked_text','redacted_image','ocr_text')),
  storage_key text,
  sha256 text,
  masking_version text not null,
  detectors jsonb not null default '{}'::jsonb,              -- detector names and counts only, never the values
  ai_allowed boolean not null default false,
  reviewed_by_account_id uuid references public.accounts(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (material_id, kind, masking_version)
);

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
