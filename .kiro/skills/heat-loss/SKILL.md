---
name: heat-loss
description: Estimate transmission and ventilation heat losses of a house element or room for a buyer, with the little-engineer-calc MCP tools. Use for "heat loss", "how much heat goes through the roof/walls/windows", "heating demand".
---

# Heat loss (preliminary)

1. Collect per element: area A (m²), U-value (W/m²K) — from documents, or from `u_value` with stated layers, or a typical
   value clearly labelled "typical assumption" with its source.
2. Design temperatures: inside 20 °C; outside for central Serbia −12 °C (state it); heating degree-days ≈ 2800 K·day if
   a seasonal figure is wanted (state it as an assumption).
3. Call `heat_loss` per element; `ventilation_loss` with volume V and air changes n (old leaky windows ≈ 0.8–1.0 1/h, sealed ≈ 0.5).
4. Present: element, A, U, Φ (W), share of the total. Rank the largest losses. No costs, no certificate.
5. Missing area or U → write which input is missing; do not calculate.

Typical U-values for a 1980s Serbian house (assumptions, not facts): uninsulated pitched roof/ceiling 1.0–1.6;
solid brick 25 cm 1.5–1.7; old double wooden windows 2.5–3.0; PVC double glazing 1.3–1.6.
