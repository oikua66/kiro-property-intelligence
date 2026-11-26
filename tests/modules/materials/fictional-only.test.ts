import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { client, startWorld } from '../account/world';
import { fictionalOnly, renderInspectionPage } from '../../../modules/inspection-case/ui';

// K-029 (owner decision 2026-11-26): the «fictional materials only» mode of the jury release is switched off for good.
// Real materials are accepted with the one confirmation of 06 §4a; there is no «fictional» declaration on the server or the page.
const own = [{ kind: 'text', role: 'listing', text: 'Stan u Nišu, 64 m2, 3. sprat od 4.' }];

test('K-029: own (real) materials are analysed without a «fictional» declaration, even with the old switch set', async () => {
  const w = await startWorld({ fictionalOnly: true }); // the old wiring may still pass the switch: it has no effect
  const a = client(w);
  try {
    await a.signIn('anna.test@example.org');
    const r = await a.call('POST', '/api/materials?action=analyze', { lang: 'en', materials: own });
    assert.equal(r.status, 201);
    assert.notEqual(r.json?.error, 'fictional_confirmation_required');
  } finally { await w.close(); }
});

test('K-030: a public listing read from a link needs no confirmation; the user\'s own text still does', async () => {
  const w = await startWorld({});
  const a = client(w);
  try {
    await a.signIn('anna.test@example.org');
    const link = [{ kind: 'url', origin: 'link', url: 'https://www.example.rs/oglas/1' }, { kind: 'text', origin: 'link', role: 'listing', text: own[0].text }];
    const r = await a.call('POST', '/api/materials?action=analyze', { lang: 'en', materials: link, confirmation: null });
    assert.equal(r.status, 201, r.text.slice(0, 200));
    const r2 = await a.call('POST', '/api/materials?action=analyze', { lang: 'en', materials: own, confirmation: null });
    assert.equal(r2.status, 400); assert.equal(r2.json?.error, 'confirmation_required');
  } finally { await w.close(); }
});

test('K-029: no jury notice and no «fictional» wording in the confirmation, in RU/SR/EN/HE; MATERIALS_MODE is ignored', () => {
  assert.equal(fictionalOnly({ MATERIALS_MODE: 'fictional_only' } as never), false);
  for (const lang of ['ru', 'sr', 'en', 'he']) {
    const dom = new JSDOM(renderInspectionPage({ fictionalOnly: true }), {
      runScripts: 'dangerously', url: 'http://page.local/',
      beforeParse(win: any) { win.sessionStorage.setItem('yle.session', '1'); win.localStorage.setItem('yle.v1', JSON.stringify({ lang })); win.localStorage.setItem('yle.splash', '1'); win.fetch = async () => new Response('{}', { status: 503 }); win.scrollTo = () => undefined; },
    });
    const d = dom.window.document;
    (d.querySelector('[data-start=own]') as HTMLElement | null)?.click();
    assert.equal(d.querySelector('[data-m=fictional-note]'), null, lang + ': no jury notice');
    const conf = d.querySelector('[data-m=confirm]');
    if (conf) assert.doesNotMatch(conf.parentElement!.textContent!, /izmišljen|вымышлен|fictional|בדיוני/, lang + ': the confirmation does not declare the materials fictional');
    dom.window.close();
  }
});
