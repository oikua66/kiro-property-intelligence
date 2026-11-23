-- K-016 (revised in K-018, 2026-11-20, before any application): user accounts and private client portfolios.
-- NOT applied to any remote database. Apply to the Neon `development` branch only after owner approval.
-- Sign-in: Neon Auth email OTP (6-digit code). Neon Auth keeps users, sessions and codes in its own `neon_auth` schema;
-- this app stores no codes and no own sessions (the earlier auth_sessions / auth_email_tokens tables were removed from
-- this unapplied migration: they duplicated Neon Auth and served magic links, which the owner forbade).
-- Contracts: Account v0.2, ClientPortfolio v0.2 (modules/account/types.ts). M0 Property Record v0.1 is unchanged.
-- Design: .kiro/specs/k018-field-notebook-ui/final-db-design-2026-11-20.md (B.2, C #6).

create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  auth_user_id text not null unique,                 -- Neon Auth user id (no FK: managed schema)
  email text not null unique,                        -- verified e-mail, lower-case; kept for notices and future fiscal receipts
  email_verified_at timestamptz,
  lang text not null default 'ru' check (lang in ('ru','sr','en','he')),
  status text not null default 'active' check (status in ('active','disabled','deletion_requested')),
  created_at timestamptz not null default now()
);

-- Portfolios: an account may own several; an organization workspace may own one later (O11, roadmap: no FK yet,
-- agency_workspaces does not exist). Exactly one owner per portfolio.
create table if not exists public.client_portfolios (
  id uuid primary key default gen_random_uuid(),
  owner_type text not null default 'account' check (owner_type in ('account','workspace')),
  owner_account_id uuid references public.accounts(id) on delete cascade,
  owner_workspace_id uuid,
  name text not null default '',
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  check ((owner_type = 'account' and owner_account_id is not null and owner_workspace_id is null)
      or (owner_type = 'workspace' and owner_workspace_id is not null and owner_account_id is null))
);
create index if not exists idx_client_portfolios_account on public.client_portfolios(owner_account_id);
create unique index if not exists uq_client_portfolios_default on public.client_portfolios(owner_account_id) where is_default;

-- A case belongs to exactly one portfolio. Property identity may be shared (owner decision Q4); the entry is private.
create table if not exists public.portfolio_entries (
  id uuid primary key default gen_random_uuid(),
  portfolio_id uuid not null references public.client_portfolios(id) on delete cascade,
  case_id uuid not null unique references public.inspection_cases(id) on delete cascade,
  property_id uuid not null references public.properties(id),
  created_by_account_id uuid references public.accounts(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists idx_portfolio_entries_portfolio on public.portfolio_entries(portfolio_id, created_at);

-- Deletion is requested and recorded; execution is a separate, reviewed procedure (retention rules not yet decided).
create table if not exists public.account_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id) on delete cascade,
  status text not null default 'requested' check (status in ('requested','in_review','done','partially_retained')),
  requested_at timestamptz not null default now(),
  closed_at timestamptz
);
create index if not exists idx_account_deletion_requests_account on public.account_deletion_requests(account_id);
