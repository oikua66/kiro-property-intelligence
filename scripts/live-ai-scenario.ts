// K-018 live AI scenario on a published app (APP argument) with REAL Neon Auth OTP and REAL OpenAI.
// Fictional materials only. Writes the AI results (no codes, cookies, tokens) to <OUT>/ai-result.json and the PDF.
// Usage: VERCEL_BYPASS=... OUT=dir node --env-file=.env.k002 node_modules/.bin/tsx scripts/live-ai-scenario.ts --confirm-test-branch https://...
import { readFileSync, writeFileSync } from 'node:fs';
import { check, client, inbox, results, signIn } from './live-otp-scenario';
import { TERMS_VERSION } from '../modules/materials/terms';

const APP = process.argv.find((a) => /^https?:\/\//.test(a)) ?? 'http://localhost:3000';
const OUT = process.env.OUT ?? '.';
const lang = process.env.AI_LANG ?? 'ru';

async function main() {
  const A = client(), B = client();
  const boxA = await inbox(), boxB = await inbox();
  if (!(await signIn(A, boxA, 'A'))) return;
  const S = process.env.KIROCREW_SCRATCH!;
  const materials = [
    { kind: 'text', role: 'listing', label: 'Oglas (izmišljen)', text: 'Prodaje se trosoban stan na 3. spratu zgrade od 5 spratova, Novi Sad, Grbavica. Površina 64 m2, terasa. Lift ne radi povremeno. Grejanje: gas. Cena 118000 EUR. Agencija Kvadrat Test, tel. +381 21 555 0101.' },
    { kind: 'file', role: 'listing', name: 'osnova-stana.png', content_base64: readFileSync(`${S}/plan-p1.png`).toString('base64') },
    { kind: 'file', role: 'official', name: 'izvod-skenirano.pdf', content_base64: readFileSync(`${S}/scan.pdf`).toString('base64') },
  ];
  const textOnly = process.env.TEXT_ONLY === '1'; // when file storage is not configured in the target environment
  const mats = textOnly ? materials.filter((m) => m.kind === 'text') : materials;
  const t0 = Date.now();
  const r = await A.call('POST', '/api/materials?action=analyze', { lang: 'sr', display_lang: lang, materials: mats, confirmation: { terms_version: TERMS_VERSION, fictional: true } });
  const secsA = Math.round((Date.now() - t0) / 1000);
  check('A (materials): analysis saved', r.status === 201, `${r.status} in ${secsA} s`);
  if (r.status !== 201) { console.log(JSON.stringify(r.json).slice(0, 400)); return; }
  const ov = r.json.overview, an = r.json.analysis;
  check('A (materials): real AI used', ov.generator.kind === 'ai' && an.aiStatus === 'used', `${ov.generator.kind} / ${an.aiStatus} / ${an.model}`);
  if (!textOnly) check('A (materials): photo and scanned PDF sent to the AI', ['image', 'pdf'].every((k) => r.json.materials.find((m: any) => m.kind === k)?.sentToAI === true));
  const facts = [...ov.characteristics, ...ov.uncertain].map((s: any) => `${s.status}: ${s.text}`);
  check('A (materials): facts extracted', facts.length >= (textOnly ? 2 : 3), `${facts.length} facts`);
  const fromImage = ov.sources.filter((s: any) => /osnova|izvod/.test(s.label)).map((s: any) => ({ label: s.label, extraction: s.extraction, fields: s.extractedFields, reading: String(s.original ?? '').slice(0, 400) }));
  if (!textOnly) check('A (materials): the photo of the plan and the scan were read', fromImage.every((s: any) => s.extraction === 'extracted'), fromImage.map((s: any) => `${s.label}: ${s.fields.join(',')}`).join(' | '));
  const card = ov.ai?.card ?? null;
  check('A (card): call 1 extracts only — no plan in it', !(ov.ai?.risks ?? []).length && !(ov.ai?.directions ?? []).length, JSON.stringify({ price: card?.price ?? null, location: card?.location?.length ?? 0, included: card?.included?.length ?? 0, systems: card?.systems?.length ?? 0 }));
  const as = await A.call('POST', `/api/materials?action=assess&case_id=${r.json.caseId}`, { display_lang: lang });
  check('B (analyse): talk and plan after «Analyse»', as.status === 201 && !!as.json?.talk?.summary, `${as.status}`);
  const ov2 = as.json?.overview ?? ov;
  const plan = { risks: ov2.ai?.risks ?? [], directions: ov2.ai?.directions ?? [], sellerQuestions: ov2.ai?.sellerQuestions ?? [] };
  check('B (plan): directions, questions and risks', plan.directions.length > 0 && plan.sellerQuestions.length > 0 && plan.risks.length > 0, `${plan.directions.length} / ${plan.sellerQuestions.length} / ${plan.risks.length}`);
  const caseId = r.json.caseId as string;
  const again = await A.call('GET', `/api/case?id=${caseId}&action=overview`);
  check('B (plan): saved and readable again', again.status === 200 && JSON.stringify(again.json).includes(plan.directions[0]?.title ?? '§'), String(again.status));

  const s = await A.call('POST', `/api/case?id=${caseId}&action=session`, { lang });
  const seed = await A.call('POST', `/api/case?action=seed&session_id=${s.json.id}`);
  const items = seed.json as any[];
  const bath = items.find((i) => /damp|vlag|moist|leak/i.test(i.code)) ?? items[0];
  await A.call('PATCH', `/api/case?action=item&item_id=${bath.id}`, { status: 'attention', comment: 'Тёмное пятно в углу ванной, около 30 см (тестовая заметка).' });
  await A.call('PATCH', `/api/case?action=item&item_id=${items[1].id}`, { status: 'ok', comment: '' });
  const t1 = Date.now();
  const d = await A.call('POST', `/api/report?action=ai_draft&id=${caseId}&lang=${lang}`);
  check('C (report): AI preliminary report saved', d.status === 201, `${d.status} in ${Math.round((Date.now() - t1) / 1000)} s`);
  const html = await A.call('GET', `/api/report?id=${caseId}&format=html&lang=${lang}`);
  check('C (report): in the HTML report', html.status === 200 && html.buf.toString('utf8').includes('id="ai-draft"'));
  const pdf = await A.call('GET', `/api/report?id=${caseId}&format=pdf&lang=${lang}`);
  check('C (report): PDF from the program generator', pdf.status === 200 && pdf.buf.subarray(0, 4).toString() === '%PDF', `${pdf.buf.length} bytes`);
  writeFileSync(`${OUT}/ai-report-${lang}.pdf`, pdf.buf);
  writeFileSync(`${OUT}/ai-report-${lang}.html`, html.buf);

  if (await signIn(B, boxB, 'B')) {
    const st = [await B.call('GET', `/api/case?id=${caseId}&action=overview`), await B.call('POST', `/api/report?action=ai_draft&id=${caseId}&lang=en`), await B.call('GET', `/api/report?id=${caseId}&format=pdf`)].map((x) => x.status);
    check('B: no access to A\'s AI results', st.every((x) => x === 404), st.join(','));
  }
  writeFileSync(`${OUT}/ai-result-${lang}.json`, JSON.stringify({ app: APP, caseId, model: an.model, aiStatus: an.aiStatus, secsAnalysis: secsA, facts, contradictions: ov.contradictions.map((c: any) => c.text), missing: ov.missing.map((m: any) => m.question), readings: fromImage, plan, draft: d.json?.draft ?? null }, null, 2));
}

main().catch((e) => { check('scenario ran to the end', false, e instanceof Error ? e.message : 'unknown'); }).finally(() => {
  const f = results.filter((r) => !r[1]).length;
  console.log(`\n${results.length} checks, ${results.length - f} pass, ${f} fail — app ${APP}`);
  process.exitCode = f ? 1 : 0;
});
