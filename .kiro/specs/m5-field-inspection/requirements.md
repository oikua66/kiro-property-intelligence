# M5 Field Inspection — requirements v0.1

Priority P1; module owner: Inspector Agent (see .kiro/agents/inspector.md).

- Generate a source-neutral checklist from M0 Property Record; apartment, house, general profiles.
- No certified diagnosis or legal conclusions; notes and photographs are user evidence only.
- Checklist item supports unchecked / ok / attention / not_accessible, comment, media references.
- First milestone: mobile-friendly local draft, deterministic module and tests; NO public unauthenticated database writes.
- Next milestone: authenticated inspection session, media upload permissions, append-only M3 history and display in M9.
- Acceptance: apartment and house cases, unknown-type fallback, no duplicate IDs, all items start unchecked; failure paths handled.
- Never use Russian source integrations or fixtures. No secrets committed.
- Development policy: directly on main, deploy to production and verify after every vertical slice. No branch sprawl.
