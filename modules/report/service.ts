import { buildSummaryDoc, renderSummaryHtml, renderSummaryPdf } from './summary';
import { rlsRequestScope } from '../storage/rls';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { UUID_RE } from '../inspection-case/auth';
import { canAccessCase, resolvePrincipal, type AuthRuntime } from '../account/access';
import type { QuestionRepository } from '../inspection-case/questions/types';
import { NotFoundError, type CaseRepository } from '../inspection-case/types';
import { buildReportSnapshot, type PhotoReader } from './build';
import { renderReportHtml } from './html';
import { PDF_LANGS, REPORT_LANGS } from './i18n';
import { PdfLanguageError, renderReportPdf } from './pdf';
import type { ReportLang, ReportSnapshot } from './types';
import { draftInput, generateAIDraft } from './ai-draft';
import { createHash } from 'node:crypto';
import { latestFreeReview } from '../inspection-case/free-review';
import { isDemoCase } from '../specialists';
import type { PhotoIn } from './summary';
import { sameOrigin } from '../inspection-case/demo';
import type { OpenAIAnalysisProvider } from '../property-intake/openai';
import { AIAnalysisUnavailableError } from '../property-intake/types';
import { guestPolicy } from '../materials/guest';
import { applyTr, segments, translateCase, TR_LANGS, type TrLang } from './translate';

export interface ReportDeps {
  cases: () => CaseRepository;
  questions: () => QuestionRepository | null;  // null: questions unavailable, the report says there are none
  readPhoto: () => PhotoReader | null;          // null: storage not configured, photos listed without images
  apiToken: () => string | undefined;
  now?: () => Date;
  /** K-016 sign-in; absent or null = accounts not enabled here. */
  auth?: () => AuthRuntime | null;
  /** K-018 function C: the OpenAI provider for the AI report draft; null = AI not configured here. */
  ai?: () => OpenAIAnalysisProvider | null;
  /** K-037: the stored photos of the case materials (listing / seller), for the gallery of the final report; null = none. */
  materialPhotos?: () => ((caseId: string) => Promise<Array<{ sourceId: string; bytes: Buffer; mime: string }>>) | null;
}

/** K-037: a compact gallery of stored photos: a few from the materials, the inspection photos with their notes. Only JPEG/PNG
 *  (what the PDF can embed), no duplicates, bounded size; nothing is generated. */
async function galleryPhotos(deps: ReportDeps, agg: Awaited<ReturnType<CaseRepository['getCase']>>, ov: Awaited<ReturnType<CaseRepository['getOverview']>>, lang: string): Promise<PhotoIn[]> {
  if (!agg) return [];
  const out: PhotoIn[] = []; const seen = new Set<string>(); let total = 0;
  const ok = (b: Buffer, mime: string) => { if (!/^image\/(jpeg|png)$/.test(mime) || b.length > 1_500_000 || total + b.length > 4_000_000) return false;
    const h = createHash('sha256').update(b).digest('hex'); if (seen.has(h)) return false; seen.add(h); total += b.length; return true; };
  const captions = new Map(((ov?.ai?.card as { photos?: Array<{ sourceId: string; text: string }> } | undefined)?.photos ?? []).map((x) => [x.sourceId, x.text]));
  const fr = latestFreeReview(agg.events);
  const sessionId = agg.sessions.length ? agg.sessions[agg.sessions.length - 1].id : null;
  const items = agg.checklist.filter((i) => i.sessionId === sessionId);
  const read = deps.readPhoto();
  if (read) {
    const ev = agg.evidence.filter((e) => e.status === 'stored' && items.some((i) => i.id === e.itemId));
    const rank = (itemId: string | null) => { const i = items.find((x) => x.id === itemId); if (!i) return 9; if (i.section === 'free' && fr?.observations.some((o) => o.itemId === i.id)) return -1; /* the engineering photo review first */ return (i.status === 'attention' ? 0 : 1) + ((i.comment ?? '').trim() ? 0 : 1); };
    for (const e of ev.sort((a, b) => rank(a.itemId) - rank(b.itemId))) {
      if (out.length >= 6) break;
      try { const r = await read(e.id); if (!ok(r.bytes, r.contentType)) continue;
        const i = items.find((x) => x.id === e.itemId); if (!i) continue;
        const obs = fr?.observations.find((o) => o.itemId === i.id)?.observation;
        const FREE: Record<string, string> = { ru: 'Фото свободного осмотра', sr: 'Fotografija slobodnog pregleda', en: 'Free inspection photo', he: 'תמונה מהסיור החופשי' };
        out.push({ bytes: r.bytes, mime: r.contentType, caption: i.section === 'free' ? `${FREE[lang] ?? FREE.en} ${out.filter((x) => x.from === 'visit').length + 1}` : ((i.titleI18n as unknown as Record<string, string> | undefined)?.[lang]) || i.title, note: obs && i.section === 'free' ? obs : (i.comment ?? '').trim() || obs || undefined, from: 'visit' });
      } catch { /* a photo that cannot be read is left out */ }
    }
  }
  const mats = deps.materialPhotos?.() ?? null;
  if (mats) {
    try { for (const m of await mats(agg.case.id)) { if (out.length >= 9) break; if (!ok(m.bytes, m.mime)) continue; out.push({ bytes: m.bytes, mime: m.mime, caption: captions.get(m.sourceId) ?? '', from: 'materials' }); } }
    catch { /* materials unavailable: inspection photos only */ }
  }
  return out.filter((x) => x.caption || x.note);
}

/** Inspection Case -> Report Snapshot. Read-only: it never changes observations, evidence or questions. */
export class ReportService {
  constructor(private readonly deps: Omit<ReportDeps, 'apiToken' | 'auth'>) {}

  /** The seller questions of a case (empty when the question store is not available). */
  async questions(caseId: string): Promise<Awaited<ReturnType<QuestionRepository['list']>>> {
    const qrepo = this.deps.questions();
    if (!qrepo) return [];
    try { return await qrepo.list(caseId); } catch { return []; }
  }

  async snapshot(caseId: string, lang: ReportLang = 'en'): Promise<ReportSnapshot> {
    const cases = this.deps.cases();
    const aggregate = await cases.getCase(caseId);
    if (!aggregate) throw new NotFoundError('case not found');
    const overview = await cases.getOverview(caseId);
    const qrepo = this.deps.questions();
    let questions: Awaited<ReturnType<QuestionRepository['list']>> = [];
    if (qrepo) { try { questions = await qrepo.list(caseId); } catch { questions = []; } }
    return buildReportSnapshot({ aggregate, overview, questions, readPhoto: this.deps.readPhoto(), lang, now: this.deps.now?.() });
  }
}

function send(res: ServerResponse, status: number, type: string, body: string | Buffer, extra: Record<string, string> = {}): void {
  res.statusCode = status;
  res.setHeader('content-type', type);
  res.setHeader('cache-control', 'private, no-store');
  res.setHeader('x-content-type-options', 'nosniff');
  res.setHeader('referrer-policy', 'no-referrer');
  for (const [k, v] of Object.entries(extra)) res.setHeader(k, v);
  res.end(body);
}
const json = (res: ServerResponse, status: number, body: unknown) => send(res, status, 'application/json; charset=utf-8', JSON.stringify(body));

/**
 *  GET ?id=<case>&format=html|pdf|json&lang=en|ru|sr|he
 * Auth: the owner's session (K-016), the server token, or a legacy case's own access token. Foreign cases answer 404.
 * JSON omits the embedded photo bytes.
 */
export function createReportHandler(deps: ReportDeps) {
  const service = new ReportService(deps);
  return rlsRequestScope(async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
    try {
      const method = req.method ?? 'GET';
      const action0 = new URL(req.url ?? '/', 'https://local.invalid').searchParams.get('action');
      if (method !== 'GET' && !(method === 'POST' && (action0 === 'ai_draft' || action0 === 'translate'))) return json(res, 405, { error: 'Method not allowed' });
      if (method === 'POST' && !sameOrigin(req) && !req.headers['x-case-token']) return json(res, 403, { error: 'cross_site_refused' });
      const admin = deps.apiToken();
      if (!admin) return json(res, 503, { error: 'API is not configured' });
      // K-016: Session -> Account -> Portfolio -> Case -> Report; server token and legacy case tokens keep working.
      const auth = deps.auth?.() ?? null;
      const who = await resolvePrincipal(req, admin, auth);
      if (!who) return json(res, 401, { error: 'Unauthorized' });
      const isAdmin = who.admin;
      const url = new URL(req.url ?? '/', 'https://local.invalid');
      const id = url.searchParams.get('id') ?? '';
      if (!UUID_RE.test(id)) return json(res, isAdmin ? 400 : 401, { error: isAdmin ? 'id must be a UUID' : 'Unauthorized' });
      if (!(await canAccessCase(who, id, deps.cases(), auth))) return json(res, 404, { error: 'not found' });
      if (method === 'POST' && url.searchParams.get('action') === 'translate') {
        // K-030: display translation of results that already exist (cached per case and language; nothing is recomputed)
        const tl = url.searchParams.get('lang') as TrLang;
        if (!TR_LANGS.includes(tl)) return json(res, 400, { error: 'lang must be en, ru, sr or he' });
        const body = await readBody(req);
        const texts = Array.isArray(body.texts) ? (body.texts as unknown[]).filter((x): x is string => typeof x === 'string') : [];
        const ai = deps.ai?.() ?? null;
        const info: { skip?: string[] } = {};
        const map = await translateCase(deps.cases(), ai ? (a, b, c) => ai.call(a, b, c) : null, id, tl, texts, [await service.questions(id), await deps.cases().getOverview(id)], info);
        return json(res, 200, { lang: tl, t: map, skip: info.skip ?? [] });
      }
      if (method === 'POST') {
        // K-018 function C: one AI call over the stored case data; the draft is kept as a case event and shown in HTML/PDF.
        const ai = deps.ai?.() ?? null;
        if (!ai) return json(res, 503, { error: 'ai_not_configured' });
        const lang = url.searchParams.get('lang') ?? 'en';
        const cases = deps.cases();
        // K-020: a guest case (reached with its own token, no account) gets a bounded number of AI report drafts.
        if (who.caseToken && !who.signedIn && !isAdmin && cases.countEvents
          && (await cases.countEvents(id, 'report.ai_draft')) >= guestPolicy().limits.draftsPerCase) {
          res.setHeader('retry-after', '3600');
          return json(res, 429, { error: 'guest_limit' });
        }
        const agg = await cases.getCase(id);
        if (!agg) return json(res, 404, { error: 'not found' });
        // K-031: «Update» does not ask the AI again while the data the draft is made of is unchanged
        const ov0 = await cases.getOverview(id);
        const inputsHash = createHash('sha256').update(JSON.stringify(draftInput(agg, ov0))).digest('hex');
        const last = [...agg.events].reverse().find((e) => e.eventType === 'report.ai_draft');
        if (last && (last.payload as { inputsHash?: unknown }).inputsHash === inputsHash && (last.payload as { draft?: unknown }).draft) return json(res, 200, { draft: (last.payload as { draft: unknown }).draft, unchanged: true });
        try {
          const draft = await generateAIDraft(ai, agg, ov0, ['en', 'ru', 'sr', 'he'].includes(lang) ? lang : 'en', deps.now?.() ?? new Date());
          await cases.appendEvent(id, 'report.ai_draft', { draft, inputsHash });
          return json(res, 201, { draft });
        } catch (e) {
          if (e instanceof AIAnalysisUnavailableError) { console.error(`report ai draft failed: ${e.message}`); return json(res, 502, { error: 'ai_failed' }); }
          throw e;
        }
      }
      const format = url.searchParams.get('format') ?? 'html';
      const lang = (url.searchParams.get('lang') ?? 'en') as ReportLang;
      if (!REPORT_LANGS.includes(lang)) return json(res, 400, { error: 'lang must be en, ru, sr or he' });
      if (!['html', 'pdf', 'json'].includes(format)) return json(res, 400, { error: 'format must be html, pdf or json' });
      if (format === 'pdf' && !PDF_LANGS.includes(lang)) return json(res, 422, { error: 'PDF is available in English only for now' });

      // K-024: the main document is the short report (HTML and PDF carry the same results). `full=1` keeps the long protocol.
      if ((format === 'html' || format === 'pdf') && url.searchParams.get('full') !== '1') {
        const cases = deps.cases();
        const agg = await cases.getCase(id);
        if (!agg) return json(res, 404, { error: 'not found' });
        const qs = await service.questions(id);
        const ov = await cases.getOverview(id);
        const when = deps.now?.() ?? new Date();
        // K-030: every text of the case in the report language. Pass 1 collects the case texts, one cached translation step,
        // pass 2 builds the document with them. Static report texts are already localized; numbers and results stay.
        const seen: string[] = [];
        const k = url.searchParams.get('kind'); const stage = k === 'prelim' || k === 'final' ? k : undefined; // K-031
        if (stage === 'prelim' && format === 'pdf') return json(res, 400, { error: 'the preliminary report is read on screen only' });
        const extra = { demo: isDemoCase(ov), photos: stage === 'final' ? await galleryPhotos(deps, agg, ov, lang) : [] };
        buildSummaryDoc(agg, ov, lang, when, qs, (x) => { seen.push(x, ...segments(x)); return x; }, stage, extra);
        const ai = deps.ai?.() ?? null;
        const map = await translateCase(cases, ai ? (a, b, c) => ai.call(a, b, c) : null, id, lang as TrLang, seen, [qs, ov]);
        const doc = buildSummaryDoc(agg, ov, lang, when, qs, (x) => { const k = x.trim(); return map[k] !== undefined ? x.replace(k, map[k]) : applyTr(x, map); }, stage, extra);
        const short = `report-${id.slice(0, 8)}`;
        if (format === 'pdf') return send(res, 200, 'application/pdf', await renderSummaryPdf(doc), { 'content-disposition': `attachment; filename="${short}.pdf"` });
        return send(res, 200, 'text/html; charset=utf-8', renderSummaryHtml(doc), {
          'content-security-policy': "default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
          'content-disposition': `inline; filename="${short}.html"`,
        });
      }
      const snap = await service.snapshot(id, lang);
      const name = `protocol-${snap.caseRef.shortRef}-${snap.snapshotId}`;
      if (format === 'json') return json(res, 200, { ...snap, photos: snap.photos.map(({ data: _data, ...p }) => p) });
      if (format === 'pdf') {
        const pdf = await renderReportPdf(snap);
        return send(res, 200, 'application/pdf', pdf, { 'content-disposition': `attachment; filename="${name}.pdf"` });
      }
      return send(res, 200, 'text/html; charset=utf-8', renderReportHtml(snap), {
        'content-security-policy': "default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
        'content-disposition': `inline; filename="${name}.html"`,
      });
    } catch (e) {
      if (e instanceof NotFoundError) return json(res, 404, { error: 'not found' });
      if (e instanceof PdfLanguageError) return json(res, 422, { error: e.message });
      if (e instanceof Error && e.name === 'EndpointBlockedError') return json(res, 503, { error: 'Database endpoint is not allowed in this environment' });
      console.error('report api error:', e instanceof Error ? e.name : 'unknown');
      return json(res, 500, { error: 'Internal error' });
    }
  });
}

async function readBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = []; let n = 0;
  for await (const c of req) { n += (c as Buffer).length; if (n > 400_000) break; chunks.push(c as Buffer); }
  try { const v = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; }
}
