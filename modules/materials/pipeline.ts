import { createHash, randomUUID } from 'node:crypto';
import { DEMO_FIXTURES } from '../../fixtures/intake/demo-properties';
import { detectImage } from '../inspection-case/evidence/image';
import { PayloadTooLargeError, UnsupportedMediaError, ValidationError } from '../inspection-case/types';
import { extractPdfText } from '../property-intake/pdf-text';
import { MASKING_VERSION, mergeCounts, minimizeForAI } from '../property-intake/privacy';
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
  source: IntakeSourceInput | null; // masked source for the analysis; null = not analysed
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
    const base = { id: randomUUID(), sourceId: shortId(), role: role(m.role) };
    if (m.kind === 'text') {
      const text = typeof m.text === 'string' ? m.text.trim() : '';
      if (!text) throw new ValidationError(`${n}: text is empty`);
      if (text.length > LIMITS.text) throw new PayloadTooLargeError(`${n}: text is longer than ${LIMITS.text} characters`);
      const bytes = Buffer.from(text, 'utf8');
      out.push({ ...base, kind: 'text', label: label(m.label, 'Text'), mime: 'text/plain; charset=utf-8', ext: 'txt', bytes, sha256: sha(bytes), extraction: 'text', note: '',
        source: { id: base.sourceId, kind: ROLE_KIND[base.role], label: label(m.label, 'Text'), text } });
      return;
    }
    if (m.kind === 'url') {
      const url = typeof m.url === 'string' ? m.url.trim().slice(0, 500) : '';
      if (!/^https?:\/\//i.test(url)) throw new ValidationError(`${n}: url must start with http(s)://`);
      out.push({ ...base, kind: 'url', label: label(m.label, 'Listing link'), mime: null, ext: null, bytes: null, sha256: null, extraction: 'not_supported',
        note: 'Fetching listing pages is not supported; the link is kept and not opened. Paste the listing text instead.',
        source: { id: base.sourceId, kind: 'url', label: label(m.label, 'Listing link'), reference: url } });
      return;
    }
    if (m.kind === 'sample') {
      const set = m.sample === 'apartment' || m.sample === 'house' ? DEMO_FIXTURES[m.sample] : null;
      if (!set) throw new ValidationError(`${n}: unknown sample set`);
      for (const s of set) {
        const bytes = Buffer.from(JSON.stringify(s), 'utf8');
        const link = s.kind === 'url' || s.kind === 'document';
        out.push({ id: randomUUID(), sourceId: `sample-${m.sample}-${s.id}`.slice(0, 40), kind: 'sample', role: KIND_ROLE[s.kind] ?? 'listing', label: `${s.label} — prepared sample`,
          mime: 'application/json', ext: 'json', bytes, sha256: sha(bytes), extraction: link ? 'not_supported' : 'text',
          note: link ? 'Fictional prepared link: kept, not fetched.' : 'Fictional prepared material, processed like any other material.',
          source: { ...s, id: `sample-${m.sample}-${s.id}`.slice(0, 40) } });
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
        const ok = r.status === 'extracted';
        out.push({ ...base, kind: 'pdf', label: name, mime: 'application/pdf', ext: 'pdf', bytes, sha256: sha(bytes), extraction: r.status,
          note: ok ? (r.note ?? 'Text layer read (no text recognition of scanned pages).') : `Stored, not analysed: ${r.note ?? 'no readable text'}.`,
          source: ok ? { id: base.sourceId, kind: ROLE_KIND[base.role], label: name, text: r.text, reference: `material:${base.id}` }
            : { id: base.sourceId, kind: 'document', label: name, reference: `material:${base.id}` } });
        return;
      }
      let img;
      try { img = detectImage(bytes); } catch { throw new UnsupportedMediaError(`${n} (${name}): unsupported file type. Allowed: PDF, JPEG, PNG, WebP.`); }
      out.push({ ...base, kind: 'image', label: name, mime: img.mime, ext: img.ext, bytes, sha256: sha(bytes), extraction: 'not_analysed',
        note: 'Image stored privately. Images are not analysed and never sent to an AI provider yet.',
        source: { id: base.sourceId, kind: 'document', label: name, reference: `material:${base.id}` } });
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

/** Masks identifiers in every text and structured source. The masked version is the only one any provider or Neon sees. */
export function minimizeSources(sources: IntakeSourceInput[]): { sources: IntakeSourceInput[]; masked: AnalysisRecord['masked'] } {
  const counts: AnalysisRecord['masked'][] = [];
  const out = sources.map((s) => {
    const r: IntakeSourceInput = { ...s };
    if (s.text) { const m = minimizeForAI(s.text); r.text = m.text; counts.push(m.counts); }
    if (s.fields) {
      r.fields = Object.fromEntries(Object.entries(s.fields).map(([k, v]) => {
        if (typeof v !== 'string') return [k, v];
        const m = minimizeForAI(v); counts.push(m.counts); return [k, m.text];
      }));
    }
    return r;
  });
  return { sources: out, masked: mergeCounts(counts) };
}

export interface AIGate {
  provider: AIAnalysisProvider | null;
  /** true = another run is allowed today (spending cap) */
  allow(): Promise<boolean>;
  record(outcome: 'used' | 'failed', inputChars: number, model: string | null): Promise<void>;
}

/**
 * Runs the analysis. With a configured provider and budget left the AI is used; otherwise, or when the AI fails,
 * the rules provider answers and `analysis.aiStatus` says why. Logs carry no content.
 */
export async function analyze(sources: IntakeSourceInput[], gate: AIGate, log: (m: string) => void = (m) => console.error(m)): Promise<{ result: IntakeResult; analysis: AnalysisRecord }> {
  const { sources: masked, masked: counts } = minimizeSources(sources);
  const notSentBase = masked.filter((s) => s.kind === 'url' || s.kind === 'document')
    .map((s) => ({ sourceId: s.id, reason: s.kind === 'url' ? 'link not fetched' : 'stored only (image or unreadable document)' }));
  const sendable = masked.filter((s) => s.kind !== 'url' && s.kind !== 'document' && sourceText(s));
  const chars = sendable.reduce((n, s) => n + sourceText(s).length, 0);
  const rules = async (aiStatus: AnalysisRecord['aiStatus']) => {
    const svc = new IntakeService(new DeterministicAnalysisProvider());
    const result = await svc.analyze(masked);
    return { result, analysis: { provider: 'deterministic-rules', kind: 'deterministic' as const, model: null, aiStatus, maskingVersion: MASKING_VERSION, masked: counts, sent: [], notSent: notSentBase } };
  };
  if (!gate.provider) return rules('not_configured');
  if (!(await gate.allow())) return rules('limit_reached');
  try {
    const result = await new IntakeService(gate.provider).analyze(masked);
    const model = (gate.provider as { model?: string }).model ?? null;
    await gate.record('used', chars, model);
    return {
      result,
      analysis: { provider: gate.provider.name, kind: gate.provider.kind, model, aiStatus: 'used', maskingVersion: MASKING_VERSION, masked: counts,
        sent: sendable.map((s) => ({ sourceId: s.id, chars: sourceText(s).length })), notSent: notSentBase },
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
