import { test } from 'node:test';
import assert from 'node:assert/strict';
import { demoHouseVisit } from '../../../fixtures/report/demo-visit';
import { buildReportSnapshot, renderReportHtml, renderReportPdf } from '../../../modules/report';
import { IntakeService, OpenAIAnalysisProvider } from '../../../modules/property-intake';
import { DEMO_HOUSE } from '../../../fixtures/intake/demo-properties';
import { fakeAI } from '../property-intake/fake-ai';

// K-017 AC9: AI findings appear in the protocol as inference or open questions, never as observed defects (fake AI).
const NOW = new Date('2026-11-19T10:00:00Z');

test('report keeps AI output apart from documents, claims and visit observations', async () => {
  const v = await demoHouseVisit();
  const p = new OpenAIAnalysisProvider({ apiKey: 'test-key-not-real', fetchImpl: fakeAI().fetch }, () => NOW);
  const ai = await new IntakeService(p, () => NOW).analyze(DEMO_HOUSE);
  // K-021: the plan comes from call 2 («Analyse») and is stored as a newer overview
  const a = await p.assess({ facts: { property: { title: ai.overview.identity.title } }, sources: DEMO_HOUSE as never }, { lang: 'en' });
  const overview = { ...ai.overview, ai: { ...a.findings, card: ai.overview.ai?.card } };
  const s = await buildReportSnapshot({ aggregate: v.aggregate, overview, questions: [], readPhoto: null, lang: 'en', now: NOW });
  const entries = (JSON.stringify(s).match(/"kind":"[a-z_]+","critical":(true|false),"title":"[^"]*"/g) ?? []).join('\n');
  assert.match(entries, /"kind":"inferred","critical":false,"title":"Possible risk \(AI\): Possible roof leaks above the living space"/);
  assert.match(entries, /"kind":"inferred","critical":false,"title":"Suggested check \(AI\): Compare the measured area/);
  assert.match(entries, /"kind":"unknown","critical":false,"title":"Can you show the register extract with the area\?"/);
  assert.doesNotMatch(entries, /"kind":"observed"[^\n]*\(AI\)/, 'AI items are never observations');
  assert.doesNotMatch(entries, /"kind":"documented"[^\n]*\(AI\)/);
  assert.match(JSON.stringify(s), /AI analysis · no source quote/, 'unsupported AI items say so');
  assert.equal(s.generator?.kind, 'ai');
  assert.match(renderReportHtml(s), /Possible risk \(AI\)/);
  const pdf = await renderReportPdf(s);
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
});
