import { NeonCaseRepository } from '../modules/inspection-case';
import { EvidenceService, NeonEvidenceRepository, selectEvidenceStorage } from '../modules/inspection-case/evidence';
import { NeonQuestionRepository } from '../modules/inspection-case/questions';
import { createReportHandler, type PhotoReader } from '../modules/report';
import { createAppPool, NeonPropertyMemoryRepository } from '../modules/storage/neon';
import { authFromEnv, type AuthRuntime } from '../modules/account';
import { createAnalysisProvider } from '../modules/property-intake/openai';

const ai = createAnalysisProvider().provider; // K-018 function C: same OpenAI provider as the analysis (v0.3 rev2 R4)

// Report endpoint (read; POST ?action=ai_draft writes only the AI draft event). Secrets are read on the server only; photos are read through EvidenceService
// (hash-checked), never by URL. Without configured storage the report lists photos without images.
let cached: { cases: NeonCaseRepository; questions: NeonQuestionRepository; readPhoto: PhotoReader | null; auth: AuthRuntime | null } | undefined;

function build() {
  if (!cached) {
    const pool = createAppPool(process.env.DATABASE_URL); // endpoint-guarded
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
  ai: () => ai,
});
