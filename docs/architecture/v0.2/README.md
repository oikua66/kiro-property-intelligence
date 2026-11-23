# Your Little Engineer — Architecture & Design Handoff
Version 0.2 — 18 November 2026
Status: APPROVED WORKING BASELINE for design and implementation planning; no repository changes performed.

## Read order
1. `01_PRODUCT_AND_SCOPE.md`
2. `02_HACKATHON_COMPLIANCE.md`
3. `03_ARCHITECTURE.md`
4. `04_DESIGN_BRIEF_FOR_CLAUDE.md`
5. `05_EXECUTION_AND_ACCEPTANCE.md`

## Hard constraints
- Keep application independent from Kiro runtime. Kiro is a development tool, not an application dependency.
- No real payments, checkout, simulated successful payment or paywall for the hackathon.
- One or two licensed/synthetic demo properties; a *real* editable, persisted workflow.
- Reuse current TypeScript application, Neon PostgreSQL and EvidenceStorage; introduce OVHcloud S3 adapter, not Vercel Blob.
- No migrations, pushes, visibility changes, secret changes or deployments without explicit owner approval.
- Distinguish `confirmed`, `reported`, `inferred`, `not_checked`, `unknown` and evidence/provenance.
- No certified engineering or legal conclusions. Avoid fabricated inspection findings and exact cost certainty.

## Verified snapshot
GitHub repo `oikua66/kiro-property-intelligence` currently PRIVATE, default `main`, working branch `feat/k-002-neon`. Branch includes K-006a through commit `dffb458`. K-006b `ee623ea` reported local only, not found on remote. `.kiro/specs/m5-field-inspection/design.md` exists. Root `LICENSE` missing. `README.md` contains old P0 workflow and broad M0-M12 plan. `api/evidence.ts` still selects Vercel Blob. No claims here that these items are deployed or functional end-to-end beyond the given evidence. 

## Source-of-truth priorities
Current concept from owner > existing non-destructive code contracts > archived technical plans. Hackathon official rules determine eligibility and submission artifacts. Actual repository contents determine what is implemented, and should be reconciled before modifying.
