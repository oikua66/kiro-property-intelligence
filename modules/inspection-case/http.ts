import type { IncomingMessage, ServerResponse } from 'node:http';
import { UUID_RE, tokenOk } from './auth';
import { IntakeError, IntakeService } from '../property-intake/service';
import { DEMO_FIXTURES } from '../../fixtures/intake/demo-properties';
import { clientAddress, clientKey, demoPolicy, sameOrigin, type DemoPolicy } from './demo';
import { parseLang } from './profile';
import { ConflictError, NotFoundError, RateLimitError, ValidationError, type CaseRepository } from './types';

export interface CaseHandlerDeps {
  repo: () => CaseRepository;
  apiToken: () => string | undefined;
  intake?: () => IntakeService;
  /** Public demo policy; defaults to demoPolicy(process.env). */
  demo?: () => DemoPolicy;
}

const MAX_BODY = 64 * 1024;
const UUID = UUID_RE;

function send(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.setHeader('x-content-type-options', 'nosniff');
  res.end(JSON.stringify(body));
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
 * Auth: header x-case-token = server token (admin) OR the per-case access token returned at creation.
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
      const admin = deps.apiToken();
      if (!admin) return send(res, 503, { error: 'API is not configured' });
      const early = new URL(req.url ?? '/', 'https://local.invalid');
      if (early.searchParams.get('action') === 'demo') {
        // K-012b: public, token-free creation of a FICTIONAL demo case. Only the prepared fixtures are accepted.
        if ((req.method ?? 'GET') !== 'POST') return send(res, 405, { error: 'Method not allowed' });
        const policy = (deps.demo ?? (() => demoPolicy()))();
        if (!policy.enabled) return send(res, 403, { error: 'Demo is not available here' });
        if (!sameOrigin(req)) return send(res, 403, { error: 'Cross-site request refused' });
        const body = await readJson(req);
        if (body.fixture !== 'apartment' && body.fixture !== 'house') throw new ValidationError('fixture must be apartment or house');
        const result = await (deps.intake?.() ?? new IntakeService()).analyze(DEMO_FIXTURES[body.fixture]);
        if (!result.profile) return send(res, 500, { error: 'Internal error' });
        const created = await deps.repo().createDemoCase({
          profile: result.profile, lang: parseLang(body.lang), intake: result, fixture: body.fixture,
          clientKey: clientKey(clientAddress(req), admin), limits: policy.limits,
        });
        return send(res, 201, { ...created, overview: result.overview, demo: true });
      }
      const header = req.headers['x-case-token'];
      const token = Array.isArray(header) ? header[0] : header;
      if (!token) return send(res, 401, { error: 'Unauthorized' });
      const isAdmin = tokenOk(token, admin);

      const url = new URL(req.url ?? '/', 'https://local.invalid');
      const action = url.searchParams.get('action');
      const method = req.method ?? 'GET';

      // A case-scoped token may only touch its own case. Foreign or unknown cases answer 404.
      const authorize = async (ref: { caseId?: string; sessionId?: string; itemId?: string }): Promise<string> => {
        const repo = deps.repo();
        const caseId = ref.caseId ?? (await repo.caseIdOf(ref));
        if (isAdmin) {
          if (!caseId) throw new NotFoundError('not found');
          return caseId;
        }
        if (!caseId || !(await repo.verifyAccess(caseId, token))) throw new NotFoundError('not found');
        return caseId;
      };

      if (method === 'POST' && !action) {
        if (!isAdmin) return send(res, 403, { error: 'Creating cases requires the server token' });
        const body = await readJson(req);
        if (body.intake !== undefined) {
          // K-009: create the case from intake sources (or a prepared fictional demo), with provenance and the free overview.
          const raw = body.intake as Record<string, unknown> | null;
          if (!raw || typeof raw !== 'object') throw new ValidationError('intake must be an object');
          let sources: unknown = raw.sources;
          if (raw.fixture !== undefined) {
            if (raw.fixture !== 'apartment' && raw.fixture !== 'house') throw new ValidationError('fixture must be apartment or house');
            sources = DEMO_FIXTURES[raw.fixture];
          }
          let result;
          try { result = await (deps.intake?.() ?? new IntakeService()).analyze(sources); }
          catch (e) { if (e instanceof IntakeError) throw new ValidationError(e.message); throw e; }
          if (!result.profile) return send(res, 422, { error: 'not enough information to plan an inspection (type or area unknown)', overview: result.overview });
          const created = await deps.repo().createCase({ profile: result.profile, lang: parseLang(body.lang), intake: result });
          return send(res, 201, { ...created, overview: result.overview });
        }
        const created = await deps.repo().createCase({ profile: body.profile as never, lang: parseLang(body.lang) });
        return send(res, 201, created);
      }
      if (!isAdmin && !UUID.test(url.searchParams.get('id') ?? url.searchParams.get('session_id') ?? url.searchParams.get('item_id') ?? '')) {
        return send(res, 401, { error: 'Unauthorized' });
      }

      if (method === 'GET' && action === 'overview') {
        const id = await authorize({ caseId: uuid(url.searchParams.get('id'), 'id') });
        const ov = await deps.repo().getOverview(id);
        return ov ? send(res, 200, ov) : send(res, 404, { error: 'No overview for this case' });
      }
      if (method === 'GET' && !action) {
        const id = await authorize({ caseId: uuid(url.searchParams.get('id'), 'id') });
        const agg = await deps.repo().getCase(id);
        return agg ? send(res, 200, agg) : send(res, 404, { error: 'Case not found' });
      }
      if (method === 'PATCH' && !action) {
        const id = await authorize({ caseId: uuid(url.searchParams.get('id'), 'id') });
        const body = await readJson(req);
        const ev = body.expected_version;
        if (ev !== undefined && !Number.isInteger(ev)) throw new ValidationError('expected_version must be an integer');
        return send(res, 200, await deps.repo().updateProfile(id, body.profile as never, ev as number | undefined));
      }
      if (method === 'POST' && action === 'session') {
        const id = await authorize({ caseId: uuid(url.searchParams.get('id'), 'id') });
        const body = await readJson(req);
        const s = await deps.repo().startSession(id, body.lang === undefined ? undefined : parseLang(body.lang));
        return send(res, 201, s);
      }
      if (method === 'POST' && action === 'seed') {
        const sid = uuid(url.searchParams.get('session_id'), 'session_id');
        await authorize({ sessionId: sid });
        return send(res, 201, await deps.repo().seedChecklist(sid));
      }
      if (method === 'POST' && action === 'item') {
        const sid = uuid(url.searchParams.get('session_id'), 'session_id');
        await authorize({ sessionId: sid });
        const body = await readJson(req);
        const item = await deps.repo().addChecklistItem(sid, {
          code: body.code as string, section: body.section as string, title: body.title as string,
          guidance: body.guidance as string | undefined,
        });
        return send(res, 201, item);
      }
      if (method === 'PATCH' && action === 'item') {
        const iid = uuid(url.searchParams.get('item_id'), 'item_id');
        await authorize({ itemId: iid });
        const body = await readJson(req);
        const item = await deps.repo().updateChecklistItem(iid, {
          status: body.status as never, comment: body.comment as string | undefined,
        });
        return send(res, 200, item);
      }
      return send(res, 405, { error: 'Method or action not allowed' });
    } catch (e) {
      if (e instanceof ValidationError) return send(res, 400, { error: e.message });
      if (e instanceof NotFoundError) return send(res, 404, { error: e.message });
      if (e instanceof ConflictError) return send(res, 409, { error: e.message });
      if (e instanceof RateLimitError) { res.setHeader('retry-after', '3600'); return send(res, 429, { error: e.message }); }
      if (e instanceof Error && e.name === 'EndpointBlockedError') {
        console.error('case api blocked: database endpoint not approved');
        return send(res, 503, { error: 'Database endpoint is not allowed in this environment' });
      }
      console.error('case api error:', e instanceof Error ? e.name : 'unknown'); // no details: may contain SQL/secrets
      return send(res, 500, { error: 'Internal error' });
    }
  };
}
