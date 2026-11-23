-- K-006a: seller questions and answers. Additive and backward compatible (only new columns/indexes).
-- NOT applied to any remote database by this change. Apply to the Neon `development` branch only after MASTER approval.

alter table public.seller_questions add column if not exists status text not null default 'open';
alter table public.seller_questions add column if not exists version integer not null default 1;
alter table public.seller_questions add column if not exists updated_at timestamptz not null default now();
alter table public.seller_questions add column if not exists deleted_at timestamptz;  -- soft delete keeps history

alter table public.seller_questions drop constraint if exists seller_questions_status_check;
alter table public.seller_questions
  add constraint seller_questions_status_check check (status in ('open','answered','no_answer'));

-- Every answer is a seller's claim, never a verified fact. The constraint makes that explicit in the data.
alter table public.seller_answers add column if not exists verification text not null default 'seller_claim';
alter table public.seller_answers drop constraint if exists seller_answers_verification_check;
alter table public.seller_answers
  add constraint seller_answers_verification_check check (verification = 'seller_claim');

-- Answers are append-only history; distinct timestamps keep their order stable.
alter table public.seller_answers alter column created_at set default clock_timestamp();
alter table public.seller_questions alter column created_at set default clock_timestamp();

create index if not exists idx_seller_questions_case_live on public.seller_questions(case_id, created_at) where deleted_at is null;

drop trigger if exists trg_seller_questions_updated_at on public.seller_questions;
create trigger trg_seller_questions_updated_at
before update on public.seller_questions
for each row execute function public.set_updated_at();
