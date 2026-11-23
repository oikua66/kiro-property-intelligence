-- K-018 / v0.3 rev2 06 §4a (owner decision R5): the user's confirmation that they may provide the materials and accept
-- the processing terms. One row per confirmed analysis request: fact, date and terms version. Additive only.
-- Requires 20261119000000 (accounts) and 20261120010000 (role yle_app).

create table if not exists public.processing_confirmations (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id) on delete cascade,
  case_id uuid null references public.inspection_cases(id) on delete set null,
  terms_version text not null check (char_length(terms_version) between 1 and 80),
  scope text not null default 'materials' check (scope in ('materials')),
  fictional_declared boolean not null default false,  -- temporary until O6/O7 (06 §9)
  materials_count integer not null default 0 check (materials_count >= 0),
  confirmed_at timestamptz not null default now()
);
create index if not exists processing_confirmations_account_idx on public.processing_confirmations(account_id, confirmed_at desc);

grant select, insert on public.processing_confirmations to yle_app;
alter table public.processing_confirmations enable row level security;
drop policy if exists p_confirmations_self on public.processing_confirmations;
create policy p_confirmations_self on public.processing_confirmations to yle_app
  using (account_id = public.app_account_id()) with check (account_id = public.app_account_id());
