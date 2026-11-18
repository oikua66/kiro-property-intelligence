import { createHmac } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import type { DemoLimits } from './types';

/**
 * K-012b public demo policy. A visitor can create a case ONLY from a prepared fictional fixture, without any
 * server token. The server token never reaches the browser; the visitor gets the new case's own access token.
 */
export interface DemoPolicy {
  enabled: boolean;
  reason?: string;
  limits: DemoLimits;
}

export const DEFAULT_DEMO_LIMITS: DemoLimits = { perClient: 5, global: 60, windowMs: 60 * 60 * 1000 };

/**
 * On by default outside Vercel Production; off in Production unless DEMO_CASES_ENABLED=true.
 * DEMO_CASES_ENABLED=false always turns it off. Limits can only be lowered by env, never raised above the defaults.
 */
export function demoPolicy(env: NodeJS.ProcessEnv = process.env): DemoPolicy {
  const flag = (env.DEMO_CASES_ENABLED ?? '').trim().toLowerCase();
  const prod = env.VERCEL_ENV === 'production';
  const lower = (v: string | undefined, max: number) => { const n = Number(v); return Number.isInteger(n) && n >= 0 && n < max ? n : max; };
  const limits: DemoLimits = {
    perClient: lower(env.DEMO_CASES_PER_CLIENT_PER_HOUR, DEFAULT_DEMO_LIMITS.perClient),
    global: lower(env.DEMO_CASES_PER_HOUR, DEFAULT_DEMO_LIMITS.global),
    windowMs: DEFAULT_DEMO_LIMITS.windowMs,
  };
  if (flag === 'false') return { enabled: false, reason: 'demo disabled by configuration', limits };
  if (prod && flag !== 'true') return { enabled: false, reason: 'demo is disabled in production', limits };
  return { enabled: true, limits };
}

/** Client address as seen by the platform. On Vercel the edge sets x-real-ip / x-forwarded-for. */
export function clientAddress(req: IncomingMessage): string {
  const h = (n: string) => { const v = req.headers[n]; return (Array.isArray(v) ? v[0] : v)?.trim(); };
  return h('x-real-ip') || h('x-forwarded-for')?.split(',')[0].trim() || req.socket.remoteAddress || 'unknown';
}

/** Pseudonymous client key (no raw IP is stored): HMAC with the server secret, first 16 hex chars. */
export function clientKey(address: string, serverSecret: string): string {
  return createHmac('sha256', serverSecret).update(`demo-client:${address}`).digest('hex').slice(0, 16);
}

/** A browser request from another site is refused. Requests without an Origin header (curl, same-origin GET) pass. */
export function sameOrigin(req: IncomingMessage): boolean {
  const origin = req.headers.origin;
  if (!origin) return true;
  const host = (req.headers['x-forwarded-host'] as string | undefined) ?? req.headers.host;
  try { return !!host && new URL(origin).host === host; } catch { return false; }
}
