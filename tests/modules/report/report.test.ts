import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { inflateSync } from 'node:zlib';
import { demoApartmentVisit, demoHouseVisit, type DemoVisit } from '../../../fixtures/report/demo-visit';
import { buildReportSnapshot, createReportHandler, renderReportHtml, renderReportPdf, ReportService, type PhotoReader } from '../../../modules/report';
import type { CaseRepository } from '../../../modules/inspection-case/types';
import type { QuestionRepository } from '../../../modules/inspection-case/questions/types';

const NOW = new Date('2026-11-18T12:00:00Z');
const reader = (v: DemoVisit, missing: string[] = []): PhotoReader => async (id) => {
  if (missing.includes(id)) throw new Error('storage unavailable');
  const b = v.photos.get(id); if (!b) throw new Error('not found');
  return { bytes: b, contentType: 'image/png' };
};
const snap = async (v: DemoVisit, opts: { missing?: string[]; noStorage?: boolean } = {}) =>
  buildReportSnapshot({ aggregate: v.aggregate, overview: v.overview, questions: v.questions, readPhoto: opts.noStorage ? null : reader(v, opts.missing), lang: 'en', now: NOW });

/** Very small PDF reader for tests: page count, image objects and the (uncompressed) text of content streams. */
function pdfInfo(pdf: Buffer) {
  const s = pdf.toString('latin1');
  const pages = (s.match(/\/Type \/Page\b(?!s)/g) ?? []).length;
  const images = (s.match(/\/Subtype \/Image/g) ?? []).length;
  let text = '';
  const re = /stream\r?\n([\s\S]*?)\r?\nendstream/g; let m: RegExpExecArray | null;
  while ((m = re.exec(s))) { try { text += inflateSync(Buffer.from(m[1], 'latin1')).toString('latin1'); } catch { /* fonts/images */ } }
  return { pages, images, text, head: s.slice(0, 8), tail: s.trimEnd().slice(-5) };
}

test('apartment and house reports differ and follow the case data', async () => {
  const a = await snap(await demoApartmentVisit()), h = await snap(await demoHouseVisit());
  assert.match(a.property.title, /^Apartment, 54 m², Novi Sad/); assert.match(h.property.title, /^House, 142 m², Kragujevac/);
  assert.deepEqual(a.sections.observed.map((e) => e.title), ['Top floor: ceiling under the building roof', 'Ceilings and corners: moisture, mould, smell']);
  assert.ok(h.sections.observed.some((e) => /Basement/.test(e.title) && /Damp line about 40 cm/.test(e.detail!)));
  assert.ok(a.checklist.some((r) => r.code === 'apt-building-services') && !h.checklist.some((r) => r.code.startsWith('apt-')));
  assert.ok(h.sections.specialists.some((x) => /Structural engineer/.test(x)) && !a.sections.specialists.some((x) => /foundation/.test(x)));
  assert.ok(a.sections.specialists.some((x) => /Roofer/.test(x)), 'top-floor ceiling issue points at the roof');
  assert.notEqual(a.snapshotId, h.snapshotId);
  assert.equal(a.summary.checked, 6); assert.equal(a.summary.total, a.checklist.length);
});

test('evidence kinds stay separate: seller answers are claims, register facts are documented, never observed', async () => {
  const a = await snap(await demoApartmentVisit());
  const s = a.sections;
  assert.ok(s.claimed.some((e) => e.source === 'seller answer' && /Krov zgrade je popravljan 2017/.test(e.detail!) && e.lang === 'sr'));
  assert.ok(!s.observed.some((e) => /Krov zgrade/.test(JSON.stringify(e))), 'a seller answer is never observed');
  assert.ok(s.observed.every((e) => e.kind === 'observed' && e.source === 'visit'));
  assert.deepEqual(s.documented.map((e) => [e.title, e.source]), [['Living area: 54 m²', 'register'], ['Permits / registration: uknjiženo', 'register']]);
  assert.ok(s.claimed.some((e) => /Leaks \/ damp: nema vlage/.test(e.title)));
  assert.ok(s.reasoning.every((e) => e.kind === 'inferred'));
  assert.ok(s.noIssue.every((e) => e.kind === 'no_issue'));
  assert.equal(a.questions.find((q) => q.answer)!.answer!.verification, 'seller_claim');
});

test('still unknown: critical unchecked items first, contradictions and missing facts kept, unanswered questions listed', async () => {
  const h = await snap(await demoHouseVisit());
  const u = h.sections.unknown;
  const firstNonCritical = u.findIndex((e) => !e.critical);
  assert.ok(firstNonCritical > 0 && u.slice(firstNonCritical).every((e) => !e.critical), 'critical entries come first');
  assert.ok(u[0].kind === 'not_checked' && /^Critical item not checked:/.test(u[0].title));
  assert.ok(u.some((e) => /Sources disagree: Roof renovation: 2015 \(listing\) vs 2009 \(seller\)/.test(e.title)));
  assert.ok(u.some((e) => /Sources disagree: Living area: 160 m² \(listing, agent-fields\) vs 142 m² \(register\)/.test(e.title)));
  assert.ok(u.some((e) => /foundation/i.test(e.title) && e.detail === 'Not stated in any source'));
  assert.ok(u.some((e) => /basement ever had water/.test(e.title) && e.detail === 'Seller did not answer'));
  assert.ok(u.some((e) => e.kind === 'couldnt_check' && /No safe access/.test(e.detail!)));
});

test('incomplete inspection: nothing checked gives an honest empty protocol', async () => {
  const v = await demoHouseVisit();
  for (const i of v.aggregate.checklist) { i.status = 'not_checked'; i.comment = ''; }
  v.aggregate.evidence = []; v.questions = [];
  const s = await snap(v);
  assert.equal(s.summary.checked, 0); assert.equal(s.sections.observed.length, 0); assert.equal(s.sections.noIssue.length, 0);
  assert.match(s.summary.lines[0], /^0 of 28 checklist items were checked/);
  assert.equal(s.sections.unknown.filter((e) => e.kind === 'not_checked').length, 28);
  const html = renderReportHtml(s);
  assert.match(html, /Nothing was checked yet/);
  assert.match(html, /<section id="observed"[^]*?Nothing recorded\./);
});

test('photos: embedded only when verified; missing storage, failed reads and hash mismatch are explained, never URLs', async () => {
  const v = await demoApartmentVisit();
  const ids = [...v.photos.keys()];
  const ok = await snap(v);
  assert.ok(ok.photos.every((p) => p.available && p.data));
  assert.equal(ok.photos[0].itemCode, 'apt-top-floor'); assert.equal(ok.photos[0].sha256.length, 64);
  const partial = await snap(v, { missing: [ids[1]] });
  assert.deepEqual(partial.photos.map((p) => p.available), [true, false]);
  assert.match(partial.photos[1].reason!, /not available/);
  const none = await snap(v, { noStorage: true });
  assert.ok(none.photos.every((p) => !p.available && !p.data));
  const tampered = { ...v, photos: new Map([...v.photos].map(([k, b]) => [k, Buffer.concat([b, Buffer.from([0])])])) };
  assert.ok((await snap(tampered)).photos.every((p) => !p.available), 'hash mismatch is not shown');
  const html = renderReportHtml(partial);
  assert.equal((html.match(/<img /g) ?? []).length, 1);
  assert.match(html, /class="noimg"[^>]*>Photo not available/);
  assert.match(html, /Photo 1<\/b> — Top floor: ceiling under the building roof/);
  assert.doesNotMatch(JSON.stringify(partial) + html, /storageKey|cases\/[0-9a-f-]{36}\/|https?:\/\/[^"' ]*(blob|ovh|s3)/i);
  const pdf = pdfInfo(await renderReportPdf(none));
  assert.equal(pdf.images, 0);
});

test('HTML: section order follows the design handoff; RTL boundary works for Hebrew', async () => {
  const s = await snap(await demoHouseVisit());
  const html = renderReportHtml(s);
  const order = ['observed', 'documented', 'claimed', 'reasoning', 'unknown', 'no-issue', 'specialists', 'next-tests', 'sources', 'checklist', 'questions', 'photos'];
  const pos = order.map((id) => html.indexOf(`<section id="${id}"`));
  assert.ok(pos.every((p) => p > 0)); assert.deepEqual([...pos].sort((x, y) => x - y), pos);
  assert.ok(html.indexOf('class="disclaimer"') < pos[0], 'disclaimer before the findings');
  assert.match(html, /preliminary digital assessment, not a certified engineering inspection/);
  assert.match(html, /<html lang="en" dir="ltr">/);
  assert.match(html, /@page\{size:A4/); assert.match(html, /break-inside:avoid/);
  assert.match(html, /<meta name="viewport"/);
  const he = await buildReportSnapshot({ aggregate: (await demoHouseVisit()).aggregate, overview: s.overviewAvailable ? (await demoHouseVisit()).overview : null, questions: [], lang: 'he', now: NOW });
  const heHtml = renderReportHtml(he);
  assert.match(heHtml, /<html lang="he" dir="rtl">/);
  assert.match(heHtml, /פרוטוקול בדיקה/);
  assert.match(heHtml, /margin-inline-end|padding-inline-start|border-block-end/, 'logical CSS properties for RTL');
});

test('HTML escaping: notes, questions and answers cannot inject markup', async () => {
  const v = await demoApartmentVisit();
  v.aggregate.checklist[0].status = 'attention';
  v.aggregate.checklist[0].comment = '<script>alert(1)</script>"><img src=x onerror=alert(2)>';
  v.questions[0].text = '</td><script>evil()</script>';
  v.questions[0].answers[0].text = '<iframe src="javascript:alert(3)">';
  const html = renderReportHtml(await snap(v));
  assert.doesNotMatch(html, /<script|<iframe|<img src=x|<[^>]*\sonerror=/i);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
});

test('no invented costs, measurements or diagnoses in generated text', async () => {
  for (const make of [demoApartmentVisit, demoHouseVisit]) {
    const s = await snap(await make());
    const generated = JSON.stringify([s.summary.lines, s.sections.specialists, s.sections.nextTests, s.sections.reasoning, s.sections.unknown.map((e) => e.detail)]);
    assert.doesNotMatch(generated, /€|\bEUR\b|\$|\bcost|\bprice|diagnos|certif(?:y|ied)|guarantee|\d+\s?(?:mm|cm|%)/i);
  }
});

test('valid multi-page PDF with embedded photos, footer and disclaimer', async () => {
  const pdf = await renderReportPdf(await snap(await demoHouseVisit()));
  const info = pdfInfo(pdf);
  assert.equal(info.head, '%PDF-1.3'); assert.equal(info.tail, '%%EOF');
  assert.ok(info.pages >= 4, `pages ${info.pages}`);
  assert.equal(info.images, 1, 'the one stored PNG photo is embedded');
  assert.ok(pdf.length > 20_000);
  const a = pdfInfo(await renderReportPdf(await snap(await demoApartmentVisit())));
  assert.equal(a.images, 2);
});

test('reproducible: same input gives the same snapshot id, HTML string and PDF bytes', async () => {
  const v1 = await demoHouseVisit(), v2 = await demoHouseVisit();
  const s1 = await snap(v1), s2 = await snap(v2);
  assert.equal(s1.snapshotId, s2.snapshotId);
  assert.equal(renderReportHtml(s1), renderReportHtml(s2));
  const [p1, p2] = await Promise.all([renderReportPdf(s1), renderReportPdf(s1)]);
  assert.ok(p1.equals(p2), 'identical PDF bytes from the same snapshot');
  assert.ok((await renderReportPdf(s2)).equals(p1));
  v2.aggregate.checklist[0].comment = 'changed';
  v2.aggregate.checklist[0].status = 'ok';
  assert.notEqual((await snap(v2)).snapshotId, s1.snapshotId, 'changed data changes the snapshot id');
});

// ---- service and API: read-only, case-token isolation ----
function fakeRepos(v: DemoVisit) {
  const writes: string[] = [];
  const cases = new Proxy({
    getCase: async (id: string) => (id === v.aggregate.case.id ? structuredClone(v.aggregate) : null),
    getOverview: async (id: string) => (id === v.aggregate.case.id ? v.overview : null),
    verifyAccess: async (id: string, t: string) => id === v.aggregate.case.id && t === 'case-token',
  } as Record<string, unknown>, { get: (o, k: string) => (k in o ? o[k] : () => { writes.push(k); throw new Error(`write ${k} not allowed`); }) }) as unknown as CaseRepository;
  const questions = new Proxy({ list: async () => structuredClone(v.questions) } as Record<string, unknown>, {
    get: (o, k: string) => (k in o ? o[k] : () => { writes.push(k); throw new Error(`write ${k}`); }),
  }) as unknown as QuestionRepository;
  return { cases, questions, writes };
}

test('ReportService reads the case and never writes', async () => {
  const v = await demoApartmentVisit();
  const r = fakeRepos(v);
  const before = JSON.stringify(v.aggregate);
  const s = await new ReportService({ cases: () => r.cases, questions: () => r.questions, readPhoto: () => reader(v), now: () => NOW }).snapshot(v.aggregate.case.id);
  assert.equal(s.summary.photos, 2);
  assert.deepEqual(r.writes, []);
  assert.equal(JSON.stringify(v.aggregate), before, 'case data unchanged');
});

test('report API: auth, formats, languages and safe headers', async () => {
  const v = await demoHouseVisit();
  const r = fakeRepos(v);
  const server = createServer(createReportHandler({ apiToken: () => 'admin', cases: () => r.cases, questions: () => r.questions, readPhoto: () => null, now: () => NOW }));
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
  const get = (qs: string, token: string | null = 'case-token') => fetch(base + qs, { headers: token ? { 'x-case-token': token } : {} });
  const id = v.aggregate.case.id;
  try {
    assert.equal((await get(`?id=${id}`, null)).status, 401);
    assert.equal((await get(`?id=${id}`, 'other-token')).status, 404);
    assert.equal((await get('?id=00000000-0000-4000-8000-000000000000', 'admin')).status, 404);
    assert.equal((await get('?id=nope', 'admin')).status, 400);
    const html = await get(`?id=${id}`);
    assert.equal(html.status, 200); assert.match(html.headers.get('content-type')!, /text\/html/);
    assert.match(html.headers.get('content-security-policy')!, /default-src 'none'; img-src data:/);
    assert.equal(html.headers.get('cache-control'), 'private, no-store');
    assert.match(await html.text(), /Property inspection report|Preliminary assessment/);
    const pdf = await get(`?id=${id}&format=pdf`);
    assert.equal(pdf.status, 200); assert.equal(pdf.headers.get('content-type'), 'application/pdf');
    assert.match(pdf.headers.get('content-disposition')!, /attachment; filename="report-[0-9a-f]{8}\.pdf"/);
    assert.equal(Buffer.from(await pdf.arrayBuffer()).subarray(0, 5).toString(), '%PDF-');
    const js = await (await get(`?id=${id}&format=json`)).json() as any;
    assert.equal(js.schemaVersion, 'report-v0.1'); assert.ok(js.photos.every((p: any) => !('data' in p)));
    assert.match(await (await get(`?id=${id}&lang=he`)).text(), /dir="rtl"/);
    const hePdf = await get(`?id=${id}&format=pdf&lang=he`);
    assert.equal(hePdf.status, 200, 'K-018: Hebrew PDF'); assert.equal(Buffer.from(await hePdf.arrayBuffer()).subarray(0, 5).toString(), '%PDF-');
    assert.equal((await get(`?id=${id}&format=docx`)).status, 400);
    assert.equal((await get(`?id=${id}&lang=de`)).status, 400);
    assert.equal((await fetch(base + `?id=${id}`, { method: 'POST', headers: { 'x-case-token': 'case-token' } })).status, 405);
    assert.deepEqual(r.writes, []);
  } finally { server.close(); }
});
