// K-020 stage A — open welcome page (owner decision 2026-11-23; spec .kiro/specs/k020-open-access).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { renderInspectionPage } from '../../../modules/inspection-case/ui';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const CASE = '11111111-1111-4111-8111-111111111111';
const SESSION = '55555555-5555-4555-8555-555555555555';
const OVERVIEW = {
  schemaVersion: 'overview-v0.1', identity: { title: 'Apartment, 64 m², Novi Sad', propertyType: 'apartment', subtype: null, location: 'Novi Sad', status: 'reported', citations: [] },
  characteristics: [], uncertain: [], contradictions: [], missing: [], focusAreas: [], nextActions: [], sources: [], unsupportedInputs: [],
  generator: { provider: 'openai', kind: 'ai' }, analysis: { status: 'used', provider: 'openai', model: 'gpt-5-mini', sent: [] },
};
const AGG = { case: { id: CASE, propertyId: 'p', status: 'open', lang: 'ru', profile: { type: 'apartment', area_m2: 64 }, version: 1 }, propertyRecord: null,
  sessions: [{ id: SESSION, caseId: CASE, status: 'active', lang: 'ru', startedAt: '', endedAt: null }], checklist: [], evidence: [], events: [] };

function open(opts: { fresh?: boolean; lang?: string; acct?: 'out' | 'off'; stored?: Record<string, unknown>; analyze?: number } = {}) {
  const calls: Array<{ line: string; body: any; headers: Headers }> = [];
  const dom = new JSDOM(renderInspectionPage(), {
    url: 'http://page.local/', runScripts: 'dangerously', pretendToBeVisual: true,
    beforeParse(w: any) {
      w.alert = () => undefined; w.scrollTo = () => undefined;
      if (!opts.fresh) w.localStorage.setItem('yle.v1', JSON.stringify({ lang: opts.lang ?? 'ru', ...(opts.stored ?? {}) })); w.localStorage.setItem('yle.splash', '1');
      w.fetch = async (u: string, o: RequestInit = {}) => {
        calls.push({ line: `${o.method ?? 'GET'} ${u}`, body: o.body ? JSON.parse(String(o.body)) : null, headers: new Headers(o.headers as any) });
        const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json' } });
        if (u.startsWith('/api/account')) return (opts.acct ?? 'out') === 'out' ? json({ error: 'not_signed_in' }, 401) : json({ error: 'sign_in_not_available' }, 503);
        if (u.startsWith('/api/materials')) {
          if (opts.analyze === 429) return json({ error: 'guest_limit' }, 429);
          return json({ ...AGG, accessToken: 'guest-case-token', caseId: CASE, overview: OVERVIEW, analysis: OVERVIEW.analysis, materials: [] }, 201);
        }
        if (u.startsWith('/api/questions')) return json([]);
        if (u.startsWith('/api/case')) return u.includes('action=overview') ? json(OVERVIEW) : json(AGG);
        return json({}, 404);
      };
    },
  });
  const d = dom.window.document, w = dom.window as any;
  const until = async (fn: () => boolean, label: string) => { const t = Date.now(); while (Date.now() - t < 4000) { if (fn()) return; await sleep(20); } throw new Error('timeout ' + label); };
  return { d, w, calls, until };
}

test('A1/A2: the site opens on the welcome page — greeting, what/who/how/result, no e-mail, greet pose, in RU/SR/EN/HE', async () => {
  // K-041: the character says the sub-headline of the approved content (one greeting, no duplicated description)
  const hello: Record<string, RegExp> = { ru: /Разберись, что ты покупаешь/, sr: /Saznajte šta kupujete/, en: /Understand what you are buying/, he: /./ };
  for (const lang of ['ru', 'sr', 'en', 'he']) {
    const p = open({ lang });
    await p.until(() => !!p.d.querySelector('[data-ln=actions]'), lang);
    assert.match(p.d.querySelector('[data-ln=hello]')!.textContent!, hello[lang], lang + ': greeting');
    assert.ok(p.d.querySelector('[data-ln=lead] b')!.textContent!.length > 15, lang + ': K-040 headline of the approved content, above the buttons');
    assert.equal(p.d.querySelectorAll('[data-ln=about] ol.pub-steps li').length, 5, lang + ': K-041 five steps');
    assert.equal(p.d.querySelectorAll('[data-ln=team] img').length, 3, lang + ': K-041 the specialist team');
    assert.ok(p.d.querySelectorAll('[data-ln=about] ul li').length >= 4, lang + ': K-041 benefits');
    assert.ok(p.d.querySelector('[data-pub=footer] [data-foot=terms]') && p.d.querySelector('[data-pub=footer] [data-foot=business]'), lang + ': K-040 footer links');
    assert.ok(p.d.querySelector('[data-ln=motto]')!.textContent!.length > 20, lang + ': motto');
    assert.equal(p.d.querySelectorAll('input[type=email],[data-acct=signin]').length, 0, lang + ': no e-mail before getting to know the program');
    assert.ok(p.d.querySelector('main .say svg'), lang + ': the character next to the greeting');
    assert.match(p.d.querySelector('main .say svg')!.outerHTML, /M74 160Q50 150 46 124/, lang + ': greet pose (waving arm of design/character/little-engineer-greet.svg)');
    assert.ok(p.d.querySelector('[data-ln=disc]')!.textContent!.length > 30, lang + ': preliminary-service note');
    assert.doesNotMatch(p.d.getElementById('app')!.textContent!, /гарант|guarantee|garant|מבטיח/i, lang + ': no guarantee');
    assert.equal(p.d.documentElement.dir, lang === 'he' ? 'rtl' : 'ltr');
  }
});

test('A3 / K-031: five languages in the header switch; the choice re-renders; Serbian Cyrillic is its own option', async () => {
  const p = open({ lang: 'en' });
  await p.until(() => !!p.d.querySelector('[data-ln=langs]'), 'langs');
  const names = [...p.d.querySelectorAll('[data-ln-lang]')].map((b) => b.textContent);
  assert.deepEqual(names, ['Русский', 'Srpski — latinica', 'Српски — ћирилица', 'English', 'עברית']);
  (p.d.querySelector('[data-ln-lang=he]') as HTMLElement).click();
  await p.until(() => p.d.documentElement.dir === 'rtl', 'hebrew');
  (p.d.querySelector('[data-ln-lang=sr-cyr]') as HTMLElement).click();
  await p.until(() => /Сазнајте шта купујете/.test(p.d.querySelector('[data-ln=hello]')!.textContent!), 'serbian cyrillic');
  assert.equal(p.d.querySelector('[data-ln-lang=sr-cyr]')!.getAttribute('aria-checked'), 'true');
  assert.match(p.d.querySelector('[data-ln-lang=sr-lat]')!.textContent!, /^Srpski — latinica$/, 'labels stay in their own script');
  assert.ok(p.d.querySelector('header [data-ln=langs]'), 'K-031: the switch lives in the header');
  assert.match(p.w.localStorage.getItem('yle.v1'), /"lang":"sr"/, 'the choice is remembered');
});

test('A4: «Try a ready example» runs the normal intake with the sample and the real AI, as a guest, no e-mail; the case token is kept', async () => {
  const p = open({ lang: 'ru' });
  await p.until(() => !!p.d.querySelector('[data-start=demo]'), 'landing');
  (p.d.querySelector('[data-start=demo]') as HTMLElement).click();
  await p.until(() => !!p.d.querySelector('[data-card=identity]'), 'K-021: the object card of the demo');
  const c = p.calls.find((x) => x.line === 'POST /api/materials?action=analyze')!;
  assert.deepEqual(c.body.materials.map((m: any) => [m.kind, m.sample]), [['sample', 'demo']]);
  assert.equal(c.body.display_lang, 'ru');
  assert.equal(c.headers.get('x-case-token'), null);
  assert.match(p.w.localStorage.getItem('yle.v1'), /guest-case-token/, 'the guest keeps the case token of this case only');
  assert.equal(p.w.sessionStorage.getItem('yle.session'), 'ru', 'the visit language is fixed');
  assert.equal(p.d.querySelectorAll('header [data-ln-lang]').length, 5, 'K-031: the header switch stays during the visit');
  const later = p.calls.filter((x) => x.line.startsWith('GET /api/case'));
  assert.ok(later.length && later.every((x) => x.headers.get('x-case-token') === 'guest-case-token'), 'later calls carry the case token');
});

test('A4: «Check my own property» opens the research screen without sign-in; a guest adds to its case with its token', async () => {
  const p = open({ lang: 'en', acct: 'off' });
  await p.until(() => !!p.d.querySelector('[data-start=own]'), 'landing');
  (p.d.querySelector('[data-start=own]') as HTMLElement).click();
  await p.until(() => !!p.d.querySelector('[data-m=run]'), 'research screen');
  (p.d.querySelector('[data-m=text]') as HTMLTextAreaElement).value = 'Flat 64 m2, Novi Sad, 3rd floor.';
  (p.d.querySelector('[data-m=add-text]') as HTMLElement).click();
  (p.d.querySelector('[data-m=confirm]') as HTMLInputElement).click();
  (p.d.querySelector('[data-m=run]') as HTMLElement).click();
  await p.until(() => !!p.d.querySelector('[data-card=identity]'), 'object card');
  assert.ok(p.calls.find((x) => x.line === 'POST /api/materials?action=analyze')!.body.confirmation.terms_version, 'confirmation sent');
});

test('A4.3: a guest over the limit gets a clear message; nothing is stored', async () => {
  const p = open({ lang: 'en', analyze: 429 });
  await p.until(() => !!p.d.querySelector('[data-start=demo]'), 'landing');
  (p.d.querySelector('[data-start=demo]') as HTMLElement).click();
  await p.until(() => /Too many new inspections/.test(p.d.getElementById('app')!.textContent!), 'limit message');
  assert.doesNotMatch(p.w.localStorage.getItem('yle.v1'), /"token":"[^"]/);
  // K-035: the reason is shown on the home page, next to the two buttons; never the empty form for own materials
  assert.ok(p.d.querySelector('[data-start=demo]') && p.d.querySelector('[data-start=own]'), 'still on the home page');
  assert.equal(p.d.querySelector('[data-m=link-card]'), null, 'no own-materials form');
});

test('A4: a saved guest case can be continued from the welcome page', async () => {
  const p = open({ lang: 'en', acct: 'off', stored: { caseId: CASE, token: 'guest-case-token', sessionId: SESSION } });
  await p.until(() => !!p.d.querySelector('[data-start=resume]'), 'resume link');
  (p.d.querySelector('[data-start=resume]') as HTMLElement).click();
  await p.until(() => p.calls.some((x) => x.line.startsWith('GET /api/case?id=' + CASE)), 'case loaded');
  assert.equal(p.calls.find((x) => x.line.startsWith('GET /api/case?id=' + CASE))!.headers.get('x-case-token'), 'guest-case-token');
});

test('K-031: the first visit is in English with no language step; the start actions are there at once', async () => {
  const p = open({ fresh: true });
  await p.until(() => !!p.d.querySelector('[data-start=demo]'), 'landing');
  assert.equal(p.d.documentElement.lang, 'en');
  assert.match(p.d.querySelector('[data-start=demo]')!.textContent!, /Try a ready example/);
  assert.equal(p.d.querySelectorAll('[data-ln=lang-card]').length, 0, 'no language card to pass first');
  assert.equal(p.d.querySelector('header [data-ln=langs] .langbtn')!.textContent, 'EN');
});
