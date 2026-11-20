import { authFromEnv, type AuthRuntime } from '../modules/account';
import { NeonCaseRepository } from '../modules/inspection-case';
import { selectEvidenceStorage, type EvidenceStorage } from '../modules/inspection-case/evidence';
import { createMaterialsHandler, NeonMaterialRepository } from '../modules/materials';
import { createAnalysisProvider, type AnalysisProviderChoice } from '../modules/property-intake/openai';
import { createAppPool, NeonPropertyMemoryRepository } from '../modules/storage/neon';
import { fictionalOnly } from '../modules/inspection-case/ui';

// K-017 materials and analysis. Needs migrations 20261119000000 + 20261119010000 (not applied; owner approval).
// Real AI stays OFF unless AI_ANALYSIS_PROVIDER=openai, AI_ANALYSIS_ENABLED=true, OPENAI_API_KEY and AI_ANALYSIS_DAILY_RUNS
// are all set (owner decision O4). Secrets are read on the server only.
let cached: { cases: NeonCaseRepository; materials: NeonMaterialRepository; storage: EvidenceStorage | null; ai: AnalysisProviderChoice; auth: AuthRuntime | null } | undefined;

function build() {
  if (!cached) {
    const pool = createAppPool(process.env.DATABASE_URL); // endpoint-guarded
    const choice = selectEvidenceStorage();
    const ai = createAnalysisProvider();
    if (!ai.provider) console.error('ai analysis off:', ai.reason ?? 'unknown');
    cached = {
      cases: new NeonCaseRepository(pool, new NeonPropertyMemoryRepository(pool)),
      materials: new NeonMaterialRepository(pool), storage: choice.storage ?? null, ai, auth: authFromEnv(pool),
    };
  }
  return cached;
}

export default createMaterialsHandler({
  apiToken: () => process.env.CASE_API_TOKEN,
  fictionalOnly: () => fictionalOnly(),
  cases: () => build().cases,
  materials: () => build().materials,
  storage: () => build().storage,
  ai: () => build().ai,
  auth: () => build().auth,
});
