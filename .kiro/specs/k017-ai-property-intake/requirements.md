# K-017 Requirements — real AI property intake and analysis

Source of truth: APPROVED v0.3 rev1 and Q1–Q8. Owner item still open: O4 (AI model, budget, data transfer). Without it the OpenAI provider stays off and live AI calls are blocked.

## Requirements (EARS)
1. THE system SHALL run one pipeline for prepared samples and own materials; samples SHALL enter as materials, with no sample-specific logic.
2. THE system SHALL accept text, PDF (text layer), images (JPEG/PNG/WebP) and listing URLs; URLs SHALL be recorded as not supported and not fetched; scanned PDFs without a text layer and images SHALL be stored but marked "not analysed".
3. A request SHALL be at most 4 MB; a file at most 3 MB; at most 10 materials per request; text at most 20 000 characters. Other file types SHALL be refused with 415 and named in the answer.
4. WHEN materials are analysed, THE system SHALL mask e-mail addresses, phone numbers, IBAN/card/long personal ID numbers before any provider sees the text; the masked text is the only text stored in Neon.
5. Images and unsupported files SHALL never be sent to an external AI provider.
6. THE OpenAI provider SHALL implement `AIAnalysisProvider`; it SHALL be used only when provider, enabled flag, key and a positive daily run cap are configured; otherwise the deterministic provider SHALL be used and labelled as rules, not AI.
7. Each AI claim SHALL be kept only when its quote is found in the cited source; the claim status SHALL follow the source kind (official record = confirmed, other = reported); the AI SHALL NOT mark anything confirmed.
8. AI risks, seller questions and inspection directions SHALL carry citations or be marked unconfirmed; they SHALL appear as AI inference, never as observed defects.
9. WHEN the AI fails, times out, returns invalid output or the daily cap is reached, THE system SHALL answer with the rules result and state the AI status.
10. WITHOUT a case: a signed-in user's analysis SHALL create the case in the user's portfolio when type and area are known, else answer 422 with the overview and store nothing.
11. WITH a case: only users allowed by `canAccessCase` SHALL add materials, list them or re-analyse; re-analysis SHALL use the case's previous sources plus the new materials and append a new overview (history kept).
12. Originals SHALL be stored only through EvidenceStorage under `cases/<case>/materials/<id>.<ext>`; metadata in `case_materials`; no public URLs.
13. Logs SHALL contain no document text, e-mails, keys or prompts.
14. THE report SHALL show AI risks/directions as inferred (AI) and suggested questions as open, separate from documented, claimed and observed entries.
15. THE page SHALL let the user add text, files and sample materials, list them, start analysis, show progress, the result, contradictions, unknowns, directions, AI status and a link to the inspection; no apartment/house choice.
16. Schema changes SHALL be an additive migration, not applied.

## Acceptance (observable)
| # | Scenario | Verified by |
|---|---|---|
| AC1 | Apartment and house samples run the same pipeline; checklists and focus differ | `tests/modules/materials/materials.http.test.ts` |
| AC2 | Own text + PDF material different from samples is analysed | same |
| AC3 | Contradictory and missing data are reported | same + `ai-provider.test.ts` |
| AC4 | AI error, invalid output, cap reached, no key → rules result with status | `ai-provider.test.ts`, http test |
| AC5 | Re-analysis appends a new overview | http test |
| AC6 | B cannot list, add or analyse A's materials | http test |
| AC7 | Unsupported format → 415; image stored, not sent | http test |
| AC8 | Masked text only reaches the provider and Neon | `privacy.test.ts`, `ai-provider.test.ts`, http test |
| AC9 | Report shows AI entries as inferred / suggested | `tests/modules/report/report-ai.test.ts` |
| AC10 | Page: add, list, analyse, result, go to inspection | `tests/modules/materials/ui.test.ts` |

All offline: pg-mem, in-memory storage, fake OpenAI fetch, jsdom. No real AI, Neon or OVH S3 call.

## Later change — v0.3 rev2 (owner decisions R4, R6, 2026-11-21); the text above is kept as history
- Req. 5 («Images and unsupported files SHALL never be sent to an external AI provider») is **withdrawn**. Photos, scans, technical documents, plans and drawings are sent to the AI when the operation needs them (v0.3 rev2 03 «AI-анализ» step 2, 06 §4).
- Req. 4 (masking before any provider) is no longer a mandatory universal mechanism; minimization is proportional to the purpose of the operation (06 §4). The existing masking code may stay as one proportional measure; it is not to be extended into universal anonymization.
- Req. 6: one AI provider, one economical multimodal model, one main call per operation; model and budget are approved when the API is connected (09 O4).
- Req. 7 (server keeps a claim only when its quote is in the source) is a server check, not an AI verification pass; it stays.
