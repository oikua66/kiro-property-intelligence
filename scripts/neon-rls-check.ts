// K-018: read-only RLS check on the Neon `development` branch (endpoint-guarded). One transaction, always rolled back.
// It compares row counts as the owner role and as role yle_app for an account id that owns nothing. No row content.
// Usage: node --env-file=.env.k002 node_modules/.bin/tsx scripts/neon-rls-check.ts --confirm-test-branch
import { randomUUID } from 'node:crypto';
import { createNeonPool } from '../modules/storage/neon';
import { assertTestBranch } from './neon-guard';

if (!process.argv.includes('--confirm-test-branch')) { console.error('Refusing: pass --confirm-test-branch'); process.exit(1); }
const pool = createNeonPool(assertTestBranch(process.env.K002_DATABASE_URL), 1);
const TABLES = ['inspection_cases', 'properties', 'case_events', 'case_checklist_items', 'accounts', 'client_portfolios', 'case_materials'];

async function main(): Promise<void> {
  const c = await pool.connect();
  try {
    await c.query('begin read only');
    const owner: Record<string, number> = {};
    for (const t of TABLES) owner[t] = Number((await c.query(`select count(*) as n from public.${t}`)).rows[0].n);
    const role = (await c.query("select rolbypassrls from pg_roles where rolname = 'yle_app'")).rows[0];
    await c.query('set local role yle_app');
    await c.query("select set_config('app.account_id', $1, true)", [randomUUID()]);
    for (const t of TABLES) {
      const n = Number((await c.query(`select count(*) as n from public.${t}`)).rows[0].n);
      console.log(`${t}: owner ${owner[t]}, yle_app (unknown account) ${n}`);
    }
    console.log('yle_app bypassrls:', role?.rolbypassrls);
  } finally {
    await c.query('rollback').catch(() => undefined);
    c.release();
    await pool.end();
  }
}
main().catch((e) => { console.error('rls check failed:', e instanceof Error ? e.message : 'unknown'); process.exit(1); });
