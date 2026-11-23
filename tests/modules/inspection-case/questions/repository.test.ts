import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { NeonQuestionRepository } from '../../../../modules/inspection-case/questions/neon';
import { MAX_ANSWERS_PER_QUESTION, MAX_QUESTIONS_PER_CASE } from '../../../../modules/inspection-case/questions/types';
import { ConflictError, NotFoundError, ValidationError } from '../../../../modules/inspection-case/types';
import { createTestPool } from './pgmem-db';

// Offline: in-memory Postgres (pg-mem). No remote database is touched.
const setup = () => { const w = createTestPool(); return { ...w, repo: new NeonQuestionRepository(w.pool) }; };
const events = async (w: ReturnType<typeof setup>, caseId: string) =>
  (await w.pool.query('select event_type, payload from case_events where case_id = $1 order by created_at', [caseId])).rows;

test('create: open question, trimmed text, optional item of the same case', async () => {
  const w = setup();
  const q = await w.repo.create(w.caseId, { text: '  Когда меняли крышу?  ', itemId: w.itemId, priority: 'high', lang: 'sr' });
  assert.equal(q.text, 'Когда меняли крышу?'); assert.equal(q.status, 'open'); assert.equal(q.version, 1);
  assert.equal(q.itemId, w.itemId); assert.equal(q.priority, 'high'); assert.equal(q.lang, 'sr'); assert.deepEqual(q.answers, []);
  const free = await w.repo.create(w.caseId, { text: 'Общий вопрос' });
  assert.equal(free.itemId, null); assert.equal(free.priority, 'normal');
  assert.equal((await w.repo.list(w.caseId)).length, 2);
  assert.deepEqual((await events(w, w.caseId)).map((e) => e.event_type), ['question.created', 'question.created']);
});

test('item of another case and unknown case are refused', async () => {
  const w = setup();
  await assert.rejects(w.repo.create(w.caseId, { text: 'q', itemId: w.otherItemId }), (e: unknown) => e instanceof ValidationError && /does not belong/.test((e as Error).message));
  await assert.rejects(w.repo.create('00000000-0000-4000-8000-000000000000', { text: 'q' }), NotFoundError);
  assert.equal((await w.repo.list(w.caseId)).length, 0);
});

test('validation: empty, too long, control characters, bad priority', async () => {
  const w = setup();
  for (const text of ['', '   ', 'x'.repeat(1001), 'bad\u0000char', 'rtl\u202Etrick', 5 as unknown as string]) {
    await assert.rejects(w.repo.create(w.caseId, { text }), ValidationError, String(text).slice(0, 12));
  }
  await assert.rejects(w.repo.create(w.caseId, { text: 'ok', priority: 'urgent' as never }), ValidationError);
  await assert.rejects(w.repo.create(w.caseId, { text: 'ok', lang: 'de' as never }), ValidationError);
});

test('limit of questions per case', async () => {
  const w = setup();
  for (let i = 0; i < MAX_QUESTIONS_PER_CASE; i++) await w.repo.create(w.caseId, { text: `Q${i}` });
  await assert.rejects(w.repo.create(w.caseId, { text: 'one more' }), ConflictError);
  assert.equal((await w.repo.create(w.otherCaseId, { text: 'other case is independent' })).version, 1);
});

test('update: text, priority, item; version conflict; history event keeps the old text', async () => {
  const w = setup();
  const q = await w.repo.create(w.caseId, { text: 'Старый текст', itemId: w.itemId });
  const u = await w.repo.update(q.id, { text: 'Новый текст', priority: 'low', itemId: null }, 1);
  assert.equal(u.text, 'Новый текст'); assert.equal(u.priority, 'low'); assert.equal(u.itemId, null); assert.equal(u.version, 2);
  await assert.rejects(w.repo.update(q.id, { text: 'stale' }, 1), ConflictError);
  assert.equal((await w.repo.list(w.caseId))[0].text, 'Новый текст');
  await assert.rejects(w.repo.update(q.id, { itemId: w.otherItemId }), ValidationError);
  await assert.rejects(w.repo.update(q.id, {}), ValidationError);
  await assert.rejects(w.repo.update('00000000-0000-4000-8000-000000000000', { text: 'x' }), NotFoundError);
  const ev = (await events(w, w.caseId)).find((e) => e.event_type === 'question.updated')!;
  assert.equal(ev.payload.text_from, 'Старый текст'); assert.equal(ev.payload.text_to, 'Новый текст');
});

test('answers: every answer is a seller claim; history is kept; status follows', async () => {
  const w = setup();
  const q = await w.repo.create(w.caseId, { text: 'Есть ли влага в подвале?' });
  const a1 = await w.repo.addAnswer(q.id, { text: ' Нет, никогда ', lang: 'ru' });
  assert.equal(a1.status, 'answered'); assert.equal(a1.version, 2);
  assert.equal(a1.answers[0].text, 'Нет, никогда'); assert.equal(a1.answers[0].verification, 'seller_claim'); assert.equal(a1.answers[0].source, 'typed');
  const a2 = await w.repo.addAnswer(q.id, { text: 'Один раз было, 2019', source: 'voice' });
  assert.deepEqual(a2.answers.map((a) => a.text), ['Нет, никогда', 'Один раз было, 2019'], 'earlier claim is not overwritten');
  const listed = (await w.repo.list(w.caseId))[0];
  assert.deepEqual(listed.answers.map((a) => a.text), ['Нет, никогда', 'Один раз было, 2019'], 'list returns the answer history in order');
  assert.equal(listed.answers[0].verification, 'seller_claim');
  assert.equal(a2.answers[1].source, 'voice');
  await assert.rejects(w.repo.addAnswer(q.id, { text: '' }), ValidationError);
  await assert.rejects(w.repo.addAnswer(q.id, { text: 'x', source: 'rumour' as never }), ValidationError);
  await assert.rejects(w.repo.addAnswer(q.id, { text: 'stale' }, 1), ConflictError);
  const stored = (await w.pool.query('select verification from seller_answers')).rows;
  assert.ok(stored.length === 2 && stored.every((r) => r.verification === 'seller_claim'));
});

test('no answer: mark, later answer replaces the status, history stays', async () => {
  const w = setup();
  const q = await w.repo.create(w.caseId, { text: 'Есть ли разрешение на строительство?' });
  const m = await w.repo.markNoAnswer(q.id);
  assert.equal(m.status, 'no_answer'); assert.deepEqual(m.answers, []);
  const a = await w.repo.addAnswer(q.id, { text: 'Принесёт на следующей неделе' });
  assert.equal(a.status, 'answered');
  assert.deepEqual((await events(w, w.caseId)).map((e) => e.event_type), ['question.created', 'question.no_answer', 'answer.added']);
});

test('answer limit per question', async () => {
  const w = setup();
  const q = await w.repo.create(w.caseId, { text: 'q' });
  for (let i = 0; i < MAX_ANSWERS_PER_QUESTION; i++) await w.repo.addAnswer(q.id, { text: `a${i}` });
  await assert.rejects(w.repo.addAnswer(q.id, { text: 'too many' }), ConflictError);
});

test('delete is soft: hidden everywhere, answers and history kept, not deleted twice', async () => {
  const w = setup();
  const q = await w.repo.create(w.caseId, { text: 'Удалить меня' });
  await w.repo.addAnswer(q.id, { text: 'ответ' });
  await w.repo.remove(q.id);
  assert.deepEqual(await w.repo.list(w.caseId), []);
  assert.equal(await w.repo.caseIdOf(q.id), null);
  await assert.rejects(w.repo.remove(q.id), NotFoundError);
  await assert.rejects(w.repo.addAnswer(q.id, { text: 'x' }), NotFoundError);
  await assert.rejects(w.repo.update(q.id, { text: 'x' }), NotFoundError);
  assert.equal((await w.pool.query('select count(*) as n from seller_answers')).rows[0].n, 1, 'answer rows are kept');
  assert.equal((await w.pool.query('select count(*) as n from seller_questions')).rows[0].n, 1, 'question row is kept');
  assert.ok((await events(w, w.caseId)).some((e) => e.event_type === 'question.deleted'));
});

test('list is isolated per case', async () => {
  const w = setup();
  await w.repo.create(w.caseId, { text: 'mine' });
  await w.repo.create(w.otherCaseId, { text: 'theirs' });
  assert.deepEqual((await w.repo.list(w.caseId)).map((q) => q.text), ['mine']);
  assert.deepEqual((await w.repo.list(w.otherCaseId)).map((q) => q.text), ['theirs']);
});

test('migration file adds every column the repository relies on and stays additive', () => {
  const sql = readFileSync('infra/database/neon/20261111040000_seller_questions_v0_1.sql', 'utf8');
  for (const col of ['status', 'version', 'updated_at', 'deleted_at', 'verification']) assert.match(sql, new RegExp(`add column if not exists ${col}\\b`));
  assert.match(sql, /check \(status in \('open','answered','no_answer'\)\)/);
  assert.match(sql, /check \(verification = 'seller_claim'\)/);
  assert.doesNotMatch(sql.split('\n').filter((l) => !l.trim().startsWith('--')).join('\n'), /drop table|drop column|delete from|truncate/i);
  const base = readFileSync('infra/database/neon/20261111010000_inspection_case_v0_1.sql', 'utf8');
  for (const col of ['question_text', 'priority', 'item_id', 'answer_text', 'source', 'question_id']) assert.match(base, new RegExp(`\\b${col}\\b`));
  assert.ok(readdirSync('infra/database/neon').includes('20261111040000_seller_questions_v0_1.sql'));
});
