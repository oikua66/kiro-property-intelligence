import type { IncomingMessage, ServerResponse } from 'node:http';

// K-045: the early P0 listing flow (DIM.RIA search -> normalizer -> Supabase -> HTML) is retired.
// The competition product never calls this route. It used DIM_RIA_API_KEY and the Supabase service-role key without
// any access check, so it now answers 410 and reads no environment variable. The modules it used stay in the
// repository as history (modules/search, modules/normalizer, modules/storage/supabase.ts, modules/renderer).
export default async function handler(_req: IncomingMessage, res: ServerResponse): Promise<void> {
  res.statusCode = 410;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.end(JSON.stringify({ error: 'retired' }));
}
