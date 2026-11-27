import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { renderInspectionPage } from '../../../modules/inspection-case/ui';

// The mobile page asks the report API with the case token and opens / downloads the result. Offline, fake fetch.
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const CASE = '11111111-1111-4111-8111-111111111111';
const SESSION = '55555555-5555-4555-8555-555555555555';

test('K-031: the final report opens on screen and downloads as PDF; failures show a message', async () => {
  const calls: Array<{ url: string; token: string | null }> = [];
  let opened: string | null = null;
  let fail = false;
  const agg = { case: { id: CASE, profile: { type: 'house' } }, sessions: [{ id: SESSION, status: 'active' }], checklist: [], evidence: [], events: [] };
  const dom = new JSDOM(renderInspectionPage(), {
    url: 'http://page.local/', runScripts: 'dangerously', pretendToBeVisual: true,
    beforeParse(w: any) { w.sessionStorage.setItem("yle.session", "1"); // K-020: a visit already started (landing tested in landing.test.ts)

      w.alert = () => undefined; w.scrollTo = () => undefined;
      w.URL.createObjectURL = () => 'blob:report-1'; w.URL.revokeObjectURL = () => undefined;
      w.open = () => { const win = { location: { set href(v: string) { opened = v; } }, close() {} }; return win; };
      w.localStorage.setItem('yle.v1', JSON.stringify({ lang: 'en', caseId: CASE, token: 'case-token', sessionId: SESSION }));
      w.fetch = async (u: string, o: RequestInit = {}) => {
        const token = (o.headers as Record<string, string> | undefined)?.['x-case-token'] ?? null;
        if (u.startsWith('/api/report')) { calls.push({ url: u, token }); return fail ? new Response('{}', { status: 503 }) : new Response('<html></html>', { headers: { 'content-type': 'text/html' } }); }
        if (u.startsWith('/api/questions')) return new Response('[]');
        if (u.includes('action=overview')) return new Response('{}', { status: 404 });
        return new Response(JSON.stringify(agg));
      };
    },
  });
  const d = dom.window.document;
  const until = async (fn: () => boolean) => { const t = Date.now(); while (Date.now() - t < 4000) { if (fn()) return; await sleep(20); } throw new Error('timeout calls=' + JSON.stringify(calls) + ' opened=' + opened + ' msg=' + (d.querySelector('[data-report="1"]')?.textContent ?? 'none')); };
  (d.querySelector('button[data-start=resume]') as HTMLElement).click(); // K-041: «Continue» on the home page
  await until(() => !!d.querySelector('[data-report=html]'));
  (d.querySelector('[data-report=html]') as HTMLElement).click();
  await until(() => opened !== null);
  assert.equal(opened, 'blob:report-1');
  assert.deepEqual(calls[0], { url: `/api/report?id=${CASE}&format=html&kind=final&lang=en`, token: 'case-token' });
  assert.match(d.querySelector('[data-report="1"]')!.textContent!, /Final inspection report/);
  (d.querySelector('[data-report=pdf]') as HTMLElement).click();
  await until(() => calls.length === 2);
  assert.match(calls[1].url, /format=pdf&kind=final/);
  await until(() => /PDF downloaded/.test(d.querySelector('[data-report="1"] .saved')?.textContent ?? ''));
  fail = true;
  (d.querySelector('[data-report=html]') as HTMLElement).click();
  await until(() => /Could not open the report/.test(d.querySelector('[data-report="1"] .saved.err')?.textContent ?? ''));
  dom.window.close();
});
