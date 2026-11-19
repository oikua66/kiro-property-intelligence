import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { client, SERVER_TOKEN, startWorld } from './world';

// K-016 AC3–AC6, AC9, AC10 — offline (pg-mem, real handlers, in-memory photo store). Not a live Neon test.
const jpeg = () => new Uint8Array(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(3000, 7)]));

async function twoUsers() {
  const w = await startWorld();
  const a = client(w), b = client(w);
  await a.signIn('anna.test@example.org');
  await b.signIn('boris.test@example.org');
  return { w, a, b };
}

test('AC3: A creates a research from intake; it is in A\'s portfolio only; no case token reaches the browser', async () => {
  const { w, a, b } = await twoUsers();
  try {
    const r = await a.call('POST', '/api/case', { intake: { fixture: 'apartment' }, lang: 'en' });
    assert.equal(r.status, 201);
    assert.equal(r.json.accessToken, undefined, 'no case token for portfolio cases');
    assert.ok(r.json.overview, 'free overview returned');
    const pa = await a.call('GET', '/api/account?action=portfolio');
    assert.equal(pa.json.entries.length, 1);
    assert.equal(pa.json.entries[0].caseId, r.json.case.id);
    assert.equal(pa.json.entries[0].summary.type, 'apartment');
    assert.equal((await b.call('GET', '/api/account?action=portfolio')).json.entries.length, 0);
    // raw profile creation is not the client path
    assert.equal((await a.call('POST', '/api/case', { profile: { country: 'RS', type: 'house', floors: 1, area_m2: 90 } })).status, 400);
    // the owner works on the case with the session only
    const s = await a.call('POST', `/api/case?id=${r.json.case.id}&action=session`, { lang: 'en' });
    assert.equal(s.status, 201);
    // (checklist seeding uses SQL pg-mem cannot run; a single item is added instead)
    const it = await a.call('POST', `/api/case?action=item&session_id=${s.json.id}`, { code: 'walls.cracks', section: 'Walls', title: 'Cracks' });
    assert.equal(it.status, 201);
    // (PATCH of an item uses SQL pg-mem cannot parse; its access check is covered for B in the next test)
  } finally { await w.close(); }
});

test('AC4–AC6: B cannot read or change A\'s case, items, photos, questions or report — by UUID or by case token', async () => {
  const { w, a, b } = await twoUsers();
  try {
    const c = (await a.call('POST', '/api/case', { intake: { fixture: 'house' } })).json.case.id as string;
    const s = (await a.call('POST', `/api/case?id=${c}&action=session`, {})).json.id as string;
    const item = (await a.call('POST', `/api/case?action=item&session_id=${s}`, { code: 'roof.leaks', section: 'Roof', title: 'Leaks' })).json.id as string;
    // pg-mem cannot run the upload SQL (jsonb_build_object), so A's photo is stored directly: row + private object.
    const pid = randomUUID(), bytes = Buffer.from(jpeg()), key = `cases/${c}/${pid}.jpg`;
    await w.storage.put(key, bytes, 'image/jpeg');
    await w.pool.query(
      "insert into inspection_evidence(id, case_id, item_id, kind, storage_key, mime_type, sha256, size_bytes, status, storage_backend) values ($1,$2,$3,'photo',$4,'image/jpeg',$5,$6,'stored',$7)",
      [pid, c, item, key, createHash('sha256').update(bytes).digest('hex'), bytes.length, w.storage.backend],
    );
    assert.equal((await a.call('GET', `/api/evidence?id=${pid}`)).status, 200, 'owner reads the photo');
    assert.equal((await a.call('GET', `/api/report?id=${c}&format=json`)).status, 200, 'owner reads the report');
    assert.equal((await a.call('GET', `/api/questions?case_id=${c}`)).status, 200, 'owner lists questions');

    const denied = [
      await b.call('GET', `/api/case?id=${c}`),
      await b.call('GET', `/api/case?id=${c}&action=overview`),
      await b.call('PATCH', `/api/case?action=item&item_id=${item}`, { status: 'ok' }),
      await b.call('POST', `/api/case?id=${c}&action=session`, {}),
      await b.call('GET', `/api/evidence?id=${pid}`),
      await b.call('DELETE', `/api/evidence?id=${pid}`),
      await b.call('POST', `/api/evidence?item_id=${item}`, jpeg(), { 'content-type': 'image/jpeg' }),
      await b.call('GET', `/api/questions?case_id=${c}`),
      await b.call('POST', `/api/questions?case_id=${c}`, { text: 'Is the roof new?' }),
      await b.call('GET', `/api/report?id=${c}&format=html`),
      await b.call('GET', `/api/report?id=${c}&format=pdf`),
    ];
    assert.deepEqual(denied.map((r) => r.status), Array(denied.length).fill(404), 'foreign data answers 404 (existence not disclosed)');
    assert.equal((await a.call('GET', `/api/evidence?id=${pid}`)).status, 200, 'B could not delete the photo');

    // A legacy case token, even the real one of this case, does not open a portfolio case.
    const legacy = await fetch(`${w.base()}/api/case`, { method: 'POST', headers: { 'x-case-token': SERVER_TOKEN, 'content-type': 'application/json' }, body: JSON.stringify({ intake: { fixture: 'house' } }) });
    const lj = (await legacy.json()) as any;
    assert.ok(lj.accessToken, 'server-created legacy case has its own token');
    const withToken = (id: string, token: string) => fetch(`${w.base()}/api/case?id=${id}`, { headers: { 'x-case-token': token } }).then((r) => r.status);
    assert.equal(await withToken(lj.case.id, lj.accessToken), 200, 'legacy token works on its legacy case');
    assert.equal(await withToken(c, lj.accessToken), 404, 'a token of another case does not open A\'s case');
    // Move the legacy case into A's portfolio: its own token stops working; only A's session opens it.
    const pf = (await a.call('GET', '/api/account?action=me')).json.portfolio.id;
    await w.pool.query('insert into portfolio_entries(portfolio_id, case_id, property_id) values ($1,$2,$3)', [pf, lj.case.id, lj.case.propertyId]);
    assert.equal(await withToken(lj.case.id, lj.accessToken), 404, 'case token ignored once the case is in a portfolio');
    assert.equal((await a.call('GET', `/api/case?id=${lj.case.id}`)).status, 200);
    assert.equal((await b.call('GET', `/api/case?id=${lj.case.id}`)).status, 404);
    // B's own session plus A's case token header does not help either
    assert.equal((await b.call('GET', `/api/case?id=${lj.case.id}`, undefined, { 'x-case-token': lj.accessToken })).status, 404);
    // unauthenticated
    assert.equal((await fetch(`${w.base()}/api/case?id=${c}`)).status, 401);
  } finally { await w.close(); }
});

test('AC9: A and B start from the same prepared sample set — separate cases and properties, no cross visibility', async () => {
  const { w, a, b } = await twoUsers();
  try {
    const ca = (await a.call('POST', '/api/case', { intake: { fixture: 'house' } })).json.case;
    const cb = (await b.call('POST', '/api/case', { intake: { fixture: 'house' } })).json.case;
    assert.notEqual(ca.id, cb.id);
    assert.notEqual(ca.propertyId, cb.propertyId, 'today every research has its own property record');
    assert.equal((await a.call('GET', `/api/case?id=${cb.id}`)).status, 404);
    assert.equal((await b.call('GET', `/api/case?id=${ca.id}`)).status, 404);
    const ea = (await a.call('GET', '/api/account?action=portfolio')).json.entries.map((e: any) => e.caseId);
    const eb = (await b.call('GET', '/api/account?action=portfolio')).json.entries.map((e: any) => e.caseId);
    assert.deepEqual(ea, [ca.id]); assert.deepEqual(eb, [cb.id]);
  } finally { await w.close(); }
});

test('AC10: existing flows keep working — server token, legacy case token, K-012b demo path', async () => {
  const { w, a } = await twoUsers();
  try {
    const own = (await a.call('POST', '/api/case', { intake: { fixture: 'apartment' } })).json.case.id;
    const admin = await fetch(`${w.base()}/api/case?id=${own}`, { headers: { 'x-case-token': SERVER_TOKEN } });
    assert.equal(admin.status, 200, 'server token (server side only) still reaches every case');
    const demo = await fetch(`${w.base()}/api/case?action=demo`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ fixture: 'house' }) });
    assert.equal(demo.status, 201);
    const dj = (await demo.json()) as any;
    assert.equal((await fetch(`${w.base()}/api/case?id=${dj.case.id}`, { headers: { 'x-case-token': dj.accessToken } })).status, 200);
    assert.equal((await fetch(`${w.base()}/api/report?id=${dj.case.id}&format=json`, { headers: { 'x-case-token': dj.accessToken } })).status, 200);
    assert.equal((await a.call('GET', `/api/case?id=${dj.case.id}`)).status, 404, 'a signed-in user does not see demo cases of others');
  } finally { await w.close(); }
});
