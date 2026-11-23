import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { NeonCaseRepository, createCaseHandler } from '../../../modules/inspection-case';
import { DEFAULT_DEMO_LIMITS, clientKey, demoPolicy, type DemoPolicy } from '../../../modules/inspection-case/demo';
import { NeonPropertyMemoryRepository } from '../../../modules/storage/neon';
import { createCasePool } from '../property-intake/case-pgmem';

// K-012b: token-free demo creation. Offline: real handler + real repositories on in-memory Postgres.
const ADMIN = 'server-secret-not-for-browsers';

async function start(policy: Partial<DemoPolicy> = {}) {
  const pool = createCasePool();
  const repo = new NeonCaseRepository(pool, new NeonPropertyMemoryRepository(pool));
  const p: DemoPolicy = { enabled: true, limits: { ...DEFAULT_DEMO_LIMITS }, ...policy };
  const server = createServer(createCaseHandler({ apiToken: () => ADMIN, repo: () => repo, demo: () => p }));
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
  const demo = async (fixture: unknown, headers: Record<string, string> = {}, method = 'POST') => {
    const r = await fetch(`${base}?action=demo`, { method, headers: { 'content-type': 'application/json', ...headers }, body: method === 'POST' ? JSON.stringify({ fixture, lang: 'en' }) : undefined });
    return { status: r.status, json: (await r.json().catch(() => null)) as any, headers: r.headers };
  };
  const call = async (token: string | null, method: string, qs: string, body?: unknown) => {
    const r = await fetch(base + qs, { method, headers: { ...(token ? { 'x-case-token': token } : {}), 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: r.status, json: (await r.json().catch(() => null)) as any };
  };
  return { pool, server, demo, call };
}

test('demo case without any token: own case token, overview, server token never returned', async () => {
  const w = await start();
  try {
    const a = await w.demo('apartment');
    assert.equal(a.status, 201);
    assert.equal(a.json.demo, true); assert.equal(a.json.case.profile.type, 'apartment');
    assert.ok(typeof a.json.accessToken === 'string' && a.json.accessToken.length >= 30);
    assert.equal(a.json.overview.identity.propertyType, 'apartment');
    assert.doesNotMatch(JSON.stringify(a.json), new RegExp(ADMIN));
    const h = await w.demo('house');
    assert.equal(h.json.case.profile.type, 'house');
    assert.notEqual(a.json.accessToken, h.json.accessToken);
    // the case token works for its own case only
    assert.equal((await w.call(a.json.accessToken, 'GET', `?id=${a.json.case.id}`)).status, 200);
    assert.equal((await w.call(a.json.accessToken, 'GET', `?id=${h.json.case.id}`)).status, 404);
    assert.equal((await w.call(a.json.accessToken, 'GET', `?id=${a.json.case.id}&action=overview`)).status, 200);
    // the case token cannot create cases through the admin path
    assert.equal((await w.call(a.json.accessToken, 'POST', '', { intake: { fixture: 'house' } })).status, 403);
    assert.equal((await w.call(null, 'POST', '', { intake: { fixture: 'house' } })).status, 401, 'admin create still needs the server token');
    // the creation event is marked as demo, with a pseudonymous client key (no raw IP)
    const ev = (await w.pool.query("select payload from case_events where event_type = 'case.created' and case_id = $1", [a.json.case.id])).rows[0].payload;
    assert.equal(ev.origin, 'demo'); assert.equal(ev.fixture, 'apartment');
    assert.match(ev.client, /^[0-9a-f]{16}$/); assert.doesNotMatch(JSON.stringify(ev), /127\.0\.0\.1/);
  } finally { w.server.close(); }
});

test('only prepared fixtures: arbitrary profile or sources are refused on the public path', async () => {
  const w = await start();
  try {
    assert.equal((await w.demo('castle')).status, 400);
    assert.equal((await w.demo(undefined)).status, 400);
    const r = await fetch(`${(w.server.address() as AddressInfo).port ? `http://127.0.0.1:${(w.server.address() as AddressInfo).port}/` : ''}?action=demo`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ profile: { country: 'X', type: 'house', floors: 1, area_m2: 50 }, sources: [{ kind: 'listing_text', text: 'x' }] }),
    });
    assert.equal(r.status, 400);
    assert.equal((await w.demo('house', {}, 'GET')).status, 405);
    assert.equal(Number((await w.pool.query('select count(*) as n from inspection_cases')).rows[0].n), 0);
  } finally { w.server.close(); }
});

test('rate limits: per client and global, inside the window; 429 with retry-after', async () => {
  const w = await start({ limits: { perClient: 2, global: 3, windowMs: 3_600_000 } });
  try {
    const a = { 'x-forwarded-for': '203.0.113.7' }, b = { 'x-forwarded-for': '198.51.100.9' }, c = { 'x-forwarded-for': '192.0.2.44' };
    assert.equal((await w.demo('house', a)).status, 201);
    assert.equal((await w.demo('apartment', a)).status, 201);
    const third = await w.demo('house', a);
    assert.equal(third.status, 429); assert.equal(third.headers.get('retry-after'), '3600');
    assert.equal((await w.demo('house', b)).status, 201, 'another client still works');
    const busy = await w.demo('house', c);
    assert.equal(busy.status, 429, 'global cap reached'); assert.match(busy.json.error, /busy/);
    assert.equal(Number((await w.pool.query('select count(*) as n from inspection_cases')).rows[0].n), 3, 'refused requests create nothing');
    // old demo events outside the window do not count
    await w.pool.query("update case_events set created_at = '2026-01-01T00:00:00Z' where event_type = 'case.created'");
    assert.equal((await w.demo('house', a)).status, 201);
  } finally { w.server.close(); }
});

test('disabled policy and cross-site requests are refused; API without server secret fails closed', async () => {
  const off = await start({ enabled: false });
  try { assert.equal((await off.demo('house')).status, 403); } finally { off.server.close(); }
  const w = await start();
  try {
    assert.equal((await w.demo('house', { origin: 'https://evil.example' })).status, 403);
    const port = (w.server.address() as AddressInfo).port;
    assert.equal((await w.demo('house', { origin: `http://127.0.0.1:${port}` })).status, 201, 'same-origin browser request works');
  } finally { w.server.close(); }
  const s = createServer(createCaseHandler({ apiToken: () => undefined, repo: () => ({}) as never }));
  await new Promise<void>((r) => s.listen(0, '127.0.0.1', r));
  try {
    const r = await fetch(`http://127.0.0.1:${(s.address() as AddressInfo).port}/?action=demo`, { method: 'POST', body: '{"fixture":"house"}' });
    assert.equal(r.status, 503);
  } finally { s.close(); }
});

test('policy: on outside production, off in production unless enabled; limits can only go down', () => {
  assert.equal(demoPolicy({} as NodeJS.ProcessEnv).enabled, true);
  assert.equal(demoPolicy({ VERCEL_ENV: 'preview' } as NodeJS.ProcessEnv).enabled, true);
  assert.equal(demoPolicy({ VERCEL_ENV: 'production' } as NodeJS.ProcessEnv).enabled, false);
  assert.equal(demoPolicy({ VERCEL_ENV: 'production', DEMO_CASES_ENABLED: 'true' } as NodeJS.ProcessEnv).enabled, true);
  assert.equal(demoPolicy({ VERCEL_ENV: 'preview', DEMO_CASES_ENABLED: 'false' } as NodeJS.ProcessEnv).enabled, false);
  assert.equal(demoPolicy({ DEMO_CASES_PER_HOUR: '10' } as NodeJS.ProcessEnv).limits.global, 10);
  assert.equal(demoPolicy({ DEMO_CASES_PER_HOUR: '100000' } as NodeJS.ProcessEnv).limits.global, DEFAULT_DEMO_LIMITS.global);
  assert.equal(demoPolicy({ DEMO_CASES_PER_CLIENT_PER_HOUR: '-1' } as NodeJS.ProcessEnv).limits.perClient, DEFAULT_DEMO_LIMITS.perClient);
  assert.equal(clientKey('203.0.113.7', 'k1'), clientKey('203.0.113.7', 'k1'));
  assert.notEqual(clientKey('203.0.113.7', 'k1'), clientKey('203.0.113.7', 'k2'), 'keyed by the server secret');
});
