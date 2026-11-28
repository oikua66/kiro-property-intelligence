# Repository public-readiness audit

K-043, 2026-11-28. Read-only audit by a Kiro Crew subagent of all 291 commits (`git rev-list --all`) and the working tree.
No secret values are reproduced here (masked hints only). Additions by the coordinator are in section 11.

Repo: this repository. 291 commits in `--all` (main, feat/k-002-neon), 2026-11-03 .. 2026-11-27. Two author identities (the owner's personal Gmail address x290, consulting@koretskiy.com x1). The Neon MCP server was unavailable in this session (not needed).

## 1. Summary verdict
**NOT READY (conditional): no secrets found, but several items need an OWNER decision first.**
- No real secret in any commit or in the working tree (cloud/S3 keys, sk- keys, DB URLs with passwords, JWTs, GitHub/Vercel tokens, private keys, bypass values, presigned URLs: none). Only fake test values.
- No .env file was ever committed (only `.env.example`, placeholders only).
- Blockers: (a) no LICENSE file (README says "to be chosen by owner"); (b) the owner's personal gmail is in all commit metadata (decision); (c) demo-photo licence gaps (p4.jpg author missing; CC BY / CC BY-SA attribution and share-alike need confirming); (d) untracked docs/design/ is covered only by .vercelignore/.kiroignore, not .gitignore: review before `git add`.
- Low: infrastructure identifiers disclosed (section 5).

## 2. Secrets in history
| Type | Path | Commit | In HEAD | Masked hint |
|---|---|---|---|---|
| none real | - | - | - | - |
| Fake OpenAI-style test key (false positive) | tests/modules/inspection-case/translation/provider.test.ts:7 | ~153 commits (all of 2026-11) | yes | `sk-t...` |
| Fake S3 creds in test (false positive) | tests/modules/inspection-case/evidence/s3.test.ts:22 | multiple | yes | `test...` |
| Fake guest token in UI tests (false positive) | tests/modules/materials/entry.test.ts:102, landing.test.ts:122 | multiple | yes | `gues...` |
| Fake DB URLs `user:pw@...`, `u:p@...` (false positive) | tests/modules/storage/endpoint*.test.ts, S3 endpoint test | multiple | yes | `pw` / `p` |

Env-type files ever added (`git log --all --diff-filter=A --name-only`): only `.env.example`. Largest blobs: ~1.7 MB PNG screenshots in .kiro/evidence/runs/K-018 and fixtures/intake/demo-house.ts (base64 licensed photos, 1.6 MB). No archives, private keys, DB dumps or video.
`.env.example` in all revisions: only `replace...` placeholders for SUPABASE_SERVICE_ROLE_KEY, DIM_RIA_API_KEY, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY.

## 3. Secrets in working tree
Tracked files (647) and untracked docs/design/: no secrets. `scripts/live-otp-scenario.ts:11` reads the Vercel bypass header value from an env var (no value in code). Docs mention env var NAMES (KIRO_API_KEY, KIRO_RUNTIME_SECRET, CASE_API_TOKEN) only. Evidence JSON/MD contain no tokens or case-token URLs.

## 4. Personal / confidential data
- Emails: consulting@koretskiy.com (allowed); `*.test@example.org` (fictional); `auth@mail.myneon.app` (Neon Auth sender, public); `info@kvadrat-test.rs` (fictional). No other real addresses.
- **Git metadata: the owner's personal Gmail address in 290 commits. OWNER decision**: accept, or rewrite history (not performed).
- Phones and names: only fictional (`+381 21 555 0101`, "Agencija Kvadrat Test", "Petar Test"). Demo house/apartment declared fictional. No real person names found.
- Absolute local path with OS username: fixtures/intake/demo-house/make-docs.mjs:10-11 (`/Users/kore.../DejaVuSans*.ttf`). Safe fix.
- .kiro/evidence/** (160 files; screenshots/PDFs; OTP-flow screens in K-018/published-otp): binaries NOT visually inspected. They may show test-inbox e-mails or OTP codes. OWNER should skim before publishing.
- docs/design/ (untracked): text grep found no secrets; no visual review.
- Evidence texts mention Vercel/GitHub account name `oikua66` (identity disclosure, low).

## 5. Private links / identifiers
- No presigned URLs, no `?token=`/bypass query strings, no share links with tokens.
- Public URL kiro-property-intelligence.vercel.app (intended).
- Preview hosts: yle-k018-preview.vercel.app (9), kiro-property-intelligence-<hash>-oikua66.vercel.app (6), ~40 `dpl_...` deployment IDs in .kiro/evidence. Not secrets; low risk.
- Infra identifiers (not credentials): a legacy Supabase project URL and the S3 endpoint/bucket names in `.env.example` (replaced by placeholders in K-045), the OVH S3 endpoint host in code and evidence, Neon branch/endpoint IDs in code (`modules/storage/endpoint-guard.ts`, needed by the guard) and evidence. Docs mention two other private repositories of the owner by name.

## 6. Licences of demo materials
- demo-house/LICENSES.md: h1 CC BY 4.0 (Alexkom000), h2 PD (author unknown, "sors bona" assumed), h3 PD, h4 PD, h5 **CC BY-SA 4.0** (Acabashi), h6 **CC BY 2.0** (Andy Butkaj), h7 PD, h8 CC0; plan.jpg and two PDFs generated/fictional. Every file listed: complete.
- demo-photos/LICENSES.md: p1-p5 all listed (CC0/PD). **Gap: p4.jpg author "see Wikimedia Commons page".**
- fixtures/intake/demo-house.ts carries credits in code (photo-1 CC BY, photo-5 CC BY-SA, photo-2 author unknown).
- Open: CC BY-SA share-alike for the resized h5; h2 PD claim rests on an assumption; p4 author missing.

## 7. .gitignore / .env.example
- .gitignore: .env, .env.local, .env.*.local, .env.k002, `.env*` (also matches tracked .env.example; add `!.env.example`), node_modules/, artifacts/, .DS_Store, .neon, .local-evidence/, .local-report/, .vercel.
- `git check-ignore` confirms ignored: .local-report, .local-evidence, .env, .env.local, .env.k002.
- Ignored local sensitive files present (names only): .env.k002, .env.local, .neon, .vercel/, .local-evidence/, .local-report/. None tracked or in history.
- .env.example: placeholders only; includes legacy Supabase URL and S3 bucket/endpoint names.
- docs/design/ untracked and not gitignored.

## 8. Missing LICENSE
No LICENSE/COPYING file. README.md:39-41: "Licence: to be chosen by the owner before the repository is made public."

## 9. Recommended actions
1. Choose and add a LICENSE (e.g. MIT/Apache-2.0); update README lines 39-41. **Needs OWNER decision**.
2. Decide on the commit e-mail the owner's personal Gmail address (keep, or rewrite history / publish as a fresh repo). **Needs OWNER decision**.
3. Fill p4.jpg author; verify h2, h5, h6 attribution/share-alike; add a third-party notice. **Safe doc-only fix** (replacing photos = OWNER).
4. Skim .kiro/evidence/runs/K-018/published-otp/*.png and screens for visible e-mails/codes. **Needs OWNER decision** (removal from history needs a rewrite).
5. Review docs/design/ before adding, or add it to .gitignore. **Needs OWNER decision**.
6. Replace hard-coded `/Users/<name>/` font paths in make-docs.mjs. **Safe fix**.
7. Add `!.env.example` to .gitignore. **Safe fix**.
8. Optional: genericize the Supabase URL / OVH bucket in .env.example and scrub dpl_/preview hostnames. **Needs OWNER decision** (history keeps them anyway).
9. No credential rotation needed.

## 10. Commands run
- `git status --short; git rev-list --all | wc -l; git branch -a; git remote -v; ls -a; git ls-files | wc -l`
- `git log --all --diff-filter=A --name-only --format= | grep -iE '\.env|\.pem|\.key|...'`
- `git check-ignore -v .local-report .local-evidence .env .env.local .env.k002`
- `git grep -InE '<secret regex>'` on the working tree, and the same per commit via `for c in $(git rev-list --all)` (output masked, deduplicated)
- `git show <c>:.env.example` for all commits (masked)
- `git grep -ohIE` for emails, phones, hosts, `(prj_|team_|dpl_|ep-|br-)` IDs, `/Users/`
- `git rev-list --objects --all | git cat-file --batch-check ... | awk size>500000`; `git log --all --name-only | grep -iE '\.(png|jpg|pdf|zip|...)$'`
- `git log --all --format='%an <%ae>' | sort | uniq -c`
- Read: .gitignore, .env.example (masked), both LICENSES.md, README.md head
Limits: images/PDFs not visually inspected; regex may miss unusual formats; docs/design/ not deeply reviewed.

## 11. Coordinator additions (K-043)
- Branches: `main` and `feat/k-002-neon` exist; both were scanned. Remote `origin/main` = local `main` = `b15fba6` before K-043.
- Visual sample of `.kiro/evidence/runs/K-018/published-otp/`: the sign-in screens show a disposable test mailbox
  (`yle-k018-…@…`) and an empty code field. No personal mailbox or real code seen in the sample. The other evidence
  images (about 130) were not all opened: the owner should skim them before the repository is made public.
- Done in K-043 (documentation only): the author of `p4.jpg` is now filled in `fixtures/intake/demo-photos/LICENSES.md`.
- Not done (outside a documentation task, or needs the owner): LICENSE file, `!.env.example` in `.gitignore`,
  local font paths in `fixtures/intake/demo-house/make-docs.mjs`, replacing photo h5 (CC BY-SA 4.0), visible photo credits
  in the product, a `THIRD-PARTY-NOTICES` file, generic values in `.env.example`, history rewrite for the commit e-mail.

## 12. Verdict for the owner
No secret has to be rotated. The repository can be made public after the owner decides items 1, 2, 4 and 5 of section 9
(licence, commit e-mail, evidence images, `docs/design/`). Visibility is not changed and history is not rewritten without
the owner.
