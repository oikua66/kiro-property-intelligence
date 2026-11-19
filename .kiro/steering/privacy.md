# Privacy Steering

Basis: `docs/architecture/v0.3/06_LEGAL_AND_PRIVACY.md` (APPROVED v0.3 rev1). 06 is an architecture specification, not legal advice and not reviewed by a lawyer.

- Each data category (06 §3) needs a documented purpose, legal basis, recipients/processors, retention and deletion before the feature that processes it ships. Not decided yet: data controller, legal bases, processor roles, DPA and transfers, retention periods, DPO/DPIA (06 §10). Decide with the owner before the component (Q8); never fill these in by guessing.
- Do not invent retention periods, legal entity details or a DPO obligation in code, UI texts or documents.
- Minimal registration fields. Required processing for the service is separate from optional consent; no "consent to everything".
- Original materials are private per owner and case (Original Vault); no public direct links; access only through authorized API or short presigned URLs after a server-side check.
- Do not log full documents, prompts, secrets or personal data; keep masking version and processing metadata only.
- Deletion of client materials must not delete records the law requires to keep (e.g. fiscal); keep them isolated.
- Legal texts (Terms, Privacy Policy, Cookie notice) are drafts until reviewed by a lawyer; label them so.
