import type { IncomingMessage, ServerResponse } from 'node:http';
import { isLangCheckViolation, LANG_NOT_READY } from '../storage/lang-check';
import { canAccessCase, resolvePrincipal, type AuthRuntime } from '../account/access';
import { UUID_RE } from '../inspection-case/auth';
import { materialKey, type EvidenceStorage } from '../inspection-case/evidence/storage';
import { parseLang } from '../inspection-case/profile';
import { NotFoundError, PayloadTooLargeError, UnsupportedMediaError, ValidationError, type CaseRepository } from '../inspection-case/types';
import { IntakeError } from '../property-intake/service';
import { localizeOverview, parseDisplayLang } from '../property-intake/overview-i18n';
import type { AIAnalysisProvider } from '../property-intake/types';
import type { MaterialStore } from './neon';
import { analyze, prepareMaterials, sourcesFromOverview, withAnalysis, type AIGate, type PreparedMaterial } from './pipeline';

export interface MaterialsHandlerDeps {
  apiToken: () => string | undefined;
  cases: () => CaseRepository;
  materials: () => MaterialStore;
  /** null = no object storage configured: text materials still work, files are refused (503) */
  storage: () => EvidenceStorage | null;
  /** null = AI not configured: the rules provider answers, labelled as such */
  ai: () => { provider: AIAnalysisProvider | null; dailyRuns: number };
  auth?: () => AuthRuntime | null;
  now?: () => Date;
  log?: (m: string) => void;
}

// Vercel accepts ~4.5 MB request bodies; base64 files of up to 3 MB fit below this (technical limit, not a business rule).
const MAX_BODY = 4_400_000;

function send(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.setHeader('x-content-type-options', 'nosniff');
  res.end(JSON.stringify(body));
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  const declared = Number(req.headers['content-length']);
  if (Number.isFinite(declared) && declared > MAX_BODY) throw new PayloadTooLargeError('request is larger than 4 MB');
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const ch of req) {
    size += (ch as Buffer).length;
    if (size > MAX_BODY) throw new PayloadTooLargeError('request is larger than 4 MB');
    chunks.push(ch as Buffer);
  }
  if (!size) return {};
  try {
    const v = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error();
    return v as Record<string, unknown>;
  } catch { throw new ValidationError('body must be a JSON object'); }
}

/**
 *  POST ?action=analyze            {materials, lang?}   new research: analyse, then create the case in the user's portfolio
 *  POST ?action=analyze&case_id=   {materials?, lang?}  add materials to a case and re-analyse everything collected
 *  GET  ?case_id=                                        list the case's materials (metadata only)
 * materials[i] = {kind:'text', role, label?, text} | {kind:'file', role, name, content_base64} | {kind:'url', url} | {kind:'sample', sample}
 * Auth: Session -> Account -> Portfolio -> Case (K-016), server token, or a legacy case's own token. Foreign cases: 404.
 */
export function createMaterialsHandler(deps: MaterialsHandlerDeps) {
  const log = deps.log ?? ((m: string) => console.error(m));
  return async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
    try {
      const admin = deps.apiToken();
      if (!admin) return send(res, 503, { error: 'API is not configured' });
      const auth = deps.auth?.() ?? null;
      const who = await resolvePrincipal(req, admin, auth);
      if (!who) return send(res, 401, { error: 'Unauthorized' });
      const url = new URL(req.url ?? '/', 'https://local.invalid');
      const caseId = url.searchParams.get('case_id');
      const method = req.method ?? 'GET';
      if (caseId !== null) {
        if (!UUID_RE.test(caseId) || !(await canAccessCase(who, caseId, deps.cases(), auth))) throw new NotFoundError('not found');
      }

      if (method === 'GET' && caseId) return send(res, 200, { materials: await deps.materials().list(caseId) });
      if (method !== 'POST' || url.searchParams.get('action') !== 'analyze') return send(res, 405, { error: 'Method or action not allowed' });

      const owner = who.signedIn;
      if (!caseId && !owner && !who.admin) return send(res, 403, { error: 'A new research requires signing in' });
      const body = await readJson(req);
      const lang = parseLang(body.lang);
      const shown = parseDisplayLang(body.display_lang); // K-018: display copy only
      const prepared = prepareMaterials(body.materials ?? []);
      const storage = deps.storage();
      if (!storage && prepared.some((m) => m.kind === 'pdf' || m.kind === 'image')) return send(res, 503, { error: 'storage_unavailable' });

      const cases = deps.cases();
      const previous = caseId ? sourcesFromOverview(await cases.getOverview(caseId)) : [];
      const known = new Set(previous.map((s) => s.id));
      const fresh: PreparedMaterial[] = [];
      for (const m of prepared) if (!known.has(m.sourceId)) { known.add(m.sourceId); fresh.push(m); }
      const sources = [...previous, ...fresh.map((m) => m.source!).filter(Boolean)];
      if (!sources.length) throw new ValidationError('add at least one material');

      const ai = deps.ai();
      const now = deps.now ?? (() => new Date());
      const gate: AIGate = {
        provider: ai.provider,
        allow: async () => {
          const d = now();
          return (await deps.materials().aiRunsSince(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())))) < ai.dailyRuns;
        },
        record: (outcome, inputChars, model) => deps.materials().recordAiRun({ accountId: owner?.account.id ?? null, caseId, provider: ai.provider!.name, model, inputChars, outcome }),
      };
      let ran;
      try { ran = await analyze(sources, gate, log); } catch (e) { if (e instanceof IntakeError) throw new ValidationError(e.message); throw e; }
      const result = withAnalysis(ran.result, ran.analysis);
      const sent = new Set(ran.analysis.sent.map((s) => s.sourceId));

      let targetCase = caseId;
      let created: unknown = null;
      if (!targetCase) {
        if (!result.profile) {
          // Type or area unknown: nothing is stored. The user sees what is missing and can add materials.
          return send(res, 422, { error: 'not_enough_information', overview: localizeOverview(result.overview, shown), analysis: ran.analysis, stored: false });
        }
        const c = await cases.createCase({ profile: result.profile, lang, intake: result }, owner ? { portfolioId: owner.portfolio.id } : undefined);
        const { accessToken, ...rest } = c;
        created = owner ? rest : c; // a portfolio case never hands a token to the browser
        targetCase = c.case.id;
      } else {
        await cases.appendOverview(targetCase, result.overview);
        const older = [...sent].filter((s) => !fresh.some((m) => m.sourceId === s));
        if (older.length) await deps.materials().markSent(targetCase, older);
      }

      // Originals: private object storage only; metadata in Neon. A storage failure is recorded, never hidden.
      for (const m of fresh) {
        let status: 'stored' | 'failed' | 'not_stored' = 'not_stored', key: string | null = null;
        if (m.bytes && storage && m.ext) {
          key = materialKey(targetCase, m.id, m.ext);
          try { await storage.put(key, m.bytes, m.mime ?? 'application/octet-stream'); status = 'stored'; }
          catch { status = 'failed'; log('material store failed'); }
        }
        await deps.materials().insert({
          id: m.id, caseId: targetCase, sourceId: m.sourceId, kind: m.kind, role: m.role, label: m.label, mime: m.mime, sizeBytes: m.bytes?.length ?? null,
          sha256: m.sha256, storageKey: status === 'stored' ? key : null, storageBackend: status === 'stored' ? storage!.backend : null,
          extraction: m.extraction, note: m.note, sentToAI: sent.has(m.sourceId), status,
        });
      }
      const materials = await deps.materials().list(targetCase);
      return send(res, caseId ? 200 : 201, { ...(created ? created as object : {}), caseId: targetCase, overview: localizeOverview(result.overview, shown), analysis: ran.analysis, materials });
    } catch (e) {
      if (e instanceof ValidationError) return send(res, 400, { error: e.message });
      if (e instanceof NotFoundError) return send(res, 404, { error: 'not found' });
      if (e instanceof PayloadTooLargeError) return send(res, 413, { error: e.message });
      if (e instanceof UnsupportedMediaError) return send(res, 415, { error: 'unsupported_file', detail: e.message });
      if (isLangCheckViolation(e)) return send(res, 503, LANG_NOT_READY);
      if (e instanceof Error && e.name === 'EndpointBlockedError') return send(res, 503, { error: 'Database endpoint is not allowed in this environment' });
      log(`materials api error: ${e instanceof Error ? e.name : 'unknown'}`); // never content
      return send(res, 500, { error: 'Internal error' });
    }
  };
}
