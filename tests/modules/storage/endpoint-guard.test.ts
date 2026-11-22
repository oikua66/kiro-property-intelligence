import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Pool } from 'pg';
import { NeonPropertyMemoryRepository, createNeonPool } from '../../../modules/storage/neon';
import {
  APPROVED_BRANCH, APPROVED_PROJECT, EndpointBlockedError, assertAllowedEndpoint, defaultPolicy, endpointIdOf, guardPool,
} from '../../../modules/storage/endpoint-guard';

const DEV = 'ep-wispy-shadow-baejj19w';
const PROD = 'ep-damp-thunder-bafjcqqo';
const url = (ep: string, host = 'c-8.eu-central-1.aws.neon.tech') => `postgresql://user:pw@${ep}.${host}/neondb?sslmode=require`;

test('approved development endpoint is accepted (direct and pooled)', () => {
  assert.equal(assertAllowedEndpoint(url(DEV)), DEV);
  assert.equal(assertAllowedEndpoint(url(`${DEV}-pooler`)), DEV);
});

test('production endpoint is blocked, direct and pooled, any case', () => {
  for (const u of [url(PROD), url(`${PROD}-pooler`), url(PROD.toUpperCase())]) {
    assert.throws(() => assertAllowedEndpoint(u), (e: unknown) => e instanceof EndpointBlockedError && /another environment/.test((e as Error).message));
  }
});

test('unknown endpoints, lookalike hosts and missing URLs are blocked', () => {
  assert.throws(() => assertAllowedEndpoint(url('ep-other-random-12345678')), EndpointBlockedError);
  assert.throws(() => assertAllowedEndpoint(`postgresql://u:p@${DEV}.evil.example.com/db`), EndpointBlockedError);
  assert.throws(() => assertAllowedEndpoint(`postgresql://u:p@neon.tech.evil.com/db`), EndpointBlockedError);
  assert.throws(() => assertAllowedEndpoint(`postgresql://u:p@localhost/db`), EndpointBlockedError);
  assert.throws(() => assertAllowedEndpoint('not a url'), EndpointBlockedError);
  assert.throws(() => assertAllowedEndpoint(undefined), EndpointBlockedError);
  assert.equal(endpointIdOf(`postgresql://u:p@${DEV}.evil.example.com/db`), null);
});

test('environment can narrow the policy but never widen it', () => {
  assert.deepEqual(defaultPolicy({ NEON_ALLOWED_ENDPOINT: PROD } as NodeJS.ProcessEnv).allowed, [], 'production in env does not open access');
  assert.throws(() => assertAllowedEndpoint(url(PROD), defaultPolicy({ NEON_ALLOWED_ENDPOINT: PROD } as NodeJS.ProcessEnv)), EndpointBlockedError);
  assert.throws(() => assertAllowedEndpoint(url(DEV), defaultPolicy({ NEON_ALLOWED_ENDPOINT: PROD } as NodeJS.ProcessEnv)), EndpointBlockedError);
  assert.deepEqual(defaultPolicy({ NEON_ALLOWED_ENDPOINT: DEV } as NodeJS.ProcessEnv).allowed, [DEV]);
});

test('createNeonPool refuses a production URL synchronously, before any connection', () => {
  const t = Date.now();
  assert.throws(() => createNeonPool(url(PROD)), EndpointBlockedError);
  assert.throws(() => createNeonPool(url(`${PROD}-pooler`)), EndpointBlockedError);
  assert.ok(Date.now() - t < 1000, 'no network round trip');
});

function fakePool(reported: { ep: string; project: string; branch?: string }) {
  const seen: string[] = [];
  const pool = {
    async query(sql: string) {
      seen.push(sql);
      if (/neon\.endpoint_id/.test(sql)) return { rows: [{ branch: APPROVED_BRANCH, ...reported }], rowCount: 1 };
      return { rows: [], rowCount: 0 };
    },
    async connect() { seen.push('connect'); return { query: async (s: string) => { seen.push(s); return { rows: [], rowCount: 0 }; }, release() {} }; },
    async end() {},
  } as unknown as Pool;
  return { pool, seen };
}

test('runtime check: server reporting the production endpoint blocks every write', async () => {
  const { pool, seen } = fakePool({ ep: PROD, project: APPROVED_PROJECT });
  const guarded = guardPool(pool, DEV);
  await assert.rejects(guarded.query('insert into public.properties default values'), EndpointBlockedError);
  await assert.rejects(guarded.connect(), EndpointBlockedError);
  assert.deepEqual(seen.filter((s) => /insert|connect|begin/.test(s)), [], 'no write or connection reached the database');
});

test('runtime check: URL says development but server reports another endpoint or project', async () => {
  for (const reported of [{ ep: 'ep-someone-else-1', project: APPROVED_PROJECT }, { ep: DEV, project: 'other-project' }, { ep: DEV, project: APPROVED_PROJECT, branch: 'br-other-branch-1' }, { ep: DEV, project: APPROVED_PROJECT, branch: '' }, { ep: '', project: '' }]) {
    const { pool, seen } = fakePool(reported);
    const repo = new NeonPropertyMemoryRepository(guardPool(pool, DEV));
    await assert.rejects(repo.create({ schemaVersion: '0.1', record: {} }), EndpointBlockedError);
    assert.ok(!seen.some((s) => /insert|begin/i.test(s)));
  }
});

test('runtime check: matching endpoint passes and is verified once', async () => {
  const { pool, seen } = fakePool({ ep: DEV, project: APPROVED_PROJECT });
  const guarded = guardPool(pool, DEV);
  await guarded.query('select 1');
  await guarded.query('select 2');
  assert.equal(seen.filter((s) => /neon\.endpoint_id/.test(s)).length, 1);
});

test('v0.3 rev2 (owner-authorized Production, 2026-11-22): each environment may use only its own branch', () => {
  const PRODU = 'ep-damp-thunder-bafjcqqo', DEVU = 'ep-wispy-shadow-baejj19w';
  const u = (ep: string) => `postgresql://u:p@${ep}-pooler.c-8.eu-central-1.aws.neon.tech/neondb?sslmode=require`;
  const prod = defaultPolicy({ VERCEL_ENV: 'production' } as NodeJS.ProcessEnv);
  assert.equal(assertAllowedEndpoint(u(PRODU), prod), PRODU, 'Vercel Production uses the production branch');
  assert.throws(() => assertAllowedEndpoint(u(DEVU), prod), EndpointBlockedError, 'Production never writes to development');
  assert.equal(prod.branch, 'br-dawn-rain-baxex8ar');
  for (const env of [{}, { VERCEL_ENV: 'preview' }, { VERCEL_ENV: 'development' }, { NEON_ALLOWED_ENDPOINT: PRODU }]) {
    assert.throws(() => assertAllowedEndpoint(u(PRODU), defaultPolicy(env as NodeJS.ProcessEnv)), EndpointBlockedError, `production refused for ${JSON.stringify(env)}`);
  }
  assert.equal(assertAllowedEndpoint(u(PRODU), defaultPolicy({ YLE_DB_TARGET: 'production' } as NodeJS.ProcessEnv)), PRODU, 'owner-authorized script');
  assert.deepEqual(defaultPolicy({ VERCEL_ENV: 'production', NEON_ALLOWED_ENDPOINT: DEVU } as NodeJS.ProcessEnv).allowed, [], 'narrowing cannot open development in Production');
});
