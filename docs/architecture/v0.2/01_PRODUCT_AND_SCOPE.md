# 01 — Product Concept and Scope

## Promise
Your Little Engineer is a friendly independent digital assistant helping a property buyer understand a particular property before purchase: review information, inspect it on site or by a delegate, collect evidence, formulate seller questions, identify uncertainties and potential technical concerns, and estimate possible remediation costs *only where data supports it*. Not a licensed expert, legal opinion, warranty, defect certification or valuation.

## Roles
- Buyer / case owner: supplies materials, purchases future inspection package, reviews conclusions, delegates visit, owns private dossier.
- Field inspector / delegated representative: accesses only the assigned inspection via revocable invite, chooses own language, enters observations and photographs in any order.
- Seller / broker: receives questions in selected seller language; replies remain `seller_claim` and unverified.
- Real estate agency (roadmap): licensed request/search and purchase of redistributable reports, never access to former client's private dossier.
- Expert network (roadmap): curated specialists and credential verification; no specialists assumed present now.

## User journey
0. Welcome splash featuring a warm but credible character; skip and reduced-motion support.
1. Select UI language EN/HE/RU/SR (Serbian Latin and Cyrillic), automatic suggestion but manual override. Hebrew supports full RTL.
2. Provide URL, listing text, realtor email/document, photos and supporting files (input format support progressive; show what is supported).
3. Tap **Explore property** (wording to design-test). Primary source discovery and extraction with source citations, property type determination and missing-information identification. Do not treat marketing copy as verified fact.
4. Free one-page **What we learned**: known attributes, uncertain/contradictory claims, key information to gather, likely inspection focus, clear confidence/provenance. Do not call it 'screening' in consumer UI.
5. Future commercial package: one charge per property, inspection checklist + companion experience + seller questions + protocol + technical risk forecast + indicative costs + versioned updates. No payment integrations for hackathon.
6. Generate property-specific **What to look at** checklist; house vs apartment must materially differ. Navigation is non-linear. Voice note with transcription is aspirational for hackathon and optional if not working.
7. Capture photo evidence, text notes, statuses and answers. Engineer proactively suggests editable seller questions; show question in chosen seller language. Original and translations stored separately. No seller voice conversation in first version. No video.
8. Complete visit: character signals review, then output **Inspection Protocol**: sources, observations, unknowns by criticality, likely weak points, no-issue-observed areas explicitly bounded, specialist types and next tests. Differentiate observed vs reported vs AI-inferred.
9. A distinct section for possible post-purchase technical issues and *indicative* cost bands, with conditions and confidence. Do not invent prices or imply a quote; if insufficient data, say so.
10. Add arbitrary new material after visit; regenerate as a new version with change log, preserve previous report versions.

## Commercial principles
Free property intake/preview; one paid buyer package per property; future resale of lawful, redacted distributable report and paid refresh; eventual agent portal. **No fees, checkout, payment test data or fake payment simulation in hackathon demo.** Surface planned commercial model as future, not ready.

## Private vs reusable
Separate: (a) private buyer case and originals; (b) property identity/history; (c) explicitly licensed/redacted distributable report. Reuse is never automatic; obtain necessary rights and preserve original source, age, limits and author of each observation. Redistributable reports should not expose former buyers or unlicensed material.

## Prototype boundary for Dec 4
Required compelling path: one prepared apartment and one house; welcome; one-page overview; different checklists; edit observations; add/retrieve/remove photo; manually or AI-suggested seller question; save translated text if configured; create useful, clearly qualified report and export/share. Stretch: Hebrew complete RTL, voice transcription, new user-uploaded listing extraction, cost estimate, report revisions. Roadmap: delegates, agent B2B, property matches/resale, experts, payments.

## Explicit non-goals
- Official engineering diagnosis, hidden-defect guarantee or lawful certification.
- Recording seller voice/video or video evidence in first version.
- Public access to private assets.
- Agent editing of independent findings.
- Forcing an entire check-list to be completed sequentially.
