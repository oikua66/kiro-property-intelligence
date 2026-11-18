import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_APARTMENT, DEMO_HOUSE } from '../../../fixtures/intake/demo-properties';
import { IntakeService, DeterministicAnalysisProvider, extractAll, understand, mergeClaims } from '../../../modules/property-intake';
import type { AIAnalysisProvider, FreeOverview, IntakeSourceInput } from '../../../modules/property-intake';
import { generateAdaptiveChecklist } from '../../../modules/inspection-case/checklist-rules';
import { parseProfile, buildPropertyRecord } from '../../../modules/inspection-case/profile';
import { enrichPropertyRecord } from '../../../modules/property-intake/service';
import { readFileSync } from 'node:fs';

const NOW = () => new Date('2026-11-18T10:00:00Z');
const svc = new IntakeService(new DeterministicAnalysisProvider(NOW), NOW);
const run = (s: IntakeSourceInput[]) => svc.analyze(s);
const allText = (o: FreeOverview) => JSON.stringify(o);
const field = (r: Awaited<ReturnType<typeof run>>, f: string) => (r.understanding.fields as Record<string, any>)[f];

test('classification: apartment and house with subtype and type basis', async () => {
  const a = await run(DEMO_APARTMENT), h = await run(DEMO_HOUSE);
  assert.equal(a.understanding.propertyType, 'apartment');
  assert.equal(a.understanding.subtype, 'unit in a multi-unit building');
  assert.equal(h.understanding.propertyType, 'house');
  assert.equal(h.understanding.subtype, 'detached');
  assert.ok(a.understanding.typeBasis.length >= 2 && h.understanding.typeBasis.length >= 2, 'type is backed by citations');
  assert.equal(a.overview.identity.status, 'confirmed', 'register extract also says apartment');
});

test('type stays unknown without evidence; strong signals are marked inferred', async () => {
  const none = await run([{ id: 'x', kind: 'listing_text', label: 'x', text: 'Lovely property with a view, 70 m2.' }]);
  assert.equal(none.understanding.propertyType, 'unknown');
  assert.equal(none.profile, null, 'no case can be planned without a type');
  assert.ok(none.overview.missing.some((m) => m.field === 'property_type'));
  const inferred = await run([{ id: 'x', kind: 'listing_text', label: 'x', text: 'Nice home, 70 m2, 3rd floor of 6, lift.' }]);
  assert.equal(inferred.understanding.propertyType, 'apartment');
  assert.equal(field(inferred, 'property_type').status, 'inferred');
});

test('the two overviews differ in substance, not just in names', async () => {
  const a = (await run(DEMO_APARTMENT)).overview, h = (await run(DEMO_HOUSE)).overview;
  const areasA = new Set(a.focusAreas.map((f) => f.area)), areasH = new Set(h.focusAreas.map((f) => f.area));
  assert.ok(areasA.has('roof_above_unit') && areasA.has('shared_building') && areasA.has('district_heating') && areasA.has('older_services'));
  assert.ok(areasH.has('roof_and_drainage') && areasH.has('septic') && areasH.has('basement_moisture') && areasH.has('foundation_unknown') && areasH.has('combustion_heating'));
  for (const x of areasA) if (!x.startsWith('resolve_')) assert.ok(!areasH.has(x), `focus ${x} should not appear for the house`);
  const strip = (o: FreeOverview) => allText({ ...o, generatedAt: '', sources: [], identity: { ...o.identity, title: '', location: null } })
    .replace(/Novi Sad|Kragujevac|Apartment|House/g, '');
  assert.notEqual(strip(a), strip(h));
  assert.deepEqual(a.missing.map((m) => m.field).sort(), ['energy_certificate', 'rooms']);
  assert.deepEqual(h.missing.map((m) => m.field).sort(), ['energy_certificate', 'foundation']);
});

test('checklists differ materially and follow the property facts', async () => {
  const a = await run(DEMO_APARTMENT), h = await run(DEMO_HOUSE);
  const ca = generateAdaptiveChecklist(a.profile!).map((i) => i.code), ch = generateAdaptiveChecklist(h.profile!).map((i) => i.code);
  for (const c of ['apt-common', 'apt-building-services', 'apt-top-floor', 'apt-balcony']) assert.ok(ca.includes(c), c);
  for (const c of ['roof-cover', 'roof-drain', 'site-drainage', 'site-plot', 'house-basement', 'sewage-septic', 'found-cracks', 'stairs']) assert.ok(ch.includes(c), c);
  assert.ok(!ca.some((c) => /^(roof-|site-|found-|house-|attic|stairs)/.test(c)), 'no house-only items for the apartment');
  assert.ok(!ch.some((c) => c.startsWith('apt-')), 'no apartment items for the house');
  assert.ok(!ca.includes('apt-elevator'), 'no elevator item: "bez lifta"');
  assert.ok(!ca.includes('heat-flue'), 'district heating: no own flue');
  assert.ok(ch.includes('heat-flue'), 'gas boiler: flue');
  assert.ok(!ch.includes('water-well'), 'city water: no well item');
  const shared = ca.filter((c) => ch.includes(c));
  assert.ok(shared.length < Math.min(ca.length, ch.length) * 0.8, `too similar: ${shared.length} shared`);
});

test('features are never assumed from the type: unknown balcony is a question, reported absence removes the item', () => {
  const base = parseProfile({ country: 'Serbia', type: 'apartment', floors: 1, area_m2: 50 });
  const unknown = generateAdaptiveChecklist(base).find((i) => i.code === 'apt-balcony')!;
  assert.equal(unknown.basis, 'unknown');
  assert.match(unknown.guidance.en, /Not stated/);
  assert.ok(!generateAdaptiveChecklist({ ...base, has_balcony: false }).some((i) => i.code === 'apt-balcony'));
  assert.equal(generateAdaptiveChecklist({ ...base, has_balcony: true }).find((i) => i.code === 'apt-balcony')!.basis, 'claimed');
  assert.ok(!generateAdaptiveChecklist(parseProfile({ country: 'Serbia', type: 'house', floors: 1, area_m2: 90 })).some((i) => i.code === 'house-basement'), 'no basement item unless reported');
});

test('every factual statement carries citations into the original sources', async () => {
  for (const f of [DEMO_APARTMENT, DEMO_HOUSE]) {
    const o = (await run(f)).overview;
    const ids = new Set(f.map((s) => s.id));
    for (const st of [...o.characteristics, ...o.uncertain]) {
      assert.ok(st.citations.length > 0, `no citation: ${st.text}`);
      for (const c of st.citations) {
        assert.ok(ids.has(c.sourceId), c.sourceId);
        const src = f.find((s) => s.id === c.sourceId)!;
        const original = src.text ?? JSON.stringify(src.fields);
        const key = c.quote.split(': ')[0];
        const fieldsQuote = !!src.fields && key in src.fields && c.quote === `${key}: ${String(src.fields[key])}`;
        assert.ok(fieldsQuote || original.includes(c.quote), `quote not in source ${c.sourceId}: ${c.quote}`);
      }
    }
    for (const s of o.sources) assert.deepEqual(s.original, f.find((x) => x.id === s.id)!.text ?? f.find((x) => x.id === s.id)!.fields ?? null, 'original kept verbatim');
  }
});

test('seller and listing claims stay reported; only the register extract confirms', async () => {
  const a = await run(DEMO_APARTMENT), h = await run(DEMO_HOUSE);
  assert.equal(field(a, 'leaks_claim').status, 'reported');
  assert.equal(field(a, 'renovation').status, 'reported');
  assert.equal(field(a, 'heating').status, 'reported', 'listing + seller agreeing is still not verified');
  assert.equal(field(a, 'heating').claims[0].citations.length, 2, 'both sources kept');
  assert.equal(field(h, 'leaks_claim').status, 'reported');
  assert.equal(field(h, 'plot_m2').status, 'confirmed');
  assert.ok(a.overview.uncertain.some((s) => /Leaks \/ damp: nema vlage \(stated by the listing or seller, not verified\)/.test(s.text)));
  assert.ok(!a.overview.characteristics.some((s) => /Leaks/.test(s.text)), 'claims are not listed as known facts');
});

test('contradictions are kept with both sides; a confirmed record wins the value but the conflict stays', async () => {
  const a = await run(DEMO_APARTMENT), h = await run(DEMO_HOUSE);
  const area = field(a, 'area_m2');
  assert.equal(area.value, 54); assert.equal(area.status, 'confirmed'); assert.equal(area.contested, true);
  const rooms = field(a, 'rooms');
  assert.equal(rooms.status, 'unknown'); assert.equal(rooms.value, null, 'two reported values: unknown, not a guess');
  assert.deepEqual(a.overview.contradictions.map((c) => c.field).sort(), ['area_m2', 'rooms']);
  assert.deepEqual(h.overview.contradictions.map((c) => c.field).sort(), ['area_m2', 'roof_renovated']);
  const roof = h.overview.contradictions.find((c) => c.field === 'roof_renovated')!;
  assert.deepEqual(roof.claims.map((c) => [c.value, c.sourceId]).sort(), [[2009, 'seller'], [2015, 'listing']]);
  assert.equal(field(h, 'roof_renovated').status, 'unknown');
});

test('agreeing values merge; generic "new roof" plus a year is not a conflict', () => {
  const { fields, contradictions } = mergeClaims([
    { field: 'roof_renovated', value: true, status: 'reported', citations: [{ sourceId: 'a', quote: 'new roof' }] },
    { field: 'roof_renovated', value: 2015, status: 'reported', citations: [{ sourceId: 'b', quote: 'roof 2015' }] },
    { field: 'area_m2', value: 160, status: 'reported', citations: [{ sourceId: 'a', quote: '160 m2' }] },
    { field: 'area_m2', value: 160.2, status: 'reported', citations: [{ sourceId: 'b', quote: '160.2 m2' }] },
  ]);
  assert.equal(contradictions.length, 0);
  assert.equal(fields.roof_renovated!.value, 2015);
  assert.equal(fields.area_m2!.claims[0].citations.length, 2);
});

test('unsupported inputs are reported, never pretended', async () => {
  const h = await run(DEMO_HOUSE);
  assert.deepEqual(h.overview.unsupportedInputs.map((u) => [u.sourceId, u.kind]), [['listing-url', 'url']]);
  const url = h.sources.find((s) => s.id === 'listing-url')!;
  assert.equal(url.extraction, 'unsupported'); assert.deepEqual(url.extractedFields, []);
  const doc = await run([...DEMO_APARTMENT, { id: 'pdf', kind: 'document', label: 'PDF', reference: 'contract.pdf' }]);
  assert.equal(doc.sources.find((s) => s.id === 'pdf')!.extraction, 'unsupported');
  assert.match(doc.overview.unsupportedInputs[0].reason, /OCR/);
});

test('no fabricated findings or costs: focus and actions only rest on supplied facts', async () => {
  for (const f of [DEMO_APARTMENT, DEMO_HOUSE]) {
    const o = (await run(f)).overview;
    const advice = JSON.stringify([o.focusAreas, o.nextActions]);
    assert.doesNotMatch(advice, /€|eur\b|\$|\d+\s?(?:dinar|rsd)|cost|price/i, 'no costs in focus/next actions');
    assert.doesNotMatch(JSON.stringify(o), /certif(?:ied|y)|guarantee|defect found|is damaged|structural failure|diagnos(?:is|ed)/i);
    for (const fa of o.focusAreas) for (const b of fa.basis) {
      if (fa.status !== 'unknown') assert.ok(o.characteristics.concat(o.uncertain).some((s) => s.citations.length) && b, `${fa.area} rests on ${b}`);
    }
    assert.match(o.disclaimer, /Not an inspection, valuation, engineering or legal opinion/);
    assert.equal(o.generator.kind, 'deterministic');
    assert.equal(o.generator.provider, 'deterministic-rules');
  }
});

test('AIAnalysisProvider is replaceable; the overview reports which provider produced it', async () => {
  const fake: AIAnalysisProvider = {
    name: 'test-ai', kind: 'ai', version: 't1',
    analyze: async (s) => { const { records, claims } = extractAll(s); return { records, understanding: understand(claims, NOW()) }; },
  };
  const o = (await new IntakeService(fake, NOW).analyze(DEMO_HOUSE)).overview;
  assert.deepEqual(o.generator, { provider: 'test-ai', kind: 'ai', version: 't1' });
});

test('input validation: empty, too many, bad kind, duplicate ids, oversized text', async () => {
  await assert.rejects(svc.analyze([]), /non-empty/);
  await assert.rejects(svc.analyze('x'), /non-empty/);
  await assert.rejects(svc.analyze([{ id: 'a', kind: 'scrape', label: 'x' }]), /unknown kind/);
  await assert.rejects(svc.analyze([{ id: 'a', kind: 'listing_text', text: 'x' }, { id: 'a', kind: 'listing_text', text: 'y' }]), /duplicate/);
  await assert.rejects(svc.analyze(Array.from({ length: 11 }, (_, i) => ({ id: `s${i}`, kind: 'listing_text', text: 'x' }))), /at most/);
  await assert.rejects(svc.analyze([{ id: 'a', kind: 'listing_text', text: 'x'.repeat(20_001) }]), /too long/);
});

test('M0 record stays within the frozen v0.1 top-level keys and keeps provenance and conflicts', async () => {
  const r = await run(DEMO_HOUSE);
  const rec = enrichPropertyRecord(buildPropertyRecord('c1', parseProfile(r.profile!)), r);
  const schema = JSON.parse(readFileSync('contracts/property-record.schema.json', 'utf8'));
  for (const k of Object.keys(rec)) assert.ok(k in schema.properties, `undeclared M0 key ${k}`);
  assert.equal((rec.sources as any[]).length, DEMO_HOUSE.length);
  assert.equal(((rec.data_quality as any).conflicts as any[]).length, 2);
  assert.equal((rec.description as any).status, 'reported');
});

test('fixtures are clearly fictional and contain no real URLs or media', () => {
  const txt = JSON.stringify([DEMO_APARTMENT, DEMO_HOUSE]);
  assert.match(txt, /fictional/i);
  for (const m of txt.match(/https?:\/\/[^"\s]+/g) ?? []) assert.match(m, /\.invalid\//, `non-reserved URL ${m}`);
  assert.doesNotMatch(txt, /\.(jpe?g|png|webp|pdf)\b/i);
});
