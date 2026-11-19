import { createHash, randomBytes } from 'node:crypto';
import type { NeonAccountRepository } from './neon';
import {
  DEFAULT_AUTH_LIMITS, InvalidLinkError, type AuthLimits, type AuthMailer, type AuthProvider, type RequestContext, type SignedIn, type UiLang,
} from './types';

/** sha256 hex; only hashes of link and session tokens are stored (same scheme as case access tokens). */
export const hashToken = (t: string): string => createHash('sha256').update(t).digest('hex');
const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/; // 32 random bytes, base64url

export function normalizeEmail(raw: unknown): string {
  if (typeof raw !== 'string') throw new TypeError('email must be a string');
  const e = raw.trim().toLowerCase();
  if (e.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw new TypeError('email is not valid');
  return e;
}

/**
 * Built-in passwordless provider (K-016): a single-use sign-in link by email. No passwords are stored.
 * Registration = first successful sign-in; it also verifies the email. Recovery = request a new link.
 * Used for tests and local development; the production provider is an owner decision (O1, recommendation: Neon Auth).
 */
export class EmailLinkAuthProvider implements AuthProvider {
  readonly name = 'email-link';
  private readonly limits: AuthLimits;
  constructor(
    private readonly repo: NeonAccountRepository,
    private readonly mailer: AuthMailer,
    private readonly opts: { baseUrl: string; limits?: Partial<AuthLimits>; now?: () => Date; log?: (msg: string) => void },
  ) {
    this.limits = { ...DEFAULT_AUTH_LIMITS, ...(opts.limits ?? {}) };
  }

  get sessionTtlMs(): number { return this.limits.sessionTtlMs; }
  private now(): Date { return this.opts.now?.() ?? new Date(); }

  async requestSignIn(rawEmail: string, ctx: RequestContext): Promise<void> {
    const email = normalizeEmail(rawEmail);
    const token = randomBytes(32).toString('base64url');
    const now = this.now();
    const issued = await this.repo.issueLinkToken({
      email, tokenHash: hashToken(token), clientKey: ctx.clientKey, expiresAt: new Date(now.getTime() + this.limits.linkTtlMs), limits: this.limits, now,
    });
    if (!issued) return; // per-email limit: answer as usual, send nothing
    // The token travels in the fragment: browsers never send it to a server, so it stays out of logs and Referer.
    const link = `${this.opts.baseUrl.replace(/\/+$/, '')}/#signin=${token}`;
    try {
      await this.mailer.sendSignInLink(email, link, ctx.lang ?? 'ru');
    } catch (e) {
      (this.opts.log ?? console.error)(`sign-in mail failed: ${e instanceof Error ? e.name : 'unknown'}`); // no address, no link
    }
  }

  async completeSignIn(token: string, lang: UiLang = 'ru'): Promise<{ sessionToken: string; expiresAt: Date; signedIn: SignedIn }> {
    if (typeof token !== 'string' || !TOKEN_RE.test(token)) throw new InvalidLinkError('link is invalid or expired');
    const now = this.now();
    const email = await this.repo.consumeLinkToken(hashToken(token), now);
    if (!email) throw new InvalidLinkError('link is invalid or expired');
    const { account, portfolio } = await this.repo.ensureAccount(email, lang, now);
    // A new random session id on every sign-in (no session fixation).
    const sessionToken = randomBytes(32).toString('base64url');
    const expiresAt = new Date(now.getTime() + this.limits.sessionTtlMs);
    const sessionId = await this.repo.createSession(account.id, hashToken(sessionToken), expiresAt);
    return { sessionToken, expiresAt, signedIn: { account, portfolio, sessionId } };
  }

  async getSession(sessionToken: string): Promise<SignedIn | null> {
    if (typeof sessionToken !== 'string' || !TOKEN_RE.test(sessionToken)) return null;
    return this.repo.getSession(hashToken(sessionToken), this.now());
  }

  async signOut(sessionToken: string): Promise<void> {
    if (typeof sessionToken !== 'string' || !TOKEN_RE.test(sessionToken)) return;
    await this.repo.revokeSession(hashToken(sessionToken), this.now());
  }
}
