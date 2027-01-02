# STATE — the only live status file
Update at the end of every ACT and every session. Keep under ~80 lines.

## Now
- Version: 0.9.18 (sw.js APP_VERSION `markmap-journal-pwa-0.9.18-surface`)
- Branch: development · last accepted tag: accepted/0.9.5
- Active ACT: none
- Status: COMPLETE — UI-B2 (0.9.18) committed as c989c30, pushed to development. All tests pass: release parity OK, unit tests pass, validate:quick 3/3, all e2e suites pass including e2e:surf.

## Next ACTs (in order)
1. UI-B3 expanded views (Task Board, Projects, Report)
2. UI-C
3. 1.0 RC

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
- R2d — R2c owner-check fixes: peek close/esc/open-in-editor via local close() function, pill lifecycle via openWorkspaceFile central clearing with skipNextOpen, MME_TOPBAR.refresh() after mode switches (commit 5dbf207)
- R2-close — Release 0.9.5 report tables, source peek, back to report (commit 2332890)
- C1 — Context breadcrumb: cap to 2 parts, headingPathAt export, displays across Sidebar tasks, Composer task rows, Search results, Report notes duplicate titles (commit 723b41d)
- C1b + COL1 — Breadcrumbs finish + teal accent + brand icon (commit f5d47e9)
- K2 — Report task rule, Task Board full screen, skip rebuild on open, version parity (commit e84b2ee)
- H2 — Cleanup: legacy Tasks code removed, HTML Preview controls in index.html, sidebar fixes, 0.9.8 (commit 86a4dfe)
- H2b — H2 owner-check fixes (commit 3a65242)
- H3 — Split main.js (commits 8eec66b 7992939 bd1ea1d 13e9041)
- IMG — Add image (commit 33ddd6d)
- SB1 — Sidebar regions · one Back button · accent picker · 0.9.7 (commit e46383d)
- TPL — New note window, templates, Welcome, Quick guide, Playground (commit 6a65987)
- H1b — Offline libraries (commit 3b52647)
- UI-A1 — Editor display (commit 636fcd0)
- UI-A1b — Editor/sidebar fixes (commit 720b9d6)
- UI-A2+A3 — Map controls, Read / HTML Preview, map branch outline (commit d44d21f)
- UI-A4 — Scroll/position sync + instant theme (commit 146f76d)
- UI-B1 — One grammar for tasks and projects in the sidebar (commit 5599e89)
- UI-B2 — Read and the HTML Preview as one document surface (commit c989c30)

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


- R2d/e — All fixes complete and verified:
  1. js/report/report-peek.js — Added local close() and openInEditor() in IIFE scope (close() was resolving to window.close()). close() only hides peek, does NOT clear return target. openInEditor() sets skipNextOpen:true, awaits switchTo('journal') THEN awaits openTaskSource(path,'',line), then MME_TOPBAR.refresh(). API.close=close, API.openInEditor=openInEditor.
  2. js/workspace/workspace-controller.js — Central return target clearing in openWorkspaceFile: if skipNextOpen, consume it (set false); else clearReturnTarget(). Then MME_TOPBAR.refresh().
  3. js/ui/topbar.js — syncReturnPill checks isJournalMode() before showing pill.
  4. js/ui/sidebar.js — openProjects and onProjectClick call clearReturnTargetAndPill().
  5. js/workspace/task-review.js — Task Board button click calls clearReturnTargetAndPill().
  6. js/workspace/projects-view.js — handleReturnToWorkspace clears stale return target.
  7. js/report/report-composer.js — returnToWorkspace calls MME_TOPBAR.refresh() after switchTo('journal').
  8. scripts/e2e-r2-report.cjs — All tests use real page.click/page.keyboard.press. ALL PASS.
- R2-close — Release 0.9.5. All checks pass:
  - sw.js APP_VERSION bumped to markmap-journal-pwa-0.9.5-report-tables
  - js/ui/release-notes-content.js — 0.9.5 entry added at top with Reports + Fixes groups
  - js/ui/help-content.js — Reports topic updated (names→peek, superscript→Sources, ⤢ expanded views, Group/Sort, ← Report button, checkbox toggles inclusion)
  - scripts/e2e-report-sidebar.cjs — Release Notes top entry check 0.9.4 → 0.9.5
  - css/topbar.css — Added #toolbar.mmeTopbar .mmeTbBackToReport[hidden] { display: none !important; }
  - js/editor/codemirror-bootstrap.js — Compartment themeMode + EditorView.darkTheme.of() + __cmSetThemeMode
  - js/main.js — setDarkMode calls __cmSetThemeMode
  - css/editor-panels.css — new file with dark panel styles
  - index.html + sw.js — editor-panels.css linked and precached
  - `npm run check` ALL PASS (validate:quick 3/3 + e2e:report + e2e:c1 + e2e:r2)
  - Committed as 2332890, tags v0.9.5 + accepted/0.9.5 pushed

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
- C1: Verify .mmeCrumb on Task Board card, Sidebar task row, Report task cell, Search result (e2e requires browser/CDP; unit test 8/8 pass)
- C1b + COL1:
  1. Current Document: Leon › September under the task; clicking the name goes to the line.
  2. Composer task rows show the crumb. Board and Reader are unchanged.
  3. Find Files shows no heading crumb.
  4. No blue in buttons, tabs, focus rings, checkboxes, Report links/peek, or the Update card (light + dark). Map colours are unchanged.
  5. App icon in the top bar and Welcome. Welcome icons are coloured; Sidebar icons stay grey.
  6. The new version loads after one reload. On the phone, reinstall the PWA if the home-screen icon is still blue.
- K2:
  1. Weekly report: Ongoing always ticked; Done/New/Due/Overdue from this week; old to-dos listed but unticked (Why = Open); Backlog unticked.
  2. Task Board: full screen under the top bar; ← Back returns; Esc still closes.
  3. Open notes several times: the log shows rebuild skipped. Edit + Save still updates tasks.
  4. Log line says MarkmapEditor 0.9.6 started; Release Notes top entry 0.9.6.
- SB1:
  1. Sidebar shows three frames; notes in 2 lines (1 when the file repeats the name); projects in columns with a total.
  2. Current Document: icons on the name line; P sets priority; set priorities stay visible.
  3. Task Board, Projects, Index, Report: ← Back to Workspace top-left in the same place; it returns; Esc still closes the Board.
  4. ⋯ → Accent changes buttons/tabs/focus; it survives a reload; dark mode uses the lighter shade.
  5. Log: MarkmapEditor 0.9.7 started; Release Notes shows 0.9.7.
- H2:
  1. Sidebar → Tasks: each task is 2 lines (name / breadcrumb · file:line); the name still goes to the line; ⤢ opens the Task Board.
  2. Workspace Knowledge: the numbers fit at the narrowest sidebar width; the title shortens with … instead.
  3. Task Board: To do title follows the ⋯ accent (try Blue, then back to Teal).
  4. Review/Presentation: HTML Preview shows × and the copy/export/top buttons; × closes; ⟨/⟩ reopens.
  5. Logs: no "legacy … bypassed" and no "moved out of htmlPane" lines.
  6. Log says MarkmapEditor 0.9.8 started; Release Notes top entry 0.9.8.
- H3:
  1. Boot: log says MarkmapEditor 0.9.9 started; no red errors in DevTools console.
  2. Open workspace, open notes, edit + Save, Read/Map/Edit, HTML Preview, Export menu.
  3. Task Board, Projects, Workspace Index, Report Composer → generate → Reader → Back.
  4. Go to Projects and back twice: "CTX journal restoreState" appears at most once.
- IMG:
  1. Add image → Local picture → choose a file → Insert → ![…](./assets/…) at the cursor; file in the note's assets/.
  2. Paste a screenshot and drop a file into the editor → same window, preloaded.
  3. Add image → Online picture → paste a page link (refused, reason shown) then a direct .png/.jpg link → inserted.
  4. Read view, HTML Preview and the map show the local picture.
  5. Standalone .md (no workspace): first local picture asks for the folder once. Log says 0.9.10.
- TPL:
  1. Sidebar → New → Named "Test TPL", Meeting notes → file starts with `type: meeting` + `date`; Today twice → second time "Open today".
  2. Put a `.md` file in `<workspace>/templates/` → it shows under "Your templates"; `{{title}}`/`{{date}}` filled.
  3. Change accent (⋯ → Accent) → Welcome icons/cards follow it. ⋯ → Quick guide and ⋯ → Playground open.
- H1b:
  1. Turn Wi-Fi off (or DevTools → Network → Offline), hard-reload: editor, map, math $x^2$ and Read view code colours all work.
  2. ⋯ → Logs: no "asset load failed"; version 0.9.12.
- UI-A1:
  1. Open a note with header + tasks + Project: — header is one chip, notes are ⋯ chips, arrow keys move smoothly past the hidden project line.
  2. Click ⋯ → card; Show raw; ⋯ menu toggles; dark theme and another accent look right.
- UI-A1b:
  1. Today note: type a task into the empty `- [ ]`, Save → the line gets a ⋯ "opened" chip. Narrow editor: all tool buttons visible, H ▾/More ▾ work; Find opens/closes.
  2. Sidebar shows Standalone/Workspace/Outside; ⤢ Tasks/Projects open filtered to the file; the Workspace panel buttons open all.
- UI-A2+A3:
  1. Edit + Map: controls have words; "Level N" follows − / +; click Fullscreen, then press Esc.
  2. Put the cursor in different sections: the matching map node is outlined; nothing moves. ⋯ → Highlight map branch toggles it.
  3. HTML Preview (Layout → Review): Top · Fullscreen · More ▾; Copy/Export under More; Read mode and Preview show chips, the Project card and bordered tables in light and dark.
- UI-A4:
  1. Open a long note with code blocks. Switch the theme (top bar) with Read and with the HTML Preview open: code blocks change at once.
  2. HTML Preview open: scroll the editor, then the preview — the other side follows. Switch Edit → Read → Edit: you stay on the same text.
  3. Read view + map visible: click a map node (the Read view scrolls to it); scroll the Read view (the map outline follows). Click in the editor: its section is outlined.
- UI-B1:
  1. Light and dark, sidebar at your usual width: Current Document vs the Tasks and Projects panels look like one family (header, rows, pill).
  2. Tasks: Current Document keeps checkbox + editable priority; the Workspace panel shows a dot and file:line. Projects: the same card in both.
  3. "Workspace Knowledge" is complete; hover its count for "N files · N open tasks". Collapse Tasks: only title and count remain.
- UI-B2:
  1. Edit + HTML Preview open → Read: the Preview steps aside; → Edit: it comes back. Layout ▸ Review while in Read: you land in Edit with the Preview, never both.
  2. In Read: click a [[link]] (you stay in Read on the linked note); Top; More ▾ ▸ Copy text / Copy HTML / Export HTML; Fullscreen, then Esc.
  3. Light and dark: the bar and the links look right; a layout that hid the editor (Presentation) still shows Read.
- H2b:
  1. Long note file names shorten with … (date visible).
  2. Back to Composer/Save turn accent on hover.
- C1c: Review/Presentation → close viewer → ⟨/⟩ appears and reopens; Work/Focus → never.
- Follow-up (pre-existing bug): initialView frontmatter keys are lowercased on reopen, so style is not restored.
- Follow-up: Task Board → full screen.
- Follow-up: unsaved-report warning.
- R1: real workspace → select a project, change period so it drops out → "outside this
  period" line, Generate works; period back → still checked; Clear drops it.
- Follow-up: Links In line info (C1 step 2f was skipped: show headingPathAt for link
  occurrences that store a line; do not add parsing when no line is stored).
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
