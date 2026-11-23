// K-018: all migrations on a real Postgres (PGlite, WASM, in memory) + RLS isolation of two accounts.
// PGlite is not a project dependency: the test runs when PGLITE_PATH points to an installed @electric-sql/pglite
// (or the package resolves), otherwise it is skipped and says so. No remote database is touched.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

async function loadPGlite(): Promise<any | null> {
  const p = process.env.PGLITE_PATH;
  try { return (await import(p ? `${p}/dist/index.js` : '@electric-sql/pglite' as string)).PGlite; } catch { return null; }
}

const dir = 'infra/database/neon';
const files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();

test('every migration applies in order on Postgres 16, twice (idempotent); RLS isolates two accounts', async (t) => {
  const PGlite = await loadPGlite();
  if (!PGlite) { t.skip('PGlite not available (set PGLITE_PATH)'); return; }
  const db = new PGlite();
  for (const r of ['anon', 'authenticated', 'service_role']) await db.exec(`do $$ begin create role ${r}; exception when others then null; end $$;`);
  for (let round = 0; round < 2; round++) {
    for (const f of files) {
      try { await db.exec('begin;' + readFileSync(`${dir}/${f}`, 'utf8') + ';commit;'); }
      catch (e) { await db.exec('rollback'); throw new Error(`${f} (round ${round + 1}): ${(e as Error).message}`); }
    }
  }
  const tables = (await db.query("select tablename from pg_tables where schemaname = 'public'")).rows.map((r: any) => r.tablename);
  assert.ok(tables.includes('accounts') && tables.includes('material_derivatives'));
  assert.ok(!tables.includes('auth_sessions') && !tables.includes('auth_email_tokens'), 'no own sessions or codes');

  // two accounts, each with a case in its own portfolio
  const q = async (sql: string, p: unknown[] = []) => (await db.query(sql, p)).rows as any[];
  const [a] = await q("insert into accounts(auth_user_id, email) values ('na_a','a@example.org') returning id");
  const [b] = await q("insert into accounts(auth_user_id, email) values ('na_b','b@example.org') returning id");
  const [pa] = await q("insert into client_portfolios(owner_type, owner_account_id, is_default) values ('account',$1,true) returning id", [a.id]);
  const [pb] = await q("insert into client_portfolios(owner_type, owner_account_id, is_default) values ('account',$1,true) returning id", [b.id]);
  await assert.rejects(q("insert into client_portfolios(owner_type, owner_account_id, is_default) values ('account',$1,true)", [a.id]), 'one default portfolio');
  await q("insert into client_portfolios(owner_type, owner_account_id, name) values ('account',$1,'second')", [a.id]);
  await assert.rejects(q("insert into client_portfolios(owner_type) values ('account')"), 'an owner is required');
  const mk = async (portfolio: string) => {
    const [p] = await q("insert into properties(current_record) values ('{}'::jsonb) returning id");
    const [c] = await q("insert into inspection_cases(property_id, profile) values ($1, '{}'::jsonb) returning id", [p.id]);
    await q('insert into portfolio_entries(portfolio_id, case_id, property_id) values ($1,$2,$3)', [portfolio, c.id, p.id]);
    await q("insert into case_materials(case_id, source_id, kind, role, source_class, label, extraction) values ($1,'m-1','text','listing','public','x','text')", [c.id]);
    return c.id as string;
  };
  const ca = await mk(pa.id), cb = await mk(pb.id);
  await assert.rejects(q("insert into case_materials(case_id, source_id, kind, role, source_class, label, extraction) values ($1,'m-2','text','listing','secret','x','text')", [ca]), 'class is checked');

  const as = async (acc: string, sql: string, p: unknown[] = []) => {
    await db.exec('begin');
    try {
      await db.exec('set local role yle_app');
      await db.query("select set_config('app.account_id', $1, true)", [acc]);
      return (await db.query(sql, p)).rows as any[];
    } finally { await db.exec('rollback'); }
  };
  assert.deepEqual((await as(a.id, 'select id from inspection_cases')).map((r) => r.id), [ca], 'A sees only A');
  assert.deepEqual((await as(b.id, 'select id from inspection_cases')).map((r) => r.id), [cb], 'B sees only B');
  assert.equal((await as(a.id, 'select * from case_materials where case_id = $1', [cb])).length, 0, 'no foreign materials even by id');
  assert.equal((await as(a.id, 'select * from properties')).length, 1, 'no list of all properties');
  assert.equal((await as(a.id, 'select * from client_portfolios')).length, 2);
  assert.equal((await as(a.id, 'select * from accounts')).length, 1);
  assert.equal((await as(a.id, 'update inspection_cases set status = $2 where id = $1 returning id', [cb, 'closed'])).length, 0, 'cannot change a foreign case');
  assert.equal((await as('00000000-0000-4000-8000-000000000000', 'select * from inspection_cases')).length, 0, 'unknown account sees nothing');
  const bypass = (await q("select rolbypassrls from pg_roles where rolname = 'yle_app'"))[0];
  assert.equal(bypass.rolbypassrls, false, 'yle_app has no BYPASSRLS');
});
