# ACT H2 — Cleanup (0.9.8)

Kit-applied. Cline applies, runs checks, commits. No design decisions.

## In scope
- [x] Workspace Tasks: remove the legacy renderer/click wiring and the two dead
      grouping helpers (`getOpenWorkspaceTasks`, `getGroupedOpenWorkspaceTasks`);
      `renderWorkspaceTasksPanel` / `wireWorkspaceTasksPanel` stay as thin
      delegates to `MME_TASK_REVIEW` (callers unchanged).
- [x] HTML Preview: `#htmlOverlayControls` and `#btnHtmlClose` are placed in
      `#viewer` by index.html; the startup "move out of htmlPane" code is gone.
- [x] SB1 leftovers (css/h2-cleanup.css): Workspace Tasks rows on 2 lines,
      Workspace Knowledge badge never overflows, Task Board To do title = accent.
- [x] 0.9.8: release.js, sw.js APP_VERSION, release notes, e2e-report version check.
- [x] New `scripts/e2e-h2.cjs`, added to `npm run e2e`.

## Checked and deliberately NOT changed
- CTX / app-context code: the selector is hidden but `applyAppContextUi()` still
  restores sidebar width and workspace panels; journal-workspace.js and
  view-layout.js read context state. Removing it is an H3 (file split) job.
- Draw.io report modules: still a working feature (Report → Draw.io
  reconciliation button). Kept loaded.
- Report `initialView` lowercase keys: already fixed in report-composer.js.
- Shared escape helper: ~15 copies with slightly different rules across files;
  consolidating needs a load-order change → do it during H3.

## Owner checks
1. Sidebar → Tasks: each task is 2 lines (name / breadcrumb · file:line); the
   name still goes to the line; ⤢ opens the Task Board.
2. Workspace Knowledge: the numbers fit at the narrowest sidebar width; the title
   shortens with … instead.
3. Task Board: To do title follows the ⋯ accent (try Blue, then back to Teal).
4. Review/Presentation: HTML Preview shows × and the copy/export/top buttons;
   × closes; ⟨/⟩ reopens.
5. Logs: no "legacy … bypassed" and no "moved out of htmlPane" lines.
6. Log says MarkmapEditor 0.9.8 started; Release Notes top entry 0.9.8.
