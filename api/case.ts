import { createCaseHandler, NeonCaseRepository } from '../modules/inspection-case';
import { createNeonPool, NeonPropertyMemoryRepository } from '../modules/storage/neon';
import type { CaseRepository } from '../modules/inspection-case';

import { authFromEnv, type AuthRuntime } from '../modules/account';

let cached: { repo: CaseRepository; auth: AuthRuntime | null } | undefined;

function build() {
  if (!cached) {
    const pool = createNeonPool(process.env.DATABASE_URL);
    cached = { repo: new NeonCaseRepository(pool, new NeonPropertyMemoryRepository(pool)), auth: authFromEnv(pool) };
  }
  return cached;
}

// Secrets (DATABASE_URL, CASE_API_TOKEN) are read on the server only. K-016: signed-in users are authorized by session.
export default createCaseHandler({
  apiToken: () => process.env.CASE_API_TOKEN,
  repo: () => build().repo,
  auth: () => build().auth,
});
