// K-023/K-024: the Little Engineer calls the real Kiro Custom Agents through the separate Kiro Runtime service
// (services/kiro-runtime, on the existing VPS). Vercel -> Runtime: HMAC-signed requests, secret on the server only.
// The runtime holds no application secrets; findings are stored here as case events (append-only).
// Flow: facts -> specialist (says what data it lacks) -> buyer or example data -> specialist calculates through the MCP tools.
import { createHash, createHmac } from 'node:crypto';
import type { CaseEvent, CaseRepository } from '../inspection-case/types';
import type { EngineerTalk, FreeOverview } from '../property-intake/types';
import { professionalNamesDeep } from './names';
import { demoEnabled } from '../demo/config';
import { describeInputs, exampleValues, fieldsFor, purposeFor, normalizeValues, type SpecialistKey, type Values } from './inputs';

export type { SpecialistKey } from './inputs';
export type JobState = 'queued' | 'running' | 'done' | 'failed';
export interface CalcView { title: string; formula: string; inputs: unknown; result: unknown; assumptions: string[] }
export interface SpecialistView {
  needs: string[]; inputsUsed: Array<{ label: string; value: string }>;
  keyResult?: { label: string; value: string; unit?: string };
  comparison?: { label: string; unit?: string; before: { label: string; value: number }; after: { label: string; value: number }; limit?: { label: string; value: number } };
  explanation?: string; recommendation?: string; calculations: CalcView[]; checkOnSite: string[]; sellerQuestions: string[]; professional?: string;
  findings: string[]; // K-032: the preliminary engineering view from the facts at hand
}
export interface SpecialistStatus {
  specialist: SpecialistKey; state: JobState; reason?: string; summary?: string; view?: SpecialistView;
  fields: ReturnType<typeof fieldsFor>; example: boolean; dataSource?: 'example' | 'buyer'; purpose?: string;
}

const RULES: Record<SpecialistKey, { areas: string[]; words: RegExp }> = {
  moisture: { areas: ['basement_moisture', 'low_floor_damp', 'leak_claim_check', 'roof_and_drainage', 'roof_above_unit'],
    words: /сыр|влаж|протеч|плесен|пятн|vlag|buđ|buđ|mrlj|мрљ|damp|mould|mold|leak|stain|רטיב|עובש|נזילה|כתם/i },
  energy: { areas: ['combustion_heating', 'district_heating', 'roof_above_unit', 'roof_and_drainage'],
    words: /утепл|отоплен|котёл|котел|окн|чердак|теплопотер|grej|kotao|izolac|prozor|tavan|heat|insulat|boiler|window|attic|roof|חימום|בידוד|חלונות|גג|דוד/i },
  electrical: { areas: [],
    words: /электр|щит|щиток|проводк|трёхфаз|трехфаз|struj|elektr|razvodn|trofaz|panel|wiring|fuse|three-phase|earth|RCD|חשמל|לוח|תלת/i },
};
const ORDER: SpecialistKey[] = ['moisture', 'energy', 'electrical'];
export const MAX_REQUESTS_PER_CASE = 14;
export const MAX_JOBS_PER_SPECIALIST = 5;

/** Case facts for the specialists: statuses kept, no documents, no personal data (specialist-calls steering #2). */
export function buildBrief(ov: FreeOverview, talk: EngineerTalk | null, lang: string): Record<string, unknown> {
  return {
    language: lang,
    title: ov.identity.title,
    facts: [...ov.characteristics, ...ov.uncertain].map((x) => ({ text: x.text, status: x.status })),
    contradictions: ov.contradictions.map((c) => c.text),
    unknown: ov.missing.map((m) => m.question),
    focus_areas: ov.focusAreas.map((f) => ({ area: f.area, title: f.title, why: f.why, status: f.status })),
    engineer_talk: talk ? { summary: talk.summary, doubts: talk.doubts, unknown: talk.unknown } : null,
  };
}

export function selectSpecialists(ov: FreeOverview, brief: Record<string, unknown>): SpecialistKey[] {
  const text = JSON.stringify(brief);
  const areas = new Set(ov.focusAreas.map((f) => f.area));
  return ORDER.filter((k) => RULES[k].areas.some((a) => areas.has(a)) || RULES[k].words.test(text));
}

/** The prepared example (fictional demo house) may offer «Use the example data»; an ordinary case never does. */
export const isDemoCase = (ov: FreeOverview | null): boolean => !!ov && ov.sources.some((s) => String(s.id).startsWith('sample-demo'));

export interface RuntimeConfig { url: string; secret: string }
export function runtimeFromEnv(env: NodeJS.ProcessEnv = process.env): RuntimeConfig | null {
  const url = (env.KIRO_RUNTIME_URL ?? '').trim().replace(/\/$/, '');
  const secret = (env.KIRO_RUNTIME_SECRET ?? '').trim();
  return url.startsWith('https://') && secret.length >= 32 ? { url, secret } : null;
}

const sign = (secret: string, ts: string, data: string): string => createHmac('sha256', secret).update(`${ts}.${data}`).digest('hex');
const sha = (s: string, n = 40): string => createHash('sha256').update(s).digest('hex').slice(0, n);
const hashValues = (v: Values): string => sha(JSON.stringify(Object.keys(v).sort().map((k) => [k, v[k]])), 16);

async function call(rt: RuntimeConfig, method: 'GET' | 'POST', path: string, body?: unknown): Promise<{ status: number; json: Record<string, unknown> }> {
  const raw = body === undefined ? '' : JSON.stringify(body);
  const ts = String(Date.now());
  const r = await fetch(rt.url + path, {
    method, body: body === undefined ? undefined : raw, signal: AbortSignal.timeout(4000),
    headers: { 'content-type': 'application/json', 'x-ts': ts, 'x-sig': sign(rt.secret, ts, method === 'POST' ? raw : path) },
  });
  let json: Record<string, unknown> = {};
  try { json = (await r.json()) as Record<string, unknown>; } catch { /* empty body */ }
  return { status: r.status, json };
}

export interface SpecialistLimits { perHour: number }
export const DEFAULT_LIMITS: SpecialistLimits = { perHour: 40 };

interface JobRef { specialist: SpecialistKey; jobKey: string; inputsHash: string; at: number; idx: number }
const jobsOf = (ev: CaseEvent[]): JobRef[] => {
  const out: JobRef[] = [];
  ev.forEach((e, idx) => {
    if (e.eventType !== 'specialist.requested') return;
    for (const j of ((e.payload as { jobs?: Array<{ specialist: SpecialistKey; jobKey: string; inputsHash?: string }> }).jobs ?? [])) out.push({ specialist: j.specialist, jobKey: j.jobKey, inputsHash: j.inputsHash ?? 'none', at: new Date(String(e.createdAt)).getTime(), idx });
  });
  return out;
};
const pl = (e: CaseEvent): Record<string, unknown> => e.payload as Record<string, unknown>;
export const latestData = (ev: CaseEvent[], k: SpecialistKey): { values: Values; source: 'example' | 'buyer'; hash: string } | null => {
  const e = [...ev].reverse().find((x) => x.eventType === 'specialist.data' && pl(x).specialist === k);
  return e ? { values: pl(e).values as Values, source: pl(e).source as 'example' | 'buyer', hash: String(pl(e).hash) } : null;
};

/** Ask the runtime for jobs and record the request. Returns what was accepted. */
async function request(cases: CaseRepository, caseId: string, rt: RuntimeConfig, lang: string, brief: Record<string, unknown>, items: Array<{ key: SpecialistKey; hash: string; data: { values: Values; source: 'example' | 'buyer' } | null }>): Promise<number> {
  const attempt = await cases.countEvents!(caseId, 'specialist.requested');
  const jobs: Array<{ specialist: SpecialistKey; jobKey: string; inputsHash: string }> = [];
  for (const it of items) {
    const key = sha(`${caseId}:${it.key}:${it.hash}:${attempt}`);
    const inputs = it.data ? describeInputs(it.key, it.data.values, lang, it.data.source) : [];
    const r = await call(rt, 'POST', '/jobs', { jobKey: key, specialist: it.key, lang, brief: { ...brief, inputs } });
    if (r.status === 202 || r.status === 200) jobs.push({ specialist: it.key, jobKey: key, inputsHash: it.hash });
  }
  if (jobs.length) await cases.appendEvent(caseId, 'specialist.requested', { jobs });
  return jobs.length;
}

async function underLimits(cases: CaseRepository, caseId: string, limits: SpecialistLimits, key?: SpecialistKey): Promise<boolean> {
  if (!cases.countEvents || !cases.countEventsSince) return false;
  if ((await cases.countEvents(caseId, 'specialist.requested')) >= MAX_REQUESTS_PER_CASE) return false;
  if ((await cases.countEventsSince('specialist.requested', new Date(Date.now() - 3600_000))) >= limits.perHour) return false;
  if (key) { const agg = await cases.getCase(caseId); if (agg && jobsOf(agg.events).filter((j) => j.specialist === key).length >= MAX_JOBS_PER_SPECIALIST) return false; }
  return true;
}

/** First call after «Analyse»: the specialists the case needs get the facts (no data yet). Once per case; a retry only
 *  re-asks specialists that failed and only when nothing is pending. Never throws. */
export async function startSpecialists(
  cases: CaseRepository, caseId: string, ov: FreeOverview, talk: EngineerTalk | null, lang: string,
  rt: RuntimeConfig | null = runtimeFromEnv(), limits: SpecialistLimits = DEFAULT_LIMITS,
): Promise<void> {
  try {
    if (!rt || !cases.countEvents || !cases.countEventsSince) return;
    const brief = buildBrief(ov, talk, lang);
    let chosen = selectSpecialists(ov, brief);
    if ((await cases.countEvents(caseId, 'specialist.requested')) > 0) {
      const prev = await pollSpecialists(cases, caseId, rt);
      if (!prev.length || prev.some((x) => x.state === 'queued' || x.state === 'running')) return;
      chosen = prev.filter((x) => x.state === 'failed').map((x) => x.specialist);
    }
    if (!chosen.length || !(await underLimits(cases, caseId, limits))) return;
    const agg = await cases.getCase(caseId);
    const items = chosen.map((key) => { const d = agg ? latestData(agg.events, key) : null; return { key, hash: d?.hash ?? 'none', data: d }; });
    await request(cases, caseId, rt, lang, brief, items);
  } catch { /* the runtime is optional for the product */ }
}

export class SpecialistInputError extends Error {}

/** The buyer's data (or, in the prepared example only, the fictional example data) for one specialist.
 *  Unchanged data is never calculated twice; a specialist that is still working is not asked again. */
export async function submitSpecialistData(
  cases: CaseRepository, caseId: string, key: SpecialistKey, input: { values?: unknown; useExample?: boolean }, talk: EngineerTalk | null,
  rt: RuntimeConfig | null = runtimeFromEnv(), limits: SpecialistLimits = DEFAULT_LIMITS, lang?: string,
): Promise<SpecialistStatus[]> {
  const agg = await cases.getCase(caseId); const ov = await cases.getOverview(caseId);
  if (!agg || !ov) throw new SpecialistInputError('Case not found');
  const lg = lang ?? agg.case.lang; // K-030: a new run answers in the screen language
  if (input.useExample && (!demoEnabled() || !isDemoCase(ov))) throw new SpecialistInputError('Example data is only for the prepared example');
  let values: Values;
  try { values = input.useExample ? exampleValues(key, agg.case.lang) : normalizeValues(key, input.values); } catch (e) { throw new SpecialistInputError((e as Error).message); }
  const source = input.useExample ? 'example' : 'buyer';
  const hash = hashValues(values);
  const now = await pollSpecialists(cases, caseId, rt, lg);
  const cur = now.find((x) => x.specialist === key);
  if (cur && (cur.state === 'queued' || cur.state === 'running')) return now;
  const same = jobsOf(agg.events).filter((j) => j.specialist === key && j.inputsHash === hash).pop();
  if (same && cur && cur.state === 'done' && cur.view?.keyResult) return now; // same data, already calculated: nothing to repeat (a run without a result may be asked again, within the job limit)
  if (!rt || !(await underLimits(cases, caseId, limits, key))) return now;
  await cases.appendEvent(caseId, 'specialist.data', { specialist: key, values, source, hash });
  await request(cases, caseId, rt, lg, buildBrief(ov, talk, lg), [{ key, hash, data: { values, source } }]);
  return pollSpecialists(cases, caseId, rt, lg);
}

const str = (x: unknown, n = 600): string => (typeof x === 'string' ? x.slice(0, n) : typeof x === 'number' ? String(x) : '');
const arr = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
const LIMIT_LABEL: Record<string, string> = { ru: 'Допустимый предел (вводной автомат)', sr: 'Dozvoljena granica (glavni osigurač)', en: 'Allowed limit (main breaker)', he: 'הגבול המותר (מפסק ראשי)' };
/** The allowed limit shown next to the calculated values: the main breaker the buyer (or the example) gave, never invented. */
export function limitFor(key: SpecialistKey, values: Values | undefined, lang: string): { label: string; value: number } | undefined {
  const a = key === 'electrical' ? Number(values?.breaker_a) : NaN;
  return Number.isFinite(a) && a > 0 ? { label: LIMIT_LABEL[lang] ?? LIMIT_LABEL.ru, value: a } : undefined;
}
export function toView(res: Record<string, unknown>, limit?: { label: string; value: number }): SpecialistView {
  const kr = res.key_result as Record<string, unknown> | undefined;
  const cmp = res.comparison as Record<string, unknown> | undefined;
  const b = cmp?.before as Record<string, unknown> | undefined, a = cmp?.after as Record<string, unknown> | undefined;
  return {
    needs: arr(res.needs).map((x) => str(x, 300)).filter(Boolean).slice(0, 10),
    inputsUsed: arr(res.inputs_used).map((x) => ({ label: str((x as Record<string, unknown>)?.label, 120), value: str((x as Record<string, unknown>)?.value, 200) })).filter((x) => x.label).slice(0, 20),
    ...(kr && str(kr.label) && str(kr.value) ? { keyResult: { label: str(kr.label, 160), value: str(kr.value, 60), ...(str(kr.unit) ? { unit: str(kr.unit, 30) } : {}) } } : {}),
    ...(cmp && b && a && Number.isFinite(Number(b.value)) && Number.isFinite(Number(a.value)) ? { comparison: { label: str(cmp.label, 160), ...(str(cmp.unit) ? { unit: str(cmp.unit, 30) } : {}), before: { label: str(b.label, 80), value: Number(b.value) }, after: { label: str(a.label, 80), value: Number(a.value) }, ...(limit ? { limit } : {}) } } : {}),
    explanation: str(res.explanation, 900) || undefined, recommendation: str(res.recommendation, 500) || undefined,
    calculations: arr(res.calculations).slice(0, 6).map((c) => { const o = c as Record<string, unknown>; return { title: str(o.title, 160) || str(o.tool, 60), formula: str(o.formula, 300), inputs: o.inputs ?? {}, result: o.result ?? {}, assumptions: arr(o.assumptions).map((x) => str(x, 240)).filter(Boolean) }; }),
    checkOnSite: arr(res.check_on_site).map((x) => str(x, 300)).filter(Boolean).slice(0, 8),
    sellerQuestions: arr(res.seller_questions).map((x) => str(x, 300)).filter(Boolean).slice(0, 5),
    professional: str(res.professional, 300) || undefined,
    findings: arr(res.findings).map((x) => str(typeof x === 'string' ? x : (x as Record<string, unknown>)?.text, 300)).filter(Boolean).slice(0, 6),
  };
}

/** Current state of the specialists of a case; fetches finished results from the runtime and stores them once. */
export async function pollSpecialists(cases: CaseRepository, caseId: string, rt: RuntimeConfig | null = runtimeFromEnv(), lang?: string): Promise<SpecialistStatus[]> {
  return professionalNamesDeep(await pollSpecialistsRaw(cases, caseId, rt, lang)); // K-037: professions, never personal names
}
async function pollSpecialistsRaw(cases: CaseRepository, caseId: string, rt: RuntimeConfig | null, lang?: string): Promise<SpecialistStatus[]> {
  const agg = await cases.getCase(caseId);
  if (!agg) return [];
  const lg = lang ?? agg.case.lang; // K-030: field names and limits in the screen language
  const ev: CaseEvent[] = agg.events;
  const all = jobsOf(ev);
  if (!all.length) return [];
  const ov = await cases.getOverview(caseId);
  const demo = demoEnabled() && isDemoCase(ov); // K-038
  const out: SpecialistStatus[] = [];
  for (const k of ORDER) {
    const j = [...all].reverse().find((x) => x.specialist === k);
    if (!j) continue;
    const base = { specialist: k, fields: fieldsFor(k, lg), purpose: purposeFor(k, lg), example: demo, dataSource: latestData(ev, k)?.source };
    const found = [...ev].reverse().find((e) => e.eventType === 'specialist.finding' && pl(e).jobKey === j.jobKey);
    if (found) { const p = pl(found) as { reason: string; result: Record<string, unknown> }; out.push({ ...base, state: 'done', reason: p.reason, summary: str(p.result.summary), view: toView(p.result, limitFor(k, latestData(ev, k)?.values, lg)) }); continue; }
    if (ev.some((e) => e.eventType === 'specialist.failed' && pl(e).jobKey === j.jobKey)) { out.push({ ...base, state: 'failed' }); continue; }
    let state: JobState = 'queued'; let why = '';
    const old = Date.now() - j.at > 20 * 60_000;
    try {
      if (!rt) throw new Error('no runtime');
      const r = await call(rt, 'GET', `/jobs/${j.jobKey}`);
      if (r.status === 200 && r.json.state === 'done' && r.json.result) {
        const res = r.json.result as Record<string, unknown>;
        const reason = str(res.why_called, 300); delete res.why_called;
        if (reason && typeof res.summary === 'string') {
          await cases.appendEvent(caseId, 'specialist.finding', { specialist: k, jobKey: j.jobKey, inputsHash: j.inputsHash, reason, result: res, run: { runner: 'kiro-runtime', agent: str(r.json.agent, 80), at: new Date().toISOString() } });
          out.push({ ...base, state: 'done', reason, summary: res.summary, view: toView(res, limitFor(k, latestData(ev, k)?.values, lg)) }); continue;
        }
        state = 'failed'; why = 'incomplete answer';
      } else if (r.status === 200 && (r.json.state === 'queued' || r.json.state === 'running')) state = r.json.state as JobState;
      else { state = 'failed'; why = r.status === 200 ? str(r.json.error ?? r.json.state, 500) : `runtime HTTP ${r.status}`; }
    } catch { state = old ? 'failed' : 'queued'; }
    if (old && state !== 'failed') state = 'failed';
    if (state === 'failed') await cases.appendEvent(caseId, 'specialist.failed', { specialist: k, jobKey: j.jobKey, why });
    out.push({ ...base, state });
  }
  return out;
}

/** Finished specialist conclusions of a case, read from the stored events only (no network). Used by the report. */
export function storedSpecialists(ev: CaseEvent[], lang: string): SpecialistStatus[] { return professionalNamesDeep(storedSpecialistsRaw(ev, lang)); }
function storedSpecialistsRaw(ev: CaseEvent[], lang: string): SpecialistStatus[] {
  const all = jobsOf(ev);
  const out: SpecialistStatus[] = [];
  for (const k of ORDER) {
    const j = [...all].reverse().find((x) => x.specialist === k);
    if (!j) continue;
    const found = [...ev].reverse().find((e) => e.eventType === 'specialist.finding' && pl(e).jobKey === j.jobKey);
    if (!found) continue;
    const p = pl(found) as { reason: string; result: Record<string, unknown> };
    out.push({ specialist: k, state: 'done', reason: p.reason, summary: str(p.result.summary), view: toView(p.result, limitFor(k, latestData(ev, k)?.values, lang)), fields: fieldsFor(k, lang), example: false, dataSource: latestData(ev, k)?.source });
  }
  return out;
}

/** K-028: specialists that the free photos point to and that were never asked for this case get the observations as extra facts. */
export async function requestSpecialistsFor(
  cases: CaseRepository, caseId: string, keys: SpecialistKey[], extraFacts: string[], lang: string,
  rt: RuntimeConfig | null = runtimeFromEnv(), limits: SpecialistLimits = DEFAULT_LIMITS,
): Promise<SpecialistKey[]> {
  try {
    if (!rt || !keys.length || !cases.countEvents || !cases.countEventsSince) return [];
    const agg = await cases.getCase(caseId); const ov = await cases.getOverview(caseId);
    if (!agg || !ov) return [];
    const had = new Set(jobsOf(agg.events).map((j) => j.specialist));
    const fresh = keys.filter((k) => !had.has(k));
    if (!fresh.length || !(await underLimits(cases, caseId, limits))) return [];
    const tk = [...agg.events].reverse().find((e) => e.eventType === 'analysis.talk');
    const talk = ((tk?.payload as { talk?: EngineerTalk } | undefined)?.talk) ?? null;
    const brief = { ...buildBrief(ov, talk, lang), free_inspection_observations: extraFacts.slice(0, 12) };
    await request(cases, caseId, rt, lang, brief, fresh.map((key) => ({ key, hash: 'none', data: null })));
    return fresh;
  } catch { return []; }
}
