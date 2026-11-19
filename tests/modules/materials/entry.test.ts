// K-018 rework 3 — acceptance of the entry (v0.3 01 §3, §4 p.1/3/6; 04 screen 4 and «Приёмка»; 09 P10, P13, A06, D05; Q1).
// AC-E1 the start screen is the one research screen: text, PDF/photo file, link; no house/apartment choice, no demo buttons.
// AC-E2 prepared materials are one secondary, collapsed section ("try an example").
// AC-E3 a link is said to be kept, not fetched.
// AC-E4 without an account own materials are not stored and the page says why; an example still runs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { renderInspectionPage } from '../../../modules/inspection-case/ui';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
function open(acct: 'off' | 'out', lang = 'en') {
  const calls: string[] = [];
  const dom = new JSDOM(renderInspectionPage(), {
    url: 'http://page.local/', runScripts: 'dangerously', pretendToBeVisual: true,
    beforeParse(w: any) {
      w.alert = () => undefined; w.scrollTo = () => undefined;
      w.localStorage.setItem('yle.v1', JSON.stringify({ lang })); w.localStorage.setItem('yle.splash', '1');
      w.fetch = async (u: string, o: RequestInit = {}) => {
        calls.push(`${o.method ?? 'GET'} ${u}`);
        const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json' } });
        if (u.startsWith('/api/account')) return acct === 'out' ? json({ error: 'not_signed_in' }, 401) : json({ error: 'sign_in_not_available' }, 503);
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

test('AC-E4: without an account own materials are not stored; the reason is shown', async () => {
  const { d, calls } = open('off');
  await until(() => !!d.querySelector('[data-m=run]'));
  (d.querySelector('[data-m=text]') as HTMLTextAreaElement).value = 'Two-room flat, 54 m2, 3rd floor, Novi Sad.';
  (d.querySelector('[data-m=add-text]') as HTMLElement).click();
  (d.querySelector('[data-m=run]') as HTMLElement).click();
  await until(() => !!d.querySelector('[data-m=msg]'));
  assert.match(d.querySelector('[data-m=msg]')!.textContent!, /signed-in account/);
  assert.ok(!calls.some((c) => c.startsWith('POST /api/materials') || c.startsWith('POST /api/case')), 'nothing sent for storage');
});

test('sign-in available but signed out: the entry is the account (Q1)', async () => {
  const { d } = open('out');
  await until(() => !!d.querySelector('[data-acct=signin]'));
  assert.equal(d.querySelectorAll('[data-demo]').length, 0);
});
