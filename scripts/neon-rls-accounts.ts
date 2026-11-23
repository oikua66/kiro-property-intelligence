// READ-ONLY: for every account, how many cases / confirmations it sees as role yle_app (RLS), versus the owner role.
// One read-only transaction per account, rolled back. Prints counts only (no e-mails, no content).
// Usage: PROD_DATABASE_URL=... tsx scripts/neon-rls-accounts.ts --confirm-production   (or --confirm-test-branch)
import { createNeonPool } from '../modules/storage/neon';
import { scriptDatabaseUrl } from './neon-guard';

const pool = createNeonPool(scriptDatabaseUrl().url, 1);
async function main(): Promise<void> {
  const c = await pool.connect();
  try {
    const accs = (await c.query('select a.id, (select count(*) from public.portfolio_entries e join public.client_portfolios p on p.id = e.portfolio_id where p.owner_account_id = a.id) as own from public.accounts a order by a.created_at')).rows;
    const total = Number((await c.query('select count(*) as n from public.inspection_cases')).rows[0].n);
    console.log(`cases in database (owner role): ${total}`);
    for (const [i, a] of accs.entries()) {
      await c.query('begin read only');
      await c.query('set local role yle_app');
      await c.query("select set_config('app.account_id', $1, true)", [a.id]);
      const seen = Number((await c.query('select count(*) as n from public.inspection_cases')).rows[0].n);
      const conf = Number((await c.query('select count(*) as n from public.processing_confirmations')).rows[0].n);
      await c.query('rollback');
      console.log(`account #${i + 1}: owns ${a.own} case(s); sees ${seen} under RLS; confirmations visible ${conf}`);
    }
  } finally { await c.query('rollback').catch(() => undefined); c.release(); await pool.end(); }
}
main().catch((e) => { console.error('rls accounts check failed:', e instanceof Error ? e.message : 'unknown'); process.exit(1); });
