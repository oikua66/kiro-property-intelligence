import type { PropertyProfile } from '../inspection-case/types';
import type { PropertyRecord } from '../storage/types';
import { understand } from './classify';
import { extractAll } from './extract';
import { buildOverview, profileFromUnderstanding } from './overview';
import type { AIAnalysisProvider, FreeOverview, IntakeSourceInput, IntakeSourceRecord, PropertyUnderstanding } from './types';

export const DETERMINISTIC_VERSION = 'intake-rules-v0.1';

/** Rule-based provider. It is honest about being deterministic; a future AI provider can replace it behind the same port. */
export class DeterministicAnalysisProvider implements AIAnalysisProvider {
  readonly name = 'deterministic-rules';
  readonly kind = 'deterministic' as const;
  readonly version = DETERMINISTIC_VERSION;
  constructor(private readonly now: () => Date = () => new Date()) {}
  async analyze(sources: IntakeSourceInput[]) {
    const { records, claims } = extractAll(sources);
    return { records, understanding: understand(claims, this.now()) };
  }
}

export interface IntakeResult {
  overview: FreeOverview;
  understanding: PropertyUnderstanding;
  profile: PropertyProfile | null;   // null when type or area is unknown: no case can be planned yet
  sources: IntakeSourceRecord[];
}

const MAX_SOURCES = 20; // K-017: a case can collect materials over time
const MAX_TEXT = 20_000;
const KINDS = ['listing_text', 'structured', 'seller_statement', 'official_record', 'url', 'document'];

export class IntakeError extends Error {}

export function validateSources(input: unknown): IntakeSourceInput[] {
  if (!Array.isArray(input) || input.length === 0) throw new IntakeError('sources must be a non-empty array');
  if (input.length > MAX_SOURCES) throw new IntakeError(`at most ${MAX_SOURCES} sources`);
  const ids = new Set<string>();
  return input.map((raw, i) => {
    if (!raw || typeof raw !== 'object') throw new IntakeError(`source ${i} must be an object`);
    const s = raw as Record<string, unknown>;
    const id = typeof s.id === 'string' && /^[a-z0-9_-]{1,40}$/i.test(s.id) ? s.id : `s${i + 1}`;
    if (ids.has(id)) throw new IntakeError(`duplicate source id ${id}`);
    ids.add(id);
    if (!KINDS.includes(String(s.kind))) throw new IntakeError(`source ${id}: unknown kind`);
    const text = s.text === undefined ? undefined : String(s.text);
    if (text && text.length > MAX_TEXT) throw new IntakeError(`source ${id}: text too long`);
    const fields = s.fields && typeof s.fields === 'object' && !Array.isArray(s.fields) ? (s.fields as Record<string, unknown>) : undefined;
    const lang = s.lang === 'ru' || s.lang === 'sr' || s.lang === 'en' ? s.lang : undefined;
    const m = s.media as { mime?: unknown; base64?: unknown } | undefined;
    const media = m && typeof m.base64 === 'string' && ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(String(m.mime))
      ? { mime: m.mime as NonNullable<IntakeSourceInput['media']>['mime'], base64: m.base64 } : undefined;
    return {
      id, kind: s.kind as IntakeSourceInput['kind'], label: typeof s.label === 'string' ? s.label.slice(0, 120) : id, lang, text, fields,
      reference: typeof s.reference === 'string' ? s.reference.slice(0, 500) : undefined, media,
    };
  });
}

/** IntakeService: sources -> understanding -> case profile + free overview. No network, no database. */
export class IntakeService {
  get providerInfo(): { name: string; kind: 'deterministic' | 'ai'; version: string } { return { name: this.provider.name, kind: this.provider.kind, version: this.provider.version }; }
  constructor(private readonly provider: AIAnalysisProvider = new DeterministicAnalysisProvider(), private readonly now: () => Date = () => new Date()) {}

  async analyze(rawSources: unknown, opts: { lang?: string } = {}): Promise<IntakeResult> {
    const sources = validateSources(rawSources);
    const { records, understanding, findings } = await this.provider.analyze(sources, opts);
    const overview = buildOverview(understanding, records, { provider: this.provider.name, kind: this.provider.kind, version: this.provider.version }, this.now(), findings);
    return { overview, understanding, profile: profileFromUnderstanding(understanding), sources: records };
  }
}

/** Adds intake provenance to an M0 v0.1 record using only declared top-level M0 keys. */
export function enrichPropertyRecord(record: PropertyRecord, r: IntakeResult): PropertyRecord {
  const out = { ...record };
  out.sources = r.sources.map((s) => ({ type: s.kind, id: s.id, name: s.label, reference: s.reference, extraction: s.extraction, language: s.lang }));
  const listing = r.sources.find((s) => s.kind === 'listing_text' && typeof s.original === 'string');
  if (listing) out.description = { text: listing.original, language: listing.lang, status: 'reported', source_id: listing.id };
  const dq = (out.data_quality ?? { conflicts: [] }) as Record<string, unknown>;
  out.data_quality = {
    ...dq,
    conflicts: r.understanding.contradictions.map((c) => ({ field: c.field, claims: c.claims.map((x) => ({ value: x.value, status: x.status, citations: x.citations })) })),
    unknown_fields: r.understanding.missing,
  };
  return out;
}
