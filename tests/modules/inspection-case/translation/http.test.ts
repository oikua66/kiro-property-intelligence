import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { NeonQuestionRepository } from '../../../../modules/inspection-case/questions/neon';
import { createQuestionsHandler } from '../../../../modules/inspection-case/questions/http';
import { MockTranslationProvider } from '../../../../modules/inspection-case/translation/providers';
import { TranslationService } from '../../../../modules/inspection-case/translation/service';
import { TranslationUnavailableError } from '../../../../modules/inspection-case/translation/types';
import type { CaseRepository } from '../../../../modules/inspection-case/types';
import { createTestPool } from '../questions/pgmem-db';

function world(opts: { provider?: MockTranslationProvider | null; limit?: number; noService?: boolean } = {}) {
  const w = createTestPool();
  const repo = new NeonQuestionRepository(w.pool);
  const provider = opts.provider === null ? null : opts.provider ?? new MockTranslationProvider();
  const svc = new TranslationService(repo, { provider, dailyCharLimit: opts.limit ?? 10_000, notConfiguredReason: 'OPENAI_API_KEY is not set' });
  const cases = { verifyAccess: async (id: string, t: string) => (id === w.caseId && t === 'token-a') || (id === w.otherCaseId && t === 'token-b') } as unknown as CaseRepository;
  const server = createServer(createQuestionsHandler({
    apiToken: () => 'admin-secret', cases: () => cases, questions: () => repo, translation: opts.noService ? undefined : () => svc,
  }));
  return { ...w, repo, server, provider };
}
async function run(w: ReturnType<typeof world>, fn: (call: (t: string | null, m: string, qs: string, body?: unknown) => Promise<{ status: number; json: any; text: string }>) => Promise<void>) {
  await new Promise<void>((r) => w.server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${(w.server.address() as AddressInfo).port}/`;
  try {
    await fn(async (t, m, qs, body) => {
      const r = await fetch(base + qs, { method: m, headers: { ...(t ? { 'x-case-token': t } : {}), 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
      const text = await r.text();
      return { status: r.status, json: (() => { try { return JSON.parse(text); } catch { return null; } })(), text };
    });
  } finally { w.server.close(); }
}

test('translate a question and an answer through the API; originals and seller_claim stay', async () => {
  const w = world();
  await run(w, async (call) => {
    const q = (await call('token-a', 'POST', `?case_id=${w.caseId}`, { text: 'Когда меняли крышу?', lang: 'ru' })).json;
    const t1 = await call('token-a', 'POST', `?id=${q.id}&action=translate`, { to: 'sr' });
    assert.equal(t1.status, 201); assert.equal(t1.json.text, 'Когда меняли крышу?');
    assert.deepEqual([t1.json.translations[0].targetLang, t1.json.translations[0].origin, t1.json.translations[0].stale], ['sr', 'machine', false]);
    const a = (await call('token-a', 'POST', `?id=${q.id}&action=answer`, { text: 'Krov je menjan 2015.', lang: 'sr' })).json;
    const aid = a.answers[0].id;
    const t2 = await call('token-a', 'POST', `?id=${q.id}&action=translate`, { to: 'ru', answer_id: aid });
    assert.equal(t2.status, 201); assert.equal(t2.json.answers[0].verification, 'seller_claim'); assert.equal(t2.json.answers[0].text, 'Krov je menjan 2015.');
    assert.equal(t2.json.translations.length, 2);
    const m = await call('token-a', 'POST', `?id=${q.id}&action=set_translation`, { to: 'sr', text: 'Kada je zamenjen krov?' });
    assert.equal(m.status, 201); assert.equal(m.json.translations[2].origin, 'manual');
    const listed = (await call('token-a', 'GET', `?case_id=${w.caseId}`)).json[0];
    assert.equal(listed.translations.length, 3); assert.equal(listed.version, a.version, 'translations do not change the version');
  });
});

test('not configured: stable code, no fake text, manual translation still works', async () => {
  for (const w of [world({ provider: null }), world({ noService: true })]) {
    await run(w, async (call) => {
      const q = (await call('token-a', 'POST', `?case_id=${w.caseId}`, { text: 'Вопрос' })).json;
      const r = await call('token-a', 'POST', `?id=${q.id}&action=translate`, { to: 'sr' });
      assert.equal(r.status, 503); assert.deepEqual(r.json, { error: 'translation_not_configured' });
      assert.doesNotMatch(r.text, /OPENAI|key|env/i, 'configuration details are not exposed');
      assert.equal((await call('token-a', 'GET', `?case_id=${w.caseId}`)).json[0].translations.length, 0);
    });
  }
  const w = world({ provider: null });
  await run(w, async (call) => {
    const q = (await call('token-a', 'POST', `?case_id=${w.caseId}`, { text: 'Вопрос' })).json;
    assert.equal((await call('token-a', 'POST', `?id=${q.id}&action=set_translation`, { to: 'sr', text: 'Pitanje' })).status, 201);
  });
});

test('provider outage -> 503 translation_unavailable; spending cap -> 429 translation_limit; nothing is stored', async () => {
  const p = new MockTranslationProvider(); p.failWith = new TranslationUnavailableError('HTTP 500 secret body');
  const w = world({ provider: p });
  await run(w, async (call) => {
    const q = (await call('token-a', 'POST', `?case_id=${w.caseId}`, { text: 'Вопрос' })).json;
    const r = await call('token-a', 'POST', `?id=${q.id}&action=translate`, { to: 'sr' });
    assert.equal(r.status, 503); assert.deepEqual(r.json, { error: 'translation_unavailable' });
    assert.doesNotMatch(r.text, /secret/);
    assert.equal((await call('token-a', 'GET', `?case_id=${w.caseId}`)).json[0].translations.length, 0);
  });
  const lim = world({ limit: 3 });
  await run(lim, async (call) => {
    const q = (await call('token-a', 'POST', `?case_id=${lim.caseId}`, { text: 'Длинный вопрос' })).json;
    const r = await call('token-a', 'POST', `?id=${q.id}&action=translate`, { to: 'sr' });
    assert.equal(r.status, 429); assert.deepEqual(r.json, { error: 'translation_limit' });
    assert.equal(lim.provider!.calls.length, 0, 'no provider call after the cap is reached');
  });
});

test('access control on translation routes: 401 without token, 404 for another case, nothing changes', async () => {
  const w = world();
  await run(w, async (call) => {
    const q = (await call('token-a', 'POST', `?case_id=${w.caseId}`, { text: 'Мой вопрос' })).json;
    assert.equal((await call(null, 'POST', `?id=${q.id}&action=translate`, { to: 'sr' })).status, 401);
    assert.equal((await call('token-b', 'POST', `?id=${q.id}&action=translate`, { to: 'sr' })).status, 404);
    assert.equal((await call('token-b', 'POST', `?id=${q.id}&action=set_translation`, { to: 'sr', text: 'x' })).status, 404);
    assert.equal((await call('wrong', 'POST', `?id=${q.id}&action=translate`, { to: 'sr' })).status, 404);
    assert.equal(w.provider!.calls.length, 0, 'the provider was never called for refused requests');
    assert.equal((await call('token-a', 'GET', `?case_id=${w.caseId}`)).json[0].translations.length, 0);
    // an answer of another case cannot be referenced
    const other = (await call('token-b', 'POST', `?case_id=${w.otherCaseId}`, { text: 'Чужой' })).json;
    const oa = (await call('token-b', 'POST', `?id=${other.id}&action=answer`, { text: 'tuđi odgovor', lang: 'sr' })).json.answers[0].id;
    assert.equal((await call('token-a', 'POST', `?id=${q.id}&action=translate`, { to: 'ru', answer_id: oa })).status, 404);
  });
});

test('validation: target language, answer id, text; same language; oversized body', async () => {
  const w = world();
  await run(w, async (call) => {
    const q = (await call('token-a', 'POST', `?case_id=${w.caseId}`, { text: 'Вопрос', lang: 'ru' })).json;
    const u = (b: unknown, a = 'translate') => call('token-a', 'POST', `?id=${q.id}&action=${a}`, b);
    assert.equal((await u({})).status, 400);
    assert.equal((await u({ to: 'de' })).status, 400);
    assert.equal((await u({ to: 'ru' })).status, 400, 'already in this language');
    assert.equal((await u({ to: 'sr', answer_id: 'nope' })).status, 400);
    assert.equal((await u({ to: 'sr', text: '   ' }, 'set_translation')).status, 400);
    assert.equal((await u({ to: 'sr' }, 'set_translation')).status, 400);
    assert.equal((await u({ to: 'sr', text: 'x'.repeat(4001) }, 'set_translation')).status, 400);
    assert.equal(w.provider!.calls.length, 0);
  });
});
