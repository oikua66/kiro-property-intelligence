// K-018 rework 3 — acceptance of the entry (v0.3 01 §3, §4 p.1/3/6; 04 screen 4 and «Приёмка»; 09 P10, P13, A06, D05; Q1),
// changed by the owner decision K-020 stage A (2026-11-23): open access, a guest may research own materials.
// AC-E1 the research screen: text, PDF/photo file, link; no house/apartment choice, no demo buttons.
// AC-E2 prepared materials are one secondary, collapsed section ("try an example").
// AC-E3 a link is said to be kept, not fetched.
// AC-E4 (K-020) a guest's own materials are sent only after the confirmation (06 §4a); no account needed.
// AC-E5 (K-020) signed out with sign-in available: the open welcome page first, sign-in is one optional link.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { renderInspectionPage } from '../../../modules/inspection-case/ui';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
function open(acct: 'off' | 'out', lang = 'en', started = true) {
  const calls: Array<{ line: string; body: any; headers: Headers }> = [];
  const dom = new JSDOM(renderInspectionPage(), {
    url: 'http://page.local/', runScripts: 'dangerously', pretendToBeVisual: true,
    beforeParse(w: any) {
      if (started) w.sessionStorage.setItem('yle.session', lang);
      w.alert = () => undefined; w.scrollTo = () => undefined;
      w.localStorage.setItem('yle.v1', JSON.stringify({ lang })); w.localStorage.setItem('yle.splash', '1');
      w.fetch = async (u: string, o: RequestInit = {}) => {
        calls.push({ line: `${o.method ?? 'GET'} ${u}`, body: o.body ? JSON.parse(String(o.body)) : null, headers: new Headers(o.headers as any) });
        const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json' } });
        if (u.startsWith('/api/account')) return acct === 'out' ? json({ error: 'not_signed_in' }, 401) : json({ error: 'sign_in_not_available' }, 503);
        if (u.startsWith('/api/materials')) return json({ error: 'not_enough_information', overview: { missing: [] } }, 422);
        return json({ error: 'not expected' }, 500);
      };
    },
  });
  const d = dom.window.document;
  // K-041: the start view is the presentation page; a started visit goes on with «Check my own property»
  if (started) { const tick = () => { const b = d.querySelector('[data-start=own]') as HTMLElement | null; if (b && !d.querySelector('[data-m=run]')) b.click(); else if (!b) setTimeout(tick, 20); }; setTimeout(tick, 20); }
  return { d, calls };
}
const until = async (fn: () => boolean) => { const t = Date.now(); while (Date.now() - t < 4000) { if (fn()) return; await sleep(20); } throw new Error('timeout'); };

test('AC-E1/E2/E3: one research screen, no type choice, examples secondary, link honesty', async () => {
  for (const lang of ['en', 'ru', 'sr', 'he']) {
    const { d } = open('off', lang);
    await until(() => !!d.querySelector('[data-m=run]'));
    assert.equal(d.querySelectorAll('[data-demo]').length, 0, `${lang}: no demo buttons`);
    assert.ok(d.querySelector('[data-m=text]') && d.querySelector('[data-m=file]') && d.querySelector('[data-m=url]'), `${lang}: text, file, link`);
    assert.match((d.querySelector('[data-m=file]') as HTMLInputElement).accept, /application\/pdf.*image\/jpeg/);
    const ex = d.querySelector('details[data-m=samples]') as HTMLDetailsElement;
    assert.ok(ex && !ex.open, `${lang}: examples collapsed in one section`);
    assert.ok(ex.contains(d.querySelector('[data-m=sample-house]')) && ex.contains(d.querySelector('[data-m=sample-apartment]')));
    assert.ok(d.querySelector('[data-m=link-card] .muted')!.textContent!.length > 20, `${lang}: link note`);
    assert.equal(d.querySelector('main .card'), d.querySelector('[data-m=link-card]'), `${lang}: K-033 the link is the first way in`);
    const text = d.getElementById('app')!.textContent!;
    assert.doesNotMatch(text, /Open the demo house|Open the demo apartment|Открыть демо|פתיחת בית לדוגמה/, `${lang}: no demo start`);
  }
});

test('AC-E4 (K-020): a guest sends own materials only after the confirmation; no account, no token on a new research', async () => {
  const { d, calls } = open('off');
  await until(() => !!d.querySelector('[data-m=run]'));
  (d.querySelector('[data-m=text]') as HTMLTextAreaElement).value = 'Two-room flat, 54 m2, 3rd floor, Novi Sad.';
  (d.querySelector('[data-m=add-text]') as HTMLElement).click();
  (d.querySelector('[data-m=run]') as HTMLElement).click();
  await until(() => !!d.querySelector('[data-m=msg]'));
  assert.ok(!calls.some((c) => c.line.startsWith('POST /api/materials')), 'nothing sent without the confirmation');
  (d.querySelector('[data-m=confirm]') as HTMLInputElement).click();
  (d.querySelector('[data-m=run]') as HTMLElement).click();
  await until(() => calls.some((c) => c.line === 'POST /api/materials?action=analyze'));
  const c = calls.find((x) => x.line === 'POST /api/materials?action=analyze')!;
  assert.equal(c.body.confirmation.terms_version.length > 0, true, 'terms version sent');
  assert.equal(c.headers.get('x-case-token'), null);
  assert.ok(!calls.some((x) => x.line.startsWith('POST /api/case')), 'no admin or demo create path');
});

test('AC-E5 (K-020): the open demo version shows no sign-in, registration or account at all; no account call is made', async () => {
  for (const started of [false, true]) {
    const { d, calls } = open('out', 'en', started);
    await until(() => !!d.querySelector(started ? '[data-m=run]' : '[data-start=demo]'));
    await sleep(60);
    assert.equal(d.querySelectorAll('[data-start=signin],[data-start=account],[data-acct],input[type=email]').length, 0, `started=${started}: nothing to sign in with`);
    assert.doesNotMatch(d.getElementById('app')!.textContent!, /Sign in|Sign up|create an account|My account|Send me a code/i);
    assert.ok(!calls.some((c) => c.line.includes('/api/account')), 'the account API is not called');
  }
});

test('AC-E6 (K-020): with ACCOUNTS_UI=on the sign-in is one optional link on the welcome page', async () => {
  const calls: string[] = [];
  const dom = new JSDOM(renderInspectionPage({ accountsUi: true }), {
    url: 'http://page.local/', runScripts: 'dangerously', pretendToBeVisual: true,
    beforeParse(w: any) {
      w.scrollTo = () => undefined; w.localStorage.setItem('yle.v1', JSON.stringify({ lang: 'en' })); w.localStorage.setItem('yle.splash', '1');
      w.fetch = async (u: string) => { calls.push(u); return new Response(JSON.stringify({ error: 'not_signed_in' }), { status: 401, headers: { 'content-type': 'application/json' } }); };
    },
  });
  const d = dom.window.document;
  await until(() => !!d.querySelector('[data-start=signin]'));
  assert.equal(d.querySelector('[data-acct=signin]'), null, 'no e-mail form before getting to know the program');
});

test('K-020: the logo and «Home» go back to the welcome page; the guest case stays and can be continued; old sign-in URL is cleaned', async () => {
  const dom = new JSDOM(renderInspectionPage(), {
    url: 'http://page.local/signin?view=signin#register', runScripts: 'dangerously', pretendToBeVisual: true,
    beforeParse(w: any) {
      w.sessionStorage.setItem('yle.session', 'en'); w.scrollTo = () => undefined;
      w.localStorage.setItem('yle.v1', JSON.stringify({ lang: 'en', caseId: '11111111-1111-4111-8111-111111111111', token: 'guest-case-token' })); w.localStorage.setItem('yle.splash', '1');
      w.fetch = async () => new Response('{}', { status: 404, headers: { 'content-type': 'application/json' } });
    },
  });
  const d = dom.window.document, w = dom.window as any;
  await until(() => !!d.querySelector('[data-start=own]'));
  (d.querySelector('[data-start=own]') as HTMLElement).click(); // K-041: from the presentation page into the research screen
  await until(() => !!d.querySelector('[data-m=run]'));
  assert.equal(w.location.pathname + w.location.search + w.location.hash, '/', 'old sign-in address replaced by the home page');
  const logo = d.querySelector('header a[data-home=logo]') as HTMLAnchorElement;
  assert.ok(logo && logo.getAttribute('href') === '/' && logo.contains(d.querySelector('header .brand')), 'the logo is a link home');
  assert.ok(d.querySelector('header [data-home=link]'), 'a visible «Home» link');
  logo.click();
  await until(() => !!d.querySelector('[data-ln=lead]'));
  assert.ok(d.querySelector('[data-start=resume]'), 'the guest case can be continued');
  assert.equal(d.querySelector('[data-m=link-card]'), null, 'K-041: the presentation page, not the research screen');
  assert.match(w.localStorage.getItem('yle.v1'), /guest-case-token/, 'the guest case is kept');
  assert.equal(d.querySelector('header [data-home=link]'), null, 'already home');
  assert.match(renderInspectionPage(), /\['more',D\.accountsUi\?t\('tabMore'\):t\('lnHome'\)\]/, 'demo: the last tab is «Home», not a list of properties');
});
