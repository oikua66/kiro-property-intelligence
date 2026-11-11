import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { assertTestBranch } from '../../../scripts/neon-guard';
import { createNeonPool, NeonPropertyMemoryRepository } from '../../../modules/storage/neon';
import { NeonCaseRepository, createCaseHandler } from '../../../modules/inspection-case';
import { profile } from './profile.test';

// Live scenario against the isolated Neon test branch only.
//   node --env-file=.env.k002 ... with K002_CONFIRM_TEST_BRANCH=yes
const live = process.env.K002_DATABASE_URL && process.env.K002_CONFIRM_TEST_BRANCH === 'yes';

test('Inspection Case scenario through the server API on Neon test branch', { skip: !live }, async () => {
  const pool = createNeonPool(assertTestBranch(process.env.K002_DATABASE_URL), 3);
  const props = new NeonPropertyMemoryRepository(pool);
  const repo = new NeonCaseRepository(pool, props);
  const token = 'test-token-not-a-secret';
  const server = createServer(createCaseHandler({ apiToken: () => token, repo: () => repo }));
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const call = async (method: string, qs: string, body?: unknown) => {
    const r = await fetch(`${base}/${qs}`, { method, headers: { 'x-case-token': token, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, json: (await r.json()) as any };
  };
  let caseId: string | undefined;
  let propertyId: string | undefined;
  try {
    // 1-2. create from the house profile, stored in Neon
    const created = await call('POST', '', { profile, lang: 'ru' });
    assert.equal(created.status, 201);
    caseId = created.json.case.id; propertyId = created.json.case.propertyId;
    assert.equal(created.json.case.profile.area_m2, 160);
    assert.equal(created.json.propertyRecord.property.floors, 2);
    assert.equal(created.json.propertyRecord.location.country, 'Serbia');

    // 3. session
    const sess = await call('POST', `?id=${caseId}&action=session`, { lang: 'sr' });
    assert.equal(sess.status, 201);
    const sessionId = sess.json.id;

    // 4. seeded + manual checklist item, update one
    const seeded = await call('POST', `?action=seed&session_id=${sessionId}`);
    assert.equal(seeded.status, 201);
    assert.ok(seeded.json.length >= 10, 'house checklist seeded');
    const manual = await call('POST', `?action=item&session_id=${sessionId}`, { code: 'basement-damp', section: 'Дом', title: 'Подвал: пятна влаги' });
    assert.equal(manual.status, 201);
    assert.equal((await call('POST', `?action=item&session_id=${sessionId}`, { code: 'basement-damp', section: 's', title: 't' })).status, 409);
    const upd = await call('PATCH', `?action=item&item_id=${manual.json.id}`, { status: 'attention', comment: 'Observed stain near corner; recommended follow-up by a specialist.' });
    assert.equal(upd.status, 200);
    assert.equal((await call('PATCH', `?action=item&item_id=${manual.json.id}`, { status: 'bogus' })).status, 400);

    // profile update keeps history (M3 snapshot) and bumps version
    const patched = await call('PATCH', `?id=${caseId}`, { profile: { area_m2: 142 }, expected_version: 1 });
    assert.equal(patched.status, 200);
    assert.equal(patched.json.case.version, 2);
    assert.equal((await call('PATCH', `?id=${caseId}`, { profile: { area_m2: 150 }, expected_version: 1 })).status, 409);

    // 5-6. re-read, history and relations
    const again = await call('GET', `?id=${caseId}`);
    assert.equal(again.status, 200);
    const a = again.json;
    assert.equal(a.case.status, 'in_inspection');
    assert.equal(a.case.profile.area_m2, 142);
    assert.equal(a.propertyRecord.property.area_m2, 142);
    assert.equal(a.sessions.length, 1);
    assert.equal(a.sessions[0].id, sessionId);
    const item = a.checklist.find((i: any) => i.code === 'basement-damp');
    assert.equal(item.status, 'attention');
    assert.equal(item.sessionId, sessionId);
    assert.equal(item.caseId, caseId);
    assert.ok(a.checklist.every((i: any) => i.sessionId === sessionId));
    assert.deepEqual(a.events.map((e: any) => e.eventType).filter((t: string, i: number, arr: string[]) => arr.indexOf(t) === i),
      ['case.created', 'session.started', 'checklist.seeded', 'checklist.item_added', 'checklist.item_updated', 'case.profile_updated']);
    const upEv = a.events.find((e: any) => e.eventType === 'checklist.item_updated');
    assert.equal(upEv.payload.from_status, 'unchecked');
    assert.equal(upEv.payload.to_status, 'attention');

    const snaps = await props.listSnapshots(propertyId!);
    assert.equal(snaps.length, 2, 'M3 snapshot kept for old claim');
    assert.ok(snaps.some((s) => (s.record as any).property.area_m2 === 160));
    assert.equal((await props.listEvents(propertyId!)).length, 2);

    assert.equal((await call('GET', '?id=00000000-0000-4000-8000-000000000000')).status, 404);
  } finally {
    server.close();
    if (caseId) await pool.query('delete from public.inspection_cases where id = $1', [caseId]);
    if (propertyId) await pool.query('delete from public.properties where id = $1', [propertyId]);
    await pool.end();
  }
});
