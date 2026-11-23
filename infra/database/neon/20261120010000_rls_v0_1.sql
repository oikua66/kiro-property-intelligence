-- K-018: row-level security for user data (design: final-db-design-2026-11-20.md F.2). Requires 20261119000000 and
-- 20261119010000. NOT applied to any remote database. Apply to the Neon `development` branch only after owner approval.
--
-- Model: user operations run as role `yle_app` (no BYPASSRLS, no table ownership) inside a transaction that sets
--   set local role yle_app; select set_config('app.account_id', '<account uuid>', true);
-- (modules/storage/rls.ts). The owner role keeps working unchanged for server-side tools and legacy case-token paths
-- (RLS is enabled, not forced). The helper functions are SECURITY DEFINER so the ownership check itself is not filtered.
-- RLS guards against a forgotten owner predicate in a query; it does not protect against leaked database credentials.

do $$ begin create role yle_app nologin; exception when duplicate_object then null; end $$;
grant yle_app to current_user;                       -- lets the app's connection drop to yle_app per transaction
grant usage on schema public to yle_app;
grant select, insert, update, delete on all tables in schema public to yle_app;

create or replace function public.app_account_id() returns uuid language sql stable as
$$ select nullif(current_setting('app.account_id', true), '')::uuid $$;

create or replace function public.app_owns_portfolio(p uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.client_portfolios x where x.id = p and x.owner_type = 'account' and x.owner_account_id = public.app_account_id()) $$;

create or replace function public.app_owns_case(c uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.portfolio_entries e join public.client_portfolios p on p.id = e.portfolio_id
                   where e.case_id = c and p.owner_type = 'account' and p.owner_account_id = public.app_account_id()) $$;

-- a case that is being created in this transaction has no portfolio entry yet: allow its own insert path
create or replace function public.app_case_visible(c uuid) returns boolean language sql stable security definer set search_path = public as
$$ select public.app_owns_case(c) or not exists (select 1 from public.portfolio_entries e where e.case_id = c) and current_setting('app.new_case', true) = c::text $$;

create or replace function public.app_owns_property(pid uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.inspection_cases c where c.property_id = pid and public.app_case_visible(c.id))
       or current_setting('app.new_property', true) = pid::text $$;

alter table public.accounts enable row level security;
drop policy if exists p_accounts_self on public.accounts;
create policy p_accounts_self on public.accounts to yle_app using (id = public.app_account_id()) with check (id = public.app_account_id());

alter table public.client_portfolios enable row level security;
drop policy if exists p_portfolios_owner on public.client_portfolios;
create policy p_portfolios_owner on public.client_portfolios to yle_app
  using (owner_type = 'account' and owner_account_id = public.app_account_id())
  with check (owner_type = 'account' and owner_account_id = public.app_account_id());

alter table public.portfolio_entries enable row level security;
drop policy if exists p_entries_owner on public.portfolio_entries;
create policy p_entries_owner on public.portfolio_entries to yle_app using (public.app_owns_portfolio(portfolio_id)) with check (public.app_owns_portfolio(portfolio_id));

alter table public.inspection_cases enable row level security;
drop policy if exists p_cases_owner on public.inspection_cases;
create policy p_cases_owner on public.inspection_cases to yle_app using (public.app_case_visible(id)) with check (public.app_case_visible(id));

-- every table with a case_id column: visible only through an own case
do $$
declare t text;
begin
  foreach t in array array['inspection_sessions','case_checklist_items','inspection_evidence','visual_observations','seller_questions',
    'seller_answers','seller_translations','renovation_estimates','captured_documents','expert_review_packages','inspection_reports',
    'case_events','case_materials'] loop
    if to_regclass('public.' || t) is not null then
      execute format('alter table public.%I enable row level security', t);
      execute format('drop policy if exists p_case_child on public.%I', t);
      execute format('create policy p_case_child on public.%I to yle_app using (public.app_case_visible(case_id)) with check (public.app_case_visible(case_id))', t);
    end if;
  end loop;
end $$;

alter table public.material_derivatives enable row level security;
drop policy if exists p_derivatives_owner on public.material_derivatives;
create policy p_derivatives_owner on public.material_derivatives to yle_app
  using (exists (select 1 from public.case_materials m where m.id = material_id and public.app_case_visible(m.case_id)))
  with check (exists (select 1 from public.case_materials m where m.id = material_id and public.app_case_visible(m.case_id)));

alter table public.account_deletion_requests enable row level security;
drop policy if exists p_deletion_self on public.account_deletion_requests;
create policy p_deletion_self on public.account_deletion_requests to yle_app using (account_id = public.app_account_id()) with check (account_id = public.app_account_id());

alter table public.ai_analysis_runs enable row level security;
drop policy if exists p_ai_runs_self on public.ai_analysis_runs;
create policy p_ai_runs_self on public.ai_analysis_runs to yle_app using (account_id = public.app_account_id()) with check (account_id = public.app_account_id());

-- shared Property identity (Q4): a user sees a property only through an own case; never a list of all properties
do $$
declare t text;
begin
  alter table public.properties enable row level security;
  drop policy if exists p_properties_via_case on public.properties;
  create policy p_properties_via_case on public.properties to yle_app using (public.app_owns_property(id)) with check (public.app_owns_property(id));
  foreach t in array array['property_sources','property_events','property_snapshots','property_conflicts'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists p_property_child on public.%I', t);
    execute format('create policy p_property_child on public.%I to yle_app using (public.app_owns_property(property_id)) with check (public.app_owns_property(property_id))', t);
  end loop;
end $$;
