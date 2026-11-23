// K-018: a pg.Pool-shaped adapter over PGlite (Postgres 16 in WASM, in memory) for offline tests that need SQL
// pg-mem cannot run (CTE + jsonb_build_object, seed). PGlite is not a project dependency: it is loaded from
// PGLITE_PATH (or the package, if installed); callers skip when it is not available. No remote database is touched.
import { readdirSync, readFileSync } from 'node:fs';
import type { Pool } from 'pg';

export async function loadPGlite(): Promise<any | null> {
  const p = process.env.PGLITE_PATH;
  try { return (await import(p ? `${p}/dist/index.js` : '@electric-sql/pglite' as string)).PGlite; } catch { return null; }
}

const MIGRATIONS = 'infra/database/neon';

/** A fresh in-memory Postgres with every migration applied, wrapped as a pg.Pool (one connection, serialized). */
export async function createPglitePool(): Promise<Pool | null> {
  const PGlite = await loadPGlite();
  if (!PGlite) return null;
  const db = new PGlite();
  for (const r of ['anon', 'authenticated', 'service_role']) await db.exec(`do $$ begin create role ${r}; exception when others then null; end $$;`);
  for (const f of readdirSync(MIGRATIONS).filter((x) => x.endsWith('.sql')).sort()) {
    try { await db.exec('begin;' + readFileSync(`${MIGRATIONS}/${f}`, 'utf8') + ';commit;'); }
    catch (e) { await db.exec('rollback'); throw new Error(`${f}: ${(e as Error).message}`); }
  }
  // one physical connection: a checked-out client holds it until release(); everything else waits in order
  let chain: Promise<void> = Promise.resolve();
  const lock = () => { let free!: () => void; const held = new Promise<void>((r) => { free = r; }); const ready = chain; chain = chain.then(() => held); return ready.then(() => free); };
  const run = async (sql: string, params?: unknown[]) => {
    const vals = (params ?? []).map((v) => (v !== null && typeof v === 'object' && !(v instanceof Date) && !Buffer.isBuffer(v) ? JSON.stringify(v) : v));
    if (!vals.length && /;\s*\S/.test(sql.trim().replace(/;\s*$/, ''))) { const rs = await db.exec(sql); const last = rs[rs.length - 1] ?? { rows: [] }; return { rows: last.rows, rowCount: last.rows.length || last.affectedRows || 0 }; }
    const r = await db.query(sql, vals);
    // pg: rowCount = rows returned for SELECT/RETURNING, rows changed otherwise
    return { rows: r.rows, rowCount: r.rows.length || r.affectedRows || 0, fields: r.fields };
  };
  const pool = {
    async query(sql: any, params?: unknown[]) {
      const text = typeof sql === 'string' ? sql : sql.text; const p = typeof sql === 'string' ? params : sql.values ?? params;
      const free = await lock(); try { return await run(text, p); } finally { free(); }
    },
    async connect() {
      const free = await lock(); let done = false;
      return { query: (sql: any, params?: unknown[]) => run(typeof sql === 'string' ? sql : sql.text, typeof sql === 'string' ? params : sql.values ?? params), release: () => { if (!done) { done = true; free(); } } };
    },
    async end() { await db.close(); },
    on() { return pool; },
  };
  return pool as unknown as Pool;
}
