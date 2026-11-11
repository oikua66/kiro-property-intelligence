-- K-004: adaptive checklist fields, new status vocabulary, per-case access hash.
-- Additive/idempotent. Apply ONLY to the isolated Neon test branch / a development branch.

alter table public.inspection_cases add column if not exists access_hash text;  -- sha256 hex of a per-case access token

alter table public.case_checklist_items add column if not exists element text not null default 'general';
alter table public.case_checklist_items add column if not exists title_i18n jsonb not null default '{}'::jsonb;
alter table public.case_checklist_items add column if not exists guidance_i18n jsonb not null default '{}'::jsonb;
alter table public.case_checklist_items add column if not exists basis text not null default 'general';

alter table public.case_checklist_items drop constraint if exists case_checklist_items_status_check;
alter table public.case_checklist_items drop constraint if exists case_checklist_items_basis_check;
update public.case_checklist_items set status = 'not_checked' where status = 'unchecked';
update public.case_checklist_items set status = 'not_applicable' where status = 'not_accessible';
alter table public.case_checklist_items alter column status set default 'not_checked';
alter table public.case_checklist_items
  add constraint case_checklist_items_status_check check (status in ('not_checked','ok','attention','not_applicable'));
alter table public.case_checklist_items
  add constraint case_checklist_items_basis_check check (basis in ('claimed','unknown','general'));

-- Keep seeded checklist order stable (distinct timestamp per inserted row).
alter table public.case_checklist_items alter column created_at set default clock_timestamp();
