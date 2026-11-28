# Commercial fork plan: `your-little-engineer`

K-044: the repository name is `your-little-engineer` (MASTER order K-044; K-043 used `your-little-engineer`).

Status: K-043, 2026-11-28. Instructions only. **Do not create the repository, projects or accounts until a separate owner
order.** The competition repository and its Production stay unchanged.

## 1. Principles
- Start point: tag `kiroween-2026-final` (after the owner creates it, `COMPETITION_RELEASE.md` §6).
- New **private** repository `your-little-engineer`, one working branch `main`.
- Nothing is shared with the competition setup: own Vercel project, own environment, own database, own object storage,
  own keys, own Runtime, own domain. No competition Kiro credits.
- No client data and no secrets are copied. Demo data are fictional and may be copied.

## 2. Create the repository (keeps the history up to the tag)
```bash
# on the owner's machine, in an empty folder
git clone --no-local --single-branch --branch main \
  https://github.com/oikua66/kiro-property-intelligence.git your-little-engineer
cd your-little-engineer
git checkout -B main kiroween-2026-final      # the fork starts exactly at the frozen version
git remote remove origin
# create the empty private repo your-little-engineer on GitHub (owner), then:
git remote add origin https://github.com/<owner>/your-little-engineer.git
git push -u origin main
git push origin kiroween-2026-final            # keeps the reference point
```
- History: the full history up to the tag is kept (development record, evidence). If the owner wants a clean start
  without the personal commit e-mail, use a squash start instead (`git checkout --orphan main && git commit`) and keep the
  competition repo as the archive. Owner decision.
- Delete `feat/k-002-neon` from the fork (not needed).
- Branch protection on `main`: required checks = `npm test`.
- First code change in the fork: allow the new Neon endpoint in `modules/storage/endpoint-guard.ts` (IDs are hard-coded;
  `NEON_ALLOWED_ENDPOINT` only narrows). See `OPERATIONS_RUNBOOK.md` §1.

## 3. Separate services

| Part | Competition (unchanged) | Commercial (new) |
|---|---|---|
| Vercel | project `kiro-property-intelligence`, Hobby/Pro as now | new project `your-little-engineer`, **Pro** (Hobby is non-commercial, `THIRD_PARTY_LICENCES.md` B.2) |
| Environments | Production only | Development + Production with CI/CD (v0.3 rev2 R3), each with its own env vars |
| Database | Neon project of the competition | new Neon project (paid plan with backups and history); run all migrations of `infra/database/` from zero; no data copy |
| Object storage | OVH bucket and prefix of the competition | new private bucket (OVH or other S3-compatible); new access key with access to this bucket only |
| AI keys | competition OpenAI key | new keys per provider, owned by the commercial entity; DPA signed |
| Specialist Runtime | Kiro Runtime on the VPS, personal Kiro sign-in | new runtime without Kiro (`COMMERCIAL_RUNTIME_MIGRATION.md`), own host, new `KIRO_RUNTIME_SECRET` (rename allowed later) |
| Domain | `property.just2digi.app` | new domain or subdomain chosen by the owner |
| Auth (Neon Auth) | competition config | new Neon Auth instance in the new Neon project |

Env var names are listed in `TECHNICAL_REFERENCE.md` §11.5. Create every secret new; never copy values from the
competition project (`vercel env pull` from the competition project is not allowed for the fork).

## 4. First changes in the fork (separate owner-approved tasks)
1. `README.md`, `package.json` name, product URLs, legal texts (lawyer review), licence of the commercial code.
2. Turn the demo module off in Production: `DEMO_MODE_ENABLED=false`. Remove it later with the checklist in
   `TECHNICAL_REFERENCE.md` §9.5.
3. Runtime migration (`COMMERCIAL_RUNTIME_MIGRATION.md` stages 1–6).
4. Replace demo photo h5 (CC BY-SA) and add visible credits / `THIRD-PARTY-NOTICES`.
5. Open legal items O6/O7 (controller, regions, DPA, retention) before real paying clients (`.kiro/steering/privacy.md`).
6. Payments stay roadmap until a separate decision (M12 is roadmap only in the competition architecture).

## 5. Keeping the competition Production safe
- No shared env var, database, bucket, key or Runtime between the two projects.
- The fork's Vercel project is connected only to `your-little-engineer`.
- No commits to `kiro-property-intelligence` after the freeze, except owner-ordered fixes for judging.
- Check after setup: the competition deployment ID and its env vars are unchanged (`npx vercel ls`, Vercel dashboard).

## 6. Acceptance of the fork
- `npm test` green in the fork CI.
- Fork Production starts with an empty database; a new user case works end to end with the fork's own keys.
- The demo house works only while `DEMO_MODE_ENABLED` is on; off in commercial Production.
- No request from the fork reaches the competition database, bucket or Runtime (check the env var values in the fork).
