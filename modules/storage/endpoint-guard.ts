import type { Pool } from 'pg';

/**
 * Neon endpoint guard. Writes are possible only to the approved development endpoint.
 * Two independent checks:
 *   1. static: the endpoint parsed from the connection URL must be allowed and not denied (before any network call);
 *   2. runtime: the endpoint the server itself reports (neon.endpoint_id) must match, verified before the first query.
 * An environment variable can only NARROW the policy, never widen it. Changing the policy needs a code change.
 */
export const APPROVED_ENDPOINTS: readonly string[] = ['ep-wispy-shadow-baejj19w']; // Neon branch "development"
export const DENIED_ENDPOINTS: readonly string[] = ['ep-damp-thunder-bafjcqqo']; // production: always refused
export const APPROVED_PROJECT = 'wandering-tree-59013315';
export const APPROVED_BRANCH = 'br-soft-sky-ba6k5qgk'; // Neon branch "development"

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
  let allowed = APPROVED_ENDPOINTS;
  const narrow = env.NEON_ALLOWED_ENDPOINT?.trim().toLowerCase();
  if (narrow) {
    // Narrowing only: a value outside the built-in list blocks everything instead of widening access.
    allowed = APPROVED_ENDPOINTS.includes(narrow) ? [narrow] : [];
  }
  return { allowed, denied: DENIED_ENDPOINTS, project: APPROVED_PROJECT, branch: APPROVED_BRANCH };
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
  if (policy.denied.includes(id)) throw new EndpointBlockedError('Production database endpoint is blocked');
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
