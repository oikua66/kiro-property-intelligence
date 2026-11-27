// K-040: approved public content: start page, footer, Terms/Privacy (English only), Business page in five languages.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { renderInspectionPage } from '../../../modules/inspection-case/ui';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
function open(lang: string, demoMode = true) {
  const dom = new JSDOM(renderInspectionPage({ demoMode }), { url: 'http://page.local/', runScripts: 'dangerously', pretendToBeVisual: true,
    beforeParse(w: any) { w.localStorage.setItem('yle.splash', '1'); w.localStorage.setItem('yle.v1', JSON.stringify({ lang })); w.scrollTo = () => undefined; w.fetch = async () => new Response('{}', { status: 401 }); } });
  return dom;
}
const click = (d: Document, sel: string) => (d.querySelector(sel) as HTMLElement).click();

test('footer opens Terms and Privacy in English from every language, the business page in the language; Back returns', async () => {
  for (const lang of ['en', 'ru', 'sr', 'he']) {
    const dom = open(lang); const d = dom.window.document; await sleep(150);
    click(d, '[data-foot=terms]');
    const tp = d.querySelector('[data-pub=terms]')!; assert.equal(tp.getAttribute('lang'), 'en'); assert.match(tp.textContent!, /Terms of Service/); assert.match(tp.textContent!, /MB: 68055407 · PIB: 115052587/);
    click(d, '[data-pub=back]'); await sleep(50); assert.ok(d.querySelector('[data-start=own]'), lang + ': back on the start page');
    click(d, '[data-foot=privacy]'); assert.equal(d.querySelectorAll('[data-pub=providers] a').length, 7); assert.match(d.querySelector('[data-pub=privacy]')!.textContent!, /Draft, 27 November 2026/);
    click(d, '[data-pub=back]'); click(d, '[data-foot=business]');
    const bp = d.querySelector('[data-pub=business]')!;
    assert.match(bp.textContent!, { en: /Business Model & Roadmap/, ru: /Бизнес-модель и развитие/, sr: /Poslovni model i razvoj/, he: /מודל עסקי/ }[lang]!);
    assert.equal(d.documentElement.dir, lang === 'he' ? 'rtl' : 'ltr');
    assert.ok(d.querySelector('[data-foot=contact]')!.getAttribute('href') === 'mailto:consulting@koretskiy.com');
    dom.window.close();
  }
});

test('both entry buttons come right after the headline; the competition labels exist only in demo mode', async () => {
  for (const on of [true, false]) {
    const dom = open('en', on); const d = dom.window.document; await sleep(150);
    const order = [...d.querySelectorAll('main > *')].map((e) => e.getAttribute('data-ln') || e.tagName);
    assert.deepEqual(order.slice(0, 4), ['H1', 'lead', 'DIV', 'actions'], 'K-041: headline, the character with the sub-headline, the buttons');
    assert.equal(!!d.querySelector('[data-ln=competition]'), on); assert.equal(!!d.querySelector('[data-pub=competition]'), on);
    assert.equal(/Kiroween/.test(d.getElementById('app')!.textContent!), on);
    dom.window.close();
  }
});
