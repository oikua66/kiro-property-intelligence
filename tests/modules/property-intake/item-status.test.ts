import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { JSDOM } from 'jsdom';
import { NeonCaseRepository, createCaseHandler } from '../../../modules/inspection-case';
import { NeonPropertyMemoryRepository } from '../../../modules/storage/neon';
import { renderInspectionPage } from '../../../modules/inspection-case/ui';
import { createPglitePool } from '../../db/pglite-pool';

// K-029: a written note on an item that is still «Not checked» makes it «Remark»; a status the buyer chose is never overridden;
// the status survives leaving the section and coming back. Real case API and repository on PGlite (Postgres 16 with all
// migrations; pg-mem cannot run the item-update SQL), real page in jsdom. Skipped when PGlite is not available (PGLITE_PATH).
const ADMIN = 'k029-server-token';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function start() {
  const pool = await createPglitePool();
  if (!pool) return null;
  const repo = new NeonCaseRepository(pool, new NeonPropertyMemoryRepository(pool));
  const server = createServer(createCaseHandler({ apiToken: () => ADMIN, repo: () => repo }));
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
  const call = async (token: string, method: string, qs: string, body?: unknown) => {
    const r = await fetch(base + qs, { method, headers: { 'x-case-token': token, 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: r.status, json: (await r.json().catch(() => null)) as any };
  };
  // pg-mem lacks jsonb_to_recordset used by the bulk seed: items are added one by one (same table, same rules)
  const seed = async (tok: string, sid: string) => {
    const out = [];
    for (const [code, section, title] of [['site-drain', 'site', 'Водоотвод и уклон у стен'], ['site-bounds', 'site', 'Границы участка и постройки'], ['roof-cover', 'roof', 'Кровля']]) {
      out.push((await call(tok, 'POST', `?action=item&session_id=${sid}`, { code, section, title, guidance: '' })).json);
    }
    return out as Array<{ id: string }>;
  };
  return { server, base, call, seed, pool };
}

test('API: a note on an unchecked item becomes «attention»; an explicit status wins; an empty note changes nothing; free photos are not remarks', async (t) => {
  const w = await start();
  if (!w) { t.skip('PGlite not available (set PGLITE_PATH)'); return; }
  try {
    const c = await w.call(ADMIN, 'POST', '', { intake: { fixture: 'apartment' }, lang: 'ru' });
    const tok = c.json.accessToken, id = c.json.case.id;
    const s = (await w.call(tok, 'POST', `?id=${id}&action=session`, { lang: 'ru' })).json;
    const items = await w.seed(tok, s.id);
    const patch = (i: number, body: unknown) => w.call(tok, 'PATCH', `?action=item&item_id=${items[i].id}`, body);
    assert.equal((await patch(0, { comment: '   ' })).json.status, 'not_checked', 'a blank note is not a remark');
    assert.equal((await patch(0, { comment: 'Лужа у стен' })).json.status, 'attention', 'the note makes it a remark');
    assert.equal((await patch(1, { comment: 'всё ровно', status: 'ok' })).json.status, 'ok', 'a status chosen by the buyer is kept');
    assert.equal((await patch(1, { comment: 'всё ровно, уклон хороший' })).json.status, 'ok', 'a later note does not change a chosen status');
    assert.equal((await patch(2, { status: 'not_checked', comment: 'пока не смотрел' })).json.status, 'not_checked', 'an explicit «not checked» with a note is kept');
    const free = (await w.call(tok, 'POST', `?action=item&session_id=${s.id}`, { code: 'free-x', section: 'free', title: 'Свободное фото', guidance: '' })).json;
    assert.equal((await w.call(tok, 'PATCH', `?action=item&item_id=${free.id}`, { comment: 'какая-то стена' })).json.status, 'not_checked', 'a free photo note says nothing about a defect');
    const agg = (await w.call(tok, 'GET', `?id=${id}`)).json;
    assert.equal(agg.checklist.find((i: any) => i.id === items[0].id).status, 'attention', 'stored');
  } finally { w.server.close(); }
});

test('page: type a note -> the status tile switches -> leave the section and return -> the status is still there', async (t) => {
  const w = await start();
  if (!w) { t.skip('PGlite not available (set PGLITE_PATH)'); return; }
  try {
    const c = await w.call(ADMIN, 'POST', '', { intake: { fixture: 'apartment' }, lang: 'ru' });
    const tok = c.json.accessToken, id = c.json.case.id;
    const s = (await w.call(tok, 'POST', `?id=${id}&action=session`, { lang: 'ru' })).json;
    await w.seed(tok, s.id);
    // an engineer talk exists, as after «Analyse»: «Continue» then opens the inspection sections
    await w.pool.query("insert into public.case_events(case_id, event_type, payload) values ($1,'analysis.talk',$2::jsonb)", [id, JSON.stringify({ talk: { version: 'v', lang: 'ru', generatedAt: '', clarified: false, summary: 'Смотри', liked: [], doubts: [], unknown: [], kit: [], cleared: [] } })]);
    const open = async () => {
      const dom = new JSDOM(renderInspectionPage(), {
        url: 'http://page.local/', runScripts: 'dangerously', pretendToBeVisual: true,
        beforeParse(win: any) {
          win.sessionStorage.setItem('yle.session', 'ru'); win.alert = () => undefined; win.confirm = () => true; win.scrollTo = () => undefined;
          win.fetch = async (u: string, o: RequestInit = {}) => (u.startsWith('/api/case') ? fetch(w.base + u.replace(/^\//, ''), o) : new Response('{}', { status: 404 }));
          win.localStorage.setItem('yle.v1', JSON.stringify({ lang: 'ru', caseId: id, token: tok, sessionId: s.id }));
        },
      });
      const d = dom.window.document, win = dom.window as any;
      const until = async (fn: () => boolean, label: string) => { for (let i = 0; i < 250; i++) { if (fn()) return; await sleep(30); } throw new Error('timeout: ' + label + ' :: ' + (d.body.textContent ?? '').slice(0, 300)); };
      (d.querySelector('[data-start=resume] button') as HTMLElement).click();
      await until(() => d.querySelectorAll('[data-el]').length > 0, 'sections');
      return { dom, d, win, until };
    };
    const first = await open();
    const sectionKey = (first.d.querySelector('[data-el]') as HTMLElement).getAttribute('data-el')!;
    (first.d.querySelector('[data-el]') as HTMLElement).click();
    await first.until(() => first.d.querySelectorAll('.card textarea').length > 0, 'section opened');
    const card = first.d.querySelector('.card[data-card-item]') as HTMLElement;
    const itemId = card.getAttribute('data-card-item')!;
    const checked = () => (first.d.querySelector(`input[name="st-${itemId}"]:checked`) as HTMLInputElement | null)?.value;
    assert.equal(checked(), 'not_checked', 'starts as not checked');
    const ta = card.querySelector('textarea') as HTMLTextAreaElement;
    ta.value = 'Лужа у стен'; ta.dispatchEvent(new first.win.Event('input')); ta.dispatchEvent(new first.win.Event('blur'));
    await first.until(() => checked() === 'attention', 'the tile switches to «remark»');
    first.dom.window.close();

    // back in the section on a fresh page: the status is stored
    const again = await open();
    (again.d.querySelector(`[data-el="${sectionKey}"]`) as HTMLElement).click();
    await again.until(() => !!again.d.querySelector(`input[name="st-${itemId}"]`), 'section reopened');
    assert.equal((again.d.querySelector(`input[name="st-${itemId}"]:checked`) as HTMLInputElement).value, 'attention');
    assert.equal((again.d.querySelector(`.card[data-card-item="${itemId}"] textarea`) as HTMLTextAreaElement).value, 'Лужа у стен');
    again.dom.window.close();
  } finally { w.server.close(); }
});
