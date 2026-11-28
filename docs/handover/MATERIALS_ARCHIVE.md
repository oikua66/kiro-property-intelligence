# Competition materials: where everything is

Status: K-043, 2026-11-28. Large files are **not** in Git. The local archive is inside the repository folder but ignored by
Git (`.local-evidence/` is in `.gitignore`):

`<repository folder>/.local-evidence/kiroween-2026-materials/` (81 MB, checksums in
`SHA256SUMS.txt`). The owner should copy this folder to a private backup (cloud drive); it exists on one machine only.

## 1. Archive contents

| Material | Path in the archive | Notes |
|---|---|---|
| Final demo video | `01-video/YLE-Kiroween-demo.mp4` | 168.0 s, 1920×1080, 30 fps, H.264 + AAC 48 kHz, −16 LUFS; end card `property.just2digi.app` |
| Draft video (silent) | `01-video/YLE-Kiroween-demo-DRAFT.mp4` | history |
| English subtitles | `02-subtitles/YLE-Kiroween-demo.en.srt` | 41 cues synced to the NOVALEX narration |
| Original subtitle grid | `02-subtitles/YLE-EN.draft-grid.srt` | MASTER package, before the voice |
| Voiceover audio | `03-script-voiceover/novalex-voice.mp3` | NOVALEX Voice, 162.72 s |
| Script and narration text | `03-script-voiceover/YLE-MASTER-Crew.md`, `YLE-voiceover-EN.md` | MASTER package (the recorded voice differs slightly from this text; the SRT follows the voice) |
| App screenshots | `04-screenshots/*.png` | Production, demo house, 2026-11-28 (card, talk, preparation, phone inspection, specialists, electrical diagram, report, end card) |
| Character SVGs | `05-characters/*.svg` | 6 original poses (`docs/design/claude-v0.1/design/character/`) + 3 specialists (`public/characters/`) |
| Preliminary report example | `06-report-examples/preliminary-report-demo-house.html` | fictional demo house |
| Final report examples | `06-report-examples/final-report-demo-house.html`, `final-report-demo-house.pdf` | same case, 6 PDF pages |
| Raw screen recordings | `07-raw-recordings/*.mp4` + `*.marks.txt` | one Production demo run: A desktop, A2 preparation, B preliminary report, C phone inspection, D specialists, E final report, F business page |
| Video build scripts | `08-video-build-scripts/` | puppeteer-core recorder, FFmpeg edit, subtitle builder, PDF→PNG (Swift), speech timing (Swift) |

## 2. Materials in Git

| Material | Path |
|---|---|
| Project description and run instructions | `README.md`, `docs/handover/HANDOVER.md` |
| Architecture and diagrams | `docs/architecture/v0.3/`, `docs/architecture/uml/` (implemented), `docs/architecture/uml/v0.3/` (target) |
| Development log | `.kiro/evidence/build-log.md`, `.kiro/evidence/runs/*/` |
| Kiro usage | `docs/handover/KIRO_USAGE.md`, `docs/kiroween/SUBMISSION-CHECKLIST.md`, `.kiro/` |
| Crew failures and fixes | `docs/kiroween/KIRO-CREW-FIELD-REPORT.md` |
| Demo script (earlier) | `docs/kiroween/DEMO-SCRIPT.md` |
| Specialist character SVGs | `public/characters/little-engineer-{moisture,energy,electrical}.svg` |
| Earlier report example (Russian) | `.kiro/evidence/runs/K-020/guest-report-ru.pdf` |
| Checks performed | `npm test` (offline), build-log sections, `docs/handover/REPO_PUBLIC_READINESS.md` |
| Licences | `docs/handover/THIRD_PARTY_LICENCES.md`, `fixtures/intake/demo-*/LICENSES.md` |

## 3. Not in Git, owner decision
- `docs/design/claude-v0.1/` (Claude design package, 11 MB, 119 files, untracked; it holds the 6 original character
  SVGs). Options: commit only `design/character/*.svg`, commit the whole package, or keep it private.
- Session exports of Kiro Crew: not stored (evidence policy: only after sanitization).
