# How Kiro is used in Your Little Engineer

Status: K-043, 2026-11-28. Agent-written (Kiro Crew session), checked against the files in this repository and the
build log. Evidence class (v0.3 07): *agent note without session export* unless a line says otherwise.
Nothing here claims a Kiro feature that the project does not use. Features that exist as files but whose run was not
observed are marked so.

## 1. Summary

| Kiro feature | Development | Product at runtime | Files |
|---|---|---|---|
| Specs | yes, one spec per task K-009 … K-022 | no | `.kiro/specs/*/` |
| Steering | yes, governs every task | yes, loaded by the three agents as `resources` | `.kiro/steering/*.md` |
| Hooks (IDE, `*.kiro.hook`) | files exist; run **not observed** | no | `.kiro/hooks/` |
| Hooks (agent `postToolUse`) | tested once locally | yes, inside the Runtime | `.kiro/agents/*.json` → `scripts/hook-tool-use.mjs` |
| Skills | written in the project | yes, loaded by the agents | `.kiro/skills/*/SKILL.md` |
| Custom Agents | written in the project | **yes**: 3 specialist agents | `.kiro/agents/*.json`, `.kiro/agents/prompts/*.md` |
| MCP | the project's own MCP server | **yes**: called by the agents | `mcp/engineering-calc/` |
| Power | installed once with `kiro-cli powers install` | no | `powers/little-engineer/` |
| Kiro CLI | development helper | **yes**: `kiro-cli chat --v2 --agent …` in the Runtime | `services/kiro-runtime/` |
| Kiro Runtime (own service) | – | **yes**: separate Docker service on the VPS | `services/kiro-runtime/` |
| Kiro Crew | yes: development, verification, evidence, video | no (the product is not a Kiro Crew App) | `.kiro/evidence/`, `docs/kiroween/KIRO-CREW-FIELD-REPORT.md` |
| `.kiroignore` | yes | no | `.kiroignore` |

Not used: Kiro Workflows, subagent definition files, `preToolUse` hooks, Kiro autonomous agent features beyond the
above. The main AI calls of the product (intake analysis, talk, preliminary report, photo review, translation) do **not**
use Kiro: they call the OpenAI API directly (see `TECHNICAL_REFERENCE.md` §5).

## 2. Each feature

### 2.1 Kiro Specs
1. **Task.** Requirements → design → tasks before code, with the conformity table and UML impact required by
   `.kiro/steering/development-pipeline.md` and `evidence-policy.md`.
2. **Files.** `.kiro/specs/{k009-property-intake, k010-inspection-protocol, k011-uml-pipeline, k012a-preview-root,
   k012b-demo-without-token, k013-…, k014-…, k015-…, k016-accounts-portfolios, k017-ai-property-intake,
   k018-field-notebook-ui, k020-open-access, k021-first-screens, k022-demo-house-specialists, m1-search, m2-normalizer,
   m3-storage, m5-field-inspection, m9-renderer, p0-end-to-end}/`.
3. **Interaction.** Specs point to the approved architecture (`docs/architecture/v0.3/`) and are the input of the
   implementation; results are recorded in `.kiro/evidence/build-log.md`.
4. **Result.** 20 specs. From K-023 on, tasks were recorded in the build log and run notes only (no new spec folders);
   this is a gap against the evidence policy and is listed in `HANDOVER.md` §7.
5. **Development dependency.** Kiro (IDE or Crew) reads them. Plain markdown, readable without Kiro.
6. **Runtime dependency.** None.

### 2.2 Steering
1. **Task.** Permanent rules: architecture in force, change authority, contracts, pipeline, evidence, privacy, safety,
   multilingual, engineer character, engineering methodology, specialist calls, UX flow.
2. **Files.** `.kiro/steering/*.md` (12 files).
3. **Interaction.** Loaded into every development session; 3 of them (`engineering-methodology.md`,
   `specialist-calls.md`, `multilingual.md`) are also `resources` of the three agents, so the Runtime sends them to the
   model on each specialist run.
4. **Result.** Owner orders turned into lasting rules (e.g. change authority after KCF-003). An agent run on
   2026-11-25 listed the steering files as loaded (`docs/kiroween/SUBMISSION-CHECKLIST.md`).
5. **Development dependency.** Kiro loads them automatically.
6. **Runtime dependency.** Yes, through the agents (text only; can be passed to any model as system context).

### 2.3 Hooks
- **IDE hooks** `.kiro/hooks/translation-completeness.kiro.hook` (runs `node scripts/check-translations.mjs` when
  `modules/inspection-case/ui.ts` is edited) and `.kiro/hooks/ai-prompt-language.kiro.hook` (asks the agent to check
  prompt files against the multilingual and character steering). A run of them was **not observed**
  (`.kiro/hooks/README.md`). The script `scripts/check-translations.mjs` works on its own.
- **Agent hook** `postToolUse` in each `.kiro/agents/*.json`, matcher `@little-engineer-calc`, command
  `node scripts/hook-tool-use.mjs`: appends one JSON line per MCP tool call to `$KIRO_HOOK_LOG` or `~/tool-use.log`
  (`/data/tool-use.log` in the Runtime). Fired once in a local test for `dew_point` (checklist). Never fails the agent.
- **Development dependency.** Kiro IDE for the IDE hooks. **Runtime dependency.** Only the logging hook, optional.

### 2.4 Skills
1. **Task.** Short procedures the agents follow: `dew-point`, `electrical-loads`, `heat-loss`, `heat-transfer`,
   `photo-analysis`.
2. **Files.** `.kiro/skills/*/SKILL.md`; listed in the agents' `resources`.
3. **Interaction.** Tell the agent which MCP tool to call, with which inputs and how to word the result.
4. **Result.** Used in every specialist run (agent run of 2026-11-25 listed them as loaded).
5./6. Text files; at runtime they are part of the agent context.

### 2.5 Custom Agents
1. **Task.** Three specialists: Moisture Engineer, Energy Efficiency Engineer, Electrical Engineer
   (`.kiro/steering/specialist-calls.md`). The general «Little Engineer» is NOT a Kiro agent: it is the OpenAI-based
   analysis in the app.
2. **Files.** `.kiro/agents/{moisture-engineer, energy-efficiency-engineer, electrical-engineer}.json`, prompts in
   `.kiro/agents/prompts/*.md`. Each agent: tools `fs_read` + `@little-engineer-calc`, MCP server
   `node mcp/engineering-calc/server.mjs`, resources (3 steering files + skills), `postToolUse` hook.
3. **Interaction.** App (`modules/specialists/index.ts`) → signed HTTP → Runtime (`services/kiro-runtime/server.mjs`) →
   `kiro-cli chat --v2 --agent <name> --no-interactive --trust-all-tools <task>` → agent calls MCP tools → one JSON
   object → Runtime → app stores it as case event `specialist.finding` (`run.runner = "kiro-runtime"`).
4. **Result.** Real runs in Production, e.g. demo case of 2026-11-28: 6 findings (2 rounds × 3 agents) with dew point
   12.5 °C, ceiling heat loss ≈ 1005 W, phase current 30.7 A against a 25 A breaker.
5. **Development dependency.** `kiro-cli` for local runs (`scripts/run-specialists.mjs`, `scripts/live-specialists.mjs`).
6. **Runtime dependency.** **Yes**: `kiro-cli`, a Kiro sign-in and Kiro credits. This is the main dependency to remove
   for the commercial product (`COMMERCIAL_RUNTIME_MIGRATION.md`).
- `.kiro/agents/{coordinator,scout,normalizer,verifier,inspector}.md` are markdown notes on the development roles of
  v0.3 03 (C-07); they are not Kiro agent configurations.
- Note: `kiro-cli` rewrites `.kiro/agents/*.json` when it runs locally and leaves `*.json.bak`; restore with
  `git checkout -- .kiro/agents && rm -f .kiro/agents/*.json.bak`.

### 2.6 MCP
1. **Task.** Deterministic engineering calculations so the model never computes numbers itself
   (`.kiro/steering/engineering-methodology.md` §2).
2. **Files.** `mcp/engineering-calc/server.mjs` (stdio JSON-RPC, `initialize`, `tools/list`, `tools/call`; server name
   `little-engineer-calc` 0.1.0) and `mcp/engineering-calc/calc.mjs` (formulas). Also declared in
   `powers/little-engineer/mcp.json`.
3. **Tools.** `u_value`, `heat_loss`, `ventilation_loss`, `dew_point`, `surface_condensation`, `electrical_load`
   (formulas, units and limits: `METHODOLOGY.md` §7).
4. **Result.** Every specialist number shown to users comes from these tools.
5. **Development dependency.** Node only.
6. **Runtime dependency.** Node only. Not Kiro-specific: any MCP client or a direct import of `calc.mjs` can use it.

### 2.7 Power
`powers/little-engineer/POWER.md` + `mcp.json` bundle the MCP server for Kiro. Installed once with
`kiro-cli powers install` (output "Installed power little-engineer", checklist). Development only.

### 2.8 Kiro CLI
- Development: local agent runs, power install. Runtime: the only program the Runtime starts (`kiro-cli whoami` for
  `/ready`, `kiro-cli chat` for jobs). Version used locally on 2026-11-28: `kiro-cli 3.7.0`. The Docker image installs the
  current version from `https://cli.kiro.dev/install` at build time (not pinned).

### 2.9 Kiro Runtime (own service)
- **Files.** `services/kiro-runtime/{server.mjs, Dockerfile, entrypoint.sh, README.md}`, `scripts/runtime-smoke.mjs`.
- **What it does.** `POST /jobs {jobKey, specialist, lang, brief}` → 202; `GET /jobs/<key>` → state and result;
  `GET /health`; `GET /ready` (Kiro signed in). HMAC-SHA256 (`x-ts`, `x-sig`, 60 s window), `MAX_PARALLEL` 2,
  `MAX_QUEUE` 12, `AGENT_TIMEOUT_MS` 240 s, jobs kept 1 h in memory, starts spaced 4 s, one retry on a session-start error.
- **Where.** Docker on the existing VPS via Coolify, `https://kiro-runtime.just2digi.app`, sign-in by GitHub device flow
  stored in the `/data` volume (no `KIRO_API_KEY`).
- **Runtime dependency.** Kiro account + credits. Without `KIRO_RUNTIME_URL`/`KIRO_RUNTIME_SECRET` the app works and shows
  no specialists.
- **Decision.** Owner decision of 2026-11-24 for the competition version: `KIRO_RUNTIME_DECISION.md`. Whether a personal
  Kiro sign-in may serve a public app is **not confirmed** in Kiro's documentation; the Devpost confirmation mentioned in
  K-045 is to be pasted by the owner into `KIRO_RUNTIME_DECISION.md` §2.

### 2.10 Kiro Crew
1. **Task.** Development orchestration: the owner/MASTER give numbered K-tasks; a Kiro Crew session implements,
   tests, deploys, checks Production and writes evidence; subagents for parallel checks (e.g. K-043 audit and research).
2. **Files.** `.kiro/evidence/build-log.md`, `.kiro/evidence/runs/*/RUN.md`, `docs/kiroween/KIRO-CREW-FIELD-REPORT.md`
   (KCF-001 … KCF-003: failures and corrections), the steering it follows.
3. **Result.** K-013 … K-043 recorded; the demo video was recorded and edited by a Crew session with puppeteer-core and
   FFmpeg from one real Production demo run.
4. **Development dependency.** Kiro Crew on the owner's machine. **Runtime dependency.** None. Session exports are not in
   the repository (evidence policy: only after sanitization).

## 3. What must stay in `.kiro` for the competition
Keep the whole `.kiro/` directory as it is in tag `kiroween-2026-final`: `agents/`, `agents/prompts/`, `hooks/`,
`skills/`, `specs/`, `steering/`, `evidence/`. Do not commit `*.json.bak`.
