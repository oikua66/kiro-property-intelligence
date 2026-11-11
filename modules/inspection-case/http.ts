import { timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { parseLang } from './profile';
import { ConflictError, NotFoundError, ValidationError, type CaseRepository } from './types';

export interface CaseHandlerDeps {
  repo: () => CaseRepository;
  apiToken: () => string | undefined;
}

const MAX_BODY = 64 * 1024;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function send(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.setHeader('x-content-type-options', 'nosniff');
  res.end(JSON.stringify(body));
}

function tokenOk(provided: string | undefined, expected: string): boolean {
  if (!provided) return false;
  const a = Buffer.from(provided), b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const ch of req) {
    size += (ch as Buffer).length;
    if (size > MAX_BODY) throw new ValidationError('body too large');
    chunks.push(ch as Buffer);
  }
  if (!size) return {};
  try {
    const v = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error();
    return v as Record<string, unknown>;
  } catch {
    throw new ValidationError('body must be a JSON object');
  }
}

function uuid(v: string | null, name: string): string {
  if (!v || !UUID.test(v)) throw new ValidationError(`${name} must be a UUID`);
  return v;
}

/**
 * Server API for Inspection Case. Fails closed: without CASE_API_TOKEN every call is refused.
 *  POST   ?                       {profile, lang?}          create case
 *  GET    ?id=                                              read case aggregate
 *  PATCH  ?id=                    {profile, expected_version?}
 *  POST   ?id=&action=session     {lang?}
 *  POST   ?action=seed&session_id=
 *  POST   ?action=item&session_id=  {code, section, title, guidance?}
 *  PATCH  ?action=item&item_id=   {status?, comment?}
 */
export function createCaseHandler(deps: CaseHandlerDeps) {
  return async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
    try {
      const expected = deps.apiToken();
      if (!expected) return send(res, 503, { error: 'API is not configured' });
      const header = req.headers['x-case-token'];
      if (!tokenOk(Array.isArray(header) ? header[0] : header, expected)) return send(res, 401, { error: 'Unauthorized' });

      const url = new URL(req.url ?? '/', 'https://local.invalid');
      const action = url.searchParams.get('action');
      const method = req.method ?? 'GET';
      const repo = deps.repo();

      if (method === 'GET' && !action) {
        const agg = await repo.getCase(uuid(url.searchParams.get('id'), 'id'));
        return agg ? send(res, 200, agg) : send(res, 404, { error: 'Case not found' });
      }
      if (method === 'POST' && !action) {
        const body = await readJson(req);
        const agg = await repo.createCase({ profile: body.profile as never, lang: parseLang(body.lang) });
        return send(res, 201, agg);
      }
      if (method === 'PATCH' && !action) {
        const body = await readJson(req);
        const ev = body.expected_version;
        if (ev !== undefined && !Number.isInteger(ev)) throw new ValidationError('expected_version must be an integer');
        const agg = await repo.updateProfile(uuid(url.searchParams.get('id'), 'id'), body.profile as never, ev as number | undefined);
        return send(res, 200, agg);
      }
      if (method === 'POST' && action === 'session') {
        const body = await readJson(req);
        const s = await repo.startSession(uuid(url.searchParams.get('id'), 'id'), body.lang === undefined ? undefined : parseLang(body.lang));
        return send(res, 201, s);
      }
      if (method === 'POST' && action === 'seed') {
        return send(res, 201, await repo.seedChecklist(uuid(url.searchParams.get('session_id'), 'session_id')));
      }
      if (method === 'POST' && action === 'item') {
        const body = await readJson(req);
        const item = await repo.addChecklistItem(uuid(url.searchParams.get('session_id'), 'session_id'), {
          code: body.code as string, section: body.section as string, title: body.title as string,
          guidance: body.guidance as string | undefined,
        });
        return send(res, 201, item);
      }
      if (method === 'PATCH' && action === 'item') {
        const body = await readJson(req);
        const item = await repo.updateChecklistItem(uuid(url.searchParams.get('item_id'), 'item_id'), {
          status: body.status as never, comment: body.comment as string | undefined,
        });
        return send(res, 200, item);
      }
      return send(res, 405, { error: 'Method or action not allowed' });
    } catch (e) {
      if (e instanceof ValidationError) return send(res, 400, { error: e.message });
      if (e instanceof NotFoundError) return send(res, 404, { error: e.message });
      if (e instanceof ConflictError) return send(res, 409, { error: e.message });
      console.error('case api error:', e instanceof Error ? e.name : 'unknown'); // no details: may contain SQL/secrets
      return send(res, 500, { error: 'Internal error' });
    }
  };
}
