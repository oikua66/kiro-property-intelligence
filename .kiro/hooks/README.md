# Kiro Hooks

Hook files (Kiro IDE format, `*.kiro.hook`):

| Hook | When | Does |
|---|---|---|
| `translation-completeness.kiro.hook` | `modules/inspection-case/ui.ts` edited | runs `node scripts/check-translations.mjs` (every UI key in ru/sr/en/he) |
| `ai-prompt-language.kiro.hook` | AI prompt files edited | asks the agent to check the prompt against Multilingual and Engineer Character steering |

A hook counts as working only after a run of it has been observed (evidence-policy steering). Not observed yet.

Still planned: `contract-validation`, `module-tests`, `integration-smoke`, `inspection-safety`, `secrets-check`.
