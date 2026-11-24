import type { Pool } from 'pg';
import { outsideRls } from '../storage/rls';
import type { Extraction, MaterialKind, Role } from './pipeline';
import type { PdStatus, SourceClass } from '../property-intake/privacy';

/** What the page sees about a material. No storage key, no content. */
export interface MaterialView {
  id: string;
  sourceId: string;
  kind: MaterialKind;
  role: Role;
  label: string;
  mime: string | null;
  sizeBytes: number | null;
  extraction: Extraction;
  note: string;
  sourceClass: SourceClass;
  pdStatus: PdStatus | 'not_scanned';
  aiAllowed: boolean;
  sentToAI: boolean;
  status: 'stored' | 'failed' | 'not_stored';
  createdAt: string;
}

export interface MaterialRow extends Omit<MaterialView, 'createdAt'> {
  caseId: string;
  sha256: string | null;
  storageKey: string | null;
  storageBackend: string | null;
  maskingVersion: string | null;
}

/** Protected working copy (metadata only; the text itself is in private storage). */
export interface DerivativeRow {
  materialId: string; kind: 'masked_text'; storageKey: string | null; sha256: string | null; maskingVersion: string;
  detectors: Record<string, number>; aiAllowed: boolean;
}

const iso = (v: unknown) => (v instanceof Date ? v.toISOString() : String(v));
const view = (r: Record<string, unknown>): MaterialView => ({
  id: String(r.id), sourceId: String(r.source_id), kind: r.kind as MaterialKind, role: r.role as Role, label: String(r.label),
  mime: (r.mime_type as string) ?? null, sizeBytes: r.size_bytes == null ? null : Number(r.size_bytes), extraction: r.extraction as Extraction,
  note: String(r.note ?? ''), sourceClass: (r.source_class as SourceClass) ?? 'private', pdStatus: (r.pd_status as MaterialView['pdStatus']) ?? 'not_scanned', aiAllowed: r.ai_allowed === true, sentToAI: !!r.sent_to_ai, status: r.status as MaterialView['status'], createdAt: iso(r.created_at),
});

export interface MaterialStore {
  insert(row: MaterialRow): Promise<void>;
  insertDerivative(row: DerivativeRow): Promise<void>;
  list(caseId: string): Promise<MaterialView[]>;
  markSent(caseId: string, sourceIds: string[]): Promise<void>;
  aiRunsSince(since: Date): Promise<number>;
  /** K-021: storage key and type of a stored original (photo or PDF) of this case, or null. */
  originalOf?(caseId: string, materialId: string): Promise<{ storageKey: string; mime: string | null } | null>;
  /** K-020: AI runs without an account (guests and legacy case tokens) since the given time. */
  guestAiRunsSince?(since: Date): Promise<number>;
  recordAiRun(r: { accountId: string | null; caseId: string | null; provider: string; model: string | null; inputChars: number; outcome: 'used' | 'failed' }): Promise<void>;
  /** v0.3 rev2 06 §4a (R5): the user's confirmation (fact, date, terms version). Migration 20261122000000. */
  recordConfirmation(c: { accountId: string; caseId: string | null; termsVersion: string; fictional: boolean; materials: number }): Promise<void>;
}

/** Neon storage for material metadata and AI runs (migration 20261119010000, not applied). */
export class NeonMaterialRepository implements MaterialStore {
  constructor(private readonly pool: Pool) {}

  async recordConfirmation(c: { accountId: string; caseId: string | null; termsVersion: string; fictional: boolean; materials: number }): Promise<void> {
    await this.pool.query(
      'insert into public.processing_confirmations(account_id, case_id, terms_version, fictional_declared, materials_count) values ($1,$2,$3,$4,$5)',
      [c.accountId, c.caseId, c.termsVersion, c.fictional, c.materials],
    );
  }

  async insert(r: MaterialRow): Promise<void> {
    await this.pool.query(
      `insert into public.case_materials(id, case_id, source_id, kind, role, source_class, label, mime_type, size_bytes, sha256, storage_key, storage_backend, extraction, note,
         masking_version, pd_status, ai_allowed, sent_to_ai, status)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)`,
      [r.id, r.caseId, r.sourceId, r.kind, r.role, r.sourceClass, r.label, r.mime, r.sizeBytes, r.sha256, r.storageKey, r.storageBackend, r.extraction, r.note,
        r.maskingVersion, r.pdStatus, r.aiAllowed, r.sentToAI, r.status],
    );
  }

  async insertDerivative(d: DerivativeRow): Promise<void> {
    await this.pool.query(
      `insert into public.material_derivatives(material_id, kind, storage_key, sha256, masking_version, detectors, ai_allowed) values ($1,$2,$3,$4,$5,$6,$7)
       on conflict (material_id, kind, masking_version) do nothing`,
      [d.materialId, d.kind, d.storageKey, d.sha256, d.maskingVersion, JSON.stringify(d.detectors), d.aiAllowed],
    );
  }

  async originalOf(caseId: string, materialId: string): Promise<{ storageKey: string; mime: string | null } | null> {
    const { rows } = await this.pool.query("select storage_key, mime_type from public.case_materials where case_id = $1 and id = $2 and status = 'stored' and storage_key is not null", [caseId, materialId]);
    return rows[0] ? { storageKey: String(rows[0].storage_key), mime: (rows[0].mime_type as string) ?? null } : null;
  }

  async list(caseId: string): Promise<MaterialView[]> {
    const { rows } = await this.pool.query('select * from public.case_materials where case_id = $1 order by created_at, id', [caseId]);
    return rows.map(view);
  }

  async markSent(caseId: string, sourceIds: string[]): Promise<void> {
    for (const s of sourceIds) await this.pool.query('update public.case_materials set sent_to_ai = true where case_id = $1 and source_id = $2', [caseId, s]);
  }

  // The daily AI budget is a server limit across all users: counted and recorded as the owner role, outside RLS.
  async aiRunsSince(since: Date): Promise<number> {
    const { rows } = await outsideRls(() => this.pool.query('select count(*) as n from public.ai_analysis_runs where created_at >= $1', [since.toISOString()]));
    return Number(rows[0].n);
  }

  async guestAiRunsSince(since: Date): Promise<number> {
    const { rows } = await outsideRls(() => this.pool.query('select count(*) as n from public.ai_analysis_runs where account_id is null and created_at >= $1', [since.toISOString()]));
    return Number(rows[0].n);
  }

  async recordAiRun(r: { accountId: string | null; caseId: string | null; provider: string; model: string | null; inputChars: number; outcome: 'used' | 'failed' }): Promise<void> {
    await outsideRls(() => this.pool.query('insert into public.ai_analysis_runs(account_id, case_id, provider, model, input_chars, outcome) values ($1,$2,$3,$4,$5,$6)',
      [r.accountId, r.caseId, r.provider, r.model, r.inputChars, r.outcome]));
  }
}
