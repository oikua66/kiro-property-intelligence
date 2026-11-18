import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { NeonCaseRepository, createCaseHandler } from '../../../modules/inspection-case';
import { NeonPropertyMemoryRepository } from '../../../modules/storage/neon';
import { createCasePool } from './case-pgmem';
import { generateAdaptiveChecklist } from '../../../modules/inspection-case/checklist-rules';

// Offline end-to-end through the real case API and real repositories on in-memory Postgres (pg-mem).
// No remote database is written. Live Neon persistence is a separate, authorized step.
const ADMIN = 'k009-server-token';

async function start() {
  const pool = createCasePool();
  const repo = new NeonCaseRepository(pool, new NeonPropertyMemoryRepository(pool));
  const server = createServer(createCaseHandler({ apiToken: () => ADMIN, repo: () => repo }));
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
  const call = async (token: string | null, method: string, qs: string, body?: unknown) => {
    const r = await fetch(base + qs, { method, headers: { ...(token ? { 'x-case-token': token } : {}), 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: r.status, json: (await r.json().catch(() => null)) as any };
  };
  return { pool, repo, server, call };
}

test('demo apartment and house become separate cases with provenance, conflicts, overview and different checklists', async () => {
  const w = await start();
  try {
    const a = await w.call(ADMIN, 'POST', '', { intake: { fixture: 'apartment' }, lang: 'ru' });
    const h = await w.call(ADMIN, 'POST', '', { intake: { fixture: 'house' }, lang: 'sr' });
    assert.equal(a.status, 201); assert.equal(h.status, 201);
    assert.equal(a.json.case.profile.type, 'apartment'); assert.equal(h.json.case.profile.type, 'house');
    assert.equal(a.json.case.profile.area_m2, 54, 'registered area, the conflict is kept separately');
    assert.equal(a.json.overview.schemaVersion, 'overview-v0.1');

    // M0 record and M3 provenance
    const recA = a.json.propertyRecord;
    assert.equal(recA.sources.length, 4); assert.equal(recA.data_quality.conflicts.length, 2);
    assert.deepEqual(recA.data_quality.unknown_fields.sort(), ['energy_certificate', 'rooms']);
    const srcRows = (await w.pool.query('select source_type, raw_payload from property_sources where property_id = $1 order by source_type', [a.json.case.propertyId])).rows;
    assert.deepEqual(srcRows.map((r) => r.source_type).sort(), ['listing_text', 'official_record', 'seller_statement', 'structured']);
    const listing = srcRows.find((r) => r.source_type === 'listing_text')!;
    assert.match(listing.raw_payload.original, /^Prodaje se stan/); assert.equal(listing.raw_payload.extraction, 'extracted');
    const conflicts = (await w.pool.query('select field_path, status from property_conflicts where property_id = $1 order by field_path', [a.json.case.propertyId])).rows;
    assert.deepEqual(conflicts.map((c) => [c.field_path, c.status]), [['property.area_m2', 'open'], ['property.rooms', 'open']]);
    const hUrl = (await w.pool.query("select source_url, raw_payload from property_sources where property_id = $1 and source_type = 'url'", [h.json.case.propertyId])).rows[0];
    assert.equal(hUrl.raw_payload.extraction, 'unsupported');

    // overview readable later by the case owner only
    const ovA = await w.call(a.json.accessToken, 'GET', `?id=${a.json.case.id}&action=overview`);
    assert.equal(ovA.status, 200); assert.equal(ovA.json.identity.propertyType, 'apartment');
    assert.equal((await w.call(h.json.accessToken, 'GET', `?id=${a.json.case.id}&action=overview`)).status, 404, 'house token cannot read the apartment overview');
    assert.equal((await w.call(null, 'GET', `?id=${a.json.case.id}&action=overview`)).status, 401);
    assert.equal((await w.call(a.json.accessToken, 'GET', `?id=${a.json.case.id}`)).json.events.some((e: any) => e.eventType === 'intake.analyzed'), true);

    // The stored case profile drives the existing adaptive checklist (seeding itself is covered by the K-004 live
    // test on real Postgres; pg-mem lacks jsonb_to_recordset used by the bulk seed).
    const stored = async (c: any) => (await w.call(c.accessToken, 'GET', `?id=${c.case.id}`)).json.case.profile;
    const ca = generateAdaptiveChecklist(await stored(a.json)).map((i) => i.code);
    const ch = generateAdaptiveChecklist(await stored(h.json)).map((i) => i.code);
    assert.ok(ca.includes('apt-top-floor') && ca.includes('apt-building-services') && !ca.includes('roof-cover'));
    assert.ok(ch.includes('sewage-septic') && ch.includes('house-basement') && !ch.some((c: string) => c.startsWith('apt-')));

    // observations are kept and editable in any order (existing item API)
    const s = (await w.call(a.json.accessToken, 'POST', `?id=${a.json.case.id}&action=session`, {})).json;
    const top = generateAdaptiveChecklist(await stored(a.json)).find((i) => i.code === 'apt-top-floor')!;
    const last = (await w.call(a.json.accessToken, 'POST', `?action=item&session_id=${s.id}`, { code: top.code, section: top.element, title: top.title.en, guidance: top.guidance.en })).json;
    assert.equal(last.caseId, a.json.case.id);
    // (the single-statement status update uses a writable CTE that pg-mem cannot run; it is covered by the K-004 live test)
    assert.equal((await w.call(h.json.accessToken, 'PATCH', `?action=item&item_id=${last.id}`, { status: 'ok' })).status, 404, 'other case cannot edit');
    assert.equal((await w.call(a.json.accessToken, 'GET', `?id=${a.json.case.id}`)).json.checklist.length, 1, 'item stored with the case');
  } finally { w.server.close(); }
});

test('pasted sources work; too little information returns 422 with the overview and creates nothing', async () => {
  const w = await start();
  try {
    const ok = await w.call(ADMIN, 'POST', '', { intake: { sources: [{ id: 'paste', kind: 'listing_text', lang: 'en', label: 'Pasted', text: 'Apartment, 63 m2, 2nd floor of 4, lift, gas heating, built in 2004.' }] } });
    assert.equal(ok.status, 201);
    assert.equal(ok.json.case.profile.unit_floor, 2); assert.equal(ok.json.case.profile.has_elevator, true);
    const thin = await w.call(ADMIN, 'POST', '', { intake: { sources: [{ id: 'p', kind: 'listing_text', label: 'x', text: 'A beautiful home near the river.' }] } });
    assert.equal(thin.status, 422); assert.equal(thin.json.overview.identity.propertyType, 'unknown');
    assert.equal(Number((await w.pool.query('select count(*) as n from inspection_cases')).rows[0].n), 1, 'no case for the thin input');
  } finally { w.server.close(); }
});

test('intake API: server token only, validation errors, cases without intake have no overview', async () => {
  const w = await start();
  try {
    const plain = (await w.call(ADMIN, 'POST', '', { profile: { country: 'Serbia', type: 'house', floors: 1, area_m2: 80 } })).json;
    assert.equal((await w.call(plain.accessToken, 'GET', `?id=${plain.case.id}&action=overview`)).status, 404, 'K-004 cases keep working, no overview');
    assert.equal((await w.call(plain.accessToken, 'POST', '', { intake: { fixture: 'house' } })).status, 403, 'case token cannot create cases');
    assert.equal((await w.call(ADMIN, 'POST', '', { intake: { fixture: 'castle' } })).status, 400);
    assert.equal((await w.call(ADMIN, 'POST', '', { intake: null })).status, 400);
    assert.equal((await w.call(ADMIN, 'POST', '', { intake: { sources: [] } })).status, 400);
    assert.equal((await w.call(ADMIN, 'POST', '', { intake: { sources: [{ kind: 'scrape' }] } })).status, 400);
  } finally { w.server.close(); }
});
