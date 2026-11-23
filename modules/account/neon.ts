import type { Pool, PoolClient } from 'pg';
import type { Account, ClientPortfolio, PortfolioEntry, SignedIn, UiLang, VerifiedIdentity } from './types';

const iso = (v: unknown): string => (v instanceof Date ? v.toISOString() : String(v));
const isoOrNull = (v: unknown): string | null => (v == null ? null : iso(v));

function mapAccount(r: Record<string, unknown>): Account {
  return { id: String(r.id), authUserId: String(r.auth_user_id), email: String(r.email), emailVerifiedAt: isoOrNull(r.email_verified_at), lang: r.lang as UiLang, createdAt: iso(r.created_at) };
}
function mapPortfolio(r: Record<string, unknown>): ClientPortfolio {
  return {
    id: String(r.id), ownerType: r.owner_type === 'workspace' ? 'workspace' : 'account', ownerAccountId: r.owner_account_id ? String(r.owner_account_id) : null,
    name: String(r.name ?? ''), isDefault: r.is_default === true, createdAt: iso(r.created_at),
  };
}

/** Lookup used by every case/evidence/question/report handler to enforce portfolio ownership. */
export interface CaseOwnerLookup {
  ownerOfCase(caseId: string): Promise<{ accountId: string | null; portfolioId: string; ownerType: 'account' | 'workspace' } | null>;
}

/** Account data the account API needs. */
export interface AccountStore extends CaseOwnerLookup {
  /** First verified sign-in creates the account and its default personal portfolio; later sign-ins load them. */
  ensureAccount(identity: VerifiedIdentity, lang: UiLang): Promise<SignedIn>;
  listEntries(accountId: string): Promise<PortfolioEntry[]>;
  createPortfolio(accountId: string, name: string): Promise<ClientPortfolio>;
  setLang(accountId: string, lang: UiLang): Promise<Account>;
  requestDeletion(accountId: string): Promise<{ id: string; status: 'requested'; requestedAt: string }>;
}

export const MAX_PORTFOLIOS = 20;
export const MAX_PORTFOLIO_NAME = 80;

/** Neon/Postgres storage for accounts and portfolios (migration 20261119000000, not applied). No codes, no sessions here. */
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

  async ensureAccount(identity: VerifiedIdentity, lang: UiLang): Promise<SignedIn> {
    return this.tx(async (c) => {
      const now = new Date().toISOString();
      let a = (await c.query('select * from public.accounts where auth_user_id = $1', [identity.authUserId])).rows[0];
      if (!a) {
        // The e-mail is verified by the code, so an existing account with that e-mail is the same person: link it.
        const byEmail = (await c.query('select * from public.accounts where email = $1', [identity.email])).rows[0];
        if (byEmail) {
          await c.query('update public.accounts set auth_user_id = $2, email_verified_at = coalesce(email_verified_at, $3) where id = $1', [byEmail.id, identity.authUserId, now]);
        } else {
          await c.query('insert into public.accounts(auth_user_id, email, email_verified_at, lang) values ($1,$2,$3,$4)', [identity.authUserId, identity.email, identity.emailVerified ? now : null, lang]);
        }
        a = (await c.query('select * from public.accounts where auth_user_id = $1', [identity.authUserId])).rows[0];
      } else if (a.email !== identity.email) {
        // the e-mail changed in the auth service: keep our copy current (receipts, notices)
        await c.query('update public.accounts set email = $2 where id = $1', [a.id, identity.email]);
        a = (await c.query('select * from public.accounts where id = $1', [a.id])).rows[0];
      }
      let list = (await c.query("select * from public.client_portfolios where owner_type = 'account' and owner_account_id = $1 order by created_at, id", [a.id])).rows;
      if (!list.some((p) => p.is_default === true)) {
        await c.query("insert into public.client_portfolios(owner_type, owner_account_id, name, is_default) values ('account', $1, '', true)", [a.id]);
        list = (await c.query("select * from public.client_portfolios where owner_type = 'account' and owner_account_id = $1 order by created_at, id", [a.id])).rows;
      }
      const portfolios = list.map(mapPortfolio);
      return { account: mapAccount(a), portfolio: portfolios.find((p) => p.isDefault)!, portfolios };
    });
  }

  async createPortfolio(accountId: string, name: string): Promise<ClientPortfolio> {
    return this.tx(async (c) => {
      const n = (await c.query("select count(*) as n from public.client_portfolios where owner_type = 'account' and owner_account_id = $1", [accountId])).rows[0];
      if (Number(n.n) >= MAX_PORTFOLIOS) throw new RangeError('too many portfolios');
      const r = await c.query("insert into public.client_portfolios(owner_type, owner_account_id, name, is_default) values ('account', $1, $2, false) returning *", [accountId, name]);
      return mapPortfolio(r.rows[0]);
    });
  }

  async ownerOfCase(caseId: string): Promise<{ accountId: string | null; portfolioId: string; ownerType: 'account' | 'workspace' } | null> {
    const r = await this.pool.query(
      'select p.id, p.owner_type, p.owner_account_id from public.portfolio_entries e join public.client_portfolios p on p.id = e.portfolio_id where e.case_id = $1',
      [caseId],
    );
    const x = r.rows[0];
    return x ? { portfolioId: String(x.id), accountId: x.owner_account_id ? String(x.owner_account_id) : null, ownerType: x.owner_type === 'workspace' ? 'workspace' : 'account' } : null;
  }

  /** Entries of every portfolio the account owns. */
  async listEntries(accountId: string): Promise<PortfolioEntry[]> {
    const r = await this.pool.query(
      `select e.id, e.portfolio_id, e.case_id, e.property_id, e.created_at, c.status, c.lang, c.profile
         from public.portfolio_entries e
         join public.client_portfolios p on p.id = e.portfolio_id
         join public.inspection_cases c on c.id = e.case_id
        where p.owner_type = 'account' and p.owner_account_id = $1
        order by e.created_at desc, e.id`,
      [accountId],
    );
    return r.rows.map((x) => {
      const p = (x.profile ?? {}) as Record<string, unknown>;
      return {
        id: String(x.id), portfolioId: String(x.portfolio_id), caseId: String(x.case_id), propertyId: String(x.property_id), createdAt: iso(x.created_at),
        status: String(x.status), lang: String(x.lang),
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
    await this.pool.query("update public.accounts set status = 'deletion_requested' where id = $1", [accountId]);
    return { id: String(r.rows[0].id), status: 'requested', requestedAt: iso(r.rows[0].requested_at) };
  }
}
