# K-009 Property Intake & Free Overview — Requirements

Source: approved architecture package v0.2 (2026-11-18), `01_PRODUCT_AND_SCOPE.md` steps 2–4 and 6, `03_ARCHITECTURE.md` modules A and B.

## User story
As a buyer, I give the app what I have about one property (listing text, agent fields, a register extract, the seller's message).
I get a one-page **What we learned** and a property-specific **What to look at**, and I can start the inspection from it.

## Acceptance criteria (EARS)
1. WHEN sources are submitted THE SYSTEM SHALL keep every source verbatim with its kind, label, language, reference and extraction status.
2. WHEN a source is a URL or a document THE SYSTEM SHALL mark it `unsupported` and list it in the overview, and SHALL NOT claim it was processed.
3. THE SYSTEM SHALL label every value `confirmed`, `reported`, `inferred` or `unknown`; listing and seller text SHALL only produce `reported`.
4. WHEN sources disagree THE SYSTEM SHALL keep both claims as a contradiction; without a confirmed record the field SHALL be `unknown`.
5. WHEN the type cannot be established THE SYSTEM SHALL return `unknown` and SHALL NOT create an inspection case (HTTP 422 with the overview).
6. THE overview SHALL cite the source of every factual statement and SHALL NOT contain repair costs, diagnoses or invented findings.
7. Apartment and house inputs SHALL produce materially different focus areas and checklists, driven by the reported facts (no feature assumed from the type).
8. THE result SHALL be stored with the Inspection Case in one transaction (M0 record, M3 sources and conflicts, `intake.analyzed` event), without a new migration.
9. THE overview SHALL be readable only with the server token or the case's own access token.
10. THE analysis SHALL sit behind `AIAnalysisProvider`; the deterministic provider SHALL identify itself as deterministic.
