# K-014 Requirements — v0.3 reconciliation, approval candidate (documents only)

## Context
K-013 placed the owner package v0.3 (rev0) as PROPOSED and found 10 gaps (G-01…G-10) and 12 contradictions (C-01…C-12). K-014 prepares a reconciled revision (rev1) for one owner decision. v0.2 stays in force.

## Basis labels used in every change
- `[V02 §]` — approved v0.2 text.
- `[OWN rev0 §]` — owner proposal in v0.3 rev0.
- `[MST K-014 C-xx]` — MASTER decision from the K-014 task text; a proposed basis, not an approval.
- `[REPO]` — rule in force in the repository (README, steering, code, build-log).
- `[FACT]` — observed state of code or git.

## Requirements (EARS)
1. THE owner rev0 text SHALL be kept unchanged with hashes; rev1 SHALL be a separate editable copy, every file marked `PROPOSED`.
2. FOR each gap G-01…G-10, rev1 SHALL keep the original meaning and implementation status; temporary technical limits SHALL NOT become business rules; roadmap items SHALL NOT become hackathon scope.
3. FOR each contradiction C-01…C-12, rev1 SHALL contain the wording from the MASTER decision with its basis, or the item SHALL stay open for the owner.
4. rev1 SHALL separate target functionality from the mandatory hackathon release, and list what the owner must confirm.
5. `06_LEGAL_AND_PRIVACY.md` SHALL keep platform Legal & Compliance and M11 Preliminary Legal Review as two directions and SHALL cover: operator, legal bases, registration/portfolio separation, minimization before AI, processor roles, DPA and transfers, retention and deletion, user rights, incidents, fiscal documents, commercial report use — without invented details, retention periods or DPO obligation, and without claiming legal review.
6. rev1 SHALL describe separately Buyer Property Discovery, Agency Portal, Reusable Property Intelligence and the specialist roadmap; market search and search of inspected objects SHALL NOT be mixed.
7. rev1 SHALL contain one glossary (User, Account, Organization, Client Portfolio, Property, Inspection Case, Evidence, Report, Redistributable Report, AI Analysis, Legal Screening) and a M0–M12 map to current services and future functions.
8. Only `docs/architecture/uml/proposed-v0.3/` diagrams SHALL change; planned items SHALL NOT be drawn as implemented; baseline diagrams and the v0.2 archive SHALL NOT change.
9. Evidence SHALL be saved in `.kiro/evidence/runs/K-014/` (actions, agents, documents, checks, changes, SHA); earlier history SHALL NOT be rewritten; missing proof SHALL be marked `EVIDENCE INCOMPLETE`.
10. Checks SHALL cover: traceability completeness (every 09 ID, G and C item has a status), links, status consistency, `npm run docs:uml`, `npm test`; checks not run SHALL be listed.
11. No application code, Neon, OVH S3, Vercel, migrations, push, deploy, branches or PRs; no self-approval of v0.3.
