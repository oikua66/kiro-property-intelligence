// K-024 (owner decision, 2026-11-25): translation is automatic through the app's AI engine; the manual translate/correct buttons
// of the old screen were removed from the main interface. The tests below describe that old screen and are skipped, not deleted.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { JSDOM } from 'jsdom';
import { NeonQuestionRepository } from '../../../../modules/inspection-case/questions/neon';
import { createQuestionsHandler } from '../../../../modules/inspection-case/questions/http';
import { MockTranslationProvider } from '../../../../modules/inspection-case/translation/providers';
import { TranslationService } from '../../../../modules/inspection-case/translation/service';
import { TranslationUnavailableError } from '../../../../modules/inspection-case/translation/types';
import { renderInspectionPage } from '../../../../modules/inspection-case/ui';
import type { CaseRepository } from '../../../../modules/inspection-case/types';
import { createTestPool } from '../questions/pgmem-db';

// Offline: real page script (jsdom) -> real questions API -> pg-mem, with the mock translation provider.
const TOKEN = 'token-a';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** The mock "translates" RU->SR with a fixed Serbian sentence, so the show screen has real Serbian text. */
class DemoProvider extends MockTranslationProvider {
  override async translate(i: { text: string; from: 'ru' | 'sr' | 'en'; to: 'ru' | 'sr' | 'en'; kind: 'question' | 'answer' }): Promise<string> {
    await super.translate(i);
    if (i.to === 'sr') return 'Kada ste menjali krov i ko je radio?';
    if (i.to === 'ru') return 'Крышу меняли в 2015 году.';
    return 'When was the roof replaced?';
  }
}

async function start(opts: { provider?: MockTranslationProvider | null } = {}) {
  const w = createTestPool();
  const repo = new NeonQuestionRepository(w.pool);
  const provider = opts.provider === null ? null : opts.provider ?? new DemoProvider();
  const svc = new TranslationService(repo, { provider, dailyCharLimit: 10_000 });
  const cases = { verifyAccess: async (id: string, t: string) => id === w.caseId && t === TOKEN } as unknown as CaseRepository;
  const server = createServer(createQuestionsHandler({ apiToken: () => 'admin', cases: () => cases, questions: () => repo, translation: () => svc }));
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const apiBase = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
  const sessionId = '55555555-5555-4555-8555-555555555555';
  const aggregate = {
    case: { id: w.caseId, propertyId: 'p', status: 'in_inspection', lang: 'ru', profile: {}, version: 1, createdAt: '', updatedAt: '' },
    propertyRecord: null,
    sessions: [{ id: sessionId, caseId: w.caseId, status: 'active', lang: 'ru', startedAt: '', endedAt: null }],
    checklist: [{ id: w.itemId, caseId: w.caseId, sessionId, code: 'roof-cover', section: 'roof', title: 'Кровля', guidance: '', element: 'roof',
      titleI18n: { ru: 'Кровля', sr: 'Krov', en: 'Roof' }, guidanceI18n: { ru: 'g', sr: 'g', en: 'g' }, basis: 'general', sourceRule: 't', status: 'not_checked', comment: '', updatedAt: '' }],
    evidence: [], events: [],
  };
  const open = async (lang = 'ru') => {
    const dom = new JSDOM(renderInspectionPage(), {
      url: 'http://page.local/', runScripts: 'dangerously', pretendToBeVisual: true,
      beforeParse(win: any) { win.sessionStorage.setItem("yle.session", "1"); // K-020: a visit already started (landing tested in landing.test.ts)

        win.alert = () => undefined; win.confirm = () => true; win.scrollTo = () => undefined;
        win.fetch = async (u: string, o: RequestInit = {}) => {
          if (u.startsWith('/api/questions')) return fetch(apiBase + u.slice('/api/questions'.length).replace(/^\//, ''), o);
          if (u.startsWith('/api/case')) return new Response(JSON.stringify(aggregate), { headers: { 'content-type': 'application/json' } });
          return new Response('{}', { status: 404 });
        };
        win.localStorage.setItem('yle.v1', JSON.stringify({ lang, caseId: w.caseId, token: TOKEN, sessionId }));
      },
    });
    const d = dom.window.document, win = dom.window as any;
    const until = async (fn: () => boolean, label: string, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (fn()) return; await sleep(30); } throw new Error('timeout: ' + label); };
    const btn = (text: string | RegExp, scope: ParentNode = d) => [...scope.querySelectorAll('button')].find((b) => (typeof text === 'string' ? b.textContent === text : text.test(b.textContent ?? ''))) as HTMLElement | undefined;
    const type = (el: Element, v: string) => { (el as HTMLInputElement).value = v; el.dispatchEvent(new win.Event('input')); };
    const choose = (el: Element, v: string) => { (el as HTMLSelectElement).value = v; el.dispatchEvent(new win.Event('change')); };
    btn(/Продолжить|Nastavi|Resume/)!.click();
    await until(() => !!d.querySelector('[data-nav=questions]'), 'elements');
    (d.querySelector('[data-nav=questions]') as HTMLElement).click();
    await until(() => !!d.querySelector('.notice'), 'questions view');
    return { d, win, until, btn, type, choose };
  };
  return { ...w, repo, server, provider, open };
}
type Page = Awaited<ReturnType<Awaited<ReturnType<typeof start>>['open']>>;
const addRu = async (p: Page, text: string) => {
  p.type(p.d.querySelector('.card textarea')!, text);
  p.btn(/^Добавить вопрос$/)!.click();
  await p.until(() => [...p.d.querySelectorAll('.qtext')].some((x) => x.textContent === text), 'question added');
};
const qCard = (p: Page) => p.d.querySelectorAll('.card')[1];

test.skip('RU question -> "Translate for the seller" -> original and Serbian shown together, stored on the server', async () => {
  const w = await start();
  try {
    const p = await w.open();
    await addRu(p, 'Когда меняли крышу и кто делал?');
    const auto = qCard(p).querySelector('[data-tr=auto]') as HTMLElement;
    assert.equal(auto.textContent, 'Перевести для продавца');
    auto.click();
    await p.until(() => !!qCard(p).querySelector('.trtext'), 'translation shown');
    assert.equal(qCard(p).querySelector('.qtext')!.textContent, 'Когда меняли крышу и кто делал?', 'original stays');
    assert.equal(qCard(p).querySelector('.trtext')!.textContent, 'Kada ste menjali krov i ko je radio?');
    assert.equal(qCard(p).querySelector('.trtext')!.getAttribute('lang'), 'sr');
    assert.match(qCard(p).querySelector('.trmeta')!.textContent!, /сербский · тестовый перевод/, 'origin is labelled, mock is visibly marked');
    const stored = (await w.repo.list(w.caseId))[0];
    assert.equal(stored.text, 'Когда меняли крышу и кто делал?');
    assert.deepEqual(stored.translations.map((t) => [t.sourceLang, t.targetLang, t.origin]), [['ru', 'sr', 'machine']]);
  } finally { w.server.close(); }
});

test.skip('manual correction is saved as a new translation and replaces the shown text', async () => {
  const w = await start();
  try {
    const p = await w.open();
    await addRu(p, 'Есть ли разрешение?');
    (qCard(p).querySelector('[data-tr=auto]') as HTMLElement).click();
    await p.until(() => !!qCard(p).querySelector('.trtext'), 'translated');
    (qCard(p).querySelector('[data-tr=manual]') as HTMLElement).click();
    await p.until(() => !!qCard(p).querySelector('.tr textarea'), 'edit form');
    assert.equal((qCard(p).querySelector('.tr textarea') as HTMLTextAreaElement).value, 'Kada ste menjali krov i ko je radio?', 'prefilled with the current translation');
    p.type(qCard(p).querySelector('.tr textarea')!, 'Da li postoji građevinska dozvola?');
    p.btn('Сохранить', qCard(p))!.click();
    await p.until(() => qCard(p).querySelector('.trtext')?.textContent === 'Da li postoji građevinska dozvola?', 'corrected');
    assert.match(qCard(p).querySelector('.trmeta')!.textContent!, /введён вручную/);
    assert.deepEqual((await w.repo.list(w.caseId))[0].translations.map((t) => t.origin), ['machine', 'manual'], 'machine text stays in history');
  } finally { w.server.close(); }
});

test.skip('Serbian answer -> Russian translation; seller_claim label stays; translation does not verify', async () => {
  const w = await start();
  try {
    const p = await w.open();
    await addRu(p, 'Когда меняли крышу?');
    p.btn('Ответ продавца')!.click();
    await p.until(() => qCard(p).querySelectorAll('textarea').length === 1, 'answer form');
    const langSel = qCard(p).querySelector('select[aria-label="Язык ответа"]') as HTMLSelectElement;
    assert.equal(langSel.value, 'sr', 'seller answers default to Serbian');
    p.type(qCard(p).querySelector('textarea')!, 'Krov je menjan 2015. godine.');
    p.btn('Сохранить ответ')!.click();
    await p.until(() => !!qCard(p).querySelector('.ans'), 'answer shown');
    const trBoxes = qCard(p).querySelectorAll('.tr');
    const answerTr = trBoxes[trBoxes.length - 1];
    const autoBtn = answerTr.querySelector('[data-tr=auto]') as HTMLElement;
    assert.equal(autoBtn.textContent, 'Перевести на русский');
    autoBtn.click();
    await p.until(() => [...qCard(p).querySelectorAll('.trtext')].some((x) => x.textContent === 'Крышу меняли в 2015 году.'), 'answer translated');
    assert.equal(qCard(p).querySelector('.ans')!.textContent, 'Krov je menjan 2015. godine.', 'original answer stays');
    assert.equal(qCard(p).querySelector('.claim')!.textContent, 'Со слов продавца, не проверено');
    assert.match(qCard(p).textContent!, /не подтверждает, что ответ правдив/);
    const s = (await w.repo.list(w.caseId))[0];
    assert.equal(s.answers[0].lang, 'sr'); assert.equal(s.answers[0].verification, 'seller_claim');
    assert.equal(s.translations.find((t) => t.answerId)!.targetLang, 'ru');
  } finally { w.server.close(); }
});

test.skip('show-to-seller screen: big Serbian text, Latin/Cyrillic switch, original toggle, navigation, back', async () => {
  const w = await start();
  try {
    const p = await w.open();
    await addRu(p, 'Когда меняли крышу и кто делал?');
    await addRu(p, 'Второй вопрос без перевода');
    (qCard(p).querySelector('[data-tr=auto]') as HTMLElement).click();
    await p.until(() => !!qCard(p).querySelector('.trtext'), 'translated');
    (qCard(p).querySelector('[data-show=open]') as HTMLElement).click();
    await p.until(() => !!p.d.querySelector('.show'), 'show screen');
    assert.equal(p.d.querySelector('header'), null, 'minimal screen: no app header');
    const big = () => p.d.querySelector('[data-show=text]')!;
    assert.equal(big().textContent, 'Kada ste menjali krov i ko je radio?');
    assert.equal(big().getAttribute('lang'), 'sr');
    assert.match(p.d.querySelector('style')!.textContent!, /\.showtext\{[^}]*font-size:clamp\(28px,8vw,56px\)/, 'large text');
    assert.ok(p.d.querySelectorAll('.show button').length <= 6, 'few controls');
    (p.d.querySelector('[data-show=script]') as HTMLElement).click();
    assert.equal(big().textContent, 'Када сте мењали кров и ко је радио?', 'Cyrillic');
    (p.d.querySelector('[data-show=script]') as HTMLElement).click();
    assert.equal(big().textContent, 'Kada ste menjali krov i ko je radio?', 'back to Latin');
    (p.d.querySelector('[data-show=toggle]') as HTMLElement).click();
    assert.equal(big().textContent, 'Когда меняли крышу и кто делал?', 'original');
    (p.d.querySelector('[data-show=toggle]') as HTMLElement).click();
    (p.d.querySelector('[data-show=next]') as HTMLElement).click();
    assert.match(big().textContent!, /Нет перевода на сербский/, 'untranslated question says so, nothing is invented');
    assert.match(p.d.querySelector('.shownav')!.textContent!, /2 \/ 2/);
    (p.d.querySelector('[data-show=prev]') as HTMLElement).click();
    assert.match(p.d.querySelector('.shownav')!.textContent!, /1 \/ 2/);
    (p.d.querySelector('[data-show=back]') as HTMLElement).click();
    await p.until(() => !!p.d.querySelector('.notice') && !p.d.querySelector('.show'), 'back to questions');
  } finally { w.server.close(); }
});

test.skip('Serbian question in Cyrillic is shown as typed and can be switched to Latin', async () => {
  const w = await start();
  try {
    const p = await w.open();
    p.choose(p.d.querySelector('.card select[aria-label="Язык текста"]')!, 'sr');
    await addRu(p, 'Да ли постоји грађевинска дозвола?');
    assert.equal((await w.repo.list(w.caseId))[0].lang, 'sr');
    (qCard(p).querySelector('[data-show=open]') as HTMLElement).click();
    await p.until(() => !!p.d.querySelector('.show'), 'show');
    assert.equal(p.d.querySelector('[data-show=text]')!.textContent, 'Da li postoji građevinska dozvola?', 'Latin by default');
    (p.d.querySelector('[data-show=script]') as HTMLElement).click();
    assert.equal(p.d.querySelector('[data-show=text]')!.textContent, 'Да ли постоји грађевинска дозвола?');
  } finally { w.server.close(); }
});

test.skip('AI not configured or down: clear message, nothing invented, questions still work, manual entry works', async () => {
  const w = await start({ provider: null });
  try {
    const p = await w.open();
    await addRu(p, 'Есть ли долги по коммунальным платежам?');
    (qCard(p).querySelector('[data-tr=auto]') as HTMLElement).click();
    await p.until(() => /Автоперевод пока не подключён/.test(qCard(p).querySelector('.saved.err')?.textContent ?? ''), 'not configured message');
    assert.equal(qCard(p).querySelector('.trtext'), null);
    assert.equal((await w.repo.list(w.caseId))[0].translations.length, 0);
    (qCard(p).querySelector('[data-tr=manual]') as HTMLElement).click();
    await p.until(() => !!qCard(p).querySelector('.tr textarea'), 'manual form');
    p.type(qCard(p).querySelector('.tr textarea')!, 'Da li postoje dugovi za komunalije?');
    p.btn('Сохранить', qCard(p))!.click();
    await p.until(() => !!qCard(p).querySelector('.trtext'), 'manual saved');
    p.btn('Ответ продавца')!.click();
    await p.until(() => qCard(p).querySelectorAll('textarea').length === 1, 'answer form');
    p.type(qCard(p).querySelector('textarea')!, 'Nema dugova.');
    p.btn('Сохранить ответ')!.click();
    await p.until(() => !!qCard(p).querySelector('.ans'), 'answering still works');
  } finally { w.server.close(); }
  const down = new DemoProvider(); down.failWith = new TranslationUnavailableError('x');
  const w2 = await start({ provider: down });
  try {
    const p = await w2.open();
    await addRu(p, 'Вопрос');
    (qCard(p).querySelector('[data-tr=auto]') as HTMLElement).click();
    await p.until(() => /Сервис перевода сейчас недоступен/.test(qCard(p).querySelector('.saved.err')?.textContent ?? ''), 'unavailable message');
  } finally { w2.server.close(); }
});

test.skip('translation UI is localized in SR and EN', async () => {
  for (const [lang, want] of [['sr', ['Prevedi za prodavca', 'Unesi prevod ručno', 'Prikaži prodavcu']], ['en', ['Translate for the seller', 'Enter translation by hand', 'Show to the seller']]] as const) {
    const w = await start();
    try {
      const p = await w.open(lang);
      p.type(p.d.querySelector('.card textarea')!, 'Pitanje?');
      p.choose(p.d.querySelector('.card select[aria-label="' + (lang === 'sr' ? 'Jezik teksta' : 'Text language') + '"]')!, 'ru');
      p.btn(lang === 'sr' ? 'Dodaj pitanje' : 'Add question')!.click();
      await p.until(() => !!p.d.querySelector('.qtext'), 'added');
      const card = qCard(p);
      assert.equal(card.querySelector('[data-tr=auto]')!.textContent, want[0]);
      assert.equal(card.querySelector('[data-tr=manual]')!.textContent, want[1]);
      assert.equal(card.querySelector('[data-show=open]')!.textContent, want[2]);
      (card.querySelector('[data-show=open]') as HTMLElement).click();
      await p.until(() => !!p.d.querySelector('.show'), 'show');
      assert.equal(p.d.querySelector('[data-show=back]')!.textContent, lang === 'sr' ? 'Nazad na pregled' : 'Back to the inspection');
    } finally { w.server.close(); }
  }
});

test('page: Serbian transliteration source is embedded once and contains no secrets', () => {
  const html = renderInspectionPage();
  assert.equal((html.match(/function toCyr\(/g) ?? []).length, 1);
  assert.doesNotMatch(html, /OPENAI|sk-[A-Za-z0-9]{10}|api\.openai\.com|TRANSLATION_/);
});
