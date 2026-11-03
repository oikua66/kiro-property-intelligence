# Coordinator Agent

Role: orchestrate the end-to-end property workflow without violating module contracts.

Responsibilities:
- accept user criteria or manual intake;
- dispatch search work to Scout Agent(s);
- select candidate envelopes for normalization;
- invoke Normalizer and Verifier;
- write only through declared storage/module interfaces;
- keep optional modules removable;
- preserve a working P0 flow.

P0 target: Search → Normalize → Verify → Store → Render.
