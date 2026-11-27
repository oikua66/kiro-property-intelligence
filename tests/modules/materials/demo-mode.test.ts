// K-038: the demo mode is one server switch; off = no demo on the page and the server refuses demo data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { renderInspectionPage } from '../../../modules/inspection-case/ui';
import { demoEnabled } from '../../../modules/demo/config';
import { client, startWorld } from '../account/world';

test('the switch: on when set to true or not set (contest), off only with DEMO_MODE_ENABLED=false', () => {
  assert.equal(demoEnabled({} as NodeJS.ProcessEnv), true);
  assert.equal(demoEnabled({ DEMO_MODE_ENABLED: 'true' } as NodeJS.ProcessEnv), true);
  assert.equal(demoEnabled({ DEMO_MODE_ENABLED: 'false' } as NodeJS.ProcessEnv), false);
});

test('off: no demo code, no demo button, no prepared samples on the page; on: the demo add-on is there', async () => {
  for (const on of [true, false]) {
    const html = renderInspectionPage({ demoMode: on });
    assert.equal(/DEMO_JOBS/.test(html), on, 'demo add-on code');
    const dom = new JSDOM(html, { url: 'http://page.local/', runScripts: 'dangerously', beforeParse(w: any) { w.localStorage.setItem('yle.splash', '1'); w.localStorage.setItem('yle.v1', JSON.stringify({ lang: 'en' })); w.fetch = async () => new Response('{}', { status: 401 }); w.scrollTo = () => undefined; } });
    await new Promise((r) => setTimeout(r, 200));
    const d = dom.window.document;
    assert.equal(!!d.querySelector('[data-start=demo]'), on, 'demo button');
    assert.ok(d.querySelector('[data-start=own]'), 'own property always');
    (d.querySelector('[data-start=own]') as HTMLElement).click();
    assert.equal(!!d.querySelector('[data-m=samples]'), on, 'prepared samples');
    dom.window.close();
  }
});

test('off: the server refuses prepared samples; own materials keep working', async () => {
  const prev = process.env.DEMO_MODE_ENABLED; process.env.DEMO_MODE_ENABLED = 'false';
  const w = await startWorld({}); const a = client(w);
  try {
    await a.signIn('anna.test@example.org');
    const r = await a.call('POST', '/api/materials?action=analyze', { lang: 'en', materials: [{ kind: 'sample', sample: 'demo' }] });
    assert.equal(r.status, 403); assert.equal(r.json?.error, 'demo_off');
    const r2 = await a.call('POST', '/api/materials?action=analyze', { lang: 'en', materials: [{ kind: 'text', role: 'listing', text: 'Stan u Nišu, 64 m2, 3. sprat od 4.' }] });
    assert.equal(r2.status, 201);
  } finally { await w.close(); if (prev === undefined) delete process.env.DEMO_MODE_ENABLED; else process.env.DEMO_MODE_ENABLED = prev; }
});
