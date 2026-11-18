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

/** One-page "What we learned" result. Stable contract for the future Field Notebook UI. */
export interface FreeOverview {
  schemaVersion: 'overview-v0.1';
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
  analyze(sources: IntakeSourceInput[]): Promise<{ records: IntakeSourceRecord[]; understanding: PropertyUnderstanding }>;
}
