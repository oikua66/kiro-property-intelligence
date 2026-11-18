# K-010 Design

```
GET /api/report?id=&format=html|pdf|json&lang=   (case token)
  ReportService.snapshot()  — read-only
    CaseRepository.getCase + getOverview (K-009 event)   QuestionRepository.list   EvidenceService.read (hash-checked)
    -> buildReportSnapshot()  -> ReportSnapshot (report-v0.1, snapshotId = sha256 of content)
  -> renderReportHtml(snapshot)  pure
  -> renderReportPdf(snapshot)   pure (pdfkit, DejaVu fonts from node_modules, dates from the snapshot)
```

## Mapping case data to sections
| Section | From |
|---|---|
| Observed on site | checklist items with status `attention` (+ note, photo count) |
| From documents | overview statements with status `confirmed` (register / cadastre extract) |
| Claimed | overview `uncertain` statements + latest seller answer per question |
| Reasoning | overview `inferred` statements + focus areas |
| Still unknown | critical not-checked items, contradictions, "couldn't check", missing facts, unanswered questions, other not-checked items |
| No issue seen | items with status `ok`, bounded "visual only, at the time of the visit" |
| Specialists / Next tests | fixed lookup by checklist element, only for elements with an issue or a critical gap |
| Sources | intake sources with extraction status + visit notes date |
| Appendices | full checklist, questions with translations, photos |

"Check first" = checklist codes named by the overview focus areas.

## Deviations from the Field Notebook design (justified)
1. Extra section "From documents" with its own mark (document outline): the design merges `confirmed` into "Observed", but a register extract is not a site observation.
2. Summary list after the disclaimer: plain counts and bounded statements as "preliminary conclusions" (required by K-010).
3. Fonts: the design's IBM Plex / Caveat files are not committed; HTML uses them if installed, else system fonts. PDF uses DejaVu Sans.
4. Character is a small original inline drawing (done / caution / empty), not the design package SVGs, so the uncommitted package stays untouched.
5. Version shows "Draft — not saved as a version" plus snapshot id, because report versions are not stored yet.
6. No sidebar or tab bar in the report; it is a standalone printable page.

## Proposal: report versions (NOT applied, needs owner approval)
```sql
create table if not exists public.report_versions (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.inspection_cases(id) on delete cascade,
  version integer not null,
  snapshot_id text not null,
  snapshot jsonb not null,            -- without photo bytes; photos referenced by evidence id + sha256
  lang text not null,
  created_at timestamptz not null default now(),
  unique (case_id, version)
);
```
Kept out of `infra/database/neon/` on purpose, because `neon:test-migrate` applies every file there.

## Runtime notes
- Dependencies: `pdfkit` (MIT) with `fontkit`, `linebreak`, `png-js`, `fflate`, `@noble/*` (MIT); `dejavu-fonts-ttf` (Bitstream Vera licence + public domain).
- pdfkit and the font package read files from `node_modules` at runtime: deploy with Vercel's standard file tracing (no single-file bundling).
- PDF embeds PNG and JPEG; WebP photos are shown in HTML and explained in the PDF.
- PDF is limited to English: RU/SR need tested templates; HE needs bidi shaping, which pdfkit does not do.
