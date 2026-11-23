import type { IncomingMessage } from 'node:http';
import { tokenOk } from '../inspection-case/auth';
import { sameOrigin } from '../inspection-case/demo';
import { actAsAccount } from '../storage/rls';
import type { AccountStore } from './neon';
import type { AuthProvider, SignedIn, UiLang } from './types';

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

/** Session (Neon Auth cookie) -> verified identity -> Account and its portfolios. */
export async function signedInFrom(req: IncomingMessage, auth: AuthRuntime, lang: UiLang = 'ru'): Promise<SignedIn | null> {
  const cookie = req.headers.cookie;
  if (!cookie) return null;
  const id = await auth.provider.getIdentity(cookie);
  if (!id || !id.emailVerified) return null;
  const s = await auth.accounts.ensureAccount(id, lang);
  return s.account.authUserId === id.authUserId ? s : null;
}

/**
 * Session -> Account -> Portfolios. The cookie is ignored for state-changing cross-site requests (CSRF), so such a
 * request has no user. Returns null when nothing identifies the caller.
 */
export async function resolvePrincipal(req: IncomingMessage, serverToken: string, auth: AuthRuntime | null): Promise<Principal | null> {
  const h = req.headers['x-case-token'];
  const token = (Array.isArray(h) ? h[0] : h)?.trim() || null;
  const admin = !!token && tokenOk(token, serverToken);
  let signedIn: SignedIn | null = null;
  if (auth && req.headers.cookie && (SAFE.has(req.method ?? 'GET') || sameOrigin(req))) signedIn = await signedInFrom(req, auth);
  const caseToken = admin ? null : token;
  if (!admin && !caseToken && !signedIn) return null;
  // K-018: the rest of this request's database work runs as this account under RLS (when DB_RLS=on).
  if (signedIn && !admin) actAsAccount(signedIn.account.id);
  return { admin, caseToken, signedIn };
}

/**
 * Portfolio -> Case. Rules:
 *  1. server token: allowed (server-side tools only);
 *  2. the case is in an account portfolio: only that account's session; a case token or knowing the UUID is not enough;
 *  3. the case is in a workspace portfolio: no access path yet (Agency Portal is roadmap, O11);
 *  4. legacy case without a portfolio entry: its own case token (K-004 … K-012b behaviour).
 * Callers answer 404 on false, so existence is not disclosed.
 */
export async function canAccessCase(
  who: Principal, caseId: string, cases: { verifyAccess(caseId: string, token: string): Promise<boolean> }, auth: AuthRuntime | null,
): Promise<boolean> {
  if (who.admin) return true;
  // Without sign-in no portfolio can exist (cases are put into portfolios only by signed-in users), and the
  // portfolio tables may not be migrated yet, so the owner lookup is skipped.
  const owner = auth ? await auth.accounts.ownerOfCase(caseId) : null;
  if (owner) return owner.ownerType === 'account' && !!who.signedIn && who.signedIn.account.id === owner.accountId;
  return !!who.caseToken && (await cases.verifyAccess(caseId, who.caseToken));
}

/** The portfolio a new case goes to: a named own portfolio, or the default personal one. Null = not the caller's. */
export function targetPortfolio(s: SignedIn, portfolioId: unknown): string | null {
  if (portfolioId === undefined || portfolioId === null || portfolioId === '') return s.portfolio.id;
  return s.portfolios.some((p) => p.id === portfolioId) ? String(portfolioId) : null;
}
