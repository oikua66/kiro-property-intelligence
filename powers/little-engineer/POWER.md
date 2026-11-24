---
name: little-engineer
displayName: Little Engineer
description: Engineering toolkit for checking a house or flat before buying — deterministic calculations (U-value, heat loss, ventilation loss, dew point, surface condensation, electrical load) over MCP, three specialist agents (energy, moisture, electrical) and the methods they follow.
keywords: [house inspection, heat loss, u-value, dew point, damp, mould, electrical load, energy efficiency, buyer]
---

# Little Engineer Power

## What it gives
- MCP server `little-engineer-calc` (stdio, no network): `u_value`, `heat_loss`, `ventilation_loss`, `dew_point`,
  `surface_condensation`, `electrical_load`. Every result returns formula, units, assumptions, inputs and result.
- Custom agents: `energy-efficiency-engineer`, `moisture-engineer`, `electrical-engineer` (`.kiro/agents/`).
- Skills: `heat-loss`, `heat-transfer`, `dew-point`, `electrical-loads`, `photo-analysis` (`.kiro/skills/`).
- Steering: engineering methodology, specialist calls, multilingual, engineer character (`.kiro/steering/`).

## When to use
- A buyer asks how much heat goes through the roof, whether the damp corner is condensation, whether the supply is enough
  for a new appliance.
- The Little Engineer finds a moisture, energy or electrical issue and calls the matching specialist.

## Rules
- Calculations only with the MCP tools; say which input is missing instead of guessing.
- Preliminary estimates, never a measurement, a certificate or a legal or valuation conclusion.
- All user-facing text in the session language.

## Setup
`mcp.json` in this folder starts the calculation server with `node`. Requires Node 20+.
