import type { IncomingMessage } from 'node:http';
import { tokenOk } from '../inspection-case/auth';
import { sameOrigin } from '../inspection-case/demo';
import type { AccountStore } from './neon';
import { readSessionCookie } from './session';
import type { AuthProvider, SignedIn } from './types';

/** Everything the server needs to authorize a signed-in user. Null = sign-in is not enabled here. */
export interface AuthRuntime {
  provider: AuthProvider;
  accounts: AccountStore;
  secureCookie: boolean;
}

/** Who is calling. A request may carry a header token (server or legacy case token) and/or a session cookie. */
export interface Principal {
  admin: boolean;
  caseToken: string | null;
  signedIn: SignedIn | null;
}

const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Session -> Account -> Portfolio. The cookie is ignored for state-changing cross-site requests (CSRF), so such a
 * request has no user. Returns null when nothing identifies the caller.
 */
export async function resolvePrincipal(req: IncomingMessage, serverToken: string, auth: AuthRuntime | null): Promise<Principal | null> {
  const h = req.headers['x-case-token'];
  const token = (Array.isArray(h) ? h[0] : h)?.trim() || null;
  const admin = !!token && tokenOk(token, serverToken);
  let signedIn: SignedIn | null = null;
  const cookie = auth ? readSessionCookie(req) : null;
  if (auth && cookie && (SAFE.has(req.method ?? 'GET') || sameOrigin(req))) signedIn = await auth.provider.getSession(cookie);
  const caseToken = admin ? null : token;
  if (!admin && !caseToken && !signedIn) return null;
  return { admin, caseToken, signedIn };
}

/**
 * Portfolio -> Case. Rules:
 *  1. server token: allowed;
 *  2. the case is in a portfolio: only its owner's session; a case token or knowing the UUID is not enough;
 *  3. legacy case without a portfolio entry: its own case token (K-004 … K-012b behaviour).
 * Callers answer 404 on false, so existence is not disclosed.
 */
export async function canAccessCase(
  who: Principal, caseId: string, cases: { verifyAccess(caseId: string, token: string): Promise<boolean> }, auth: AuthRuntime | null,
): Promise<boolean> {
  if (who.admin) return true;
  // Without sign-in no portfolio can exist (cases are put into portfolios only by signed-in users), and the
  // portfolio tables may not be migrated yet, so the owner lookup is skipped.
  const owner = auth ? await auth.accounts.ownerOfCase(caseId) : null;
  if (owner) return !!who.signedIn && who.signedIn.account.id === owner.accountId;
  return !!who.caseToken && (await cases.verifyAccess(caseId, who.caseToken));
}
