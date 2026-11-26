import { rlsRequestScope } from '../../storage/rls';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { UUID_RE } from '../auth';
import { canAccessCase, resolvePrincipal, type AuthRuntime } from '../../account/access';
import {
  ConflictError, NotFoundError, PayloadTooLargeError, StorageUnavailableError, UnsupportedMediaError, ValidationError, type CaseRepository,
} from '../types';
import { MAX_IMAGE_BYTES, MAX_UPLOAD_BYTES } from './image';
import type { EvidenceService } from './service';
import { FreeReviewLimitError } from '../free-review';
import { AIAnalysisUnavailableError } from '../../property-intake/types';

export interface EvidenceHandlerDeps {
  repo: () => CaseRepository;      // case access control (shared with the case API)
  service: () => EvidenceService;  // may throw StorageUnavailableError when storage is not configured
  apiToken: () => string | undefined;
  maxUploadBytes?: number;
  /** K-028 free inspection: one AI look at the free photos of a case (null = AI not configured). */
  review?: (caseId: string, lang: string) => Promise<unknown>;
  /** K-016 sign-in; absent or null = accounts not enabled here. */
  auth?: () => AuthRuntime | null;
}

function json(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.setHeader('x-content-type-options', 'nosniff');
  res.end(JSON.stringify(body));
}

async function readBody(req: IncomingMessage, limit: number): Promise<Buffer> {
  const declared = Number(req.headers['content-length']);
  if (Number.isFinite(declared) && declared > limit) throw new PayloadTooLargeError('image is too large');
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const ch of req) {
    size += (ch as Buffer).length;
    if (size > limit) throw new PayloadTooLargeError('image is too large');
    chunks.push(ch as Buffer);
  }
  return Buffer.concat(chunks);
}

/**
 *  POST   ?item_id=<uuid>   body = image bytes (JPEG/PNG/WebP), header x-captured-at optional
 *  GET    ?id=<evidence>    returns the private photo (access is checked on every read)
 *  DELETE ?id=<evidence>    soft delete + storage removal
 * Auth: x-case-token = server token or the access token of the photo's own case. Foreign photos answer 404.
 */
export function createEvidenceHandler(deps: EvidenceHandlerDeps) {
  return rlsRequestScope(async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
    try {
      const admin = deps.apiToken();
      if (!admin) return json(res, 503, { error: 'API is not configured' });
      // K-016: Session -> Account -> Portfolio -> Case; server token and legacy case tokens keep working.
      const auth = deps.auth?.() ?? null;
      const who = await resolvePrincipal(req, admin, auth);
      if (!who) return json(res, 401, { error: 'Unauthorized' });
      const isAdmin = who.admin;

      const url = new URL(req.url ?? '/', 'https://local.invalid');
      const id = url.searchParams.get('id');
      const itemId = url.searchParams.get('item_id');
      if (req.method === 'POST' && url.searchParams.get('action') === 'review') {
        const cid = url.searchParams.get('case_id') ?? '';
        if (!UUID_RE.test(cid)) return json(res, isAdmin ? 400 : 401, { error: isAdmin ? 'case_id must be a UUID' : 'Unauthorized' });
        if (!deps.review) return json(res, 503, { error: 'ai_not_configured' });
        if (!(await canAccessCase(who, cid, deps.repo(), auth))) throw new NotFoundError('not found');
        try { return json(res, 200, (await deps.review(cid, String(url.searchParams.get('lang') ?? 'en'))) ?? { observations: [] }); }
        catch (e) {
          if (e instanceof FreeReviewLimitError) { res.setHeader('retry-after', '3600'); return json(res, 429, { error: 'review_limit' }); }
          if (e instanceof AIAnalysisUnavailableError) { console.error(`free review failed: ${e.message}`); return json(res, 502, { error: 'ai_failed' }); }
          throw e;
        }
      }
      const ref = req.method === 'POST' ? itemId : id;
      if (!ref || !UUID_RE.test(ref)) return json(res, isAdmin ? 400 : 401, { error: isAdmin ? 'id must be a UUID' : 'Unauthorized' });

      const repo = deps.repo();
      const caseId = await repo.caseIdOf(req.method === 'POST' ? { itemId: ref } : { evidenceId: ref });
      if (!caseId || !(await canAccessCase(who, caseId, repo, auth))) throw new NotFoundError('not found');

      if (req.method === 'POST') {
        const limit = Math.min(deps.maxUploadBytes ?? MAX_UPLOAD_BYTES, MAX_IMAGE_BYTES);
        const ct = String(req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
        if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(ct) && ct !== 'application/octet-stream') {
          throw new UnsupportedMediaError('Unsupported file type. Allowed: JPEG, PNG, WebP.');
        }
        const bytes = await readBody(req, limit);
        const cap = req.headers['x-captured-at'];
        const created = await deps.service().upload({ caseId, itemId: ref, bytes, capturedAt: Array.isArray(cap) ? cap[0] : cap });
        return json(res, 201, created);
      }
      if (req.method === 'GET') {
        const r = await deps.service().read(ref);
        res.statusCode = 200;
        res.setHeader('content-type', r.contentType);
        res.setHeader('content-length', String(r.bytes.length));
        res.setHeader('cache-control', 'private, no-store');
        res.setHeader('x-content-type-options', 'nosniff');
        res.setHeader('content-disposition', 'inline');
        res.setHeader('content-security-policy', "default-src 'none'; sandbox");
        return void res.end(r.bytes);
      }
      if (req.method === 'DELETE') {
        return json(res, 200, await deps.service().remove(ref));
      }
      return json(res, 405, { error: 'Method not allowed' });
    } catch (e) {
      if (e instanceof ValidationError) return json(res, 400, { error: e.message });
      if (e instanceof NotFoundError) return json(res, 404, { error: e.message });
      if (e instanceof ConflictError) return json(res, 409, { error: e.message });
      if (e instanceof PayloadTooLargeError) return json(res, 413, { error: e.message });
      if (e instanceof UnsupportedMediaError) return json(res, 415, { error: e.message });
      if (e instanceof StorageUnavailableError) return json(res, 503, { error: 'Photo storage is unavailable. Please try again.' });
      if (e instanceof Error && e.name === 'EndpointBlockedError') return json(res, 503, { error: 'Database endpoint is not allowed in this environment' });
      console.error('evidence api error:', e instanceof Error ? e.name : 'unknown');
      return json(res, 500, { error: 'Internal error' });
    }
  });
}
