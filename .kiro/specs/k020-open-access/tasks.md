# K-020 Stage A — tasks

- [x] 1. Server: guest research (anonymous same-origin analyze), guest limits, confirmation for own materials, guest case creation.
- [x] 2. Server: per-case AI report draft limit for guest cases.
- [x] 3. UI: landing (greeting, explanation, 5 languages, two actions, sign-in), no in-session language switch, guest case token.
- [x] 4. Tests updated to the owner decision (landing first, no in-session switch) and new tests for guests and limits.
- [x] 5. `npm test`, commit on `main`, release through `main -> tests -> Production`, live checks on the main domain.

Evidence required: test command and counts; Production deployment ID and SHA; live API run (guest own text, demo with real AI,
isolation, limits, confirmation); browser screenshots of the landing at 390 px (RU, SR Cyrillic, HE) and desktop.
Verified by: `.kiro/evidence/runs/K-020/RUN.md` (agent-written).
