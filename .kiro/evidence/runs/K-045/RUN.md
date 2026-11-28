# K-045 run note: final pre-publication cleanup

Agent-written (Kiro Crew coordinator session, 2026-11-28). Evidence class: agent note without session export.
No push, deploy, DNS change, publication or tag. No AI call.

## Image review (subagent 14f13ab6, read-only)
- Reviewed: 131 tracked evidence files (125 PNG, 6 PDF) in `.kiro/evidence/runs/K-018/*` and `K-020/*`, plus 16 fixture images and 3 SVGs.
- Git history: no image or PDF was ever deleted (`git log --all --diff-filter=D`), so nothing exists only in history.
- Verdict: OK to publish. No OTP code, token, signed URL, address bar, service dashboard, connection string, bucket name, server IP, real face, real address or private message.
- Low items kept: disposable test inboxes on the K-018 sign-in screens; an `example.org` address; a Vercel deployment id in one file name (`K-018/kcf-001`); `h3.jpg` shows a person in a protective suit, face not identifiable (public domain).
- Limits: lower parts of the tallest screenshots checked by OCR; very narrow K-020 crops partly unreadable; PDFs checked as text.

## Changes
| Item | Files |
|---|---|
| Legacy routes retired (410, no env read) | `api/p0.ts`, `api/search.ts`; UML label `docs/architecture/uml/component.puml` |
| Licence and notices | `LICENSE` (MIT, owner approval pending), `THIRD-PARTY-NOTICES.md` |
| Approved character SVGs | `docs/assets/characters/*.svg` (6 poses); `docs/design/` ignored |
| Config templates | `.gitignore` (`!.env.example`, `docs/design/`), `.env.example` (placeholders only, all product names) |
| Local path removed | `fixtures/intake/demo-house/make-docs.mjs` (font path relative to the repo) |
| Records | `docs/handover/KIRO_RUNTIME_DECISION.md`; docs updated: README, docs/README, HANDOVER, KIRO_USAGE, TECHNICAL_REFERENCE, REPO_PUBLIC_READINESS, MATERIALS_ARCHIVE |

## Checks
- `env -i PATH HOME npm test`: EXIT 0, 332 tests, 314 pass, 0 fail, 18 skipped (offline).
- `node scripts/check-translations.mjs`: translations complete.
- Local call of the two retired handlers: both 410 `{"error":"retired"}`.
