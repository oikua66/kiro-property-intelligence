# K-016 Tasks

- [x] 1. Gate, code survey, provider comparison (design.md)
  - Evidence required: gate table, comparison. Verified by: `design.md`, `RUN.md` §Before
- [x] 2. Migration `20261119000000_accounts_portfolios_v0_1.sql` (not applied); pg-mem tables
  - Evidence required: SQL file. Verified by: tests on pg-mem; `npm run docs:uml` (domain)
- [x] 3. `modules/account`: types, repository, email-link provider, mailers, config, cookies, access, HTTP handler; `api/account.ts`
  - Evidence required: unit/integration tests. Verified by: `tests/modules/account/*.test.ts`
- [x] 4. Shared authorization in case, evidence, questions, report handlers; case creation into portfolio
  - Evidence required: isolation tests AC4–AC6, AC9–AC10. Verified by: `tests/modules/account/isolation.test.ts`, existing suites
- [x] 5. Page: sign-in, portfolio, new research, account panel (export, deletion request, sign-out)
  - Evidence required: jsdom test AC12. Verified by: `tests/modules/account/ui.test.ts`
- [x] 6. UML: component, domain, sequence; target v0.3 stereotypes
  - Evidence required: diagram diff. Verified by: `npm run docs:uml`
- [x] 7. Checks: `npm run docs:uml`, `npx tsc --noEmit`, `npm test`, esbuild of `api/*.ts`
  - Evidence required: commands, counts, exit codes. Verified by: `RUN.md`
- [ ] 8. Evidence: `RUN.md`, build-log, local commit, SHA follow-up
  - Evidence required: SHA. Verified by: MASTER
