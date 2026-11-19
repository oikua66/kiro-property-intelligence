import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { renderInspectionPage } from '../../../modules/inspection-case/ui';

// K-016 AC12, offline: the real page script in jsdom with a fake /api/account and /api/case (no server, no email).
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const CASE = '11111111-1111-4111-8111-111111111111';
const SESSION = '55555555-5555-4555-8555-555555555555';
const TOKEN = 'A'.repeat(43);
const OVERVIEW = {
  schemaVersion: 'overview-v0.2', generatedAt: '2026-11-19T00:00:00Z', generator: { provider: 'deterministic-rules', kind: 'deterministic', version: 'x' },
  identity: { title: 'House, 160 m², Novi Sad', propertyType: 'house', subtype: null, location: 'Novi Sad', status: 'reported', citations: [] },
  characteristics: [], uncertain: [], contradictions: [], missing: [], focusAreas: [], nextActions: [], sources: [], unsupportedInputs: [], disclaimer: 'Preliminary.',
  analysis: { provider: 'deterministic-rules', kind: 'deterministic', model: null, aiStatus: 'not_configured', maskingVersion: 'mask-v0.1', masked: {}, sent: [], notSent: [] },
};

function page(opts: { me: 'in' | 'out' | 'off'; hash?: string }) {
  const calls: Array<{ url: string; method: string; body: any; headers: Headers }> = [];
  let signedIn = opts.me === 'in';
  const entries: any[] = [];
  const agg = { case: { id: CASE, propertyId: 'p', status: 'open', lang: 'en', profile: { type: 'house' }, version: 1 }, propertyRecord: null,
    sessions: [{ id: SESSION, caseId: CASE, status: 'active', lang: 'en', startedAt: '', endedAt: null }], checklist: [], evidence: [], events: [] };
  const me = { account: { email: 'anna.test@example.org', lang: 'en', emailVerified: true, createdAt: '2026-11-19T00:00:00Z' }, portfolio: { id: 'pf', createdAt: '' } };
  const dom = new JSDOM(renderInspectionPage(), {
    url: 'http://page.local/' + (opts.hash ?? ''), runScripts: 'dangerously', pretendToBeVisual: true,
    beforeParse(w: any) {
      w.alert = () => undefined; w.scrollTo = () => undefined; w.confirm = () => true;
      w.localStorage.setItem('yle.v1', JSON.stringify({ lang: 'en' }));
      w.fetch = async (u: string, o: RequestInit = {}) => {
        const method = o.method ?? 'GET';
        calls.push({ url: u, method, body: o.body ? JSON.parse(String(o.body)) : null, headers: new Headers(o.headers as any) });
        const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json' } });
        if (u.startsWith('/api/account')) {
          if (opts.me === 'off') return json({ error: 'sign_in_not_available' }, 503);
          const action = new URL(u, 'http://x').searchParams.get('action');
          if (action === 'request') return json({ status: 'sent' }, 202);
          if (action === 'complete') { signedIn = true; return json(me); }
          if (action === 'signout') { signedIn = false; return json({ status: 'signed_out' }); }
          if (!signedIn) return json({ error: 'not_signed_in' }, 401);
          if (action === 'me') return json(me);
          if (action === 'portfolio') return json({ entries });
          return json({}, 404);
        }
        if (u.startsWith('/api/questions')) return json([]);
        if (u.startsWith('/api/materials')) {
          entries.push({ id: 'e1', caseId: CASE, propertyId: 'p', createdAt: '2026-11-19T00:00:00Z', status: 'open', lang: 'en', summary: { type: 'house', area: 160, city: 'Novi Sad' } });
          return json({ ...agg, caseId: CASE, overview: OVERVIEW, analysis: OVERVIEW.analysis, materials: [] }, 201);
        }
        if (u.startsWith('/api/case')) {
          if (method === 'POST' && u === '/api/case') {
            entries.push({ id: 'e1', caseId: CASE, propertyId: 'p', createdAt: '2026-11-19T00:00:00Z', status: 'open', lang: 'en', summary: { type: 'house', area: 160, city: 'Novi Sad' } });
            return json({ ...agg, overview: null }, 201);
          }
          if (u.includes('action=overview')) return json({}, 404);
          return json(agg);
        }
        return json({}, 404);
      };
    },
  });
  const d = dom.window.document, w = dom.window as any;
  const until = async (fn: () => boolean, label: string) => { const t = Date.now(); while (Date.now() - t < 4000) { if (fn()) return; await sleep(15); } throw new Error('timeout ' + label + ': ' + d.body.textContent?.slice(0, 200)); };
  return { d, w, calls, until };
}

test('signed out: the sign-in screen asks for an email only; no token or password field anywhere', async () => {
  const p = page({ me: 'out' });
  await p.until(() => !!p.d.querySelector('[data-acct=signin]'), 'sign-in form');
  assert.equal(p.d.querySelectorAll('input[type=password]').length, 0);
  assert.equal(p.d.querySelectorAll('[data-demo]').length, 0, 'the demo path is not the entry when sign-in is available (Q1)');
  assert.doesNotMatch(p.d.getElementById('app')!.textContent!, /CASE_API_TOKEN|token/i, 'nothing on screen mentions tokens');
  const input = p.d.querySelector('input[type=email]') as HTMLInputElement;
  input.value = 'anna.test@example.org';
  (p.d.querySelector('[data-acct=signin]') as HTMLFormElement).dispatchEvent(new p.w.Event('submit', { cancelable: true }));
  await p.until(() => /link is on its way/.test(p.d.body.textContent!), 'sent message');
  const req = p.calls.find((c) => c.url === '/api/account?action=request')!;
  assert.deepEqual(req.body, { email: 'anna.test@example.org', lang: 'en' });
  assert.match(p.d.body.textContent!, /privacy policy are still being prepared/);
});

test('link in the fragment: completes once, leaves the address bar, opens the portfolio; new research uses the standard path', async () => {
  const p = page({ me: 'out', hash: '#signin=' + TOKEN });
  await p.until(() => !!p.d.querySelector('[data-new=research]'), 'portfolio');
  const done = p.calls.find((c) => c.url === '/api/account?action=complete')!;
  assert.equal(done.body.token, TOKEN);
  assert.equal(p.w.location.hash, '', 'token removed from the address bar');
  assert.match(p.d.body.textContent!, /My properties/);
  assert.match(p.d.body.textContent!, /anna\.test@example\.org/);
  (p.d.querySelector('[data-new=research]') as HTMLElement).click();
  await p.until(() => !!p.d.querySelector('[data-m=sample-house]'), 'materials view');
  (p.d.querySelector('[data-m=sample-house]') as HTMLElement).click();
  (p.d.querySelector('[data-m=run]') as HTMLElement).click();
  await p.until(() => !!p.d.querySelector('[data-nav=inspect]'), 'overview after analysis');
  const create = p.calls.find((c) => c.url === '/api/materials?action=analyze')!;
  assert.deepEqual(create.body.materials.map((m: any) => m.kind + ':' + m.sample), ['sample:house'], 'samples go through the standard materials path (K-017)');
  assert.ok(!create.headers.get('x-case-token'), 'no token header on the standard path');
  assert.equal(p.calls.filter((c) => c.url.includes('action=demo')).length, 0, 'the demo API is not used');
  (p.d.querySelector('[data-nav=inspect]') as HTMLElement).click();
  await p.until(() => !!p.d.querySelector('[data-nav=portfolio]'), 'case opened');
  (p.d.querySelector('[data-nav=portfolio]') as HTMLElement).click();
  await p.until(() => !!p.d.querySelector(`[data-entry="${CASE}"]`), 'entry listed');
  assert.match(p.d.querySelector(`[data-entry="${CASE}"]`)!.textContent!, /House · 160 m² · Novi Sad/);
  assert.doesNotMatch(p.w.localStorage.getItem('yle.v1'), /"token":"[^"]/, 'no token stored');
});

test('account panel: export, deletion request and sign-out', async () => {
  const p = page({ me: 'in' });
  await p.until(() => !!p.d.querySelector('[data-acct=account]'), 'portfolio');
  (p.d.querySelector('[data-acct=account]') as HTMLElement).click();
  await p.until(() => !!p.d.querySelector('[data-acct=panel]'), 'panel');
  (p.d.querySelector('[data-acct=delete]') as HTMLElement).click();
  await p.until(() => p.calls.some((c) => c.url === '/api/account?action=delete_request'), 'deletion request');
  (p.d.querySelector('[data-acct=signout]') as HTMLElement).click();
  await p.until(() => !!p.d.querySelector('[data-acct=signin]'), 'signed out');
  assert.ok(p.calls.some((c) => c.url === '/api/account?action=signout' && c.method === 'POST'));
});

// K-018 rework 3 (KCF-001): this test used to require the two demo buttons when accounts are off, which contradicts
// v0.3 01 §3, 04 screen 4 and Q1. It now requires the one research screen without a type choice.
test('sign-in not available here (503): the one research screen, no demo buttons', async () => {
  const p = page({ me: 'off' });
  await p.until(() => p.calls.some((c) => c.url.startsWith('/api/account')), 'probe');
  await sleep(30);
  assert.equal(p.d.querySelectorAll('[data-demo]').length, 0, 'no demo buttons');
  assert.ok(p.d.querySelector('[data-m=run]'), 'research screen');
  assert.equal(p.d.querySelector('[data-acct=signin]'), null);
});
