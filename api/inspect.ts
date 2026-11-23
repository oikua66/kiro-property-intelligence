import type { IncomingMessage, ServerResponse } from 'node:http';
import { accountsUi, fictionalOnly, renderInspectionPage } from '../modules/inspection-case/ui';

// Static mobile page. No data and no secrets are embedded; data comes from /api/case with a token.
export default function handler(req: IncomingMessage, res: ServerResponse): void {
  if (req.method !== 'GET') {
    res.writeHead(405, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: 'Method not allowed' }));
    return;
  }
  res.statusCode = 200;
  res.setHeader('content-type', 'text/html; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.setHeader('x-content-type-options', 'nosniff');
  res.setHeader('referrer-policy', 'no-referrer');
  res.setHeader('content-security-policy', "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self' data: blob:; font-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
  res.end(renderInspectionPage({ fictionalOnly: fictionalOnly(), accountsUi: accountsUi() }));
}
