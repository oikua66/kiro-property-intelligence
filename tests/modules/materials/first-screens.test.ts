// K-021 — first screens and the dialogue with the Little Engineer (owner order 2026-11-24). Offline: real page script
// in jsdom; /api/* answered by a fake. Server behaviour is covered in assess.http.test.ts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { renderInspectionPage } from '../../../modules/inspection-case/ui';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const CASE = '11111111-1111-4111-8111-111111111111';
const IMG = '22222222-2222-4222-8222-222222222222';
const OVERVIEW = {
  schemaVersion: 'overview-v0.2', identity: { title: 'Квартира, 54 м², Novi Sad', propertyType: 'apartment', subtype: null, location: 'Novi Sad', status: 'reported', citations: [] },
  characteristics: [{ text: 'Площадь: 54 м²', status: 'confirmed', citations: [{ sourceId: 'register', quote: '54' }] }, { text: 'Built 1978 (inferred)', status: 'inferred', citations: [] }],
  uncertain: [{ text: 'Влаги нет', status: 'reported', citations: [] }], contradictions: [{ field: 'area_m2', text: '58 vs 54', claims: [] }], missing: [], focusAreas: [], nextActions: [],
  sources: [], unsupportedInputs: [], disclaimer: 'Preliminary.', generator: { provider: 'openai', kind: 'ai', version: 'x' },
  ai: { risks: [], sellerQuestions: [], directions: [], rejected: { claims: 0, items: 0 },
    card: { location: [{ text: 'Рядом парк и остановка автобуса', citations: [] }], price: { amount: 98000, currency: 'EUR', citations: [] }, included: [{ text: 'Кухня с техникой', citations: [] }], systems: [{ system: 'heating', text: 'Центральное отопление', citations: [] }] } },
  analysis: { provider: 'openai', kind: 'ai', model: 'gpt-5-mini', aiStatus: 'used', maskingVersion: 'm', masked: {}, sent: [], notSent: [] },
};
const TALK = { version: 'assess-ai-v0.1', lang: 'ru', generatedAt: '', clarified: false, summary: 'Квартира выглядит ухоженной, но с площадью надо разобраться.',
  liked: ['Центральное отопление'], doubts: ['Площадь 58 или 54 м²?'], unknown: ['Год замены труб'], kit: ['Кухня с техникой'], cleared: [] };
const AGG = { case: { id: CASE, propertyId: 'p', status: 'open', lang: 'ru', profile: { type: 'apartment', area_m2: 54 }, version: 1 }, propertyRecord: null,
  sessions: [{ id: 's', caseId: CASE, status: 'active', lang: 'ru', startedAt: '', endedAt: null }], checklist: [], evidence: [], events: [] as any[] };

function open(opts: { assess?: number; clarify?: number; stored?: Record<string, unknown>; started?: boolean } = {}) {
  const calls: Array<{ line: string; body: any; headers: Headers }> = [];
  const dom = new JSDOM(renderInspectionPage(), {
    url: 'http://page.local/', runScripts: 'dangerously', pretendToBeVisual: true,
    beforeParse(w: any) {
      if (opts.started !== false) w.sessionStorage.setItem('yle.session', 'ru'); w.alert = () => undefined; w.scrollTo = () => undefined;
      w.URL.createObjectURL = () => 'blob:http://page.local/img-1';
      w.localStorage.setItem('yle.v1', JSON.stringify({ lang: 'ru', ...(opts.stored ?? {}) })); w.localStorage.setItem('yle.splash', '1');
      w.fetch = async (u: string, o: RequestInit = {}) => {
        calls.push({ line: `${o.method ?? 'GET'} ${u}`, body: o.body ? JSON.parse(String(o.body)) : null, headers: new Headers(o.headers as any) });
        const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json' } });
        if (u.includes('action=original')) return new Response(new Uint8Array([0x89, 0x50]), { status: 200, headers: { 'content-type': 'image/png' } });
        if (u.includes('action=assess')) {
          if (opts.assess) return json({ error: 'ai_failed' }, opts.assess);
          const body = JSON.parse(String(o.body));
          return json({ talk: body.clarify ? { ...TALK, clarified: true, cleared: ['Продавец подтвердил: 54 м² по документам'] } : TALK, overview: OVERVIEW }, 201);
        }
        if (u.startsWith('/api/materials?case_id=')) return json({ materials: [
          { id: 'm1', kind: 'sample', label: 'Объявление — prepared sample', status: 'not_stored', mime: null },
          { id: IMG, kind: 'image', label: 'plan.png', status: 'stored', mime: 'image/png' }] });
        if (u.startsWith('/api/materials?action=analyze&case_id=')) return opts.clarify ? json({ error: 'already_clarified' }, opts.clarify) : json({ caseId: CASE, overview: OVERVIEW, materials: [] }, 200);
        if (u.startsWith('/api/materials')) return json({ ...AGG, accessToken: 'guest-token', caseId: CASE, overview: OVERVIEW, materials: [] }, 201);
        if (u.startsWith('/api/questions')) return json([]);
        if (u.startsWith('/api/case')) return u.includes('action=overview') ? json(OVERVIEW) : json(AGG);
        return json({}, 404);
      };
    },
  });
  const d = dom.window.document, w = dom.window as any;
  const until = async (fn: () => boolean, label: string) => { const t = Date.now(); while (Date.now() - t < 4000) { if (fn()) return; await sleep(15); } throw new Error('timeout ' + label + ': ' + d.getElementById('app')!.textContent!.slice(0, 300)); };
  const app = () => d.getElementById('app')!.textContent!;
  // K-041: the start view is the presentation page; a started visit goes on with «Check my own property»
  if (opts.started !== false) { const tick = () => { const b = d.querySelector('[data-start=own]') as HTMLElement | null; if (b && !d.querySelector('[data-m=run]')) b.click(); else if (!b) setTimeout(tick, 20); }; setTimeout(tick, 20); }
  return { d, w, calls, until, app };
}
async function toCard(p: ReturnType<typeof open>) {
  await p.until(() => !!p.d.querySelector('[data-m=run]'), 'research');
  (p.d.querySelector('[data-m=sample-apartment]') as HTMLElement).click();
  (p.d.querySelector('[data-m=run]') as HTMLElement).click();
  await p.until(() => !!p.d.querySelector('[data-card=identity]') && !!p.d.querySelector('[data-mat]'), 'card with materials');
}

test('§1 card first: only extracted facts (no inferred lines), location, price with currency, included, systems, materials with viewing; no analysis, no tech labels', async () => {
  const p = await open(); await toCard(p);
  const txt = (k: string) => p.d.querySelector(`[data-card=${k}]`)!.textContent!;
  assert.match(txt('identity'), /Квартира, 54 м²/);
  assert.match(txt('facts'), /Площадь54 м²/); assert.match(txt('facts'), /Влаги нет/); assert.doesNotMatch(txt('facts'), /inferred|1978/, 'derived lines are not facts');
  assert.match(txt('where'), /парк/);
  assert.match(txt('price'), /98[\s\u00a0.,]?000 EUR/);
  assert.match(txt('included'), /Кухня с техникой/); assert.match(txt('systems'), /ОтоплениеЦентральное отопление/);
  assert.match(txt('materials'), /Текст объявления/, 'localized document name'); assert.doesNotMatch(txt('materials'), /prepared sample|Объявление —/);
  assert.match(p.d.querySelector('[data-card=source]')!.textContent!, /из присланных материалов/, 'user data apart from other sources');
  for (const bad of [/gpt-5|openai/i, /риск/i, /противореч/i, /sample-apartment|register/]) assert.doesNotMatch(p.app(), bad);
  assert.equal(p.d.querySelectorAll('nav.tabs').length, 0, 'no inspection tabs on the first screens');
  assert.ok(!p.calls.some((c) => c.line.includes('action=assess')), 'no analysis before «Анализировать»');
  await p.until(() => !!p.d.querySelector('[data-card=gallery] .g-main img'), 'gallery with the photo');
  (p.d.querySelector('[data-card=gallery] .g-main') as HTMLElement).click();
  await p.until(() => !!p.d.querySelector('[data-card=lightbox] img'), 'enlarged');
  const v = p.calls.find((c) => c.line.includes('action=original'))!;
  assert.match(v.line, new RegExp(`case_id=${CASE}&action=original&material_id=${IMG}`)); assert.equal(v.headers.get('x-case-token'), 'guest-token');
});

test('§2 «Анализировать» with a joke; §3 waiting animation with the original poses (reduced motion respected); §4 talk with two choices', async () => {
  const p = await open(); await toCard(p);
  assert.match(p.d.querySelector('[data-card=say]')!.textContent!, /изучим объект и подготовим вопросы/);
  assert.match(p.d.querySelector('[data-card=joke]')!.textContent!, /хакатон.*печеньки/);
  const btn = p.d.querySelector('[data-flow=analyze]') as HTMLElement;
  assert.equal(btn.textContent, 'Анализировать');
  btn.click();
  assert.ok(p.d.querySelector('.wait .pa') && p.d.querySelector('.wait .pb') && p.d.querySelector('.wait .gauge'), 'two original poses, papers and a gauge while waiting');
  assert.doesNotMatch(p.d.querySelector('.wait')!.textContent!, /%|минут/, 'no fake progress, no service message');
  await p.until(() => !!p.d.querySelector('[data-flow=go]'), 'talk');
  const req = p.calls.find((c) => c.line.includes('action=assess'))!;
  assert.deepEqual(req.body, { display_lang: 'ru', clarify: false }); assert.equal(req.headers.get('x-case-token'), 'guest-token');
  assert.match(p.d.querySelector('[data-talk=summary]')!.textContent!, /ухоженной/);
  for (const k of ['liked', 'doubts']) assert.ok(p.d.querySelector(`[data-talk=${k}]`), k);
  assert.equal(p.d.querySelectorAll('[data-talk=unknown],[data-talk=kit]').length, 0, 'short talk only');
  assert.equal(p.d.querySelector('[data-talk=cleared]'), null);
  assert.equal(p.d.querySelector('[data-flow=clarify]')!.textContent, 'Будем уточнять');
  assert.equal(p.d.querySelector('[data-flow=go]')!.textContent, 'Поедем смотреть');
  assert.doesNotMatch(p.app(), /gpt-5|openai|aiStatus|assess-ai/i, 'no model names or internal statuses');
  // back to the card keeps the data; «To my thoughts» returns without a new AI call
  (p.d.querySelector('[data-flow=back-card]') as HTMLElement).click();
  await p.until(() => !!p.d.querySelector('[data-flow=to-talk]'), 'card again');
  (p.d.querySelector('[data-flow=to-talk]') as HTMLElement).click();
  await p.until(() => !!p.d.querySelector('[data-flow=go]'), 'talk again');
  assert.equal(p.calls.filter((c) => c.line.includes('action=assess')).length, 1);
  const css = renderInspectionPage();
  assert.match(css, /@media \(prefers-reduced-motion:no-preference\)\{\.wait-art \.pa\{animation/, 'animation only without reduced motion');
});

test('§5 one clarification: own text needs the confirmation; sent once with clarification:true; «what became clearer»; no second offer', async () => {
  const p = await open(); await toCard(p);
  (p.d.querySelector('[data-flow=analyze]') as HTMLElement).click();
  await p.until(() => !!p.d.querySelector('[data-flow=clarify]'), 'talk');
  (p.d.querySelector('[data-flow=clarify]') as HTMLElement).click();
  await p.until(() => !!p.d.querySelector('[data-flow=cl-text]'), 'clarify view');
  (p.d.querySelector('[data-flow=cl-text]') as HTMLTextAreaElement).value = 'Риэлтор сказал: по документам 54 м².';
  (p.d.querySelector('[data-flow=cl-send]') as HTMLElement).click();
  await p.until(() => !!p.d.querySelector('[data-flow=msg]'), 'confirmation needed');
  assert.ok(!p.calls.some((c) => c.line.includes('analyze&case_id=')), 'nothing sent without the confirmation');
  const cf = p.d.querySelector('[data-m=confirm]') as HTMLInputElement; cf.checked = true; cf.dispatchEvent(new p.w.Event('change'));
  (p.d.querySelector('[data-flow=cl-send]') as HTMLElement).click();
  await p.until(() => !!p.d.querySelector('[data-talk=cleared]'), 'cleared');
  const add = p.calls.find((c) => c.line === `POST /api/materials?action=analyze&case_id=${CASE}`)!;
  assert.equal(add.body.clarification, true); assert.equal(add.body.materials[0].text, 'Риэлтор сказал: по документам 54 м².'); assert.ok(add.body.confirmation.terms_version);
  assert.equal(p.calls.filter((c) => c.line.includes('action=assess')).at(-1)!.body.clarify, true);
  assert.match(p.d.querySelector('[data-talk=cleared]')!.textContent!, /Что прояснилось.*54 м²/);
  assert.equal(p.d.querySelector('[data-flow=clarify]'), null, 'no second clarification');
  assert.ok(p.d.querySelector('[data-flow=go]'));
});

test('§6 «Поедем смотреть»: the engineer\'s line and the existing inspection; §7 home keeps the case and continues on the first screens', async () => {
  const p = await open(); await toCard(p);
  (p.d.querySelector('[data-flow=analyze]') as HTMLElement).click();
  await p.until(() => !!p.d.querySelector('[data-flow=go]'), 'talk');
  (p.d.querySelector('[data-flow=go]') as HTMLElement).click();
  // K-028: a page before the visit: the engineer's line, the phone link, «with me» or a free inspection
  await p.until(() => !!p.d.querySelector('[data-prep=with-me]'), 'before the visit');
  assert.match(p.app(), /Открой эту ссылку на телефоне/); assert.ok(p.d.querySelector('[data-prep=free]'));
  (p.d.querySelector('[data-prep=with-me]') as HTMLElement).click();
  await p.until(() => !!p.d.querySelector('[data-nav=questions]'), 'inspection');
  assert.ok(p.d.querySelector('[data-nav=free]'), 'the free inspection stays reachable from the list');
  assert.match(p.app(), /Ну, поехали! А пока ты едешь, я вопросики для продавца набросаю\./);
  assert.ok(p.d.querySelector('nav.tabs'), 'the existing inspection with its tabs');
  (p.d.querySelector('[data-home=logo]') as HTMLElement).click();
  await p.until(() => !!p.d.querySelector('[data-start=resume]'), 'home with «continue»');
  assert.match(p.w.localStorage.getItem('yle.v1'), /guest-token/);
});

test('a reopened case without a talk continues on the card; a failed analysis says so kindly and keeps the card', async () => {
  const p = await open({ assess: 502, started: false, stored: { caseId: CASE, token: 'guest-token', sessionId: 's' } });
  await p.until(() => !!p.d.querySelector('[data-start=resume]'), 'landing');
  (p.d.querySelector('[data-start=resume]') as HTMLElement).click();
  await p.until(() => !!p.d.querySelector('[data-card=identity]'), 'card on resume');
  (p.d.querySelector('[data-flow=analyze]') as HTMLElement).click();
  await p.until(() => !!p.d.querySelector('[data-flow=msg]'), 'message');
  assert.match(p.d.querySelector('[data-flow=msg]')!.textContent!, /Не получилось разобрать/);
  assert.ok(p.d.querySelector('[data-card=identity]'), 'still on the card');
  assert.doesNotMatch(readFileSync('modules/inspection-case/ui.ts', 'utf8').match(/var TC=\{[\s\S]*?\n\};/)![0], /gpt|openai/i);
});
