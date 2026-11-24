// K-021 server (owner decision 2026-11-24): call 1 = extraction and the object card only; call 2 = «Analyse» on request;
// one clarification per case; originals viewable only through the case check. Offline: pg-mem + real handlers + FAKE AI.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startWorld } from '../account/world';
import { fakeAI } from '../property-intake/fake-ai';
import { TERMS_VERSION } from '../../../modules/materials/terms';

type W = Awaited<ReturnType<typeof startWorld>>;
const guest = (w: W, ip = '198.51.100.20') => async (method: string, path: string, body?: unknown, token?: string) => {
  const headers: Record<string, string> = { 'x-real-ip': ip, origin: w.base() };
  if (token) headers['x-case-token'] = token;
  if (body !== undefined) headers['content-type'] = 'application/json';
  const r = await fetch(w.base() + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const buf = Buffer.from(await r.arrayBuffer()); let json: any = null; try { json = JSON.parse(buf.toString('utf8')); } catch { /* binary */ }
  return { status: r.status, json, buf, type: r.headers.get('content-type') ?? '', csp: r.headers.get('content-security-policy') ?? '' };
};
const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(300, 1)]).toString('base64');
const listing = 'Prodaje se stan 54 m2, Novi Sad, 5. sprat od 5, Centralno grejanje. Cena 98.000 EUR.';

test('call 1 makes the card and no plan; «Analyse» makes the talk and the plan, stored for the report', async () => {
  const ai = fakeAI();
  const w = await startWorld({ aiFetch: ai.fetch });
  try {
    const g = guest(w);
    const r = await g('POST', '/api/materials?action=analyze', { materials: [{ kind: 'text', role: 'listing', text: listing }], lang: 'ru', display_lang: 'ru', confirmation: { terms_version: TERMS_VERSION } });
    assert.equal(r.status, 201);
    const ov = r.json.overview, id = r.json.caseId, tok = r.json.accessToken;
    assert.equal(ai.calls.length, 1, 'one AI call for the card');
    assert.doesNotMatch(ai.calls[0].body.messages[0].content, /^ASSESSMENT/);
    assert.match(ai.calls[0].body.messages[0].content, /Do NOT assess/);
    assert.deepEqual([ov.ai.risks.length, ov.ai.sellerQuestions.length, ov.ai.directions.length], [0, 0, 0], 'no hidden analysis');
    assert.equal(ov.ai.card.price.amount, 98000); assert.equal(ov.ai.card.price.currency, 'EUR');
    assert.ok(ov.ai.card.location.some((x: any) => /Novi Sad/.test(x.text)));
    assert.ok(!ov.ai.card.location.some((x: any) => /park/.test(x.text)), 'unquoted card item dropped');
    assert.equal(ov.ai.card.systems[0].system, 'heating');

    const a = await g('POST', `/api/materials?action=assess&case_id=${id}`, { display_lang: 'ru' }, tok);
    assert.equal(a.status, 201);
    assert.equal(ai.calls.length, 2, 'exactly one more AI call');
    assert.match(ai.calls[1].body.messages[0].content, /^ASSESSMENT/);
    assert.match(ai.calls[1].body.messages[0].content, /Do not judge the price/);
    assert.match(a.json.talk.summary, /fake AI/); assert.equal(a.json.talk.clarified, false);
    assert.ok(a.json.overview.ai.risks.length && a.json.overview.ai.sellerQuestions.length, 'plan made by call 2');
    assert.equal(a.json.overview.ai.card.price.amount, 98000, 'the card is kept');
    const stored = await g('GET', `/api/case?id=${id}&action=overview`, undefined, tok);
    assert.ok(stored.json.ai.directions.length, 'the plan is stored as a newer overview (report and inspection read it)');
    const ev = (await w.pool.query("select payload from case_events where event_type = 'analysis.talk'")).rows;
    assert.equal(ev.length, 1); assert.equal(ev[0].payload.talk.summary, a.json.talk.summary);
    const runs = (await w.pool.query("select outcome from ai_analysis_runs order by created_at")).rows.map((x: any) => x.outcome);
    assert.deepEqual(runs, ['used', 'used'], 'both AI calls counted in the budget');
    // another guest gets nothing
    const other = await guest(w, '203.0.113.30')('POST', '/api/materials?action=analyze', { materials: [{ kind: 'sample', sample: 'house' }], lang: 'ru' });
    assert.equal((await g('POST', `/api/materials?action=assess&case_id=${id}`, { display_lang: 'ru' }, other.json.accessToken)).status, 404);
    assert.equal((await g('POST', `/api/materials?action=assess&case_id=${id}`, { display_lang: 'ru' })).status, 401);
  } finally { await w.close(); }
});

test('one clarification per case (server-enforced); the second «Analyse» says what became clearer', async () => {
  const ai = fakeAI();
  const w = await startWorld({ aiFetch: ai.fetch });
  try {
    const g = guest(w);
    const r = await g('POST', '/api/materials?action=analyze', { materials: [{ kind: 'sample', sample: 'apartment' }], lang: 'ru' });
    const id = r.json.caseId, tok = r.json.accessToken;
    await g('POST', `/api/materials?action=assess&case_id=${id}`, { display_lang: 'ru' }, tok);
    const add = { materials: [{ kind: 'text', role: 'seller', text: 'Agent: grejanje je centralno, kupatilo renovirano 2020.' }], lang: 'ru', clarification: true, confirmation: { terms_version: TERMS_VERSION } };
    assert.equal((await g('POST', `/api/materials?action=analyze&case_id=${id}`, { ...add, confirmation: null }, tok)).status, 400, 'own text needs the confirmation');
    assert.equal((await g('POST', `/api/materials?action=analyze&case_id=${id}`, add, tok)).status, 200);
    const again = await g('POST', `/api/materials?action=analyze&case_id=${id}`, { ...add, materials: [{ kind: 'text', role: 'seller', text: 'Još nešto.' }] }, tok);
    assert.equal(again.status, 409); assert.equal(again.json.error, 'already_clarified');
    const c = await g('POST', `/api/materials?action=assess&case_id=${id}`, { display_lang: 'ru', clarify: true }, tok);
    assert.equal(c.status, 201); assert.equal(c.json.talk.clarified, true);
    assert.deepEqual(c.json.talk.cleared, ['The seller confirmed the heating.']);
    assert.ok(JSON.parse(ai.calls.at(-1)!.body.messages[1].content).previous_talk, 'the previous talk is given to the second analysis');
  } finally { await w.close(); }
});

test('originals: the case\'s own photo is served privately (no-store, sandbox CSP); other guests and unknown ids get 404', async () => {
  const w = await startWorld({ aiFetch: fakeAI().fetch });
  try {
    const g = guest(w);
    const r = await g('POST', '/api/materials?action=analyze', { materials: [{ kind: 'text', role: 'listing', text: listing }, { kind: 'file', role: 'listing', name: 'plan.png', content_base64: png }], lang: 'en', confirmation: { terms_version: TERMS_VERSION } });
    assert.equal(r.status, 201);
    const id = r.json.caseId, tok = r.json.accessToken;
    const img = r.json.materials.find((m: any) => m.kind === 'image');
    const got = await g('GET', `/api/materials?case_id=${id}&action=original&material_id=${img.id}`, undefined, tok);
    assert.equal(got.status, 200); assert.equal(got.type, 'image/png'); assert.equal(got.buf.toString('base64'), png);
    assert.match(got.csp, /sandbox/);
    const other = await guest(w, '203.0.113.31')('POST', '/api/materials?action=analyze', { materials: [{ kind: 'sample', sample: 'house' }], lang: 'en' });
    assert.equal((await g('GET', `/api/materials?case_id=${id}&action=original&material_id=${img.id}`, undefined, other.json.accessToken)).status, 404);
    assert.equal((await g('GET', `/api/materials?case_id=${id}&action=original&material_id=00000000-0000-4000-8000-000000000000`, undefined, tok)).status, 404);
    const text = r.json.materials.find((m: any) => m.kind === 'text');
    assert.equal((await g('GET', `/api/materials?case_id=${id}&action=original&material_id=${text.id}`, undefined, tok)).status, 404, 'only photos and PDFs');
  } finally { await w.close(); }
});
