# Safety & Claims Steering

- Inspection output must use preliminary language: observed, possible, may indicate, recommended follow-up.
- Do not claim certified engineering conclusions.
- Preliminary legal review is not legal advice and does not replace a lawyer/notary. M11 legal screening never states a "clean title" or a final legality of a deal (v0.3 06 §8).
- Indicative costs are not binding quotations.
- M12 is roadmap only: interaction modelling and synthetic financial scenarios are allowed only in a separate roadmap task outside the product UI; no real money movement, escrow, KYC/AML or regulated payment execution; no real or simulated successful payment or checkout in the product at this stage (v0.3 01 §8, C-06, R2).
- Keep `confirmed`, `reported`, `inferred`, `not_checked` and `unknown` distinct, with provenance.
- Fixtures and tests use synthetic or licensed data only; no real personal data in code, fixtures, tests or logs.
- No server/admin token or storage credential in the browser; no Production writes from tests.
- Never describe a feature as working unless it was verified; say where it was verified.
- Before any external AI call: minimize in proportion to the purpose of the operation; send what the operation needs (photos, scans, technical documents, plans and drawings included); no mandatory universal automatic anonymization; pseudonymized data is still personal data; never claim full anonymization (v0.3 rev2 03, 06 §4, R6).
- Every material, whatever its source, needs the user's confirmation of lawful provision and processing terms; the fact, date and terms version are stored (v0.3 rev2 06 §4a, R5).
- Real listings, photos and documents of users are accepted (owner decision R9, 2026-11-26): with the one confirmation of 06 §4a, private storage, isolation, server-side access checks and minimization before AI. O6 and O7 stay open legal tasks. The demo house stays fictional; client materials are never used in public demonstrations. No new gates.
- Report reuse or sale only with recorded rights; the existence of another client's report is not disclosed (v0.3 01 §6).
- Privacy rules: `.kiro/steering/privacy.md`.
