# K-010 Inspection Protocol & PDF Export — Requirements

Sources: architecture package v0.2 (2026-11-18) `01` step 8, `03` module F (ReportService), `05` Stage 2;
design package Field Notebook v0.1 (`docs/design/claude-v0.1/design/docs/HANDOFF.md` §3, §4 ReportSection, §5 Report).

## User story
As a buyer, after (or during) a visit I open one protocol for this property and download it as a PDF.
It shows what was seen, what was only claimed, what was reasoned, what is still unknown, and who should check next.

## Acceptance criteria (EARS)
1. THE SYSTEM SHALL build the protocol through `Inspection Case -> Report Snapshot -> HTML -> PDF`, with no AI or Kiro call at runtime.
2. THE snapshot SHALL contain property identity, sources with status, the K-009 overview, the checklist with statuses and notes, photos, seller questions, unknowns, contradictions, conclusions, date and case reference.
3. THE protocol SHALL order sections: Observed → (From documents) → Claimed → Reasoning → Still unknown → No issue seen → Specialists → Next tests → Sources, then appendices.
4. WHEN a "check first" item is not checked THE SYSTEM SHALL list it first under "Still unknown" with a critical mark.
5. Seller answers SHALL appear only as claims (`seller_claim`), never as observations; register facts SHALL be marked "Documented".
6. Every evidence kind SHALL be shown by shape and word, not by colour alone.
7. THE protocol SHALL NOT contain invented defects, measurements, diagnoses or repair prices, and SHALL state it is a preliminary digital assessment, not a certified engineering inspection.
8. Photos SHALL be embedded only after their SHA-256 matches the stored metadata; otherwise the protocol SHALL say the photo is not available. No storage key or URL SHALL appear.
9. All user and source text SHALL be HTML-escaped; the HTML response SHALL carry a CSP that blocks scripts.
10. THE PDF SHALL be a real multi-page PDF generated offline; the same snapshot SHALL give identical HTML and identical PDF bytes.
11. Report generation SHALL be read-only (no writes to observations, evidence or questions) and need no migration.
12. THE report SHALL be readable only with the server token or the case's own token.
13. English SHALL be complete and tested; RU/SR/HE SHALL have a localization boundary (headings, `lang`/`dir`, RTL CSS) and SHALL NOT be claimed complete.
