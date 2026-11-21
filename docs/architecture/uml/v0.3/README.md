# Target UML — architecture v0.3 rev2 (APPROVED; rev1 diagrams updated for rev2: Production instead of a judging environment)

Activated in K-015 (2026-11-19) from the K-014 drafts in [../proposed-v0.3/](../proposed-v0.3/README.md), which stay as history.
These diagrams show the **approved target**. What exists today is marked by its real stereotype; everything else is `<<planned>>` or `<<roadmap>>`. The implemented state of the code is in [../README.md](../README.md) (drift-checked against the code).

| Diagram | Covers |
|---|---|
| [domain-v0.3.puml](domain-v0.3.puml) | User, Account, Client Portfolio, Organization/Agency, Property (shared identity, Q4), Inspection Case, Evidence, Report, Redistributable Report, access rights, personal data processing, M11, M12 |
| [component-v0.3.puml](component-v0.3.puml) | authorization, portfolio, ingestion, privacy processing, AI Analysis, three searches, Reusable Property Intelligence, abuse protection, two deployments |
| [sequence-v0.3-account-to-report.puml](sequence-v0.3-account-to-report.puml) | sign-in → portfolio → materials → privacy → AI → report |
| [sequence-v0.3-search-and-reuse.puml](sequence-v0.3-search-and-reuse.puml) | buyer market search, private portfolio search, agency search of permitted reports |
| [state-v0.3-access-and-reuse.puml](state-v0.3-access-and-reuse.puml) | account lifecycle and deletion, delegated access, redistributable report |

Stereotypes used: `implemented`, `partial`, `untested_live`, `legacy`, `planned`, `roadmap` (meanings in [../README.md](../README.md)).
Rule: when a planned part is built, change its stereotype here and add it to the implemented-state diagrams in the same task.
Checks: `npm run docs:uml` (`checkProposedUml` covers `proposed-*` with a PROPOSED header and `v0.3` with an APPROVED header).
