import { createCaseHandler, NeonCaseRepository } from '../modules/inspection-case';
import { createNeonPool, NeonPropertyMemoryRepository } from '../modules/storage/neon';
import type { CaseRepository } from '../modules/inspection-case';

let cached: CaseRepository | undefined;

// Secrets (DATABASE_URL, CASE_API_TOKEN) are read on the server only.
export default createCaseHandler({
  apiToken: () => process.env.CASE_API_TOKEN,
  repo: () => {
    if (!cached) {
      const pool = createNeonPool(process.env.DATABASE_URL);
      cached = new NeonCaseRepository(pool, new NeonPropertyMemoryRepository(pool));
    }
    return cached;
  },
});
