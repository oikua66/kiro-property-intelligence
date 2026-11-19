# Evidence Policy Steering

Basis: `docs/architecture/v0.3/07_KIRO_CREW_EVIDENCE_AND_TASK_STANDARD.md` (APPROVED v0.3 rev1), owner decision Q5. Required since K-013; a task without it is `EVIDENCE INCOMPLETE`, even when tests pass.

- Kiro spec `.kiro/specs/<task>/{requirements,design,tasks}.md` before code; `tasks.md` has `Evidence required:` and `Verified by:` lines.
- Record what Crew actually did: role/agent, commands run, decisions. Never invent session IDs, timestamps, agent or sub-agent runs, hook runs or tool output. Label agent-written notes as such. Run notes: `.kiro/evidence/runs/<task>/RUN.md`.
- Record tests: command, where it ran (offline / pg-mem / live Neon development / Preview), PASS / FAIL / SKIP counts, exit code. Offline or mocked is never reported as live.
- Append a section to `.kiro/evidence/build-log.md` with the task ID, base SHA and the commit SHA (or `local-only, see run note` when the SHA is not known at writing time). Mark unpushed commits local-only.
- Evidence classes (v0.3 07): confirmed Kiro (with session export or system record) / agent note without export / claimed without run note / other tool. Say which class applies.
- Historical records (build-log, earlier run notes, specs) are never rewritten. Work recorded as done with other tools (e.g. ChatGPT, build-log 2026-11-03/04) is never described as Kiro work (Q5).
- Hooks are reported as working only when a hook file exists and its run was observed. `.kiro/hooks/README.md` lists planned hooks only.
- No secrets, personal data or private documents in evidence files. A session export goes into the repository only after sanitization; otherwise the owner keeps it privately and the run note records its hash.
