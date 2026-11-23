import { createHash } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import { MAX_TRANSLATIONS_PER_QUESTION, MAX_TRANSLATION_CHARS, TranslationUnavailableError, type TranslationView } from '../translation/types';
import { ConflictError, NotFoundError, ValidationError, type Lang } from '../types';
import {
  MAX_ANSWERS_PER_QUESTION, MAX_QUESTIONS_PER_CASE,
  type AnswerSource, type NewTranslation, type QuestionPriority, type QuestionRepository, type SellerAnswerView, type SellerQuestionView,
  type TranslationSubject,
} from './types';
import { parseAnswerText, parseItemId, parseLang, parsePriority, parseQuestionText, parseSource } from './validate';

const iso = (v: unknown): string => (v instanceof Date ? v.toISOString() : String(v));
const sha = (s: string): string => createHash('sha256').update(s, 'utf8').digest('hex');

const mapAnswer = (r: any): SellerAnswerView => ({
  id: String(r.id), questionId: String(r.question_id), text: String(r.answer_text), lang: r.lang, source: r.source,
  verification: 'seller_claim', createdAt: iso(r.created_at),
});
const mapQuestion = (r: any, answers: SellerAnswerView[] = [], translations: TranslationView[] = []): SellerQuestionView => ({
  id: String(r.id), caseId: String(r.case_id), itemId: r.item_id ? String(r.item_id) : null, text: String(r.question_text),
  lang: r.lang, priority: r.priority, status: r.status, version: Number(r.version),
  createdAt: iso(r.created_at), updatedAt: iso(r.updated_at), answers, translations,
});
/** stale = the original text was edited after the translation was made. */
const mapTranslation = (r: any, currentText: string | undefined): TranslationView => ({
  id: String(r.id), answerId: r.answer_id ? String(r.answer_id) : null, sourceLang: r.source_lang, targetLang: r.target_lang,
  text: String(r.translated_text), origin: r.origin, provider: r.provider ?? null, createdAt: iso(r.created_at),
  stale: currentText === undefined ? true : sha(currentText) !== String(r.source_sha256),
});
const short = (s: string) => (s.length > 200 ? s.slice(0, 200) + '…' : s);

/** Seller questions on Neon. Every write is one transaction with its history event in case_events. */
export class NeonQuestionRepository implements QuestionRepository {
  constructor(private readonly pool: Pool) {}

  async list(caseId: string): Promise<SellerQuestionView[]> {
    const q = await this.pool.query(
      'select * from public.seller_questions where case_id = $1 and deleted_at is null order by created_at, id',
      [caseId],
    );
    if (!q.rowCount) return [];
    const a = await this.pool.query(
      `select a.* from public.seller_answers a join public.seller_questions q on q.id = a.question_id
        where q.case_id = $1 and q.deleted_at is null order by a.created_at, a.id`,
      [caseId],
    );
    const t = !(await this.hasTranslations(this.pool)) ? { rows: [] as any[] } : await this.pool.query(
      `select t.* from public.seller_translations t join public.seller_questions q on q.id = t.question_id
        where q.case_id = $1 and q.deleted_at is null order by t.created_at, t.id`,
      [caseId],
    );
    const answersBy = new Map<string, SellerAnswerView[]>();
    for (const r of a.rows) answersBy.set(String(r.question_id), [...(answersBy.get(String(r.question_id)) ?? []), mapAnswer(r)]);
    const answerText = new Map<string, string>(a.rows.map((r) => [String(r.id), String(r.answer_text)]));
    const questionText = new Map<string, string>(q.rows.map((r) => [String(r.id), String(r.question_text)]));
    const trBy = new Map<string, TranslationView[]>();
    for (const r of t.rows) {
      const current = r.answer_id ? answerText.get(String(r.answer_id)) : questionText.get(String(r.question_id));
      trBy.set(String(r.question_id), [...(trBy.get(String(r.question_id)) ?? []), mapTranslation(r, current)]);
    }
    return q.rows.map((r) => mapQuestion(r, answersBy.get(String(r.id)) ?? [], trBy.get(String(r.id)) ?? []));
  }

  async create(caseId: string, input: { text: string; itemId?: string | null; priority?: QuestionPriority; lang?: Lang }): Promise<SellerQuestionView> {
    const text = parseQuestionText(input.text);
    const itemId = parseItemId(input.itemId);
    const priority = parsePriority(input.priority);
    const lang = parseLang(input.lang);
    return this.tx(async (c) => {
      const cs = await c.query('select 1 from public.inspection_cases where id = $1 for update', [caseId]); // serialises the limit check
      if (!cs.rowCount) throw new NotFoundError('case not found');
      if (itemId) await this.assertItem(c, itemId, caseId);
      const n = await c.query('select count(*) as n from public.seller_questions where case_id = $1 and deleted_at is null', [caseId]);
      if (Number(n.rows[0].n) >= MAX_QUESTIONS_PER_CASE) throw new ConflictError(`at most ${MAX_QUESTIONS_PER_CASE} questions per case`);
      const { rows } = await c.query(
        'insert into public.seller_questions(case_id, item_id, question_text, lang, priority) values ($1,$2,$3,$4,$5) returning *',
        [caseId, itemId, text, lang, priority],
      );
      await this.event(c, caseId, 'question.created', { question_id: rows[0].id, item_id: itemId, priority, lang });
      return mapQuestion(rows[0]);
    });
  }

  async update(id: string, patch: { text?: string; itemId?: string | null; priority?: QuestionPriority }, expectedVersion?: number): Promise<SellerQuestionView> {
    const text = patch.text === undefined ? undefined : parseQuestionText(patch.text);
    const priority = patch.priority === undefined ? undefined : parsePriority(patch.priority);
    const hasItem = Object.prototype.hasOwnProperty.call(patch, 'itemId');
    const itemId = hasItem ? parseItemId(patch.itemId) : undefined;
    if (text === undefined && priority === undefined && !hasItem) throw new ValidationError('nothing to update');
    return this.tx(async (c) => {
      const cur = await this.lock(c, id, expectedVersion);
      if (hasItem && itemId) await this.assertItem(c, itemId, String(cur.case_id));
      const { rows } = await c.query(
        `update public.seller_questions
            set question_text = coalesce($2, question_text), priority = coalesce($3, priority),
                item_id = case when $4::boolean then $5::uuid else item_id end, version = version + 1
          where id = $1 returning *`,
        [id, text ?? null, priority ?? null, hasItem, itemId ?? null],
      );
      await this.event(c, String(cur.case_id), 'question.updated', {
        question_id: id, from_version: cur.version,
        ...(text !== undefined && text !== cur.question_text ? { text_from: short(String(cur.question_text)), text_to: short(text) } : {}),
        ...(priority !== undefined ? { priority } : {}), ...(hasItem ? { item_id: itemId } : {}),
      });
      return this.hydrate(c, rows[0]);
    });
  }

  async remove(id: string): Promise<void> {
    await this.tx(async (c) => {
      const cur = await this.lock(c, id);
      await c.query('update public.seller_questions set deleted_at = now(), version = version + 1 where id = $1', [id]);
      await this.event(c, String(cur.case_id), 'question.deleted', { question_id: id, answers_kept: true });
    });
  }

  async addAnswer(id: string, input: { text: string; source?: AnswerSource; lang?: Lang }, expectedVersion?: number): Promise<SellerQuestionView> {
    const text = parseAnswerText(input.text);
    const source = parseSource(input.source);
    const lang = parseLang(input.lang);
    return this.tx(async (c) => {
      const cur = await this.lock(c, id, expectedVersion);
      const n = await c.query('select count(*) as n from public.seller_answers where question_id = $1', [id]);
      if (Number(n.rows[0].n) >= MAX_ANSWERS_PER_QUESTION) throw new ConflictError(`at most ${MAX_ANSWERS_PER_QUESTION} answers per question`);
      const a = await c.query(
        "insert into public.seller_answers(case_id, question_id, answer_text, lang, source, verification) values ($1,$2,$3,$4,$5,'seller_claim') returning *",
        [cur.case_id, id, text, lang, source],
      );
      const { rows } = await c.query("update public.seller_questions set status = 'answered', version = version + 1 where id = $1 returning *", [id]);
      await this.event(c, String(cur.case_id), 'answer.added', { question_id: id, answer_id: a.rows[0].id, source, lang, verification: 'seller_claim' });
      return this.hydrate(c, rows[0]);
    });
  }

  async markNoAnswer(id: string, expectedVersion?: number): Promise<SellerQuestionView> {
    return this.tx(async (c) => {
      const cur = await this.lock(c, id, expectedVersion);
      const { rows } = await c.query("update public.seller_questions set status = 'no_answer', version = version + 1 where id = $1 returning *", [id]);
      await this.event(c, String(cur.case_id), 'question.no_answer', { question_id: id, from_status: cur.status });
      return this.hydrate(c, rows[0]);
    });
  }

  async caseIdOf(id: string): Promise<string | null> {
    const { rows } = await this.pool.query('select case_id from public.seller_questions where id = $1 and deleted_at is null', [id]);
    return rows[0] ? String(rows[0].case_id) : null;
  }

  async getSubject(questionId: string, answerId?: string | null): Promise<TranslationSubject> {
    const q = await this.pool.query('select * from public.seller_questions where id = $1 and deleted_at is null', [questionId]);
    if (!q.rows[0]) throw new NotFoundError('question not found');
    if (!answerId) {
      const text = String(q.rows[0].question_text);
      return { caseId: String(q.rows[0].case_id), kind: 'question', lang: q.rows[0].lang, text, sha256: sha(text) };
    }
    const a = await this.pool.query('select * from public.seller_answers where id = $1 and question_id = $2', [answerId, questionId]);
    if (!a.rows[0]) throw new NotFoundError('answer not found');
    const text = String(a.rows[0].answer_text);
    return { caseId: String(q.rows[0].case_id), kind: 'answer', lang: a.rows[0].lang, text, sha256: sha(text) };
  }

  async addTranslation(input: NewTranslation): Promise<SellerQuestionView> {
    const text = input.text.trim();
    if (!text) throw new ValidationError('translation must not be empty');
    if (text.length > MAX_TRANSLATION_CHARS) throw new ValidationError(`translation must be at most ${MAX_TRANSLATION_CHARS} characters`);
    if (input.sourceLang === input.targetLang) throw new ValidationError('source and target languages must differ');
    if (!(await this.hasTranslations(this.pool))) throw new TranslationUnavailableError('translations table is not migrated');
    return this.tx(async (c) => {
      const q = await this.lock(c, input.questionId); // row lock: serialises with edits of the same question
      let original: string;
      if (input.answerId) {
        const a = await c.query('select answer_text from public.seller_answers where id = $1 and question_id = $2', [input.answerId, input.questionId]);
        if (!a.rows[0]) throw new NotFoundError('answer not found');
        original = String(a.rows[0].answer_text);
      } else original = String(q.question_text);
      const hash = sha(original);
      if (input.expectedSha && input.expectedSha !== hash) throw new ConflictError('the original text changed while it was being translated');
      const n = await c.query('select count(*) as n from public.seller_translations where question_id = $1', [input.questionId]);
      if (Number(n.rows[0].n) >= MAX_TRANSLATIONS_PER_QUESTION) throw new ConflictError(`at most ${MAX_TRANSLATIONS_PER_QUESTION} translations per question`);
      const ins = await c.query(
        `insert into public.seller_translations
           (case_id, question_id, answer_id, source_lang, target_lang, translated_text, origin, provider, model, source_sha256, source_chars)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) returning id`,
        [q.case_id, input.questionId, input.answerId, input.sourceLang, input.targetLang, text, input.origin,
          input.origin === 'machine' ? input.provider ?? null : null, input.origin === 'machine' ? input.model ?? null : null, hash, original.length],
      );
      await this.event(c, String(q.case_id), 'translation.added', {
        question_id: input.questionId, answer_id: input.answerId, translation_id: ins.rows[0].id,
        from: input.sourceLang, to: input.targetLang, origin: input.origin, provider: input.origin === 'machine' ? input.provider ?? null : null,
      });
      const fresh = await c.query('select * from public.seller_questions where id = $1', [input.questionId]);
      return this.hydrate(c, fresh.rows[0]);
    });
  }

  async translationUsage(caseId: string): Promise<{ caseMachineCount: number; dayMachineChars: number }> {
    if (!(await this.hasTranslations(this.pool))) return { caseMachineCount: 0, dayMachineChars: 0 };
    const dayStart = new Date(); dayStart.setUTCHours(0, 0, 0, 0); // the cap counts per UTC day, independent of the session time zone
    const r = await this.pool.query(
      `select (select count(*) from public.seller_translations where case_id = $1 and origin = 'machine') as case_count,
              (select coalesce(sum(source_chars), 0) from public.seller_translations where origin = 'machine' and created_at >= $2) as day_chars`,
      [caseId, dayStart.toISOString()],
    );
    return { caseMachineCount: Number(r.rows[0].case_count), dayMachineChars: Number(r.rows[0].day_chars) };
  }

  /**
   * K-018: a database without migration 20261111050000 (K-006b) has no seller_translations table.
   * Questions and answers then work without translations instead of failing; a present table is remembered.
   */
  private trReady = false;
  private async hasTranslations(c: Pick<Pool, 'query'> | PoolClient): Promise<boolean> {
    if (this.trReady) return true;
    const r = await c.query("select to_regclass('public.seller_translations') is not null as ok");
    this.trReady = !!r.rows[0]?.ok;
    return this.trReady;
  }

  private async hydrate(c: PoolClient, q: any): Promise<SellerQuestionView> {
    const a = await c.query('select * from public.seller_answers where question_id = $1 order by created_at, id', [q.id]);
    const t = !(await this.hasTranslations(c)) ? { rows: [] as any[] } : await c.query('select * from public.seller_translations where question_id = $1 order by created_at, id', [q.id]);
    const answerText = new Map<string, string>(a.rows.map((r) => [String(r.id), String(r.answer_text)]));
    return mapQuestion(q, a.rows.map(mapAnswer), t.rows.map((r) => mapTranslation(r, r.answer_id ? answerText.get(String(r.answer_id)) : String(q.question_text))));
  }

  private async lock(c: PoolClient, id: string, expectedVersion?: number): Promise<any> {
    const { rows } = await c.query('select * from public.seller_questions where id = $1 and deleted_at is null for update', [id]);
    if (!rows[0]) throw new NotFoundError('question not found');
    if (expectedVersion !== undefined && expectedVersion !== Number(rows[0].version)) {
      throw new ConflictError('question was changed by someone else (version mismatch)');
    }
    return rows[0];
  }

  private async assertItem(c: PoolClient, itemId: string, caseId: string): Promise<void> {
    const r = await c.query('select 1 from public.case_checklist_items where id = $1 and case_id = $2', [itemId, caseId]);
    if (!r.rowCount) throw new ValidationError('item does not belong to this case');
  }

  private async event(c: PoolClient, caseId: string, type: string, payload: Record<string, unknown>): Promise<void> {
    await c.query('insert into public.case_events(case_id, event_type, payload) values ($1,$2,$3::jsonb)', [caseId, type, JSON.stringify(payload)]);
  }

  private async tx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
    const c = await this.pool.connect();
    try {
      await c.query('begin');
      const out = await fn(c);
      await c.query('commit');
      return out;
    } catch (e) {
      await c.query('rollback').catch(() => undefined);
      throw e;
    } finally {
      c.release();
    }
  }
}
