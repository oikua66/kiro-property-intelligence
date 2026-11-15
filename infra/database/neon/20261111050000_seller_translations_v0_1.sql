-- K-006b: translations of seller questions and answers. Additive: one new table, nothing existing is changed.
-- NOT applied to any remote database by this change. Apply to the Neon `development` branch only after MASTER approval.
-- Originals stay in seller_questions.question_text / seller_answers.answer_text and are never replaced.
-- Append-only: a manual correction is a new row, so the machine translation stays in the history.

create table if not exists public.seller_translations (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.inspection_cases(id) on delete cascade,
  question_id uuid not null references public.seller_questions(id) on delete cascade,
  answer_id uuid references public.seller_answers(id) on delete cascade,  -- null = translation of the question itself
  source_lang text not null check (source_lang in ('ru','sr','en')),
  target_lang text not null check (target_lang in ('ru','sr','en')),
  translated_text text not null check (char_length(translated_text) between 1 and 4000),
  origin text not null check (origin in ('machine','manual')),
  provider text,                           -- e.g. 'openai'; null for manual text
  model text,
  source_sha256 text not null,             -- hash of the original at translation time, to detect a stale translation
  source_chars integer not null check (source_chars > 0),  -- used for the daily cost limit
  created_at timestamptz not null default clock_timestamp(),
  check (source_lang <> target_lang)
);

create index if not exists idx_seller_translations_question on public.seller_translations(question_id, created_at);
create index if not exists idx_seller_translations_usage on public.seller_translations(case_id, origin, created_at);
create index if not exists idx_seller_translations_day on public.seller_translations(origin, created_at);
