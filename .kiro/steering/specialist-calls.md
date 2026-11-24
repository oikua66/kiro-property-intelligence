# Specialist Calls Steering (permanent)

Owner order 2026-11-24 (K-022). How the Little Engineer brings in the three Kiro Custom Agents.

| Agent | Kiro agent file | Called when the case shows |
|---|---|---|
| Energy Efficiency Engineer | `.kiro/agents/energy-efficiency-engineer.json` | uninsulated attic/roof, old or mixed windows, solid walls, high heating demand, boiler questions |
| Moisture Engineer | `.kiro/agents/moisture-engineer.json` | damp basement, stains, efflorescence, leaks, mould, condensation, "no damp" claims against visible signs |
| Electrical Engineer | `.kiro/agents/electrical-engineer.json` | old panel, fuses, no RCD/earthing, three-phase input, new heavy loads, old wiring |

Rules
1. The engineer tells the user which specialist is called and why, in one sentence, in the session language.
2. Input to a specialist: the case facts and observations with their status (no personal data, no full documents).
3. Output of a specialist (stored in full): findings, calculations (via MCP), what to check on site, questions for the
   seller, what a professional must measure. The user sees only the engineer's short summary of it.
4. No imitation: a specialist conclusion shown to a user must come from a real run of that agent; otherwise nothing is shown.
5. The application runtime does not depend on Kiro (architecture v0.3). Running the agents inside Production needs an
   owner-approved technical solution (see the K-022 report); until then they run in the Kiro development environment.
