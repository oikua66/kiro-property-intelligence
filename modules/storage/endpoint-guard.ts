import type { Pool } from 'pg';

/**
 * Neon endpoint guard. Each environment may write only to its own Neon branch (v0.3 rev2 R3: Development and
 * Production are separate; owner authorized Production on 2026-11-22). Two independent checks:
 *   1. static: the endpoint parsed from the connection URL must be the one of this environment and not denied;
 *   2. runtime: the endpoint and branch the server itself reports (neon.endpoint_id / neon.branch_id) must match,
 *      verified before the first query.
 * The environment is Production only on Vercel Production (VERCEL_ENV=production) or for an owner-authorized script
 * (YLE_DB_TARGET=production). Everywhere else (Preview, local, tests) the production endpoint stays refused, and in
 * Production the development endpoint is refused. NEON_ALLOWED_ENDPOINT can only narrow the list.
 */
export const BRANCHES = {
  development: { endpoint: 'ep-wispy-shadow-baejj19w', branch: 'br-soft-sky-ba6k5qgk' },
  production: { endpoint: 'ep-damp-thunder-bafjcqqo', branch: 'br-dawn-rain-baxex8ar' },
} as const;
export type DbTarget = keyof typeof BRANCHES;
export const APPROVED_ENDPOINTS: readonly string[] = [BRANCHES.development.endpoint]; // default (non-production) environment
export const DENIED_ENDPOINTS: readonly string[] = [BRANCHES.production.endpoint];   // refused outside Production
export const APPROVED_PROJECT = 'wandering-tree-59013315';
export const APPROVED_BRANCH = BRANCHES.development.branch;

export function dbTarget(env: NodeJS.ProcessEnv = process.env): DbTarget {
  return (env.VERCEL_ENV ?? '').trim() === 'production' || (env.YLE_DB_TARGET ?? '').trim() === 'production' ? 'production' : 'development';
}

export class EndpointBlockedError extends Error {
  constructor(message = 'Database endpoint is not allowed in this environment') {
    super(message);
    this.name = 'EndpointBlockedError';
  }
}

export interface EndpointPolicy {
  allowed: readonly string[];
  denied: readonly string[];
  project: string;
  branch: string;
}

export function defaultPolicy(env: NodeJS.ProcessEnv = process.env): EndpointPolicy {
  const t = dbTarget(env), other: DbTarget = t === 'production' ? 'development' : 'production';
  let allowed: readonly string[] = [BRANCHES[t].endpoint];
  const narrow = env.NEON_ALLOWED_ENDPOINT?.trim().toLowerCase();
  if (narrow) {
    // Narrowing only: a value outside this environment's list blocks everything instead of widening access.
    allowed = allowed.includes(narrow) ? [narrow] : [];
  }
  return { allowed, denied: [BRANCHES[other].endpoint], project: APPROVED_PROJECT, branch: BRANCHES[t].branch };
}

/** Endpoint id from a Neon connection URL, or null if the host is not a Neon host. */
export function endpointIdOf(connectionString: string): string | null {
  let host: string;
  try {
    host = new URL(connectionString).hostname.toLowerCase();
  } catch {
    return null;
  }
  const labels = host.split('.');
  // ep-xxx[-pooler].<region>.<provider>.neon.tech — anything else (lookalike hosts, proxies) is not trusted
  if (!host.endsWith('.neon.tech') || labels.length < 4) return null;
  const first = labels[0];
  const id = first.replace(/-pooler$/, '');
  return /^ep-[a-z0-9-]+$/.test(id) ? id : null;
}

export function assertAllowedEndpoint(connectionString: string | undefined, policy: EndpointPolicy = defaultPolicy()): string {
  if (!connectionString) throw new EndpointBlockedError('Database connection is not configured');
  const id = endpointIdOf(connectionString);
  if (!id) throw new EndpointBlockedError('Database host is not a recognised Neon endpoint');
  if (policy.denied.includes(id)) throw new EndpointBlockedError('Database endpoint of another environment is blocked');
  if (!policy.allowed.includes(id)) throw new EndpointBlockedError('Database endpoint is not on the approved list');
  return id;
}

/**
 * Wraps a pool so that the first query/connect first asks the server which endpoint it really is.
 * A mismatch blocks every operation, permanently, before any write can happen.
 */
export function guardPool(inner: Pool, expectedEndpoint: string, policy: EndpointPolicy = defaultPolicy()): Pool {
  let verified: Promise<void> | undefined;
  const verify = (): Promise<void> => {
    verified ??= (async () => {
      const r = await inner.query(
        "select current_setting('neon.endpoint_id', true) as ep, current_setting('neon.project_id', true) as project, current_setting('neon.branch_id', true) as branch",
      );
      const ep = String(r.rows[0]?.ep ?? '').toLowerCase();
      const project = String(r.rows[0]?.project ?? '');
      const branch = String(r.rows[0]?.branch ?? '');
      if (!ep || policy.denied.includes(ep)) throw new EndpointBlockedError('Production database endpoint is blocked');
      if (ep !== expectedEndpoint || !policy.allowed.includes(ep)) throw new EndpointBlockedError('Connected endpoint differs from the approved one');
      if (project !== policy.project) throw new EndpointBlockedError('Connected project differs from the approved one');
      if (branch !== policy.branch) throw new EndpointBlockedError('Connected branch differs from the approved one');
    })();
    return verified;
  };
  const guarded = {
    async query(...args: unknown[]) {
      await verify();
      return (inner.query as (...a: unknown[]) => unknown)(...args);
    },
    async connect() {
      await verify();
      return inner.connect();
    },
    end: () => inner.end(),
  };
  return guarded as unknown as Pool;
}
