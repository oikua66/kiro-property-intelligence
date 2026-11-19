# K-017 Tasks

- [x] 1. Gate (v0.3, steering, code, Just2Digi method), design and requirements
  - Evidence required: gate table. Verified by: `design.md`, `RUN.md`
- [x] 2. `modules/property-intake`: privacy minimizer, PDF text layer, OpenAI provider with validation, overview-v0.2 `ai` block
  - Evidence required: unit tests. Verified by: `tests/modules/property-intake/{privacy,pdf-text,ai-provider}.test.ts`
- [x] 3. `modules/materials`: preparation, repository, budget, handler; `api/materials.ts`; migration (not applied); storage key layout
  - Evidence required: http tests AC1–AC8. Verified by: `tests/modules/materials/materials.http.test.ts`
- [x] 4. Report: AI entries as inferred / suggested (minimal extension)
  - Evidence required: AC9. Verified by: `tests/modules/report/report-ai.test.ts`
- [x] 5. Page: materials composer, analysis, result, add later
  - Evidence required: AC10. Verified by: `tests/modules/materials/ui.test.ts`
- [x] 6. UML component, domain, sequence; target v0.3
  - Evidence required: diagram diff. Verified by: `npm run docs:uml`
- [x] 7. Checks: docs:uml, tsc, npm test, esbuild
  - Evidence required: commands, counts, exit codes. Verified by: `RUN.md`
- [ ] 8. Evidence, build-log, local commit, SHA follow-up
  - Evidence required: SHA. Verified by: MASTER
