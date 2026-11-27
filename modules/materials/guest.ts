/**
 * K-020 stage A (owner decision 2026-11-23): open access. A guest starts a research without e-mail; the new case has no
 * portfolio entry and is reached only with its own access token (the existing legacy case model). Limits protect the
 * AI budget and the service: they are checked BEFORE any AI call. Env values can only lower the defaults.
 */
export interface GuestLimits {
  /** new guest cases per client (pseudonymous HMAC key, no raw IP) per window */
  perClient: number;
  /** new guest cases in total per window */
  global: number;
  windowMs: number;
  /** AI analyses without an account (guests) in total per window, including requests that create no case */
  aiPerHour: number;
  /** analyses (new + repeated) per guest case */
  analysesPerCase: number;
  /** AI report drafts per guest case */
  draftsPerCase: number;
}
export interface GuestPolicy { enabled: boolean; limits: GuestLimits }

// K-036 (owner decision for the Kiroween period): no limit of new guest inspections per address. The other limits stay;
// GUEST_CASES_PER_CLIENT_PER_HOUR can set one again later (limits and commercial terms after the contest: separate decision).
export const DEFAULT_GUEST_LIMITS: GuestLimits = { perClient: Number.POSITIVE_INFINITY, global: 60, windowMs: 60 * 60 * 1000, aiPerHour: 120, analysesPerCase: 6, draftsPerCase: 5 };

export function guestPolicy(env: NodeJS.ProcessEnv = process.env): GuestPolicy {
  const lower = (v: string | undefined, max: number) => { const n = Number(v); return v !== undefined && v !== '' && Number.isInteger(n) && n >= 0 && n < max ? n : max; };
  const d = DEFAULT_GUEST_LIMITS;
  return {
    enabled: (env.GUEST_ACCESS ?? '').trim().toLowerCase() !== 'off',
    limits: {
      perClient: lower(env.GUEST_CASES_PER_CLIENT_PER_HOUR, d.perClient),
      global: lower(env.GUEST_CASES_PER_HOUR, d.global),
      windowMs: d.windowMs,
      aiPerHour: lower(env.GUEST_AI_PER_HOUR, d.aiPerHour),
      analysesPerCase: lower(env.GUEST_ANALYSES_PER_CASE, d.analysesPerCase),
      draftsPerCase: lower(env.GUEST_AI_DRAFTS_PER_CASE, d.draftsPerCase),
    },
  };
}
