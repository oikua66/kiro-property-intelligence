// K-023: the Little Engineer calls the real Kiro Custom Agents through the separate Kiro Runtime service
// (services/kiro-runtime, on the existing VPS). Vercel -> Runtime: HMAC-signed requests, secret on the server only.
// The runtime holds no application secrets; the findings are stored here as `specialist.finding` case events.
import { createHash, createHmac } from 'node:crypto';
import type { CaseEvent, CaseRepository } from '../inspection-case/types';
import type { EngineerTalk, FreeOverview } from '../property-intake/types';

export type SpecialistKey = 'moisture' | 'energy' | 'electrical';
export type JobState = 'queued' | 'running' | 'done' | 'failed';
export interface SpecialistStatus { specialist: SpecialistKey; state: JobState; reason?: string; summary?: string }

const RULES: Record<SpecialistKey, { areas: string[]; words: RegExp }> = {
  moisture: { areas: ['basement_moisture', 'low_floor_damp', 'leak_claim_check', 'roof_and_drainage', 'roof_above_unit'],
    words: /сыр|влаж|протеч|плесен|пятн|vlag|buđ|буђ|mrlj|мрљ|damp|mould|mold|leak|stain|רטיב|עובש|נזילה|כתם/i },
  energy: { areas: ['combustion_heating', 'district_heating', 'roof_above_unit', 'roof_and_drainage'],
    words: /утепл|отоплен|котёл|котел|окн|чердак|теплопотер|grej|kotao|izolac|prozor|tavan|heat|insulat|boiler|window|attic|roof|חימום|בידוד|חלונות|גג|דוד/i },
  electrical: { areas: [],
    words: /электр|щит|щиток|проводк|трёхфаз|трехфаз|struj|elektr|razvodn|trofaz|panel|wiring|fuse|three-phase|earth|RCD|חשמל|לוח|תלת/i },
};
const MAX_BRIEF = 12000;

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
  return (Object.keys(RULES) as SpecialistKey[]).filter((k) => RULES[k].areas.some((a) => areas.has(a)) || RULES[k].words.test(text));
}

export interface RuntimeConfig { url: string; secret: string }
export function runtimeFromEnv(env: NodeJS.ProcessEnv = process.env): RuntimeConfig | null {
  const url = (env.KIRO_RUNTIME_URL ?? '').trim().replace(/\/$/, '');
  const secret = (env.KIRO_RUNTIME_SECRET ?? '').trim();
  return url.startsWith('https://') && secret.length >= 32 ? { url, secret } : null;
}

const sign = (secret: string, ts: string, data: string): string => createHmac('sha256', secret).update(`${ts}.${data}`).digest('hex');
const jobKey = (caseId: string, k: SpecialistKey, attempt: number): string => createHash('sha256').update(`${caseId}:${k}:${attempt}`).digest('hex').slice(0, 40);
export const MAX_ATTEMPTS = 4;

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
export const DEFAULT_LIMITS: SpecialistLimits = { perHour: 30 };

/** Start the needed specialists once per case. Never throws: the engineer's talk does not depend on it. */
export async function startSpecialists(
  cases: CaseRepository, caseId: string, ov: FreeOverview, talk: EngineerTalk | null, lang: string,
  rt: RuntimeConfig | null = runtimeFromEnv(), limits: SpecialistLimits = DEFAULT_LIMITS,
): Promise<void> {
  try {
    if (!rt || !cases.countEvents || !cases.countEventsSince) return;
    // One run per case; a new attempt only for specialists that failed and only when nothing is pending (at most MAX_ATTEMPTS).
    const attempt = await cases.countEvents(caseId, 'specialist.requested');
    if (attempt >= MAX_ATTEMPTS) return;
    const brief = buildBrief(ov, talk, lang);
    let chosen = selectSpecialists(ov, brief);
    if (attempt > 0) {
      const prev = await pollSpecialists(cases, caseId, rt);
      if (!prev.length || prev.some((x) => x.state === 'queued' || x.state === 'running')) return;
      chosen = prev.filter((x) => x.state === 'failed').map((x) => x.specialist);
    }
    if (!chosen.length) return;
    if ((await cases.countEventsSince('specialist.requested', new Date(Date.now() - 3600_000))) >= limits.perHour) return;
    const jobs: Array<{ specialist: SpecialistKey; jobKey: string }> = [];
    for (const k of chosen) {
      const key = jobKey(caseId, k, attempt);
      const r = await call(rt, 'POST', '/jobs', { jobKey: key, specialist: k, lang, brief });
      if (r.status === 202 || r.status === 200) jobs.push({ specialist: k, jobKey: key });
    }
    if (jobs.length) await cases.appendEvent(caseId, 'specialist.requested', { jobs });
  } catch { /* the runtime is optional for the product */ }
}

/** Current state of the specialists of a case; fetches finished results from the runtime and stores them once. */
export async function pollSpecialists(cases: CaseRepository, caseId: string, rt: RuntimeConfig | null = runtimeFromEnv()): Promise<SpecialistStatus[]> {
  const agg = await cases.getCase(caseId);
  if (!agg) return [];
  const ev: CaseEvent[] = agg.events;
  // The latest request of each specialist counts; a retry carries only the specialists that failed before.
  const latest = new Map<SpecialistKey, { jobKey: string; at: number; idx: number }>();
  ev.forEach((e, idx) => {
    if (e.eventType !== 'specialist.requested') return;
    for (const j of ((e.payload as { jobs?: Array<{ specialist: SpecialistKey; jobKey: string }> }).jobs ?? [])) latest.set(j.specialist, { jobKey: j.jobKey, at: new Date(String(e.createdAt)).getTime(), idx });
  });
  if (!latest.size) return [];
  const order: SpecialistKey[] = ['moisture', 'energy', 'electrical'];
  const jobs = order.filter((k) => latest.has(k)).map((k) => ({ specialist: k, ...latest.get(k)! }));
  const out: SpecialistStatus[] = [];
  for (const j of jobs) {
    const old = Date.now() - j.at > 20 * 60_000;
    const after = ev.slice(j.idx + 1);
    const found = [...after].reverse().find((e) => e.eventType === 'specialist.finding' && (e.payload as { specialist?: string }).specialist === j.specialist);
    if (found) { const p = found.payload as { reason: string; result: { summary: string } }; out.push({ specialist: j.specialist, state: 'done', reason: p.reason, summary: p.result.summary }); continue; }
    if (after.some((e) => e.eventType === 'specialist.failed' && (e.payload as { specialist?: string }).specialist === j.specialist)) { out.push({ specialist: j.specialist, state: 'failed' }); continue; }
    let state: JobState = 'queued';
    let why = '';
    try {
      if (!rt) throw new Error('no runtime');
      const r = await call(rt, 'GET', `/jobs/${j.jobKey}`);
      if (r.status === 200 && r.json.state === 'done' && r.json.result) {
        const res = r.json.result as Record<string, unknown>;
        const reason = String(res.why_called ?? '').slice(0, 300); delete res.why_called;
        if (reason && typeof res.summary === 'string') {
          await cases.appendEvent(caseId, 'specialist.finding', { specialist: j.specialist, reason, result: res, run: { runner: 'kiro-runtime', agent: String(r.json.agent ?? ''), at: new Date().toISOString() } });
          out.push({ specialist: j.specialist, state: 'done', reason, summary: res.summary }); continue;
        }
        state = 'failed'; why = 'incomplete answer';
      } else if (r.status === 200 && (r.json.state === 'queued' || r.json.state === 'running')) state = r.json.state as JobState;
      else { state = 'failed'; why = r.status === 200 ? String(r.json.error ?? r.json.state ?? '').slice(0, 500) : `runtime HTTP ${r.status}`; }
    } catch { state = old ? 'failed' : 'queued'; }
    if (old && state !== 'failed' && state !== 'done') state = 'failed';
    if (state === 'failed') await cases.appendEvent(caseId, 'specialist.failed', { specialist: j.specialist, why });
    out.push({ specialist: j.specialist, state });
  }
  return out;
}
