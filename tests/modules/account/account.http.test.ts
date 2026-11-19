import { test } from 'node:test';
import assert from 'node:assert/strict';
import { authConfig, MemoryMailer, selectMailer } from '../../../modules/account';
import { client, startWorld } from './world';

// K-016, offline: pg-mem + real handlers + in-memory mailer. Real email delivery is NOT tested here.

test('AC1/AC2: A and B register through a single-use email link; separate accounts and portfolios; HttpOnly cookie', async () => {
  const w = await startWorld();
  try {
    const a = client(w), b = client(w);
    const ra = await a.signIn('Alice.Test@Example.org');
    assert.equal(ra.status, 200);
    assert.equal(ra.json.account.email, 'alice.test@example.org');
    assert.equal(ra.json.account.emailVerified, true, 'the link verifies the email');
    const set = ra.headers.get('set-cookie')!;
    assert.match(set, /^yle_session=[A-Za-z0-9_-]{43}; Path=\/; HttpOnly; SameSite=Lax; Max-Age=\d+/);
    assert.doesNotMatch(JSON.stringify(ra.json), /yle_session|token/i, 'no token in the body');
    const rb = await b.signIn('bob.test@example.org');
    assert.equal(rb.status, 200);
    assert.notEqual(ra.json.portfolio.id, rb.json.portfolio.id);
    assert.equal((await a.call('GET', '/api/account?action=me')).json.account.email, 'alice.test@example.org');
    assert.equal((await b.call('GET', '/api/account?action=me')).json.account.email, 'bob.test@example.org');
    // second sign-in of the same email = same account, new session (no fixation)
    const before = a.cookie;
    const again = await a.signIn('alice.test@example.org');
    assert.equal(again.json.portfolio.id, ra.json.portfolio.id);
    assert.notEqual(a.cookie, before);
    assert.equal((await w.pool.query('select count(*) as n from accounts')).rows[0].n, 2);
  } finally { await w.close(); }
});

test('links are single-use, expire, and are only stored as hashes; the token travels in the URL fragment', async () => {
  const w = await startWorld();
  try {
    const a = client(w);
    await a.call('POST', '/api/account?action=request', { email: 'carol.test@example.org' });
    const link = w.mailer.lastLinkFor('carol.test@example.org')!;
    assert.match(link, new RegExp(`^${w.base()}/#signin=[A-Za-z0-9_-]{43}$`), 'fragment, not query');
    const token = link.split('#signin=')[1];
    const stored = await w.pool.query('select token_hash from auth_email_tokens');
    assert.notEqual(stored.rows[0].token_hash, token);
    assert.equal(stored.rows[0].token_hash.length, 64);
    assert.equal((await a.call('POST', '/api/account?action=complete', { token })).status, 200);
    const reuse = await client(w).call('POST', '/api/account?action=complete', { token });
    assert.equal(reuse.status, 400); assert.equal(reuse.json.error, 'link_invalid_or_expired');
    // expired link
    await a.call('POST', '/api/account?action=request', { email: 'dave.test@example.org' });
    const t2 = w.mailer.lastLinkFor('dave.test@example.org')!.split('#signin=')[1];
    await w.pool.query("update auth_email_tokens set expires_at = '2000-01-01T00:00:00Z' where used_at is null");
    assert.equal((await client(w).call('POST', '/api/account?action=complete', { token: t2 })).status, 400);
    assert.equal((await client(w).call('POST', '/api/account?action=complete', { token: 'x'.repeat(43) })).status, 400);
  } finally { await w.close(); }
});

test('AC8: request for known and unknown emails answers identically (no enumeration); recovery = new link', async () => {
  const w = await startWorld();
  try {
    await client(w).signIn('erin.test@example.org');
    const known = await client(w).call('POST', '/api/account?action=request', { email: 'erin.test@example.org' });
    const unknown = await client(w).call('POST', '/api/account?action=request', { email: 'nobody.test@example.org' });
    assert.equal(known.status, 202); assert.equal(unknown.status, 202);
    assert.equal(known.text, unknown.text);
    assert.equal(known.headers.get('set-cookie'), null);
    // recovery: the new link signs the existing account in
    const back = await client(w).signIn('erin.test@example.org');
    assert.equal(back.status, 200);
    assert.equal(back.json.account.email, 'erin.test@example.org');
    assert.equal((await client(w).call('POST', '/api/account?action=request', { email: 'not-an-email' })).status, 400);
  } finally { await w.close(); }
});

test('brute force: per-email limit is silent, per-client limit answers 429', async () => {
  const w = await startWorld({ perClient: 4, perEmail: 2 });
  try {
    const c = client(w);
    const r = [];
    for (let i = 0; i < 3; i++) r.push(await c.call('POST', '/api/account?action=request', { email: 'frank.test@example.org' }));
    assert.deepEqual(r.map((x) => x.status), [202, 202, 202], 'same answer over the per-email limit');
    assert.equal(w.mailer.sent.filter((m) => m.to === 'frank.test@example.org').length, 2, 'only 2 links sent');
    const last = await c.call('POST', '/api/account?action=request', { email: 'gina.test@example.org' });
    assert.equal(last.status, 202);
    const over = await c.call('POST', '/api/account?action=request', { email: 'hank.test@example.org' });
    assert.equal(over.status, 429);
    assert.equal(over.headers.get('retry-after'), '3600');
  } finally { await w.close(); }
});

test('AC7: sign-out revokes the session server-side; the old cookie stops working', async () => {
  const w = await startWorld();
  try {
    const a = client(w);
    await a.signIn('ivy.test@example.org');
    const old = a.cookie!;
    const created = await a.call('POST', '/api/case', { intake: { fixture: 'apartment' } });
    assert.equal(created.status, 201);
    const out = await a.call('POST', '/api/account?action=signout');
    assert.equal(out.status, 200);
    assert.match(out.headers.get('set-cookie')!, /yle_session=; .*Max-Age=0/);
    assert.equal((await a.call('GET', '/api/account?action=me')).status, 401);
    const replay = client(w); replay.setCookie(old);
    assert.equal((await replay.call('GET', '/api/account?action=me')).status, 401, 'revoked on the server, not only in the browser');
    assert.equal((await replay.call('GET', `/api/case?id=${created.json.case.id}`)).status, 401);
    assert.equal((await replay.call('GET', `/api/report?id=${created.json.case.id}&format=json`)).status, 401);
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
    assert.equal((await a.call('PATCH', '/api/account?action=profile', { lang: 'en' })).json.account.lang, 'en');
    const ex = await a.call('GET', '/api/account?action=export');
    assert.equal(ex.status, 200);
    assert.equal(ex.json.account.email, 'jack.test@example.org');
    assert.deepEqual(Object.keys(ex.json.account).sort(), ['createdAt', 'email', 'emailVerified', 'lang'], 'minimal profile only');
    const del = await a.call('POST', '/api/account?action=delete_request');
    assert.equal(del.status, 202); assert.equal(del.json.status, 'requested');
    assert.equal((await w.pool.query('select count(*) as n from account_deletion_requests')).rows[0].n, 1);
  } finally { await w.close(); }
});

test('AC11: no email address, link or session token is written to the console during the flow', async () => {
  const w = await startWorld();
  const lines: string[] = [];
  const orig = { log: console.log, error: console.error, warn: console.warn };
  console.log = console.error = console.warn = (...a: unknown[]) => { lines.push(a.map(String).join(' ')); };
  try {
    const a = client(w);
    await a.signIn('kate.test@example.org');
    await a.call('POST', '/api/case', { intake: { fixture: 'apartment' } });
    await a.call('POST', '/api/account?action=complete', { token: 'bad' });
    await a.call('POST', '/api/account?action=signout');
  } finally {
    Object.assign(console, orig);
    await w.close();
  }
  const all = lines.join('\n');
  assert.doesNotMatch(all, /kate\.test|@example\.org|#signin=|yle_session/);
});

test('sign-in is OFF without explicit configuration; the dev console mailer is refused on Vercel', () => {
  assert.equal(authConfig({}).enabled, false);
  assert.equal(authConfig({ AUTH_ENABLED: 'true' }).enabled, false, 'no base URL');
  assert.equal(authConfig({ AUTH_ENABLED: 'true', APP_BASE_URL: 'http://example.org' }, new MemoryMailer()).enabled, false, 'https required outside localhost');
  assert.equal(authConfig({ AUTH_ENABLED: 'true', APP_BASE_URL: 'https://example.org' }).enabled, false, 'no mailer configured');
  assert.equal(authConfig({ AUTH_ENABLED: 'true', APP_BASE_URL: 'https://example.org', AUTH_INSECURE_COOKIE: 'true' }, new MemoryMailer()).enabled, false);
  const ok = authConfig({ AUTH_ENABLED: 'true', APP_BASE_URL: 'https://example.org/x' }, new MemoryMailer());
  assert.equal(ok.enabled, true); assert.equal(ok.secureCookie, true); assert.equal(ok.baseUrl, 'https://example.org');
  assert.equal(selectMailer({ AUTH_MAILER: 'dev-console', VERCEL_ENV: 'preview' }).mailer, null);
  assert.equal(selectMailer({ AUTH_MAILER: 'dev-console', NODE_ENV: 'production' }).mailer, null);
  assert.ok(selectMailer({ AUTH_MAILER: 'dev-console' }).mailer);
});
