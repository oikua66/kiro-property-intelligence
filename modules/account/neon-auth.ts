/**
 * Neon Auth (Managed Better Auth) email OTP — server-side adapter for Vercel Node functions (no Next.js).
 * Reference (read only): CheckOpp Core `lib/server/auth.ts`, `app/api/auth/[...path]/route.ts`, ADR-0002 — there the
 * Next.js handler of `@neon/auth` proxies the same Better Auth endpoints. Here the same endpoints are called directly:
 *   POST {base}/email-otp/send-verification-otp  {email, type:'sign-in'}   Neon generates and e-mails a 6-digit code
 *   POST {base}/sign-in/email-otp                 {email, otp}              Neon checks it, returns user + session cookies
 *   GET  {base}/get-session                       (session cookies)         Neon returns the session user
 *   POST {base}/sign-out                          (session cookies)
 * The app never sees a code it did not receive from the user, never stores or logs one, and keeps no own session:
 * Neon's session cookies are passed to the browser (first-party, Domain removed) and passed back to Neon to resolve.
 * Verified offline against a fake of these endpoints (tests); live behaviour on the development branch is not yet checked.
 */
import { createHash } from 'node:crypto';
import {
  AuthRateLimitError, AuthUnavailableError, ExpiredCodeError, InvalidCodeError, TooManyAttemptsError,
  type AuthProvider, type RequestContext, type VerifiedIdentity,
} from './types';

export interface NeonAuthOptions {
  /** NEON_AUTH_BASE_URL: branch auth URL, including its path */
  baseUrl: string;
  /** APP_BASE_URL origin: sent as Origin, must be a trusted domain of the branch */
  appOrigin: string;
  /** true on https; false only for a localhost dev server */
  secureCookie: boolean;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  /** codes per e-mail and per client within the window (in-process guard on top of Neon's own limits) */
  sendLimit?: { perEmail: number; perClient: number; windowMs: number };
  /** how long a resolved session is cached in this process */
  sessionCacheMs?: number;
  now?: () => number;
}

/** Cookie names of Better Auth / Neon Auth sessions; only these are forwarded to Neon. */
const AUTH_COOKIE = /(^|[._-])(session_token|session_data|dont_remember)$|^(__Secure-|__Host-)?(neon-auth|better-auth)\./i;

export function authCookiesOf(cookieHeader: string): string {
  return cookieHeader.split(';').map((p) => p.trim()).filter((p) => {
    const i = p.indexOf('=');
    return i > 0 && AUTH_COOKIE.test(p.slice(0, i));
  }).join('; ');
}

/**
 * The cookie header sent to Neon. On local http the browser keeps the cookie without its `__Secure-` prefix
 * (see firstParty); Neon only reads the prefixed name (observed live 2026-11-21), so the prefix is restored here.
 */
export function neonCookieHeader(cookieHeader: string): string {
  return authCookiesOf(cookieHeader).split('; ').filter(Boolean)
    .map((p) => (/^(neon-auth|better-auth)\./i.test(p) ? '__Secure-' + p : p)).join('; ');
}

/** Makes a provider Set-Cookie first-party: no Domain, Path=/, Secure kept only on https. */
export function firstParty(setCookie: string, secure: boolean): string {
  const parts = setCookie.split(';').map((p) => p.trim()).filter(Boolean);
  const [nameValue, ...attrs] = parts;
  // Neon sends SameSite=None; Partitioned (cross-site). On our own domain the cookie is first-party: SameSite=Lax.
  const kept = attrs.filter((a) => !/^(domain|path|samesite)=/i.test(a) && !/^partitioned$/i.test(a) && !(!secure && /^secure$/i.test(a)));
  let nv = nameValue;
  if (!secure) nv = nv.replace(/^__(Secure|Host)-/, ''); // local http only: browsers refuse prefixed cookies without Secure
  return [nv, 'Path=/', ...kept, 'SameSite=Lax'].join('; ');
}

const sha = (s: string) => createHash('sha256').update(s).digest('hex');

export class NeonAuthOtpProvider implements AuthProvider {
  readonly name = 'neon-auth-email-otp';
  private readonly base: string;
  private readonly fetchImpl: typeof fetch;
  private readonly sent = new Map<string, number[]>();
  private readonly cache = new Map<string, { identity: VerifiedIdentity; until: number }>();

  constructor(private readonly o: NeonAuthOptions) {
    this.base = o.baseUrl.replace(/\/+$/, '');
    this.fetchImpl = o.fetchImpl ?? fetch;
  }

  private now(): number { return this.o.now?.() ?? Date.now(); }

  private async call(method: 'GET' | 'POST', path: string, body?: unknown, cookie?: string): Promise<Response> {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), this.o.timeoutMs ?? 10_000);
    try {
      const headers: Record<string, string> = { origin: this.o.appOrigin, accept: 'application/json' };
      if (body !== undefined) headers['content-type'] = 'application/json';
      if (cookie) headers.cookie = cookie;
      return await this.fetchImpl(this.base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: ctl.signal, redirect: 'manual' });
    } catch {
      throw new AuthUnavailableError('auth service unavailable');
    } finally {
      clearTimeout(t);
    }
  }

  private guard(key: string, limit: number, windowMs: number): boolean {
    const now = this.now();
    const list = (this.sent.get(key) ?? []).filter((x) => x > now - windowMs);
    if (list.length >= limit) { this.sent.set(key, list); return false; }
    list.push(now); this.sent.set(key, list);
    return true;
  }

  async sendCode(email: string, ctx: RequestContext): Promise<void> {
    const lim = this.o.sendLimit ?? { perEmail: 5, perClient: 20, windowMs: 60 * 60 * 1000 };
    if (!this.guard('c:' + ctx.clientKey, lim.perClient, lim.windowMs)) throw new AuthRateLimitError('too many codes requested');
    // Over the per-email limit the request is not forwarded, but the answer is the same (no enumeration).
    if (!this.guard('e:' + sha(email), lim.perEmail, lim.windowMs)) return;
    const r = await this.call('POST', '/email-otp/send-verification-otp', { email, type: 'sign-in' });
    if (r.status === 429) throw new AuthRateLimitError('auth service rate limit');
    if (r.status >= 500) throw new AuthUnavailableError('auth service error');
    if (r.status === 403) {
      // A configuration fault (this app's origin is not a trusted domain of the branch) is not about the address:
      // say "unavailable" instead of pretending a code was sent. The log line carries no e-mail and no content.
      const c = String(((await r.json().catch(() => null)) as any)?.code ?? '');
      if (/ORIGIN/.test(c)) { console.error('neon auth: app origin is not trusted by the auth branch'); throw new AuthUnavailableError('origin not trusted'); }
    }
    // other 4xx for an unknown or blocked address is not reported to the caller (no enumeration).
  }

  async verifyCode(email: string, code: string): Promise<{ identity: VerifiedIdentity; setCookies: string[] }> {
    if (!/^\d{6}$/.test(code)) throw new InvalidCodeError('code must be 6 digits');
    const r = await this.call('POST', '/sign-in/email-otp', { email, otp: code });
    if (r.status === 429) throw new TooManyAttemptsError('too many attempts');
    if (r.status >= 500) throw new AuthUnavailableError('auth service error');
    let j: any = null;
    try { j = await r.json(); } catch { /* empty */ }
    if (!r.ok) {
      const c = String(j?.code ?? j?.error ?? j?.message ?? '').toUpperCase();
      if (/EXPIRED/.test(c)) throw new ExpiredCodeError('code expired');
      if (/TOO_MANY|ATTEMPT/.test(c)) throw new TooManyAttemptsError('too many attempts');
      throw new InvalidCodeError('invalid code');
    }
    const u = j?.user;
    if (!u?.id || !u?.email) throw new AuthUnavailableError('auth service answer without user');
    const raw = typeof (r.headers as any).getSetCookie === 'function' ? (r.headers as any).getSetCookie() as string[] : [r.headers.get('set-cookie') ?? ''].filter(Boolean);
    const setCookies = raw.filter((c) => AUTH_COOKIE.test(c.split('=')[0].trim())).map((c) => firstParty(c, this.o.secureCookie));
    if (!setCookies.length) throw new AuthUnavailableError('auth service answer without session cookie');
    return { identity: { authUserId: String(u.id), email: String(u.email).toLowerCase(), emailVerified: u.emailVerified !== false }, setCookies };
  }

  async getIdentity(cookieHeader: string): Promise<VerifiedIdentity | null> {
    const cookie = neonCookieHeader(cookieHeader);
    if (!cookie) return null;
    const key = sha(cookie);
    const hit = this.cache.get(key);
    if (hit && hit.until > this.now()) return hit.identity;
    const r = await this.call('GET', '/get-session', undefined, cookie);
    if (r.status >= 500) throw new AuthUnavailableError('auth service error');
    if (!r.ok) return null;
    let j: any = null;
    try { j = await r.json(); } catch { return null; }
    const u = j?.user;
    if (!u?.id || !u?.email || !j?.session) return null;
    if (j.session.expiresAt && new Date(j.session.expiresAt).getTime() <= this.now()) return null;
    const identity = { authUserId: String(u.id), email: String(u.email).toLowerCase(), emailVerified: u.emailVerified !== false };
    if (this.cache.size > 1000) this.cache.clear();
    this.cache.set(key, { identity, until: this.now() + (this.o.sessionCacheMs ?? 30_000) });
    return identity;
  }

  async signOut(cookieHeader: string): Promise<string[]> {
    const cookie = authCookiesOf(cookieHeader);
    this.cache.delete(sha(neonCookieHeader(cookieHeader)));
    if (cookie) await this.call('POST', '/sign-out', {}, neonCookieHeader(cookieHeader)).catch(() => undefined);
    return cookie.split('; ').filter(Boolean).map((p) => {
      const name = p.slice(0, p.indexOf('='));
      return `${name}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${this.o.secureCookie ? '; Secure' : ''}`;
    });
  }
}
