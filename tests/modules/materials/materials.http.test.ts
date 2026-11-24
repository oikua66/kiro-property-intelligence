import { test } from 'node:test';
import assert from 'node:assert/strict';
import PDFDocument from 'pdfkit';
import { client, startWorld } from '../account/world';
import { fakeAI } from '../property-intake/fake-ai';

// K-017 offline: pg-mem + real handlers + in-memory object store + FAKE OpenAI endpoint. Not real AI, not Neon, not OVH S3.
const pdf = (lines: string[]) => new Promise<string>((res) => {
  const d = new PDFDocument(); const c: Buffer[] = [];
  d.on('data', (x) => c.push(x)); d.on('end', () => res(Buffer.concat(c).toString('base64')));
  d.font('Helvetica'); for (const l of lines) d.text(l); d.end();
});
const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(2000, 3)]).toString('base64');

async function world(opts: Parameters<typeof startWorld>[0] = {}) {
  const w = await startWorld(opts);
  const a = client(w), b = client(w);
  await a.signIn('anna.test@example.org');
  await b.signIn('boris.test@example.org');
  return { w, a, b };
}
const analyze = (c: ReturnType<typeof client>, materials: unknown[], caseId?: string) =>
  c.call('POST', `/api/materials?action=analyze${caseId ? `&case_id=${caseId}` : ''}`, { materials, lang: 'en' });

test('AC1: apartment and house samples run the same pipeline with the AI; different type and plan; stored privately', async () => {
  const ai = fakeAI();
  const { w, a } = await world({ aiFetch: ai.fetch });
  try {
    const apt = await analyze(a, [{ kind: 'sample', sample: 'apartment' }]);
    const house = await analyze(a, [{ kind: 'sample', sample: 'house' }]);
    for (const r of [apt, house]) {
      assert.equal(r.status, 201);
      assert.equal(r.json.overview.generator.kind, 'ai');
      assert.equal(r.json.analysis.aiStatus, 'used');
      assert.equal(r.json.accessToken, undefined);
      assert.doesNotMatch(r.text, /storage_?key|cases\/[0-9a-f-]{36}\/materials/i, 'no storage keys leave the server');
      assert.ok(r.json.materials.every((m: any) => m.status === 'stored' && (m.kind === 'sample' ? m.sentToAI === (m.extraction === 'text') : m.kind === 'image' && m.sentToAI)), 'K-021: example texts and photos');
    }
    assert.equal(apt.json.overview.identity.propertyType, 'apartment');
    assert.equal(house.json.overview.identity.propertyType, 'house');
    const fa = apt.json.overview.focusAreas.map((f: any) => f.area), fh = house.json.overview.focusAreas.map((f: any) => f.area);
    assert.ok(fa.includes('roof_above_unit') && !fh.includes('roof_above_unit'));
    assert.ok(fh.includes('septic') && !fa.includes('septic'));
    assert.equal(ai.calls.length, 2, 'one AI call per analysis');
    assert.equal((await a.call('GET', '/api/account?action=portfolio')).json.entries.length, 2, 'both in the owner portfolio');
    assert.equal([...w.storage.objects.keys()].filter((k) => /\/materials\//.test(k)).length, 14, 'originals in the private object store (incl. 5 example photos)');
  } finally { await w.close(); }
});

test('without AI configuration the rules provider answers and says so', async () => {
  const { w, a } = await world();
  try {
    const r = await analyze(a, [{ kind: 'sample', sample: 'house' }]);
    assert.equal(r.status, 201);
    assert.equal(r.json.overview.generator.kind, 'deterministic');
    assert.equal(r.json.analysis.aiStatus, 'not_configured');
    assert.deepEqual(r.json.analysis.sent, []);
    assert.ok(r.json.materials.every((m: any) => !m.sentToAI));
  } finally { await w.close(); }
});

test('AC2/AC8: own text + PDF; identifiers masked before the AI and in Neon; original kept privately', async () => {
  const ai = fakeAI();
  const { w, a } = await world({ aiFetch: ai.fetch });
  try {
    const doc = await pdf(['Cadastre extract (fictional): stan br. 7, površina 61 m2.', 'Owner contact: owner.test@example.org']);
    const r = await analyze(a, [
      { kind: 'text', role: 'listing', label: 'My notes', text: 'Stan u Nišu, 64 m2, 3. sprat od 4, izgrađen 1985. Pozovite +381 64 123 4567 ili seller.test@example.org.' },
      { kind: 'file', role: 'official', name: 'register.pdf', content_base64: doc },
    ]);
    assert.equal(r.status, 201);
    assert.equal(r.json.overview.identity.propertyType, 'apartment');
    assert.ok(r.json.overview.contradictions.some((c: any) => c.field === 'area_m2'), '64 (notes) vs 61 (register PDF)');
    assert.equal(r.json.overview.characteristics.find((s: any) => /Living area/.test(s.text)).status, 'confirmed', 'from the official PDF');
    const sent = ai.calls[0].body.messages[1].content as string;
    assert.match(sent, /površina 61 m2/, 'PDF text layer reached the analysis');
    assert.doesNotMatch(sent, /seller\.test|owner\.test|123 4567/, 'contacts masked before the AI');
    assert.match(sent, /\[email removed\]/);
    assert.ok(r.json.analysis.masked.email >= 2 && r.json.analysis.masked.phone === 1);
    const events = JSON.stringify((await w.pool.query('select payload from case_events')).rows);
    assert.doesNotMatch(events, /seller\.test|owner\.test|123 4567/, 'Neon holds only masked text');
    const pdfRow = r.json.materials.find((m: any) => m.kind === 'pdf');
    assert.equal(pdfRow.extraction, 'extracted'); assert.equal(pdfRow.role, 'official');
    const key = [...w.storage.objects.keys()].find((k) => k.endsWith(`${pdfRow.id}.pdf`))!;
    assert.equal(w.storage.objects.get(key)!.bytes.toString('base64'), doc, 'original PDF stored unchanged, privately');
  } finally { await w.close(); }
});

test('AC3: missing type and area → 422 with what is missing; nothing is stored', async () => {
  const { w, a } = await world({ aiFetch: fakeAI().fetch });
  try {
    const r = await analyze(a, [{ kind: 'text', text: 'Lovely sunny place near the park, call for details.' }]);
    assert.equal(r.status, 422);
    assert.equal(r.json.error, 'not_enough_information');
    assert.equal(r.json.stored, false);
    assert.ok(r.json.overview.missing.some((m: any) => m.field === 'property_type'));
    assert.equal((await w.pool.query('select count(*) as n from inspection_cases')).rows[0].n, 0);
    assert.equal(w.storage.objects.size, 0);
  } finally { await w.close(); }
});

test('AC4: AI failure and the daily cap fall back to the rules result with the reason; no content in logs', async () => {
  const ai = fakeAI(); ai.mode = 'http500';
  const { w, a } = await world({ aiFetch: ai.fetch, dailyRuns: 2 });
  try {
    const failed = await analyze(a, [{ kind: 'sample', sample: 'apartment' }]);
    assert.equal(failed.status, 201);
    assert.equal(failed.json.analysis.aiStatus, 'failed');
    assert.equal(failed.json.overview.generator.kind, 'deterministic');
    ai.mode = 'ok';
    assert.equal((await analyze(a, [{ kind: 'sample', sample: 'house' }])).json.analysis.aiStatus, 'used');
    const capped = await analyze(a, [{ kind: 'sample', sample: 'house' }]);
    assert.equal(capped.json.analysis.aiStatus, 'limit_reached', 'cap of 2 runs/day (failed runs count too)');
    assert.equal(ai.calls.length, 2);
    assert.deepEqual(w.logs, ['ai analysis failed: AI service answered HTTP 500']);
    const runs = (await w.pool.query('select outcome, input_chars from ai_analysis_runs order by created_at')).rows;
    assert.deepEqual(runs.map((x: any) => x.outcome), ['failed', 'used']);
  } finally { await w.close(); }
});

test('AC5: later materials and repeated analysis append new overviews; earlier sources are kept', async () => {
  const { w, a } = await world({ aiFetch: fakeAI().fetch });
  try {
    const first = await analyze(a, [{ kind: 'sample', sample: 'house' }]);
    const id = first.json.case.id;
    const more = await analyze(a, [{ kind: 'text', role: 'seller', label: 'Seller e-mail', text: 'The septic tank was emptied in 2024. Heating is a gas boiler.' }], id);
    assert.equal(more.status, 200);
    assert.ok(more.json.overview.sources.some((s: any) => s.id.startsWith('sample-house-')), 'earlier sources reused');
    assert.ok(more.json.overview.sources.some((s: any) => s.label === 'Seller e-mail'));
    assert.equal(more.json.materials.length, 6, 'house sample = 5 materials (incl. a prepared link) + 1');
    const again = await analyze(a, [], id);
    assert.equal(again.status, 200, 'repeat analysis without new materials');
    assert.equal((await w.pool.query("select count(*) as n from case_events where event_type = 'intake.analyzed'")).rows[0].n, 3, 'history kept');
    const ov = await a.call('GET', `/api/case?id=${id}&action=overview`);
    assert.equal(ov.json.generatedAt, again.json.overview.generatedAt, 'the case shows the newest overview');
    // the same sample added twice is not duplicated
    assert.equal((await analyze(a, [{ kind: 'sample', sample: 'house' }], id)).json.materials.length, 6);
  } finally { await w.close(); }
});

test('AC6: another user cannot list, add to or re-analyse A\'s case; unauthenticated calls fail', async () => {
  const { w, a, b } = await world({ aiFetch: fakeAI().fetch });
  try {
    const id = (await analyze(a, [{ kind: 'sample', sample: 'apartment' }])).json.case.id;
    assert.equal((await b.call('GET', `/api/materials?case_id=${id}`)).status, 404);
    assert.equal((await analyze(b, [{ kind: 'text', text: 'Stan 50 m2' }], id)).status, 404);
    assert.equal((await analyze(b, [], id)).status, 404);
    assert.equal((await fetch(`${w.base()}/api/materials?case_id=${id}`)).status, 401);
    assert.equal((await a.call('GET', `/api/materials?case_id=${id}`)).json.materials.length, 9, '4 texts + 5 example photos');
    assert.equal((await w.pool.query("select count(*) as n from case_events where event_type = 'intake.analyzed'")).rows[0].n, 1);
  } finally { await w.close(); }
});

test('AC7 (rev2): unsupported file → 415; image stored and sent to the AI as an image; link recorded, not fetched; no storage → files refused', async () => {
  const ai = fakeAI();
  const { w, a } = await world({ aiFetch: ai.fetch });
  try {
    const zip = Buffer.concat([Buffer.from('PK\u0003\u0004'), Buffer.alloc(100)]).toString('base64');
    const bad = await analyze(a, [{ kind: 'file', name: 'archive.zip', content_base64: zip }]);
    assert.equal(bad.status, 415);
    assert.match(bad.json.detail, /archive\.zip.*Allowed: PDF, JPEG, PNG, WebP/);
    const r = await analyze(a, [{ kind: 'sample', sample: 'apartment' }, { kind: 'file', name: 'kitchen.jpg', content_base64: jpeg }, { kind: 'url', url: 'https://example.org/listing/1' }]);
    assert.equal(r.status, 201);
    const img = r.json.materials.find((m: any) => m.kind === 'image'), link = r.json.materials.find((m: any) => m.kind === 'url');
    assert.equal(img.sentToAI, true, 'v0.3 rev2: the photo goes to the AI'); assert.equal(img.status, 'stored');
    assert.equal(link.extraction, 'not_supported'); assert.equal(link.status, 'not_stored');
    const parts = ai.calls[0].body.messages[1].content as any[];
    assert.ok(parts.some((x) => x.type === 'image_url'), 'image sent as an attachment');
    assert.doesNotMatch(JSON.stringify(parts), /example\.org\/listing/, 'link not sent');
    assert.equal(r.json.analysis.notSent.length, 1);
    assert.equal((await analyze(a, [{ kind: 'text', text: 'x'.repeat(20_001) }])).status, 413);
  } finally { await w.close(); }
  const n = await world({ noStorage: true });
  try {
    assert.equal((await analyze(n.a, [{ kind: 'file', name: 'kitchen.jpg', content_base64: jpeg }])).json.error, 'storage_unavailable');
    const t = await analyze(n.a, [{ kind: 'sample', sample: 'house' }]);
    assert.equal(t.status, 201); assert.ok(t.json.materials.every((m: any) => m.status === 'not_stored'));
  } finally { await n.w.close(); }
});
