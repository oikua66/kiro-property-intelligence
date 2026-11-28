# Kiro Runtime in the competition version: decision record

Status: K-045, 2026-11-28. Record only; the approved architecture (`docs/architecture/v0.3/`) is not edited by Kiro Crew.

## 1. Owner decision
| Item | Value |
|---|---|
| Decision | The OWNER allowed a separate Kiro Runtime service on the existing Contabo VPS via Coolify for the competition version. No new servers; Neon, OVH S3 and the other Coolify services are not changed; no secrets in chat; no server tokens in the browser. |
| Date and channel | 2026-11-24, MASTER order to Kiro Crew (recorded in the Crew session memory as `project.yle.kiro_runtime_service`) |
| Implemented | K-023 … K-025 (`services/kiro-runtime/`, `modules/specialists/`), Git history `K-023`…`K-025` |
| K-045 confirmation | MASTER order K-045 §8: the OWNER's decision to use the Kiro Runtime in the competition version is to be recorded |
| Scope | competition version only. The commercial version replaces it (`COMMERCIAL_RUNTIME_MIGRATION.md`) |
| Relation to the architecture | v0.3 03 and `docs/architecture/DEVELOPMENT_PIPELINE.md` say Kiro runs only in development; `.kiro/steering/specialist-calls.md` rule 5 asks for an owner-approved technical solution. This record is that approval for the competition version; it is a recorded difference until the owner adds it to `APPROVAL.md` |

## 2. Devpost written confirmation on server-side use of Kiro CLI
| Item | Value |
|---|---|
| Status | **NOT IN THE REPOSITORY.** K-045 refers to a confirmation obtained earlier; its text is not present in the repository, the build log or the Crew session records that were searched on 2026-11-28 |
| To fill in by the OWNER | sender (Devpost / Kiro team member), date, channel (e-mail, Discord, Devpost message), exact quoted text, link if any |
| Where to store the original | owner's private archive; a copy without personal data may be pasted below |

Quoted text (owner to paste):

```
(not yet provided)
```

Until this section is filled, `KIRO_USAGE.md` §2.9 keeps the statement "allowed use for a public app is not confirmed in
Kiro's documentation".
