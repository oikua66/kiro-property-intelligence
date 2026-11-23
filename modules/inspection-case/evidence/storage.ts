import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, normalize, sep } from 'node:path';
import { StorageUnavailableError } from '../types';

/** Replaceable object-store port. Implementations must keep objects private. */
export interface EvidenceStorage {
  readonly backend: string;
  put(key: string, bytes: Buffer, contentType: string): Promise<void>;
  get(key: string): Promise<{ bytes: Buffer; contentType: string } | null>;
  /** Idempotent: deleting a missing object is not an error. */
  delete(key: string): Promise<void>;
  exists(key: string): Promise<boolean>;
}

const SAFE_KEY = /^cases\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp)$/;
/** K-017: second explicit layout for case materials (originals of documents, texts, images, prepared sets). */
const SAFE_MATERIAL_KEY = /^cases\/[0-9a-f-]{36}\/materials\/[0-9a-f-]{36}\.(txt|json|pdf|jpg|png|webp)$/;
/** K-018: third explicit layout for protected working copies of materials (masked text). */
const SAFE_DERIVED_KEY = /^cases\/[0-9a-f-]{36}\/derived\/[0-9a-f-]{36}\/masked_text-mask-v\d+\.\d+\.txt$/;
export function assertSafeKey(key: string): void {
  if (!SAFE_KEY.test(key) && !SAFE_MATERIAL_KEY.test(key) && !SAFE_DERIVED_KEY.test(key)) throw new Error('invalid storage key');
}
export const derivedKey = (caseId: string, materialId: string, maskingVersion: string): string => {
  const k = `cases/${caseId}/derived/${materialId}/masked_text-${maskingVersion}.txt`;
  assertSafeKey(k);
  return k;
};
export const materialKey = (caseId: string, id: string, ext: string): string => {
  const k = `cases/${caseId}/materials/${id}.${ext}`;
  assertSafeKey(k);
  return k;
};

/** Test double. */
export class MemoryEvidenceStorage implements EvidenceStorage {
  readonly backend = 'memory';
  readonly objects = new Map<string, { bytes: Buffer; contentType: string }>();
  async put(key: string, bytes: Buffer, contentType: string) { assertSafeKey(key); this.objects.set(key, { bytes: Buffer.from(bytes), contentType }); }
  async get(key: string) { return this.objects.get(key) ?? null; }
  async delete(key: string) { this.objects.delete(key); }
  async exists(key: string) { return this.objects.has(key); }
}

/** Local development only (git-ignored directory on this machine). Never used on Vercel. */
export class FileEvidenceStorage implements EvidenceStorage {
  readonly backend = 'local-file';
  constructor(private readonly root: string) {}
  private path(key: string): string {
    assertSafeKey(key);
    const p = normalize(join(this.root, key));
    if (!p.startsWith(normalize(this.root) + sep)) throw new Error('invalid storage key');
    return p;
  }
  async put(key: string, bytes: Buffer, contentType: string) {
    const p = this.path(key);
    try {
      await mkdir(dirname(p), { recursive: true });
      await writeFile(p, bytes);
      await writeFile(p + '.type', contentType);
    } catch { throw new StorageUnavailableError('local storage write failed'); }
  }
  async get(key: string) {
    const p = this.path(key);
    try { return { bytes: await readFile(p), contentType: (await readFile(p + '.type', 'utf8')) || 'application/octet-stream' }; } catch { return null; }
  }
  async delete(key: string) { const p = this.path(key); await rm(p, { force: true }); await rm(p + '.type', { force: true }); }
  async exists(key: string) { try { await stat(this.path(key)); return true; } catch { return false; } }
}
