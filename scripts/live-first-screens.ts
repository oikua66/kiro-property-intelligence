// K-021 live check on a published app: card (call 1, no plan) -> «Analyse» (call 2) -> one clarification -> originals.
// Fictional materials only, as a guest (no e-mail, no server token). Writes results (no tokens) to <OUT>/first-screens.json.
// Usage: OUT=dir node_modules/.bin/tsx scripts/live-first-screens.ts https://...
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { TERMS_VERSION } from '../modules/materials/terms';

const APP = process.argv.find((a) => /^https?:\/\//.test(a)) ?? 'http://localhost:3000';
const OUT = process.env.OUT ?? '.';
const results: Array<[string, boolean, string]> = [];
const check = (n: string, ok: boolean, info = '') => { results.push([n, ok, info]); console.log(`${ok ? 'PASS' : 'FAIL'} ${n}${info ? ' — ' + info : ''}`); };
const call = async (method: string, path: string, body?: unknown, token?: string) => {
  const headers: Record<string, string> = { origin: APP };
  if (token) headers['x-case-token'] = token;
  if (body !== undefined) headers['content-type'] = 'application/json';
  const t0 = Date.now();
  const r = await fetch(APP + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const buf = Buffer.from(await r.arrayBuffer());
  let json: any = null; try { json = JSON.parse(buf.toString('utf8')); } catch { /* binary */ }
  return { status: r.status, json, bytes: buf.length, type: r.headers.get('content-type') ?? '', secs: Math.round((Date.now() - t0) / 1000) };
};
const out: Record<string, unknown> = { app: APP, at: new Date().toISOString() };
const conf = { terms_version: TERMS_VERSION, fictional: true };

async function main() {
  const d = await call('POST', '/api/materials?action=analyze', { materials: [{ kind: 'sample', sample: 'apartment' }], lang: 'ru', display_lang: 'ru' });
  check('demo: case created as a guest', d.status === 201, `${d.status} in ${d.secs} s`);
  if (d.status !== 201) return;
  const id = d.json.caseId as string, tok = d.json.accessToken as string, ov = d.json.overview;
  const plan1 = (ov.ai?.risks?.length ?? 0) + (ov.ai?.directions?.length ?? 0) + (ov.ai?.sellerQuestions?.length ?? 0);
  check('call 1: extraction only, no plan', plan1 === 0, `plan items ${plan1}`);
  check('call 1: AI used', d.json.analysis?.aiStatus === 'used', d.json.analysis?.aiStatus);
  out.card = { title: ov.identity?.title, location: ov.identity?.location, card: ov.ai?.card, facts: (ov.characteristics ?? []).map((x: any) => x.text) };
  check('card: facts present', (ov.characteristics ?? []).length > 0, `${(ov.characteristics ?? []).length} facts`);

  const a = await call('POST', `/api/materials?action=assess&case_id=${id}`, { display_lang: 'ru' }, tok);
  check('«Analyse»: talk returned', a.status === 201 && !!a.json?.talk?.summary, `${a.status} in ${a.secs} s`);
  if (a.status !== 201) return;
  const t = a.json.talk;
  out.talk = t;
  check('talk: sections', t.liked.length + t.doubts.length + t.unknown.length + t.kit.length > 0, `liked ${t.liked.length}, doubts ${t.doubts.length}, unknown ${t.unknown.length}, kit ${t.kit.length}`);
  check('talk: no model names or ids', !/gpt|openai|sample-apartment|source_id/i.test(JSON.stringify(t)));
  const p2 = a.json.overview.ai;
  check('call 2: plan stored', (p2.risks.length + p2.directions.length + p2.sellerQuestions.length) > 0, `${p2.risks.length} / ${p2.directions.length} / ${p2.sellerQuestions.length}`);

  const add = { materials: [{ kind: 'text', role: 'seller', text: 'Агент сказал: квартира продаётся с кухней и стиральной машиной, отопление центральное, площадь по документам 54 м².' }], lang: 'ru', display_lang: 'ru', clarification: true, confirmation: conf };
  const c1 = await call('POST', `/api/materials?action=analyze&case_id=${id}`, add, tok);
  check('clarification: accepted once', c1.status === 200, `${c1.status} in ${c1.secs} s`);
  const c2 = await call('POST', `/api/materials?action=analyze&case_id=${id}`, add, tok);
  check('clarification: second refused', c2.status === 409 && c2.json?.error === 'already_clarified', String(c2.status));
  const a2 = await call('POST', `/api/materials?action=assess&case_id=${id}`, { display_lang: 'ru', clarify: true }, tok);
  check('«what became clearer»', a2.status === 201 && a2.json?.talk?.clarified === true && a2.json.talk.cleared.length > 0, `${a2.status} in ${a2.secs} s, ${a2.json?.talk?.cleared?.length ?? 0} items`);
  out.clarifiedTalk = a2.json?.talk;
  out.cardAfter = a2.json?.overview?.ai?.card;

  const other = await call('POST', `/api/materials?action=assess&case_id=${id}`, { display_lang: 'ru' });
  check('isolation: «Analyse» without the token refused', other.status === 401, String(other.status));

  const S = process.env.KIROCREW_SCRATCH ?? '.';
  if (existsSync(`${S}/plan-p1.png`)) {
    const own = await call('POST', '/api/materials?action=analyze', { materials: [
      { kind: 'text', role: 'listing', text: 'Prodaje se stan 64 m2, Novi Sad, Liman 3, blizu parka i Dunava. Cena 128.000 EUR. Uz stan ide nameštena kuhinja i klima uređaj. Centralno grejanje, optički internet.' },
      { kind: 'file', role: 'listing', name: 'osnova-stana.png', content_base64: readFileSync(`${S}/plan-p1.png`).toString('base64') }], lang: 'ru', display_lang: 'ru', confirmation: conf });
    check('own text + photo: card created', own.status === 201, `${own.status} in ${own.secs} s`);
    if (own.status === 201) {
      const card = own.json.overview.ai?.card;
      out.ownCard = card;
      check('own card: price and currency', !!card?.price && card.price.currency === 'EUR', JSON.stringify(card?.price ?? null));
      check('own card: included and systems', (card?.included?.length ?? 0) > 0 && (card?.systems?.length ?? 0) > 0, `included ${card?.included?.length ?? 0}, systems ${card?.systems?.length ?? 0}`);
      const img = own.json.materials.find((m: any) => m.kind === 'image');
      const o = await call('GET', `/api/materials?case_id=${own.json.caseId}&action=original&material_id=${img?.id}`, undefined, own.json.accessToken);
      check('photo viewable with its case token', o.status === 200 && /image\/png/.test(o.type), `${o.status} ${o.bytes} bytes`);
      const x = await call('GET', `/api/materials?case_id=${own.json.caseId}&action=original&material_id=${img?.id}`, undefined, tok);
      check('photo not viewable with another case token', x.status === 404, String(x.status));
    }
  }
}

main().catch((e) => check('scenario ran to the end', false, e instanceof Error ? e.message : 'unknown')).finally(() => {
  out.results = results;
  writeFileSync(`${OUT}/first-screens.json`, JSON.stringify(out, null, 2));
  const pass = results.filter((r) => r[1]).length;
  console.log(`\n${results.length} checks, ${pass} pass, ${results.length - pass} fail — app ${APP}`);
});
