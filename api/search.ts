import type { IncomingMessage, ServerResponse } from 'node:http';

// K-045: the early M1 DIM.RIA search endpoint is retired. The competition product never calls this route.
// It used DIM_RIA_API_KEY without any access check, so it now answers 410 and reads no environment variable.
// The search adapters stay in modules/search (covered by npm run test:m1) as history.
export default async function handler(_req: IncomingMessage, res: ServerResponse): Promise<void> {
  res.statusCode = 410;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.end(JSON.stringify({ error: 'retired' }));
}
