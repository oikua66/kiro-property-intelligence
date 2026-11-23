import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { assertTestBranch } from '../../../scripts/neon-guard';
import { createNeonPool, NeonPropertyMemoryRepository } from '../../../modules/storage/neon';
import { NeonCaseRepository, createCaseHandler } from '../../../modules/inspection-case';
import { profile } from './profile.test';

// Live scenarios against the isolated Neon test branch only (see scripts/neon-guard.ts).
const live = process.env.K002_DATABASE_URL && process.env.K002_CONFIRM_TEST_BRANCH === 'yes';
const ADMIN = 'test-server-token-not-a-secret';

class FailingRepo extends NeonCaseRepository {
  protected override async event(): Promise<void> { throw new Error('injected failure after property insert'); }
}

function start(repo: NeonCaseRepository) {
  const server = createServer(createCaseHandler({ apiToken: () => ADMIN, repo: () => repo }));
  return new Promise<{ base: string; close: () => void }>((resolve) =>
    server.listen(0, '127.0.0.1', () => resolve({ base: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, close: () => server.close() })),
  );
}
const caller = (base: string) => async (token: string | null, method: string, qs: string, body?: unknown) => {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (token) headers['x-case-token'] = token;
  const r = await fetch(`${base}/${qs}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, json: (await r.json()) as any };
};

test('Guided inspection on Neon test branch: persistence, resume, profiles, access, atomicity', { skip: !live }, async () => {
  const pool = createNeonPool(assertTestBranch(process.env.K002_DATABASE_URL), 4);
  const props = new NeonPropertyMemoryRepository(pool);
  const repo = new NeonCaseRepository(pool, props);
  const srv = await start(repo);
  const call = caller(srv.base);
  const caseIds: string[] = [];
  // Orphans = case-style properties without a case. Safe under parallel test files (other files never leave such rows).
  const countProps = async () => Number((await pool.query(
    "select count(*) from public.properties p where p.current_record->>'property_id' like 'case-%' and not exists (select 1 from public.inspection_cases c where c.property_id = p.id)")).rows[0].count);
  try {
    // --- create the Serbian house, session, adaptive checklist ---
    const created = await call(ADMIN, 'POST', '', { profile, lang: 'ru' });
    assert.equal(created.status, 201);
    const caseId: string = created.json.case.id;
    const tokenA: string = created.json.accessToken;
    caseIds.push(caseId);
    assert.ok(tokenA && !JSON.stringify(created.json.case).includes('access_hash'));
    const sessionId = (await call(tokenA, 'POST', `?id=${caseId}&action=session`, { lang: 'sr' })).json.id;
    const seeded = await call(tokenA, 'POST', `?action=seed&session_id=${sessionId}`);
    assert.equal(seeded.status, 201);
    assert.ok(seeded.json.length >= 20, `seeded ${seeded.json.length}`);
    assert.ok(seeded.json.every((i: any) => i.status === 'not_checked'));

    // --- every item persisted in Neon with a status; comment on one ---
    const cycle = ['ok', 'attention', 'not_applicable', 'ok'];
    for (const [n, it] of seeded.json.entries()) {
      const patch: any = { status: cycle[n % cycle.length] };
      if (n === 1) patch.comment = 'Observed a stain near the corner; recommended follow-up with a specialist.';
      assert.equal((await call(tokenA, 'PATCH', `?action=item&item_id=${it.id}`, patch)).status, 200);
    }
    assert.equal((await call(tokenA, 'PATCH', `?action=item&item_id=${seeded.json[0].id}`, { status: 'unchecked' })).status, 400, 'old vocabulary refused');

    // --- "page refresh": brand-new handler + repository over a fresh pool, same stored token ---
    const pool2 = createNeonPool(process.env.K002_DATABASE_URL, 2);
    const srv2 = await start(new NeonCaseRepository(pool2, new NeonPropertyMemoryRepository(pool2)));
    try {
      const again = await caller(srv2.base)(tokenA, 'GET', `?id=${caseId}`);
      assert.equal(again.status, 200);
      const a = again.json;
      assert.equal(a.sessions.filter((s: any) => s.status === 'active').length, 1);
      assert.equal(a.checklist.length, seeded.json.length);
      assert.ok(a.checklist.every((i: any) => i.sessionId === sessionId && i.caseId === caseId && i.status !== 'not_checked'));
      assert.equal(a.checklist[1].comment.startsWith('Observed a stain'), true);
      assert.equal(a.checklist[0].titleI18n.sr.length > 3, true);
      assert.equal(a.checklist.find((i: any) => i.code === 'roof-cover').basis, 'unknown');
      assert.equal(a.checklist.find((i: any) => i.code === 'heat-source').basis, 'claimed');
      const updates = a.events.filter((e: any) => e.eventType === 'checklist.item_updated');
      assert.equal(updates.length, seeded.json.length + 0, 'one history event per update');
      assert.equal(a.propertyRecord.property.floors, 2);
      assert.equal(a.propertyRecord.systems.roof, undefined, 'unknown roof not invented in M0 record');
    } finally { srv2.close(); await pool2.end(); }

    // --- access control: foreign case, no token, wrong token, case token cannot create ---
    const other = await call(ADMIN, 'POST', '', { profile: { ...profile, type: 'apartment', floors: 1, area_m2: 55 }, lang: 'en' });
    const caseB: string = other.json.case.id; caseIds.push(caseB);
    assert.equal((await call(tokenA, 'GET', `?id=${caseB}`)).status, 404, 'token A cannot open case B');
    assert.equal((await call(null, 'GET', `?id=${caseA(caseId)}`)).status, 401);
    assert.equal((await call('wrong', 'GET', `?id=${caseId}`)).status, 404);
    assert.equal((await call(tokenA, 'POST', '', { profile })).status, 403);
    const sessB = (await call(other.json.accessToken, 'POST', `?id=${caseB}&action=session`, {})).json.id;
    assert.equal((await call(tokenA, 'POST', `?action=seed&session_id=${sessB}`)).status, 404, 'token A cannot seed B session');
    assert.equal((await call(ADMIN, 'GET', `?id=${caseB}`)).status, 200, 'server token may read');

    // --- different profiles produce different checklists, stored per session ---
    const seedB = (await call(other.json.accessToken, 'POST', `?action=seed&session_id=${sessB}`)).json;
    assert.ok(seedB.length < seeded.json.length && seedB.length >= 10);
    assert.ok(!seedB.some((i: any) => i.code.startsWith('roof')) && seedB.some((i: any) => i.code === 'apt-balcony'));

    // --- atomic create: injected failure leaves no orphan property ---
    const before = await countProps();
    const bad = new FailingRepo(pool, props);
    await assert.rejects(bad.createCase({ profile: profile as any }));
    assert.equal(before, 0);
    assert.equal(await countProps(), 0, 'no orphan property after failed case creation');

    // --- atomic profile update: version conflict leaves M3 history untouched ---
    const propId = created.json.case.propertyId;
    const snapsBefore = (await props.listSnapshots(propId)).length;
    assert.equal((await call(tokenA, 'PATCH', `?id=${caseId}`, { profile: { area_m2: 142 }, expected_version: 99 })).status, 409);
    assert.equal((await props.listSnapshots(propId)).length, snapsBefore);
    assert.equal((await call(tokenA, 'PATCH', `?id=${caseId}`, { profile: { area_m2: 142 }, expected_version: 1 })).status, 200);
    const snaps = await props.listSnapshots(propId);
    assert.equal(snaps.length, snapsBefore + 1);
    assert.ok(snaps.some((s) => (s.record as any).property.area_m2 === 160), 'old claim preserved in M3 history');
  } finally {
    srv.close();
    for (const id of caseIds) {
      const r = await pool.query('select property_id from public.inspection_cases where id = $1', [id]);
      await pool.query('delete from public.inspection_cases where id = $1', [id]);
      if (r.rows[0]) await pool.query('delete from public.properties where id = $1', [r.rows[0].property_id]);
    }
    await pool.end();
  }
});

const caseA = (id: string) => id;
