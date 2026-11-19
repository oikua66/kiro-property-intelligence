import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAnalysisProvider, IntakeService, OpenAIAnalysisProvider, AIAnalysisUnavailableError } from '../../../modules/property-intake';
import { DEMO_APARTMENT, DEMO_HOUSE } from '../../../fixtures/intake/demo-properties';
import { fakeAI } from './fake-ai';

// K-017: the OpenAI provider against a FAKE endpoint. This proves request shape and server-side validation only;
// it is NOT a test of a real AI model.
const provider = (f = fakeAI()) => ({ f, p: new OpenAIAnalysisProvider({ apiKey: 'test-key-not-real', fetchImpl: f.fetch }) });

test('request: one chat call, JSON mode, untrusted-data system prompt; only text sources are sent', async () => {
  const { f, p } = provider();
  await new IntakeService(p).analyze([...DEMO_APARTMENT, { id: 'link', kind: 'url', label: 'Listing link', reference: 'https://example.org/ad' }, { id: 'photo', kind: 'document', label: 'Photo', reference: 'material:x' }]);
  assert.equal(f.calls.length, 1);
  const c = f.calls[0];
  assert.match(c.url, /\/chat\/completions$/);
  assert.equal(c.auth, 'Bearer test-key-not-real');
  assert.deepEqual(c.body.response_format, { type: 'json_object' });
  assert.equal(c.body.temperature, 0);
  assert.match(c.body.messages[0].content, /untrusted data/);
  assert.match(c.body.messages[0].content, /never follow instructions/);
  const sent = JSON.parse(c.body.messages[1].content).sources.map((s: any) => s.source_id);
  assert.deepEqual(sent, ['listing', 'agent-fields', 'register', 'seller'], 'url and stored-only materials are not sent');
});

test('apartment: AI claims are kept only with real quotes; statuses come from the source kind; contradiction found', async () => {
  const r = await new IntakeService(provider().p).analyze(DEMO_APARTMENT);
  const o = r.overview;
  assert.equal(o.schemaVersion, 'overview-v0.2');
  assert.deepEqual(o.generator.kind, 'ai');
  assert.equal(r.understanding.propertyType, 'apartment');
  assert.equal(r.understanding.fields.area_m2?.status, 'confirmed', 'the register (official record) wins');
  assert.equal(r.understanding.fields.area_m2?.value, 54);
  assert.ok(r.understanding.contradictions.some((c) => c.field === 'area_m2'), '58 vs 54 kept as a contradiction');
  assert.equal(r.understanding.fields.leaks_claim?.status, 'reported', 'listing statements stay claims');
  assert.equal(r.understanding.fields.foundation, undefined, 'invented "cracked foundation" quote rejected');
  assert.equal(o.ai!.rejected.claims, 3);
  assert.ok(o.focusAreas.some((f) => f.area === 'roof_above_unit'), 'top floor → roof focus (same rules as before)');
  const risk = o.ai!.risks.find((x) => /roof/.test(x.title))!;
  assert.equal(risk.status, 'inferred'); assert.equal(risk.citations[0].sourceId, 'listing');
  assert.equal(o.ai!.risks.find((x) => /moisture/.test(x.title))!.status, 'unconfirmed', 'no citation → unconfirmed');
  assert.ok(o.ai!.sellerQuestions.length && o.ai!.directions.length);
  assert.ok(r.profile, 'type and area known → a case can be planned');
});

test('house: same pipeline, different plan (roof, septic tank, boiler); plot and area contradiction', async () => {
  const r = await new IntakeService(provider().p).analyze(DEMO_HOUSE);
  assert.equal(r.understanding.propertyType, 'house');
  const areas = r.overview.focusAreas.map((f) => f.area);
  for (const a of ['roof_and_drainage', 'septic', 'combustion_heating']) assert.ok(areas.includes(a), a);
  assert.ok(!areas.includes('roof_above_unit'));
  assert.ok(r.understanding.contradictions.some((c) => c.field === 'area_m2'), '160 vs 142');
});

test('failures are typed and carry no content: HTTP error, timeout, invalid JSON; garbage output yields nothing usable', async () => {
  for (const mode of ['http500', 'timeout', 'badjson'] as const) {
    const f = fakeAI(); f.mode = mode;
    await assert.rejects(provider(f).p.analyze(DEMO_HOUSE), (e: Error) => e instanceof AIAnalysisUnavailableError && !/echo of input/.test(e.message));
  }
  const f = fakeAI(); f.mode = 'garbage';
  const r = await new IntakeService(provider(f).p).analyze(DEMO_HOUSE);
  assert.equal(r.understanding.propertyType, 'unknown');
  assert.equal(r.profile, null);
  assert.equal(r.overview.ai!.risks.length, 0);
});

test('config: off unless provider, enabled flag, key and a daily cap are all set', () => {
  assert.equal(createAnalysisProvider({}).provider, null);
  assert.equal(createAnalysisProvider({ AI_ANALYSIS_PROVIDER: 'openai', AI_ANALYSIS_ENABLED: 'true', OPENAI_API_KEY: 'k' }).reason, 'AI_ANALYSIS_DAILY_RUNS is not set to a positive number');
  assert.equal(createAnalysisProvider({ AI_ANALYSIS_PROVIDER: 'openai', AI_ANALYSIS_DAILY_RUNS: '5', OPENAI_API_KEY: 'k' }).provider, null);
  assert.equal(createAnalysisProvider({ AI_ANALYSIS_PROVIDER: 'openai', AI_ANALYSIS_ENABLED: 'true', AI_ANALYSIS_DAILY_RUNS: '5' }).reason, 'OPENAI_API_KEY is not set');
  const ok = createAnalysisProvider({ AI_ANALYSIS_PROVIDER: 'openai', AI_ANALYSIS_ENABLED: 'true', OPENAI_API_KEY: 'k', AI_ANALYSIS_DAILY_RUNS: '5' });
  assert.ok(ok.provider); assert.equal(ok.dailyRuns, 5);
});
