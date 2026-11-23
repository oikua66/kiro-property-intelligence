// K-020 stage A live check on a published app: open page, guest demo with the real AI, guest own material, isolation.
// Fictional materials only. No e-mail, no server token. Writes results (no tokens) to <OUT>/guest-result.json.
// Usage: OUT=dir node_modules/.bin/tsx scripts/live-guest-scenario.ts https://...
import { writeFileSync } from 'node:fs';
import { TERMS_VERSION } from '../modules/materials/terms';

const APP = process.argv.find((a) => /^https?:\/\//.test(a)) ?? 'http://localhost:3000';
const OUT = process.env.OUT ?? '.';
const results: Array<[string, boolean, string]> = [];
const check = (n: string, ok: boolean, info = '') => { results.push([n, ok, info]); console.log(`${ok ? 'PASS' : 'FAIL'} ${n}${info ? ' — ' + info : ''}`); };
const call = async (method: string, path: string, body?: unknown, token?: string, origin: string | null = APP) => {
  const headers: Record<string, string> = {};
  if (origin) headers.origin = origin;
  if (token) headers['x-case-token'] = token;
  if (body !== undefined) headers['content-type'] = 'application/json';
  const t0 = Date.now();
  const r = await fetch(APP + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const buf = Buffer.from(await r.arrayBuffer());
  let json: any = null; try { json = JSON.parse(buf.toString('utf8')); } catch { /* binary or html */ }
  return { status: r.status, json, bytes: buf.length, type: r.headers.get('content-type') ?? '', secs: Math.round((Date.now() - t0) / 1000), text: buf.toString('utf8') };
};
const out: Record<string, unknown> = { app: APP, at: new Date().toISOString() };

async function main() {
  const page = await call('GET', '/', undefined, undefined, null);
  check('open page answers without sign-in', page.status === 200, String(page.status));
  check('page has the welcome texts and the two actions', /Попробовать на готовом примере/.test(page.text) && /Проверить свой объект/.test(page.text) && /Маленький инженер/.test(page.text));

  const demo = await call('POST', '/api/materials?action=analyze', { materials: [{ kind: 'sample', sample: 'apartment' }], lang: 'ru', display_lang: 'ru' });
  check('guest demo: created without e-mail', demo.status === 201, `${demo.status} in ${demo.secs} s`);
  if (demo.status !== 201) return;
  const a = demo.json.analysis ?? {};
  check('guest demo: real AI used', a.aiStatus === 'used', `${a.aiStatus} / ${a.model ?? '?'}`);
  const tok = demo.json.accessToken as string, id = demo.json.caseId as string;
  check('guest demo: own case token returned', typeof tok === 'string' && tok.length >= 24);
  const ov = demo.json.overview;
  out.demo = { caseId: id, title: ov?.identity?.title, aiStatus: a.aiStatus, model: a.model, facts: (ov?.characteristics ?? []).length,
    contradictions: (ov?.contradictions ?? []).map((c: any) => c.text), plan: { risks: ov?.ai?.risks?.length, directions: ov?.ai?.directions?.length, questions: ov?.ai?.sellerQuestions?.length } };
  check('guest demo: facts, contradictions and plan', (ov?.characteristics ?? []).length > 0 && (ov?.ai?.directions ?? []).length > 0, JSON.stringify((out.demo as any).plan));

  const mine = await call('GET', `/api/case?id=${id}`, undefined, tok);
  check('guest: own case readable with its token', mine.status === 200, String(mine.status));
  const anon = await call('GET', `/api/case?id=${id}`);
  check('isolation: no token → refused', anon.status === 401, String(anon.status));

  const noConf = await call('POST', '/api/materials?action=analyze', { materials: [{ kind: 'text', role: 'listing', text: 'Prodaje se kuća 120 m2, Kragujevac, plac 500 m2, septička jama.' }], lang: 'ru', confirmation: null });
  check('own material without the confirmation → 400', noConf.status === 400, `${noConf.status} ${noConf.json?.error ?? ''}`);
  const own = await call('POST', '/api/materials?action=analyze', { materials: [{ kind: 'text', role: 'listing', text: 'Prodaje se kuća 120 m2, Kragujevac, plac 500 m2, septička jama.' }], lang: 'ru', display_lang: 'ru', confirmation: { terms_version: TERMS_VERSION, fictional: true } });
  check('guest own material with the confirmation → 201', own.status === 201, `${own.status} in ${own.secs} s, ${own.json?.analysis?.aiStatus ?? ''}`);
  if (own.status === 201) {
    const other = own.json.accessToken as string;
    check('isolation: another guest token → 404 (case)', (await call('GET', `/api/case?id=${id}`, undefined, other)).status === 404);
    check('isolation: another guest token → 404 (materials)', (await call('GET', `/api/materials?case_id=${id}`, undefined, other)).status === 404);
    check('isolation: another guest token → 404 (report)', (await call('GET', `/api/report?id=${id}&format=json&lang=ru`, undefined, other)).status === 404);
    check('isolation: another guest cannot add materials', (await call('POST', `/api/materials?action=analyze&case_id=${id}`, { materials: [], lang: 'ru' }, other)).status === 404);
  }
  const draft = await call('POST', `/api/report?action=ai_draft&id=${id}&lang=ru`, undefined, tok);
  check('guest: AI preliminary report', draft.status === 201, `${draft.status} in ${draft.secs} s`);
  out.draftSummary = draft.json?.draft?.summary;
  const pdf = await call('GET', `/api/report?id=${id}&format=pdf&lang=ru`, undefined, tok);
  check('guest: PDF report', pdf.status === 200 && /pdf/.test(pdf.type), `${pdf.status} ${pdf.bytes} bytes`);
  if (pdf.status === 200) writeFileSync(`${OUT}/guest-report-ru.pdf`, Buffer.from(await (await fetch(`${APP}/api/report?id=${id}&format=pdf&lang=ru`, { headers: { 'x-case-token': tok } })).arrayBuffer()));
  const cross = await call('POST', '/api/materials?action=analyze', { materials: [{ kind: 'sample', sample: 'house' }], lang: 'ru' }, undefined, 'https://evil.example');
  check('a guest research from another site is refused', cross.status === 401, String(cross.status));
}

main().catch((e) => check('scenario ran to the end', false, e instanceof Error ? e.message : 'unknown')).finally(() => {
  out.results = results;
  writeFileSync(`${OUT}/guest-result.json`, JSON.stringify(out, null, 2));
  const pass = results.filter((r) => r[1]).length;
  console.log(`\n${results.length} checks, ${pass} pass, ${results.length - pass} fail — app ${APP}`);
});
