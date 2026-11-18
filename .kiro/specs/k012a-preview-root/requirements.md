# K-012a Vercel Preview UI & S3 Runtime Smoke — Requirements

## Story
As a tester, I open the Preview root URL and get the existing Your Little Engineer page, working against the real API.

## Acceptance criteria (EARS)
1. WHEN `/` is requested on Vercel THE SYSTEM SHALL serve the existing page from `api/inspect.ts` (no new frontend, no static demo).
2. THE page SHALL call only same-origin `/api/case`, `/api/evidence`, `/api/questions`, `/api/report`, and SHALL contain no secrets.
3. THE local dev server SHALL keep serving `/` unchanged.
4. WITH the Preview S3 variables (`EVIDENCE_STORAGE=ovh-s3`, OVH endpoint/region/bucket, `S3_PREFIX=kiro-property-intelligence/`, `S3_ENVIRONMENT=development`, `S3_FORCE_PATH_STYLE=false`) THE evidence API SHALL initialize the OVH adapter without configuration errors (verified offline with placeholder values; no real S3 call).
5. THE report function SHALL ship the PDF runtime files (pdfkit font metrics, DejaVu fonts).
6. No secret, environment value or deployment is changed by this task.
