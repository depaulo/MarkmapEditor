# STATE — the only live status file
Update at the end of every ACT and every session. Keep under ~80 lines.

## Now
- Version: 0.9.3 (sw.js APP_VERSION `markmap-journal-pwa-0.9.3-report-period-sync`)
- Branch: development · last accepted tag: accepted/c1
- Active ACT: docs/acts/CL1-cleanup.md
- Status: IN PROGRESS

## Next ACTs (in order)
1. CL1 — fixes (C1c, first-open preset), test slimming, repo + docs cleanup
2. V2 — SVG icons + new top bar (⋯ menu, System/Light/Dark)
3. S1 — Sidebar: compact Tasks + Projects rows, Current Document project card, V3 styles
4. S2 — No-workspace start state (New document / Open file / Open workspace)
5. Release 0.9.4
6. R2 — Report closure (Composer section header, grouping by source note, source
   buttons, priority/owner, undated notes not preselected, reopen/update-as-new)
7. V4/V5 — Read view, editor, map palette; Reader as printed document
8. H1 — Hardening: pin + vendor CDN libraries, error logging, shared escape helper
9. 0.9.5 RC → 1.0 on main

## Open defects
- R1 parked selections: implemented; the fixture cannot exercise it (no project is in
  period, notes are undated, tasks are open). Owner verifies on the real workspace.

## Found during work
- (agents add one line per finding here)

## Known risks
- Service worker serves precached files: during development use DevTools →
  Application → Service workers → "Update on reload".
- Do not touch untracked `re/` and `sys/` (owner decision pending).

## Owner checks pending
- C1c: Review/Presentation → close viewer → ⟨/⟩ appears and reopens; Work/Focus → never.
- R1: real workspace → select a project, change period so it drops out → "outside this
  period" line, Generate works; period back → still checked; Clear drops it.
