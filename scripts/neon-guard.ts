// Safety guard for scripts and live tests: delegates to the shared endpoint policy.
// Default: Neon `development` branch only (K002_DATABASE_URL from the git-ignored .env.k002); production refused.
// K-018 (owner authorized Production, 2026-11-22): a script run with --confirm-production targets the Neon
// `production` branch through PROD_DATABASE_URL, and the policy then refuses the development endpoint instead.
import { assertAllowedEndpoint } from '../modules/storage/endpoint-guard';

export function assertTestBranch(url: string | undefined): string {
  if (!url) throw new Error('K002_DATABASE_URL is not set');
  assertAllowedEndpoint(url);
  return url;
}

/** URL for a maintenance script: development with --confirm-test-branch, production with --confirm-production. */
export function scriptDatabaseUrl(argv: string[] = process.argv): { url: string; target: 'development' | 'production' } {
  if (argv.includes('--confirm-production')) {
    process.env.YLE_DB_TARGET = 'production';
    const url = process.env.PROD_DATABASE_URL;
    if (!url) throw new Error('PROD_DATABASE_URL is not set');
    assertAllowedEndpoint(url);
    return { url, target: 'production' };
  }
  if (!argv.includes('--confirm-test-branch')) throw new Error('Refusing: pass --confirm-test-branch or --confirm-production');
  return { url: assertTestBranch(process.env.K002_DATABASE_URL), target: 'development' };
}
