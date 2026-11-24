import { createHash, randomUUID } from 'node:crypto';
import { DEMO_FIXTURES } from '../../fixtures/intake/demo-properties';
import { DEMO_PHOTOS } from '../../fixtures/intake/demo-photos';
import { DEMO_HOUSE_DOCS, DEMO_HOUSE_PHOTOS, DEMO_HOUSE_TEXTS } from '../../fixtures/intake/demo-house';
import { detectImage } from '../inspection-case/evidence/image';
import { PayloadTooLargeError, UnsupportedMediaError, ValidationError } from '../inspection-case/types';
import { extractPdfText } from '../property-intake/pdf-text';
import { MASKING_VERSION, mergeCounts, protectText, stricter, withholdAddress, type PdStatus, type SourceClass } from '../property-intake/privacy';
import { DeterministicAnalysisProvider, IntakeService, type IntakeResult } from '../property-intake/service';
import { sourceText } from '../property-intake/openai';
import { AIAnalysisUnavailableError, type AIAnalysisProvider, type AnalysisRecord, type FreeOverview, type IntakeSourceInput, type IntakeSourceRecord, type SourceKind } from '../property-intake/types';

/**
 * K-017 one pipeline for every material: prepared sample sets and the user's own text, PDF, images and links.
 *   prepare (type by magic bytes, PDF text layer, limits) -> minimize (mask identifiers) -> IntakeService(provider)
 * Samples are just a bundle of text sources; nothing here knows "apartment" or "house".
 */
export const LIMITS = { files: 3 * 1024 * 1024, text: 20_000, materials: 10, label: 120 } as const;
export type Role = 'listing' | 'seller' | 'official';
export type MaterialKind = 'text' | 'pdf' | 'image' | 'url' | 'sample';
export type Extraction = 'text' | 'extracted' | 'no_text' | 'unreadable' | 'not_analysed' | 'not_supported';

const ROLE_KIND: Record<Role, SourceKind> = { listing: 'listing_text', seller: 'seller_statement', official: 'official_record' };
const KIND_ROLE: Partial<Record<SourceKind, Role>> = { listing_text: 'listing', structured: 'listing', seller_statement: 'seller', official_record: 'official' };

export interface PreparedMaterial {
  id: string;            // uuid of the material row and the storage object
  sourceId: string;      // id in the overview citations
  kind: MaterialKind;
  role: Role;
  label: string;
  mime: string | null;
  ext: 'txt' | 'json' | 'pdf' | 'jpg' | 'png' | 'webp' | null;
  bytes: Buffer | null;  // original, kept privately; null for links
  sha256: string | null;
  extraction: Extraction;
  note: string;
  source: IntakeSourceInput | null; // source for the analysis (protected before use); null = not analysed
  sourceClass: SourceClass;
}

/** D10: class by whose text it is; images and anything the user marks private are private. Never lowered. */
export function classOf(kind: MaterialKind, role: Role, markedPrivate: boolean): SourceClass {
  const byRole: SourceClass = role === 'listing' ? 'public' : 'mixed';
  if (markedPrivate) return 'private'; // v0.3 rev2 (R6): photos are not private by kind; the user may mark any material private
  return byRole;
}
/** Class of an earlier source when no material row says otherwise (by source kind). */
export function classOfSourceKind(k: SourceKind): SourceClass {
  return k === 'listing_text' || k === 'structured' || k === 'url' ? 'public' : 'mixed'; // rev2: documents and photos are not private by kind
}

const role = (v: unknown): Role => (v === 'seller' || v === 'official' ? v : 'listing');
const label = (v: unknown, fallback: string) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, LIMITS.label) : fallback);
const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex');
const shortId = () => `m-${randomUUID().slice(0, 8)}`;

/** Validates and prepares the request materials. Throws 400/413/415-mapped errors; messages name the material, not its content. */
export function prepareMaterials(raw: unknown): PreparedMaterial[] {
  if (!Array.isArray(raw)) throw new ValidationError('materials must be an array');
  if (raw.length > LIMITS.materials) throw new ValidationError(`at most ${LIMITS.materials} materials per request`);
  const out: PreparedMaterial[] = [];
  raw.forEach((x, i) => {
    const m = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
    const n = `material ${i + 1}`;
    const r0 = role(m.role), priv = m.private === true;
    const base = { id: randomUUID(), sourceId: shortId(), role: r0 };
    const cls = (k: MaterialKind) => classOf(k, r0, priv);
    if (m.kind === 'text') {
      const text = typeof m.text === 'string' ? m.text.trim() : '';
      if (!text) throw new ValidationError(`${n}: text is empty`);
      if (text.length > LIMITS.text) throw new PayloadTooLargeError(`${n}: text is longer than ${LIMITS.text} characters`);
      const bytes = Buffer.from(text, 'utf8');
      out.push({ ...base, kind: 'text', label: label(m.label, 'Text'), mime: 'text/plain; charset=utf-8', ext: 'txt', bytes, sha256: sha(bytes), extraction: 'text', note: '', sourceClass: cls('text'),
        source: { id: base.sourceId, kind: ROLE_KIND[base.role], label: label(m.label, 'Text'), text } });
      return;
    }
    if (m.kind === 'url') {
      const url = typeof m.url === 'string' ? m.url.trim().slice(0, 500) : '';
      if (!/^https?:\/\//i.test(url)) throw new ValidationError(`${n}: url must start with http(s)://`);
      out.push({ ...base, kind: 'url', label: label(m.label, 'Listing link'), mime: null, ext: null, bytes: null, sha256: null, extraction: 'not_supported',
        note: 'Fetching listing pages is not supported; the link is kept and not opened. Paste the listing text instead.', sourceClass: 'public',
        source: { id: base.sourceId, kind: 'url', label: label(m.label, 'Listing link'), reference: url } });
      return;
    }
    if (m.kind === 'sample') {
      const set = m.sample === 'apartment' || m.sample === 'house' ? DEMO_FIXTURES[m.sample] : m.sample === 'demo' ? DEMO_HOUSE_TEXTS : null;
      if (!set) throw new ValidationError(`${n}: unknown sample set`);
      for (const s of set) {
        const bytes = Buffer.from(JSON.stringify(s), 'utf8');
        const link = s.kind === 'url' || s.kind === 'document';
        out.push({ id: randomUUID(), sourceId: `sample-${m.sample}-${s.id}`.slice(0, 40), kind: 'sample', role: KIND_ROLE[s.kind] ?? 'listing', label: `${s.label} — prepared sample`,
          mime: 'application/json', ext: 'json', bytes, sha256: sha(bytes), extraction: link ? 'not_supported' : 'text',
          note: link ? 'Fictional prepared link: kept, not fetched.' : 'Fictional prepared material, processed like any other material.', sourceClass: classOfSourceKind(s.kind),
          source: { ...s, id: `sample-${m.sample}-${s.id}`.slice(0, 40) } });
      }
      // K-021: the prepared example also has photos; they go through the normal photo path (stored privately, read by the AI)
      // K-022: the demo house — licensed photos and a fictional plan/cadastre extract as PDF documents
      if (m.sample === 'demo') {
        for (const p of DEMO_HOUSE_PHOTOS) {
          const bytes = Buffer.from(p.base64, 'base64'), sid = `sample-demo-${p.id}`.slice(0, 40);
          out.push({ id: randomUUID(), sourceId: sid, kind: 'image', role: 'listing', label: p.label, mime: 'image/jpeg', ext: 'jpg', bytes, sha256: sha(bytes), extraction: 'not_analysed',
            note: p.credit ? `Photo: ${p.credit}` : 'Fictional prepared drawing.', sourceClass: 'public',
            source: { id: sid, kind: 'document', label: p.label, reference: `sample:${p.id}`, media: { mime: 'image/jpeg', base64: p.base64 } } });
        }
        for (const p of DEMO_HOUSE_DOCS) {
          const bytes = Buffer.from(p.base64, 'base64'), sid = `sample-demo-${p.id}`.slice(0, 40), r = extractPdfText(bytes), ok = r.status === 'extracted';
          out.push({ id: randomUUID(), sourceId: sid, kind: 'pdf', role: p.id === 'cadastre-pdf' ? 'official' : 'seller', label: p.label, mime: 'application/pdf', ext: 'pdf', bytes, sha256: sha(bytes),
            extraction: r.status, note: 'Fictional prepared document.', sourceClass: 'public',
            source: ok ? { id: sid, kind: p.id === 'cadastre-pdf' ? 'official_record' : 'seller_statement', label: p.label, text: r.text, reference: `sample:${p.id}`, media: { mime: 'application/pdf', base64: p.base64 } }
              : { id: sid, kind: 'document', label: p.label, reference: `sample:${p.id}`, media: { mime: 'application/pdf', base64: p.base64 } } });
        }
        return;
      }
      for (const p of DEMO_PHOTOS[m.sample as 'apartment' | 'house'] ?? []) {
        const bytes = Buffer.from(p.base64, 'base64');
        const sid = `sample-${m.sample}-${p.id}`.slice(0, 40);
        out.push({ id: randomUUID(), sourceId: sid, kind: 'image', role: 'listing', label: p.label, mime: p.mime, ext: 'jpg', bytes, sha256: sha(bytes), extraction: 'not_analysed',
          note: 'Fictional prepared photo, processed like any uploaded photo.', sourceClass: 'public',
          source: { id: sid, kind: 'document', label: p.label, reference: `sample:${p.id}`, media: { mime: p.mime, base64: p.base64 } } });
      }
      return;
    }
    if (m.kind === 'file') {
      if (typeof m.content_base64 !== 'string' || !m.content_base64) throw new ValidationError(`${n}: file content is missing`);
      if (m.content_base64.length > Math.ceil(LIMITS.files / 3) * 4 + 4) throw new PayloadTooLargeError(`${n}: file is larger than 3 MB`);
      const bytes = Buffer.from(m.content_base64, 'base64');
      if (!bytes.length) throw new ValidationError(`${n}: file is empty`);
      if (bytes.length > LIMITS.files) throw new PayloadTooLargeError(`${n}: file is larger than 3 MB`);
      const name = label(m.name ?? m.label, 'File');
      if (bytes.subarray(0, 5).toString('latin1') === '%PDF-') {
        const r = extractPdfText(bytes);
        // v0.3 rev2: the PDF itself also goes to the multimodal AI (plans, drawings, scanned pages); never stored in Neon
        const pdfMedia = { mime: 'application/pdf' as const, base64: bytes.toString('base64') };
        const ok = r.status === 'extracted';
        out.push({ ...base, kind: 'pdf', label: name, mime: 'application/pdf', ext: 'pdf', bytes, sha256: sha(bytes), extraction: r.status,
          note: ok ? (r.note ?? 'Text layer read (no text recognition of scanned pages).') : `Stored, not analysed: ${r.note ?? 'no readable text'}.`, sourceClass: cls('pdf'),
          source: ok ? { id: base.sourceId, kind: ROLE_KIND[base.role], label: name, text: r.text, reference: `material:${base.id}`, media: pdfMedia }
            : { id: base.sourceId, kind: 'document', label: name, reference: `material:${base.id}`, media: pdfMedia } });
        return;
      }
      let img;
      try { img = detectImage(bytes); } catch { throw new UnsupportedMediaError(`${n} (${name}): unsupported file type. Allowed: PDF, JPEG, PNG, WebP.`); }
      out.push({ ...base, kind: 'image', label: name, mime: img.mime, ext: img.ext, bytes, sha256: sha(bytes), extraction: 'not_analysed',
        note: 'Image stored privately. It is read by the AI (text, plan, visible condition) when the AI is on; no face or signature detection.', sourceClass: cls('image'),
        source: { id: base.sourceId, kind: 'document', label: name, reference: `material:${base.id}`, media: { mime: img.mime as 'image/jpeg' | 'image/png' | 'image/webp', base64: bytes.toString('base64') } } });
      return;
    }
    throw new ValidationError(`${n}: kind must be text, file, url or sample`);
  });
  return out;
}

/** Earlier sources of a case (from its newest overview), so a re-analysis sees everything collected so far. */
export function sourcesFromOverview(ov: FreeOverview | null): IntakeSourceInput[] {
  return (ov?.sources ?? []).map((r: IntakeSourceRecord) => ({
    id: r.id, kind: r.kind, label: r.label, lang: r.lang ?? undefined, reference: r.reference ?? undefined,
    text: typeof r.original === 'string' ? r.original : undefined,
    fields: r.original && typeof r.original === 'object' ? (r.original as Record<string, unknown>) : undefined,
  }));
}

export interface SourceProtection { sourceId: string; sourceClass: SourceClass; pdStatus: PdStatus; aiAllowed: boolean; reasons: string[]; counts: Record<string, number> }

/**
 * Protected working copy of every text and structured source (persons masked, property facts kept).
 * This copy is the only one any provider or Neon sees. `classes` maps sourceId -> class; unknown ids use the source kind.
 */
export function protectSources(sources: IntakeSourceInput[], classes: Map<string, SourceClass> = new Map()): { sources: IntakeSourceInput[]; masked: AnalysisRecord['masked']; protection: SourceProtection[] } {
  const counts: AnalysisRecord['masked'][] = [];
  const protection: SourceProtection[] = [];
  const out = sources.map((s) => {
    // the material row's class, never lower than what the source kind implies
    const cls = stricter(classes.get(s.id) ?? 'public', classOfSourceKind(s.kind));
    const r: IntakeSourceInput = { ...s };
    const one: SourceProtection = { sourceId: s.id, sourceClass: cls, pdStatus: 'clear', aiAllowed: cls !== 'private', reasons: cls === 'private' ? ['private_material'] : [], counts: {} };
    const take = (t: string) => {
      const p = protectText(t, cls); counts.push(p.counts);
      for (const [k, v] of Object.entries(p.counts)) one.counts[k] = (one.counts[k] ?? 0) + (v ?? 0);
      if (p.pdStatus === 'blocked' || (p.pdStatus === 'findings' && one.pdStatus === 'clear')) one.pdStatus = p.pdStatus;
      // v0.3 rev2 (R6): masking is a proportional measure, not a gate; only the user's private mark keeps a material from the AI
      for (const x of p.reasons) if (!one.reasons.includes(x)) one.reasons.push(x);
      return p.text;
    };
    if (s.text) r.text = take(s.text);
    if (s.fields) r.fields = Object.fromEntries(Object.entries(s.fields).map(([k, v]) => [k, typeof v === 'string' ? take(v) : v]));
    if (s.kind === 'url' || (s.kind === 'document' && !s.media && !s.text)) { one.aiAllowed = false; if (!one.reasons.length) one.reasons.push(s.kind === 'url' ? 'link_not_fetched' : 'not_analysed'); }
    if (one.reasons.includes('private_material')) one.pdStatus = 'blocked';
    protection.push(one);
    return r;
  });
  return { sources: out, masked: mergeCounts(counts), protection };
}

/** K-017 name kept: protection without class information (classes from the source kind). */
export function minimizeSources(sources: IntakeSourceInput[]): { sources: IntakeSourceInput[]; masked: AnalysisRecord['masked'] } {
  const p = protectSources(sources);
  return { sources: p.sources, masked: p.masked };
}

export interface AIGate {
  provider: AIAnalysisProvider | null;
  /** true = another run is allowed today (spending cap) */
  allow(): Promise<boolean>;
  record(outcome: 'used' | 'failed', inputChars: number, model: string | null): Promise<void>;
}

export interface AnalyzeOptions {
  /** sourceId -> class (from the material rows) */
  classes?: Map<string, SourceClass>;
  /** D11: the user marked the exact address as needed for this research */
  exactAddressForAI?: boolean;
  /** language the AI writes its plan in (UI language) */
  lang?: string;
}

const REASON_TEXT: Record<string, string> = {
  private_material: 'private material: not sent to an external AI',
  unresolved_person_label: 'personal data could not be confirmed as masked',
  link_not_fetched: 'link not fetched',
  not_analysed: 'stored only (image or unreadable document)',
};

/**
 * Runs the analysis. Rules analysis sees the protected copy of every source. An external AI (when configured and
 * within budget) sees only sources whose protected copy is allowed (`aiAllowed`), with the street address withheld
 * unless the user marked it as needed (D11). Nothing allowed → rules only. Logs carry no content.
 */
export async function analyze(sources: IntakeSourceInput[], gate: AIGate, log: (m: string) => void = (m) => console.error(m), opts: AnalyzeOptions = {}): Promise<{ result: IntakeResult; analysis: AnalysisRecord }> {
  const { sources: masked, masked: counts, protection } = protectSources(sources, opts.classes);
  const allowed = new Set(protection.filter((p) => p.aiAllowed).map((p) => p.sourceId));
  const notSentBase = protection.filter((p) => !p.aiAllowed).map((p) => ({ sourceId: p.sourceId, reason: p.reasons.map((r) => REASON_TEXT[r] ?? r).join('; ') }));
  let withheld = 0;
  const forAI = masked.filter((s) => allowed.has(s.id) && (sourceText(s) || s.media)).map((s) => {
    if (opts.exactAddressForAI || !s.text) return s;
    const w = withholdAddress(s.text); withheld += w.withheld; return { ...s, text: w.text };
  });
  const chars = forAI.reduce((n, s) => n + sourceText(s).length, 0);
  const protectionView = protection.map(({ counts: _c, ...p }) => p);
  const base = { maskingVersion: MASKING_VERSION, masked: counts, protection: protectionView, addressForAI: opts.exactAddressForAI ? 'exact' as const : 'withheld' as const };
  const rules = async (aiStatus: AnalysisRecord['aiStatus']) => {
    const svc = new IntakeService(new DeterministicAnalysisProvider());
    const result = await svc.analyze(masked);
    return { result, analysis: { provider: 'deterministic-rules', kind: 'deterministic' as const, model: null, aiStatus, ...base, sent: [], notSent: notSentBase } };
  };
  if (!gate.provider) return rules('not_configured');
  if (!forAI.length) return rules('blocked_privacy');
  if (!(await gate.allow())) return rules('limit_reached');
  try {
    // Not-allowed sources go in as content-less stubs: listed in the result (provenance), never sent (no text).
    const byId = new Map(forAI.map((s) => [s.id, s]));
    const aiInput = masked.map((s) => byId.get(s.id) ?? { id: s.id, kind: s.kind, label: s.label, reference: s.reference, lang: s.lang });
    const aiResult = await new IntakeService(gate.provider).analyze(aiInput, { lang: opts.lang });
    // The stored result keeps the protected copy of every source (address included: research data), not the AI copy.
    const keep = new Map(masked.map((s) => [s.id, s]));
    const restore = (r: IntakeSourceRecord): IntakeSourceRecord => {
      const m = keep.get(r.id);
      return m ? { ...r, original: m.text ?? m.fields ?? r.original } : r;
    };
    const result = { ...aiResult, overview: { ...aiResult.overview, sources: aiResult.overview.sources.map(restore) } };
    const model = (gate.provider as { model?: string }).model ?? null;
    await gate.record('used', chars, model);
    void withheld;
    return {
      result,
      analysis: { provider: gate.provider.name, kind: gate.provider.kind, model, aiStatus: 'used', ...base,
        sent: forAI.map((s) => ({ sourceId: s.id, chars: sourceText(s).length || (s.media ? s.media.base64.length : 0) })), notSent: notSentBase },
    };
  } catch (e) {
    if (!(e instanceof AIAnalysisUnavailableError)) throw e;
    log(`ai analysis failed: ${e.message}`); // typed message, never content
    await gate.record('failed', chars, (gate.provider as { model?: string }).model ?? null);
    return rules('failed');
  }
}

/** Attaches the analysis record to the overview (overview-v0.2). */
export function withAnalysis(result: IntakeResult, analysis: AnalysisRecord): IntakeResult {
  return { ...result, overview: { ...result.overview, schemaVersion: 'overview-v0.2', analysis } };
}
