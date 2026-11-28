# Third-party licences, service terms and AI runtime options

K-043, 2026-11-28. Research by a Kiro Crew subagent from official sources (URLs inline). Copied unchanged below.
**Not legal advice.** Items marked "not confirmed" must be checked by the owner or a lawyer.


**Not legal advice.** This is a desk check of official sources on 2026-11-28 for a commercial handover. Have counsel confirm before signing. Anything not confirmed is marked **not confirmed**. Repo (read-only): `this repository` (versions from `package.json` / `package-lock.json`).

---

## Part A. Third-party component licences

Licence of the *locked* version is from `package-lock.json`. The official URL is the upstream LICENSE file or the npm registry record, checked 2026-11-28.

| Component (locked version) | Licence | Commercial use | Obligations | Risks / notes | Official source checked 2026-11-28 |
|---|---|---|---|---|---|
| @aws-sdk/client-s3 3.1171.0 | Apache-2.0 | Yes | Keep licence and NOTICE text if redistributed; state changes | Patent-termination clause only | https://registry.npmjs.org/@aws-sdk/client-s3/latest (Apache-2.0); repo https://github.com/aws/aws-sdk-js-v3 (LICENSE not fetched, **not confirmed** beyond npm record) |
| @neon/config 1.11.3 | Apache-2.0 | Yes | As above | Package is a Neon config-as-code tool; the repo's `neon.ts` policy format changes between versions (latest is 1.14.8) | https://registry.npmjs.org/@neon/config/latest (licence Apache-2.0, repo github.com/neondatabase/neon-pkgs) |
| @neon/env 1.6.15 | Apache-2.0 | Yes | As above | Latest is 2.1.11 (major bump). Locked version's own licence field is Apache-2.0 in the lockfile | https://registry.npmjs.org/@neon/env/latest |
| @supabase/supabase-js 2.119.0 | MIT | Yes | Keep copyright + licence notice in redistributed copies | Supabase is a vendor SDK. Check that it is really needed (Neon Auth is the stated sign-in route); drop if unused | https://registry.npmjs.org/@supabase/supabase-js/latest (MIT) |
| @vercel/blob 2.9.0 | Apache-2.0 | Yes | As Apache-2.0 | SDK is free; the *Blob service* is billed and tied to Vercel (lock-in, see Part B). Repo LICENSE.md path returned 404 | https://registry.npmjs.org/@vercel/blob/latest (Apache-2.0) |
| dejavu-fonts-ttf 2.37.3 | Bitstream Vera licence + Arev licence; DejaVu changes public domain | Yes (may be embedded and sold as part of a larger package) | Keep the copyright and permission notice with every copy. Modified fonts must be renamed (no "Bitstream"/"Vera"). Fonts may not be sold by themselves. Names of Gnome/Bitstream may not be used in advertising | Fonts are embedded in generated PDFs: embedding is covered by "reproduce and distribute", but ship the LICENSE text in a third-party notices file. npm field is `SEE LICENSE IN README.md AND LICENSE` (non-SPDX, scanners flag it) | Read from the installed package `node_modules/dejavu-fonts-ttf/LICENSE`; upstream https://dejavu-fonts.github.io/License.html was **not fetched**, so upstream text match is **not confirmed** |
| pdfkit 0.20.2 | MIT (c) 2014 Devon Govett | Yes | Keep MIT notice | Bundled data: see next row | https://raw.githubusercontent.com/foliojs/pdfkit/master/LICENSE |
| pdfkit bundled AFM files (`js/data/*.afm`, Helvetica, Times, Courier, Symbol, ...) | Header: "Copyright (c) 1985-1997 Adobe Systems Incorporated. All Rights Reserved." (metrics only, not the font programs) | Widely redistributed with pdfkit; the AFM licence terms are **not confirmed** | Keep the Adobe header in the files | Low practical risk (metrics only, no font outlines). The product should render Cyrillic/Serbian with DejaVu, not the Core-14 fonts. Adobe's licence wording for AFM was not located on an official page | Local file header read; no official Adobe licence page checked |
| pdfkit transitive: fontkit 2.0.4, restructure 3.0.2, linebreak, brotli, unicode-trie, unicode-properties | MIT (lockfile) | Yes | MIT notices | `png-js` 2.0.0 in lock has **no licence field**. Newer png-js 3.0.0 is MIT on npm, but 2.0.0 is **not confirmed** | https://registry.npmjs.org/png-js/latest (3.0.0 MIT). Check 2.0.0 package manually |
| pg 8.23.1 | MIT | Yes | MIT notice | None | https://registry.npmjs.org/pg/latest (MIT) |
| qrcode-generator 1.4.4 | MIT (c) 2009 Kazuhiko Arase | Yes | MIT notice | The QR Code name/logo is a Denso Wave trademark; the code itself is free (not verified here, **not confirmed**) | https://raw.githubusercontent.com/kazuhikoarase/qrcode-generator/master/LICENSE |
| typescript 5.9.3 (dev) | Apache-2.0 | Yes | Dev-only, not shipped | Latest is 7.0.2 (Apache-2.0 per npm) | https://registry.npmjs.org/typescript/latest |
| tsx 4.23.15 | MIT | Yes | MIT notice | Dev/test only in `package.json` scripts, but `dev:demo` uses it | https://registry.npmjs.org/tsx/latest |
| jsdom 31.0.0 (dev) | MIT | Yes | Dev-only | Test only | https://registry.npmjs.org/jsdom/latest |
| pg-mem 3.0.14 (dev) | MIT | Yes | Dev-only | Test only | https://registry.npmjs.org/pg-mem/latest |
| @electric-sql/pglite | **Not in lockfile** (0 matches) | n/a | n/a | Upstream is Apache-2.0 (LICENSE fetched; npm 0.6.1 Apache-2.0). Not part of this product | https://raw.githubusercontent.com/electric-sql/pglite/main/LICENSE ; https://registry.npmjs.org/@electric-sql/pglite/latest |
| puppeteer-core | **Not in lockfile** (video recording outside repo only) | Apache-2.0 per npm (25.19.0) | Not shipped | No obligation for the product | https://registry.npmjs.org/puppeteer-core/latest |

**Whole lockfile licence mix** (computed from `package-lock.json`): MIT 177, Apache-2.0 35, ISC 12, BSD-2/3 4, BlueOak-1.0.0 1 (dev), CC0-1.0 1 (dev), 0BSD 1, Public Domain 1 (dev `jsonify`), the dejavu composite licence 1, `png-js` unknown 1. **No GPL/AGPL/LGPL/SSPL in the lockfile.** Action: generate a `THIRD-PARTY-NOTICES` file (MIT/Apache/ISC/BSD notices, DejaVu/Bitstream/Arev text) for production deps and ship it.

### A.2 Demo photos (read from the repo's LICENSES.md; verified via the official Wikimedia Commons API, `extmetadata`, 2026-11-28)

API: `https://commons.wikimedia.org/w/api.php?action=query&prop=imageinfo&iiprop=extmetadata&titles=...`. Licence terms: CC BY 4.0 https://creativecommons.org/licenses/by/4.0/ , CC BY-SA 4.0 https://creativecommons.org/licenses/by-sa/4.0/ , CC BY 2.0 https://creativecommons.org/licenses/by/2.0/ , CC0 https://creativecommons.org/publicdomain/zero/1.0/ (terms known from Creative Commons; those licence pages were **not re-fetched** in this run).

| File | Commons licence (verified) | Attribution required (Commons flag) | Matches repo table? | Note |
|---|---|---|---|---|
| demo-house h1 Beočin 01 | CC BY 4.0, Alexkom000 | yes | yes | Credit author, licence, link, state changes (resized). Commercial use allowed |
| h2 House in Bački Gračac | Public domain | no | yes | Author unknown ("Sors bona assumed"). Public-domain claim rests on Commons' assumption: residual risk, **not confirmed** independently |
| h3 Insulating attic | Public domain (USFWS) | no | yes | US federal work |
| h4 Ausblühungen | Public domain, User:Mattes | no | yes | |
| h5 Broadstairs water-damaged wall | **CC BY-SA 4.0**, Acabashi | yes | yes | **ShareAlike**: a modified (resized/cropped) copy must be offered under CC BY-SA 4.0 or compatible. Putting it in a product report is arguably "use", not necessarily making the whole report an adaptation, but this is a legal judgment. Safest: replace this photo with a CC0/PD one before handover |
| h6 Boiler and Cylinder | CC BY 2.0, Andy Butkaj | yes | yes | Credit required; commercial use allowed |
| h7 Pae 64 fuse box | Public domain, Dmitry G | no | yes | Also used as p5 |
| h8 Old Wooden Window | CC0, freestocks.org | no | yes | |
| p1 Living room (Unsplash) | CC0, Jarosław Ceborski | no | yes | |
| p2 Berlin kitchen | CC0, SmashingIt99 | no | yes | |
| p3 Karlsruhe bathroom | CC0, Lmqay | no | yes | |
| p4 Ceiling sheetrock | CC0, **Tomwsulcer** | no | partly: repo says author "see Wikimedia Commons page" | Fill in author in `fixtures/intake/demo-photos/LICENSES.md` (the file is read-only for this task, so this is a recommendation) |
| p5 Pae 64 fuse box | Public domain | no | yes | |

Attribution rule where required (CC BY 2.0/4.0, CC BY-SA 4.0): title, author, source link, licence, and a note of changes. The product must show these (for example a credits page or report footer) wherever the photos are displayed. `plan.jpg`, `osnova-kuce.pdf`, `izvod-katastar.pdf` are the project's own fictional material (no third-party rights claimed in the repo file). The photos may show identifiable people or private property: not checked, **not confirmed**.

---

## Part B. Terms and limits of services

### B.1 Kiro (CLI / custom agents)
- **What**: AWS agentic IDE/CLI. Headless mode exists: `kiro-cli chat --no-interactive`, auth by stored login or `KIRO_API_KEY` env var, `--agent <name>` for custom agents, `--output-format stream-json`, `--trust-tools` for scoped approvals. Source: https://kiro.dev/docs/cli/headless/ (checked 2026-11-28).
- **Intended use stated in docs**: "run Kiro CLI as part of your CI/CD pipeline to automate code reviews, generate tests, or troubleshoot build failures". Nothing on that page says it may be embedded as an end-user-facing server-side runtime of a SaaS. **Whether a commercial SaaS may use kiro-cli headless as its runtime: not confirmed.** Kiro is a developer tool billed per seat/credits, not a model API with an end-customer resale licence. Source for pricing existence only: https://kiro.dev/pricing/ (page text returned only "Credit pooling for teams of 2 or more"; plan prices **not confirmed**). FAQ mentions tiers Pro, Pro+, Pro Max, Power: https://kiro.dev/faq/ .
- **Account/credits**: requires a Kiro login or an API key generated in the Kiro portal (per docs). Which plan can create API keys: **not confirmed** (the API-key docs page URL I tried returned 404).
- **Terms**: Kiro falls under AWS Service Terms section 50.14 and generative-AI sections: https://aws.amazon.com/service-terms/ . Free tier and individual subscribers: AI content may be stored and used for service improvement unless opted out (section 50.3), Free Tier inputs stored up to 60 days for abuse detection (50.14.2). Data protection page: https://kiro.dev/docs/privacy-and-security/data-protection/ . Per-user-type details for paid tiers beyond the excerpt: **not confirmed**.
- **Lock-in/fit**: model choice limited to Kiro's catalogue (Auto mix); no EU data-residency statement found. **Recommendation**: use Kiro as a *development* tool, not as the product's production runtime, unless AWS confirms in writing.
- Structured output / tool calling / MCP: Kiro supports MCP servers and custom agents (https://kiro.dev/docs/cli/headless/ mentions MCP startup flags); it exposes no JSON-schema response API, so it is not a drop-in model endpoint.

### B.2 Vercel
- **Hobby**: the Terms of Service state "You shall only use the Services under a Hobby plan for your personal or non-commercial use." Source: https://vercel.com/legal/terms (section on plans, checked 2026-11-28; also the "Fair Use" anchor linked from https://vercel.com/docs/limits/fair-use-guidelines ). **Confirmed: a commercial product must be on Pro or Enterprise.**
- **Pro limits that matter**: function max duration 300 s default, **800 s max GA** on Pro/Enterprise, 1800 s beta; Hobby is capped at 300 s. Memory up to 4 GB on Pro (2 GB Hobby). Request body 4.5 MB default. Bundle 250 MB. Source: https://vercel.com/docs/functions/limitations (last_updated 2026-08-24) and https://vercel.com/docs/functions/configuring-functions/duration . Default region `iad1` (US), changeable: same limitations page. Pro price per seat: **not confirmed** here.
- **AI Gateway**: no markup, no platform fee on tokens, pay provider list price from prepaid credits: https://vercel.com/docs/ai-gateway/pricing . ZDR and regional hosting pages exist (https://vercel.com/docs/ai-gateway/capabilities/zdr); exact EU options **not confirmed**.

### B.3 Neon
- Free plan is permanent, no card; 1 GB Postgres storage per project, 100 CU-hours, 5 GB egress, 6-hour history, community support only, no uptime SLA. Launch/Scale are pay-as-you-go (Launch about $15/month for a small intermittent DB; Scale adds SOC 2, SLA, IP allow, HIPAA). Source: https://neon.com/pricing (last updated 2026-11-04). Neon states ISO 27001/27701, SOC 2 audit, GDPR compliance there.
- **Commercial use on Free**: the pricing page positions Free for "prototypes, side projects, and small teams"; an explicit ban on commercial use was **not found** and the terms page was **not fetched** (https://neon.com/terms **not confirmed**). For production with customer data, use Launch or Scale (backups, history window, support).
- Neon Auth (Managed Better Auth) is part of the platform: same page. EU region availability (e.g. AWS eu-central-1): **not confirmed** from this page.

### B.4 OVHcloud Object Storage
- **Not confirmed.** I did not fetch OVHcloud's terms in this run. Expected from the product: S3-compatible API (the repo uses `@aws-sdk/client-s3`), EU regions. Verify at https://www.ovhcloud.com/en/public-cloud/object-storage/ and the OVHcloud Public Cloud special conditions before handover.

### B.5 OpenAI API
- **Terms**: OpenAI Services Agreement (effective 2026-01-01): customer retains ownership of Input and owns Output; OpenAI uses Customer Content only as necessary to provide the services and comply with law. Source: https://openai.com/policies/business-terms/ . The "no training on API data by default" wording sits in the page's data clause; my regex did not show a "train" hit, so the training statement is **not confirmed from this fetch** (see https://openai.com/business-data/ ).
- **Retention**: abuse-monitoring logs retained up to 30 days by default; Zero Data Retention / Modified Abuse Monitoring available to approved customers: https://platform.openai.com/docs/guides/your-data .
- **DPA**: customers can sign a Data Processing Addendum; **data residency** at rest in Europe (and other regions) for eligible API customers, plus optional in-region GPU inference in Europe: https://openai.com/business-data/ . Eligibility conditions: **not confirmed**.
- Structured outputs (JSON schema, strict), function calling, remote MCP tool support in Responses API: standard features; official pages not fetched in this run, so **not confirmed here** (see https://platform.openai.com/docs/guides/structured-outputs).

### B.6 Anthropic API
- **Terms**: Commercial Terms (effective 2025-06-17): customer retains rights to Inputs and owns Outputs; "Anthropic may not train models on Customer Content from Services". Source: https://www.anthropic.com/legal/commercial-terms .
- **Retention / ZDR**: ZDR available per organization by contacting sales; retention per feature is tabulated at https://platform.claude.com/docs/en/build-with-claude/api-and-data-retention . Default API retention days: **not confirmed** from my extraction.
- **Residency**: `inference_geo` parameter controls where inference runs (per request or workspace default): https://platform.claude.com/docs/en/build-with-claude/data-residency . Whether EU-only inference is offered: **not confirmed**.
- **DPA**: https://www.anthropic.com/legal/dpa returned an empty page in my fetch; DPA availability **not confirmed** (commonly incorporated into Commercial Terms, verify).
- Structured outputs (JSON outputs and `strict: true` tool use) and tool use: https://docs.claude.com/en/docs/build-with-claude/structured-outputs . MCP connector: **not confirmed** here.

### B.7 Google Gemini API
- **Paid vs free**: Unpaid services (AI Studio, unpaid quota): Google uses submitted content and responses to improve products. Paid services: "Google doesn't use your prompts ... or responses to improve our products". Sources: https://ai.google.dev/gemini-api/terms . **Terms require Paid Services only when making API clients available to users in the EEA, Switzerland, or the UK** (same page). Free tier is therefore unusable for this product.
- EU data residency / processing location for the Gemini Developer API: **not confirmed** (Vertex AI on Google Cloud is the usual route for regional control; not checked).
- Structured output with JSON Schema: https://ai.google.dev/gemini-api/docs/structured-output . Function calling: https://ai.google.dev/gemini-api/docs/function-calling . MCP client support in SDK: **not confirmed**.

### B.8 Mistral API (EU)
- By default data is hosted in the EEA; an explicit US endpoint exists; some features may transfer data outside the EU to listed subprocessors: https://help.mistral.ai/en/articles/347629-where-do-you-store-my-data . DPA published in the legal centre: https://mistral.ai/terms (lists Commercial Terms of Service, Data Processing Addendum).
- Zero retention options, training-on-data wording: **not confirmed** (commercial terms page returned only navigation).
- Function calling: https://docs.mistral.ai/capabilities/function_calling/ . JSON-schema structured outputs exist per the docs navigation ("Structured Outputs"); details **not confirmed**. MCP: **not confirmed**.

### B.9 Unified model-access layers
| | What it is | Licence / terms | Commercial | Data protection | Lock-in | Structured output | Tool calling | MCP |
|---|---|---|---|---|---|---|---|---|
| **OpenRouter** | Hosted API router to 600+ models, 80+ providers (https://openrouter.ai/pricing) | Terms https://openrouter.ai/terms ; prepaid credits ($5 to $25,000 per purchase); platform fee **5.5% Standard, 8% Business** (pricing page) | Yes | Prompts retained only if you opt in (or for CSAM/legal needs); some "Safety Retention" endpoints may retain for abuse prevention: https://openrouter.ai/docs/guides/privacy/data-collection ; ZDR routing https://openrouter.ai/docs/guides/features/zdr ; In-Region Routing page exists (https://openrouter.ai/docs/guides/features/in-region-routing); EU specifics and own DPA: **not confirmed** | Low (OpenAI-compatible API) but adds a third party in the data path | JSON schema with `strict` supported: https://openrouter.ai/docs/guides/features/structured-outputs (per-model support varies) | Yes: https://openrouter.ai/docs/guides/features/tool-calling | Not a client; OpenRouter docs list an MCP developer tool (**not confirmed** as client) |
| **LiteLLM** | Open-source SDK + self-hosted proxy "AI Gateway" and MCP Gateway (https://docs.litellm.ai/docs/simple_proxy , https://docs.litellm.ai/docs/mcp ) | MIT except the `enterprise/` directory under a separate licence: https://raw.githubusercontent.com/BerriAI/litellm/main/LICENSE | Yes (MIT part); enterprise features need a commercial licence | Self-hosted, so you control residency; you still need each provider's DPA | Low | Passes provider features through | Yes | MCP gateway: yes (docs) |
| **Vercel AI SDK** | Open-source TypeScript library, provider-agnostic | Apache-2.0 (c) Vercel: https://raw.githubusercontent.com/vercel/ai/main/LICENSE | Yes | Library only; data goes to whichever provider you configure | Low (swap provider in one line) | `generateObject`/structured data docs: https://ai-sdk.dev/docs/ai-sdk-core/generating-structured-data (nav confirmed) | Yes (Tool Calling docs) | MCP client: https://ai-sdk.dev/docs/ai-sdk-core/mcp-tools |
| **Vercel AI Gateway** | Hosted model router tied to a Vercel team | No markup/platform fee, provider list price, prepaid credits: https://vercel.com/docs/ai-gateway/pricing | Yes (Pro team, since Hobby is non-commercial) | Zero Data Retention, Disallow Prompt Training, Regional Hosting/Inference, Provider Allowlist exist as features (https://vercel.com/docs/ai-gateway/capabilities/zdr and sidebar); EU details **not confirmed** | Medium (Vercel account) | Via AI SDK / OpenAI-compatible APIs | Yes | Via AI SDK |
| **Amazon Bedrock** | AWS managed multi-vendor model service | AWS Service Terms https://aws.amazon.com/service-terms/ (Bedrock listed as AI Service, section 50) | Yes | Model providers have no access to Bedrock logs or customer prompts (model deployment accounts): https://docs.aws.amazon.com/bedrock/latest/userguide/data-protection.html ; EU regions and exact retention: **not confirmed** here | Medium (AWS account, AWS-only model catalogue; includes Anthropic, Mistral, Amazon models, availability per region varies, **not confirmed**) | Yes: structured outputs with JSON schema https://docs.aws.amazon.com/bedrock/latest/userguide/structured-output.html | Yes (client-side and server-side tool use): https://docs.aws.amazon.com/bedrock/latest/userguide/tool-use.html | Not confirmed as a native client |

---

## Part C. Direct provider API vs unified layer

Scores are my judgment from the sources above, not measured benchmarks. "EU" = ability to keep processing in the EU with a DPA.

| Criterion | Direct provider API (OpenAI / Anthropic / Gemini / Mistral) | OpenRouter | LiteLLM self-hosted | Vercel AI SDK + AI Gateway | Amazon Bedrock |
|---|---|---|---|---|---|
| Vendor independence | Low per provider; code per SDK | High (one API, many models) but dependence on OpenRouter | High (you own the proxy, MIT) | High at code level (SDK Apache-2.0); Gateway ties billing to Vercel | Medium (AWS lock, multi-model) |
| Cost | Provider list price | List price + 5.5% platform fee | List price + your hosting/ops | List price, no markup | List price (AWS pricing; **not confirmed** here) |
| Privacy / EU | Best control: sign each DPA; Mistral EEA default, OpenAI EU residency (eligible), Gemini paid-only for EEA | Extra processor; ZDR/in-region features exist; EU DPA **not confirmed** | Strong: you host (EU region), still need provider DPAs | ZDR/regional hosting exist; EU **not confirmed** | Strong AWS DPA/EU regions (region list **not confirmed**) |
| Structured outputs | Native, most reliable (strict JSON schema) | Passed through, model-dependent | Passed through | Normalised by the SDK | Native structured outputs |
| Tool calling | Native | Yes | Yes | Yes | Yes |
| MCP client | Provider-specific | Not a client | MCP gateway | Yes (SDK) | Not confirmed |
| Operational burden | Low per provider; multiplies with providers | Lowest (hosted) | Highest (run, patch, scale a proxy) | Low | Medium (IAM, regions, quotas) |
| Fit for Vercel serverless | Good, but long calls may reach the 300 s Hobby / 800 s Pro cap (https://vercel.com/docs/functions/limitations); I/O wait does not count as Active CPU | Same cap | Needs separate host (cannot run inside a function) | Best fit: streaming, same platform | Works from Vercel via AWS SDK; adds credentials handling |

**Neutral recommendation (no mandatory vendor):**
1. Put the model call behind a **thin internal interface** (one function: prompt + JSON schema + tool list in, validated object out), with deterministic engineering tools implemented as plain functions or an MCP server the app owns. This keeps every option above open.
2. Implement it with the **Vercel AI SDK (Apache-2.0)** or plain provider SDKs. The SDK is only a library, so it adds no data processor and no fee, and it has structured output, tool calling and an MCP client.
3. Start with **one direct provider that offers an EU path and a DPA** (Mistral EEA by default; OpenAI with Europe data residency if eligible; Gemini only on paid tier; Anthropic after the DPA/EU question is answered). Add a second provider behind the same interface as fallback.
4. Use a gateway only when it earns its place: **LiteLLM self-hosted** if the client wants a single audited egress point and has ops capacity; **Vercel AI Gateway** or **OpenRouter** for fast multi-model switching (OpenRouter's 5.5% fee and extra processor must be accepted in the DPA register); **Bedrock** if the client is already on AWS and wants one AWS contract.
5. Keep long reasoning or report jobs under the function limit (800 s on Pro) by streaming or splitting work; do not rely on Kiro CLI as the production runtime.

---

## Blockers and open items for commercial handover
1. **Vercel Hobby cannot host the commercial product** (ToS: personal/non-commercial only). Move to Pro or another host.
2. **Kiro CLI as a server-side SaaS runtime: not confirmed.** Docs describe CI/CD use. Get written confirmation from AWS/Kiro or do not use it in production.
3. **Gemini free tier is not allowed** for EEA/CH/UK users (paid tier required).
4. **Photo h5 is CC BY-SA 4.0** (ShareAlike): replace or comply; **CC BY** photos (h1, h6) need visible attribution in the product. Fill the missing author for p4 (Tomwsulcer).
5. **DejaVu/Bitstream notice and a THIRD-PARTY-NOTICES file** are required for shipped fonts and MIT/Apache deps. `png-js` 2.0.0 and Adobe AFM headers have unconfirmed licence terms.
6. **Not confirmed in this run**: OVHcloud terms, Neon commercial-use wording on Free, Neon/OpenAI/Anthropic/Gemini/Bedrock EU residency details, Anthropic DPA page, Mistral ZDR wording, Kiro paid-plan API-key rules.
