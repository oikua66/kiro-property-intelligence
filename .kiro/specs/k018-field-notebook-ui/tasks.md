# K-018 Tasks

- [x] 1. Gate and design package review
  - Evidence required: gate table. Verified by: `design.md`
- [x] 2. Field Notebook CSS, character, tabs, evidence marks, report tab, fonts, CSP
  - Evidence required: page diff, tests. Verified by: `npm test`
- [x] 3. Pipeline rule: published version, View link, owner acceptance
  - Evidence required: pipeline/steering diff. Verified by: `tests/docs/architecture-package.test.ts`
- [x] 4. Mobile screenshots of key screens (390 px)
  - Evidence required: PNG files. Verified by: `.kiro/evidence/runs/K-018/`
- [x] 5. Checks: docs:uml, tsc, npm test, esbuild
  - Evidence required: counts, exit codes. Verified by: `RUN.md`
- [x] 6. Local commit, Preview deployment, verification on the published app
  - Evidence required: SHA, deployment ID, URL, results. Verified by: `RUN.md`
- [ ] 7. Owner acceptance
  - Evidence required: owner confirmation. Verified by: owner

## Rework 1 (MASTER: REWORK REQUIRED — Hebrew)
- [x] 8. Gate re-run; architecture + design conformity matrices
  - Evidence required: tables. Verified by: `design.md` (Rework 1)
- [x] 9. Hebrew UI (dictionaries, switch, `dir`, server language fallback), RTL CSS, Hebrew font
  - Evidence required: page diff, tests. Verified by: `tests/modules/report/hebrew-rtl.test.ts`
- [x] 10. Checklist, phrases, overview display localization (HE/RU/SR), errors
  - Evidence required: tests. Verified by: `tests/modules/report/hebrew-rtl.test.ts`, `npm test`
- [x] 11. Report: complete RU/SR/HE strings; HE PDF (bidi, RTL layout)
  - Evidence required: tests, PDF pages. Verified by: `tests/modules/report/hebrew-rtl.test.ts`, `screens/he-pdf-he-p*.png`
- [x] 12. Other HANDOFF gaps fixed (list in `design.md`)
  - Evidence required: tests, screenshots. Verified by: `tests/modules/report/hebrew-rtl.test.ts`, `screens/he-*`
- [x] 13. Checks: tsc, docs:uml, npm test, esbuild; Hebrew screenshots 390/1280 px
  - Evidence required: counts, exit codes, PNG. Verified by: `RUN.md`
- [x] 14. Local commit, new Preview deployment
  - Evidence required: SHA, deployment ID. Verified by: `RUN.md`
- [ ] 15. Owner acceptance of the rework
  - Evidence required: owner confirmation. Verified by: owner

## Rework 2 (stored Hebrew, migration, published check)
- [x] 16. Stored `he` (types, validators, page), `language_not_ready`, account language
  - Evidence required: tests. Verified by: `tests/modules/inspection-case/questions/hebrew-lang.test.ts`, `tests/modules/account/account.http.test.ts`
- [x] 17. Migration `20261120000000_hebrew_lang_v0_1` + guarded single-file apply on development (approved)
  - Evidence required: PGlite run, apply output. Verified by: `RUN.md`
- [x] 18. Browser language suggestion, ≥1280 companion column
  - Evidence required: tests, screenshots. Verified by: `tests/modules/report/hebrew-rtl.test.ts`, `published/desk-*.png`
- [x] 19. Published scenario checked by the agent; defects fixed; republished
  - Evidence required: step results, screenshots, deployment ID. Verified by: `RUN.md`, `.kiro/evidence/runs/K-018/published/`
- [ ] 20. Owner acceptance
  - Evidence required: owner confirmation. Verified by: owner

## Rework 3 (research entry, KCF-001)
- [x] 21. Gate with exact requirements and acceptance criteria before code
  - Evidence required: traceable table. Verified by: `design.md` (Rework 3), `tests/docs/architecture-package.test.ts`
- [x] 22. One research entry; examples as one secondary section; honest link and no-account messages
  - Evidence required: tests. Verified by: `tests/modules/materials/entry.test.ts`, `tests/modules/property-intake/ui.test.ts`, `tests/modules/account/ui.test.ts`
- [x] 23. KCF-001 in `docs/kiroween/KIRO-CREW-FIELD-REPORT.md`; original screenshot kept unchanged
  - Evidence required: file, SHA-256. Verified by: `.kiro/evidence/runs/K-018/kcf-001/`
- [x] 24. Pipeline step 0a + steering + doc test
  - Evidence required: diff, test. Verified by: `tests/docs/architecture-package.test.ts`
- [x] 25. Publish and check on the published app with own materials
  - Evidence required: step results, screenshots, deployment ID. Verified by: `RUN.md`, `.kiro/evidence/runs/K-018/published-r3/`
- [ ] 26. Owner acceptance (needs B1 for own materials end to end)
  - Evidence required: owner confirmation. Verified by: owner
