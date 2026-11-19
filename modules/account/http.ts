import type { IncomingMessage, ServerResponse } from 'node:http';
import { isLangCheckViolation, LANG_NOT_READY } from '../storage/lang-check';
import { clientAddress, clientKey, sameOrigin } from '../inspection-case/demo';
import type { AuthRuntime } from './access';
import { normalizeEmail } from './email-link';
import { clearSessionCookie, readSessionCookie, sessionCookie } from './session';
import { AuthRateLimitError, InvalidLinkError, type SignedIn, type UiLang } from './types';

export interface AccountHandlerDeps {
  /** null = sign-in not enabled here (503); the rest of the app keeps working. */
  auth: () => AuthRuntime | null;
  /** Server secret used only to derive pseudonymous client keys (HMAC); never sent anywhere. */
  serverSecret: () => string | undefined;
}

const MAX_BODY = 4 * 1024;
const LANGS: UiLang[] = ['ru', 'sr', 'en', 'he'];

function send(res: ServerResponse, status: number, body: unknown, extra: Record<string, string> = {}): void {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.setHeader('x-content-type-options', 'nosniff');
  res.setHeader('referrer-policy', 'no-referrer');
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
});

/**
 * /api/account — sign-in, session and the private portfolio. No technical token is ever accepted or returned here.
 *  POST  ?action=request         {email, lang?}  → 202 always the same (no account enumeration); 429 over the client limit
 *  POST  ?action=complete        {token, lang?}  → 200 + HttpOnly session cookie; the token comes from the link fragment
 *  GET   ?action=me                              → 200 profile | 401
 *  POST  ?action=signout                         → 200, session revoked, cookie cleared
 *  GET   ?action=portfolio                       → own entries only
 *  PATCH ?action=profile         {lang}
 *  GET   ?action=export                          → own account and portfolio data (JSON)
 *  POST  ?action=delete_request                  → 202, recorded for a manual, reviewed procedure (not executed automatically)
 */
export function createAccountHandler(deps: AccountHandlerDeps) {
  return async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
    try {
      const auth = deps.auth();
      const secret = deps.serverSecret();
      if (!auth || !secret) return send(res, 503, { error: 'sign_in_not_available' });
      const method = req.method ?? 'GET';
      const action = new URL(req.url ?? '/', 'https://local.invalid').searchParams.get('action');
      // CSRF: every state-changing call must come from this site.
      if (method !== 'GET' && !sameOrigin(req)) return send(res, 403, { error: 'cross_site_refused' });

      if (method === 'POST' && action === 'request') {
        const b = await readJson(req);
        let email: string;
        try { email = normalizeEmail(b.email); } catch { return send(res, 400, { error: 'email_invalid' }); }
        await auth.provider.requestSignIn(email, { clientKey: clientKey(clientAddress(req), secret), lang: lang(b.lang) });
        return send(res, 202, { status: 'sent' }); // identical for known, unknown and silently limited emails
      }
      if (method === 'POST' && action === 'complete') {
        const b = await readJson(req);
        const out = await auth.provider.completeSignIn(String(b.token ?? ''), lang(b.lang));
        return send(res, 200, publicAccount(out.signedIn), {
          'set-cookie': sessionCookie(out.sessionToken, (out.expiresAt.getTime() - Date.now()) / 1000, auth.secureCookie),
        });
      }

      const cookie = readSessionCookie(req);
      const me = cookie ? await auth.provider.getSession(cookie) : null;
      if (method === 'POST' && action === 'signout') {
        if (cookie) await auth.provider.signOut(cookie);
        return send(res, 200, { status: 'signed_out' }, { 'set-cookie': clearSessionCookie(auth.secureCookie) });
      }
      if (!me) return send(res, 401, { error: 'not_signed_in' });

      if (method === 'GET' && action === 'me') return send(res, 200, publicAccount(me));
      if (method === 'GET' && action === 'portfolio') return send(res, 200, { entries: await auth.accounts.listEntries(me.portfolio.id) });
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
          entries: await auth.accounts.listEntries(me.portfolio.id),
          note: 'Case contents (observations, photos, questions, reports) are available through the case pages of each entry.',
        }, { 'content-disposition': 'attachment; filename="your-little-engineer-account.json"' });
      }
      if (method === 'POST' && action === 'delete_request') {
        const r = await auth.accounts.requestDeletion(me.account.id);
        return send(res, 202, { ...r, note: 'Recorded. Deletion is carried out by a reviewed procedure; it is not automatic yet.' });
      }
      return send(res, 405, { error: 'Method or action not allowed' });
    } catch (e) {
      if (e instanceof InvalidLinkError) return send(res, 400, { error: 'link_invalid_or_expired' });
      if (e instanceof AuthRateLimitError) { res.setHeader('retry-after', '3600'); return send(res, 429, { error: 'too_many_requests' }); }
      if (e instanceof TypeError) return send(res, 400, { error: 'bad_request' });
      if (isLangCheckViolation(e)) return send(res, 503, LANG_NOT_READY);
      if (e instanceof Error && e.name === 'EndpointBlockedError') return send(res, 503, { error: 'sign_in_not_available' });
      console.error('account api error:', e instanceof Error ? e.name : 'unknown'); // never the email, token or body
      return send(res, 500, { error: 'Internal error' });
    }
  };
}
