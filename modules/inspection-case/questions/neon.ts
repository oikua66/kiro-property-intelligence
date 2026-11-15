import type { Pool, PoolClient } from 'pg';
import { ConflictError, NotFoundError, ValidationError, type Lang } from '../types';
import {
  MAX_ANSWERS_PER_QUESTION, MAX_QUESTIONS_PER_CASE,
  type AnswerSource, type QuestionPriority, type QuestionRepository, type SellerAnswerView, type SellerQuestionView,
} from './types';
import { parseAnswerText, parseItemId, parseLang, parsePriority, parseQuestionText, parseSource } from './validate';

const iso = (v: unknown): string => (v instanceof Date ? v.toISOString() : String(v));

const mapAnswer = (r: any): SellerAnswerView => ({
  id: String(r.id), questionId: String(r.question_id), text: String(r.answer_text), lang: r.lang, source: r.source,
  verification: 'seller_claim', createdAt: iso(r.created_at),
});
const mapQuestion = (r: any, answers: SellerAnswerView[] = []): SellerQuestionView => ({
  id: String(r.id), caseId: String(r.case_id), itemId: r.item_id ? String(r.item_id) : null, text: String(r.question_text),
  lang: r.lang, priority: r.priority, status: r.status, version: Number(r.version),
  createdAt: iso(r.created_at), updatedAt: iso(r.updated_at), answers,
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
    const by = new Map<string, SellerAnswerView[]>();
    for (const r of a.rows) by.set(String(r.question_id), [...(by.get(String(r.question_id)) ?? []), mapAnswer(r)]);
    return q.rows.map((r) => mapQuestion(r, by.get(String(r.id)) ?? []));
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
      await this.event(c, caseId, 'question.created', { question_id: rows[0].id, item_id: itemId, priority });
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
      return mapQuestion(rows[0], await this.answersOf(c, id));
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
      await this.event(c, String(cur.case_id), 'answer.added', { question_id: id, answer_id: a.rows[0].id, source, verification: 'seller_claim' });
      return mapQuestion(rows[0], await this.answersOf(c, id));
    });
  }

  async markNoAnswer(id: string, expectedVersion?: number): Promise<SellerQuestionView> {
    return this.tx(async (c) => {
      const cur = await this.lock(c, id, expectedVersion);
      const { rows } = await c.query("update public.seller_questions set status = 'no_answer', version = version + 1 where id = $1 returning *", [id]);
      await this.event(c, String(cur.case_id), 'question.no_answer', { question_id: id, from_status: cur.status });
      return mapQuestion(rows[0], await this.answersOf(c, id));
    });
  }

  async caseIdOf(id: string): Promise<string | null> {
    const { rows } = await this.pool.query('select case_id from public.seller_questions where id = $1 and deleted_at is null', [id]);
    return rows[0] ? String(rows[0].case_id) : null;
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

  private async answersOf(c: PoolClient, id: string): Promise<SellerAnswerView[]> {
    const { rows } = await c.query('select * from public.seller_answers where question_id = $1 order by created_at, id', [id]);
    return rows.map(mapAnswer);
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
