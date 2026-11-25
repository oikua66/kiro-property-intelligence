import test from 'node:test';
import assert from 'node:assert/strict';
import { OpenAITranslationProvider } from '../../../modules/inspection-case/translation/providers';
import { DEFAULT_AI_MODEL, isReasoningModel, modelsFromEnv, resolveModel } from '../../../modules/property-intake/models';

// K-026: OpenAI retires gpt-5, gpt-5-mini, gpt-5-nano, gpt-5-pro, o3, o3-pro on 2026-12-11 and gpt-4o-mini, gpt-4.1(-mini) on 2027-01-14.
test('retiring models are replaced on their shutdown date, not before; current models are left alone', () => {
  const before = new Date('2026-12-10T23:59:00Z'), on = new Date('2026-12-11T00:00:00Z'), jan = new Date('2027-01-14T00:00:00Z');
  assert.equal(resolveModel('gpt-5-mini', before), 'gpt-5-mini');
  assert.equal(resolveModel('gpt-5-mini', on), 'gpt-6.1-terra');
  assert.equal(resolveModel('gpt-5-mini-2025-08-07', on), 'gpt-6.1-terra');
  assert.equal(resolveModel('gpt-5', on), 'gpt-6.1-terra');
  assert.equal(resolveModel('o3-pro', on), 'gpt-6.1-terra');
  assert.equal(resolveModel('gpt-4o-mini', on), 'gpt-4o-mini');
  assert.equal(resolveModel('gpt-4o-mini', jan), 'gpt-6.1-terra');
  assert.equal(resolveModel('gpt-6.1-terra', jan), 'gpt-6.1-terra');
  assert.equal(resolveModel('', on), DEFAULT_AI_MODEL);
  assert.equal(resolveModel(undefined, on), DEFAULT_AI_MODEL);
});

test('a value that is not a model id (a stray "y" from a CLI prompt) is ignored, not sent to OpenAI', () => {
  const now = new Date('2026-11-25T00:00:00Z');
  for (const bad of ['y', 'yes', '"gpt-6-luna"', ' ', 'luna']) assert.equal(resolveModel(bad, now), DEFAULT_AI_MODEL, bad);
  assert.equal(resolveModel('gpt-5.4-mini', now), 'gpt-5.4-mini');
});

test('one place for the ids: analysis and translation models come from the environment', () => {
  const now = new Date('2026-11-25T00:00:00Z');
  assert.deepEqual(modelsFromEnv({ OPENAI_MODEL: 'gpt-6.1-terra' } as NodeJS.ProcessEnv, now), { analysis: 'gpt-6.1-terra', translation: 'gpt-6.1-terra' });
  assert.deepEqual(modelsFromEnv({ OPENAI_MODEL: 'gpt-6.1-terra', OPENAI_TRANSLATION_MODEL: 'gpt-6-luna' } as NodeJS.ProcessEnv, now), { analysis: 'gpt-6.1-terra', translation: 'gpt-6-luna' });
  assert.deepEqual(modelsFromEnv({} as NodeJS.ProcessEnv, now), { analysis: DEFAULT_AI_MODEL, translation: DEFAULT_AI_MODEL });
  assert.ok(isReasoningModel('gpt-6-luna') && isReasoningModel('gpt-5-mini') && !isReasoningModel('gpt-4o-mini'));
});

test('a model the key cannot use (HTTP 404) falls back to the next supported model and keeps it', async () => {
  const seen: string[] = [];
  const fetchImpl = (async (_u: unknown, init: { body: string }) => {
    const model = JSON.parse(init.body).model as string; seen.push(model);
    return model === 'gpt-6-luna' ? new Response('{}', { status: 404 }) : new Response(JSON.stringify({ choices: [{ message: { content: 'Zdravo' } }] }), { status: 200 });
  }) as unknown as typeof fetch;
  const p = new OpenAITranslationProvider({ apiKey: 'k', model: 'gpt-6-luna', fetchImpl });
  assert.equal(await p.translate({ text: 'Hello', from: 'en', to: 'sr', kind: 'question' }), 'Zdravo');
  assert.deepEqual(seen, ['gpt-6-luna', 'gpt-5-mini']);
  await p.translate({ text: 'Hello', from: 'en', to: 'sr', kind: 'question' });
  assert.equal(seen[2], 'gpt-5-mini', 'the working model is remembered');
  assert.equal(p.model, 'gpt-5-mini');
});
