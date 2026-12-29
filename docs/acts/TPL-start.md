# ACT TPL — New note, templates, Welcome, Quick guide, Playground
Target version: 0.9.11 · Status: DONE (awaiting owner)

## Goal
One New button → one window: Today / Named + template list (built-ins + workspace `templates/`).
New notes get a minimal header (`type`; `date` and `knowledge: true` only when chosen). Welcome follows the
theme accent and shows real Markdown examples; Quick guide (short) and Playground (complete syntax) are separate.

## Decisions (owner, 2026-12-29)
- Header: `type` only is added; `date: YYYY-MM-DD` and `knowledge: true` stay as before. No title/created/tags.
- Today = one note per day (`notes/YYYY-MM-DD.md`, reused); template only when the file is created.
- Named = name + date (clear = Undated) + Knowledge + template. Default template: Today → Capture, Named → Empty; the window remembers the last choice per tab.
- Sidebar: New · Open file · Workspace in both states (old switch icon removed). Alt+N = window, Alt+T = Today directly.
- Without a workspace: the note opens unsaved in the editor; Save asks where. Today cannot find an earlier note for today (browser limit) — the window says so.
- Playground opens by itself only on the very first start (unsaved), and from Welcome, Quick guide and ⋯.
- Legacy pieces left untouched for UI-C cleanup: the old Named Note modal markup (unused by the buttons), the old Templates ▾ menu (inserts snippets).

## Files
New: `js/ui/new-note.js`, `js/templates/start-content.js`, `css/tpl.css`, `docs/starter/playground.md`, `scripts/e2e-tpl.cjs`.
Changed: `index.html`, `js/ui/welcome.js`, `js/ui/sidebar.js`, `js/ui/topbar.js`, `js/workspace/workspace-controller.js`,
`js/main/file-save.js`, `js/core/context.js`, `js/app/script-loader.js`, `sw.js`, `css/col1.css`, `js/ui/help-content.js`,
`js/ui/release-notes-content.js`, `js/release/release.js`, `package.json`, `scripts/e2e-report-sidebar.cjs`, `docs/starter/tour-reuse-plan.md`.

## Steps
- [x] 1. `node apply-tpl.cjs --check` → `node apply-tpl.cjs`
- [x] 2. `npm run check` (includes new `e2e:tpl`)
- [x] 3. commit `feat(tpl): New note window, templates, Welcome, Quick guide, Playground; 0.9.11` → push
- [x] 4. STATE.md: Done += TPL; Next = H1b; owner checks below

## Owner check (by hand)
1. Sidebar → New → Named "Test TPL", Meeting notes → file starts with `type: meeting` + `date`; Today twice → second time "Open today".
2. Put a `.md` file in `<workspace>/templates/` → it shows under "Your templates"; `{{title}}`/`{{date}}` filled.
3. Change accent (⋯ → Accent) → Welcome icons/cards follow it. ⋯ → Quick guide and ⋯ → Playground open.
