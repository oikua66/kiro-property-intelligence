import { NeonCaseRepository } from '../modules/inspection-case';
import { EvidenceService, NeonEvidenceRepository, createEvidenceHandler, selectEvidenceStorage } from '../modules/inspection-case/evidence';
import { StorageUnavailableError } from '../modules/inspection-case/types';
import { createAppPool, NeonPropertyMemoryRepository } from '../modules/storage/neon';
import { authFromEnv, type AuthRuntime } from '../modules/account';
import { createAnalysisProvider } from '../modules/property-intake/openai';
import { reviewFreePhotos } from '../modules/inspection-case/free-review';
import { requestSpecialistsFor } from '../modules/specialists';

// Secrets (DATABASE_URL, CASE_API_TOKEN, storage credentials) are read on the server only.
let cached: { cases: NeonCaseRepository; service: EvidenceService; auth: AuthRuntime | null } | undefined;

function notConfigured(): EvidenceService {
  const fail = async (): Promise<never> => { throw new StorageUnavailableError('photo storage is not configured'); };
  return { upload: fail, read: fail, remove: fail } as unknown as EvidenceService;
}

function build() {
  if (!cached) {
    const pool = createAppPool(process.env.DATABASE_URL); // endpoint-guarded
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

// K-028 free inspection: one AI look at the free photos, then the specialists the photos point to (once each).
async function review(caseId: string, lang: string): Promise<unknown> {
  const b = build();
  const ai = createAnalysisProvider().provider;
  if (!ai) return { observations: [], error: 'ai_not_configured' };
  const r = await reviewFreePhotos({ cases: b.cases, evidence: b.service, ai }, caseId, lang);
  if (!r) return { observations: [] };
  const keys = [...new Set(r.observations.filter((o) => o.concern && o.specialist).map((o) => o.specialist!))];
  const called = await requestSpecialistsFor(b.cases, caseId, keys, r.observations.map((o) => o.observation), lang);
  return { ...r, specialistsCalled: called };
}

export default createEvidenceHandler({
  review,
  apiToken: () => process.env.CASE_API_TOKEN,
  repo: () => build().cases,
  service: () => build().service,
  auth: () => build().auth,
});
