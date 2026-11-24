---
name: electrical-loads
description: Connected power, simultaneous demand and current per phase against the main breaker with the electrical_load MCP tool. Use for "is the supply enough", "can I add a heat pump / induction hob / EV charger", three-phase questions.
---

# Electrical loads

1. Collect appliances with power (W): stated by the user, or typical (state it): oven 3000–3500, induction hob 7000,
   water heater 2000–3000, washing machine 2000, dishwasher 2000, heat pump 3000–5000, EV charger 7400/11000.
2. Supply: phases (1 or 3), main breaker (A). Serbia: 230 V single phase, 400 V three phase.
3. Call `electrical_load` with diversity 0.6 (household) unless the user asks for all-on; read utilisation and over_limit.
4. Report: connected power, estimated demand, current, share of the main breaker. Not a measurement; a licensed electrician
   confirms with the supplier's allowed power and an installation test.
5. Visual red flags for the panel (from photos): rewireable fuses, no RCD, scorch marks, loose cables, no cover.
