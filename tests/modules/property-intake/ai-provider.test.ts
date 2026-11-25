import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAnalysisProvider, IntakeService, OpenAIAnalysisProvider, AIAnalysisUnavailableError } from '../../../modules/property-intake';
import { DEMO_APARTMENT, DEMO_HOUSE } from '../../../fixtures/intake/demo-properties';
import { fakeAI } from './fake-ai';

// K-017: the OpenAI provider against a FAKE endpoint. This proves request shape and server-side validation only;
// it is NOT a test of a real AI model.
const provider = (f = fakeAI()) => ({ f, p: new OpenAIAnalysisProvider({ apiKey: 'test-key-not-real', fetchImpl: f.fetch }) });

test('request: one chat call, JSON mode (gpt-5 params), untrusted-data system prompt; links and stored-only materials are not sent', async () => {
  const { f, p } = provider();
  await new IntakeService(p).analyze([...DEMO_APARTMENT, { id: 'link', kind: 'url', label: 'Listing link', reference: 'https://example.org/ad' }, { id: 'photo', kind: 'document', label: 'Photo', reference: 'material:x' }]);
  assert.equal(f.calls.length, 1);
  const c = f.calls[0];
  assert.match(c.url, /\/chat\/completions$/);
  assert.equal(c.auth, 'Bearer test-key-not-real');
  assert.deepEqual(c.body.response_format, { type: 'json_object' });
  assert.equal(c.body.temperature, undefined, 'gpt-5 family: default temperature');
  assert.equal(c.body.model, 'gpt-6.1-terra', 'K-026: default model (models.ts)');
  assert.equal(c.body.reasoning_effort, 'low');
  assert.ok(c.body.max_completion_tokens > 0);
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
  // K-021: call 1 extracts only — the plan items the (fake) model sent are dropped; the card keeps quoted items only
  assert.deepEqual([o.ai!.risks.length, o.ai!.sellerQuestions.length, o.ai!.directions.length], [0, 0, 0], 'no hidden analysis in call 1');
  assert.ok(o.ai!.card!.location.some((x) => /Novi Sad/.test(x.text)), 'stated location kept');
  assert.ok(!o.ai!.card!.location.some((x) => /park/.test(x.text)), 'invented "park" (quote not in any source) dropped');
  assert.ok(r.profile, 'type and area known → a case can be planned');
});

test('K-021 call 2 («Analyse»): one ASSESSMENT call over stored data → talk + plan; quotes checked; no price judgement asked', async () => {
  const { f, p } = provider();
  const r = await new IntakeService(p).analyze(DEMO_APARTMENT);
  const n = f.calls.length;
  const sources = DEMO_APARTMENT.map((s: any) => ({ ...s }));
  const a = await p.assess({ facts: { property: { title: r.overview.identity.title }, facts: r.overview.characteristics, contradictions: r.overview.contradictions.map((c) => c.text), missing: [], card: r.overview.ai!.card }, sources }, { lang: 'ru' });
  assert.equal(f.calls.length, n + 1, 'exactly one more call');
  const sys = f.calls[n].body.messages[0].content as string;
  assert.match(sys, /^ASSESSMENT/); assert.match(sys, /Do not judge the price/); assert.match(sys, /Russian/);
  assert.equal(a.findings.risks.find((x) => /roof/.test(x.title))!.status, 'inferred');
  assert.equal(a.findings.risks.find((x) => /moisture/.test(x.title))!.status, 'unconfirmed', 'no citation → unconfirmed');
  assert.ok(a.findings.sellerQuestions.length && a.findings.directions.length && a.findings.assessedAt);
  assert.match(a.talk.summary, /fake AI/); assert.equal(a.talk.lang, 'ru'); assert.deepEqual(a.talk.cleared, [], 'cleared only in a clarification');
  const c = await p.assess({ facts: {}, sources, previousTalk: a.talk }, { lang: 'ru', clarify: true });
  assert.deepEqual(c.talk.cleared, ['The seller confirmed the heating.']); assert.equal(c.talk.clarified, true);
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

test('config (v0.3 rev2 R4): ON when OPENAI_API_KEY is set; model from OPENAI_MODEL; budget is not a cut-off', () => {
  assert.equal(createAnalysisProvider({}).provider, null);
  assert.equal(createAnalysisProvider({}).reason, 'OPENAI_API_KEY is not set');
  assert.equal(createAnalysisProvider({ OPENAI_API_KEY: 'k', AI_ANALYSIS_ENABLED: 'false' }).provider, null);
  assert.equal(createAnalysisProvider({ OPENAI_API_KEY: 'k', AI_ANALYSIS_PROVIDER: 'other' }).provider, null);
  const ok = createAnalysisProvider({ OPENAI_API_KEY: 'k', OPENAI_MODEL: 'gpt-5-mini' });
  assert.ok(ok.provider); assert.equal(ok.provider!.model, 'gpt-5-mini'); assert.equal(ok.dailyRuns, 10_000);
  assert.equal(createAnalysisProvider({ OPENAI_API_KEY: 'k', AI_ANALYSIS_DAILY_RUNS: '5' }).dailyRuns, 5);
});

test('v0.3 rev2: photos and scanned PDFs go to the model as attachments of the same call; facts are kept only when found in the reading', async () => {
  const calls: any[] = [];
  const fetchImpl = (async (_u: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body)); calls.push(body);
    const content = JSON.stringify({
      readings: [{ source_id: 'plan', text: 'Floor plan: living room 4.2 x 5.1 m, total area 68 m2, balcony' }],
      claims: [
        { field: 'area_m2', value: 68, source_id: 'plan', quote: 'total area 68 m2' },
        { field: 'rooms', value: 9, source_id: 'plan', quote: '9 rooms' }, // not in the reading: dropped
      ],
      risks: [], seller_questions: [], directions: [{ title: 'Check the balcony slab', why: 'A balcony is on the plan.', element: 'common', citations: [{ source_id: 'plan', quote: 'balcony' }] }],
    });
    return new Response(JSON.stringify({ choices: [{ message: { content } }], usage: { prompt_tokens: 1, completion_tokens: 1 } }), { status: 200 });
  }) as unknown as typeof fetch;
  const p = new OpenAIAnalysisProvider({ apiKey: 'test-key-not-real', fetchImpl });
  const r = await new IntakeService(p).analyze([
    { id: 'listing', kind: 'listing_text', label: 'Listing', text: 'Stan u Novom Sadu.' },
    { id: 'plan', kind: 'document', label: 'Plan.png', reference: 'material:x', media: { mime: 'image/png', base64: 'iVBORw0KGgo=' } },
    { id: 'scan', kind: 'document', label: 'Scan.pdf', reference: 'material:y', media: { mime: 'application/pdf', base64: 'JVBERi0=' } },
  ], { lang: 'ru' });
  assert.equal(calls.length, 1, 'one call');
  const parts = calls[0].messages[1].content as any[];
  assert.ok(Array.isArray(parts));
  assert.ok(parts.some((x) => x.type === 'image_url' && x.image_url.url.startsWith('data:image/png;base64,')));
  assert.ok(parts.some((x) => x.type === 'file' && x.file.file_data.startsWith('data:application/pdf;base64,')));
  assert.match(calls[0].messages[0].content, /in Russian/, 'card texts written in the UI language');
  assert.equal(r.understanding.fields.area_m2?.value, 68);
  assert.equal(r.understanding.fields.rooms, undefined, 'claim without a matching reading is dropped');
  const plan = r.sources.find((s) => s.id === 'plan')!;
  assert.equal(plan.extraction, 'extracted');
  assert.match(String(plan.original), /total area 68 m2/, 'the reading is kept as the text of the image');
  assert.doesNotMatch(JSON.stringify(r.overview), /iVBORw0KGgo|JVBERi0/, 'image and PDF bytes are never stored in the overview');
  assert.equal(r.overview.ai!.directions.length, 0, 'K-021: call 1 makes no plan, even when the model sends one');
});
