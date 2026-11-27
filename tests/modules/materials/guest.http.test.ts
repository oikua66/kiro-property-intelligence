// K-020 stage A — open access (owner decision 2026-11-23). Offline: pg-mem + real handlers + FAKE OpenAI endpoint.
// Not real AI, not Neon, not OVH S3.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { client, startWorld } from '../account/world';
import { fakeAI } from '../property-intake/fake-ai';
import { DEFAULT_GUEST_LIMITS, guestPolicy } from '../../../modules/materials/guest';
import { TERMS_VERSION } from '../../../modules/materials/terms';

type W = Awaited<ReturnType<typeof startWorld>>;
/** A guest browser: no cookie, Origin of this site, optional case token. */
const guest = (w: W, ip = '198.51.100.7') => async (method: string, path: string, body?: unknown, token?: string, origin: string | null = w.base()) => {
  const headers: Record<string, string> = { 'x-real-ip': ip };
  if (origin) headers.origin = origin;
  if (token) headers['x-case-token'] = token;
  if (body !== undefined) headers['content-type'] = 'application/json';
  const r = await fetch(w.base() + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let json: any = null; try { json = JSON.parse(text); } catch { /* */ }
  return { status: r.status, json };
};
const sample = { materials: [{ kind: 'sample', sample: 'apartment' }], lang: 'ru', display_lang: 'ru' };
const own = (confirmation: unknown) => ({ materials: [{ kind: 'text', role: 'listing', text: 'Prodaje se stan, 64 m2, Novi Sad, 3. sprat, centralno grejanje.' }], lang: 'en', confirmation });
const count = async (w: W, sql: string) => Number((await w.pool.query(sql)).rows[0].n);

test('guest «ready example»: no e-mail, real (fake) AI, own case token; another guest and no token get nothing', async () => {
  const ai = fakeAI();
  const w = await startWorld({ aiFetch: ai.fetch });
  try {
    const g = guest(w);
    const r = await g('POST', '/api/materials?action=analyze', sample);
    assert.equal(r.status, 201);
    assert.ok(r.json.accessToken && r.json.caseId, 'the guest gets this case\'s own token');
    assert.equal(r.json.analysis.aiStatus, 'used', 'the AI was used');
    assert.ok(ai.calls.length >= 1);
    const id = r.json.caseId;
    assert.equal((await g('GET', `/api/case?id=${id}`, undefined, r.json.accessToken)).status, 200);
    assert.equal((await g('GET', `/api/materials?case_id=${id}`, undefined, r.json.accessToken)).status, 200);
    const other = await guest(w, '203.0.113.9')('POST', '/api/materials?action=analyze', sample);
    assert.equal((await g('GET', `/api/case?id=${id}`, undefined, other.json.accessToken)).status, 404, 'another guest token');
    assert.equal((await g('GET', `/api/case?id=${id}`)).status, 401, 'no token');
    assert.equal((await g('GET', `/api/report?id=${id}&format=json&lang=ru`, undefined, other.json.accessToken)).status, 404);
    // a signed-in user does not see the guest case either
    const a = client(w); await a.signIn('anna.test@example.org');
    assert.equal((await a.call('GET', `/api/case?id=${id}`)).status, 404);
    assert.equal((await a.call('GET', '/api/account?action=portfolio')).json.entries.length, 0);
    assert.equal(await count(w, "select count(*) as n from case_events where event_type = 'case.created' and payload->>'origin' = 'guest'"), 2);
    assert.equal(await count(w, "select count(*) as n from case_events where payload::text like '%198.51.100.7%'"), 0, 'no raw IP stored');
  } finally { await w.close(); }
});

test('guest own materials: the confirmation is mandatory (06 §4a) and kept in the case history with the terms version', async () => {
  const w = await startWorld({ aiFetch: fakeAI().fetch });
  try {
    const g = guest(w);
    const no = await g('POST', '/api/materials?action=analyze', own(null));
    assert.equal(no.status, 400); assert.equal(no.json.error, 'confirmation_required');
    assert.equal(await count(w, 'select count(*) as n from inspection_cases'), 0);
    const yes = await g('POST', '/api/materials?action=analyze', own({ terms_version: TERMS_VERSION }));
    assert.equal(yes.status, 201);
    const ev = (await w.pool.query("select payload from case_events where event_type = 'materials.confirmed'")).rows;
    assert.equal(ev.length, 1); assert.equal(ev[0].payload.terms_version, TERMS_VERSION); assert.equal(ev[0].payload.own_materials, true);
    // adding own material to the guest case also needs it
    assert.equal((await g('POST', `/api/materials?action=analyze&case_id=${yes.json.caseId}`, { ...own(null), materials: [{ kind: 'text', role: 'seller', text: 'Grejanje je novo.' }] }, yes.json.accessToken)).status, 400);
  } finally { await w.close(); }
});

test('guest research only from this site: no Origin or another site → 401; GUEST_ACCESS=off → 401', async () => {
  const w = await startWorld({ aiFetch: fakeAI().fetch });
  try {
    assert.equal((await guest(w)('POST', '/api/materials?action=analyze', sample, undefined, null)).status, 401);
    assert.equal((await guest(w)('POST', '/api/materials?action=analyze', sample, undefined, 'https://evil.example')).status, 401);
  } finally { await w.close(); }
  const off = await startWorld({ aiFetch: fakeAI().fetch, guest: guestPolicy({ GUEST_ACCESS: 'off' }) });
  try { assert.equal((await guest(off)('POST', '/api/materials?action=analyze', sample)).status, 401); } finally { await off.close(); }
});

test('guest limits are checked before the AI: per client, in total, analyses per case, AI calls per hour, AI drafts per case', async () => {
  const ai = fakeAI();
  const w = await startWorld({ aiFetch: ai.fetch, guest: { enabled: true, limits: { ...DEFAULT_GUEST_LIMITS, perClient: 2, global: 3, analysesPerCase: 2 } } });
  try {
    const g = guest(w);
    assert.equal((await g('POST', '/api/materials?action=analyze', sample)).status, 201);
    const second = await g('POST', '/api/materials?action=analyze', sample);
    assert.equal(second.status, 201);
    const calls = ai.calls.length;
    const third = await g('POST', '/api/materials?action=analyze', sample);
    assert.equal(third.status, 429); assert.equal(third.json.error, 'guest_limit');
    assert.equal(ai.calls.length, calls, 'no AI call over the limit');
    assert.equal((await guest(w, '203.0.113.1')('POST', '/api/materials?action=analyze', sample)).status, 201, 'another client');
    assert.equal((await guest(w, '203.0.113.2')('POST', '/api/materials?action=analyze', sample)).status, 429, 'total limit');
    // analyses per guest case: the case already has 1; one more is allowed, then 429
    const id = second.json.caseId, tok = second.json.accessToken;
    assert.equal((await g('POST', `/api/materials?action=analyze&case_id=${id}`, { materials: [], lang: 'ru' }, tok)).status, 200);
    assert.equal((await g('POST', `/api/materials?action=analyze&case_id=${id}`, { materials: [], lang: 'ru' }, tok)).status, 429);
    // AI report drafts per guest case
    process.env.GUEST_AI_DRAFTS_PER_CASE = '1';
    try {
      assert.equal((await g('POST', `/api/report?action=ai_draft&id=${id}&lang=ru`, undefined, tok)).status, 201);
      assert.equal((await g('POST', `/api/report?action=ai_draft&id=${id}&lang=ru`, undefined, tok)).status, 429);
    } finally { delete process.env.GUEST_AI_DRAFTS_PER_CASE; }
  } finally { await w.close(); }
  // hourly cap of AI calls without an account: over it the rules result answers (no AI call), the case still works
  const ai2 = fakeAI();
  const w2 = await startWorld({ aiFetch: ai2.fetch, guest: { enabled: true, limits: { ...DEFAULT_GUEST_LIMITS, aiPerHour: 1 } } });
  try {
    assert.equal((await guest(w2)('POST', '/api/materials?action=analyze', sample)).json.analysis.aiStatus, 'used');
    const n = ai2.calls.length;
    const r = await guest(w2, '203.0.113.3')('POST', '/api/materials?action=analyze', sample);
    assert.notEqual(r.json.analysis.aiStatus, 'used'); assert.equal(ai2.calls.length, n, 'no AI call over the hourly cap');
  } finally { await w2.close(); }
});

test('guest policy: env can only lower the defaults', () => {
  assert.deepEqual(guestPolicy({}).limits, DEFAULT_GUEST_LIMITS);
  assert.equal(guestPolicy({ GUEST_CASES_PER_HOUR: '10' }).limits.global, 10);
  assert.equal(guestPolicy({ GUEST_CASES_PER_HOUR: '100000' }).limits.global, DEFAULT_GUEST_LIMITS.global);
  assert.equal(guestPolicy({ GUEST_ACCESS: 'off' }).enabled, false);
  assert.equal(guestPolicy({}).enabled, true);
});

test('K-036: no per-address limit of new guest inspections during Kiroween; the other limits stay; an env value can set one again', () => {
  const p = guestPolicy({} as NodeJS.ProcessEnv);
  assert.equal(p.limits.perClient, Number.POSITIVE_INFINITY);
  assert.equal(p.limits.global, 60); assert.equal(p.limits.aiPerHour, 120);
  assert.equal(guestPolicy({ GUEST_CASES_PER_CLIENT_PER_HOUR: '5' } as NodeJS.ProcessEnv).limits.perClient, 5);
});
