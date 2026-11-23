// Test double of the Neon Auth (Better Auth) email-OTP endpoints the app calls. Offline only.
// It plays Neon's part: generates and "delivers" 6-digit codes (to `inbox`, the test's mailbox), expires them,
// limits attempts, and keeps sessions. The app under test never sees `inbox`.
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { randomBytes, randomInt } from 'node:crypto';

export interface FakeNeonAuth {
  url: string;
  inbox: Map<string, string>;           // email -> last code (the user's mailbox)
  sends: Array<{ email: string; origin: string | undefined }>;
  users: Map<string, { id: string; email: string }>;
  now: { ms: number };
  close(): Promise<void>;
}

export const COOKIE = '__Secure-neon-auth.session_token';

export async function startFakeNeonAuth(opts: { ttlMs?: number; maxAttempts?: number; trusted?: string[] } = {}): Promise<FakeNeonAuth> {
  const ttl = opts.ttlMs ?? 5 * 60 * 1000, max = opts.maxAttempts ?? 3;
  const codes = new Map<string, { code: string; exp: number; attempts: number }>();
  const sessions = new Map<string, { userId: string; exp: number }>();
  const users = new Map<string, { id: string; email: string }>();
  const inbox = new Map<string, string>();
  const sends: FakeNeonAuth['sends'] = [];
  const now = { ms: Date.now() };
  const json = (res: any, status: number, body: unknown, cookies: string[] = []) => {
    res.statusCode = status; res.setHeader('content-type', 'application/json');
    if (cookies.length) res.setHeader('set-cookie', cookies);
    res.end(JSON.stringify(body));
  };
  const server: Server = createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const c of req) chunks.push(c as Buffer);
    const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : {};
    const path = new URL(req.url ?? '/', 'http://x').pathname.replace(/^\/neondb\/auth/, '');
    const cookie = (req.headers.cookie ?? '').split(';').map((s) => s.trim()).find((s) => /^__Secure-neon-auth\.session_token=/.test(s)); // like live: only the prefixed name
    const token = cookie ? cookie.slice(cookie.indexOf('=') + 1) : null;
    // like the live branch (observed 2026-11-20): POST needs an Origin from the trusted domains
    if (req.method === 'POST') {
      const o = req.headers.origin;
      if (!o) return json(res, 403, { code: 'MISSING_OR_NULL_ORIGIN', message: 'Missing or null Origin' });
      if (opts.trusted && !opts.trusted.includes(o)) return json(res, 403, { code: 'INVALID_ORIGIN', message: 'Invalid origin' });
    }
    if (req.method === 'POST' && path === '/email-otp/send-verification-otp') {
      const email = String(body.email).toLowerCase();
      const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
      codes.set(email, { code, exp: now.ms + ttl, attempts: 0 });
      inbox.set(email, code); sends.push({ email, origin: req.headers.origin });
      return json(res, 200, { success: true });
    }
    if (req.method === 'POST' && path === '/sign-in/email-otp') {
      const email = String(body.email).toLowerCase();
      const c = codes.get(email);
      if (!c) return json(res, 400, { code: 'INVALID_OTP', message: 'Invalid OTP' });
      if (c.exp <= now.ms) { codes.delete(email); return json(res, 400, { code: 'OTP_EXPIRED', message: 'OTP expired' }); }
      if (c.attempts >= max) return json(res, 403, { code: 'TOO_MANY_ATTEMPTS', message: 'Too many attempts' });
      if (String(body.otp) !== c.code) { c.attempts++; return json(res, 400, { code: 'INVALID_OTP', message: 'Invalid OTP' }); }
      codes.delete(email);
      let u = users.get(email);
      if (!u) { u = { id: 'na_' + randomBytes(6).toString('hex'), email }; users.set(email, u); }
      const t = randomBytes(24).toString('base64url') + '.sig';
      sessions.set(t, { userId: u.id, exp: now.ms + 7 * 24 * 3600 * 1000 });
      return json(res, 200, { token: t, user: { id: u.id, email: u.email, emailVerified: true } }, [
        `${COOKIE}=${t}; Domain=auth.fake.invalid; Path=/neondb/auth; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=604800`,
      ]);
    }
    if (req.method === 'GET' && path === '/get-session') {
      const s = token ? sessions.get(token) : undefined;
      if (!s || s.exp <= now.ms) return json(res, 200, null);
      const u = [...users.values()].find((x) => x.id === s.userId)!;
      return json(res, 200, { session: { expiresAt: new Date(s.exp).toISOString() }, user: { id: u.id, email: u.email, emailVerified: true } });
    }
    if (req.method === 'POST' && path === '/sign-out') { if (token) sessions.delete(token); return json(res, 200, { success: true }); }
    json(res, 404, { error: 'not found' });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/neondb/auth`;
  return { url, inbox, sends, users, now, close: () => new Promise<void>((r) => server.close(() => r())) };
}
