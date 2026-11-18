import { randomUUID } from 'node:crypto';
import { NotFoundError, PayloadTooLargeError, StorageUnavailableError, ValidationError } from '../types';
import { MAX_IMAGE_BYTES, MAX_UPLOAD_BYTES, detectImage, sha256Hex } from './image';
import type { EvidenceRepository, EvidenceRow } from './repository';
import type { EvidenceStorage } from './storage';

export interface EvidenceView {
  id: string; caseId: string; itemId: string | null; mimeType: string; sizeBytes: number; sha256: string; capturedAt: string; status: string;
}
const view = (r: EvidenceRow): EvidenceView => ({
  id: r.id, caseId: r.caseId, itemId: r.itemId, mimeType: r.mimeType, sizeBytes: r.sizeBytes, sha256: r.sha256, capturedAt: r.capturedAt, status: r.status,
});

/**
 * Orchestrates Neon metadata and the private object store with explicit compensation, so a partial failure
 * never leaves a visible photo without bytes, or bytes that nothing refers to (sweep() repairs the rest).
 */
export class EvidenceService {
  constructor(
    private readonly repo: EvidenceRepository,
    private readonly storage: EvidenceStorage,
    private readonly opts: { maxUploadBytes?: number; log?: (m: string) => void; now?: () => Date } = {},
  ) {}

  private get limit(): number { return Math.min(this.opts.maxUploadBytes ?? MAX_UPLOAD_BYTES, MAX_IMAGE_BYTES); }
  private log(m: string) { (this.opts.log ?? ((x) => console.error(x)))(m); }
  /**
   * A row is only handled by the storage that wrote it. Rows of another backend (e.g. legacy Vercel Blob rows
   * read by an OVH-configured deployment) are never looked up, overwritten or deleted in the wrong store.
   */
  private ours(r: EvidenceRow): boolean { return r.storageBackend === this.storage.backend; }

  async upload(input: { caseId: string; itemId: string; bytes: Buffer; capturedAt?: string }): Promise<EvidenceView> {
    const { bytes } = input;
    if (!bytes.length) throw new ValidationError('empty file');
    if (bytes.length > this.limit) throw new PayloadTooLargeError(`image is larger than ${Math.floor(this.limit / 1048576)} MB`);
    const kind = detectImage(bytes); // real type from content
    const id = randomUUID();
    const key = `cases/${input.caseId}/${id}.${kind.ext}`;
    const now = (this.opts.now?.() ?? new Date());
    let captured = input.capturedAt ? new Date(input.capturedAt) : now;
    if (Number.isNaN(captured.getTime()) || captured.getTime() > now.getTime() + 86_400_000 || captured.getTime() < now.getTime() - 10 * 365 * 86_400_000) captured = now;

    // 1) reserve metadata (checks ownership, limits, duplicates) 2) store bytes 3) publish
    await this.repo.createPending({
      id, caseId: input.caseId, itemId: input.itemId, storageKey: key, mimeType: kind.mime, sizeBytes: bytes.length,
      sha256: sha256Hex(bytes), capturedAt: captured.toISOString(), backend: this.storage.backend,
    });
    try {
      await this.storage.put(key, bytes, kind.mime);
    } catch (e) {
      await this.repo.discardPending(id).catch(() => this.log(`evidence ${id}: pending row left for sweep`));
      throw e instanceof StorageUnavailableError ? e : new StorageUnavailableError('photo storage failed');
    }
    try {
      return view(await this.repo.markStored(id));
    } catch (e) {
      // Bytes exist but the row could not be published: remove the bytes, or leave 'pending' for sweep().
      await this.storage.delete(key).then(
        () => this.repo.discardPending(id).catch(() => undefined),
        () => this.log(`evidence ${id}: orphan object left for sweep`),
      );
      throw e;
    }
  }

  async read(id: string): Promise<{ view: EvidenceView; bytes: Buffer; contentType: string }> {
    const row = await this.repo.get(id);
    if (!row || row.status !== 'stored') throw new NotFoundError('photo not found');
    if (!this.ours(row)) { this.log(`evidence ${id}: stored in another backend`); throw new StorageUnavailableError('photo is stored in another storage backend'); }
    const obj = await this.storage.get(row.storageKey);
    if (!obj) { this.log(`evidence ${id}: object missing in storage`); throw new NotFoundError('photo file is not available'); }
    if (sha256Hex(obj.bytes) !== row.sha256) { this.log(`evidence ${id}: checksum mismatch`); throw new StorageUnavailableError('stored photo failed its integrity check'); }
    return { view: view(row), bytes: obj.bytes, contentType: row.mimeType };
  }

  async remove(id: string): Promise<EvidenceView> {
    const row = await this.repo.softDelete(id); // DB first: unreachable immediately even if storage is down
    if (!row) throw new NotFoundError('photo not found');
    if (!row.storageRemoved && !this.ours(row)) this.log(`evidence ${id}: deleted in metadata; object stays in its own backend`);
    else if (!row.storageRemoved) {
      try { await this.storage.delete(row.storageKey); await this.repo.markStorageRemoved(id); }
      catch { this.log(`evidence ${id}: storage delete failed, will retry in sweep`); }
    }
    return view(row);
  }

  /** Repairs interrupted operations. Safe to run repeatedly (cron/manual). */
  async sweep(pendingOlderThanMs = 10 * 60_000): Promise<{ published: number; discarded: number; purged: number; failed: number; skipped: number }> {
    const out = { published: 0, discarded: 0, purged: 0, failed: 0, skipped: 0 };
    for (const r of await this.repo.listPending(pendingOlderThanMs)) {
      if (!this.ours(r)) { out.skipped++; continue; }
      try {
        const obj = await this.storage.get(r.storageKey);
        if (obj && sha256Hex(obj.bytes) === r.sha256) { await this.repo.markStored(r.id); out.published++; }
        else { if (obj) await this.storage.delete(r.storageKey); await this.repo.discardPending(r.id); out.discarded++; }
      } catch { out.failed++; }
    }
    for (const r of await this.repo.listDeletedWithStorage()) {
      if (!this.ours(r)) { out.skipped++; continue; }
      try { await this.storage.delete(r.storageKey); await this.repo.markStorageRemoved(r.id); out.purged++; } catch { out.failed++; }
    }
    return out;
  }
}
