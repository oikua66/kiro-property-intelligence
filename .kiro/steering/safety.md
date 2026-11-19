# Safety & Claims Steering

- Inspection output must use preliminary language: observed, possible, may indicate, recommended follow-up.
- Do not claim certified engineering conclusions.
- Preliminary legal review is not legal advice and does not replace a lawyer/notary. M11 legal screening never states a "clean title" or a final legality of a deal (v0.3 06 §8).
- Indicative costs are not binding quotations.
- M12 is roadmap only: interaction modelling and synthetic financial scenarios are allowed only in a separate roadmap task outside the contest UI; no real money movement, escrow, KYC/AML or regulated payment execution; no real or simulated successful payment or checkout in the contest build (v0.3 01 §8, C-06).
- Keep `confirmed`, `reported`, `inferred`, `not_checked` and `unknown` distinct, with provenance.
- Fixtures and tests use synthetic or licensed data only; no real personal data in code, fixtures, tests or logs.
- No server/admin token or storage credential in the browser; no Production writes from tests.
- Never describe a feature as working unless it was verified; say where it was verified.
- Before any external AI call: minimize and pseudonymize; never send full originals; pseudonymized data is still personal data; never claim full anonymization (v0.3 06 §4).
- No real client documents before the privacy gate is in place: isolation, notice, retention, deletion (v0.3 06 §9, E11).
- Report reuse or sale only with recorded rights; the existence of another client's report is not disclosed (v0.3 01 §6).
- Privacy rules: `.kiro/steering/privacy.md`.
