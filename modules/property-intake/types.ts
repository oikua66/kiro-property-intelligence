// K-009 Property Intake & Free Overview — contracts.
// Everything here is preliminary information about a property, never a certified engineering or legal conclusion.

export type ClaimStatus = 'confirmed' | 'reported' | 'inferred' | 'unknown';
export type SourceKind =
  | 'listing_text'      // pasted advertisement text (marketing; never verified by itself)
  | 'structured'        // structured listing fields (still the seller's/agent's claims)
  | 'seller_statement'  // what the seller said
  | 'official_record'   // e.g. a cadastre/register extract supplied by the buyer
  | 'url'               // not supported in this stage
  | 'document';         // not supported in this stage (no OCR yet)
export type ExtractionStatus = 'extracted' | 'partial' | 'unsupported' | 'empty';
export type SourceLang = 'ru' | 'sr' | 'en';

export interface IntakeSourceInput {
  id: string;            // stable id inside one intake, e.g. 'listing'
  kind: SourceKind;
  label: string;         // human label, e.g. 'Listing text (fictional)'
  lang?: SourceLang;
  text?: string;         // listing_text / seller_statement / official_record
  fields?: Record<string, unknown>; // structured
  reference?: string;    // url or document reference (kept, not fetched)
  /** v0.3 rev2: photo / PDF bytes for the multimodal AI call only. Never stored in Neon or logged. */
  media?: { mime: 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf'; base64: string };
}

export interface IntakeSourceRecord {
  id: string;
  kind: SourceKind;
  label: string;
  lang: SourceLang | null;
  reference: string | null;
  original: string | Record<string, unknown> | null; // original content is preserved verbatim
  extraction: ExtractionStatus;
  extractedFields: string[];
  notes: string[];
}

/** Where a value came from: source id plus the exact text or field that supports it. */
export interface Citation {
  sourceId: string;
  quote: string;
}

export type FieldName =
  | 'property_type' | 'subtype' | 'country' | 'city' | 'area_m2' | 'plot_m2' | 'rooms' | 'year_built'
  | 'building_floors' | 'unit_floor' | 'house_floors' | 'elevator' | 'balcony' | 'basement' | 'attic' | 'garage' | 'parking'
  | 'heating' | 'roof_type' | 'roof_renovated' | 'foundation' | 'water_supply' | 'sewage' | 'electricity'
  | 'windows' | 'facade' | 'renovation' | 'leaks_claim' | 'asking_price' | 'energy_certificate' | 'permits' | 'building_management';

export interface Claim {
  field: FieldName;
  value: string | number | boolean;
  status: Exclude<ClaimStatus, 'unknown'>;
  citations: Citation[];
}

export interface FieldValue {
  field: FieldName;
  status: ClaimStatus;            // 'unknown' when absent or contested without a confirmed value
  value: string | number | boolean | null;
  claims: Claim[];                // every claim, also the losing ones
  contested: boolean;
}

export interface Contradiction {
  field: FieldName;
  claims: Claim[];
  note: string;
}

export interface PropertyUnderstanding {
  propertyType: 'apartment' | 'house' | 'unknown';
  subtype: string | null;
  typeBasis: Citation[];
  fields: Partial<Record<FieldName, FieldValue>>;
  missing: FieldName[];
  contradictions: Contradiction[];
  claimsToConfirm: Claim[];
  buildingContext: Array<{ text: string; status: 'inferred'; basis: FieldName[] }>; // derived statements, each names the facts it rests on
}

export interface OverviewStatement {
  text: string;                  // English; the UI localizes headings
  status: ClaimStatus;
  citations: Citation[];
}

export interface FocusArea {
  area: string;                  // e.g. 'roof_above_unit'
  title: string;
  why: string;
  basis: FieldName[];
  status: 'reported' | 'inferred' | 'unknown';
  checklistCodes: string[];      // codes of the planned checklist items that cover it
}

/**
 * K-017 AI findings. Every item is AI reasoning, never an observation. `inferred` = backed by at least one quote that
 * was found in the cited source; `unconfirmed` = the AI gave no valid quote.
 */
export interface AIFinding { title: string; why: string; element: string | null; status: 'inferred' | 'unconfirmed'; citations: Citation[] }
export interface AIQuestion { text: string; why: string; status: 'inferred' | 'unconfirmed'; citations: Citation[]; /** part of the building the question is about (K-027) */ element?: string | null }
/** K-021 object card: what the materials state, each item with a quote found in its source. */
export interface CardItem { text: string; citations: Citation[]; system?: string }
export interface CardPrice { amount: number; currency: string | null; citations: Citation[] }
export interface CardFact { label: string; value: string; status: 'confirmed' | 'reported' | 'inferred'; citations: Citation[] }
export interface ObjectCard {
  title?: string; facts?: CardFact[]; location: CardItem[]; price: CardPrice | null; included: CardItem[]; systems: CardItem[];
  /** captions of photo sources and plain titles of the other sources, in the session language (names only) */
  photos?: Array<{ sourceId: string; text: string }>; documents?: Array<{ sourceId: string; text: string }>;
}
/** K-021 the Little Engineer's plain-language talk after «Analyse» (AI reasoning over stored data; never an inspection). */
export interface EngineerTalk {
  version: string; lang: string; generatedAt: string; clarified: boolean;
  summary: string; liked: string[]; doubts: string[]; unknown: string[]; kit: string[]; cleared: string[];
}
export interface AIFindings {
  risks: AIFinding[];
  sellerQuestions: AIQuestion[];
  directions: AIFinding[];
  /** K-021: object card from the extraction call (stated facts with quotes only; no assessment) */
  card?: ObjectCard;
  /** K-021: set when the plan (risks, questions, directions) comes from the explicit «Analyse» call */
  assessedAt?: string;
  /** what the server refused from the AI output (quotes not found, unknown fields, bad values) */
  rejected: { claims: number; items: number };
}

/** K-017 record of one analysis run: what was sent, how it was masked, which provider. No content. */
export interface AnalysisRecord {
  provider: string;
  kind: 'deterministic' | 'ai';
  model: string | null;
  /** blocked_privacy (K-018): an AI is configured, but no material's protected copy was allowed to it */
  aiStatus: 'used' | 'not_configured' | 'failed' | 'limit_reached' | 'blocked_privacy';
  maskingVersion: string;
  masked: Partial<Record<string, number>>;
  /** K-018 (D10): per source class, PD status and the AI decision; no content */
  protection?: Array<{ sourceId: string; sourceClass: 'public' | 'private' | 'mixed'; pdStatus: 'clear' | 'findings' | 'blocked'; aiAllowed: boolean; reasons: string[] }>;
  /** K-018 (D11): exact street address sent to an external AI, or withheld */
  addressForAI?: 'exact' | 'withheld';
  sent: Array<{ sourceId: string; chars: number }>;
  notSent: Array<{ sourceId: string; reason: string }>;
}

/** One-page "What we learned" result. Stable contract for the future Field Notebook UI. */
export interface FreeOverview {
  /** v0.2 (K-017) = v0.1 + optional `ai` and `analysis`; readers of v0.1 ignore them. */
  schemaVersion: 'overview-v0.1' | 'overview-v0.2';
  ai?: AIFindings;
  analysis?: AnalysisRecord;
  generatedAt: string;
  generator: { provider: string; kind: 'deterministic' | 'ai'; version: string };
  identity: { title: string; propertyType: PropertyUnderstanding['propertyType']; subtype: string | null; location: string | null; status: ClaimStatus; citations: Citation[] };
  characteristics: OverviewStatement[];
  uncertain: OverviewStatement[];   // reported claims that need confirmation
  contradictions: Array<{ field: FieldName; text: string; claims: Array<{ value: string | number | boolean; sourceId: string; quote: string }> }>;
  missing: Array<{ field: FieldName; question: string }>;
  focusAreas: FocusArea[];
  nextActions: string[];
  sources: IntakeSourceRecord[];
  unsupportedInputs: Array<{ sourceId: string; kind: SourceKind; reason: string }>;
  disclaimer: string;
}

export interface AIAnalysisProvider {
  readonly name: string;
  readonly kind: 'deterministic' | 'ai';
  readonly version: string;
  analyze(sources: IntakeSourceInput[], opts?: { lang?: string }): Promise<{ records: IntakeSourceRecord[]; understanding: PropertyUnderstanding; findings?: AIFindings; model?: string }>;
}

/** The provider could not give a usable answer (network, HTTP, timeout, invalid output). Message has no content. */
export class AIAnalysisUnavailableError extends Error {}
