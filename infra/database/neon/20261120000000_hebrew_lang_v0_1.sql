-- K-018 rework 2: Hebrew ('he') as a stored language (v0.3 01 §4 p.0, 03, 04: EN/HE/RU/SR).
-- Widens the language CHECK constraints only. Additive and backward compatible: every existing value stays valid,
-- no column, row or default changes. Tables that do not exist yet (migration not applied) are skipped.
-- NOT applied to any remote database by this change. Apply to the Neon `development` branch only after MASTER approval:
--   npm run neon:test-migrate      (endpoint-guarded: development branch only, production denied)
-- Rollback (only while no row uses 'he'): re-add each constraint with ('ru','sr','en').
do $$
declare
  t record;
begin
  for t in select * from (values
    ('inspection_cases', 'lang'), ('inspection_sessions', 'lang'), ('seller_questions', 'lang'), ('seller_answers', 'lang'),
    ('seller_translations', 'source_lang'), ('seller_translations', 'target_lang'), ('accounts', 'lang')
  ) as v(tbl, col) loop
    if to_regclass('public.' || t.tbl) is not null then
      execute format('alter table public.%I drop constraint if exists %I', t.tbl, t.tbl || '_' || t.col || '_check');
      execute format('alter table public.%I add constraint %I check (%I in (''ru'',''sr'',''en'',''he''))', t.tbl, t.tbl || '_' || t.col || '_check', t.col);
    end if;
  end loop;
end $$;
