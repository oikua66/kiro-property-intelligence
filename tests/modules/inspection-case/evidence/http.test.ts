import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createEvidenceHandler } from '../../../../modules/inspection-case/evidence/http';
import { EvidenceService } from '../../../../modules/inspection-case/evidence/service';
import { StorageUnavailableError, type CaseRepository } from '../../../../modules/inspection-case/types';
import { FakeEvidenceRepo, FlakyStorage, jpeg, heic } from './helpers';

const CASE_A = '11111111-1111-4111-8111-111111111111';
const CASE_B = '22222222-2222-4222-8222-222222222222';
const ITEM_A = '33333333-3333-4333-8333-333333333333';
const ITEM_B = '44444444-4444-4444-8444-444444444444';

function world(opts: { notConfigured?: boolean } = {}) {
  const repo = new FakeEvidenceRepo({ [ITEM_A]: CASE_A, [ITEM_B]: CASE_B });
  const storage = new FlakyStorage();
  const svc = new EvidenceService(repo, storage, { log: () => undefined });
  const cases = {
    verifyAccess: async (id: string, t: string) => (id === CASE_A && t === 'token-a') || (id === CASE_B && t === 'token-b'),
    caseIdOf: async (ref: { itemId?: string; evidenceId?: string }) =>
      ref.itemId ? ({ [ITEM_A]: CASE_A, [ITEM_B]: CASE_B } as Record<string, string>)[ref.itemId] ?? null
        : ref.evidenceId ? repo.rows.get(ref.evidenceId)?.caseId ?? null : null,
  } as unknown as CaseRepository;
  const notConf = { upload: async () => { throw new StorageUnavailableError('x'); } } as unknown as EvidenceService;
  const server = createServer(createEvidenceHandler({
    apiToken: () => 'admin-secret', repo: () => cases, service: () => (opts.notConfigured ? notConf : svc), maxUploadBytes: 100_000,
  }));
  return { repo, storage, server };
}
async function run(w: ReturnType<typeof world>, fn: (base: string) => Promise<void>) {
  await new Promise<void>((r) => w.server.listen(0, '127.0.0.1', r));
  try { await fn(`http://127.0.0.1:${(w.server.address() as AddressInfo).port}`); } finally { w.server.close(); }
}
const up = (base: string, token: string | null, item: string, body: Buffer, type = 'image/jpeg') =>
  fetch(`${base}/?item_id=${item}`, { method: 'POST', headers: { ...(token ? { 'x-case-token': token } : {}), 'content-type': type }, body: new Uint8Array(body) });

test('upload, view and delete through the API with the case token', async () => {
  const w = world();
  await run(w, async (b) => {
    const bytes = jpeg(3000);
    const r = await up(b, 'token-a', ITEM_A, bytes);
    assert.equal(r.status, 201);
    const v = (await r.json()) as any;
    assert.equal(v.caseId, CASE_A); assert.equal(v.itemId, ITEM_A); assert.ok(!('storageKey' in v), 'storage key never leaves the server');
    const g = await fetch(`${b}/?id=${v.id}`, { headers: { 'x-case-token': 'token-a' } });
    assert.equal(g.status, 200);
    assert.equal(g.headers.get('content-type'), 'image/jpeg');
    assert.match(g.headers.get('cache-control')!, /private, no-store/);
    assert.equal(g.headers.get('x-content-type-options'), 'nosniff');
    assert.deepEqual(Buffer.from(await g.arrayBuffer()), bytes);
    const d = await fetch(`${b}/?id=${v.id}`, { method: 'DELETE', headers: { 'x-case-token': 'token-a' } });
    assert.equal(d.status, 200);
    assert.equal((await fetch(`${b}/?id=${v.id}`, { headers: { 'x-case-token': 'token-a' } })).status, 404);
  });
});

test('no token, wrong token and another case token never reach photos', async () => {
  const w = world();
  await run(w, async (b) => {
    const mine = (await (await up(b, 'token-a', ITEM_A, jpeg())).json()) as any;
    assert.equal((await up(b, null, ITEM_A, jpeg())).status, 401);
    assert.equal((await up(b, 'token-b', ITEM_A, jpeg())).status, 404, 'case B cannot upload into case A');
    assert.equal((await up(b, 'wrong', ITEM_A, jpeg())).status, 404);
    assert.equal((await fetch(`${b}/?id=${mine.id}`)).status, 401);
    assert.equal((await fetch(`${b}/?id=${mine.id}`, { headers: { 'x-case-token': 'token-b' } })).status, 404, 'case B cannot view A photo');
    assert.equal((await fetch(`${b}/?id=${mine.id}`, { method: 'DELETE', headers: { 'x-case-token': 'token-b' } })).status, 404, 'case B cannot delete A photo');
    assert.equal(w.repo.rows.get(mine.id)!.status, 'stored', 'photo untouched by foreign delete');
    assert.equal((await fetch(`${b}/?id=${mine.id}`, { headers: { 'x-case-token': 'admin-secret' } })).status, 200, 'server token may read');
  });
});

test('API fails closed without server token', async () => {
  const w = world();
  const s = createServer(createEvidenceHandler({ apiToken: () => undefined, repo: () => ({}) as CaseRepository, service: () => ({}) as EvidenceService }));
  await new Promise<void>((r) => s.listen(0, '127.0.0.1', r));
  try { assert.equal((await fetch(`http://127.0.0.1:${(s.address() as AddressInfo).port}/`)).status, 503); } finally { s.close(); }
  w.server.close();
});

test('bad files: HEIC, renamed non-image, oversize and wrong declared type get clear errors', async () => {
  const w = world();
  await run(w, async (b) => {
    const r1 = await up(b, 'token-a', ITEM_A, heic(), 'image/heic');
    assert.equal(r1.status, 415); assert.match(((await r1.json()) as any).error, /HEIC/);
    assert.equal((await up(b, 'token-a', ITEM_A, Buffer.from('<?php echo 1; ?> not an image at all'), 'image/jpeg')).status, 415);
    assert.equal((await up(b, 'token-a', ITEM_A, jpeg(200_000))).status, 413);
    assert.equal((await up(b, 'token-a', ITEM_A, jpeg(), 'text/html')).status, 415);
    assert.equal((await up(b, 'token-a', ITEM_A, Buffer.alloc(0))).status, 400);
    assert.equal(w.repo.rows.size, 0);
  });
});

test('storage outage answers 503 with a friendly message and leaves nothing behind', async () => {
  const w = world();
  w.storage.failPut = true;
  await run(w, async (b) => {
    const r = await up(b, 'token-a', ITEM_A, jpeg());
    assert.equal(r.status, 503); assert.match(((await r.json()) as any).error, /storage is unavailable/i);
    assert.equal(w.repo.rows.size, 0);
  });
  const nc = world({ notConfigured: true });
  await run(nc, async (b) => assert.equal((await up(b, 'token-a', ITEM_A, jpeg())).status, 503));
});

test('invalid ids are rejected', async () => {
  const w = world();
  await run(w, async (b) => {
    assert.equal((await fetch(`${b}/?id=nope`, { headers: { 'x-case-token': 'admin-secret' } })).status, 400);
    assert.equal((await fetch(`${b}/?id=nope`, { headers: { 'x-case-token': 'token-a' } })).status, 401);
    assert.equal((await fetch(`${b}/?id=${CASE_A}`, { method: 'PUT', headers: { 'x-case-token': 'admin-secret' } })).status, 404);
  });
});
