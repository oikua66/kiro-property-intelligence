import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { JSDOM } from 'jsdom';
import { assertTestBranch } from '../../../scripts/neon-guard';
import { createNeonPool, NeonPropertyMemoryRepository } from '../../../modules/storage/neon';
import { NeonCaseRepository, createCaseHandler } from '../../../modules/inspection-case';
import { renderInspectionPage } from '../../../modules/inspection-case/ui';

// Runs the real page script (jsdom) against the real API and the Neon TEST branch.
// jsdom is not a visual browser: layout is covered by static CSS checks and the screenshot step in the K-004 report.
const live = process.env.K002_DATABASE_URL && process.env.K002_CONFIRM_TEST_BRANCH === 'yes';
const ADMIN = 'ui-test-server-token';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

test('page flow: open demo house, mark items, comment, reload and resume, switch language', { skip: !live }, async () => {
  const pool = createNeonPool(assertTestBranch(process.env.K002_DATABASE_URL), 4);
  const repo = new NeonCaseRepository(pool, new NeonPropertyMemoryRepository(pool));
  // Public demo path (K-012b); test-only limits so repeated live runs from 127.0.0.1 are not throttled.
  const api = createCaseHandler({ apiToken: () => ADMIN, repo: () => repo, demo: () => ({ enabled: true, limits: { perClient: 1000, global: 1000, windowMs: 3600000 } }) });
  const server = createServer((req, res) => {
    if (req.url?.startsWith('/api/case')) return void api(req, res);
    res.setHeader('content-type', 'text/html; charset=utf-8');
    res.end(renderInspectionPage());
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
  let caseId: string | undefined;

  const open = async (storage: string | null) => {
    const dom = await JSDOM.fromURL(base, {
      runScripts: 'dangerously', pretendToBeVisual: true,
      beforeParse(w) { w.sessionStorage.setItem("yle.session", "1"); // K-020: a visit already started (landing tested in landing.test.ts)

        (w as any).fetch = (u: string, o: RequestInit) => fetch(new URL(u, base), o);
        w.alert = () => undefined;
        w.scrollTo = () => undefined;
        w.localStorage.setItem('yle.v1', storage ?? JSON.stringify({ lang: 'ru' })); w.localStorage.setItem('yle.splash', '1'); // Russian page, no intro (K-018 browser-language rule)
      },
    });
    return dom;
  };
  const until = async (fn: () => boolean, ms = 120000, label = '') => {
    const t = Date.now();
    while (Date.now() - t < ms) { if (fn()) return; await sleep(200); }
    throw new Error('timeout waiting for UI ' + label);
  };

  try {
    const dom = await open(null);
    const d = dom.window.document;
    assert.equal(d.querySelector('input[type=password]'), null, 'no server-token field (K-012b)');
    // Rework 3 (KCF-001): no demo button; the house sample goes through the one research screen
    await until(() => !!d.querySelector('[data-m=sample-house]'), 120000, 'research screen'); (d.querySelector('[data-m=sample-house]') as HTMLElement).click(); (d.querySelector('[data-m=run]') as HTMLElement).click();
    { const t0 = Date.now(); while (Date.now() - t0 < 120000 && !d.querySelector('[data-nav=inspect]') && !d.querySelector('.el')) await sleep(200); const go = d.querySelector('[data-nav=inspect]') as HTMLElement | null; if (go) go.click(); } // overview first, then the inspection
    await until(() => d.querySelectorAll('[data-el]').length > 0, 120000, 'elements after demo');
    assert.ok(d.querySelectorAll('.el').length >= 8, 'elements listed');
    assert.equal(d.querySelector('input[type=password]'), null, 'server token no longer on the page');
    const stored = JSON.parse(dom.window.localStorage.getItem('yle.v1')!);
    caseId = stored.caseId;
    assert.ok(stored.token && stored.token !== ADMIN, 'only the case token is stored');
    assert.doesNotMatch(dom.window.localStorage.getItem('yle.v1')!, new RegExp(ADMIN));

    (d.querySelector('[data-el]') as HTMLElement).click();
    await until(() => d.querySelectorAll('.card').length > 0);
    { const r = d.querySelector('.card .st input[data-s=attention]') as HTMLInputElement; r.checked = true; r.dispatchEvent(new d.defaultView!.Event('change')); }
    await until(() => (d.querySelector('.card .st input[data-s=attention]') as HTMLInputElement | null)?.checked === true && d.querySelector('.card .saved')?.textContent === 'Сохранено');
    const ta = d.querySelector('.card textarea') as HTMLTextAreaElement;
    ta.value = 'Пятно у угла, нужен специалист';
    ta.dispatchEvent(new dom.window.Event('blur'));
    await until(() => d.querySelector('.card .saved')?.textContent === 'Сохранено');
    const firstTitle = d.querySelector('.card h3')!.textContent;
    writeFileSync(`${process.env.KIROCREW_SCRATCH ?? '/tmp'}/ui-item.html`, '<!doctype html>' + d.documentElement.outerHTML.replace(/<script[\s\S]*?<\/script>/g, ''));
    const keep = dom.window.localStorage.getItem('yle.v1');
    dom.window.close();

    // "refresh": brand new page, only localStorage survives
    const dom2 = await open(keep);
    const d2 = dom2.window.document;
    [...d2.querySelectorAll('button')].find((b) => b.textContent?.includes('Продолжить'))!.click();
    await until(() => d2.querySelectorAll('.el').length > 0);
    (d2.querySelector('.el:not([data-nav])') as HTMLElement).click();
    await until(() => d2.querySelectorAll('.card').length > 0);
    assert.equal(d2.querySelector('.card .st input:checked')!.getAttribute('data-s'), 'attention');
    assert.equal((d2.querySelector('.card textarea') as HTMLTextAreaElement).value, 'Пятно у угла, нужен специалист');
    assert.equal(d2.querySelector('.card h3')!.textContent, firstTitle);
    ([...d2.querySelectorAll('.langs button')].find((b) => b.textContent === 'SR') as HTMLElement).click();
    assert.notEqual(d2.querySelector('.card h3')!.textContent, firstTitle, 'title switches language');
    assert.equal(d2.documentElement.lang, 'sr');
    assert.ok(d2.querySelector('.bubble'), 'engineer bubble present');
    dom2.window.close();
  } finally {
    server.close();
    if (caseId) {
      const r = await pool.query('select property_id from public.inspection_cases where id = $1', [caseId]);
      await pool.query('delete from public.inspection_cases where id = $1', [caseId]);
      if (r.rows[0]) await pool.query('delete from public.properties where id = $1', [r.rows[0].property_id]);
    }
    await pool.end();
  }
});
