# ACT CD1 — Current Document card
Target version: 0.9.5 · Status: TODO — run after Release 0.9.4 is tagged

## Goal
One framed Current Document card in the Sidebar, the same with or without a workspace
(approved mockup 2026-12-18). Sections appear only when they have content:
Tasks (grouped Ongoing · To do · Backlog · Done, Done collapsed to a count),
Links (Links to · Linked from), Projects (all projects in the file).
Names navigate: task text → its line, link → the note, project name → Projects
(without a workspace → its line). In a workspace note, the card also has
Pin · Knowledge · Archive (same handlers as before). The old Current Document and Related panels stay
in the DOM but are hidden.

## Steps
- [x] 1. `git status -sb` — clean, not ahead.
- [x] 2. From the repo root: `node ~/mme-cd1/apply-cd1.cjs` → `CD1 apply: OK`
      (replaces Region 2 in js/ui/sidebar.js; adds css/current-document.css to index.html and sw.js; copies this file).
- [x] 3. `node --check js/ui/sidebar.js && node --check sw.js`
- [x] 4. `npm run check` (Termux: Chromium 9222 + server 8000 running; background + poll if the shell stops at 30 s).
- [x] 5. Commit `feat(cd1): one Current Document card with grouped tasks, links and projects` → push.
- [x] 6. docs/STATE.md: Done ACTs += CD1 (hash); add the owner checks below; Active ACT → "none — waiting for CD1 owner checks". Commit `docs: state after CD1` → push.

## Do not touch
Other files, APP_VERSION, release notes, the Workspace Tasks/Projects/Notes/Report panels.

## Owner check
1. No workspace: New document → card shows Tasks (To do group), Links (Links to, greyed) and Projects (Example project); ticking a task / P2 writes the editor line, dot turns amber.
2. Workspace: open a note with tasks and links → same card; "Linked from" lists notes and opens them; a project name opens Projects.
3. Workspace note: Pin, Knowledge and Archive toggle (button highlights, dot turns amber); after Save the note appears in Pinned / Knowledge / Archive.
4. Tasks with status=ongoing / backlog appear in their groups; Done shows "Show N ›". Light/dark, S22 width.

## Report (agent fills)
Files · changes · check output (last 15 lines) · commit · `git status -sb` · findings
