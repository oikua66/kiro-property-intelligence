# UML drafts for architecture v0.3 — PROPOSED

Rev1 (K-014): names follow the glossary in `docs/architecture/v0.3-proposed/10_GLOSSARY_AND_MODULE_MAP.md` (User, Account, Organization, Client Portfolio, Property, Inspection Case, Evidence, Report, Redistributable Report, AI Analysis, Legal Screening); added Reusable Property Intelligence, research request, M12, abuse protection (K-012b code, dev/Preview values).

Not approved, not the implemented baseline. The implemented baseline is [../README.md](../README.md).
Everything new is `<<planned>>` or `<<roadmap>>`. Existing parts keep their real stereotype (`implemented`, `partial`, `untested_live`, `legacy`).

| Draft | Covers (task K-013 §5) |
|---|---|
| [domain-v0.3.puml](domain-v0.3.puml) | user and registration, client portfolio, organization and agency, property and inspection, access rights, personal data processing, report reuse, M11, specialists |
| [component-v0.3.puml](component-v0.3.puml) | auth/authorization, portfolio, ingestion, privacy processing, real AI, three searches, rights service, two deployments |
| [sequence-v0.3-account-to-report.puml](sequence-v0.3-account-to-report.puml) | sign-in → portfolio → materials → privacy → AI → report |
| [sequence-v0.3-search-and-reuse.puml](sequence-v0.3-search-and-reuse.puml) | buyer market search, private portfolio search, agency search of permitted reports |
| [state-v0.3-access-and-reuse.puml](state-v0.3-access-and-reuse.puml) | account lifecycle and deletion, delegated access, redistributable report |

Checks (`npm run docs:uml`, `checkProposedUml`): structural lint; the first lines say `PROPOSED`; every class/component/database/storage/cloud has a stereotype; named `/api/*` and `modules/*` exist; an `<<implemented>>` class names only real tables in its `existing:` line.
On approval: move accepted parts into the baseline diagrams only when code exists; until then they stay here.
