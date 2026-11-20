import { Pool, type PoolClient } from 'pg';
import { randomUUID } from 'node:crypto';
import { assertAllowedEndpoint, guardPool } from './endpoint-guard';
import { rlsPool } from './rls';
import type { PropertyMemoryRepository } from './repository';
import type {
  PropertyConflictInput,
  PropertyEvent,
  PropertyId,
  PropertyRecord,
  PropertySnapshot,
  PropertySourceInput,
  SavePropertyInput,
  UpdatePropertyInput,
} from './types';

/**
 * Neon (plain PostgreSQL) adapter for the M3 PropertyMemoryRepository.
 * Server-side only: the connection string must never reach a browser or Git.
 * Writes are atomic: one transaction per create/update (snapshot + event +
 * sources + conflicts), mirroring the Supabase RPC behaviour.
 */
export function createNeonPropertyMemoryRepository(
  connectionString = process.env.DATABASE_URL,
): NeonPropertyMemoryRepository {
  return new NeonPropertyMemoryRepository(createNeonPool(connectionString));
}

/**
 * Pins TLS to full certificate + hostname verification (sslmode=verify-full).
 * Never downgrades: any weaker sslmode in the URL is replaced, TLS is never disabled.
 */
export function withVerifiedTls(connectionString: string): string {
  const url = new URL(connectionString);
  url.searchParams.delete('uselibpqcompat');
  url.searchParams.set('sslmode', 'verify-full');
  return url.toString();
}

export function createNeonPool(connectionString = process.env.DATABASE_URL, max = 3): Pool {
  if (!connectionString) {
    throw new Error('DATABASE_URL is required for Neon storage');
  }
  // Static check first (no network); the guarded pool re-checks the endpoint the server reports.
  const endpoint = assertAllowedEndpoint(connectionString);
  return guardPool(new Pool({ connectionString: withVerifiedTls(connectionString), max }), endpoint);
}

/**
 * The application pool: endpoint-guarded, and with `DB_RLS=on` signed-in requests run under row-level security
 * (role `yle_app`, migration 20261120010000). Without the flag it is the plain guarded pool.
 */
export function createAppPool(connectionString = process.env.DATABASE_URL): Pool {
  return rlsPool(createNeonPool(connectionString), (process.env.DB_RLS ?? '').trim() === 'on');
}

export interface PropertySourceRow {
  id: string;
  propertyId: string;
  sourceType: string;
  sourceUrl: string | null;
  externalId: string | null;
  sourceName: string | null;
  rawPayload: Record<string, unknown> | null;
  retrievedAt: string;
}

export interface PropertyConflictRow {
  id: string;
  propertyId: string;
  fieldPath: string;
  claims: unknown[];
  status: string;
  createdAt: string;
}

const iso = (v: unknown): string => (v instanceof Date ? v.toISOString() : String(v));

export class NeonPropertyMemoryRepository implements PropertyMemoryRepository {
  constructor(private readonly pool: Pool) {}

  async close(): Promise<void> {
    await this.pool.end();
  }

  async create(input: SavePropertyInput): Promise<PropertyId> {
    return this.tx((c) => this.createIn(c, input));
  }

  /** Same as create(), but inside a caller-owned transaction (used by Inspection Case for atomic writes). */
  async createIn(c: PoolClient, input: SavePropertyInput): Promise<PropertyId> {
    // K-018 RLS: the id is known before the insert, so a signed-in transaction may create its own new property
    // (policy app_owns_property reads app.new_property). Transaction-local; harmless for the owner role.
    const newId = randomUUID();
    await c.query("select set_config('app.new_property', $1, true)", [newId]);
    const { rows } = await c.query(
      'insert into public.properties(id, schema_version, current_record) values ($1, $2, $3::jsonb) returning id',
      [newId, input.schemaVersion, JSON.stringify(input.record)],
    );
    const id = String(rows[0].id);
    await this.writeChildren(c, id, input, 'property.created', input.reason ?? 'initial_create');
    return id;
  }

  /** Read inside a caller-owned transaction. */
  async getIn(c: PoolClient, propertyId: PropertyId): Promise<PropertyRecord | null> {
    const { rows } = await c.query('select current_record from public.properties where id = $1', [propertyId]);
    return rows.length ? (rows[0].current_record as PropertyRecord) : null;
  }

  async get(propertyId: PropertyId): Promise<PropertyRecord | null> {
    const { rows } = await this.pool.query(
      'select current_record from public.properties where id = $1',
      [propertyId],
    );
    return rows.length ? (rows[0].current_record as PropertyRecord) : null;
  }

  async update(input: UpdatePropertyInput): Promise<void> {
    await this.tx((c) => this.updateIn(c, input));
  }

  /** Same as update(), but inside a caller-owned transaction. */
  async updateIn(c: PoolClient, input: UpdatePropertyInput): Promise<void> {
    const lock = await c.query('select 1 from public.properties where id = $1 for update', [input.propertyId]);
    if (lock.rowCount === 0) throw new Error(`Property ${input.propertyId} not found`);
    await c.query(
      'update public.properties set schema_version = $2, current_record = $3::jsonb where id = $1',
      [input.propertyId, input.schemaVersion, JSON.stringify(input.record)],
    );
    await this.writeChildren(c, input.propertyId, input, 'property.updated', input.reason ?? 'record_update');
  }

  async listSnapshots(propertyId: PropertyId): Promise<PropertySnapshot[]> {
    const { rows } = await this.pool.query(
      `select id, property_id, schema_version, record, reason, created_at
         from public.property_snapshots where property_id = $1
        order by created_at desc, id desc`,
      [propertyId],
    );
    return rows.map((r) => ({
      id: String(r.id),
      propertyId: String(r.property_id),
      schemaVersion: String(r.schema_version),
      record: r.record as PropertyRecord,
      reason: r.reason,
      createdAt: iso(r.created_at),
    }));
  }

  async listEvents(propertyId: PropertyId): Promise<PropertyEvent[]> {
    const { rows } = await this.pool.query(
      `select id, property_id, event_type, payload, created_at
         from public.property_events where property_id = $1
        order by created_at desc, id desc`,
      [propertyId],
    );
    return rows.map((r) => ({
      id: String(r.id),
      propertyId: String(r.property_id),
      eventType: String(r.event_type),
      payload: (r.payload ?? {}) as Record<string, unknown>,
      createdAt: iso(r.created_at),
    }));
  }

  /** Extra read helpers (not part of the frozen interface). */
  async listSources(propertyId: PropertyId): Promise<PropertySourceRow[]> {
    const { rows } = await this.pool.query(
      `select id, property_id, source_type, source_url, external_id, source_name, raw_payload, retrieved_at
         from public.property_sources where property_id = $1 order by created_at, id`,
      [propertyId],
    );
    return rows.map((r) => ({
      id: String(r.id),
      propertyId: String(r.property_id),
      sourceType: String(r.source_type),
      sourceUrl: r.source_url,
      externalId: r.external_id,
      sourceName: r.source_name,
      rawPayload: r.raw_payload,
      retrievedAt: iso(r.retrieved_at),
    }));
  }

  async listConflicts(propertyId: PropertyId): Promise<PropertyConflictRow[]> {
    const { rows } = await this.pool.query(
      `select id, property_id, field_path, claims, status, created_at
         from public.property_conflicts where property_id = $1 order by created_at, id`,
      [propertyId],
    );
    return rows.map((r) => ({
      id: String(r.id),
      propertyId: String(r.property_id),
      fieldPath: String(r.field_path),
      claims: r.claims as unknown[],
      status: String(r.status),
      createdAt: iso(r.created_at),
    }));
  }

  private async writeChildren(
    c: PoolClient,
    propertyId: string,
    input: SavePropertyInput,
    eventType: 'property.created' | 'property.updated',
    reason: string,
  ): Promise<void> {
    await c.query(
      'insert into public.property_snapshots(property_id, schema_version, record, reason) values ($1, $2, $3::jsonb, $4)',
      [propertyId, input.schemaVersion, JSON.stringify(input.record), reason],
    );
    const payload =
      eventType === 'property.created'
        ? { schema_version: input.schemaVersion }
        : { schema_version: input.schemaVersion, reason };
    await c.query(
      'insert into public.property_events(property_id, event_type, payload) values ($1, $2, $3::jsonb)',
      [propertyId, eventType, JSON.stringify(payload)],
    );
    for (const s of input.sources ?? []) await this.insertSource(c, propertyId, s);
    for (const k of input.conflicts ?? []) await this.insertConflict(c, propertyId, k);
  }

  private async insertSource(c: PoolClient, propertyId: string, s: PropertySourceInput): Promise<void> {
    await c.query(
      `insert into public.property_sources
         (property_id, source_type, source_url, external_id, source_name, raw_payload, retrieved_at)
       values ($1, $2, $3, $4, $5, $6::jsonb, coalesce($7::timestamptz, now()))`,
      [
        propertyId,
        s.sourceType || 'unknown',
        s.sourceUrl ?? null,
        s.externalId ?? null,
        s.sourceName ?? null,
        s.rawPayload == null ? null : JSON.stringify(s.rawPayload),
        s.retrievedAt ?? null,
      ],
    );
  }

  private async insertConflict(c: PoolClient, propertyId: string, k: PropertyConflictInput): Promise<void> {
    await c.query(
      'insert into public.property_conflicts(property_id, field_path, claims) values ($1, $2, $3::jsonb)',
      [propertyId, k.fieldPath, JSON.stringify(k.claims ?? [])],
    );
  }

  async tx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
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
}
