# 05 — Execution Stages and Acceptance

## Stage 0 — Baseline and compliance (before code changes)
Read branch and local HEAD; reconcile local `ee623ea` with remote `dffb458`. Audit full repo history for pre-Oct-30 code provenance and secret exposure in *entire git history*, audit owned assets/licenses, `.kiro`, README and current env separation. Never publish repository before owner approval. Create issue/roadmap only if owner authorizes.

## Stage 1 — Design and workflow approval
Claude presents 2–3 visual directions; owner selects character and layout. Master maps approved screens to current endpoints and missing domain services; annotate which states truly work. No repo edits until checkpoint approved.

## Stage 2 — One actual end-to-end demo (apartment)
Fixture with original licensed/synthetic listing. Real normalized profile -> free overview -> typed adaptive checklist -> persisted observation & photo through OVH S3 -> seller question/translation (mock only if clearly labeled or AI with controlled credentials) -> report HTML + PDF. Different user sessions must not see each other's records.

## Stage 3 — Second demo (house), polish and accessibility
Same pipeline, different checklist derived from different property facts. Validate EN/RU/SR/HE, RTL, mobile phone camera, error/retry, upload/delete, resume and accessibility. If full Hebrew/voice/cost cannot be completed reliably, disclose and downgrade scope rather than fake.

## Stage 4 — Submission and security readiness
Add detectable license, README install steps, `.kiro` work evidence, public demo, test credentials if required, English Devpost narrative and <3 min YouTube, full permissions audit, final test run, owner approval for repository visibility changes and deployment. Maintain free judge access through Jan 29 2027.

## Stage 5 — Roadmap (not implemented for hackathon)
Delegated inspection invite flow, real commercial checkout, property matching and redistributable reports, B2B agency accounts, expert directory, extended AI document analysis, advanced cost estimation and ongoing updates.

## Acceptance checklist
**Functional:** distinct apartment/house checklists; free one-page synthesis with citations; mobile edits persist across refresh; photo private and recoverable; self-contained case; no accidental sharing; seller question retains originals and claimed status; one versioned inspection protocol and downloadable PDF; clear unknown/critical distinctions.

**Security:** no admin S3 keys in browser, no production Neon writes in test, private S3 access, user/session data separation, file type/size checks, safe deletion, no leaks in Git history/logs.

**Submission:** public repo+license+`.kiro`+instructions, public YouTube video below 3 minutes, accurate Kiro write-up, English submission, free demo through judging end; prior code disclosed.

## Owner approvals required
- Repo visibility and choice of open-source license.
- Granting S3 IAM identities, altering secrets, production environment or domain.
- Neon migrations and live development writes beyond previously authorized boundaries.
- Pushing changes and deploying demo/production.

## No unnecessary work
Do not re-audit already-tested OVH general CRUD, VPS Ubuntu, HTTPS or Coolify. Only test the actual application's scoped S3 integration and workflow. No real payments. No new database or VPS deployment unless a measured need is demonstrated.
