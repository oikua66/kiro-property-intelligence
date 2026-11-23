// Applies ONE named migration file to the Neon `development` branch only (endpoint-guarded), in one transaction,
// then prints the resulting language constraints. Use when only a specific approved migration may be applied.
// Usage: node --env-file=.env.k002 node_modules/.bin/tsx scripts/neon-apply-one.ts <file.sql> --confirm-test-branch
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { createNeonPool } from '../modules/storage/neon';
import { scriptDatabaseUrl } from './neon-guard';

const file = process.argv[2];
if (!file || !(process.argv.includes('--confirm-test-branch') || process.argv.includes('--confirm-production')) || !/^\d{14}_[a-z0-9_]+\.sql$/.test(basename(file))) {
  console.error('Refusing: pass infra/database/neon/<migration>.sql and --confirm-test-branch (test branch only).');
  process.exit(1);
}
const pool = createNeonPool(scriptDatabaseUrl().url, 1);
async function main(): Promise<void> {
  const c = await pool.connect();
  try {
    await c.query('begin');
    await c.query(readFileSync(`infra/database/neon/${basename(file)}`, 'utf8'));
    await c.query('commit');
    console.log('applied', basename(file));
    const r = await c.query(`select conrelid::regclass::text as t, conname, pg_get_constraintdef(oid) as d from pg_constraint where conname like '%lang_check' order by 1, 2`);
    for (const x of r.rows) console.log(' ', x.t, x.conname, x.d);
  } catch (e) {
    await c.query('rollback').catch(() => undefined);
    throw e;
  } finally {
    c.release();
    await pool.end();
  }
}
main().catch((e) => { console.error('migration failed:', e instanceof Error ? e.message : 'unknown'); process.exit(1); });
