// Inspection Case v0.1 — minimal entity schemas. Server-side only.
// All outputs are preliminary observations, not certified engineering or legal conclusions.
import type { PropertyRecord } from '../storage/types';
import type { FreeOverview } from '../property-intake/types';
import type { IntakeResult } from '../property-intake/service';

export type Lang = 'ru' | 'sr' | 'en' | 'he'; // 'he' stored after migration 20261120000000_hebrew_lang_v0_1
export type CaseStatus = 'open' | 'in_inspection' | 'reported' | 'closed';
export type SessionStatus = 'active' | 'completed' | 'abandoned';
export type ChecklistStatus = 'not_checked' | 'ok' | 'attention' | 'not_applicable';
export type TextLang = Lang;
export type I18n = Record<TextLang, string>;
export type ChecklistBasis = 'claimed' | 'unknown' | 'general';

export interface PropertyProfile {
  country: string;
  region?: string;
  city?: string;
  address?: string;
  type: 'house' | 'apartment' | 'other';
  floors: number;
  area_m2: number;
  plot_m2?: number;
  year_built_claimed?: number;
  rooms?: number;
  heating?: string;
  roof_type?: string;
  foundation_type?: string;
  water_supply?: string;
  sewage?: string;
  electricity?: string;
  notes?: string;
  // K-009 optional facts (absent = unknown; never assumed from the property type)
  subtype?: string;
  building_floors?: number;   // apartments: floors of the whole building
  unit_floor?: number;        // apartments: floor of the unit (0 = ground floor)
  has_elevator?: boolean;
  has_balcony?: boolean;
  has_basement?: boolean;
  has_attic?: boolean;
}

export interface InspectionCase {
  id: string;
  propertyId: string; // public.properties.id (M3); the M0 record lives there
  status: CaseStatus;
  lang: Lang;
  profile: PropertyProfile;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface InspectionSession {
  id: string;
  caseId: string;
  status: SessionStatus;
  lang: Lang;
  startedAt: string;
  endedAt: string | null;
}

export interface CaseChecklistItem {
  id: string;
  caseId: string;
  sessionId: string;
  code: string;
  section: string;
  title: string;
  guidance: string;
  element: string;
  titleI18n: I18n;
  guidanceI18n: I18n;
  basis: ChecklistBasis;
  sourceRule: string;
  status: ChecklistStatus;
  comment: string;
  updatedAt: string;
}

export interface CaseEvent {
  id: string;
  caseId: string;
  eventType: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

// Structure only for later tasks (photos, AI, documents). No behaviour in K-003.
export interface InspectionEvidence {
  id: string; caseId: string; itemId: string | null; kind: 'photo' | 'document' | 'audio';
  mimeType: string | null; sizeBytes: number | null; sha256: string | null; capturedAt: string; status: 'pending' | 'stored' | 'deleted';
} // storage keys are internal and never returned to clients
export interface VisualObservation { id: string; caseId: string; evidenceId: string; observationText: string; confidence: number | null; aiGenerated: boolean; reviewedByUser: boolean; }
export interface SellerQuestion { id: string; caseId: string; questionText: string; lang: Lang; }
export interface SellerAnswer { id: string; caseId: string; questionId: string; answerText: string; source: 'typed' | 'voice' | 'document'; }
export interface RenovationEstimate { id: string; caseId: string; scope: string; quantity: number | null; unit: string | null; assumptions: unknown[]; label: 'indicative'; }
export interface CapturedDocument { id: string; caseId: string; evidenceId: string | null; docType: string; pages: number | null; }
export interface ExpertReviewPackage { id: string; caseId: string; targetExpert: string | null; contents: Record<string, unknown>; }
export interface InspectionReport { id: string; caseId: string; snapshotId: string | null; htmlStorageKey: string | null; pdfStorageKey: string | null; disclaimerVersion: string; }

export interface CaseAggregate {
  case: InspectionCase;
  propertyRecord: PropertyRecord | null;
  sessions: InspectionSession[];
  checklist: CaseChecklistItem[];
  evidence: InspectionEvidence[];
  events: CaseEvent[];
}

export type CreatedCase = CaseAggregate & { accessToken: string };

export interface NewChecklistItem {
  code: string;
  section: string;
  title: string;
  guidance?: string;
  sourceRule?: string;
}

export interface CaseRepository {
  /** intake (K-009): sources, provenance and the free overview are stored with the case in the same transaction. */
  createCase(input: { profile: PropertyProfile; lang?: Lang; intake?: IntakeResult }, owner?: { portfolioId: string }): Promise<CreatedCase>;
  /**
   * Public demo creation (K-012b): same as createCase from intake, but inside one transaction it takes a lock,
   * counts recent demo cases (globally and for this client key) and refuses with RateLimitError over the limits.
   */
  createDemoCase(input: { profile: PropertyProfile; lang?: Lang; intake: IntakeResult; fixture: string; clientKey: string; limits: DemoLimits }): Promise<CreatedCase>;
  /** Latest free overview of the case, or null when the case was created without intake. */
  getOverview(caseId: string): Promise<FreeOverview | null>;
  /** K-017: store a newer overview after a re-analysis (append-only). */
  appendOverview(caseId: string, overview: FreeOverview): Promise<void>;
  appendEvent(caseId: string, type: 'report.ai_draft' | 'materials.confirmed' | 'analysis.talk' | 'analysis.clarified' | 'specialist.finding' | 'specialist.requested' | 'specialist.failed' | 'specialist.data' | 'handoff.issued' | 'handoff.used' | 'free.review' | 'translation.cached', payload: Record<string, unknown>): Promise<void>;
  /** K-020 open access: guest research (no portfolio, own access token) under the same lock and limits as the demo. */
  createGuestCase?(input: { profile: PropertyProfile; lang?: Lang; intake: IntakeResult; clientKey: string; limits: DemoLimits }): Promise<CreatedCase>;
  /** K-020: guest cases created in the window, by this client key and in total. */
  guestCaseCounts?(clientKey: string, windowMs: number): Promise<{ mine: number; total: number }>;
  /** K-020: number of events of one type in a case (guest per-case limits). */
  countEvents?(caseId: string, type: string): Promise<number>;
  /** K-023: events of one type across cases since a moment (global limit of specialist runs). */
  countEventsSince?(type: string, since: Date): Promise<number>;
  /** True if `token` is the access token of this case. */
  verifyAccess(caseId: string, token: string): Promise<boolean>;
  caseIdOf(ref: { sessionId?: string; itemId?: string; evidenceId?: string }): Promise<string | null>;
  getCase(caseId: string): Promise<CaseAggregate | null>;
  updateProfile(caseId: string, patch: Partial<PropertyProfile>, expectedVersion?: number): Promise<CaseAggregate>;
  startSession(caseId: string, lang?: Lang): Promise<InspectionSession>;
  seedChecklist(sessionId: string): Promise<CaseChecklistItem[]>;
  addChecklistItem(sessionId: string, item: NewChecklistItem): Promise<CaseChecklistItem>;
  updateChecklistItem(itemId: string, patch: { status?: ChecklistStatus; comment?: string }): Promise<CaseChecklistItem>;
}

export interface DemoLimits { perClient: number; global: number; windowMs: number }
export class RateLimitError extends Error {}
export class ValidationError extends Error {}
export class NotFoundError extends Error {}
export class ConflictError extends Error {}
export class PayloadTooLargeError extends Error {}
export class UnsupportedMediaError extends Error {}
export class StorageUnavailableError extends Error {}
