# Commercial runtime migration: running without Kiro

Status: K-043, 2026-11-28. Plan only. **The migration is not done in this repository** (owner order K-043 §4, §10).
Goal: the product runs with no Kiro CLI, no Kiro Crew, no Kiro account and no competition credits.
Sources: the code at the competition commit, `KIRO_USAGE.md`, `TECHNICAL_REFERENCE.md` §5 and §10,
`THIRD_PARTY_LICENCES.md` (official terms, checked 2026-11-28). Not legal advice.

## 1. What depends on Kiro today

Only the three specialist agents depend on Kiro at runtime. All other AI work of the product (card extraction, the
engineer's talk, the preliminary report draft, the free photo review, the language guard, display and question
translation) already calls the OpenAI API directly through `modules/property-intake/openai.ts` and
`modules/inspection-case/translation/providers.ts`, with no Kiro in the path.

| # | File and component | Purpose | Input contract | Output contract | Proposed replacement | Size of change | Risks | Check |
|---|---|---|---|---|---|---|---|---|
| K1 | `services/kiro-runtime/server.mjs` `runAgent()` | starts `kiro-cli chat --v2 --agent <name> --no-interactive --trust-all-tools <task>` and parses one JSON object from stdout | `{specialist, lang, brief}` where `brief` = `buildBrief()` of `modules/specialists/index.ts` (facts with status, contradictions, unknown, focus areas, talk; no documents, no personal data) | JSON with `summary`, `why_called` and the agent schema (`.kiro/agents/prompts/*.md` "ONE JSON object"): needs, inputs, calculations, keyResult, comparison, explanation, recommendation, checkOnSite, sellerQuestions, professional, findings | `runAgent()` calls the model API with the same system prompt, the same tool definitions and a JSON schema; the tool loop runs in the service | one function (~100–200 lines) plus a tool-loop helper | model behaves differently from Kiro's model; tool loop bugs | regression set §6 |
| K2 | `services/kiro-runtime/server.mjs` `signedIn()` (`kiro-cli whoami`) and `GET /ready` | readiness = Kiro sign-in present | – | `{ready}` | readiness = model API key present and a cheap provider ping (or config check only) | small | none | `/ready` 200 with key, 503 without |
| K3 | `services/kiro-runtime/Dockerfile`, `entrypoint.sh` | installs `kiro-cli` from `https://cli.kiro.dev/install` (unpinned), keeps the sign-in in volume `/data` | – | – | plain `node:22` image with `server.mjs`, `mcp/engineering-calc`, prompts; no `/data` sign-in, no installer | small | – | image builds; `/health` |
| K4 | `.kiro/agents/{moisture-engineer,energy-efficiency-engineer,electrical-engineer}.json` | agent config: prompt file, tools (`fs_read`, `@little-engineer-calc`), MCP server command, resources (3 steering files + skills), `postToolUse` hook | – | – | a small, provider-neutral `agents.json` (or JS module) with the same fields: `prompt`, `tools`, `resources`; read by the new runner | small | drift between the Kiro and commercial copies | test: each agent definition loads; same prompt hash |
| K5 | `.kiro/agents/prompts/*.md` | agent instructions (situations A and B, schema, language) | – | – | **keep unchanged**, load as the system prompt | none | wording that mentions Kiro-only tools (`fs_read`) | prompt lint test |
| K6 | `.kiro/steering/{engineering-methodology,specialist-calls,multilingual}.md`, `.kiro/skills/*/SKILL.md` | context the agent reads (`resources`) | – | – | **keep unchanged**, append as system context in a fixed order | none | context length/cost | token count logged per run |
| K7 | `mcp/engineering-calc/server.mjs` + `calc.mjs` | deterministic tools (`u_value`, `heat_loss`, `ventilation_loss`, `dew_point`, `surface_condensation`, `electrical_load`) | MCP `tools/call {name, arguments}` | `{content:[{type:"text", text: JSON}]}` with result, formula, units, assumptions | **keep unchanged.** Either import `TOOLS` from `calc.mjs` in-process (simplest) or keep the stdio MCP server and use an MCP client | none in the formulas | none | existing numbers: 12.5 °C, ≈1005 W, 30.7 A vs 25 A |
| K8 | `scripts/hook-tool-use.mjs` (agent `postToolUse` hook) | one log line per MCP call | Kiro hook event on stdin | line in `tool-use.log` | the runner logs each tool call itself (name, ok, duration; no content) | small | – | log line per call |
| K9 | `modules/specialists/index.ts` (app side) | HMAC client of the Runtime, job keys, states, storing `specialist.finding` (`run.runner = "kiro-runtime"`) | `KIRO_RUNTIME_URL`, `KIRO_RUNTIME_SECRET` | case events | **keep unchanged**; only the env var names may be aliased later (`SPECIALIST_RUNTIME_URL`), the runner label becomes e.g. `"specialist-runtime"` | none to tiny | old events keep `kiro-runtime` label: readers must accept both | existing tests of `modules/specialists` |
| K10 | `scripts/run-specialists.mjs`, `scripts/live-specialists.mjs`, `scripts/runtime-smoke.mjs` | development runs and smoke test | – | – | smoke test stays (same HTTP contract); the two Kiro scripts stay as development tools only | none | – | smoke passes |
| K11 | `powers/little-engineer/`, `.kiro/hooks/`, `.kiro/specs/`, Kiro Crew | development only | – | – | none needed; can stay in the repo as history | none | – | – |

Conclusion: the HTTP contract between the app and the Runtime (`POST /jobs`, `GET /jobs/<key>`, HMAC headers) stays the
same. Only the inside of the Runtime changes. The app, the database, the UI and the report generator do not change.

## 2. Target architecture of the independent AI runtime

```
Browser ──▶ Vercel app (api/*, modules/*) ──HMAC──▶ Specialist Runtime (Node service)
                │  OpenAI-style calls 1–7 (already direct)          │
                ▼                                                   ├─ agent definitions (prompts, resources)
          Model access interface  ◀────────────────────────────────┤─ tool loop
          (one function: messages + JSON schema + tools ─▶ object)  └─ calc.mjs TOOLS (in-process) or MCP stdio
                │
        provider adapter(s): direct API A | direct API B | optional gateway
```

Rules:
1. **One internal interface** for every model call: `complete({system, messages, schema, tools, lang}) → validated object`.
   Both the app (calls 1–7) and the Runtime (specialists) use it. The current class `OpenAIAnalysisProvider` becomes the first
   adapter of this interface; its validation (`validateAIOutput`, `ensureLanguage`) stays as it is.
2. **Deterministic tools stay in code.** The model never computes the numbers. The runner offers the six tools as
   function/tool definitions (JSON schema from `calc.mjs` `TOOLS[*].schema`) and executes them with `calc.mjs`.
3. **Structured answers.** Use the provider's strict JSON-schema mode where available, then the existing parser
   (`parseJson` in `server.mjs`) and the same required fields (`summary`, `why_called`). Reject and retry once on a
   schema error.
4. **Runner location.** Keep a separate service (same VPS/Coolify or any container host): specialist runs take up to
   240 s with tool loops, and the Vercel function limit is 300 s (Hobby) / 800 s (Pro) (`THIRD_PARTY_LICENCES.md` B.2).
   An in-Vercel runner is possible later with background functions or a queue; not required.
5. **Provider choice is configuration.** Provider, model, region and keys come from env vars; no code path is tied to one
   vendor.

### 2.1 Direct provider APIs vs a unified access layer (summary of `THIRD_PARTY_LICENCES.md` Part C)

| Option | Independence | Cost | Privacy / EU | Structured output + tools | Operations | Fit |
|---|---|---|---|---|---|---|
| Direct API (OpenAI, Anthropic, Gemini paid, Mistral) behind the own interface | high at code level | list price | best control: own DPA per provider; Mistral EEA by default; OpenAI EU residency for eligible customers; Gemini free tier not allowed for EEA/CH/UK users | native, most reliable | low | **recommended start** |
| Vercel AI SDK (Apache-2.0 library) as the adapter | high | no fee | no extra processor | normalised; has MCP client | low | good adapter choice |
| Vercel AI Gateway | medium (billing on Vercel) | no markup | ZDR/regional features exist; EU not confirmed | yes | low | optional |
| OpenRouter | medium | +5.5 % platform fee | extra processor; EU DPA not confirmed | model-dependent | lowest | optional, for many models |
| LiteLLM self-hosted (MIT, except `enterprise/`) | high | hosting cost | you host the egress point | pass-through | highest | if one audited egress is required |
| Amazon Bedrock | medium (AWS) | AWS price | AWS DPA, EU regions (not confirmed here) | yes | medium | if the client is on AWS |

**Recommendation.** Own thin interface + direct provider adapter (plain SDK or Vercel AI SDK), one EU-capable provider
with a DPA as primary and a second provider as fallback behind the same interface. Add a gateway only when there is a
measured need. Do not use Kiro CLI as the production runtime unless AWS/Kiro confirms this use in writing (the competition
setup uses a personal sign-in; allowed use for a public SaaS is **not confirmed**, `THIRD_PARTY_LICENCES.md` B.1).
Architecture note: v0.3 rev2 R4 requires one provider and one main call per operation; a fallback provider and the
interface change the approved architecture of the commercial product and need an owner decision there.

## 3. What must be preserved

| Element | Where it lives now | How it is preserved |
|---|---|---|
| General engineer (Little Engineer) | `modules/property-intake/openai.ts` (`system`, `assessSystem`, examples), `.kiro/steering/engineer-character.md` | unchanged prompts; the OpenAI class becomes adapter #1 |
| Moisture Engineer | `.kiro/agents/moisture-engineer.json`, `prompts/moisture-engineer.md`, skills `dew-point`, `photo-analysis` | same prompt and resources loaded by the new runner |
| Energy Efficiency Engineer | `energy-efficiency-engineer.json`, prompt, skills `heat-loss`, `heat-transfer` | same |
| Electrical Engineer | `electrical-engineer.json`, prompt, skill `electrical-loads` | same |
| Agent instructions | `.kiro/agents/prompts/*.md`, 3 steering files | byte-identical copies; a test compares hashes |
| Engineering MCP tools | `mcp/engineering-calc/server.mjs` | kept; usable by any MCP client |
| Deterministic calculations | `mcp/engineering-calc/calc.mjs` | not rewritten; same inputs give the same outputs |
| Structured answers | prompt schema + `parseJson` + `modules/specialists` view mapping (`SpecialistView`) | same fields; schema mode added on top |
| Diagrams | `SpecialistView.comparison` (before/after/limit) rendered by `modules/inspection-case/ui.ts` and the report | unchanged: they read stored events |
| Error handling | Runtime states `queued/running/done/failed`, 429 queue limit, 240 s timeout, retry on start error; app shows "need data"/retry | same states; provider errors mapped to `failed` with a short reason |
| Multilingual | language line in the task (`LANGS`), prompts require the session language; app language guard `ensureLanguage` | same task text; guard still runs on the app side |
| Case state | `case_events` (`specialist.requested`, `specialist.data`, `specialist.finding`), job keys in `modules/specialists` | unchanged |
| Reports | `modules/report/*` read events | unchanged |

## 4. Licences and limits (from official sources, `THIRD_PARTY_LICENCES.md`)
- All npm dependencies are permissive (MIT, Apache-2.0, ISC, BSD); no GPL/AGPL/LGPL/SSPL in the lockfile. A
  `THIRD-PARTY-NOTICES` file is needed for distribution. `png-js` 2.0.0 (pdfkit dependency) has no licence field: verify.
- DejaVu fonts (embedded in PDFs): keep the Bitstream Vera/Arev notice.
- Demo photos: h1 (CC BY 4.0) and h6 (CC BY 2.0) need visible credits; h5 is CC BY-SA 4.0 (ShareAlike): replace before
  commercial use.
- Vercel Hobby is personal/non-commercial only: the commercial product needs Pro.
- Kiro: server-side use of a personal sign-in for a public app is not confirmed.

## 5. Migration plan (stages)

| Stage | Work | Exit criterion |
|---|---|---|
| 0 | Fork per `COMMERCIAL_FORK_PLAN.md`; own Vercel Pro project, database, storage, keys, Runtime host | fork deploys the unchanged product with specialists switched off |
| 1 | Freeze the reference: run the regression set (§6) against the competition Production once and store the results as golden files (no new AI analysis needed: use the stored demo case events) | golden files committed in the fork |
| 2 | Introduce the model-access interface; move `OpenAIAnalysisProvider` behind it without behaviour change | all existing tests green; same outputs on recorded fixtures |
| 3 | New runner inside `services/kiro-runtime` (rename later): agent definitions, tool loop with `calc.mjs`, schema mode, logging instead of the hook | regression set §6 passes for the demo house |
| 4 | Provider adapter #2 (fallback) and configuration | fault-injection test: primary down → fallback used |
| 5 | Replace Docker image (no `kiro-cli`), deploy Runtime, set `KIRO_RUNTIME_URL`/`SECRET` in the fork | `/health`, `/ready`, smoke test |
| 6 | Owner acceptance on the fork's Production with the demo house | owner confirms |

## 6. Regression tests (demo house)

Inputs: the fictional demo house (`fixtures/intake/demo-house*`) with the demo data (`modules/demo`), i.e. exactly what
"Try a ready example" → "Use the demo data" produces. The brief is built by `buildBrief()`; tests may feed a stored brief.

| Test | Expected |
|---|---|
| T1 calc unit tests: `dew_point(16 °C, 80 %)` | ≈ 12.5 °C; formula, units and assumptions returned |
| T2 `heat_loss` for the demo ceiling (inputs of `modules/specialists/inputs.ts` example values) | ≈ 1005 W before insulation, the stored "after" value unchanged |
| T3 `electrical_load` demo appliances, diversity 0.6, 25 A breaker | busiest phase L2 ≈ 30.7 A all-on, ≈ 18.4 A with diversity; "above the allowed limit" flag |
| T4 each agent, situation A (no inputs) | `needs` not empty, no calculation, no `keyResult` |
| T5 each agent, situation B (example inputs) | at least one MCP tool call logged; `keyResult` equals T1/T2/T3 numbers |
| T6 schema | `summary`, `why_called` present; app maps to `SpecialistView` without loss |
| T7 language | run in ru, sr, en, he: every text in that language (existing `ensureLanguage` test helpers / `scripts/check-translations.mjs` style checks) |
| T8 errors | provider timeout → job `failed` with reason; queue full → 429; repeated `jobKey` → same job |
| T9 report | final report HTML/PDF of the demo case shows the three specialist blocks with the same numbers and diagrams |
| T10 privacy | the request to the provider contains no document text and no personal data (brief only); logs have no content |

## 7. Not done now
No code change, no new service, no provider account, no AI run. This document is the input of a separate, owner-approved
commercial task.
