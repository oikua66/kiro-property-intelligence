// K-026: the one place that knows which OpenAI model the app uses and what happens when OpenAI retires a model.
// Every AI node (extraction, assessment, report draft, language guard, translation, photo and document reading) goes
// through the same provider and takes its model id from here. To change the model later, set OPENAI_MODEL (and, only if a
// different one is wanted for translation, OPENAI_TRANSLATION_MODEL); nothing else needs editing.
//
// Source: https://developers.openai.com/api/docs/deprecations (read 2026-11-25). Shutdown dates used below:
//   gpt-5, gpt-5-mini, gpt-5-nano, gpt-5-pro, o3, o3-pro ........ 2026-12-11
//   gpt-4o-mini, gpt-4.1, gpt-4.1-mini ........................... 2027-01-14
// Official replacements: gpt-5-mini -> gpt-6.1-terra, gpt-5-nano / gpt-4o-mini / gpt-4.1(-mini) -> gpt-6-luna,
// gpt-5 and gpt-5-pro -> gpt-6.1-sol. The app picks the cheapest model that has the same abilities it needs
// (text and image input, JSON answers, Chat Completions): gpt-6-luna ($0.10 / $0.50 per 1M tokens, gpt-5-mini is
// $0.25 / $2) and gpt-6.1-terra ($1 / $5) when a bigger one stands in for gpt-5 or o3.

export const DEFAULT_AI_MODEL = 'gpt-6.1-terra'; // MASTER decision 2026-11-25 after the control run (K-026)

interface Retiring { match: RegExp; from: number; to: string }
const RETIRING: Retiring[] = [
  { match: /^gpt-5-(mini|nano)(-\d{4}-\d{2}-\d{2})?$/, from: Date.UTC(2026, 11, 11), to: 'gpt-6.1-terra' },
  { match: /^(gpt-5|gpt-5-pro|o3|o3-pro)(-\d{4}-\d{2}-\d{2})?$/, from: Date.UTC(2026, 11, 11), to: 'gpt-6.1-terra' },
  { match: /^(gpt-4o-mini|gpt-4\.1|gpt-4\.1-mini)(-\d{4}-\d{2}-\d{2})?$/, from: Date.UTC(2027, 0, 14), to: 'gpt-6.1-terra' },
];

/** The model id to call: the configured one, or its replacement once OpenAI has switched it off. Pure and testable. */
/** A model id looks like gpt-6-luna, gpt-5.4-mini, o3 ...; anything else (a stray "y", a quote) is a mistake in the setting and is ignored. */
export const looksLikeModelId = (id: string): boolean => /^(gpt-|chatgpt-|o\d)[a-z0-9._-]*$/i.test(id);

export function resolveModel(configured: string | undefined | null, now: Date = new Date()): string {
  const given = (configured ?? '').trim();
  const id = given && looksLikeModelId(given) ? given : DEFAULT_AI_MODEL;
  const hit = RETIRING.find((r) => r.match.test(id) && now.getTime() >= r.from);
  return hit ? hit.to : id;
}

/** Reasoning-style models take max_completion_tokens and reasoning_effort and refuse a temperature. */
export const isReasoningModel = (model: string): boolean => /^gpt-[56]|^o\d/.test(model);

/** Models the environment asks for: analysis model and translation model (the latter defaults to the former). */
export function modelsFromEnv(env: NodeJS.ProcessEnv = process.env, now: Date = new Date()): { analysis: string; translation: string } {
  const analysis = resolveModel(env.OPENAI_MODEL ?? env.AI_ANALYSIS_MODEL, now);
  return { analysis, translation: resolveModel(env.OPENAI_TRANSLATION_MODEL || env.OPENAI_MODEL || env.AI_ANALYSIS_MODEL, now) };
}

/** Models to try, in order, when OpenAI answers "not found" for the configured one (a model the key cannot use).
 *  The configured model first, then a model that is still supported and costs no more than gpt-6.1-terra. */
export function modelChain(configured: string | undefined | null, now: Date = new Date()): string[] {
  const first = resolveModel(configured, now);
  const alt = ['gpt-5-mini', 'gpt-6-luna', 'gpt-6.1-terra'].map((x) => resolveModel(x, now));
  return [first, ...alt].filter((x, i, a) => a.indexOf(x) === i);
}
