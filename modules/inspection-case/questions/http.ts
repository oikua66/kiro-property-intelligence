import { rlsRequestScope } from '../../storage/rls';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { isLangCheckViolation, LANG_NOT_READY } from '../../storage/lang-check';
import { UUID_RE } from '../auth';
import { canAccessCase, resolvePrincipal, type AuthRuntime } from '../../account/access';
import { ConflictError, NotFoundError, ValidationError, type CaseRepository } from '../types';
import { TranslationLimitError, TranslationNotConfiguredError, TranslationUnavailableError } from '../translation/types';
import type { TranslationService } from '../translation/service';
import type { QuestionRepository } from './types';
import { parseAnswerText, parseItemId, parseLang, parsePriority, parseQuestionText, parseSource, parseVersion } from './validate';

export interface QuestionsHandlerDeps {
  cases: () => CaseRepository;        // case access control, shared with the case API
  questions: () => QuestionRepository;
  apiToken: () => string | undefined;
  /** Absent or null = automatic translation is not configured (manual translations still work). */
  translation?: () => TranslationService | null;
  /** K-016 sign-in; absent or null = accounts not enabled here. */
  auth?: () => AuthRuntime | null;
}

const MAX_BODY = 16 * 1024;

function json(res: ServerResponse, status: number, body: unknown): void {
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

/**
 *  GET    ?case_id=            list questions with answer history
 *  POST   ?case_id=            {text, item_id?, priority?, lang?}
 *  PATCH  ?id=                 {text?, item_id?, priority?, expected_version?}
 *  DELETE ?id=                 soft delete (history kept)
 *  POST   ?id=&action=answer   {text, source?, lang?, expected_version?}   (a seller's claim, never a verified fact)
 *  POST   ?id=&action=no_answer {expected_version?}
 *  POST   ?id=&action=translate {to, answer_id?}        automatic translation (server-side provider, spending-capped)
 *  POST   ?id=&action=set_translation {to, text, answer_id?}  a person's own translation or correction
 * Auth: x-case-token = server token or the access token of the question's own case. Foreign data answers 404.
 */
export function createQuestionsHandler(deps: QuestionsHandlerDeps) {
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
      const caseParam = url.searchParams.get('case_id');
      const action = url.searchParams.get('action');
      const method = req.method ?? 'GET';
      const ref = caseParam ?? id;
      if (!ref || !UUID_RE.test(ref)) return json(res, isAdmin ? 400 : 401, { error: isAdmin ? 'id must be a UUID' : 'Unauthorized' });

      const questions = deps.questions();
      const cases = deps.cases();
      const caseId = caseParam ?? (await questions.caseIdOf(ref));
      if (!caseId || !(await canAccessCase(who, caseId, cases, auth))) throw new NotFoundError('not found');

      if (caseParam) {
        if (method === 'GET') return json(res, 200, await questions.list(caseId));
        if (method === 'POST') {
          const b = await readJson(req);
          const created = await questions.create(caseId, {
            text: parseQuestionText(b.text), itemId: parseItemId(b.item_id), priority: parsePriority(b.priority), lang: parseLang(b.lang),
          });
          return json(res, 201, created);
        }
        return json(res, 405, { error: 'Method not allowed' });
      }

      if (method === 'PATCH' && !action) {
        const b = await readJson(req);
        const patch: { text?: string; itemId?: string | null; priority?: 'low' | 'normal' | 'high' } = {};
        if (b.text !== undefined) patch.text = parseQuestionText(b.text);
        if (b.priority !== undefined) patch.priority = parsePriority(b.priority);
        if (Object.prototype.hasOwnProperty.call(b, 'item_id')) patch.itemId = parseItemId(b.item_id);
        return json(res, 200, await questions.update(ref, patch, parseVersion(b.expected_version)));
      }
      if (method === 'DELETE' && !action) {
        await questions.remove(ref);
        return json(res, 200, { ok: true });
      }
      if (method === 'POST' && action === 'answer') {
        const b = await readJson(req);
        const out = await questions.addAnswer(
          ref, { text: parseAnswerText(b.text), source: parseSource(b.source), lang: parseLang(b.lang) }, parseVersion(b.expected_version),
        );
        return json(res, 201, out);
      }
      if (method === 'POST' && action === 'no_answer') {
        const b = await readJson(req);
        return json(res, 200, await questions.markNoAnswer(ref, parseVersion(b.expected_version)));
      }
      if (method === 'POST' && (action === 'translate' || action === 'set_translation')) {
        const b = await readJson(req);
        if (b.to === undefined || b.to === null) throw new ValidationError('to is required');
        const to = parseLang(b.to);
        const answerId = b.answer_id === undefined || b.answer_id === null ? null : String(b.answer_id);
        if (answerId !== null && !UUID_RE.test(answerId)) throw new ValidationError('answer_id must be a UUID');
        const svc = deps.translation?.() ?? null;
        if (action === 'set_translation') {
          if (!svc) throw new TranslationNotConfiguredError('translation service is not available');
          return json(res, 201, await svc.setManual({ questionId: ref, answerId, to, text: b.text as string }));
        }
        if (!svc) throw new TranslationNotConfiguredError('translation is not configured');
        return json(res, 201, await svc.translate({ questionId: ref, answerId, to }));
      }
      return json(res, 405, { error: 'Method or action not allowed' });
    } catch (e) {
      // Stable codes: the page maps them to localized messages. No provider details, keys or input text are returned.
      if (e instanceof TranslationNotConfiguredError) return json(res, 503, { error: 'translation_not_configured' });
      if (e instanceof TranslationUnavailableError) return json(res, 503, { error: 'translation_unavailable' });
      if (e instanceof TranslationLimitError) return json(res, 429, { error: 'translation_limit' });
      if (e instanceof ValidationError) return json(res, 400, { error: e.message });
      if (e instanceof NotFoundError) return json(res, 404, { error: e.message });
      if (e instanceof ConflictError) return json(res, 409, { error: e.message });
      if (isLangCheckViolation(e)) return json(res, 503, LANG_NOT_READY);
      if (e instanceof Error && e.name === 'EndpointBlockedError') return json(res, 503, { error: 'Database endpoint is not allowed in this environment' });
      console.error('questions api error:', e instanceof Error ? e.name : 'unknown');
      return json(res, 500, { error: 'Internal error' });
    }
  });
}
