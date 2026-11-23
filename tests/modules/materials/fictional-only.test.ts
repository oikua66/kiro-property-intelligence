import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { client, startWorld } from '../account/world';
import { fictionalOnly, renderInspectionPage } from '../../../modules/inspection-case/ui';

// K-018 jury release, offline (pg-mem + real handlers + fake Neon Auth): MATERIALS_MODE=fictional_only.
// v0.3 06 §9: no real client documents until the privacy gate is passed. Enforced by the server, shown by the page.
const own = [{ kind: 'text', role: 'listing', text: 'Stan u Nišu, 64 m2, 3. sprat od 4.' }];

test('fictional-only mode: own materials need the confirmation (server); samples do not; mode off = unchanged', async () => {
  const w = await startWorld({ fictionalOnly: true });
  const a = client(w);
  try {
    await a.signIn('anna.test@example.org');
    const no = await a.call('POST', '/api/materials?action=analyze', { lang: 'en', materials: own });
    assert.equal(no.status, 400);
    assert.equal(no.json.error, 'fictional_confirmation_required');
    assert.equal((await w.pool.query('select count(*)::int as n from inspection_cases')).rows[0].n, 0, 'nothing stored');
    const yes = await a.call('POST', '/api/materials?action=analyze', { lang: 'en', materials: own, fictional_confirmed: true });
    assert.equal(yes.status, 201);
    const sample = await a.call('POST', '/api/materials?action=analyze', { lang: 'en', materials: [{ kind: 'sample', sample: 'house' }] });
    assert.equal(sample.status, 201, 'prepared fictional samples need no confirmation');
  } finally { await w.close(); }
  const off = await startWorld();
  const b = client(off);
  try {
    await b.signIn('boris.test@example.org');
    assert.equal((await b.call('POST', '/api/materials?action=analyze', { lang: 'en', materials: own })).status, 201);
  } finally { await off.close(); }
});

test('fictional-only mode: env flag, page notice and checkbox in RU/SR/EN/HE; none when off', () => {
  assert.equal(fictionalOnly({ MATERIALS_MODE: 'fictional_only' } as never), true);
  assert.equal(fictionalOnly({} as never), false);
  for (const [lang, re] of [['ru', /вымышленные/], ['sr', /izmišljene/], ['en', /fictional/], ['he', /בדיוניים/]] as const) {
    const dom = new JSDOM(renderInspectionPage({ fictionalOnly: true }), {
      runScripts: 'dangerously', url: 'http://page.local/',
      beforeParse(win: any) { win.sessionStorage.setItem("yle.session", "1"); // K-020: a visit already started (landing tested in landing.test.ts)
 win.localStorage.setItem('yle.v1', JSON.stringify({ lang })); win.localStorage.setItem('yle.splash', '1'); win.fetch = async () => new Response('{}', { status: 503 }); win.scrollTo = () => undefined; },
    });
    const d = dom.window.document;
    assert.match(d.querySelector('[data-m=fictional-note]')!.textContent!, re, lang);
    assert.match(d.querySelector('[data-m=confirm]')!.parentElement!.textContent!, /izmišljen|вымышлен|fictional|בדיוני/, lang + ': one confirmation checkbox also declares the materials fictional');
  }
  const dom = new JSDOM(renderInspectionPage(), { runScripts: 'dangerously', url: 'http://page.local/', beforeParse(win: any) { win.sessionStorage.setItem("yle.session", "1"); // K-020: a visit already started (landing tested in landing.test.ts)
 win.fetch = async () => new Response('{}', { status: 503 }); win.scrollTo = () => undefined; } });
  assert.equal(dom.window.document.querySelector('[data-m=fictional-note]'), null);
});
