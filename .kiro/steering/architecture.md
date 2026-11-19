# Architecture Steering

- Approved architecture: package v0.2 (`docs/architecture/v0.2/`). Package v0.3 (`docs/architecture/v0.3-proposed/`) is PROPOSED and not binding until the owner approves it.
- Keep the existing infrastructure: Vercel (web/API), Neon PostgreSQL, private OVHcloud S3. VPS/Coolify only on measured need (v0.2 03).
- Working category: Frankenstein.
- Preserve modular boundaries.
- Kiro orchestrates the system; product modules remain independently reusable.
- M0 Property Record v0.1 is frozen for initial implementation.
- Optional modules must never become required dependencies of P0.
- HTML is presentation, never the source of truth.
- Search must not write directly to persistent Property Record.
- Cross-module persistent data must conform to versioned contracts.
- Roadmap items (delegates, agencies/B2B, report resale, specialists, M11 legal review, payments) stay in the architecture; never remove one without an owner decision.
