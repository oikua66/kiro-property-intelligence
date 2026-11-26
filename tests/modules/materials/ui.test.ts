import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { renderInspectionPage } from '../../../modules/inspection-case/ui';
import { IntakeService, OpenAIAnalysisProvider } from '../../../modules/property-intake';
import { DEMO_APARTMENT } from '../../../fixtures/intake/demo-properties';
import { fakeAI } from '../property-intake/fake-ai';
import { assessed, throughFirstScreens } from '../flow-helper';

// K-017 AC10, offline: real page script in jsdom; /api/* answered by a fake that returns a real overview made with the FAKE AI.
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const CASE = '11111111-1111-4111-8111-111111111111';

async function page(answer: 'ok' | '422' | '415' = 'ok') {
  const r = await new IntakeService(new OpenAIAnalysisProvider({ apiKey: 'test-key-not-real', fetchImpl: fakeAI().fetch })).analyze(DEMO_APARTMENT);
  const overview = { ...r.overview, analysis: { provider: 'openai', kind: 'ai', model: 'gpt-4o-mini', aiStatus: 'used', maskingVersion: 'mask-v0.1', masked: { email: 1 }, sent: [], notSent: [{ sourceId: 'm-photo', reason: 'stored only' }] } };
  const agg = { case: { id: CASE, propertyId: 'p', status: 'open', lang: 'en', profile: r.profile, version: 1 }, propertyRecord: null,
    sessions: [{ id: 'sess', caseId: CASE, status: 'active', lang: 'en', startedAt: '', endedAt: null }], checklist: [], evidence: [], events: [] };
  const after = await assessed(overview as never, DEMO_APARTMENT as never);
  const calls: Array<{ url: string; body: any }> = [];
  const dom = new JSDOM(renderInspectionPage({ accountsUi: true }), { // account mode (ACCOUNTS_UI=on; hidden in the K-020 demo version)
    url: 'http://page.local/', runScripts: 'dangerously', pretendToBeVisual: true,
    beforeParse(w: any) { w.sessionStorage.setItem("yle.session", "1"); // K-020: a visit already started (landing tested in landing.test.ts)

      w.alert = () => undefined; w.scrollTo = () => undefined;
      w.localStorage.setItem('yle.v1', JSON.stringify({ lang: 'en' }));
      w.fetch = async (u: string, o: RequestInit = {}) => {
        const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json' } });
        calls.push({ url: u, body: o.body ? JSON.parse(String(o.body)) : null });
        if (u.startsWith('/api/account')) {
          const a = new URL(u, 'http://x').searchParams.get('action');
          if (a === 'me') return json({ account: { email: 'anna.test@example.org', lang: 'en', emailVerified: true, createdAt: '2026-11-19T00:00:00Z' }, portfolio: { id: 'pf' } });
          return json({ entries: [] });
        }
        if (u.startsWith('/api/materials?action=fetch_link')) return json({ outcome: 'blocked' }); // K-033: the site refused
        if (u.startsWith('/api/materials?action=assess')) return json({ talk: after.talk, overview: { ...after.overview, analysis: overview.analysis } }, 201);
        if (u.startsWith('/api/materials')) {
          if (answer === '422') return json({ error: 'not_enough_information', overview: { ...overview, missing: [{ field: 'property_type', question: 'Is this an apartment or a house?' }] }, stored: false }, 422);
          if (answer === '415') return json({ error: 'unsupported_file', detail: 'x' }, 415);
          return json({ ...agg, caseId: CASE, overview, analysis: overview.analysis, materials: [] }, u.includes('case_id=') ? 200 : 201);
        }
        if (u.startsWith('/api/questions')) return json([]);
        if (u.startsWith('/api/case')) return u.includes('action=overview') ? json(overview) : json(agg);
        return json({}, 404);
      };
    },
  });
  const d = dom.window.document, w = dom.window as any;
  const until = async (fn: () => boolean, label: string) => { const t = Date.now(); while (Date.now() - t < 4000) { if (fn()) return; await sleep(15); } throw new Error('timeout ' + label + ': ' + d.getElementById('app')!.textContent!.slice(0, 300)); };
  // the user confirms lawful provision and the processing terms before every analysis (v0.3 rev2 06 §4a)
  const confirm = () => { const c = d.querySelector('[data-m=confirm]') as HTMLInputElement | null; if (c && !c.checked) { c.checked = true; c.dispatchEvent(new w.Event('change')); } };
  const click = (sel: string) => { if (sel === '[data-m=run]') confirm(); (d.querySelector(sel) as HTMLElement).click(); };
  await until(() => !!d.querySelector('[data-new=research]'), 'portfolio');
  click('[data-new=research]');
  await until(() => !!d.querySelector('[data-m=run]'), 'materials view');
  return { d, w, calls, until, click };
}

test('add text, a PDF and a sample; remove one; analyse; see the AI result and go to the inspection', async () => {
  const p = await page();
  assert.equal(p.d.querySelectorAll('[data-demo], [data-type]').length, 0, 'no apartment/house type choice');
  (p.d.querySelector('[data-m=text]') as HTMLTextAreaElement).value = 'Stan 58 m2, Novi Sad';
  p.click('[data-m=add-text]');
  const fi = p.d.querySelector('[data-m=file]') as HTMLInputElement;
  Object.defineProperty(fi, 'files', { value: [new p.w.File([new Uint8Array(Buffer.from('%PDF-1.4 test'))], 'register.pdf', { type: 'application/pdf' })], configurable: true });
  fi.dispatchEvent(new p.w.Event('change'));
  await p.until(() => /register\.pdf/.test(p.d.querySelector('[data-m=list]')!.textContent!), 'pdf listed');
  p.click('[data-m=sample-apartment]');
  (p.d.querySelector('[data-m=url]') as HTMLInputElement).value = 'https://example.org/ad/1';
  p.click('[data-m=get-link]');
  await p.until(() => /did not let me/.test(p.d.querySelector('[data-m=link-msg]')?.textContent ?? ''), 'K-033: the engineer answers about the link');
  assert.match(p.d.querySelector('[data-m=link-msg]')!.textContent!, /did not let me open the listing.*Copy the description/);
  assert.equal(p.d.querySelectorAll('[data-m=list] .ovrow').length, 4, 'the link is kept as a material');
  (p.d.querySelectorAll('[data-m=remove]')[3] as HTMLElement).click();
  assert.equal(p.d.querySelectorAll('[data-m=list] .ovrow').length, 3);
  assert.match(p.d.getElementById('app')!.textContent!, /hide e-mails, phone numbers/);
  p.click('[data-m=run]');
  await throughFirstScreens(p.d, p.until); // K-021: card → «Analyse» → talk → inspection → overview
  await p.until(() => !!p.d.querySelector('[data-ov=analysis]'), 'result');
  const req = p.calls.find((c) => c.url === '/api/materials?action=analyze')!;
  assert.deepEqual(req.body.materials.map((m: any) => m.kind), ['text', 'file', 'sample']);
  assert.equal(req.body.materials[1].content_base64, Buffer.from('%PDF-1.4 test').toString('base64'));
  assert.equal(req.body.materials[1].size, undefined, 'only the needed fields are sent');
  assert.match(p.d.querySelector('[data-ov=analysis]')!.textContent!, /Analysed by AI \(gpt-4o-mini\).*Hidden before the analysis: e-mails: 1.*Not sent to the AI: m-photo/);
  assert.match(p.d.querySelector('[data-ov=contradictions]')!.textContent!, /58 m²/);
  assert.match(p.d.querySelector('[data-ov=ai_risks]')!.textContent!, /Possible risks \(AI inference, not an inspection\).*Possible roof leaks/);
  assert.match(p.d.querySelector('[data-ov=ai_risks]')!.textContent!, /not confirmed/, 'an AI item without a quote is marked');
  assert.ok(p.d.querySelector('[data-ov=ai_questions]') && p.d.querySelector('[data-ov=ai_directions]') && p.d.querySelector('[data-ov=focus]'));
  // add later materials to the same case
  p.click('[data-nav=addmat]');
  await p.until(() => /Add materials to this property/.test(p.d.getElementById('app')!.textContent!), 'add view');
  assert.match(p.d.querySelector('[data-m=run]')!.textContent!, /Analyse again/);
  p.click('[data-m=run]');
  await p.until(() => p.calls.some((c) => c.url === `/api/materials?action=analyze&case_id=${CASE}`), 're-analysis');
  await p.until(() => !!p.d.querySelector('[data-nav=inspect]'), 'back to result');
  p.click('[data-nav=inspect]');
  await p.until(() => !!p.d.querySelector('[data-nav=questions]'), 'inspection elements');
});

test('honest messages: not enough information (with what is missing), unsupported file, nothing added', async () => {
  const a = await page('422');
  a.click('[data-m=run]');
  assert.match(a.d.querySelector('[data-m=msg]')!.textContent!, /Add at least one material/);
  a.click('[data-m=sample-house]');
  a.click('[data-m=run]');
  await a.until(() => !!a.d.querySelector('[data-m=draft]'), '422 draft');
  assert.match(a.d.querySelector('[data-m=msg]')!.textContent!, /Nothing was saved/);
  assert.match(a.d.querySelector('[data-m=draft]')!.textContent!, /apartment or a house/);
  const b = await page('415');
  b.click('[data-m=sample-house]');
  b.click('[data-m=run]');
  await b.until(() => /not supported. Use PDF, JPEG, PNG or WebP/.test(b.d.getElementById('app')!.textContent!), '415 message');
});

test('v0.3 rev2 06 §4a + K-030: own materials need the one confirmation (no terms id on screen); a sample needs none', async () => {
  const p = await page();
  (p.d.querySelector('[data-m=text]') as HTMLTextAreaElement).value = 'Seller note: house 160 m2 in Novi Sad.';
  p.click('[data-m=add-text]');
  await p.until(() => !!p.d.querySelector('[data-m=confirm]'), 'confirmation next to the button');
  (p.d.querySelector('[data-m=run]') as HTMLElement).click(); // no confirmation ticked
  assert.match(p.d.querySelector('[data-m=msg]')!.textContent!, /Please confirm that you may provide the materials/);
  assert.equal(p.calls.filter((c: any) => /action=analyze/.test(c.url)).length, 0, 'nothing sent');
  assert.equal(p.d.querySelector('[data-m=terms-version]'), null, 'K-030: no technical terms id on screen');
  assert.equal(p.d.querySelector('[data-m=exact-address]'), null, 'K-030: no exact-address box');
  p.click('[data-m=confirm]');
  p.click('[data-m=run]');
  await p.until(() => p.calls.some((c: any) => /action=analyze/.test(c.url)), 'sent after confirming');
  const body = p.calls.find((c: any) => /action=analyze/.test(c.url))!.body;
  assert.deepEqual(body.confirmation, { terms_version: 'processing-terms-draft-2026-11-22', fictional: false });
});
