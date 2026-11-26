import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { JSDOM } from 'jsdom';
import { NeonQuestionRepository } from '../../../../modules/inspection-case/questions/neon';
import { createQuestionsHandler } from '../../../../modules/inspection-case/questions/http';
import { renderInspectionPage } from '../../../../modules/inspection-case/ui';
import type { CaseRepository } from '../../../../modules/inspection-case/types';
import { createTestPool } from './pgmem-db';

// Offline: the real page script (jsdom) -> real questions API -> real repository on in-memory Postgres.
// The /api/case read is a fixed fake. No remote database, no network beyond 127.0.0.1.
const TOKEN = 'token-a';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function start() {
  const w = createTestPool();
  const repo = new NeonQuestionRepository(w.pool);
  const cases = { verifyAccess: async (id: string, t: string) => id === w.caseId && t === TOKEN } as unknown as CaseRepository;
  const server = createServer(createQuestionsHandler({ apiToken: () => 'admin-secret', cases: () => cases, questions: () => repo }));
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const apiBase = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
  const sessionId = '55555555-5555-4555-8555-555555555555';
  const item2 = '66666666-6666-4666-8666-666666666666';
  const mk = (id: string, code: string, element: string, ru: string, sr: string, en: string) => ({
    id, caseId: w.caseId, sessionId, code, section: element, title: ru, guidance: '', element, titleI18n: { ru, sr, en }, guidanceI18n: { ru: 'g', sr: 'g', en: 'g' },
    basis: 'general', sourceRule: 'test', status: 'not_checked', comment: '', updatedAt: '2026-11-11T12:00:00Z',
  });
  const aggregate = {
    case: { id: w.caseId, propertyId: 'p', status: 'in_inspection', lang: 'ru', profile: {}, version: 1, createdAt: '', updatedAt: '' },
    propertyRecord: null,
    sessions: [{ id: sessionId, caseId: w.caseId, status: 'active', lang: 'ru', startedAt: '', endedAt: null }],
    checklist: [mk(w.itemId, 'roof-cover', 'roof', 'Кровля: смещения', 'Krov: pomeranja', 'Roof covering'), mk(item2, 'walls-cracks', 'walls', 'Трещины в стенах', 'Pukotine u zidovima', 'Cracks in walls')],
    evidence: [], events: [],
  };
  const control = { questionsDown: false };
  const open = async (storage?: string) => {
    const dom = new JSDOM(renderInspectionPage(), {
      url: 'http://page.local/', runScripts: 'dangerously', pretendToBeVisual: true,
      beforeParse(win: any) { win.sessionStorage.setItem("yle.session", "1"); // K-020: a visit already started (landing tested in landing.test.ts)

        win.alert = () => undefined; win.confirm = () => true; win.scrollTo = () => undefined;
        win.fetch = async (u: string, o: RequestInit = {}) => {
          if (u.startsWith('/api/questions')) {
            if (control.questionsDown) throw new Error('network down');
            return fetch(apiBase + u.slice('/api/questions'.length).replace(/^\//, ''), o);
          }
          if (u.startsWith('/api/case') && (o.method ?? 'GET') === 'GET') return new Response(JSON.stringify(aggregate), { headers: { 'content-type': 'application/json' } });
          return new Response(JSON.stringify({ error: 'not found' }), { status: 404 });
        };
        win.localStorage.setItem('yle.v1', storage ?? JSON.stringify({ lang: 'ru', caseId: w.caseId, token: TOKEN, sessionId }));
        { const st0 = JSON.parse(storage ?? '{}'); if (st0.perCase) win.localStorage.setItem('yle.lang.' + w.caseId, st0.perCase); } // K-031: the language chosen for this property
      },
    });
    const d = dom.window.document;
    const win = dom.window as any;
    const until = async (fn: () => boolean, label: string, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (fn()) return; await sleep(30); } throw new Error('timeout: ' + label); };
    const btn = (text: string, scope: ParentNode = d) => [...scope.querySelectorAll('button')].find((b) => b.textContent === text) as HTMLElement | undefined;
    const type = (el: Element, value: string) => { (el as HTMLInputElement).value = value; el.dispatchEvent(new win.Event('input')); };
    (d.querySelector('[data-start=resume] button') as HTMLElement).click(); // resume card (any language)
    await until(() => d.querySelectorAll('.el').length > 0, 'elements');
    return { dom, d, win, until, btn, type, storage: () => win.localStorage.getItem('yle.v1') as string };
  };
  return { ...w, repo, server, open, control, sessionId, item2, aggregate };
}
const goQuestions = async (p: Awaited<ReturnType<Awaited<ReturnType<typeof start>>['open']>>) => {
  (p.d.querySelector('[data-nav=questions]') as HTMLElement).click();
  await p.until(() => !!p.d.querySelector('.notice'), 'questions view');
};
const addQuestion = async (p: Awaited<ReturnType<Awaited<ReturnType<typeof start>>['open']>>, text: string, n: number) => {
  p.type(p.d.querySelector('.card textarea')!, text);
  p.btn('Добавить вопрос')!.click();
  await p.until(() => p.d.querySelectorAll('.qtext').length === n, `question ${n} listed`);
};

test('questions page: add, link to item, answer as seller claim, history, no answer, edit, delete', async () => {
  const w = await start();
  try {
    const p = await w.open();
    assert.match(p.d.querySelector('[data-nav=questions]')!.textContent!, /Вопросы продавцу/);
    await goQuestions(p);
    assert.match(p.d.querySelector('.notice')!.textContent!, /со слов продавца.*не проверены/i, 'claim disclaimer is always visible');
    assert.match(p.d.body.textContent!, /Вопросов пока нет/);

    // add with a linked item and high priority
    const selects = p.d.querySelectorAll('.card select');
    (selects[0] as HTMLSelectElement).value = w.itemId; selects[0].dispatchEvent(new p.win.Event('change'));
    (selects[1] as HTMLSelectElement).value = 'high'; selects[1].dispatchEvent(new p.win.Event('change'));
    await addQuestion(p, 'Когда меняли кровлю?', 1);
    let card = p.d.querySelectorAll('.card')[1];
    assert.match(card.textContent!, /Без ответа/); assert.doesNotMatch(card.textContent!, /Высокая/, 'K-021: priority not shown in the demo'); assert.match(card.textContent!, /Кровля: смещения/);
    assert.equal((p.d.querySelector('.card textarea') as HTMLTextAreaElement).value, '', 'form is cleared after adding');

    // answer: shown as a seller claim, not as a fact
    p.btn('Ответ продавца')!.click();
    await p.until(() => p.d.querySelectorAll('.card')[1].querySelectorAll('textarea').length === 1, 'answer form');
    p.type(p.d.querySelectorAll('.card')[1].querySelector('textarea')!, '2015, делал мастер, без бумаг');
    p.btn('Сохранить ответ')!.click();
    await p.until(() => !!p.d.querySelector('.ans'), 'answer shown');
    card = p.d.querySelectorAll('.card')[1];
    assert.match(card.textContent!, /Есть ответ/);
    assert.equal(card.querySelector('.claim')!.textContent, 'Со слов продавца, не проверено');
    assert.equal(card.querySelector('.ans')!.textContent, '2015, делал мастер, без бумаг');

    // a second answer keeps the first one in history
    p.btn('Ответ продавца')!.click();
    await p.until(() => p.d.querySelectorAll('.card')[1].querySelectorAll('textarea').length === 1, 'answer form 2');
    p.type(p.d.querySelectorAll('.card')[1].querySelector('textarea')!, 'Уточнил: крышу чинили частично');
    p.btn('Сохранить ответ')!.click();
    await p.until(() => !!p.d.querySelector('details:not(.q-more)'), 'history');
    assert.match(p.d.querySelector('details:not(.q-more) summary')!.textContent!, /Прежние ответы \(1\)/);
    assert.equal(p.d.querySelectorAll('.ans').length, 2);
    assert.equal(p.d.querySelector('details:not(.q-more) .ans')!.textContent, '2015, делал мастер, без бумаг');

    // no answer on a second question
    await addQuestion(p, 'Есть ли разрешение на строительство?', 2);
    p.btn('Продавец не ответил', p.d.querySelectorAll('.card')[2])!.click();
    await p.until(() => /Продавец не ответил/.test(p.d.querySelectorAll('.card')[2].querySelector('.tag')!.textContent!), 'no answer tag');
    assert.equal(p.d.querySelectorAll('.card')[2].querySelectorAll('.qrow button').length, 4, 'no-answer button is gone, others remain');

    // edit the first question
    p.btn('Изменить', p.d.querySelectorAll('.card')[1])!.click();
    await p.until(() => p.d.querySelectorAll('.card')[1].querySelectorAll('textarea').length === 1, 'edit form');
    p.type(p.d.querySelectorAll('.card')[1].querySelector('textarea')!, 'Когда и кем меняли кровлю?');
    p.btn('Сохранить', p.d.querySelectorAll('.card')[1])!.click();
    await p.until(() => p.d.querySelectorAll('.qtext')[0]?.textContent === 'Когда и кем меняли кровлю?', 'edited');

    // delete the second one
    p.btn('Удалить', p.d.querySelectorAll('.card')[2])!.click();
    await p.until(() => p.d.querySelectorAll('.qtext').length === 1, 'deleted');

    // the entry on the elements list shows the counter
    (p.d.querySelector('nav.tabs [data-tab=elements]') as HTMLElement).click(); // K-018: Field Notebook tab bar
    await p.until(() => !!p.d.querySelector('[data-nav=questions]'), 'back');
    assert.equal(p.d.querySelector('[data-nav=questions] .cnt')!.textContent, '1');
    p.win.close();
  } finally { w.server.close(); }
});

test('questions survive a reload, show in the language of a new visit, and are HTML-safe', async () => {
  const w = await start();
  try {
    const p = await w.open();
    await goQuestions(p);
    await addQuestion(p, '<img src=x onerror=alert(1)> цена?', 1);
    assert.equal(p.d.querySelectorAll('.qtext img').length, 0, 'markup is shown as text');
    assert.match(p.d.querySelector('.qtext')!.textContent!, /<img src=x/);
    p.btn('Ответ продавца')!.click();
    await p.until(() => p.d.querySelectorAll('.card')[1].querySelectorAll('textarea').length === 1, 'form');
    p.type(p.d.querySelectorAll('.card')[1].querySelector('textarea')!, 'Сто тысяч <b>евро</b>');
    p.btn('Сохранить ответ')!.click();
    await p.until(() => !!p.d.querySelector('.ans'), 'answered');
    assert.equal(p.d.querySelectorAll('.ans b').length, 0);
    const saved = p.storage();
    p.win.close();

    const p2 = await w.open(saved); // new page, same browser storage
    assert.equal(p2.d.querySelector('[data-nav=questions] .cnt')!.textContent, '1');
    await goQuestions(p2);
    assert.match(p2.d.querySelector('.qtext')!.textContent!, /цена\?/);
    assert.match(p2.d.querySelector('.ans')!.textContent!, /Сто тысяч/);
    assert.equal(p2.d.querySelector('.claim')!.textContent, 'Со слов продавца, не проверено');
    p2.win.close();
    // K-031: a property keeps the language chosen for it (yle.lang.<case>); the same questions are shown in that language.
    const inLang = (lang: string) => JSON.stringify({ ...JSON.parse(saved), lang, perCase: lang });
    const p3 = await w.open(inLang('sr'));
    await goQuestions(p3);
    assert.match(p3.d.querySelector('.notice')!.textContent!, /reči prodavca/);
    assert.equal(p3.d.querySelector('.claim')!.textContent, 'Prema prodavcu, nije provereno');
    assert.ok(p3.btn('Odgovor prodavca'));
    assert.equal(p3.d.querySelectorAll('[data-lang]').length, 0, 'no language switch inside the visit');
    p3.win.close();
    const p4 = await w.open(inLang('en'));
    await goQuestions(p4);
    assert.match(p4.d.querySelector('.notice')!.textContent!, /not verified/);
    assert.equal(p4.d.querySelector('.claim')!.textContent, 'Seller claim, not verified');
    assert.ok(p4.btn('Seller answer') && p4.btn('Delete') && p4.btn('Edit'));
    p4.win.close();
  } finally { w.server.close(); }
});

test('item card has a link that prefills the question form; item list shows items of this session', async () => {
  const w = await start();
  try {
    const p = await w.open();
    ([...p.d.querySelectorAll('.el')].find((b) => b.textContent?.includes('Кровля') || b.textContent?.includes('roof') || b.textContent?.includes('Крыша')) as HTMLElement | undefined)?.click();
    if (!p.d.querySelector('[data-q=link]')) ([...p.d.querySelectorAll('.el')].filter((b) => !b.getAttribute('data-nav'))[0] as HTMLElement).click();
    await p.until(() => !!p.d.querySelector('[data-q=link]'), 'item card');
    (p.d.querySelector('[data-q=link]') as HTMLElement).click();
    await p.until(() => !!p.d.querySelector('.notice'), 'questions view');
    const opts = [...p.d.querySelectorAll('.card select')[0].querySelectorAll('option')].map((o) => o.textContent);
    assert.deepEqual(opts, ['Без привязки к пункту', 'Кровля: смещения', 'Трещины в стенах']);
    assert.notEqual((p.d.querySelectorAll('.card select')[0] as HTMLSelectElement).value, '', 'item is preselected');
    p.win.close();
  } finally { w.server.close(); }
});

test('errors: questions API down does not break the inspection; stale edit refreshes the list; empty text is refused', async () => {
  const w = await start();
  try {
    w.control.questionsDown = true;
    const p = await w.open();
    assert.ok(p.d.querySelectorAll('.el').length >= 3, 'inspection still works');
    await goQuestions(p);
    assert.match(p.d.querySelector('.saved.err')!.textContent!, /Не удалось загрузить вопросы/);
    w.control.questionsDown = false;
    p.btn('Повторить')!.click();
    await p.until(() => !!p.d.querySelector('.card h3'), 'form after retry');

    // empty text -> validation message, nothing created
    p.btn('Добавить вопрос')!.click();
    await p.until(() => /Проверьте текст/.test(p.d.querySelector('.saved.err')?.textContent ?? ''), 'invalid message');
    assert.equal((await w.repo.list(w.caseId)).length, 0);

    // conflict: somebody else changes the question first
    await addQuestion(p, 'Исходный вопрос', 1);
    const q = (await w.repo.list(w.caseId))[0];
    await w.repo.update(q.id, { text: 'Изменено кем-то ещё' });
    p.btn('Ответ продавца')!.click();
    await p.until(() => p.d.querySelectorAll('.card')[1].querySelectorAll('textarea').length === 1, 'form');
    p.type(p.d.querySelectorAll('.card')[1].querySelector('textarea')!, 'мой ответ');
    p.btn('Сохранить ответ')!.click();
    await p.until(() => /уже изменили/.test(p.d.querySelector('.saved.err')?.textContent ?? ''), 'conflict message');
    assert.equal(p.d.querySelector('.qtext')!.textContent, 'Изменено кем-то ещё', 'list refreshed from the server');
    assert.equal((await w.repo.list(w.caseId))[0].answers.length, 0, 'stale answer was not stored');
    p.win.close();
  } finally { w.server.close(); }
});

// K-027: the page derives the state of a question from the visit (same rules as modules/inspection-case/question-state.ts).
test('page: a question linked to an inspection item follows it: open -> partial (note only) -> checked by the buyer; a seller answer stays separate', async () => {
  const w = await start();
  try {
    await w.repo.create(w.caseId, { text: 'Когда меняли кровлю?', itemId: w.itemId, priority: 'normal', lang: 'ru' });
    const tag = (p: Awaited<ReturnType<typeof w.open>>) => p.d.querySelector('.card [data-qstate]');
    const look = async (status: string, comment: string) => {
      const row = w.aggregate.checklist.find((c: { id: string }) => c.id === w.itemId) as { status: string; comment: string };
      row.status = status; row.comment = comment;
      const p = await w.open();
      await goQuestions(p);
      await p.until(() => !!tag(p), 'question card');
      const out = { kind: tag(p)!.getAttribute('data-qstate'), text: tag(p)!.textContent ?? '', obs: p.d.querySelector('[data-q=observations]')?.textContent ?? '' };
      p.win.close();
      return out;
    };
    assert.equal((await look('not_checked', '')).kind, 'open');
    const note = await look('not_checked', 'черепица новая');
    assert.equal(note.kind, 'partial', 'a note alone is not a complete answer'); assert.match(note.obs, /черепица новая/);
    const seen = await look('attention', 'смещение плитки у конька');
    assert.equal(seen.kind, 'observed'); assert.match(seen.text, /Проверено вами при осмотре/); assert.match(seen.obs, /смещение плитки у конька/); assert.match(seen.obs, /не ответ продавца/);
  } finally { w.server.close(); }
});
