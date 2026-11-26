import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { renderInspectionPage } from '../../../modules/inspection-case/ui';

// K-028: the phone opens ?h=<code>: the page exchanges it for the access of the SAME case, shows the page before the visit
// and creates nothing new (no analysis, no new case). Offline: a fixed fake API, jsdom.
const CASE = '11111111-2222-4333-8444-555555555555';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

test('phone: the one-time link opens the same case on the page before the visit and removes the code from the address', async () => {
  const calls: string[] = [];
  const aggregate = {
    case: { id: CASE, propertyId: 'p', status: 'in_inspection', lang: 'en', profile: {}, version: 1, createdAt: '', updatedAt: '' }, propertyRecord: null,
    sessions: [{ id: 's1', caseId: CASE, status: 'active', lang: 'en', startedAt: '', endedAt: null }], checklist: [], evidence: [],
    events: [{ id: 'e1', caseId: CASE, eventType: 'analysis.talk', payload: { talk: { summary: 'Hello', liked: [], doubts: [], unknown: [], kit: [], cleared: [], lang: 'en', version: 'v', generatedAt: '', clarified: false } }, createdAt: '' }],
  };
  const dom = new JSDOM(renderInspectionPage(), {
    url: `http://page.local/?h=${CASE}.AAAAAAAAAAAAAAAAAAAAAA`, runScripts: 'dangerously', pretendToBeVisual: true,
    beforeParse(win: any) {
      win.alert = () => undefined; win.scrollTo = () => undefined;
      win.fetch = async (u: string, o: RequestInit = {}) => {
        calls.push(`${o.method ?? 'GET'} ${u}`);
        const ok = (b: unknown) => new Response(JSON.stringify(b), { headers: { 'content-type': 'application/json' } });
        if (u.includes('action=handoff_claim')) return ok({ caseId: CASE, token: 'case-token', lang: 'en' });
        if (u.startsWith('/api/case?id=') && !u.includes('action=')) return ok(aggregate);
        if (u.startsWith('/api/questions')) return ok([]);
        return new Response('{}', { status: 404 });
      };
    },
  });
  const d = dom.window.document;
  const until = async (fn: () => boolean, label: string) => { for (let i = 0; i < 200; i++) { if (fn()) return; await sleep(30); } throw new Error('timeout: ' + label); };
  await until(() => !!d.querySelector('[data-prep=with-me]'), 'the page before the visit');
  assert.match(d.body.textContent ?? '', /Open this link on your phone|Before the visit/);
  assert.ok(d.querySelector('[data-prep=free]'), 'free inspection is offered');
  assert.equal(dom.window.location.search, '', 'the code is removed from the address');
  assert.match(dom.window.localStorage.getItem('yle.v1') ?? '', /case-token/);
  assert.ok(!calls.some((c) => /action=analyze|action=assess|action=demo/.test(c)), 'no new analysis and no new case: ' + calls.join(' | '));
  assert.ok(!calls.some((c) => /^POST .*action=seed|action=session/.test(c)), 'the running session is used');
  dom.window.close();
});
