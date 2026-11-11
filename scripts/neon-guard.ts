// Safety guard: writes are allowed only to the Neon `development` branch endpoint (renamed from k002-test).
// K002_* variable names are kept so the local, git-ignored .env.k002 secrets file does not change.
export const TEST_ENDPOINT = process.env.K002_EXPECTED_ENDPOINT ?? 'ep-wispy-shadow-baejj19w';

const endpointOf = (u: string): string => new URL(u).hostname.split('.')[0].replace(/-pooler$/, '');

export function assertTestBranch(url: string | undefined): string {
  if (!url) throw new Error('K002_DATABASE_URL is not set');
  const ep = endpointOf(url);
  if (ep !== TEST_ENDPOINT) throw new Error(`endpoint ${ep} is not the approved test endpoint`);
  const prod = process.env.DATABASE_URL;
  if (prod && endpointOf(prod) === ep) throw new Error('test URL points at the production endpoint');
  return url;
}
