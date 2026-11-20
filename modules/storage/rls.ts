import { AsyncLocalStorage } from 'node:async_hooks';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Pool, PoolClient } from 'pg';

/**
 * K-018: row-level security for signed-in users (migration 20261120010000).
 *
 * How it is wired into the API:
 *  1. every handler runs inside `rlsRequestScope` (one mutable scope object per request);
 *  2. `resolvePrincipal` / the account handler call `actAsAccount(id)` once the session is verified;
 *  3. repositories are built over `rlsPool(pool, enabled)`. Inside a scope that acts as an account, every query and
 *     every transaction runs as role `yle_app` (no BYPASSRLS) with `app.account_id` set, so the policies filter rows
 *     even if an application check is missing. Outside such a scope (sign-in, server token, legacy case token,
 *     server budget counters) the owner role is used, as before.
 * `enabled = false` (env `DB_RLS` not `on`) returns the pool unchanged: databases without the RLS migration keep working.
 */
interface RlsScope { accountId: string | null }
const scope = new AsyncLocalStorage<RlsScope>();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Handler = (req: IncomingMessage, res: ServerResponse) => Promise<void>;
export function rlsRequestScope(h: Handler): Handler {
  return (req, res) => scope.run({ accountId: null }, () => h(req, res));
}

/** From here on, this request's database work runs as this account under RLS. */
export function actAsAccount(accountId: string): void {
  if (!UUID.test(accountId)) throw new Error('account id must be a uuid');
  const s = scope.getStore();
  if (s) s.accountId = accountId;
}

/** Server-side work inside a user request (e.g. the global AI budget counter) runs as the owner role. */
export function outsideRls<T>(fn: () => Promise<T>): Promise<T> {
  return scope.run({ accountId: null }, fn);
}

export function currentRlsAccount(): string | null {
  return scope.getStore()?.accountId ?? null;
}

// account id is checked against UUID before it is put into the statement; set_config(..., true) = transaction-local
const enter = (accountId: string) => `begin; set local role yle_app; select set_config('app.account_id', '${accountId}', true)`;
const isBegin = (sql: unknown) => typeof sql === 'string' && /^\s*begin\s*;?\s*$/i.test(sql);

export function rlsPool(pool: Pool, enabled: boolean): Pool {
  if (!enabled) return pool;
  const wrapped = {
    async query(sql: any, params?: unknown[]) {
      const acc = currentRlsAccount();
      if (!acc) return (pool.query as any)(sql, params);
      const c = await pool.connect();
      try {
        await c.query(enter(acc));
        const r = await (c.query as any)(sql, params);
        await c.query('commit');
        return r;
      } catch (e) {
        await c.query('rollback').catch(() => undefined);
        throw e;
      } finally { c.release(); }
    },
    async connect() {
      const acc = currentRlsAccount();
      const c = await pool.connect();
      if (!acc) return c;
      let started = false;
      const client = Object.create(c) as PoolClient;
      (client as any).query = async (sql: any, params?: unknown[]) => {
        if (!started) {
          // a user transaction must start with BEGIN so the role and account apply to all of it
          if (!isBegin(sql)) throw new Error('rls: a transaction must start with begin');
          started = true;
          return c.query(enter(acc));
        }
        return (c.query as any)(sql, params);
      };
      (client as any).release = (err?: unknown) => c.release(err as never);
      return client;
    },
    end: () => pool.end(),
    on: (...a: unknown[]) => { (pool.on as any)(...a); return wrapped; },
  };
  return wrapped as unknown as Pool;
}

/** One explicit transaction as the account (used by tests and tools). */
export async function withAccountRls<T>(
  pool: Pool, accountId: string, fn: (c: PoolClient) => Promise<T>, opts: { newCase?: string; newProperty?: string } = {},
): Promise<T> {
  if (!UUID.test(accountId)) throw new Error('account id must be a uuid');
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
