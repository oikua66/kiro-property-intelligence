import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createCaseHandler } from '../../../modules/inspection-case/http';
import type { CaseRepository } from '../../../modules/inspection-case/types';

async function withServer(token: string | undefined, fn: (base: string) => Promise<void>) {
  const repo = new Proxy({}, { get: () => () => { throw new Error('repo must not be reached'); } }) as unknown as CaseRepository;
  const server = createServer(createCaseHandler({ apiToken: () => token, repo: () => repo }));
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  try { await fn(`http://127.0.0.1:${(server.address() as AddressInfo).port}`); } finally { server.close(); }
}

test('API fails closed without a configured token', async () => {
  await withServer(undefined, async (b) => assert.equal((await fetch(b)).status, 503));
});

test('API rejects missing or wrong token before touching the repository', async () => {
  await withServer('secret-token', async (b) => {
    assert.equal((await fetch(b)).status, 401);
    assert.equal((await fetch(b, { headers: { 'x-case-token': 'nope' } })).status, 401);
  });
});

test('API validates ids and bodies', async () => {
  await withServer('secret-token', async (b) => {
    const h = { 'x-case-token': 'secret-token' };
    assert.equal((await fetch(`${b}/?id=not-a-uuid`, { headers: h })).status, 400);
    assert.equal((await fetch(b, { method: 'POST', headers: h, body: '[1]' })).status, 400);
    assert.equal((await fetch(`${b}/?action=zzz`, { method: 'DELETE', headers: h })).status, 405);
  });
});
