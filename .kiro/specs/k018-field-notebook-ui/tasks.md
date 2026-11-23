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

## Implementation order (2026-11-20; D10, D11 accepted)
- [x] 27. Gate + traceable table before code
  - Evidence required: tables. Verified by: `design.md` (Implementation order)
- [x] 28. Neon Auth email OTP (send / verify / session / sign-out); K-016 link code removed; UI e-mail → 6-digit code with errors and resend in RU/SR/EN/HE
  - Evidence required: tests against a fake Neon Auth (offline). Verified by: `tests/modules/account/account.http.test.ts`, `tests/modules/account/ui.test.ts`
- [x] 29. Accounts v0.2: `auth_user_id`, several portfolios, `portfolio_create`, `portfolio_id` on analyze; isolation
  - Evidence required: tests. Verified by: `tests/modules/account/isolation.test.ts`, `tests/modules/materials/own-materials.e2e.test.ts`
- [x] 30. RLS migration + `withAccountRls` helper (not wired into handlers yet)
  - Evidence required: PGlite run. Verified by: `tests/db/migrations.pglite.test.ts`
- [x] 31. Protection `mask-v0.2`: classes, `ai_allowed`, protected copy, D11 address rule; UI marks and protection view
  - Evidence required: tests. Verified by: `tests/modules/materials/protection.test.ts`, `tests/modules/materials/own-materials.e2e.test.ts`, `tests/modules/account/ui.test.ts`
- [x] 32. «Pismo: Latinica | Ћирилица» switch
  - Evidence required: test. Verified by: `tests/modules/account/ui.test.ts`
- [x] 33. Own-materials end-to-end test on Postgres 16 (PGlite, all migrations)
  - Evidence required: PASS count. Verified by: `RUN.md`
- [x] 34. UML, docs:uml, tsc, npm test, esbuild; local commit
  - Evidence required: counts, exit codes, SHA. Verified by: `RUN.md`
- [ ] 35. Enable Neon Auth on development, apply migrations, Preview env, deploy, published check (needs MASTER permission)
  - Evidence required: apply output, deployment ID, published scenario. Verified by: `RUN.md`
- [ ] 36. Owner acceptance
  - Evidence required: owner confirmation. Verified by: owner

## Documentation correction — v0.3 rev2 (2026-11-21)
- [x] 37. v0.3 rev2 issued and activated (owner decisions R1–R8); rev1 kept in `docs/architecture/v0.3-rev1/`
  - Evidence required: diff, hashes, doc tests. Verified by: `tests/docs/architecture-package.test.ts`, `RUN.md`
- [ ] 38. Code follow-ups of rev2 (CI/CD, confirmation flow, AI provider, `ai_allowed` change) — separate tasks
  - Evidence required: specs per task. Verified by: owner
