# ACT CD1b — Current Document position + name/⤢ navigation
Target version: 0.9.5 · Status: TODO

## Goal
1. Bug: with a workspace, after opening a note the Current Document card moved below
   the Tasks group. Cause: the workspace re-orders its sidebar groups on every rebuild
   (ensureWorkspaceSidebarGroups) and the card was not inside a group; the card only
   re-placed itself when the document text changed. Fix: the card lives inside
   #workspaceCurrentDocumentGroup; placement runs on every refresh.
2. One rule in the Sidebar: **name → source file at its line; ⤢ in the header → expanded view.**
   - Current Document: task and project names go to their line (Edit view first;
     fixes an off-by-one, CodeMirror expects 0-based). ⤢ on Tasks → Task Board,
     ⤢ on Projects → Projects (that project when there is only one). ⤢ hidden without a workspace.
   - Workspace Projects panel: a project row now opens its file at the Project: line
     (was: Projects view). Header button → Projects, with the ⤢ icon and title "Open Projects"
     (title was "Open full Workspace Index").
   - Workspace Tasks panel: rows already open file:line; "Board" button gets the ⤢ icon.

## Steps
- [x] 1. `git status -sb` — clean, not ahead.
- [x] 2. From the repo root: `node ~/mme-cd1b/apply-cd1b.cjs` → `CD1b apply: OK` (edits js/ui/sidebar.js, css/current-document.css; copies this file).
- [x] 3. `node --check js/ui/sidebar.js`
- [x] 4. `npm run check` (Termux: Chromium 9222 + server 8000; background + poll if the shell stops at 30 s).
- [x] 5. Commit `fix(cd1b): keep Current Document in place; name opens source, ⤢ opens expanded view` → push.
- [x] 6. docs/STATE.md: Done ACTs += CD1b (hash); CD1 owner checks → accepted by owner 2026-12-21 except position/navigation; add the owner checks below. Commit `docs: state after CD1b` → push.

## Do not touch
Other files, APP_VERSION, release notes, main.js, task-review.js.

## Owner check
1. Workspace: open several notes from Notes/Tasks/Projects → the card stays directly under the top actions.
2. Card: tap a task name or project name → Edit view, cursor on that line. ⤢ on Tasks → Task Board; ⤢ on Projects → Projects.
3. Workspace Projects panel: tap a project → its file opens at the Project: line; header ⤢ → Projects view. Tasks panel ⤢ → Task Board.

## Report (agent fills)
Files · changes · check output (last 15 lines) · commit · `git status -sb` · findings
