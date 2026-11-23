// K-010 Inspection Protocol — report snapshot contract.
// A snapshot is built once from real Inspection Case data and then rendered to HTML and PDF without any other input,
// so the same snapshot always gives the same output. Nothing here is a certified engineering or legal conclusion.

export type ReportLang = 'en' | 'ru' | 'sr' | 'he';

/** Evidence kinds of the Field Notebook design, plus "documented" for register/cadastre facts. */
export type EntryKind =
  | 'observed'       // seen at the visit (checklist status "issue seen")
  | 'documented'     // from an official record supplied by the buyer (register extract)
  | 'claimed'        // listing, agent or seller statement
  | 'inferred'       // reasoning from other facts, not seen
  | 'unknown'        // missing or contradictory information
  | 'not_checked'    // checklist item not checked yet
  | 'couldnt_check'  // checklist item marked "not applicable / no access"
  | 'no_issue';      // checked, nothing seen (visual only, at the time of the visit)

export interface ReportEntry {
  kind: EntryKind;
  critical: boolean;        // "check first": named by the overview focus areas
  title: string;
  detail?: string;
  source?: string;          // short source reference (e.g. "listing", "seller answer", "visit")
  photos?: number;
  lang?: string;            // when the text is in another language than the report
}

export interface ReportChecklistRow {
  code: string;
  element: string;
  elementLabel: string;
  title: string;
  status: 'not_checked' | 'ok' | 'attention' | 'not_applicable';
  comment: string;
  critical: boolean;
  basis: string;
  photoIds: string[];
}

export interface ReportQuestionRow {
  id: string;
  text: string;
  lang: string;
  status: 'open' | 'answered' | 'no_answer';
  itemTitle: string | null;
  answer: { text: string; lang: string; verification: 'seller_claim' } | null;
  translation: { text: string; lang: string; origin: string } | null;
  answerTranslation: { text: string; lang: string; origin: string } | null;
}

export interface ReportPhoto {
  id: string;
  index: number;            // "Photo n"
  itemCode: string | null;
  itemTitle: string | null;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  capturedAt: string;
  available: boolean;
  reason?: string;          // why the image is not shown (never a storage URL)
  data?: string;            // base64 of the stored bytes, only when available and verified
}

export interface ReportSnapshot {
  schemaVersion: 'report-v0.1';
  snapshotId: string;       // sha-256 (first 12 hex) of the snapshot content
  generatedAt: string;
  lang: ReportLang;
  dir: 'ltr' | 'rtl';
  version: { number: number | null; label: string };  // no stored report versions yet: number = null
  caseRef: { caseId: string; shortRef: string; createdAt: string; profileVersion: number };
  property: { kicker: string; title: string; subtype: string | null; facts: Array<{ label: string; value: string }> };
  overviewAvailable: boolean;
  generator: { provider: string; kind: string } | null;
  summary: {
    checked: number; total: number; issues: number; criticalOpen: number; noIssue: number; couldntCheck: number;
    contradictions: number; openQuestions: number; photos: number; lines: string[];
  };
  sections: {
    observed: ReportEntry[];
    documented: ReportEntry[];
    claimed: ReportEntry[];
    reasoning: ReportEntry[];
    unknown: ReportEntry[];
    noIssue: ReportEntry[];
    specialists: string[];
    nextTests: string[];
    sources: ReportEntry[];
  };
  /** K-018 function C: newest AI preliminary report of the case (case event report.ai_draft), or null */
  aiDraft?: import('./ai-draft').AIReportDraft | null;
  checklist: ReportChecklistRow[];
  questions: ReportQuestionRow[];
  photos: ReportPhoto[];
}
