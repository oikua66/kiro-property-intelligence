// K-018 rework 2: Hebrew is stored as 'he' (questions, answers, translations); a database without the
// Hebrew migration is reported as 503 language_not_ready instead of storing another language.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { readFileSync } from 'node:fs';
import { NeonQuestionRepository } from '../../../../modules/inspection-case/questions/neon';
import { createQuestionsHandler } from '../../../../modules/inspection-case/questions/http';
import type { CaseRepository } from '../../../../modules/inspection-case/types';
import { MockTranslationProvider } from '../../../../modules/inspection-case/translation/providers';
import { isLangCheckViolation } from '../../../../modules/storage/lang-check';
import { parseLang } from '../../../../modules/inspection-case/profile';
import { createTestPool } from './pgmem-db';

async function withServer(questions: () => unknown, fn: (call: (method: string, qs: string, body?: unknown) => Promise<{ status: number; json: any }>, caseId: string) => Promise<void>, caseId: string, translation?: () => unknown) {
  const cases = { verifyAccess: async (id: string, t: string) => id === caseId && t === 'token-a' } as unknown as CaseRepository;
  const server = createServer(createQuestionsHandler({ apiToken: () => 'admin-secret', cases: () => cases, questions: questions as never, ...(translation ? { translation: translation as never } : {}) } as never));
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
  const call = async (method: string, qs: string, body?: unknown) => {
    const r = await fetch(base + qs, { method, headers: { 'x-case-token': 'token-a', 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: r.status, json: await r.json().catch(() => null) };
  };
  try { await fn(call, caseId); } finally { server.close(); }
}

test('question and seller answer keep lang "he"', async () => {
  const w = createTestPool();
  await withServer(() => new NeonQuestionRepository(w.pool), async (call, caseId) => {
    const q = await call('POST', `?case_id=${caseId}`, { text: 'מתי הוחלף הגג?', priority: 'high', lang: 'he' });
    assert.equal(q.status, 201); assert.equal(q.json.lang, 'he');
    const a = await call('POST', `?id=${q.json.id}&action=answer`, { text: 'ב־2009, לדעתי', source: 'typed', lang: 'he', expected_version: 1 });
    assert.equal(a.status, 201); assert.equal(a.json.answers[0].lang, 'he');
    const list = await call('GET', `?case_id=${caseId}`);
    assert.equal(list.json[0].lang, 'he'); assert.equal(list.json[0].answers[0].lang, 'he');
    assert.equal((await call('POST', `?case_id=${caseId}`, { text: 'x', lang: 'de' })).status, 400);
  }, w.caseId);
});

test('a CHECK violation on a *_lang_check constraint is recognised; others are not', () => {
  assert.equal(isLangCheckViolation({ code: '23514', constraint: 'seller_questions_lang_check' }), true);
  assert.equal(isLangCheckViolation({ code: '23514', constraint: 'seller_questions_status_check' }), false);
  assert.equal(isLangCheckViolation({ code: '23505', constraint: 'accounts_lang_check' }), false);
  assert.equal(isLangCheckViolation(null), false);
  assert.equal(parseLang('he'), 'he');
});

test('database without the Hebrew migration: 503 language_not_ready, nothing stored in another language', async () => {
  const refused = Object.assign(new Error('new row violates check constraint'), { code: '23514', constraint: 'seller_questions_lang_check' });
  const repo = { create: async () => { throw refused; }, list: async () => [] };
  await withServer(() => repo, async (call, caseId) => {
    const r = await call('POST', `?case_id=${caseId}`, { text: 'מתי הוחלף הגג?', lang: 'he' });
    assert.equal(r.status, 503); assert.equal(r.json.error, 'language_not_ready');
  }, '11111111-1111-4111-8111-111111111111');
});

test('migration 20261120000000 widens every language CHECK to ru/sr/en/he and is idempotent', () => {
  const sql = readFileSync('infra/database/neon/20261120000000_hebrew_lang_v0_1.sql', 'utf8');
  for (const [t, c] of [['inspection_cases', 'lang'], ['inspection_sessions', 'lang'], ['seller_questions', 'lang'], ['seller_answers', 'lang'], ['seller_translations', 'source_lang'], ['seller_translations', 'target_lang'], ['accounts', 'lang']]) {
    assert.match(sql, new RegExp(`\\('${t}', '${c}'\\)`), `${t}.${c}`);
  }
  assert.match(sql, /drop constraint if exists/); assert.match(sql, /to_regclass/);
  assert.match(sql, /''ru'',''sr'',''en'',''he''/);
  assert.doesNotMatch(sql, /\b(drop table|delete from|update |truncate)\b/i, 'constraints only');
  void MockTranslationProvider;
});

test('without the K-006b translations table: questions, answers and the list still work (published Preview case)', async () => {
  const w = createTestPool();
  await w.pool.query('drop table seller_translations');
  await withServer(() => new NeonQuestionRepository(w.pool), async (call, caseId) => {
    const q = await call('POST', `?case_id=${caseId}`, { text: 'מתי הוחלף הגג?', lang: 'he' });
    assert.equal(q.status, 201); assert.deepEqual(q.json.translations, []);
    const a = await call('POST', `?id=${q.json.id}&action=answer`, { text: 'ב־2009', source: 'typed', lang: 'he', expected_version: 1 });
    assert.equal(a.status, 201); assert.equal(a.json.answers[0].lang, 'he');
    const l = await call('GET', `?case_id=${caseId}`);
    assert.equal(l.status, 200); assert.equal(l.json.length, 1);
    const tr = await call('POST', `?id=${q.json.id}&action=set_translation`, { to: 'sr', text: 'Kada je menjan krov?' });
    assert.equal(tr.status, 503); assert.match(tr.json.error, /^translation_(unavailable|not_configured)$/, 'said openly, nothing half-stored');
  }, w.caseId);
});
