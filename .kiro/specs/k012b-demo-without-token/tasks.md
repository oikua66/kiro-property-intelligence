# K-012b Tasks

- [x] 1. `modules/inspection-case/demo.ts`: policy, client address, HMAC client key, same-origin check (req 8–10)
- [x] 2. `CaseRepository.createDemoCase`, `DemoLimits`, `RateLimitError` in `types.ts` (req 6)
- [x] 3. `NeonCaseRepository`: shared `insertCase`; `createDemoCase` with advisory lock + count in one transaction (req 6, 7, 11)
- [x] 4. `createCaseHandler`: `action=demo` branch before the token check; 429 mapping; admin path unchanged (req 1, 3–5, 9)
- [x] 5. UI: remove server-token field; demo buttons call `?action=demo`; RU/SR/EN messages (req 1, 2, 12)
- [x] 6. Tests: `tests/modules/inspection-case/demo.test.ts` (pg-mem); offline UI test updated; live UI tests updated (skipped offline)
- [x] 7. UML: component, domain, sequence, state-case; `npm run docs:uml` ok
- [x] 8. Full `npm test`, typecheck, esbuild bundle of every `api/*.ts`
- [ ] 9. MASTER acceptance; Preview check after an approved push
