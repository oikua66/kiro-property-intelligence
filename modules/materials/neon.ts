import type { Pool } from 'pg';
import type { Extraction, MaterialKind, Role } from './pipeline';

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
  sentToAI: boolean;
  status: 'stored' | 'failed' | 'not_stored';
  createdAt: string;
}

export interface MaterialRow extends Omit<MaterialView, 'createdAt'> {
  caseId: string;
  sha256: string | null;
  storageKey: string | null;
  storageBackend: string | null;
}

const iso = (v: unknown) => (v instanceof Date ? v.toISOString() : String(v));
const view = (r: Record<string, unknown>): MaterialView => ({
  id: String(r.id), sourceId: String(r.source_id), kind: r.kind as MaterialKind, role: r.role as Role, label: String(r.label),
  mime: (r.mime_type as string) ?? null, sizeBytes: r.size_bytes == null ? null : Number(r.size_bytes), extraction: r.extraction as Extraction,
  note: String(r.note ?? ''), sentToAI: !!r.sent_to_ai, status: r.status as MaterialView['status'], createdAt: iso(r.created_at),
});

export interface MaterialStore {
  insert(row: MaterialRow): Promise<void>;
  list(caseId: string): Promise<MaterialView[]>;
  markSent(caseId: string, sourceIds: string[]): Promise<void>;
  aiRunsSince(since: Date): Promise<number>;
  recordAiRun(r: { accountId: string | null; caseId: string | null; provider: string; model: string | null; inputChars: number; outcome: 'used' | 'failed' }): Promise<void>;
}

/** Neon storage for material metadata and AI runs (migration 20261119010000, not applied). */
export class NeonMaterialRepository implements MaterialStore {
  constructor(private readonly pool: Pool) {}

  async insert(r: MaterialRow): Promise<void> {
    await this.pool.query(
      `insert into public.case_materials(id, case_id, source_id, kind, role, label, mime_type, size_bytes, sha256, storage_key, storage_backend, extraction, note, sent_to_ai, status)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
      [r.id, r.caseId, r.sourceId, r.kind, r.role, r.label, r.mime, r.sizeBytes, r.sha256, r.storageKey, r.storageBackend, r.extraction, r.note, r.sentToAI, r.status],
    );
  }

  async list(caseId: string): Promise<MaterialView[]> {
    const { rows } = await this.pool.query('select * from public.case_materials where case_id = $1 order by created_at, id', [caseId]);
    return rows.map(view);
  }

  async markSent(caseId: string, sourceIds: string[]): Promise<void> {
    for (const s of sourceIds) await this.pool.query('update public.case_materials set sent_to_ai = true where case_id = $1 and source_id = $2', [caseId, s]);
  }

  async aiRunsSince(since: Date): Promise<number> {
    const { rows } = await this.pool.query('select count(*) as n from public.ai_analysis_runs where created_at >= $1', [since.toISOString()]);
    return Number(rows[0].n);
  }

  async recordAiRun(r: { accountId: string | null; caseId: string | null; provider: string; model: string | null; inputChars: number; outcome: 'used' | 'failed' }): Promise<void> {
    await this.pool.query('insert into public.ai_analysis_runs(account_id, case_id, provider, model, input_chars, outcome) values ($1,$2,$3,$4,$5,$6)',
      [r.accountId, r.caseId, r.provider, r.model, r.inputChars, r.outcome]);
  }
}
