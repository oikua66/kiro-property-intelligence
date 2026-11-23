import { test } from 'node:test';
import assert from 'node:assert/strict';
import { authConfig, authCookiesOf, firstParty } from '../../../modules/account';
import { client, startWorld } from './world';
import { NeonAuthOtpProvider } from '../../../modules/account/neon-auth';
import { AuthUnavailableError } from '../../../modules/account/types';
import { startFakeNeonAuth } from './fake-neon-auth';

// K-016 v0.2 / K-018, offline: pg-mem + real handlers + real NeonAuthOtpProvider against a fake of the Neon Auth
// email-OTP endpoints (codes generated and checked by the fake, as Neon does). Real Neon Auth and e-mail are NOT tested here.

test('OTP: A and B sign up with a 6-digit e-mail code; separate accounts and portfolios; Neon session cookie, first-party', async () => {
  const w = await startWorld();
  try {
    const a = client(w), b = client(w);
    const ra = await a.signIn('Alice.Test@Example.org');
    assert.equal(ra.status, 200);
    assert.equal(ra.json.account.email, 'alice.test@example.org');
    assert.equal(ra.json.account.emailVerified, true, 'the code verifies the e-mail');
    const set = ra.headers.getSetCookie();
    assert.equal(set.length, 1);
    assert.match(set[0], /^neon-auth\.session_token=[^;]+; Path=\/; HttpOnly; Max-Age=\d+; SameSite=Lax$/, 'Domain removed, Path=/, local http drops Secure');
    assert.doesNotMatch(JSON.stringify(ra.json), /token|otp|code/i, 'no code or token in the body');
    assert.match(w.neon.inbox.get('alice.test@example.org')!, /^\d{6}$/, 'six digits');
    assert.equal(w.neon.sends[0].origin, w.base(), 'Origin = app origin (Neon trusted domain)');
    const rb = await b.signIn('bob.test@example.org');
    assert.equal(rb.status, 200);
    assert.notEqual(ra.json.portfolio.id, rb.json.portfolio.id);
    assert.equal((await a.call('GET', '/api/account?action=me')).json.account.email, 'alice.test@example.org');
    assert.equal((await b.call('GET', '/api/account?action=me')).json.account.email, 'bob.test@example.org');
    // second sign-in of the same e-mail = same account and portfolio, new session
    const before = a.cookie;
    const again = await a.signIn('alice.test@example.org');
    assert.equal(again.json.portfolio.id, ra.json.portfolio.id);
    assert.notEqual(a.cookie, before);
    const rows = (await w.pool.query('select email, auth_user_id from accounts order by email')).rows;
    assert.deepEqual(rows.map((r) => r.email), ['alice.test@example.org', 'bob.test@example.org']);
    assert.ok(rows.every((r) => /^na_/.test(r.auth_user_id)), 'linked to the Neon Auth user id');
  } finally { await w.close(); }
});

test('no codes and no own sessions in the app database: the K-016 token/session tables are gone', async () => {
  const w = await startWorld();
  try {
    await client(w).signIn('nina.test@example.org');
    const tables = (await w.pool.query("select table_name from information_schema.tables where table_schema = 'public'")).rows.map((r) => r.table_name);
    assert.ok(!tables.includes('auth_email_tokens') && !tables.includes('auth_sessions'));
    const code = w.neon.inbox.get('nina.test@example.org')!;
    for (const t of tables) {
      const dump = JSON.stringify((await w.pool.query(`select * from ${t}`)).rows);
      assert.ok(!dump.includes(code), `code not stored in ${t}`);
    }
  } finally { await w.close(); }
});

test('wrong code, expired code, too many attempts, resend', async () => {
  const w = await startWorld();
  try {
    const c = client(w);
    assert.equal((await c.call('POST', '/api/account?action=send_code', { email: 'olga.test@example.org' })).status, 202);
    const good = w.neon.inbox.get('olga.test@example.org')!;
    const bad = good === '000000' ? '111111' : '000000';
    const wrong = await c.call('POST', '/api/account?action=verify_code', { email: 'olga.test@example.org', code: bad });
    assert.equal(wrong.status, 400); assert.equal(wrong.json.error, 'code_invalid');
    assert.equal((await c.call('POST', '/api/account?action=verify_code', { email: 'olga.test@example.org', code: '12a' })).json.error, 'code_invalid', 'not 6 digits: refused before Neon');
    await c.call('POST', '/api/account?action=verify_code', { email: 'olga.test@example.org', code: bad });
    await c.call('POST', '/api/account?action=verify_code', { email: 'olga.test@example.org', code: bad });
    const locked = await c.call('POST', '/api/account?action=verify_code', { email: 'olga.test@example.org', code: good });
    assert.equal(locked.status, 429); assert.equal(locked.json.error, 'too_many_attempts');
    // resend: a new code works
    await c.call('POST', '/api/account?action=send_code', { email: 'olga.test@example.org' });
    const fresh = w.neon.inbox.get('olga.test@example.org')!;
    assert.equal((await c.call('POST', '/api/account?action=verify_code', { email: 'olga.test@example.org', code: fresh })).status, 200);
    // expired
    await c.call('POST', '/api/account?action=send_code', { email: 'pia.test@example.org' });
    const pc = w.neon.inbox.get('pia.test@example.org')!;
    w.neon.now.ms += 6 * 60 * 1000;
    const exp = await client(w).call('POST', '/api/account?action=verify_code', { email: 'pia.test@example.org', code: pc });
    assert.equal(exp.status, 400); assert.equal(exp.json.error, 'code_expired');
  } finally { await w.close(); }
});

test('send_code answers identically for known and unknown e-mails; per-e-mail limit silent, per-client limit 429', async () => {
  const w = await startWorld({ perClient: 4, perEmail: 2 });
  try {
    await client(w).signIn('erin.test@example.org');
    const known = await client(w).call('POST', '/api/account?action=send_code', { email: 'erin.test@example.org' });
    const unknown = await client(w).call('POST', '/api/account?action=send_code', { email: 'nobody.test@example.org' });
    assert.equal(known.status, 202); assert.equal(unknown.status, 202); assert.equal(known.text, unknown.text);
    assert.equal(known.headers.get('set-cookie'), null);
    assert.equal((await client(w).call('POST', '/api/account?action=send_code', { email: 'not-an-email' })).status, 400);
    const before = w.neon.sends.filter((s) => s.email === 'erin.test@example.org').length;
    const r = await client(w).call('POST', '/api/account?action=send_code', { email: 'erin.test@example.org' });
    assert.equal(r.status, 202, 'same answer over the per-e-mail limit');
    assert.equal(w.neon.sends.filter((s) => s.email === 'erin.test@example.org').length, before, 'not forwarded');
    const over = await client(w).call('POST', '/api/account?action=send_code', { email: 'hank.test@example.org' });
    assert.equal(over.status, 429); assert.equal(over.headers.get('retry-after'), '600');
  } finally { await w.close(); }
});

test('sign-out ends the Neon session; the old cookie stops working everywhere', async () => {
  const w = await startWorld();
  try {
    const a = client(w);
    await a.signIn('ivy.test@example.org');
    const old = a.cookie!;
    const created = await a.call('POST', '/api/case', { intake: { fixture: 'apartment' } });
    assert.equal(created.status, 201);
    const out = await a.call('POST', '/api/account?action=signout');
    assert.equal(out.status, 200);
    assert.match(out.headers.getSetCookie()[0], /neon-auth\.session_token=; .*Max-Age=0/);
    assert.equal((await a.call('GET', '/api/account?action=me')).status, 401);
    const replay = client(w); replay.setCookie(old);
    await new Promise((r) => setTimeout(r, 5));
    assert.equal((await replay.call('GET', '/api/account?action=me')).status, 401, 'ended at Neon, not only in the browser');
    assert.equal((await replay.call('GET', `/api/case?id=${created.json.case.id}`)).status, 401);
    assert.equal((await replay.call('GET', `/api/report?id=${created.json.case.id}&format=json`)).status, 401);
  } finally { await w.close(); }
});

test('several portfolios per account; a case can be created only in an own portfolio', async () => {
  const w = await startWorld();
  try {
    const a = client(w), b = client(w);
    await a.signIn('quinn.test@example.org'); await b.signIn('rita.test@example.org');
    const p2 = await a.call('POST', '/api/account?action=portfolio_create', { name: 'Novi Sad 2026' });
    assert.equal(p2.status, 201); assert.equal(p2.json.isDefault, false);
    const me = await a.call('GET', '/api/account?action=me');
    assert.equal(me.json.portfolios.length, 2);
    assert.equal(me.json.portfolios.filter((p: any) => p.isDefault).length, 1);
    const own = await a.call('POST', '/api/materials?action=analyze', { materials: [{ kind: 'sample', sample: 'apartment' }], portfolio_id: p2.json.id });
    assert.equal(own.status, 201);
    const pe = (await w.pool.query('select portfolio_id, created_by_account_id from portfolio_entries where case_id = $1', [own.json.caseId])).rows[0];
    assert.equal(pe.portfolio_id, p2.json.id);
    const list = await a.call('GET', '/api/account?action=portfolio');
    assert.equal(list.json.entries[0].portfolioId, p2.json.id);
    // B cannot put a case into A's portfolio, cannot see it
    const foreign = await b.call('POST', '/api/materials?action=analyze', { materials: [{ kind: 'sample', sample: 'house' }], portfolio_id: p2.json.id });
    assert.equal(foreign.status, 404);
    assert.equal((await b.call('GET', `/api/case?id=${own.json.caseId}`)).status, 404);
    assert.equal((await b.call('GET', '/api/account?action=portfolio')).json.entries.length, 0);
    assert.equal((await a.call('POST', '/api/account?action=portfolio_create', { name: '' })).status, 400);
  } finally { await w.close(); }
});

test('CSRF: cookie requests from another origin are refused; profile, export and deletion request work for the owner', async () => {
  const w = await startWorld();
  try {
    const a = client(w);
    await a.signIn('jack.test@example.org');
    assert.equal((await a.call('POST', '/api/account?action=signout', undefined, { origin: 'https://evil.example' })).status, 403);
    const cross = await a.call('POST', '/api/case', { intake: { fixture: 'house' } }, { origin: 'https://evil.example' });
    assert.equal(cross.status, 401, 'the session cookie is ignored for cross-site state changes');
    assert.equal((await a.call('PATCH', '/api/account?action=profile', { lang: 'en' })).json.account.lang, 'en');
    assert.equal((await a.call('PATCH', '/api/account?action=profile', { lang: 'he' })).json.account.lang, 'he', 'K-018: Hebrew account language');
    const ex = await a.call('GET', '/api/account?action=export');
    assert.equal(ex.status, 200);
    assert.equal(ex.json.account.email, 'jack.test@example.org');
    assert.deepEqual(Object.keys(ex.json.account).sort(), ['createdAt', 'email', 'emailVerified', 'lang'], 'minimal profile only');
    const del = await a.call('POST', '/api/account?action=delete_request');
    assert.equal(del.status, 202); assert.equal(del.json.status, 'requested');
    assert.equal((await w.pool.query("select status from accounts where email = 'jack.test@example.org'")).rows[0].status, 'deletion_requested');
  } finally { await w.close(); }
});

test('no e-mail address, code or session value is written to the console during the flow', async () => {
  const w = await startWorld();
  const lines: string[] = [];
  const orig = { log: console.log, error: console.error, warn: console.warn };
  console.log = console.error = console.warn = (...a: unknown[]) => { lines.push(a.map(String).join(' ')); };
  let code = '';
  try {
    const a = client(w);
    await a.signIn('kate.test@example.org');
    code = w.neon.inbox.get('kate.test@example.org')!;
    await a.call('POST', '/api/case', { intake: { fixture: 'apartment' } });
    await a.call('POST', '/api/account?action=verify_code', { email: 'kate.test@example.org', code: '999999' });
    await a.call('POST', '/api/account?action=signout');
  } finally {
    Object.assign(console, orig);
    await w.close();
  }
  const all = lines.join('\n');
  assert.doesNotMatch(all, /kate\.test|@example\.org|session_token/);
  assert.ok(!all.includes(code));
});

test('configuration: OFF without AUTH_ENABLED, APP_BASE_URL and NEON_AUTH_BASE_URL; no mailer, no magic link', () => {
  assert.equal(authConfig({}).enabled, false);
  assert.equal(authConfig({ AUTH_ENABLED: 'true', APP_BASE_URL: 'https://example.org' }).enabled, false, 'no Neon Auth URL');
  assert.equal(authConfig({ AUTH_ENABLED: 'true', APP_BASE_URL: 'http://example.org', NEON_AUTH_BASE_URL: 'https://x.neonauth.example/neondb/auth' }).enabled, false, 'https required');
  assert.equal(authConfig({ AUTH_ENABLED: 'true', APP_BASE_URL: 'https://example.org', NEON_AUTH_BASE_URL: 'http://x.example/auth' }).enabled, false, 'Neon Auth over https');
  const ok = authConfig({ AUTH_ENABLED: 'true', APP_BASE_URL: 'https://example.org/x', NEON_AUTH_BASE_URL: 'https://x.neonauth.example/neondb/auth' });
  assert.equal(ok.enabled, true); assert.equal(ok.secureCookie, true); assert.equal(ok.appOrigin, 'https://example.org');
});

test('cookie helpers: only auth cookies are forwarded; provider cookies become first-party', () => {
  assert.equal(authCookiesOf('_vercel_jwt=x; __Secure-neon-auth.session_token=abc.sig; theme=dark'), '__Secure-neon-auth.session_token=abc.sig');
  assert.equal(firstParty('__Secure-neon-auth.session_token=a; Domain=auth.neon.tech; Path=/neondb/auth; HttpOnly; Secure; SameSite=None; Partitioned', true),
    '__Secure-neon-auth.session_token=a; Path=/; HttpOnly; Secure; SameSite=Lax');
});

test('OTP: an app origin the auth branch does not trust → 503 auth_unavailable, not a fake "code sent"', async () => {
  const neon = await startFakeNeonAuth({ trusted: ['https://trusted.example.org'] });
  const errs: unknown[] = []; const orig = console.error; console.error = (...a: unknown[]) => { errs.push(a.join(' ')); };
  try {
    const bad = new NeonAuthOtpProvider({ baseUrl: neon.url, appOrigin: 'https://other.example.org', secureCookie: true });
    await assert.rejects(bad.sendCode('anna.test@example.org', { clientKey: 'k', lang: 'en' }), (e: Error) => e instanceof AuthUnavailableError);
    assert.equal(neon.inbox.size, 0, 'nothing sent');
    assert.ok(errs.some((x) => /origin is not trusted/.test(String(x))) && !errs.some((x) => /anna/.test(String(x))), 'logged without the e-mail');
    const good = new NeonAuthOtpProvider({ baseUrl: neon.url, appOrigin: 'https://trusted.example.org', secureCookie: true });
    await good.sendCode('anna.test@example.org', { clientKey: 'k', lang: 'en' });
    assert.equal(neon.inbox.size, 1);
  } finally { console.error = orig; await neon.close(); }
});
