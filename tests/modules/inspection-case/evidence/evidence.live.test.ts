import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { assertTestBranch } from '../../../../scripts/neon-guard';
import { createNeonPool, NeonPropertyMemoryRepository } from '../../../../modules/storage/neon';
import { NeonCaseRepository, createCaseHandler } from '../../../../modules/inspection-case';
import { EvidenceService, NeonEvidenceRepository, createEvidenceHandler } from '../../../../modules/inspection-case/evidence';
import { profile } from '../profile.test';
import { FlakyStorage, jpeg, png } from './helpers';

// Live scenario: real Neon `development` branch + isolated in-memory object store (no real Blob used).
const live = process.env.K002_DATABASE_URL && process.env.K002_CONFIRM_TEST_BRANCH === 'yes';
const ADMIN = 'evidence-test-server-token';

test('photo evidence on Neon: upload, reopen, several per item, access control, delete, history', { skip: !live }, async () => {
  const pool = createNeonPool(assertTestBranch(process.env.K002_DATABASE_URL), 4);
  const cases = new NeonCaseRepository(pool, new NeonPropertyMemoryRepository(pool));
  const storage = new FlakyStorage();
  const svc = new EvidenceService(new NeonEvidenceRepository(pool), storage, { log: () => undefined });
  const caseSrv = createServer(createCaseHandler({ apiToken: () => ADMIN, repo: () => cases }));
  const evSrv = createServer(createEvidenceHandler({ apiToken: () => ADMIN, repo: () => cases, service: () => svc }));
  await Promise.all([caseSrv, evSrv].map((s) => new Promise<void>((r) => s.listen(0, '127.0.0.1', r))));
  const caseBase = `http://127.0.0.1:${(caseSrv.address() as AddressInfo).port}`;
  const evBase = `http://127.0.0.1:${(evSrv.address() as AddressInfo).port}`;
  const j = async (token: string, method: string, qs: string, body?: unknown) => {
    const r = await fetch(`${caseBase}/${qs}`, { method, headers: { 'x-case-token': token }, body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, json: (await r.json()) as any };
  };
  const upload = (token: string, itemId: string, bytes: Buffer, type = 'image/jpeg') =>
    fetch(`${evBase}/?item_id=${itemId}`, { method: 'POST', headers: { 'x-case-token': token, 'content-type': type }, body: new Uint8Array(bytes) });
  const created: string[] = [];
  try {
    const a = (await j(ADMIN, 'POST', '', { profile })).json;
    const b = (await j(ADMIN, 'POST', '', { profile: { ...profile, area_m2: 90 } })).json;
    created.push(a.case.id, b.case.id);
    const sa = (await j(a.accessToken, 'POST', `?id=${a.case.id}&action=session`, {})).json.id;
    const sb = (await j(b.accessToken, 'POST', `?id=${b.case.id}&action=session`, {})).json.id;
    const itemsA = (await j(a.accessToken, 'POST', `?action=seed&session_id=${sa}`)).json as any[];
    const itemsB = (await j(b.accessToken, 'POST', `?action=seed&session_id=${sb}`)).json as any[];
    const item = itemsA.find((i) => i.code === 'walls-cracks')!;

    // --- upload several photos to one item; reopen after a "restart" (fresh handler objects, same Neon + store) ---
    const photos = [jpeg(4000), png(3000), jpeg(2500)];
    const ids: string[] = [];
    for (const p of photos) {
      const r = await upload(a.accessToken, item.id, p, p[0] === 0x89 ? 'image/png' : 'image/jpeg');
      assert.equal(r.status, 201);
      ids.push(((await r.json()) as any).id);
    }
    assert.equal((await upload(a.accessToken, item.id, photos[0])).status, 409, 'same image twice on one item');
    const agg = (await j(a.accessToken, 'GET', `?id=${a.case.id}`)).json;
    assert.equal(agg.evidence.length, 3);
    assert.ok(agg.evidence.every((e: any) => e.itemId === item.id && e.status === 'stored' && e.sha256.length === 64 && e.sizeBytes > 0 && !('storageKey' in e)));
    for (const [n, id] of ids.entries()) {
      const g = await fetch(`${evBase}/?id=${id}`, { headers: { 'x-case-token': a.accessToken } });
      assert.equal(g.status, 200);
      assert.deepEqual(Buffer.from(await g.arrayBuffer()), photos[n]);
    }
    const row = await pool.query('select storage_key, mime_type, size_bytes, status, storage_backend from public.inspection_evidence where id = $1', [ids[1]]);
    assert.equal(row.rows[0].mime_type, 'image/png'); assert.equal(Number(row.rows[0].size_bytes), photos[1].length);
    assert.equal(row.rows[0].storage_backend, 'flaky-memory');

    // --- isolation between cases ---
    assert.equal((await fetch(`${evBase}/?id=${ids[0]}`, { headers: { 'x-case-token': b.accessToken } })).status, 404);
    assert.equal((await upload(b.accessToken, item.id, jpeg())).status, 404, 'case B cannot attach to case A item');
    assert.equal((await fetch(`${evBase}/?id=${ids[0]}`, { method: 'DELETE', headers: { 'x-case-token': b.accessToken } })).status, 404);
    assert.equal((await fetch(`${evBase}/?id=${ids[0]}`)).status, 401);
    assert.equal((await j(b.accessToken, 'GET', `?id=${b.case.id}`)).json.evidence.length, 0);
    const itemB = itemsB[0];
    assert.equal((await upload(b.accessToken, itemB.id, photos[0])).status, 201, 'same bytes on another case/item is a separate photo');

    // --- limit of 10 per item, enforced under concurrency ---
    const results = await Promise.all(Array.from({ length: 9 }, () => upload(a.accessToken, item.id, jpeg(1500 + Math.floor(Math.random() * 500)))));
    const ok = results.filter((r) => r.status === 201).length;
    assert.equal(ok, 7, '3 existing + 7 = 10 photos; the rest are refused');
    assert.equal(results.filter((r) => r.status === 409).length, 2);
    const count = await pool.query("select count(*) from public.inspection_evidence where item_id = $1 and status <> 'deleted'", [item.id]);
    assert.equal(Number(count.rows[0].count), 10);

    // --- storage outage: nothing visible, nothing stored ---
    storage.failPut = true;
    const before = storage.inner.objects.size;
    const down = await upload(b.accessToken, itemB.id, jpeg(1234));
    assert.equal(down.status, 503);
    storage.failPut = false;
    assert.equal(storage.inner.objects.size, before);
    assert.equal(Number((await pool.query("select count(*) from public.inspection_evidence where case_id = $1 and status = 'pending'", [b.case.id])).rows[0].count), 0);

    // --- delete: gone at once, row kept as history, storage cleaned, history events written ---
    const del = await fetch(`${evBase}/?id=${ids[0]}`, { method: 'DELETE', headers: { 'x-case-token': a.accessToken } });
    assert.equal(del.status, 200);
    assert.equal((await fetch(`${evBase}/?id=${ids[0]}`, { headers: { 'x-case-token': a.accessToken } })).status, 404);
    const gone = await pool.query('select status, storage_removed, deleted_at from public.inspection_evidence where id = $1', [ids[0]]);
    assert.equal(gone.rows[0].status, 'deleted'); assert.equal(gone.rows[0].storage_removed, true); assert.ok(gone.rows[0].deleted_at);
    assert.equal((await j(a.accessToken, 'GET', `?id=${a.case.id}`)).json.evidence.some((e: any) => e.id === ids[0]), false);
    const events = (await j(a.accessToken, 'GET', `?id=${a.case.id}`)).json.events.map((e: any) => e.eventType);
    assert.ok(events.filter((t: string) => t === 'evidence.added').length >= 10 && events.includes('evidence.deleted'));
    // a deleted image can be attached again
    assert.equal((await upload(a.accessToken, item.id, photos[0])).status, 201);

    // --- storage failure on delete is retried by sweep ---
    storage.failDelete = true;
    assert.equal((await fetch(`${evBase}/?id=${ids[2]}`, { method: 'DELETE', headers: { 'x-case-token': a.accessToken } })).status, 200);
    assert.equal((await fetch(`${evBase}/?id=${ids[2]}`, { headers: { 'x-case-token': a.accessToken } })).status, 404);
    storage.failDelete = false;
    assert.equal((await svc.sweep()).purged >= 1, true);
  } finally {
    caseSrv.close(); evSrv.close();
    for (const id of created) {
      const r = await pool.query('select property_id from public.inspection_cases where id = $1', [id]);
      await pool.query('delete from public.inspection_cases where id = $1', [id]);
      if (r.rows[0]) await pool.query('delete from public.properties where id = $1', [r.rows[0].property_id]);
    }
    await pool.end();
  }
});
