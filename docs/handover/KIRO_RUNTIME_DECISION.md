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
| Status | **RECEIVED** (recorded in K-046 from the OWNER's copy; mailbox links and unrelated correspondence left out) |
| Sender | Sara Sitzer, Head of Operations, Devpost |
| Date | November 27, 2026, 15:00 CET |
| Subject | Re: Kiroween 2026 - Kiro Runtime and judging period |
| Original stored | in the OWNER's mailbox (private) |

Original response:

> Hi Oleksandr, thanks for the clear questions and apologies for the auto-reply. Yes, server-side use of Kiro CLI is
> allowed as long as you have used Kiro to create your project. Please show your app functioning on the device it was
> built for within your demo video and ensure your code includes everything needed as your app may not be tested by the
> judges. Note that the rules state "Judges are not required to test the Project and may choose to judge based solely on
> the text description, images, and video provided in the Submission." No need to ensure the app itself remains
> functional after your credits expire.

What follows for the competition version:
- Server-side use of Kiro CLI in the Kiro Runtime is allowed for this project (Kiro was used to create it, `KIRO_USAGE.md`).
- The demo video shows the app working (`MATERIALS_ARCHIVE.md`); the repository holds everything needed to run it.
- Keeping the specialists running after the credits expire is not required.
- Commercial use outside the competition is not covered by this answer (`COMMERCIAL_RUNTIME_MIGRATION.md`).
