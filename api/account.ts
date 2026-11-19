import { authFromEnv, createAccountHandler, type AuthRuntime } from '../modules/account';
import { createNeonPool } from '../modules/storage/neon';

// K-016 sign-in and private portfolio. OFF (503) unless AUTH_ENABLED=true, APP_BASE_URL and a mailer are configured,
// and only after migration 20261119000000 is applied (owner approval). Secrets are read on the server only.
let cached: { auth: AuthRuntime | null } | undefined;

export default createAccountHandler({
  serverSecret: () => process.env.CASE_API_TOKEN,
  auth: () => {
    if (!cached) cached = { auth: (process.env.AUTH_ENABLED ?? '').trim() === 'true' ? authFromEnv(createNeonPool(process.env.DATABASE_URL)) : null };
    return cached.auth;
  },
});
