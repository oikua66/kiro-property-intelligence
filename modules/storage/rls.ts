import type { Pool, PoolClient } from 'pg';

/**
 * K-018: runs `fn` as the signed-in account under row-level security (migration 20261120010000, not applied).
 * The transaction drops to role `yle_app` (no BYPASSRLS) and sets `app.account_id`; every policy then filters by it.
 * `newCase` / `newProperty` let a transaction insert a case and its property before the portfolio entry exists.
 */
export async function withAccountRls<T>(
  pool: Pool, accountId: string, fn: (c: PoolClient) => Promise<T>, opts: { newCase?: string; newProperty?: string } = {},
): Promise<T> {
  if (!/^[0-9a-f-]{36}$/i.test(accountId)) throw new Error('account id must be a uuid');
  const c = await pool.connect();
  try {
    await c.query('begin');
    await c.query('set local role yle_app');
    await c.query("select set_config('app.account_id', $1, true)", [accountId]);
    if (opts.newCase) await c.query("select set_config('app.new_case', $1, true)", [opts.newCase]);
    if (opts.newProperty) await c.query("select set_config('app.new_property', $1, true)", [opts.newProperty]);
    const out = await fn(c);
    await c.query('commit');
    return out;
  } catch (e) {
    await c.query('rollback').catch(() => undefined);
    throw e;
  } finally {
    c.release();
  }
}
