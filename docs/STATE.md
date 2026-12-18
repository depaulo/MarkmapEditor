# STATE — the only live status file
Update at the end of every ACT and every session. Keep under ~80 lines.

## Now
- Version: 0.9.3 (sw.js APP_VERSION `markmap-journal-pwa-0.9.3-report-period-sync`)
- Branch: development · last accepted tag: accepted/c1
- Active ACT: none — waiting for owner checks, then Release 0.9.4
- Status: PLANNED

## Next ACTs (in order)
1. Release 0.9.4 (Help/Welcome wording, release notes, APP_VERSION)
2. R2 — Report closure (Composer section header, grouping by source note, source
   buttons, priority/owner, undated notes not preselected, reopen/update-as-new)
3. V4/V5 — Read view, editor, map palette; Reader as printed document
4. H1 — Hardening: pin + vendor CDN libraries, error logging, shared escape helper
5. 0.9.5 RC → 1.0 on main

## Done ACTs
- U3 — Welcome + starter document (commit 5d03337)
- FX1 — Read view refresh after new/open/recent/new note (450d1df)
- U3b — Welcome follow-ups: reopen Welcome from ⋯, Help return, single startup decision, Help wording (669c29f)

UI/UX revision plan: docs/ROADMAP.md → UI/UX revision for 1.0

## Open defects
- R1 parked selections: implemented; the fixture cannot exercise it (no project is in
  period, notes are undated, tasks are open). Owner verifies on the real workspace.

## Found during work
- CL1: npm run check passes (validate:quick + e2e:report + e2e:c1 + e2e:visual)
- CL1: Customer names replaced with Customer A/B/C in archived docs and self-tests
- V2: Help/Welcome texts may still mention old toolbar icons — update in release 0.9.4.
- U2: e2e:c1 redraw loop fixed (three edits to js/ui/sidebar.js); validate:quick, e2e:report, e2e:c1 all pass.
- B1: Workspace Index filter buttons still use the old green accent — consistency pass (U4+).

## Known risks
- Service worker serves precached files: during development use DevTools →
  Application → Service workers → "Update on reload".
- Do not touch untracked `re/` and `sys/` (owner decision pending).

## Owner checks pending
- U3: Reload: the new Welcome appears once. Open workspace / New document / Open file each close it and run.
- U3: New document opens the 15-line starter as `untitled.md`; Map shows its headings as branches.
- U3b: ⋯ → Welcome reopens it; Recent lists and opens files; Welcome → Help shows ← Welcome
- FX1: Read mode: New document / New note / Open file / Recent → Read shows the new content.
- C1c: Review/Presentation → close viewer → ⟨/⟩ appears and reopens; Work/Focus → never.
- R1: real workspace → select a project, change period so it drops out → "outside this
  period" line, Generate works; period back → still checked; Clear drops it.
- V2: Bar matches _review/desktop-light-dark.png; ⋯ matches _review/more-menu-dark.png.
- V2: Edit / Read / Map switch the main area; Read shows the rendered document; Map goes
  fullscreen; Edit returns. Ctrl+S saves; the dot turns amber while unsaved.
- V2: ⋯ → Theme System/Light/Dark (choice remembered after reload; System follows the OS);
  Templates, Help (F1), Release notes, Hot reload, Logs, Compact all work.
  On the S22: Layout and Export appear inside ⋯.
- U2: No workspace: sidebar shows New · Open file · Workspace and the Current document card; tick a task and set P2 → the editor line changes and the dot turns amber; Save writes it.
- U2: Open the workspace: Today · New note · Open file; open a note → its tasks + project card in Current document; Tasks/Projects show 3 rows + "Open … ›"; a project row opens Projects.
- U2: Light/dark look like _review/sidebar-light-dark.png; Edit/Read are only in the top bar.
- B1: Current document: Tasks/Project closed by default with a chevron; open and they stay open after reload. Tick/P2 still write to the editor.
- B1: Edit tools open as a bar above the text; icons match; nothing covers the text.
- B1: Collapse the sidebar: icons stacked. Projects: − 100% + Reset works. Index: notes in columns.
