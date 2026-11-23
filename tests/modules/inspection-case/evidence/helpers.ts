import { randomBytes } from 'node:crypto';
import { ConflictError, NotFoundError } from '../../../../modules/inspection-case/types';
import type { EvidenceRepository, EvidenceRow } from '../../../../modules/inspection-case/evidence/repository';
import { MemoryEvidenceStorage, type EvidenceStorage } from '../../../../modules/inspection-case/evidence/storage';

export const jpeg = (n = 2000) => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), randomBytes(n)]);
export const png = (n = 2000) => Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), randomBytes(n)]);
export const webp = (n = 2000) => Buffer.concat([Buffer.from('RIFF'), Buffer.from([1, 2, 3, 4]), Buffer.from('WEBP'), randomBytes(n)]);
export const heic = () => Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypheic'), randomBytes(40)]);

/** In-memory EvidenceRepository mirroring the Neon rules, with failure injection. */
export class FakeEvidenceRepo implements EvidenceRepository {
  rows = new Map<string, EvidenceRow>();
  fail: Partial<Record<'markStored' | 'discardPending' | 'markStorageRemoved', boolean>> = {};
  constructor(private readonly items: Record<string, string> = {}) {} // itemId -> caseId

  async createPending(i: Parameters<EvidenceRepository['createPending']>[0]) {
    if (this.items[i.itemId] !== i.caseId) throw new NotFoundError('checklist item not found');
    const live = [...this.rows.values()].filter((r) => r.itemId === i.itemId && r.status !== 'deleted');
    if (live.length >= 10) throw new ConflictError('at most 10 photos per item');
    if (live.some((r) => r.sha256 === i.sha256)) throw new ConflictError('this photo is already attached to the item');
    const row: EvidenceRow = { ...i, mimeType: i.mimeType, status: 'pending', storageBackend: i.backend, storageRemoved: false };
    this.rows.set(i.id, row);
    return row;
  }
  async markStored(id: string) {
    if (this.fail.markStored) throw new Error('db down');
    const r = this.rows.get(id); if (!r || r.status !== 'pending') throw new NotFoundError('pending evidence not found');
    r.status = 'stored'; return r;
  }
  async discardPending(id: string) {
    if (this.fail.discardPending) throw new Error('db down');
    if (this.rows.get(id)?.status === 'pending') this.rows.delete(id);
  }
  async get(id: string) { return this.rows.get(id) ?? null; }
  async softDelete(id: string) { const r = this.rows.get(id); if (!r) return null; if (r.status !== 'deleted') r.status = 'deleted'; return r; }
  async markStorageRemoved(id: string) { if (this.fail.markStorageRemoved) throw new Error('db down'); const r = this.rows.get(id); if (r) r.storageRemoved = true; }
  async listPending() { return [...this.rows.values()].filter((r) => r.status === 'pending'); }
  async listDeletedWithStorage() { return [...this.rows.values()].filter((r) => r.status === 'deleted' && !r.storageRemoved); }
}

/** Storage wrapper that can be switched into failure modes. */
export class FlakyStorage implements EvidenceStorage {
  readonly backend = 'flaky-memory';
  readonly inner = new MemoryEvidenceStorage();
  failPut = false; failGet = false; failDelete = false;
  async put(k: string, b: Buffer, c: string) { if (this.failPut) throw new Error('storage down'); return this.inner.put(k, b, c); }
  async get(k: string) { if (this.failGet) throw new Error('storage down'); return this.inner.get(k); }
  async delete(k: string) { if (this.failDelete) throw new Error('storage down'); return this.inner.delete(k); }
  async exists(k: string) { return this.inner.exists(k); }
}
