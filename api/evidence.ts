import { NeonCaseRepository } from '../modules/inspection-case';
import { EvidenceService, NeonEvidenceRepository, VercelBlobEvidenceStorage, createEvidenceHandler } from '../modules/inspection-case/evidence';
import { StorageUnavailableError } from '../modules/inspection-case/types';
import { createNeonPool, NeonPropertyMemoryRepository } from '../modules/storage/neon';

// Secrets (DATABASE_URL, CASE_API_TOKEN, Blob credentials) are read on the server only.
let cached: { cases: NeonCaseRepository; service: EvidenceService } | undefined;

function notConfigured(): EvidenceService {
  const fail = async (): Promise<never> => { throw new StorageUnavailableError('photo storage is not configured'); };
  return { upload: fail, read: fail, remove: fail } as unknown as EvidenceService;
}

function build() {
  if (!cached) {
    const pool = createNeonPool(process.env.DATABASE_URL); // endpoint-guarded
    // Private Blob store: OIDC (BLOB_STORE_ID) on Vercel, or BLOB_READ_WRITE_TOKEN. No silent fallback to anything else.
    const hasBlob = Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
    cached = {
      cases: new NeonCaseRepository(pool, new NeonPropertyMemoryRepository(pool)),
      service: hasBlob ? new EvidenceService(new NeonEvidenceRepository(pool), new VercelBlobEvidenceStorage()) : notConfigured(),
    };
  }
  return cached;
}

export default createEvidenceHandler({
  apiToken: () => process.env.CASE_API_TOKEN,
  repo: () => build().cases,
  service: () => build().service,
});
