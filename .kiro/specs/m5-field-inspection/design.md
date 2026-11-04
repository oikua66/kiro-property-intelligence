# M5 Field Inspection — design v0.1

Input: M0 property record. Pure `generateInspectionChecklist(record, now)` returns an InspectionChecklist v0.1.
Stable checklist item IDs; content grouped by building, interior, systems, documents.
UI: touch-friendly statuses and notes, client-side local draft only at the first slice.
Do not imply that client-side drafts have been saved to Supabase.
Future integration: server-side user auth, bounded media uploads with RLS, atomic M3 update with event/snapshot and evidence attribution. Never expose service-role credentials to browser.
Inspector Agent responsibilities: checklist design, safe non-diagnostic observations, implementation tests and handoff to Verifier.
