# ACT U2 — Sidebar: 3 regions, Current Document without workspace, compact panels
Target version: 0.9.4 package · Status: TODO · Method: full kit (+ one small patch)
Replaces the planned S1 + S2 ACTs.

## Goal
Region 1 Actions (no workspace: New · Open file · Workspace; workspace: Today · New note ·
Open file + switch-workspace icon). Region 2 Current document works without a workspace:
name + saved dot, open/done counts, tasks with complete + P1/P2/P3 (edits go to the editor;
Save writes them), project card with "Open in Projects ›". Region 3 Workspace panels:
one header pattern, Tasks and Projects show max 3 rows then "Open … ›"; rows only
navigate (task row opens the file at the line; project row opens Projects Expanded
filtered to that project). Edit/Read leave the sidebar (top bar owns them).

## Kit files
- js/ui/sidebar.js (MME_SIDEBAR) · css/sidebar.css · js/ui/icons.js (updated: more icons)
Planner-verified in Chromium on Repomix 36 (light/dark, no workspace + fixture):
actions switch by state; no-workspace card renders; complete writes "[x]" plus the
lifecycle completed date; P2 replaces #p3; workspace Current Document shows file tasks +
project card; Tasks/Projects compact; project row opens the Projects view; no page errors.
CodeMirror could not load in the sandbox (CDN blocked) → the textarea fallback was used;
with CodeMirror the code uses window.__cmReplaceLine.

## Anchors (grep; STOP if missing)
- `grep -n "appendScript('./js/ui/topbar.js');" js/app/script-loader.js`
- `grep -n 'href="./css/topbar.css"' index.html`
- `grep -n "'./js/ui/topbar.js'," sw.js`
- `grep -n "const WORKSPACE_PANEL_DEFAULT_COLLAPSED = {" js/main.js`
- `grep -n "window.__cmReplaceLine = " js/editor/codemirror-bootstrap.js`

## Steps
- [ ] 1. Copy js/ui/sidebar.js, css/sidebar.css, js/ui/icons.js from the kit (icons.js replaces V2's).
- [ ] 2. script-loader.js: after the topbar.js line add `appendScript('./js/ui/sidebar.js');`
- [ ] 3. index.html: after the topbar.css link add `<link rel="stylesheet" href="./css/sidebar.css" />`
- [ ] 4. sw.js precache: after `'./css/topbar.css',` add `'./css/sidebar.css',`; after
        `'./js/ui/topbar.js',` add `'./js/ui/sidebar.js',`. `node --check sw.js`.
- [ ] 5. js/main.js WORKSPACE_PANEL_DEFAULT_COLLAPSED (first-run defaults only; saved
        choices win): tasks false, journals true, concepts true, archive true,
        projects false, and add `report: true,`. Check in the browser with a fresh profile
        that Notes/Knowledge/Archive/Report start collapsed; if a panel ignores the
        default at first render, record it in STATE.md "Found during work" (do not fix now).
- [ ] 6. Repo leftovers: `git rm HOW_TO_USE_THIS_KIT.md` if tracked; remove `import/` if empty;
        run `git ls-files docs/archive | head -3` and record in STATE.md whether the archive
        exists (CL1 step 8).
- [ ] 7. `npm run check` (must pass) → commit `feat(u2): sidebar regions, Current Document without workspace, compact panels` → push.
- [ ] 8. docs/STATE.md: Next ACTs → remove the separate S1/S2 lines (done by U2); next is
        "U3 — Welcome + starter document (mockup first)" then "Release 0.9.4". Add the owner
        checks below to "Owner checks pending". Commit `docs: state after U2` → push.

## Do not touch
task-review.js, projects-view.js, report-*.js, other CSS, version, release notes, APP_VERSION.

## Owner check (by hand)
1. No workspace: sidebar shows New · Open file · Workspace and the Current document card;
   tick a task and set P2 → the editor line changes and the dot turns amber; Save writes it.
2. Open the workspace: Today · New note · Open file; open a note → its tasks + project card in
   Current document; Tasks/Projects show 3 rows + "Open … ›"; a project row opens Projects.
3. Light/dark look like _review/sidebar-light-dark.png; Edit/Read are only in the top bar.

## Report (agent fills)
