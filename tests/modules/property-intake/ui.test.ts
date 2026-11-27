import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { renderInspectionPage } from '../../../modules/inspection-case/ui';
import { IntakeService } from '../../../modules/property-intake';
import { DEMO_APARTMENT, DEMO_HOUSE } from '../../../fixtures/intake/demo-properties';
import { generateAdaptiveChecklist } from '../../../modules/inspection-case/checklist-rules';
import { assessed, throughFirstScreens } from '../flow-helper';

// Offline: the real page script with a fake /api/case that answers with real IntakeService output.
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const CASE = '11111111-1111-4111-8111-111111111111';
const SESSION = '55555555-5555-4555-8555-555555555555';

async function page(kind: 'apartment' | 'house', lang = 'ru') {
  const r = await new IntakeService().analyze(kind === 'apartment' ? DEMO_APARTMENT : DEMO_HOUSE);
  const items = generateAdaptiveChecklist(r.profile!).map((d, i) => ({
    id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`, caseId: CASE, sessionId: SESSION, code: d.code, section: d.element, title: d.title.ru,
    guidance: d.guidance.ru, element: d.element, titleI18n: d.title, guidanceI18n: d.guidance, basis: d.basis, sourceRule: 't', status: 'not_checked', comment: '', updatedAt: '',
  }));
  const agg = { case: { id: CASE, propertyId: 'p', status: 'open', lang, profile: r.profile, version: 1 }, propertyRecord: null,
    sessions: [{ id: SESSION, caseId: CASE, status: 'active', lang, startedAt: '', endedAt: null }], checklist: items, evidence: [], events: [] };
  const after = await assessed(r.overview, (kind === 'apartment' ? DEMO_APARTMENT : DEMO_HOUSE) as never, lang);
  const posted: any[] = [];
  const dom = new JSDOM(renderInspectionPage({ accountsUi: true }), { // the full overview screen exists in account mode only (K-021)
    url: 'http://page.local/', runScripts: 'dangerously', pretendToBeVisual: true,
    beforeParse(w: any) { w.sessionStorage.setItem("yle.session", "1"); // K-020: a visit already started (landing tested in landing.test.ts)

      w.alert = () => undefined; w.scrollTo = () => undefined;
      w.localStorage.setItem('yle.v1', JSON.stringify({ lang }));
      w.fetch = async (u: string, o: RequestInit = {}) => {
        const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json' } });
        if (u.startsWith('/api/questions')) return json([]);
        // K-020: a guest's prepared example runs through the normal intake (materials, real AI), not the K-012b demo path
        if (u.startsWith('/api/materials?action=assess')) return json({ talk: after.talk, overview: after.overview }, 201);
        if (u.startsWith('/api/materials?case_id=')) return json({ materials: [] });
        if ((o.method ?? 'GET') === 'POST' && u === '/api/materials?action=analyze') { posted.push({ body: JSON.parse(String(o.body)), headers: new Headers(o.headers as any) }); return json({ ...agg, accessToken: 'case-token', caseId: CASE, overview: r.overview }, 201); }
        if (u.startsWith('/api/case')) {
          if ((o.method ?? 'GET') === 'POST' && u === '/api/case?action=demo') { posted.push({ body: JSON.parse(String(o.body)), headers: new Headers(o.headers as any) }); return json({ ...agg, accessToken: 'case-token', overview: r.overview, demo: true }, 201); }
          if ((o.method ?? 'GET') === 'POST' && u === '/api/case') throw new Error('the page must not call the admin create path');
          if (u.includes('action=overview')) return json(r.overview);
          if (u.includes('action=session')) return json({ id: SESSION }, 201);
          if (u.includes('action=seed')) return json(items, 201);
          return json(agg);
        }
        return json({}, 404);
      };
    },
  });
  const d = dom.window.document, w = dom.window as any;
  const until = async (fn: () => boolean, label: string) => { const t = Date.now(); while (Date.now() - t < 5000) { if (fn()) return; await sleep(20); } throw new Error('timeout ' + label); };
  // K-018 rework 3: one research screen; a prepared example is one secondary option, no house/apartment choice
  // K-041: the start view is the presentation page; «Check my own property» opens the research screen
  await until(() => !!d.querySelector('[data-start=own]') || !!d.querySelector('[data-m=run]'), 'home');
  if (!d.querySelector('[data-m=run]')) (d.querySelector('[data-start=own]') as HTMLElement).click();
  await until(() => !!d.querySelector('[data-m=run]'), 'research screen');
  (d.querySelector(`[data-m=sample-${kind}]`) as HTMLElement).click();
  (d.querySelector('[data-m=run]') as HTMLElement).click();
  await throughFirstScreens(d, until);
  return { d, w, posted, overview: r.overview, storage: () => w.localStorage.getItem('yle.v1') as string };
}

test('K-020: a guest\'s prepared example runs through the normal intake with the sample name only (no server token anywhere)', async () => {
  const a = await page('apartment');
  assert.equal(a.d.querySelectorAll('[data-demo]').length, 0, 'no demo buttons');
  assert.equal(a.posted.length, 1);
  assert.deepEqual(a.posted[0].body.materials.map((m: any) => [m.kind, m.sample]), [['sample', 'apartment']]);
  assert.equal(a.posted[0].body.profile, undefined);
  assert.equal(a.posted[0].body.intake, undefined);
  assert.equal(a.posted[0].headers.get('authorization'), null, 'no Authorization header on the guest create');
  assert.equal(a.posted[0].headers.get('x-case-token'), null, 'no token on a new guest research');
  assert.equal(a.d.querySelectorAll('input[type=password]').length, 0, 'no server-token field on the page');
  assert.match(a.storage(), /case-token/, 'the case-scoped token is kept for this case');
  const h = await page('house');
  assert.equal(h.posted[0].body.materials[0].sample, 'house');
});

test('"What we learned" shows the property-specific sections with statuses and sources', async () => {
  const a = await page('apartment');
  const text = (k: string) => a.d.querySelector(`[data-ov=${k}]`)?.textContent ?? '';
  assert.match(a.d.querySelector('h2')!.textContent!, /Что мы узнали/);
  assert.match(text('identity'), /Apartment, 54 m², Novi Sad/);
  assert.match(text('characteristics'), /Living area: 54 m²/);
  assert.deepEqual(a.overview.characteristics.find((x: any) => /Living area: 54/.test(x.text))!.citations.map((c: any) => c.sourceId), ['register'], 'the confirmed value cites only the record that supports it');
  assert.match(text('uncertain'), /nema vlage.*not verified/);
  assert.match(text('uncertain'), /со слов/);
  assert.match(text('contradictions'), /58 m² \(listing, agent-fields\) vs 54 m² \(register\)/);
  assert.match(text('missing'), /energy certificate/i);
  assert.match(text('focus'), /Ceiling under the building roof/);
  assert.match(text('focus'), /вывод/, 'inferred items are labelled');
  assert.match(a.d.querySelector('footer')!.textContent!, /deterministic-rules/, 'account mode: generator id in the footer');
  assert.match(a.d.querySelector('.notice')!.textContent!, /не осмотр и не заключение/);
});

test('the house overview differs and lists the unsupported URL', async () => {
  const h = await page('house', 'en');
  const text = (k: string) => h.d.querySelector(`[data-ov=${k}]`)?.textContent ?? '';
  assert.match(h.d.querySelector('h2')!.textContent!, /What we learned/);
  assert.match(text('focus'), /Septic tank/); assert.match(text('focus'), /Roof and rain drainage/);
  assert.doesNotMatch(text('focus'), /Ceiling under the building roof/);
  assert.match(text('contradictions'), /2015 \(listing\) vs 2009 \(seller\)/);
  assert.match(text('unsupported'), /listing-url: Fetching listing URLs is not supported yet/);
  assert.match(text('next'), /qualified specialist/);
});

test('overview text is rendered as text (no markup injection from sources)', async () => {
  const h = await page('house');
  assert.equal(h.d.querySelectorAll('[data-ov] script, [data-ov] img').length, 0);
});
