# Architecture Steering

- Working category: Frankenstein.
- Preserve modular boundaries.
- Kiro orchestrates the system; product modules remain independently reusable.
- M0 Property Record v0.1 is frozen for initial implementation.
- Optional modules must never become required dependencies of P0.
- HTML is presentation, never the source of truth.
- Search must not write directly to persistent Property Record.
- Cross-module persistent data must conform to versioned contracts.
