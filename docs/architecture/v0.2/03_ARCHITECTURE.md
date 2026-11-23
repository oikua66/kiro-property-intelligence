# 03 — Target Architecture (Conceptual, Not Yet Deployed)

## System boundaries
```
Mobile/Desktop browser [EN,HE(RTL),RU,SR]
    -> Vercel Web/API boundary (case authorization, REST, orchestration)
        -> PostgreSQL / Neon: property, case, checklist, questions, translations,
           observations, evidence metadata, immutable versions, permissions
        -> OVHcloud S3: private originals, derived photos, documents, PDF outputs
        -> AI provider adapter: intake, suggestion, translation, assessment
    -> optional Contabo VPS/Coolify worker ONLY for async long-running tasks
```
Do not route regular uploads through J2IAM or the VPS without demonstrated need. J2IAM serves infrastructure agent authorization, not user file I/O.

## Existing code to preserve
- `modules/inspection-case/evidence/storage.ts`: `EvidenceStorage` port (`put/get/delete/exists`, `backend`).
- `modules/inspection-case/evidence/service.ts`: pending/stored state transitions, hash and compensation.
- `api/evidence.ts`: currently instantiates Vercel Blob when configured, otherwise 503.
- `api/inspect.ts`: mobile HTML renderer; `api/questions.ts`: seller question API.
- Neon development guarded endpoint/branch from previous Crew reports; no prod writes in integration testing.
- `M0` property record/normalization interfaces should be assessed for reuse, not arbitrarily changed.

## Incremental target modules
A. `IntakeService` accepts listing source(s) and preserves source labels, raw material pointers, parsing state and extraction uncertainty. The free overview is generated from evidence-backed normalized attributes. Handle fetch-blocked listing URLs gracefully with pasted text/screenshots.
B. `PropertyTypeClassifier` determines type/subtype, unknowns, building context; `ChecklistPlanner` selects relevant checks and conditions from M0 + extracted attributes, excluding house-only elements for apartments unless justified.
C. `InspectionCase` persists statuses, text, photos and session progress in any order. Original/photo variants are differentiated; current browser JPEG conversion is not a substitute for original preservation.
D. `QuestionSuggestionService` drafts context-specific questions; sellers' claims must never be promoted to verified findings. `TranslationProvider` is replaceable and server-side; report language/UI/seller language independent.
E. `AssessmentService` compiles a traceable findings graph: observation, reference/source, severity/criticality, limitation, recommended specialist type, uncertainty; no speculative diagnoses disguised as facts.
F. `ReportService` creates versioned HTML and exported PDF. Costs only when input and assumptions justify range; otherwise 'not estimable'.
G. Demo seeder prepares one house + one apartment, separate sessions per judge, resettable without revealing others' inputs.

## Conceptual data model
```
PropertyIdentity 1--* PropertySource
PropertyIdentity 1--* InspectionCase
InspectionCase 1--* VisitSession
VisitSession 1--* ChecklistItem
ChecklistItem 1--* Observation
Observation 1--* EvidenceAsset
InspectionCase 1--* SellerQuestion 1--* SellerAnswer
SellerQuestion/Answer 1--* TranslationRecord
InspectionCase 1--* ReportVersion 1--* ReportSection
InspectionCase 1--* DelegatedAccess [roadmap]
PropertyIdentity 1--* RedistributableReport [roadmap/permissioned]
SpecialistDirectory [roadmap]
```
This is a conceptual model; reconcile with real Neon schema before any migration. Use provenance + actor + timestamp + original language + consent/license as applicable.

## File storage decision
- OVHcloud endpoint `https://s3.eu-west-par.io.cloud.ovh.net/`, region `eu-west-par`, shared bucket `just2digi-infrastructure`; project-scoped keys e.g. `kiro-property-intelligence/<environment>/cases/<case-id>/...`.
- Use dedicated least-privilege credentials, not shared admin keys. Bucket and application object keys private; enforce authorization at API. Do not rely on ACL support alone.
- An adapter can translate existing internal keys into project namespaced keys, retaining legacy EvidenceStorage semantics.
- Persist checksums, MIME, size, uploader/session, storage key and lifecycle status in Neon.
- Design cleanup of abandoned pending uploads, orphans and obsolete derived files with dry-run/audit. Validate actual OVH S3 compatibility (HEAD/checksums/path-style) by a scoped integration test, not a general infrastructure retest.
- Current evidence key regex only supports JPEG/PNG/WebP. Documents/PDF/originals need *separate explicit contracts* and ingestion controls, not silent key-validation loosening.
- The current Vercel server upload limit ~4 MB and browser recompression must be addressed separately for original photos and larger documents. Evaluate short-lived presigned PUT only after token issuance, key boundary and content validation strategy is defined.

## Security and privacy
Case-specific tokens currently act as bearer access; plan invite revocation and role segmentation for representatives. Do not reuse admin token in browser after case creation. Server-side rate limits, upload limits, MIME/signature and malware checks for documents, audit trail, private URLs, retention and deletion policy. Hide whether a previously inspected property has a reusable report unless matching confidence, legal rights and disclosure policy permit it.

## Provider portability
Kiro Crew and CLI are **not runtime dependencies**. `TranslationProvider`, `EvidenceStorage`, and future `AIAnalysisProvider` have explicit adapters. Git, TS application, PostgreSQL, S3 remain portable. Vercel should not be hardwired into domain logic.
