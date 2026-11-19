# 04 — Brief for Claude: Product Experience & Visual Identity

## Role
Design the visual identity, character, design system, responsive layout, interaction spec and high-fidelity screen states of **Your Little Engineer**, using this architecture package. Do not rewrite business logic or invent implemented backend functionality. Produce design/source assets under a license suitable for the team's future open-source hackathon submission; identify third-party assets and rights.

## Positioning
Friendly, competent, modest engineering companion. Warm rather than childish; serious about uncertainty without turning the process into scary inspection software. The character guides and explains, never pretends to be a certified professional.

## Core constraints
- Mobile-first web (thumb-friendly touch targets, visible save status, low-friction data capture), accessible desktop behavior.
- EN / RU / SR / HE; fully mirrored RTL for Hebrew, including navigation, icons where directional, forms and modals. Serbian Latin/Cyrillic toggles. UI language is different from seller language.
- Splash is brief, skippable, respects reduced-motion and should not play at every routine revisit.
- No fake money screen, no checkout, no nonworking decorative buttons in delivered demo.
- Design reports so *observed*, *claimed*, *inferred*, *unknown*, *critical* are visually distinct even without relying on color.
- Original source / translation available together. Seller display mode: clean large type, minimal actions.
- User can inspect in any order; avoid long wizard or forced progression.
- Screens must support empty, loading, error, stale data, offline/interrupted network and success states.

## Design deliverables
1. Moodboards (2 or 3 visual directions) and a recommended direction with rationale.
2. Original 'little engineer' character: expressions/poses for greeting, thinking, guidance, caution, completion, empty state. Light animation concept optional.
3. Design tokens: color, type scale, grid, spacing, radii, icons, elevation, components, light/dark if practical.
4. Clickable prototype or annotated high-fidelity screens for: greeting & language; demo property selection; material intake; free overview; paid-service teaser *without checkout*; object summary; dynamic checklist; observation/photo; question/translation; seller display; progress; thinking state; protocol; risk overview; indicative costs; export; add-new-info/revision; delegate invite concept and agent search concept (roadmap only).
5. Responsive mobile (~375 px width) and desktop (~1280 px width) key frames; Hebrew RTL examples for at least onboarding, checklist and report.
6. Microcopy in English first with RU/HE/SR sample content, localized language-length allowances, and accessibility notes.
7. UI implementation handoff including component variants, breakpoints, states, keyboard focus, screen reader labels, motion, error and offline behavior.

## Demo narrative
Use two fictional, permission-cleared real estate fixtures: Serbia apartment and detached house. Make contrast obvious in generated checklist. Findings must remain qualified. Example scenes: apartment with uncertain rewiring and moisture; house with roof/water/sewage risks. No unsupported claims of hidden defects.

## Desired first-run flow
Character welcome -> select language -> choose demo property or upload material (if supported) -> 'Explore property' -> one-page 'What we learned' -> 'What to look at' checklist -> observation/photo -> engineer question and translation -> inspection protocol -> future technical risk and conditional cost. Avoid technical terms such as 'screening' as prominent UI labels.

## Design review checkpoints
- Character feels trustworthy at age 25–70, not toy-like.
- Forms can be used one-handed on a phone at a viewing.
- Clear absence of false precision in conclusions.
- Bilingual seller interaction readable to another person standing nearby.
- Pixel-perfect RTL is not merely text-align:right.
- Developer can implement from supplied specifications without needing to invent product behavior.
