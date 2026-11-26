# Privacy Steering

Basis: `docs/architecture/v0.3/06_LEGAL_AND_PRIVACY.md` (APPROVED v0.3 rev2). 06 is an architecture specification, not legal advice and not reviewed by a lawyer.

- Each data category (06 §3) needs a documented purpose, legal basis, recipients/processors, retention and deletion before the feature that processes it ships. Not decided yet: data controller, legal bases, processor roles, DPA and transfers, retention periods, DPO/DPIA (06 §10). Decide with the owner before the component (Q8); never fill these in by guessing.
- Do not invent retention periods, legal entity details or a DPO obligation in code, UI texts or documents.
- Minimal registration fields. Required processing for the service is separate from optional consent; no "consent to everything".
- Original materials are private per owner and case (Original Vault); no public direct links; access only through authorized API or short presigned URLs after a server-side check.
- Do not log full documents, prompts, secrets or personal data; keep processing version and metadata only.
- Data minimization is proportional to the purpose of each operation; there is no mandatory universal automatic anonymization and no general ban on sending photos or documents to the AI provider (v0.3 rev2 06 §4, R6). The AI provider is a processor: DPA and processing region are checked before it is enabled (06 §4, O4, O6).
- One confirmation flow for every material: the user confirms lawful provision and the processing terms; store the fact, date and terms version (06 §4a, R5). It does not replace legal bases and is not "consent to everything".
- O6 (controller, regions, DPA, retention) and O7 (retention and deletion of reports and financial records) are OPEN legal-preparation tasks; they are not a condition for accepting real materials (owner decision R9, 2026-11-26, changes R7). Never mark them done.
- Deletion of client materials must not delete records the law requires to keep (e.g. fiscal); keep them isolated.
- Legal texts (Terms, Privacy Policy, Cookie notice) are drafts until reviewed by a lawyer; label them so.
