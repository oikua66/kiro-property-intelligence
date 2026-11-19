import { NeonCaseRepository } from '../modules/inspection-case';
import { EvidenceService, NeonEvidenceRepository, createEvidenceHandler, selectEvidenceStorage } from '../modules/inspection-case/evidence';
import { StorageUnavailableError } from '../modules/inspection-case/types';
import { createNeonPool, NeonPropertyMemoryRepository } from '../modules/storage/neon';
import { authFromEnv, type AuthRuntime } from '../modules/account';

// Secrets (DATABASE_URL, CASE_API_TOKEN, storage credentials) are read on the server only.
let cached: { cases: NeonCaseRepository; service: EvidenceService; auth: AuthRuntime | null } | undefined;

function notConfigured(): EvidenceService {
  const fail = async (): Promise<never> => { throw new StorageUnavailableError('photo storage is not configured'); };
  return { upload: fail, read: fail, remove: fail } as unknown as EvidenceService;
}

function build() {
  if (!cached) {
    const pool = createNeonPool(process.env.DATABASE_URL); // endpoint-guarded
    // EVIDENCE_STORAGE=ovh-s3 selects OVHcloud S3; see modules/inspection-case/evidence/select.ts. No silent fallback.
    const choice = selectEvidenceStorage();
    if (!choice.storage) console.error('photo storage disabled:', choice.reason ?? 'unknown');
    cached = {
      cases: new NeonCaseRepository(pool, new NeonPropertyMemoryRepository(pool)),
      service: choice.storage ? new EvidenceService(new NeonEvidenceRepository(pool), choice.storage) : notConfigured(),
      auth: authFromEnv(pool),
    };
  }
  return cached;
}

export default createEvidenceHandler({
  apiToken: () => process.env.CASE_API_TOKEN,
  repo: () => build().cases,
  service: () => build().service,
  auth: () => build().auth,
});
