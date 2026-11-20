// READ-ONLY: lists the real public schema of the Neon `development` branch (tables, row counts, FKs, CHECKs).
// No writes: one read-only transaction (`set transaction read only`), catalog queries only, no row content printed.
// Usage: node --env-file=.env.k002 node_modules/.bin/tsx scripts/neon-schema-report.ts --confirm-test-branch
import { createNeonPool } from '../modules/storage/neon';
import { assertTestBranch } from './neon-guard';

if (!process.argv.includes('--confirm-test-branch')) { console.error('Refusing: pass --confirm-test-branch.'); process.exit(1); }
const pool = createNeonPool(assertTestBranch(process.env.K002_DATABASE_URL), 1);
async function main(): Promise<void> {
  const c = await pool.connect();
  try {
    await c.query('begin');
    await c.query('set transaction read only');
    const t = await c.query(`select c.relname as t, c.reltuples::bigint as est from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r' order by 1`);
    console.log('TABLES', t.rows.map((r) => `${r.t}(~${r.est < 0 ? '?' : r.est})`).join(', '));
    const fk = await c.query(`select conrelid::regclass::text as t, pg_get_constraintdef(oid) as d from pg_constraint
      where contype = 'f' and connamespace = 'public'::regnamespace order by 1, 2`);
    for (const r of fk.rows) console.log('FK', r.t, r.d);
    const ck = await c.query(`select conrelid::regclass::text as t, conname from pg_constraint
      where contype = 'c' and connamespace = 'public'::regnamespace and conname like '%lang%' order by 1`);
    console.log('LANG CHECKS', ck.rows.map((r) => `${r.t}.${r.conname}`).join(', '));
    const col = await c.query(`select table_name as t, string_agg(column_name, ',' order by ordinal_position) as cols
      from information_schema.columns where table_schema = 'public' group by 1 order by 1`);
    for (const r of col.rows) console.log('COLS', r.t, r.cols);
    await c.query('rollback');
  } finally { c.release(); await pool.end(); }
}
main().catch((e) => { console.error('failed:', e instanceof Error ? e.message : 'unknown'); process.exit(1); });
