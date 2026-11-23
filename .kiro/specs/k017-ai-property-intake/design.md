# K-017 Design — real AI property intake and analysis

## MANDATORY — DOCUMENT CONFORMITY GATE
Read: `docs/architecture/README.md`; `docs/architecture/v0.3/` README, 01–10, `APPROVAL.md`; `.kiro/steering/*`; `contracts/*`; UML `docs/architecture/uml/**`; specs K-009…K-016; code `modules/property-intake/*`, `modules/inspection-case/{http,neon,ui}.ts`, `evidence/{storage,s3,image,select}.ts`, `translation/providers.ts`, `modules/report/{build,types}.ts`, `modules/account/*`; Just2Digi `docs/infrastructure/RESOURCE-CONNECTION-AND-OPERATIONS-METHOD.md` (blob `3d491a7`, read via `gh api`). Base SHA `c57e9ed`.

| Requirement | Document / section | Existing implementation | Change in K-017 | Result |
|---|---|---|---|---|
| One intake pipeline for samples and own materials | v0.3 01 §3, §8; 09 A11, P19; Q1 | `IntakeService` + fixtures via `/api/case {intake}` | `prepareMaterials` → masked sources → `IntakeService`; samples are a material kind, not a separate algorithm | OK |
| Text, PDF, images, later additions | v0.3 03 «Intake и поддержка документов»; 01 §4 п.2, п.9 | text only; `document` = unsupported | text; PDF text layer (basic, no OCR); images stored, not analysed; add to an existing case + re-analysis | OK |
| URL only if a working permitted fetch exists | v0.3 03 «Intake», 01 §4 п.3 | `url` = unsupported | unchanged: recorded as unsupported, not fetched | OK |
| Separate storage contract for documents | v0.3 03 «Intake», A15 | photo key regex only | `cases/<case>/materials/<id>.<ext>` second explicit key layout; `case_materials` table | OK (migration not applied) |
| Upload limit is technical | v0.3 03 G-02 | 4 MB photos | request ≤ 4 MB (Vercel), per file ≤ 3 MB | OK |
| Real AI behind `AIAnalysisProvider` | v0.3 03 «AI-анализ»; 10 M2 | Deterministic provider only | `OpenAIAnalysisProvider` (off by default) | OK |
| Every claim sourced; no invented defects | v0.3 03 «AI-анализ» п.3–4; steering safety | claims with citations (rules) | server keeps an AI claim only if its quote is found in the cited source; status set by source kind, never by the AI | OK |
| Minimization before external AI | v0.3 06 §4; steering privacy, safety | none | `minimizeForAI` masks contacts and identifiers; images never sent; send manifest without content | OK |
| No PD/secrets in logs; private originals | steering privacy | — | logs = error class names only; originals only in EvidenceStorage | OK |
| AI budget, model, data transfer agreed | Q8, 09 §H O4; K-017 §11 | — | daily run cap required in config; `ai_analysis_runs` counts; without key/budget → rules provider, labelled | OK; live AI **blocked** (no agreed key/budget) |
| Ownership, isolation (K-016) | v0.3 03; steering architecture | `canAccessCase` | materials API uses the same principal/access | OK |
| Report distinguishes sources | v0.3 01 §4 п.8; K-010 | documented/claimed/inferred/observed | overview `ai` block → report «inferred (AI)» and suggested questions; no change to observed | OK |
| No new S3 identity/bucket; mocks ≠ live | Just2Digi method §3, §5 | S3 adapter `untested_live` | same adapter and prefix; no live call | OK |
| Overview contract versioned | steering contracts | `overview-v0.1` | `overview-v0.2` = v0.1 + optional `ai` block and `analysis` record | OK |

No blocking conflict. Open owner items: O4 (AI model, budget, transfer terms), DPA/region of the AI provider (06 §4, §10).

## Pipeline
```
materials (text | pdf | image | url | sample)
 -> prepareMaterials: type by magic bytes, PDF text layer, limits
 -> minimizeForAI (mask e-mail, phone, IBAN, card, personal ID numbers)   [masked text is what any provider and Neon see]
 -> IntakeService(provider)  provider = OpenAIAnalysisProvider | DeterministicAnalysisProvider
 -> validateAIOutput (quotes must exist in the cited masked source; field/value whitelist)
 -> understand() (existing merge: contradictions, missing, type)  -> buildOverview -> overview-v0.2 (+ai block)
 -> case: create into portfolio (no case) | append intake.analyzed (existing case)
 -> originals -> EvidenceStorage key cases/<case>/materials/<id>.<ext>; metadata -> case_materials
```

## AI output contract (validated, untrusted)
`{ claims:[{field, value, source_id, quote}], property_type:{value, source_ids, quotes}, risks:[{title, why, element, citations:[{source_id, quote}]}], seller_questions:[{text, why}], directions:[{title, why, element}] }`.
Rules: unknown field → dropped; quote not found (whitespace/case-insensitive) in that source → dropped and counted; status = `confirmed` only for `official_record`, else `reported`; AI-only type without quotes = not used; risk/direction without a valid citation → kept with `status: unconfirmed`; text ≤ 300 chars; ≤ 12 risks, 12 questions, 12 directions.

## Config (all off by default)
`AI_ANALYSIS_PROVIDER=openai`, `AI_ANALYSIS_ENABLED=true`, `OPENAI_API_KEY`, `AI_ANALYSIS_DAILY_RUNS>0`, optional `AI_ANALYSIS_MODEL`. Missing → rules provider, overview says `deterministic`. AI failure or cap reached → rules result + `analysis.aiStatus` = `failed` | `limit_reached`.

## UML impact
| Diagram | Impact | Reason |
|---|---|---|
| component | updated | `/api/materials`, `modules/materials`, OpenAI analysis provider `<<off_by_default>>`, privacy minimizer |
| domain | updated | `case_materials`, `ai_analysis_runs` `<<migration_pending>>`; overview-v0.2 value |
| sequence-intake-to-report | updated | materials → minimize → provider → validate → case/portfolio |
| state-case | none | no status change |
| state-evidence | none | photo lifecycle unchanged; materials have their own simple status in the table |
| target `uml/v0.3/*` | updated | ingestion, privacy processing, AI analysis stereotypes |
