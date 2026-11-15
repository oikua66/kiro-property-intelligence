import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { NeonQuestionRepository } from '../../../../modules/inspection-case/questions/neon';
import { createQuestionsHandler } from '../../../../modules/inspection-case/questions/http';
import type { CaseRepository } from '../../../../modules/inspection-case/types';
import { createTestPool } from './pgmem-db';

// Real handler + real repository over in-memory Postgres. Case access is stubbed: token-a -> case A, token-b -> case B.
function world() {
  const w = createTestPool();
  const cases = {
    verifyAccess: async (id: string, t: string) => (id === w.caseId && t === 'token-a') || (id === w.otherCaseId && t === 'token-b'),
  } as unknown as CaseRepository;
  const server = createServer(createQuestionsHandler({ apiToken: () => 'admin-secret', cases: () => cases, questions: () => new NeonQuestionRepository(w.pool) }));
  return { ...w, server };
}
async function run(w: ReturnType<typeof world>, fn: (call: (token: string | null, method: string, qs: string, body?: unknown) => Promise<{ status: number; json: any }>) => Promise<void>) {
  await new Promise<void>((r) => w.server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${(w.server.address() as AddressInfo).port}/`;
  const call = async (token: string | null, method: string, qs: string, body?: unknown) => {
    const r = await fetch(base + qs, { method, headers: { ...(token ? { 'x-case-token': token } : {}), 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: r.status, json: await r.json().catch(() => null) };
  };
  try { await fn(call); } finally { w.server.close(); }
}

test('full cycle through the API with the case token', async () => {
  const w = world();
  await run(w, async (call) => {
    const c = await call('token-a', 'POST', `?case_id=${w.caseId}`, { text: 'Когда меняли крышу?', item_id: w.itemId, priority: 'high', lang: 'ru' });
    assert.equal(c.status, 201); assert.equal(c.json.status, 'open');
    const id = c.json.id;
    assert.equal((await call('token-a', 'GET', `?case_id=${w.caseId}`)).json.length, 1);
    const a = await call('token-a', 'POST', `?id=${id}&action=answer`, { text: '2015, мастер, без бумаг', source: 'typed', expected_version: 1 });
    assert.equal(a.status, 201); assert.equal(a.json.status, 'answered'); assert.equal(a.json.answers[0].verification, 'seller_claim');
    assert.equal((await call('token-a', 'POST', `?id=${id}&action=answer`, { text: 'stale', expected_version: 1 })).status, 409);
    const p = await call('token-a', 'PATCH', `?id=${id}`, { text: 'Когда и кем меняли крышу?', expected_version: 2 });
    assert.equal(p.status, 200); assert.equal(p.json.version, 3);
    const n = await call('token-a', 'POST', `?id=${id}&action=no_answer`, {});
    assert.equal(n.json.status, 'no_answer'); assert.equal(n.json.answers.length, 1, 'earlier claim kept');
    assert.equal((await call('token-a', 'DELETE', `?id=${id}`)).status, 200);
    assert.deepEqual((await call('token-a', 'GET', `?case_id=${w.caseId}`)).json, []);
    assert.equal((await call('token-a', 'DELETE', `?id=${id}`)).status, 404);
  });
});

test('no token: 401; wrong token or foreign case: 404; foreign question is never touched', async () => {
  const w = world();
  await run(w, async (call) => {
    const mine = (await call('token-a', 'POST', `?case_id=${w.caseId}`, { text: 'Мой вопрос' })).json;
    assert.equal((await call(null, 'GET', `?case_id=${w.caseId}`)).status, 401);
    assert.equal((await call(null, 'DELETE', `?id=${mine.id}`)).status, 401);
    assert.equal((await call('wrong', 'GET', `?case_id=${w.caseId}`)).status, 404);
    assert.equal((await call('token-b', 'GET', `?case_id=${w.caseId}`)).status, 404, 'case B cannot list case A');
    assert.equal((await call('token-b', 'POST', `?case_id=${w.caseId}`, { text: 'inject' })).status, 404);
    for (const [m, qs, body] of [['PATCH', `?id=${mine.id}`, { text: 'hacked' }], ['DELETE', `?id=${mine.id}`, undefined],
      ['POST', `?id=${mine.id}&action=answer`, { text: 'forged' }], ['POST', `?id=${mine.id}&action=no_answer`, {}]] as const) {
      assert.equal((await call('token-b', m, qs, body)).status, 404, `${m} ${qs}`);
    }
    const after = (await call('token-a', 'GET', `?case_id=${w.caseId}`)).json;
    assert.equal(after.length, 1); assert.equal(after[0].text, 'Мой вопрос'); assert.equal(after[0].answers.length, 0); assert.equal(after[0].version, 1);
    assert.equal((await call('admin-secret', 'GET', `?case_id=${w.caseId}`)).status, 200, 'server token may read');
    assert.equal((await call('token-a', 'GET', `?case_id=${w.otherCaseId}`)).status, 404);
  });
});

test('item of another case cannot be linked through the API', async () => {
  const w = world();
  await run(w, async (call) => {
    const r = await call('token-a', 'POST', `?case_id=${w.caseId}`, { text: 'q', item_id: w.otherItemId });
    assert.equal(r.status, 400); assert.match(r.json.error, /does not belong/);
  });
});

test('bad input gets 400 with clear messages; unknown methods 405', async () => {
  const w = world();
  await run(w, async (call) => {
    assert.equal((await call('token-a', 'POST', `?case_id=${w.caseId}`, { text: '' })).status, 400);
    assert.equal((await call('token-a', 'POST', `?case_id=${w.caseId}`, { text: 'x'.repeat(1001) })).status, 400);
    assert.equal((await call('token-a', 'POST', `?case_id=${w.caseId}`, { text: 'ok', priority: 'urgent' })).status, 400);
    assert.equal((await call('token-a', 'POST', `?case_id=${w.caseId}`, { text: 'ok', item_id: 'nope' })).status, 400);
    assert.equal((await call('admin-secret', 'GET', '?case_id=nope')).status, 400);
    assert.equal((await call('token-a', 'GET', '?case_id=nope')).status, 401);
    const q = (await call('token-a', 'POST', `?case_id=${w.caseId}`, { text: 'ok' })).json;
    assert.equal((await call('token-a', 'PATCH', `?id=${q.id}`, { text: 'ok', expected_version: 'x' })).status, 400);
    assert.equal((await call('token-a', 'PATCH', `?id=${q.id}`, {})).status, 400);
    assert.equal((await call('token-a', 'PUT', `?id=${q.id}`, {})).status, 405);
    assert.equal((await call('token-a', 'POST', `?id=${q.id}&action=zzz`, {})).status, 405);
  });
  const s = createServer(createQuestionsHandler({ apiToken: () => undefined, cases: () => ({}) as CaseRepository, questions: () => ({}) as never }));
  await new Promise<void>((r) => s.listen(0, '127.0.0.1', r));
  try { assert.equal((await fetch(`http://127.0.0.1:${(s.address() as AddressInfo).port}/`)).status, 503, 'fails closed'); } finally { s.close(); }
});

test('oversized body is refused', async () => {
  const w = world();
  await run(w, async (call) => {
    const r = await call('token-a', 'POST', `?case_id=${w.caseId}`, { text: 'ok', pad: 'x'.repeat(20000) });
    assert.equal(r.status, 400);
  });
});
