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
  return { d: dom.window.document, calls };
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
    assert.ok(d.querySelector('[data-m=url-note]')!.textContent!.length > 20, `${lang}: link note`);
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

test('AC-E5 (K-020): signed out with sign-in available: the open welcome page, sign-in is optional', async () => {
  const { d } = open('out', 'en', false);
  await until(() => !!d.querySelector('[data-start=signin]'));
  assert.ok(d.querySelector('[data-ln=langs]') && d.querySelector('[data-start=demo]') && d.querySelector('[data-start=own]'));
  assert.equal(d.querySelector('[data-acct=signin]'), null, 'no e-mail form before getting to know the program');
  assert.equal(d.querySelectorAll('input[type=email]').length, 0);
  assert.equal(d.querySelectorAll('[data-demo]').length, 0);
});
