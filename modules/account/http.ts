import { actAsAccount, rlsRequestScope } from '../storage/rls';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { isLangCheckViolation, LANG_NOT_READY } from '../storage/lang-check';
import { clientAddress, clientKey, sameOrigin } from '../inspection-case/demo';
import { signedInFrom, type AuthRuntime } from './access';
import { MAX_PORTFOLIO_NAME } from './neon';
import {
  AuthRateLimitError, AuthUnavailableError, ExpiredCodeError, InvalidCodeError, TooManyAttemptsError, type SignedIn, type UiLang,
} from './types';

export interface AccountHandlerDeps {
  /** null = sign-in not enabled here (503); the rest of the app keeps working. */
  auth: () => AuthRuntime | null;
  /** Server secret used only to derive pseudonymous client keys (HMAC); never sent anywhere. */
  serverSecret: () => string | undefined;
}

const MAX_BODY = 4 * 1024;
const LANGS: UiLang[] = ['ru', 'sr', 'en', 'he'];
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,63}$/;

export function normalizeEmail(v: unknown): string {
  const e = typeof v === 'string' ? v.trim().toLowerCase() : '';
  if (!EMAIL.test(e) || e.length > 254) throw new TypeError('email invalid');
  return e;
}

function send(res: ServerResponse, status: number, body: unknown, cookies: string[] = [], extra: Record<string, string> = {}): void {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.setHeader('x-content-type-options', 'nosniff');
  res.setHeader('referrer-policy', 'no-referrer');
  if (cookies.length) res.setHeader('set-cookie', cookies);
  for (const [k, v] of Object.entries(extra)) res.setHeader(k, v);
  res.end(JSON.stringify(body));
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const ch of req) {
    size += (ch as Buffer).length;
    if (size > MAX_BODY) throw new TypeError('body too large');
    chunks.push(ch as Buffer);
  }
  if (!size) return {};
  try {
    const v = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error();
    return v as Record<string, unknown>;
  } catch { throw new TypeError('body must be a JSON object'); }
}

const lang = (v: unknown): UiLang => (LANGS.includes(v as UiLang) ? (v as UiLang) : 'ru');
const publicAccount = (s: SignedIn) => ({
  account: { email: s.account.email, lang: s.account.lang, emailVerified: !!s.account.emailVerifiedAt, createdAt: s.account.createdAt },
  portfolio: { id: s.portfolio.id, createdAt: s.portfolio.createdAt },
  portfolios: s.portfolios.map((p) => ({ id: p.id, name: p.name, isDefault: p.isDefault, createdAt: p.createdAt })),
});

/**
 * /api/account — sign-in by e-mail code (Neon Auth email OTP), the session and the private portfolios.
 * No technical token is accepted or returned; no code is stored or logged here.
 *  POST  ?action=send_code       {email}         → 202 always the same (no account enumeration); 429 over the limit
 *  POST  ?action=verify_code     {email, code, lang?} → 200 + Neon Auth session cookies | 400 code_invalid | 400 code_expired | 429 too_many_attempts
 *  GET   ?action=me                              → 200 profile | 401
 *  POST  ?action=signout                         → 200, session ended, cookies cleared
 *  GET   ?action=portfolio                       → own entries of all own portfolios
 *  POST  ?action=portfolio_create {name}         → 201 new own portfolio
 *  PATCH ?action=profile         {lang}
 *  GET   ?action=export                          → own account and portfolio data (JSON)
 *  POST  ?action=delete_request                  → 202, recorded for a manual, reviewed procedure (not executed automatically)
 */
export function createAccountHandler(deps: AccountHandlerDeps) {
  return rlsRequestScope(async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
    try {
      const auth = deps.auth();
      const secret = deps.serverSecret();
      if (!auth || !secret) return send(res, 503, { error: 'sign_in_not_available' });
      const method = req.method ?? 'GET';
      const action = new URL(req.url ?? '/', 'https://local.invalid').searchParams.get('action');
      // CSRF: every state-changing call must come from this site.
      if (method !== 'GET' && !sameOrigin(req)) return send(res, 403, { error: 'cross_site_refused' });

      if (method === 'POST' && action === 'send_code') {
        const b = await readJson(req);
        let email: string;
        try { email = normalizeEmail(b.email); } catch { return send(res, 400, { error: 'email_invalid' }); }
        await auth.provider.sendCode(email, { clientKey: clientKey(clientAddress(req), secret), lang: lang(b.lang) });
        return send(res, 202, { status: 'sent' });
      }
      if (method === 'POST' && action === 'verify_code') {
        const b = await readJson(req);
        let email: string;
        try { email = normalizeEmail(b.email); } catch { return send(res, 400, { error: 'email_invalid' }); }
        const code = String(b.code ?? '').replace(/\s+/g, '');
        const out = await auth.provider.verifyCode(email, code);
        if (!out.identity.emailVerified) return send(res, 400, { error: 'code_invalid' });
        const s = await auth.accounts.ensureAccount(out.identity, lang(b.lang));
        return send(res, 200, publicAccount(s), out.setCookies);
      }

      const me = await signedInFrom(req, auth);
      if (method === 'POST' && action === 'signout') {
        const cleared = await auth.provider.signOut(req.headers.cookie ?? '');
        return send(res, 200, { status: 'signed_out' }, cleared);
      }
      if (!me) return send(res, 401, { error: 'not_signed_in' });
      actAsAccount(me.account.id); // K-018: account data below is read and written under RLS (DB_RLS=on)

      if (method === 'GET' && action === 'me') return send(res, 200, publicAccount(me));
      if (method === 'GET' && action === 'portfolio') return send(res, 200, { entries: await auth.accounts.listEntries(me.account.id), portfolios: publicAccount(me).portfolios });
      if (method === 'POST' && action === 'portfolio_create') {
        const b = await readJson(req);
        const name = typeof b.name === 'string' ? b.name.trim() : '';
        if (!name || name.length > MAX_PORTFOLIO_NAME) return send(res, 400, { error: 'name_invalid' });
        try {
          const p = await auth.accounts.createPortfolio(me.account.id, name);
          return send(res, 201, { id: p.id, name: p.name, isDefault: p.isDefault, createdAt: p.createdAt });
        } catch (e) { if (e instanceof RangeError) return send(res, 409, { error: 'too_many_portfolios' }); throw e; }
      }
      if (method === 'PATCH' && action === 'profile') {
        const b = await readJson(req);
        if (!LANGS.includes(b.lang as UiLang)) return send(res, 400, { error: 'lang must be ru, sr, en or he' });
        const a = await auth.accounts.setLang(me.account.id, b.lang as UiLang);
        return send(res, 200, publicAccount({ ...me, account: a }));
      }
      if (method === 'GET' && action === 'export') {
        return send(res, 200, {
          exportedAt: new Date().toISOString(),
          ...publicAccount(me),
          entries: await auth.accounts.listEntries(me.account.id),
          note: 'Case contents (observations, photos, questions, reports) are available through the case pages of each entry.',
        }, [], { 'content-disposition': 'attachment; filename="your-little-engineer-account.json"' });
      }
      if (method === 'POST' && action === 'delete_request') {
        const r = await auth.accounts.requestDeletion(me.account.id);
        return send(res, 202, { ...r, note: 'Recorded. Deletion is carried out by a reviewed procedure; it is not automatic yet.' });
      }
      return send(res, 405, { error: 'Method or action not allowed' });
    } catch (e) {
      if (e instanceof ExpiredCodeError) return send(res, 400, { error: 'code_expired' });
      if (e instanceof InvalidCodeError) return send(res, 400, { error: 'code_invalid' });
      if (e instanceof TooManyAttemptsError) return send(res, 429, { error: 'too_many_attempts' });
      if (e instanceof AuthRateLimitError) { res.setHeader('retry-after', '600'); return send(res, 429, { error: 'too_many_requests' }); }
      if (e instanceof AuthUnavailableError) return send(res, 503, { error: 'auth_unavailable' });
      if (e instanceof TypeError) return send(res, 400, { error: 'bad_request' });
      if (isLangCheckViolation(e)) return send(res, 503, LANG_NOT_READY);
      if (e instanceof Error && e.name === 'EndpointBlockedError') return send(res, 503, { error: 'sign_in_not_available' });
      console.error('account api error:', e instanceof Error ? e.name : 'unknown'); // never the email, code or body
      return send(res, 500, { error: 'Internal error' });
    }
  });
}
