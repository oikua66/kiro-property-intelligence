# K-012a Design

## Cause of the root 404
The repository has no `vercel.json`, no `public/` and no `index.html`. Vercel deploys only `api/*.ts` as functions, so `/` has nothing to serve and returns `404 NOT_FOUND`. The page exists only at `/api/inspect`; the local dev server maps `/` itself.

## Change
`vercel.json`:
- `rewrites: [{ "source": "/", "destination": "/api/inspect" }]` — the URL stays `/`; the page's relative `fetch('/api/...')` calls work unchanged.
- `functions["api/report.ts"].includeFiles` = `node_modules/{pdfkit/js/data,dejavu-fonts-ttf/ttf}/**` — pdfkit and the fonts are read from disk at runtime; this makes sure file tracing ships them (risk recorded in INTEGRATION_READINESS #6).

No code change in `api/`, `modules/` or `scripts/dev-server.ts`. No environment values in `vercel.json`.

## Rejected
- Static `public/index.html`: would duplicate the server-rendered page and drift from `renderInspectionPage()`.
- Redirect `/` → `/api/inspect`: works, but shows the API path in the address bar and costs a round trip.

## Tests
`tests/modules/preview/root.test.ts`: rewrite target exists, includeFiles exist, root smoke (200, title, relative API calls, no secrets/external URLs, CSP, 405 on POST), Preview S3 config initializes `S3EvidenceStorage` with placeholder values and fails closed without the secret.

## UML impact
| Diagram | Impact | Reason |
|---|---|---|
| component | updated | `/api/inspect` now also serves `/` via `vercel.json` rewrite |
| domain | none | no table or value contract change |
| sequence-intake-to-report | none | same calls after the page loads |
| state-case | none | no status change |
| state-evidence | none | adapter unchanged |
