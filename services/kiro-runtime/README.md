# Kiro Runtime: deployment on the existing Contabo VPS via Coolify

What it is: a small separate service that runs the three real Kiro Custom Agents. The app on Vercel calls it with a signed
request. It holds only `KIRO_RUNTIME_SECRET` and `KIRO_API_KEY`. No database, S3 or user secret is ever stored there.
Neon, OVH S3 and the other Coolify services are not touched.

## 1. Secrets (the owner makes them; nobody pastes them into chat)
1. Kiro API key: kiro.dev -> account -> API keys -> create (needs a paid Kiro plan). Copy it once.
2. Shared secret, on any computer: `openssl rand -hex 32`

## 2. Coolify (existing server)
1. Project -> New Resource -> Git repository: `oikua66/kiro-property-intelligence`, branch `main`.
2. Build Pack: **Dockerfile**. Base Directory: `/`. Dockerfile Location: `/services/kiro-runtime/Dockerfile`.
3. Ports Exposes: `8080`. Domain: for example `https://kiro-runtime.<your-domain>` (Coolify issues HTTPS).
4. Environment Variables (mark both as secret):
   - `KIRO_RUNTIME_SECRET` = the value from step 1.2
   - `KIRO_API_KEY` = the Kiro key
   - optional: `MAX_PARALLEL=2`, `MAX_QUEUE=12`
5. Resource limits: 1 CPU, 1 GB RAM. Deploy. `https://<domain>/health` answers `{"ok":true}`.
6. No persistent storage and no other ports.

## 3. Vercel (Production)
```
vercel env add KIRO_RUNTIME_URL production      # https://kiro-runtime.<your-domain>
vercel env add KIRO_RUNTIME_SECRET production   # the same value as in Coolify
vercel deploy --prod
```
Without these two variables the app works as before and shows no specialists.

## 4. Check
`curl https://<domain>/health` -> ok. In the app: demo house -> "Analyse" -> the talk shows "Calling a specialist: ..."
and then the specialist cards.

## Protection
- Every request is HMAC-SHA256 signed (`x-ts`, `x-sig`), 60 s clock window, constant-time compare. The secret never goes to the browser.
- At most `MAX_PARALLEL` agents at once, queue `MAX_QUEUE`, then 429. A repeated start of the same job does nothing.
- The app starts specialists once per case and at most 30 starts per hour overall.
- Agent runs time out after 240 s; the container user is not root; agents may only read files and call the calculation MCP server.
