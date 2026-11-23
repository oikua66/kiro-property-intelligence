import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NeonPropertyMemoryRepository, createNeonPool } from '../../../modules/storage/neon';
import { assertTestBranch } from '../../../scripts/neon-guard';

// Offline checks always run. The live test needs an isolated Neon TEST branch:
//   K002_DATABASE_URL=<test branch url> K002_CONFIRM_TEST_BRANCH=yes
// It never reads DATABASE_URL (production) on purpose.
const fixture = JSON.parse(readFileSync('fixtures/cases/serbia-house-160.json', 'utf8'));

test('fixture is a fictional M0 v0.1 record with required fields', () => {
  const r = fixture.record;
  assert.equal(r.schema_version, '0.1');
  assert.ok(r.property_id && r.status && Array.isArray(r.sources) && r.data_quality?.conflicts);
  assert.equal(r.property.floors, 2);
  assert.equal(r.property.area_m2, 160);
  assert.equal(r.location.country, 'Serbia');
  assert.match(fixture._note, /FICTIONAL/);
});

test('Supabase originals and Neon migration have the same tables', () => {
  const neon = readFileSync('infra/database/neon/20261111000000_property_memory_v0_1_postgres.sql', 'utf8');
  for (const t of ['properties', 'property_sources', 'property_events', 'property_snapshots', 'property_conflicts']) {
    assert.match(neon, new RegExp(`create table if not exists public\\.${t}\\b`));
  }
  const code = neon.split('\n').filter((l) => !l.trim().startsWith('--')).join('\n');
  assert.doesNotMatch(code, /service_role|row level security|\bgrant\b/i);
});

const url = process.env.K002_DATABASE_URL;
const live = url && process.env.K002_CONFIRM_TEST_BRANCH === 'yes';

test('live Neon test branch: create/read/update, 2 snapshots, 2 events, conflict kept', { skip: !live }, async () => {
  const pool = createNeonPool(assertTestBranch(url), 2);
  const repo = new NeonPropertyMemoryRepository(pool);
  let id: string | undefined;
  try {
    id = await repo.create({
      schemaVersion: '0.1',
      record: fixture.record,
      sources: fixture.sources,
      reason: 'k002_test_create',
    });
    assert.deepEqual(await repo.get(id), fixture.record);

    const patched = { ...fixture.record, property: { ...fixture.record.property, ...fixture.update_with_conflict.record_patch.property } };
    await repo.update({
      propertyId: id,
      schemaVersion: '0.1',
      record: patched,
      conflicts: fixture.update_with_conflict.conflicts,
      reason: fixture.update_with_conflict.reason,
    });

    assert.equal((await repo.get(id))?.property && (await repo.get(id) as any).property.area_m2, 142);
    const snaps = await repo.listSnapshots(id);
    const events = await repo.listEvents(id);
    assert.equal(snaps.length, 2);
    assert.equal(events.length, 2);
    assert.deepEqual(events.map((e) => e.eventType).sort(), ['property.created', 'property.updated']);
    assert.ok(snaps.some((s) => (s.record as any).property.area_m2 === 160), 'old claim kept in history');
    const conflicts = await repo.listConflicts(id);
    assert.equal(conflicts.length, 1);
    assert.equal(conflicts[0].fieldPath, 'property.area_m2');
    assert.equal(conflicts[0].claims.length, 2);
    assert.equal((await repo.listSources(id)).length, 1);

    await assert.rejects(repo.update({ propertyId: '00000000-0000-0000-0000-000000000000', schemaVersion: '0.1', record: {} }));
  } finally {
    if (id) await pool.query('delete from public.properties where id = $1', [id]); // cascade cleanup of test rows
    await repo.close();
  }
});
