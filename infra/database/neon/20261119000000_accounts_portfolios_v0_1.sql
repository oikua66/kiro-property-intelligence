-- K-016: user accounts, sessions, sign-in links, private client portfolios. Additive only (new tables).
-- NOT applied to any remote database by this change. Apply to the Neon `development` branch only after owner approval.
-- Contracts: Account v0.1, ClientPortfolio v0.1 (modules/account/types.ts). M0 Property Record v0.1 is unchanged:
-- ownership lives here, never inside properties.current_record.

create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,                       -- normalized lower-case; the only required personal field
  email_verified_at timestamptz,
  lang text not null default 'ru' check (lang in ('ru','sr','en')),
  status text not null default 'active' check (status in ('active','disabled')),
  created_at timestamptz not null default now()
);

create table if not exists public.auth_sessions (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id) on delete cascade,
  token_hash text not null unique,                  -- sha256 of the cookie value; the value itself is never stored
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz
);
create index if not exists idx_auth_sessions_account on public.auth_sessions(account_id);

create table if not exists public.auth_email_tokens (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  token_hash text not null unique,                  -- sha256 of the single-use link token
  client_key text not null,                         -- HMAC of the client address, no raw IP
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz
);
create index if not exists idx_auth_email_tokens_email on public.auth_email_tokens(email, created_at);
create index if not exists idx_auth_email_tokens_client on public.auth_email_tokens(client_key, created_at);

-- One personal portfolio per account. owner_type allows a future organization owner (Agency, roadmap) via a later migration.
create table if not exists public.client_portfolios (
  id uuid primary key default gen_random_uuid(),
  owner_type text not null default 'account' check (owner_type in ('account')),
  owner_account_id uuid not null unique references public.accounts(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- A case belongs to at most one portfolio. Property identity may be shared (owner decision Q4); the entry is private.
create table if not exists public.portfolio_entries (
  id uuid primary key default gen_random_uuid(),
  portfolio_id uuid not null references public.client_portfolios(id) on delete cascade,
  case_id uuid not null unique references public.inspection_cases(id) on delete cascade,
  property_id uuid not null references public.properties(id),
  created_at timestamptz not null default now()
);
create index if not exists idx_portfolio_entries_portfolio on public.portfolio_entries(portfolio_id, created_at);

-- Deletion is requested and recorded; execution is a separate, reviewed procedure (retention rules not yet decided).
create table if not exists public.account_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id) on delete cascade,
  status text not null default 'requested' check (status in ('requested')),
  requested_at timestamptz not null default now()
);
