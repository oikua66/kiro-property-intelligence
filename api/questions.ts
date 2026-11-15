import { NeonCaseRepository } from '../modules/inspection-case';
import { NeonQuestionRepository, createQuestionsHandler } from '../modules/inspection-case/questions';
import { createNeonPool, NeonPropertyMemoryRepository } from '../modules/storage/neon';

// Secrets (DATABASE_URL, CASE_API_TOKEN) are read on the server only.
let cached: { cases: NeonCaseRepository; questions: NeonQuestionRepository } | undefined;

function build() {
  if (!cached) {
    const pool = createNeonPool(process.env.DATABASE_URL); // endpoint-guarded
    cached = { cases: new NeonCaseRepository(pool, new NeonPropertyMemoryRepository(pool)), questions: new NeonQuestionRepository(pool) };
  }
  return cached;
}

export default createQuestionsHandler({
  apiToken: () => process.env.CASE_API_TOKEN,
  cases: () => build().cases,
  questions: () => build().questions,
});
