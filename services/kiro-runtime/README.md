# Kiro Runtime: deployment on the existing Contabo VPS via Coolify

A small separate service that runs the three real Kiro Custom Agents. The app on Vercel calls it with a signed request.
It holds only the shared secret and the Kiro sign-in. No database, S3 or user secret is ever stored there.
Neon, OVH S3 and the other Coolify services are not touched.

Kiro sign-in: GitHub device flow (documented for remote machines, no API key, no browser on the server).
The sign-in is kept in the volume `/data`, so it survives redeploys.

## 1. Coolify (existing server)
1. Project -> New Resource -> Git repository: `oikua66/kiro-property-intelligence`, branch `main`.
2. Build Pack: **Dockerfile**. Base Directory: `/`. Dockerfile Location: `/services/kiro-runtime/Dockerfile`.
3. Ports Exposes: `8080`. Domain: for example `https://kiro-runtime.<your-domain>` (HTTPS by Coolify).
4. Environment variable (secret): `KIRO_RUNTIME_SECRET` = output of `openssl rand -hex 32`. Do NOT set `KIRO_API_KEY`.
5. Persistent Storage: add a **Volume** with destination path `/data`.
6. Limits: 1 CPU, 1 GB RAM. Deploy. `https://kiro-runtime.just2digi.app/health` answers `{"ok":true}`.

## 2. Kiro sign-in (once)
In Coolify open the **Terminal** of this container and run:
```
kiro-cli login
```
Choose **Use with GitHub**. The terminal shows a URL and a one-time code. Open the URL on any device, enter the code,
authorize. Then check:
```
kiro-cli whoami
```
and `https://kiro-runtime.just2digi.app/ready` must answer `{"ready":true}`. (Before sign-in it answers 503; the app then simply shows no specialists.)
The sign-in is stored in `/data`. If it ever expires, repeat this step.

## 3. Vercel (Production)
```
vercel env add KIRO_RUNTIME_URL production      # https://kiro-runtime.<your-domain>
vercel env add KIRO_RUNTIME_SECRET production   # the same value as in Coolify
vercel deploy --prod
```
Without these two variables the app works as before and shows no specialists.

## 4. Check
Demo house -> "Analyse" -> the talk shows "Calling a specialist: ..." and then the specialist cards.
Or, from any computer with the secret in the environment: `KIRO_RUNTIME_SECRET=... node scripts/runtime-smoke.mjs https://kiro-runtime.just2digi.app`.

## Protection
- Every request is HMAC-SHA256 signed (`x-ts`, `x-sig`), 60 s clock window, constant-time compare. The secret never goes to the browser.
- At most `MAX_PARALLEL` (default 2) agents at once, queue `MAX_QUEUE` (12), then 429. A repeated start of the same job does nothing.
- The app starts specialists once per case and at most 30 starts per hour overall.
- Agent runs time out after 240 s. The service runs as an unprivileged user (the container starts as root only to fix the volume owner).
- Agents may only read files and call the calculation MCP server.
