# 02 — Kiroween 2026 Compliance Matrix

Official source: https://kiroween.devpost.com/rules (checked 2026-11-18)
Submission period: October 30 – December 4, 2026, 2 PM Pacific; judging: Dec 16, 2026 – Jan 29, 2027. Verify timezone label in Devpost submission UI; use its countdown as final authority.

| Official requirement | Verified state / gap | Mandatory action |
|---|---|---|
| New project created within competition window; prior work disclosed | Current repo commits found Nov 4; older code provenance not fully audited | Audit first commit history + external copied modules, disclose pre-existing material |
| Substantial Kiro use | Kiro Crew reported; `.kiro/specs` confirmed | Preserve `.kiro` at root; show specs, agents, test runs and actual Kiro contribution in write-up |
| Public open-source GitHub repo, root license, build/run instructions | **Repo private; root LICENSE not found; README outdated** | Audit secrets/assets/licenses; decide suitable OSI license; add LICENSE and complete README; make public only with explicit owner approval |
| Functional application URL, test access | Preview previously covered by Vercel Authentication | Provide judge-accessible demo or test credentials/instructions in private Devpost fields; keep available through Jan 29, 2027 |
| Public YouTube video under 3 min with app working | Not produced | Capture real browser/device workflow, voice/captions in English, upload public, avoid unlicensed third-party media |
| Description and Kiro write-up | Existing README is obsolete | Write accurate English feature statement, Kiro usage details, architecture and limitations |
| English for all submission materials | Multi-language UI envisioned | English presentation and English testing instructions; video subtitled/narrated in English |
| Functional claims must match functioning app | Intake-to-report end-to-end unverified | Complete and manually test same exact path shown to judges |
| Third-party SDK, photos and documents rights | To be audited | Use owned/generated/licensed fixtures; no client data or trademarked promotional assets without rights |
| One of four categories | Frankenstein is tentative | Enter Frankenstein unless evidence favors another; describe integration concretely |

Five equally weighted 20% criteria: Potential Impact, Technological Implementation (quality of Kiro usage), Design, Innovation/Idea, Presentation. There is an initial eligibility pass/fail stage.

## Hard gates before submission
- [ ] Confirm first-party rights and new-work eligibility.
- [ ] Repo public with detectable open-source license and a root `.kiro/` directory.
- [ ] README describes **real** functionality and complete installation/setup.
- [ ] Demo opens and can be tried by judges without paying or exposing secrets.
- [ ] Verify apartment and house paths, persistence, private photo access, export and case isolation.
- [ ] Video under 3:00 publicly available on YouTube, showing actual functionality.
- [ ] English submission, testing credentials/instructions if required, clear Kiro write-up.
- [ ] Keep demo live and free to judges through judging end.

## Caveats
Working code can contain commercial roadmap references; the current submission must not pretend they work. Design produced with external AI tools is compatible with a Kiro-built implementation provided the entrant retains rights. Kiro is not required to be a runtime dependency. "Free for judging" is an official rule; "no payment implementation" is our deliberate scope decision, not a mandatory hackathon restriction.
