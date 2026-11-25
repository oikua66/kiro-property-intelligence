# Kiroween 2026 submission checklist (category: Frankenstein)

Sources read on 2026-11-25: the official announcement on the AWS blog ([JP](https://aws.amazon.com/jp/blogs/news/kiroween-2026/)),
Kiro docs on [headless mode](https://kiro.dev/docs/cli/headless/) and [authentication](https://kiro.dev/docs/getting-started/authentication/).
The Devpost pages (`kiroween.devpost.com`, `/rules`) answered HTTP 403 to the tool, so the Official Rules text was NOT read.
Everything marked "verify" must be checked by the owner in the Official Rules before submitting.

## Dates
- Submission period 30 Oct to 4 Dec 2026, deadline 4 Dec 14:00 PT. Only new projects built in that period are eligible.
  First commit of this repository: 2026-11-03. OK.
- 4,000 free Kiro credits: apply in the Resources tab by 1 Dec 12:00 PT; redeem by 4 Dec; they expire 31 Dec.
  The Runtime uses credits, so apply (one per participant).

## Mandatory requirements
| Requirement | State | Action |
|---|---|---|
| Working application | Production, open without sign-up | keep it up through judging (see risks) |
| Public GitHub repository | repo is PRIVATE | owner decision: make public (not done) |
| Open source licence | none in the repo | owner chooses one (not chosen); verify which licences the rules accept |
| `.kiro` in the repo root | present: agents, hooks, skills, specs, steering | keep committed |
| Install and run instructions | README section added (this change) | owner reads it once |
| Third-party material | demo photos are CC0 / public domain / CC BY with credits in `fixtures/intake/demo-*/LICENSES.md`; DejaVu fonts; pdfkit MIT | add attribution to the README when the repo goes public; verify CC BY terms |
| Description of how Kiro was used | table below | copy into the Devpost form |
| Availability during judging | Vercel + Neon + OVH S3 + Kiro Runtime on the VPS | see risks |

## Judging: two stages (stage 1 pass/fail: fits the theme and uses Kiro; stage 2: five criteria, 20% each)
| Criterion | What judges need to see in this product |
|---|---|
| Potential Impact | A real buyer problem (hidden defects, contradicting documents), usable with no sign-up in five languages, concrete numbers the buyer can act on |
| Technological Implementation | Real Kiro Custom Agents called by an app through a signed runtime, MCP calculations, skills and steering loaded by the agents, hooks that record real tool calls, specs and a power |
| Design | The Claude design package, six character poses, one flow, report PDF in 5 languages including right-to-left |
| Innovation / Idea | Frankenstein: a chat character, AI document reading, a team of Kiro agents, deterministic engineering calculators and live translation stitched into one buyer tool |
| Presentation | The 3-minute video (`DEMO-SCRIPT.md`) and the Devpost text |

## Where Kiro is really used (evidence, not file lists)
| Kiro feature | Real use | Evidence |
|---|---|---|
| Custom Agents | three agents run per case through the Runtime on `kiro-cli chat --v2 --agent ...` | live case results; Runtime log lines `job ...` |
| MCP | `little-engineer-calc` server: u_value, heat_loss, ventilation_loss, dew_point, surface_condensation, electrical_load (per-phase) | tool names in each stored result; hook log |
| Skills | five engineering skills listed in the agents' `resources`; an agent run on 2026-11-25 listed dew-point, electrical-loads, heat-loss, heat-transfer, photo-analysis as loaded | run output |
| Steering | twelve steering files loaded by the agents (same run); also governed this development (change-authority, multilingual, ux-flow ...) | `.kiro/steering/`, `KIRO-CREW-FIELD-REPORT.md` |
| Hooks | `postToolUse` hook on each agent appends a line per MCP call (`scripts/hook-tool-use.mjs`, tested locally on V2: the hook fired for `dew_point`); IDE hooks for translation completeness | `~/tool-use.log` (`/data/tool-use.log` in the Runtime) |
| Power | `powers/little-engineer` installed with `kiro-cli powers install` (output: "Installed power little-engineer") | command output |
| Specs | `.kiro/specs/*` including K-020 to K-022 | repo |
| Kiro Crew | this repo was developed in a Crew session (Kiro Crew is the dashboard agent); the product is NOT a Kiro Crew App | see prizes |
| `.kiroignore` | added at the repo root | file |

Not done on purpose: no move of the Runtime from V2 to V3 (owner order); Workflows, Subagent definitions and Tool Use hooks beyond
`postToolUse` are not used. Small additions that would help the demo and need no architecture change: (1) show the hook log line count
on a hidden "How it was made" page; (2) a Kiro Workflow file for the release check; (3) a `preToolUse` hook that refuses calculation calls with missing inputs.

## Does Kiro allow the current server use? (answer: not confirmed)
- Documented: headless mode with `KIRO_API_KEY` (Pro, Pro+, Pro Max or Power accounts only; credits are taken from the subscription).
- Documented: device-flow sign-in (GitHub, Google, Builder ID) on remote machines. Free accounts are not excluded there.
- Not found in the docs: any statement allowing a personal sign-in to serve other people's requests from a public app, or the use of
  the free hackathon credits that way. The current Runtime does exactly that (GitHub sign-in on the VPS, called by the website).
- Recommendation: ask in the Kiro Discord `#kiroween-hackathon` or at the office hours, in writing, before submission. Fallback if
  refused: the three specialists run only in the recorded video and in a "replay" the owner approves (not built, not proposed as default).

## Prizes
| Prize | Fits? | Done | Still needed |
|---|---|---|---|
| Best Demo | yes, no application needed | script | record the video; a strong Presentation score is the selector |
| Bonus Blog Prize (2,000 credits, 100 winners) | yes | nothing written | post on an external blog during the period, state it was written for Kiroween 2026, submit the URL |
| Social Blitz (Pro+ 3 months, 5 winners) | yes | nothing posted | a post starting with `#KiroweenHackathon26` about what Kiro changed in the way you build, with the URL |
| Best Startup Project ($10,000) | only if the owner is a startup founder | not verified | LinkedIn profile and startup site; owner decides |
| Best Kiro Crew App ($1,000) | no: the prize is for apps that run inside Kiro Crew (dashboard pages, agents, skills, MCP, crons) | not applicable | would need a separate Crew app, which was not approved |
| Best Ghost of Kiroween Past, Best Student Project | not applicable | | |

## Risks to decide before submission
1. Repo is private and has no licence: the submission cannot pass without both.
2. Runtime depends on one personal Kiro sign-in and its credits. If credits run out, specialists stop; the rest of the app works.
3. Guest limits (5 new cases per hour per address, 60 per hour overall) can block judges who arrive together. The owner may raise them; not changed here.
4. Production stays on Vercel/Neon/OVH accounts of the owner; keep them paid and unchanged until results are announced.
