import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { EndpointBlockedError } from '../../../modules/storage/endpoint-guard';
import { createCaseHandler } from '../../../modules/inspection-case/http';
import type { CaseRepository } from '../../../modules/inspection-case/types';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const calls: string[] = [];
// Stub: token "case-a-token" belongs to case A only. Everything else must not be reachable.
const stub = {
  verifyAccess: async (id: string, tok: string) => { calls.push(`verify:${id}`); return id === A && tok === 'case-a-token'; },
  caseIdOf: async () => null,
  getCase: async (id: string) => { calls.push(`get:${id}`); return { case: { id } }; },
  createCase: async () => { calls.push('create'); return { case: { id: A }, accessToken: 'x' }; },
} as unknown as CaseRepository;

async function withServer(token: string | undefined, fn: (base: string) => Promise<void>) {
  calls.length = 0;
  const server = createServer(createCaseHandler({ apiToken: () => token, repo: () => stub }));
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  try { await fn(`http://127.0.0.1:${(server.address() as AddressInfo).port}`); } finally { server.close(); }
}

test('API fails closed without a configured token', async () => {
  await withServer(undefined, async (b) => assert.equal((await fetch(b)).status, 503));
});

test('API rejects missing token and unauthenticated ids before touching the repository', async () => {
  await withServer('admin-secret', async (b) => {
    assert.equal((await fetch(b)).status, 401);
    assert.equal((await fetch(`${b}/?id=${A}`)).status, 401);
    assert.equal((await fetch(b, { headers: { 'x-case-token': 'nope' } })).status, 401);
    assert.deepEqual(calls, []);
  });
});

test('a case token reads its own case but a foreign case answers 404', async () => {
  await withServer('admin-secret', async (b) => {
    const h = { 'x-case-token': 'case-a-token' };
    assert.equal((await fetch(`${b}/?id=${A}`, { headers: h })).status, 200);
    assert.equal((await fetch(`${b}/?id=${B}`, { headers: h })).status, 404);
    assert.ok(!calls.includes(`get:${B}`), 'foreign case must never be read');
    assert.equal((await fetch(`${b}/?id=${A}`, { headers: { 'x-case-token': 'wrong' } })).status, 404);
  });
});

test('creating cases requires the server token', async () => {
  await withServer('admin-secret', async (b) => {
    const body = JSON.stringify({ profile: {} });
    assert.equal((await fetch(b, { method: 'POST', headers: { 'x-case-token': 'case-a-token' }, body })).status, 403);
    assert.equal((await fetch(b, { method: 'POST', headers: { 'x-case-token': 'admin-secret' }, body })).status, 201);
  });
});

test('API validates ids and bodies', async () => {
  await withServer('admin-secret', async (b) => {
    const h = { 'x-case-token': 'admin-secret' };
    assert.equal((await fetch(`${b}/?id=not-a-uuid`, { headers: h })).status, 400);
    assert.equal((await fetch(b, { method: 'POST', headers: h, body: '[1]' })).status, 400);
    assert.equal((await fetch(`${b}/?action=zzz`, { method: 'DELETE', headers: h })).status, 405);
  });
});

test('blocked database endpoint answers 503 with a clear message and no details', async () => {
  const blocked = { createCase: async () => { throw new EndpointBlockedError('Production database endpoint is blocked'); } } as unknown as CaseRepository;
  const server = createServer(createCaseHandler({ apiToken: () => 'admin-secret', repo: () => blocked }));
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  try {
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const r = await fetch(base, { method: 'POST', headers: { 'x-case-token': 'admin-secret' }, body: JSON.stringify({ profile: {} }) });
    assert.equal(r.status, 503);
    const body = await r.text();
    assert.match(body, /not allowed in this environment/);
    assert.doesNotMatch(body, /ep-|production|neon/i);
  } finally { server.close(); }
});
