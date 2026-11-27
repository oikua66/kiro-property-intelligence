import qrcode from 'qrcode-generator';
import { demoEnabled } from '../demo/config';
import { claimHandoff, issueHandoff, HANDOFF_TTL_MS } from './handoff';
import { pollSpecialists, startSpecialists, submitSpecialistData, SpecialistInputError } from '../specialists';
import type { EngineerTalk } from '../property-intake/types';
import { rlsRequestScope } from '../storage/rls';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { UUID_RE } from './auth';
import { canAccessCase, resolvePrincipal, type AuthRuntime } from '../account/access';
import { IntakeError, IntakeService } from '../property-intake/service';
import { DEMO_FIXTURES } from '../../fixtures/intake/demo-properties';
import { clientAddress, clientKey, demoPolicy, sameOrigin, type DemoPolicy } from './demo';
import { isLangCheckViolation, LANG_NOT_READY } from '../storage/lang-check';
import { parseLang } from './profile';
import { localizeOverview, parseDisplayLang } from '../property-intake/overview-i18n';
import { ConflictError, NotFoundError, RateLimitError, ValidationError, type CaseRepository } from './types';

export interface CaseHandlerDeps {
  repo: () => CaseRepository;
  apiToken: () => string | undefined;
  intake?: () => IntakeService;
  /** Public demo policy; defaults to demoPolicy(process.env). */
  demo?: () => DemoPolicy;
  /** K-016 sign-in; absent or null = accounts not enabled here. */
  auth?: () => AuthRuntime | null;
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
  return rlsRequestScope(async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
    try {
      const admin = deps.apiToken();
      if (!admin) return send(res, 503, { error: 'API is not configured' });
      const early = new URL(req.url ?? '/', 'https://local.invalid');
      if (early.searchParams.get('action') === 'demo') {
        if (!demoEnabled()) return send(res, 403, { error: 'demo_off' }); // K-038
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
        return send(res, 201, { ...created, overview: localizeOverview(result.overview, parseDisplayLang(body.display_lang)), demo: true });
      }
      // K-028: the phone exchanges a one-time code for the access of the same case (public, same-site, single use).
      if (early.searchParams.get('action') === 'handoff_claim') {
        if ((req.method ?? 'GET') !== 'POST') return send(res, 405, { error: 'Method not allowed' });
        if (!sameOrigin(req)) return send(res, 403, { error: 'Cross-site request refused' });
        const body = await readJson(req);
        const got = await claimHandoff(deps.repo(), admin, typeof body.code === 'string' ? body.code : '');
        return got ? send(res, 200, got) : send(res, 404, { error: 'link_expired' });
      }
      // K-016: Session -> Account -> Portfolio -> Case. Server token and legacy case tokens keep working (see canAccessCase).
      const auth = deps.auth?.() ?? null;
      const who = await resolvePrincipal(req, admin, auth);
      if (!who) return send(res, 401, { error: 'Unauthorized' });
      const isAdmin = who.admin;

      const url = new URL(req.url ?? '/', 'https://local.invalid');
      const action = url.searchParams.get('action');
      const method = req.method ?? 'GET';

      // Foreign or unknown cases answer 404 (existence is not disclosed).
      const authorize = async (ref: { caseId?: string; sessionId?: string; itemId?: string }): Promise<string> => {
        const repo = deps.repo();
        const caseId = ref.caseId ?? (await repo.caseIdOf(ref));
        if (!caseId || !(await canAccessCase(who, caseId, repo, auth))) throw new NotFoundError('not found');
        return caseId;
      };

      if (method === 'POST' && !action) {
        const owner = !isAdmin && who.signedIn ? who.signedIn : null;
        if (!isAdmin && !owner) return send(res, 403, { error: 'Creating cases requires signing in' });
        const body = await readJson(req);
        if (owner && body.intake === undefined) throw new ValidationError('a new research starts from intake materials');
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
          if (owner) {
            // Into the user's private portfolio, in the same transaction. No case token is issued to the browser.
            const { accessToken: _hidden, ...created } = await deps.repo().createCase(
              { profile: result.profile, lang: parseLang(body.lang), intake: result }, { portfolioId: owner.portfolio.id },
            );
            return send(res, 201, { ...created, overview: result.overview });
          }
          const created = await deps.repo().createCase({ profile: result.profile, lang: parseLang(body.lang), intake: result });
          return send(res, 201, { ...created, overview: result.overview });
        }
        const created = await deps.repo().createCase({ profile: body.profile as never, lang: parseLang(body.lang) });
        return send(res, 201, created);
      }
      if (!isAdmin && !UUID.test(url.searchParams.get('id') ?? url.searchParams.get('session_id') ?? url.searchParams.get('item_id') ?? '')) {
        return send(res, 401, { error: 'Unauthorized' });
      }

      // K-022: a conclusion of a real Kiro Custom Agent run (scripts/run-specialists.mjs). Server token only; append-only.
      if (method === 'POST' && action === 'specialist') {
        if (!isAdmin) return send(res, 403, { error: 'Forbidden' });
        const id = await authorize({ caseId: uuid(url.searchParams.get('id'), 'id') });
        const body = await readJson(req);
        const name = body.specialist;
        if (name !== 'energy' && name !== 'moisture' && name !== 'electrical') throw new ValidationError('specialist must be energy, moisture or electrical');
        const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 300) : '';
        const result = body.result as Record<string, unknown> | undefined;
        if (!reason || !result || typeof result.summary !== 'string' || !result.summary.trim()) throw new ValidationError('reason and result.summary are required');
        if (JSON.stringify(result).length > 40000) throw new ValidationError('result is too large');
        await deps.repo().appendEvent(id, 'specialist.finding', { specialist: name, reason, result, run: { runner: 'kiro-cli', agent: String(body.agent ?? '').slice(0, 80), at: new Date().toISOString() } });
        return send(res, 201, { ok: true });
      }
      // K-028: a one-time code and a QR picture to open THIS case on the phone. Only the case's own token can ask for it.
      if (method === 'POST' && action === 'handoff') {
        const id = await authorize({ caseId: uuid(url.searchParams.get('id'), 'id') });
        const own = String(req.headers['x-case-token'] ?? '');
        if (isAdmin || !who.caseToken || !own) return send(res, 403, { error: 'not_available' });
        const hb = await readJson(req).catch(() => ({} as Record<string, unknown>));
        const issued = await issueHandoff(deps.repo(), admin, id, own, typeof hb.lang === 'string' ? hb.lang : undefined);
        if (!issued) return send(res, 429, { error: 'too_many_links' });
        const base = (typeof req.headers.origin === 'string' && req.headers.origin.startsWith('https://') ? req.headers.origin : `https://${String(req.headers['x-forwarded-host'] ?? req.headers.host ?? '')}`).replace(/\/+$/, '');
        const link = `${base}/?h=${issued.code}`;
        const qr = qrcode(0, 'M'); qr.addData(link); qr.make();
        const n = qr.getModuleCount();
        const rows = Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => (qr.isDark(r, c) ? '1' : '0')).join(''));
        return send(res, 201, { link, expiresInMinutes: HANDOFF_TTL_MS / 60000, qr: rows });
      }
      // K-023/K-024: POST without a body = «call the specialists again» (failed ones only); with {specialist, values | use_example}
      // = the data for one specialist's calculations. Limits and «no repeat on unchanged data» live in the specialists module.
      if (method === 'POST' && action === 'specialists') {
        const id = await authorize({ caseId: uuid(url.searchParams.get('id'), 'id') });
        const repo = deps.repo();
        const spLang = parseDisplayLang(url.searchParams.get('lang')) ?? undefined; // K-030: the screen language
        const agg = await repo.getCase(id);
        const ov = agg ? await repo.getOverview(id) : null;
        if (!agg || !ov) return send(res, 404, { error: 'Case not found' });
        const tk = [...agg.events].reverse().find((e) => e.eventType === 'analysis.talk');
        const talk = ((tk?.payload as { talk?: EngineerTalk } | undefined)?.talk) ?? null;
        const raw = req.headers['content-length'] && req.headers['content-length'] !== '0' ? await readJson(req) : {};
        if (raw.specialist === undefined) {
          await startSpecialists(repo, id, ov, talk, spLang ?? agg.case.lang);
          return send(res, 200, { specialists: await pollSpecialists(repo, id, undefined, spLang) });
        }
        if (raw.specialist !== 'energy' && raw.specialist !== 'moisture' && raw.specialist !== 'electrical') throw new ValidationError('unknown specialist');
        try { return send(res, 200, { specialists: await submitSpecialistData(repo, id, raw.specialist, { values: raw.values, useExample: raw.use_example === true }, talk, undefined, undefined, spLang) }); }
        catch (e) { if (e instanceof SpecialistInputError) throw new ValidationError(e.message); throw e; }
      }
      if (method === 'GET' && action === 'specialists') {
        const id = await authorize({ caseId: uuid(url.searchParams.get('id'), 'id') });
        return send(res, 200, { specialists: await pollSpecialists(deps.repo(), id, undefined, parseDisplayLang(url.searchParams.get('lang')) ?? undefined) });
      }
      if (method === 'GET' && action === 'overview') {
        const id = await authorize({ caseId: uuid(url.searchParams.get('id'), 'id') });
        const ov = await deps.repo().getOverview(id);
        // K-018: optional display_lang returns a translated display copy; the stored overview is unchanged.
        return ov ? send(res, 200, localizeOverview(ov, parseDisplayLang(url.searchParams.get('display_lang')))) : send(res, 404, { error: 'No overview for this case' });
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
      if (isLangCheckViolation(e)) return send(res, 503, LANG_NOT_READY);
      if (e instanceof Error && e.name === 'EndpointBlockedError') {
        console.error('case api blocked: database endpoint not approved');
        return send(res, 503, { error: 'Database endpoint is not allowed in this environment' });
      }
      console.error('case api error:', e instanceof Error ? e.name : 'unknown'); // no details: may contain SQL/secrets
      return send(res, 500, { error: 'Internal error' });
    }
  });
}
