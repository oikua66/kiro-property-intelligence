import { NeonCaseRepository } from '../modules/inspection-case';
import { EvidenceService, NeonEvidenceRepository, selectEvidenceStorage } from '../modules/inspection-case/evidence';
import { NeonQuestionRepository } from '../modules/inspection-case/questions';
import { createReportHandler, type PhotoReader } from '../modules/report';
import { createAppPool, NeonPropertyMemoryRepository } from '../modules/storage/neon';
import { authFromEnv, type AuthRuntime } from '../modules/account';
import { createAnalysisProvider } from '../modules/property-intake/openai';
import { NeonMaterialRepository } from '../modules/materials';

const ai = createAnalysisProvider().provider; // K-018 function C: same OpenAI provider as the analysis (v0.3 rev2 R4)

// Report endpoint (read; POST ?action=ai_draft writes only the AI draft event). Secrets are read on the server only; photos are read through EvidenceService
// (hash-checked), never by URL. Without configured storage the report lists photos without images.
type MaterialPhotos = (caseId: string) => Promise<Array<{ sourceId: string; bytes: Buffer; mime: string }>>;
let cached: { cases: NeonCaseRepository; questions: NeonQuestionRepository; readPhoto: PhotoReader | null; materialPhotos: MaterialPhotos | null; auth: AuthRuntime | null } | undefined;

function build() {
  if (!cached) {
    const pool = createAppPool(process.env.DATABASE_URL); // endpoint-guarded
    const choice = selectEvidenceStorage();
    const evidence = choice.storage ? new EvidenceService(new NeonEvidenceRepository(pool), choice.storage) : null;
    cached = {
      cases: new NeonCaseRepository(pool, new NeonPropertyMemoryRepository(pool)),
      questions: new NeonQuestionRepository(pool),
      readPhoto: evidence ? async (id) => { const r = await evidence.read(id); return { bytes: r.bytes, contentType: r.contentType }; } : null,
      // K-037: stored photos of the materials (private storage, read on the server only) for the report gallery
      materialPhotos: choice.storage ? (() => { const repo = new NeonMaterialRepository(pool), storage = choice.storage!; return async (caseId: string) => {
        const out: Array<{ sourceId: string; bytes: Buffer; mime: string }> = [];
        for (const m of (await repo.list(caseId)).filter((x) => x.kind === 'image' && x.status === 'stored').slice(0, 6)) {
          const o = await repo.originalOf(caseId, m.id); if (!o) continue; const got = await storage.get(o.storageKey); if (got) out.push({ sourceId: m.sourceId, bytes: got.bytes, mime: o.mime ?? got.contentType });
        }
        return out; }; })() : null,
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
  materialPhotos: () => build().materialPhotos,
});
