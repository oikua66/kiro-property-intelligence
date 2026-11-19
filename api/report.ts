import { NeonCaseRepository } from '../modules/inspection-case';
import { EvidenceService, NeonEvidenceRepository, selectEvidenceStorage } from '../modules/inspection-case/evidence';
import { NeonQuestionRepository } from '../modules/inspection-case/questions';
import { createReportHandler, type PhotoReader } from '../modules/report';
import { createNeonPool, NeonPropertyMemoryRepository } from '../modules/storage/neon';
import { authFromEnv, type AuthRuntime } from '../modules/account';

// Read-only report endpoint. Secrets are read on the server only; photos are read through EvidenceService
// (hash-checked), never by URL. Without configured storage the report lists photos without images.
let cached: { cases: NeonCaseRepository; questions: NeonQuestionRepository; readPhoto: PhotoReader | null; auth: AuthRuntime | null } | undefined;

function build() {
  if (!cached) {
    const pool = createNeonPool(process.env.DATABASE_URL); // endpoint-guarded
    const choice = selectEvidenceStorage();
    const evidence = choice.storage ? new EvidenceService(new NeonEvidenceRepository(pool), choice.storage) : null;
    cached = {
      cases: new NeonCaseRepository(pool, new NeonPropertyMemoryRepository(pool)),
      questions: new NeonQuestionRepository(pool),
      readPhoto: evidence ? async (id) => { const r = await evidence.read(id); return { bytes: r.bytes, contentType: r.contentType }; } : null,
      auth: authFromEnv(pool),
    };
  }
  return cached;
}

export default createReportHandler({
  apiToken: () => process.env.CASE_API_TOKEN,
  cases: () => build().cases,
  questions: () => build().questions,
  readPhoto: () => build().readPhoto,
  auth: () => build().auth,
});
