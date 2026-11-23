// Applies infra/database/neon/*.sql to the Neon `development` branch only (endpoint-guarded).
// Usage: node --env-file=.env.k002 node_modules/.bin/tsx scripts/neon-test-migrate.ts --confirm-test-branch
import { readdirSync, readFileSync } from 'node:fs';
import { createNeonPool } from '../modules/storage/neon';
import { assertTestBranch } from './neon-guard';

if (!process.argv.includes('--confirm-test-branch')) {
  console.error('Refusing: pass --confirm-test-branch (test branch only).');
  process.exit(1);
}
const url = assertTestBranch(process.env.K002_DATABASE_URL);
const pool = createNeonPool(url, 1);
const dir = 'infra/database/neon';
async function main(): Promise<void> {
try {
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.sql')).sort()) {
    const c = await pool.connect();
    try {
      await c.query('begin');
      await c.query(readFileSync(`${dir}/${f}`, 'utf8'));
      await c.query('commit');
      console.log('applied', f);
    } catch (e) {
      await c.query('rollback');
      throw e;
    } finally {
      c.release();
    }
  }
} finally {
  await pool.end();
}
}

main().catch((e) => {
  console.error('migration failed:', e instanceof Error ? e.message : 'unknown');
  process.exit(1);
});
