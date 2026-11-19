import { NeonCaseRepository } from '../modules/inspection-case';
import { NeonQuestionRepository, createQuestionsHandler } from '../modules/inspection-case/questions';
import { createTranslationProvider } from '../modules/inspection-case/translation/providers';
import { TranslationService } from '../modules/inspection-case/translation/service';
import { createNeonPool, NeonPropertyMemoryRepository } from '../modules/storage/neon';
import { authFromEnv, type AuthRuntime } from '../modules/account';

// Secrets (DATABASE_URL, CASE_API_TOKEN, OPENAI_API_KEY) are read on the server only.
// Automatic translation stays OFF unless TRANSLATION_PROVIDER=openai, TRANSLATION_ENABLED=true, OPENAI_API_KEY and
// TRANSLATION_DAILY_CHAR_LIMIT are all set. Without them questions, answers and manual translations still work.
let cached: { cases: NeonCaseRepository; questions: NeonQuestionRepository; translation: TranslationService; auth: AuthRuntime | null } | undefined;

function build() {
  if (!cached) {
    const pool = createNeonPool(process.env.DATABASE_URL); // endpoint-guarded
    const questions = new NeonQuestionRepository(pool);
    const choice = createTranslationProvider();
    cached = {
      cases: new NeonCaseRepository(pool, new NeonPropertyMemoryRepository(pool)),
      questions,
      translation: new TranslationService(questions, { provider: choice.provider, dailyCharLimit: choice.dailyCharLimit, notConfiguredReason: choice.reason }),
      auth: authFromEnv(pool),
    };
  }
  return cached;
}

export default createQuestionsHandler({
  apiToken: () => process.env.CASE_API_TOKEN,
  cases: () => build().cases,
  questions: () => build().questions,
  translation: () => build().translation,
  auth: () => build().auth,
});
