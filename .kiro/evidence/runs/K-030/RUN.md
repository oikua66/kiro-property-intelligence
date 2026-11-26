# K-030 run note (agent-written note, no session export)

Executor: Kiro Crew agent (single session). Base SHA 5b4d2ce. Code commits f8b7df9, a7d5059 (main, local; push is the owner's step).

## Changes
- Link import: the result is shown at once (link, listing description, photo gallery with remove, the engineer's question,
  «Add materials» / «Study the property»). Gallery photos are taken from links to image files (cause of one photo on
  scepanovicnekretnine.rs: no JSON-LD, one og:image, the gallery is `<a data-lightbox href=*.jpg>`); limits unchanged (6 photos, robots.txt, no bypass).
- No exact-address box (exact address is never sent to the AI), no terms id on screen, no confirmation for materials read
  from a public listing link (server: `origin: 'link'`); the user's own uploads keep the one 06 §4a confirmation.
- Language switch: existing results are translated for display (`POST /api/report?action=translate`), cached as case event
  `translation.cached`; only texts stored in the case are translated; no re-analysis, no Kiro agent run, no calculation.
  Specialist forms and limits follow the screen language (`&lang=`). HTML/PDF report: all case texts in the report language.

## Tests
- `env -i … npm test` with PGLite (offline / pg-mem / PGLite): EXIT 0. New: tests/modules/report/translate.test.ts; updated
  account/ui, materials/ui, materials/fictional-only, own-materials e2e (the AI draft section is in the long protocol, `full=1`).

## Production checks (real Chrome, phone size, https://kiro-property-intelligence.vercel.app, release kiro-property-intelligence-4xxhixwal = a7d5059, status Ready)
- Import scepanovicnekretnine.rs listing 43703: panel in view, 6 photos, no checkbox, no terms id; one photo removed -> 5.
- «Study the property» -> card -> «Analyse» -> talk; specialists moisture and energy done (real Kiro Runtime).
- EN -> RU: talk, specialist reasons, conclusions, recommendations and card fully Russian (0 Latin words outside originals).
  Case events before/after: specialist.requested 1 -> 1, specialist.finding 2 -> 2, analysis.talk 1 -> 1 (nothing rerun).
- SR Latin, SR Cyrillic: 0 English function words left; HE: translated, dir=rtl. Plan and questions in RU.
- HTML and PDF in RU/SR/HE/EN from the same case: all labels and values translated; PDF pages rendered to PNG and checked
  (Cyrillic, č/ć/ž/š/đ, Hebrew RTL).
- Demo house (RU) opens with its card.
Test cases: f46eca28-908e-465b-8421-11c02557781d, 2ff41c82-853b-448a-a6e1-27a7624a5e7b (public listing, no personal data).
