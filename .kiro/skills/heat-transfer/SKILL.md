---
name: heat-transfer
description: Thermal resistance and U-value of layered walls, roofs and floors (EN ISO 6946 simplified) with the u_value MCP tool. Use for "U-value", "R-value", "how well is the wall insulated", "what if we add insulation".
---

# Heat transfer through an element

- R = d / λ per layer (d in m, λ in W/mK); R_T = R_si + ΣR + R_se; U = 1 / R_T.
- Heat flow: walls `horizontal` (R_si 0.13), roof/ceiling `up` (0.10), floor `down` (0.17); R_se 0.04.
- Call `u_value` with the layers; for "what if" add an insulation layer and compare the two results.
- Typical λ (assumptions, say so): solid brick 0.6–0.8; hollow clay block 0.3–0.45; lime-cement plaster 0.7–1.0;
  mineral wool 0.035–0.04; EPS 0.035–0.04; timber 0.13; concrete 2.0.
- Limits: no thermal bridges, no moisture effect on λ, no air layers — state these with the result.
