// Safety guard for scripts and live tests: delegates to the shared endpoint policy
// (Neon `development` branch only; production explicitly denied). K002_* variable names are kept
// so the local, git-ignored .env.k002 secrets file does not change.
import { assertAllowedEndpoint } from '../modules/storage/endpoint-guard';

export function assertTestBranch(url: string | undefined): string {
  if (!url) throw new Error('K002_DATABASE_URL is not set');
  assertAllowedEndpoint(url);
  return url;
}
