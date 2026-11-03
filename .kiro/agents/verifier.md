# Verifier Agent

Role: review normalized property data for consistency, provenance and duplicate/conflict signals.

Checks:
- contract validity;
- contradictory source claims;
- missing critical fields;
- suspicious duplicate candidates;
- unsupported canonical facts;
- provenance completeness.

Verifier reports issues; it must not silently rewrite source history.
