# STATE — the only live status file
Update at the end of every ACT and every session. Keep under ~80 lines.

## Now
- Version: 0.9.3 (sw.js APP_VERSION `markmap-journal-pwa-0.9.3-report-period-sync`)
- Branch: development · last accepted tag: accepted/c1
- Active ACT: docs/acts/S1-sidebar.md
- Status: PLANNED

## Next ACTs (in order)
1. U2 — Sidebar kit (S1+S2)
2. U3 — Welcome + starter document (mockup first)
3. S1 — Sidebar: compact Tasks + Projects rows, Current Document project card, V3 styles
4. S2 — No-workspace start state (New document / Open file / Open workspace)
5. Release 0.9.4
6. R2 — Report closure (Composer section header, grouping by source note, source
   buttons, priority/owner, undated notes not preselected, reopen/update-as-new)
7. V4/V5 — Read view, editor, map palette; Reader as printed document
8. H1 — Hardening: pin + vendor CDN libraries, error logging, shared escape helper
9. 0.9.5 RC → 1.0 on main

UI/UX revision plan: docs/ROADMAP.md → UI/UX revision for 1.0

## Open defects
- R1 parked selections: implemented; the fixture cannot exercise it (no project is in
  period, notes are undated, tasks are open). Owner verifies on the real workspace.

## Found during work
- CL1: npm run check passes (validate:quick + e2e:report + e2e:c1 + e2e:visual)
- CL1: Customer names replaced with Customer A/B/C in archived docs and self-tests
- V2: Help/Welcome texts may still mention old toolbar icons — update in release 0.9.4.

## Known risks
- Service worker serves precached files: during development use DevTools →
  Application → Service workers → "Update on reload".
- Do not touch untracked `re/` and `sys/` (owner decision pending).

## Owner checks pending
- C1c: Review/Presentation → close viewer → ⟨/⟩ appears and reopens; Work/Focus → never.
- R1: real workspace → select a project, change period so it drops out → "outside this
  period" line, Generate works; period back → still checked; Clear drops it.
- V2: Bar matches _review/desktop-light-dark.png; ⋯ matches _review/more-menu-dark.png.
- V2: Edit / Read / Map switch the main area; Read shows the rendered document; Map goes
  fullscreen; Edit returns. Ctrl+S saves; the dot turns amber while unsaved.
- V2: ⋯ → Theme System/Light/Dark (choice remembered after reload; System follows the OS);
  Templates, Help (F1), Release notes, Hot reload, Logs, Compact all work.
  On the S22: Layout and Export appear inside ⋯.
