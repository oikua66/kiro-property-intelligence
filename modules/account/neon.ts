import type { Pool, PoolClient } from 'pg';
import { AuthRateLimitError, type Account, type AuthLimits, type ClientPortfolio, type PortfolioEntry, type SignedIn, type UiLang } from './types';

const AUTH_LOCK_KEY = 70160016;

const iso = (v: unknown): string => (v instanceof Date ? v.toISOString() : String(v));
const isoOrNull = (v: unknown): string | null => (v == null ? null : iso(v));

function mapAccount(r: Record<string, unknown>): Account {
  return { id: String(r.id), email: String(r.email), emailVerifiedAt: isoOrNull(r.email_verified_at), lang: r.lang as UiLang, createdAt: iso(r.created_at) };
}
function mapPortfolio(r: Record<string, unknown>): ClientPortfolio {
  return { id: String(r.id), ownerType: 'account', ownerAccountId: String(r.owner_account_id), createdAt: iso(r.created_at) };
}

/** Lookup used by every case/evidence/question/report handler to enforce portfolio ownership. */
export interface CaseOwnerLookup {
  ownerOfCase(caseId: string): Promise<{ accountId: string; portfolioId: string } | null>;
}

/** Account data the account API needs beyond sign-in. */
export interface AccountStore extends CaseOwnerLookup {
  listEntries(portfolioId: string): Promise<PortfolioEntry[]>;
  setLang(accountId: string, lang: UiLang): Promise<Account>;
  requestDeletion(accountId: string): Promise<{ id: string; status: 'requested'; requestedAt: string }>;
}

/** Neon/Postgres storage for accounts, sessions, sign-in links and portfolios (migration 20261119000000, not applied). */
export class NeonAccountRepository implements AccountStore {
  constructor(private readonly pool: Pool) {}

  private async tx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
    const c = await this.pool.connect();
    try {
      await c.query('begin');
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

  /**
   * Stores a sign-in link hash. Per client over the limit → AuthRateLimitError; per email over the limit → false
   * (the caller answers exactly as on success, so the limit does not reveal anything about the email).
   */
  async issueLinkToken(input: { email: string; tokenHash: string; clientKey: string; expiresAt: Date; limits: AuthLimits; now: Date }): Promise<boolean> {
    return this.tx(async (c) => {
      await c.query('select pg_advisory_xact_lock($1::bigint)', [AUTH_LOCK_KEY]);
      const since = new Date(input.now.getTime() - input.limits.windowMs).toISOString();
      const n = await c.query(
        `select coalesce(sum(case when client_key = $2 then 1 else 0 end), 0) as by_client,
                coalesce(sum(case when email = $3 then 1 else 0 end), 0) as by_email
           from public.auth_email_tokens where created_at >= $1`,
        [since, input.clientKey, input.email],
      );
      if (Number(n.rows[0].by_client) >= input.limits.perClient) throw new AuthRateLimitError('too many sign-in requests, try again later');
      const limited = Number(n.rows[0].by_email) >= input.limits.perEmail;
      // A limited request is still recorded (already used, never sent) so it counts against the client limit too.
      await c.query(
        'insert into public.auth_email_tokens(email, token_hash, client_key, expires_at, created_at, used_at) values ($1,$2,$3,$4,$5,$6)',
        [input.email, input.tokenHash, input.clientKey, input.expiresAt.toISOString(), input.now.toISOString(), limited ? input.now.toISOString() : null],
      );
      return !limited;
    });
  }

  /** Marks a valid, unused, unexpired link as used and returns its email; otherwise null. Single use. */
  async consumeLinkToken(tokenHash: string, now: Date): Promise<string | null> {
    return this.tx(async (c) => {
      const r = await c.query('select id, email, expires_at, used_at from public.auth_email_tokens where token_hash = $1 for update', [tokenHash]);
      const row = r.rows[0];
      if (!row || row.used_at || new Date(iso(row.expires_at)).getTime() <= now.getTime()) return null;
      await c.query('update public.auth_email_tokens set used_at = $2 where id = $1', [row.id, now.toISOString()]);
      return String(row.email);
    });
  }

  /** Registration on first verified sign-in: account (email verified) + its personal portfolio, idempotent. */
  async ensureAccount(email: string, lang: UiLang, now: Date): Promise<{ account: Account; portfolio: ClientPortfolio }> {
    return this.tx(async (c) => {
      await c.query(
        'insert into public.accounts(email, email_verified_at, lang, created_at) values ($1,$2,$3,$2) on conflict (email) do nothing',
        [email, now.toISOString(), lang],
      );
      const a = (await c.query('select * from public.accounts where email = $1', [email])).rows[0];
      if (!a.email_verified_at) await c.query('update public.accounts set email_verified_at = $2 where id = $1', [a.id, now.toISOString()]);
      await c.query('insert into public.client_portfolios(owner_account_id) values ($1) on conflict (owner_account_id) do nothing', [a.id]);
      const p = (await c.query('select * from public.client_portfolios where owner_account_id = $1', [a.id])).rows[0];
      const fresh = (await c.query('select * from public.accounts where id = $1', [a.id])).rows[0];
      return { account: mapAccount(fresh), portfolio: mapPortfolio(p) };
    });
  }

  async createSession(accountId: string, tokenHash: string, expiresAt: Date): Promise<string> {
    const r = await this.pool.query('insert into public.auth_sessions(account_id, token_hash, expires_at) values ($1,$2,$3) returning id', [accountId, tokenHash, expiresAt.toISOString()]);
    return String(r.rows[0].id);
  }

  async getSession(tokenHash: string, now: Date): Promise<SignedIn | null> {
    const r = await this.pool.query(
      `select s.id as session_id, s.expires_at, s.revoked_at, a.*, p.id as p_id, p.owner_account_id as p_owner, p.created_at as p_created
         from public.auth_sessions s
         join public.accounts a on a.id = s.account_id
         join public.client_portfolios p on p.owner_account_id = a.id
        where s.token_hash = $1`,
      [tokenHash],
    );
    const row = r.rows[0];
    if (!row || row.revoked_at || row.status !== 'active' || new Date(iso(row.expires_at)).getTime() <= now.getTime()) return null;
    return {
      sessionId: String(row.session_id),
      account: mapAccount(row),
      portfolio: { id: String(row.p_id), ownerType: 'account', ownerAccountId: String(row.p_owner), createdAt: iso(row.p_created) },
    };
  }

  async revokeSession(tokenHash: string, now: Date): Promise<void> {
    await this.pool.query('update public.auth_sessions set revoked_at = $2 where token_hash = $1 and revoked_at is null', [tokenHash, now.toISOString()]);
  }

  async ownerOfCase(caseId: string): Promise<{ accountId: string; portfolioId: string } | null> {
    const r = await this.pool.query(
      'select p.id, p.owner_account_id from public.portfolio_entries e join public.client_portfolios p on p.id = e.portfolio_id where e.case_id = $1',
      [caseId],
    );
    return r.rows[0] ? { portfolioId: String(r.rows[0].id), accountId: String(r.rows[0].owner_account_id) } : null;
  }

  async listEntries(portfolioId: string): Promise<PortfolioEntry[]> {
    const r = await this.pool.query(
      `select e.id, e.case_id, e.property_id, e.created_at, c.status, c.lang, c.profile
         from public.portfolio_entries e join public.inspection_cases c on c.id = e.case_id
        where e.portfolio_id = $1 order by e.created_at desc, e.id`,
      [portfolioId],
    );
    return r.rows.map((x) => {
      const p = (x.profile ?? {}) as Record<string, unknown>;
      return {
        id: String(x.id), caseId: String(x.case_id), propertyId: String(x.property_id), createdAt: iso(x.created_at), status: String(x.status), lang: String(x.lang),
        summary: {
          type: typeof p.type === 'string' ? p.type : null,
          area: typeof p.area_m2 === 'number' ? p.area_m2 : null,
          city: typeof p.city === 'string' ? p.city : null,
        },
      };
    });
  }

  async setLang(accountId: string, lang: UiLang): Promise<Account> {
    await this.pool.query('update public.accounts set lang = $2 where id = $1', [accountId, lang]);
    return mapAccount((await this.pool.query('select * from public.accounts where id = $1', [accountId])).rows[0]);
  }

  async requestDeletion(accountId: string): Promise<{ id: string; status: 'requested'; requestedAt: string }> {
    const r = await this.pool.query('insert into public.account_deletion_requests(account_id) values ($1) returning id, requested_at', [accountId]);
    return { id: String(r.rows[0].id), status: 'requested', requestedAt: iso(r.rows[0].requested_at) };
  }
}
