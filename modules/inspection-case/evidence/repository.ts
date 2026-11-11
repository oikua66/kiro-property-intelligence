import type { Pool } from 'pg';
import { ConflictError, NotFoundError } from '../types';
import { MAX_PHOTOS_PER_CASE, MAX_PHOTOS_PER_ITEM } from './image';

export interface EvidenceRow {
  id: string; caseId: string; itemId: string | null; storageKey: string; mimeType: string; sizeBytes: number;
  sha256: string; capturedAt: string; status: 'pending' | 'stored' | 'deleted'; storageBackend: string; storageRemoved: boolean;
}

export interface EvidenceRepository {
  /** Reserves a row (status=pending) after checking item ownership, limits and duplicates. */
  createPending(i: { id: string; caseId: string; itemId: string; storageKey: string; mimeType: string; sizeBytes: number; sha256: string; capturedAt: string; backend: string }): Promise<EvidenceRow>;
  markStored(id: string): Promise<EvidenceRow>;
  discardPending(id: string): Promise<void>;
  get(id: string): Promise<EvidenceRow | null>;
  /** DB-first soft delete (the photo is unreachable at once). Idempotent. */
  softDelete(id: string): Promise<EvidenceRow | null>;
  markStorageRemoved(id: string): Promise<void>;
  listPending(olderThanMs: number): Promise<EvidenceRow[]>;
  listDeletedWithStorage(): Promise<EvidenceRow[]>;
}

const iso = (v: unknown) => (v instanceof Date ? v.toISOString() : String(v));
const map = (r: any): EvidenceRow => ({
  id: String(r.id), caseId: String(r.case_id), itemId: r.item_id ? String(r.item_id) : null, storageKey: String(r.storage_key),
  mimeType: String(r.mime_type), sizeBytes: Number(r.size_bytes), sha256: String(r.sha256), capturedAt: iso(r.captured_at),
  status: r.status, storageBackend: String(r.storage_backend), storageRemoved: Boolean(r.storage_removed),
});

export class NeonEvidenceRepository implements EvidenceRepository {
  constructor(private readonly pool: Pool) {}

  async createPending(i: Parameters<EvidenceRepository['createPending']>[0]): Promise<EvidenceRow> {
    const c = await this.pool.connect();
    try {
      await c.query('begin');
      // Lock the item row: concurrent uploads to one item are serialised, so limits cannot be bypassed.
      const it = await c.query('select 1 from public.case_checklist_items where id = $1 and case_id = $2 for update', [i.itemId, i.caseId]);
      if (!it.rowCount) throw new NotFoundError('checklist item not found');
      const n = await c.query(
        `select (select count(*) from public.inspection_evidence where item_id = $1 and status <> 'deleted') as per_item,
                (select count(*) from public.inspection_evidence where case_id = $2 and status <> 'deleted') as per_case`,
        [i.itemId, i.caseId],
      );
      if (Number(n.rows[0].per_item) >= MAX_PHOTOS_PER_ITEM) throw new ConflictError(`at most ${MAX_PHOTOS_PER_ITEM} photos per item`);
      if (Number(n.rows[0].per_case) >= MAX_PHOTOS_PER_CASE) throw new ConflictError(`at most ${MAX_PHOTOS_PER_CASE} photos per case`);
      let rows;
      try {
        ({ rows } = await c.query(
          `insert into public.inspection_evidence
             (id, case_id, item_id, kind, storage_key, mime_type, sha256, size_bytes, captured_at, status, storage_backend)
           values ($1,$2,$3,'photo',$4,$5,$6,$7,$8::timestamptz,'pending',$9) returning *`,
          [i.id, i.caseId, i.itemId, i.storageKey, i.mimeType, i.sha256, i.sizeBytes, i.capturedAt, i.backend],
        ));
      } catch (e: any) {
        if (e?.code === '23505') throw new ConflictError('this photo is already attached to the item');
        throw e;
      }
      await c.query('commit');
      return map(rows[0]);
    } catch (e) {
      await c.query('rollback').catch(() => undefined);
      throw e;
    } finally { c.release(); }
  }

  async markStored(id: string): Promise<EvidenceRow> {
    const { rows } = await this.pool.query(
      `with u as (update public.inspection_evidence set status = 'stored' where id = $1 and status = 'pending' returning *),
            ev as (insert into public.case_events(case_id, event_type, payload)
                   select case_id, 'evidence.added', jsonb_build_object('evidence_id', id, 'item_id', item_id, 'sha256', sha256, 'size_bytes', size_bytes, 'mime', mime_type) from u)
       select * from u`,
      [id],
    );
    if (!rows[0]) throw new NotFoundError('pending evidence not found');
    return map(rows[0]);
  }

  async discardPending(id: string): Promise<void> {
    await this.pool.query("delete from public.inspection_evidence where id = $1 and status = 'pending'", [id]);
  }

  async get(id: string): Promise<EvidenceRow | null> {
    const { rows } = await this.pool.query('select * from public.inspection_evidence where id = $1', [id]);
    return rows[0] ? map(rows[0]) : null;
  }

  async softDelete(id: string): Promise<EvidenceRow | null> {
    const { rows } = await this.pool.query(
      `with u as (update public.inspection_evidence set status = 'deleted', deleted_at = now() where id = $1 and status <> 'deleted' returning *),
            ev as (insert into public.case_events(case_id, event_type, payload)
                   select case_id, 'evidence.deleted', jsonb_build_object('evidence_id', id, 'item_id', item_id, 'sha256', sha256) from u)
       select * from u union all select * from public.inspection_evidence where id = $1 and status = 'deleted' and not exists (select 1 from u)`,
      [id],
    );
    return rows[0] ? map(rows[0]) : null;
  }

  async markStorageRemoved(id: string): Promise<void> {
    await this.pool.query('update public.inspection_evidence set storage_removed = true where id = $1', [id]);
  }

  async listPending(olderThanMs: number): Promise<EvidenceRow[]> {
    const { rows } = await this.pool.query(
      "select * from public.inspection_evidence where status = 'pending' and created_at < now() - ($1::bigint * interval '1 millisecond') order by created_at limit 100",
      [olderThanMs],
    );
    return rows.map(map);
  }

  async listDeletedWithStorage(): Promise<EvidenceRow[]> {
    const { rows } = await this.pool.query("select * from public.inspection_evidence where status = 'deleted' and storage_removed = false order by deleted_at limit 100");
    return rows.map(map);
  }
}
