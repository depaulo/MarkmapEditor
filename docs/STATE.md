# STATE — the only live status file
Update at the end of every ACT and every session. Keep under ~80 lines.

## Now
- Version: 0.9.4 (sw.js APP_VERSION `markmap-journal-pwa-0.9.4-welcome-starter`)
- Branch: development · last accepted tag: accepted/0.9.4
- Active ACT: R2d — R2c owner-check fixes
- Status: IN PROGRESS — npm run check passes syntax/git-diff/mutation-audit; 2 e2e:r2 tests fail in this environment

## Next ACTs (in order)
1. Current Document redesign (mockup first)
2. R2 — Report closure (Composer section header, grouping by source note, source
   buttons, priority/owner, undated notes not preselected, reopen/update-as-new)
3. V4/V5 — Read view, editor, map palette; Reader as printed document
4. H1 — Hardening: pin + vendor CDN libraries, error logging, shared escape helper
5. 0.9.5 RC → 1.0 on main

## Done ACTs
- U3 — Welcome + starter document (commit 5d03337)
- FX1 — Read view refresh after new/open/recent/new note (450d1df)
- U3b — Welcome follow-ups: reopen Welcome from ⋯, Help return, single startup decision, Help wording (669c29f)
- Release 0.9.4 — Welcome, starter, Read refresh (commit 42ae309)
- CD1 — Current Document card with grouped tasks, links and projects (commit 1fdf7eb)
- CD1b — Current Document position + name/⤢ navigation (commit 90e614b)
- R2 — Reports: tables, source links, superscripts, group/sort, expanded views (commit 2fe442a)
- R2b — Report fixes: composer group/sort, one-word why, note-date fallback, reader opens source, dark menus (commit aa67019)
- R2c — Report source peek + editor return target: peek panel on name/source clicks, setReturnTarget mechanism, ← Back to Report pill, aa67019 re-show regression removed (commit 1cf2b78)

UI/UX revision plan: docs/ROADMAP.md → UI/UX revision for 1.0

## Open defects
- R1 parked selections: implemented; the fixture cannot exercise it (no project is in
  period, notes are undated, tasks are open). Owner verifies on the real workspace.

## Found during work
- CL1: npm run check passes (validate:quick + e2e:report + e2e:c1 + e2e:visual)
- CL1: Customer names replaced with Customer A/B/C in archived docs and self-tests
- V2: Help/Welcome texts may still mention old toolbar icons — update in release 0.9.4.
- U2: e2e:c1 redraw loop fixed (three edits to js/ui/sidebar.js); validate:quick, e2e:report, e2e:c1 all pass.
- R2b-verify: baseline bde2811 passes all e2e; current 0899b2e regressed e2e:report/e2e:c1 badge checks and e2e:r2 timeout — root cause was missing `var L = globalThis.MME_REPORT_LAYOUT` declaration in `buildSectionRecordTable` plus Reader source click hiding the Composer via `host.switchTo('journal')` without re-showing it. Fixed in aa67019; `npm run check` passes all (validate:quick 3/3 + e2e:report + e2e:c1 + e2e:r2).
- R2c-verify: `npm run check` passes all (validate:quick 3/3 + e2e:report + e2e:c1 + e2e:r2). STEP 0 confirmed: aa67019 re-show (container.hidden=false after switchTo('journal')) forced Report on top of editor — removed. Projects half-screen and "file opens behind Reader" bugs explained by this re-show. Committed as 1cf2b78.


- R2d (current): Modified 7 files for peek close, back-pill lifecycle, openTaskSource order/args:
  1. js/report/report-peek.js — openInEditor now async: await switchTo('journal') THEN await openTaskSource(path, '', line) with correct (path, kind, line) args; close handler has stopPropagation()
  2. js/ui/topbar.js — syncReturnPill now checks isJournalMode() before showing; added clearReturnTargetAndPill(); exported via MME_TOPBAR
  3. js/ui/sidebar.js — openProjects and onProjectClick call clearReturnTargetAndPill()
  4. js/workspace/task-review.js — Task Board button click calls clearReturnTargetAndPill()
  5. js/workspace/projects-view.js — handleReturnToWorkspace clears stale return target when not returning to report
  6. js/report/report-composer.js — returnToWorkspace calls clearReturnTargetAndPill()
  7. scripts/e2e-r2-report.cjs — Updated tests to use real clicks; 2 tests fail: Esc close peek, Open in editor close+pill

## Known risks
- Service worker serves precached files: during development use DevTools →
  Application → Service workers → "Update on reload".
- Do not touch untracked `re/` and `sys/` (owner decision pending).

## Owner checks pending
- R2b: Dark mode: the Group/Sort open list is dark.
- R2b: Composer: changing Group/Sort immediately regroups and re-orders the rows, matching the generated report.
- R2b: Composer and report use one-word Why. Tasks without due dates show a muted note date.
- R2b: Clicking a name in the Reader shows the file at the line. Reopening the Report Composer returns to the report.
- R2b: Superscripts and ⤢ are clearly visible in dark mode.
- C1c: Review/Presentation → close viewer → ⟨/⟩ appears and reopens; Work/Focus → never.
- Follow-up (pre-existing bug): initialView frontmatter keys are lowercased on reopen, so style is not restored.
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
