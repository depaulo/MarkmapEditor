# ACT V2 — SVG icons + new top bar
Target version: 0.9.4 package · Status: TODO
Method: full kit (files delivered finished; agent wires and checks)
Prerequisite: CL1 committed. If docs/STATE.md does not show CL1 done, STOP and report.

## Goal
Replace the 11-control emoji toolbar with the approved bar:
[logo · workspace / document · saved dot] [Edit | Read | Map] [Layout · Export · ⋯ · Save].
⋯ holds Theme (System/Light/Dark), Templates, Open file, New window, Help (F1),
Release notes, Hot reload, Logs, Compact mode; on phones also Layout and Export.
Emoji icons in toolbar, editor/map/HTML overlays and sidebar action buttons become
local SVG icons. No existing handler is changed: original buttons stay in the DOM
(hidden group) and are triggered with .click().

## Kit files (copy as-is)
- js/ui/icons.js      — MME_ICONS (local SVG set + emoji replacement on known buttons)
- js/ui/topbar.js     — MME_TOPBAR (builds the bar, ⋯ menu, theme, view segment,
                        doc name + saved dot, Ctrl/Cmd+S, F1, Esc)
- css/topbar.css      — styles (tokens only)
Planner-verified in Chromium on Repomix 35 (light/dark, 1280 and 390 px):
Edit/Map switch, theme System/Light/Dark persistence, Templates/Layout/Export menus
open in place, Release notes, F1 Help, Hot reload toggle, dirty dot, Ctrl+S, no
horizontal overflow, no page errors. Read could not be exercised (CDNs blocked in the
planner sandbox); it calls the existing applyDocumentMode('read').

## Anchors (grep; STOP if missing)
- `grep -n "appendScript('./js/workspace/fixture-loader.js');" js/app/script-loader.js`
- `grep -n 'href="./css/tokens.css"' index.html`
- `grep -n "'./css/tokens.css'," sw.js`
- `grep -n "'./js/ui/view-layout.js'," sw.js`
- `grep -n "page.click('#btnReleaseNotes')" scripts/e2e-report-sidebar.cjs`
- `grep -n "page.locator('#btnDarkMode')" scripts/e2e-visual.cjs`
- `grep -n "page.locator('#btnHelp')" scripts/e2e-visual.cjs`

## Steps
- [ ] 1. Copy js/ui/icons.js, js/ui/topbar.js, css/topbar.css from the kit.
- [ ] 2. js/app/script-loader.js — right after the fixture-loader line add:
        // V2 — local SVG icons + top bar (re-composes #toolbar; loaded last).
        appendScript('./js/ui/icons.js');
        appendScript('./js/ui/topbar.js');
- [ ] 3. index.html — right after the tokens.css <link> add:
        <link rel="stylesheet" href="./css/topbar.css" />
- [ ] 4. sw.js precache — after `'./css/tokens.css',` add `'./css/topbar.css',`;
        after `'./js/ui/view-layout.js',` add `'./js/ui/icons.js',` and `'./js/ui/topbar.js',`.
        No APP_VERSION change. `node --check sw.js`.
- [ ] 5. Tests (only these replacements; the original buttons are now hidden):
        a. scripts/e2e-report-sidebar.cjs — replace
           `await page.click('#btnReleaseNotes');`
           with
           `await page.click('#mmeMoreBtn'); await page.click('[data-mme-item=release-notes]');`
        b. scripts/e2e-visual.cjs, check c — replace the block that uses
           `page.locator('#btnDarkMode')` with: open `#mmeMoreBtn`, then click
           `#mmeMoreMenu [data-theme=dark]` when the scheme is light, or
           `[data-theme=light]` when it is dark; keep the same assertion
           (storage is '0' or '1'); then press Escape.
        c. scripts/e2e-visual.cjs, help screenshot — replace `page.locator('#btnHelp')`
           visibility/click with `await page.click('#mmeMoreBtn'); await page.click('[data-mme-item=help]');`
- [ ] 6. `npm run check` (must pass) and `npm run e2e:visual` once (screenshots for the owner).
- [ ] 7. Commit `feat(v2): SVG icons and new top bar with ⋯ menu` → push.
- [ ] 8. docs/STATE.md: Active ACT → S1; move V2 to "Owner checks pending" with the
        owner check lines below; add to "Found during work":
        "Help/Welcome texts may still mention old toolbar icons — update in release 0.9.4."
        Commit `docs: state after V2` → push.

## Do not touch
Existing handlers in main.js / view-layout.js / templates-menu.js / export-menu.js;
any other CSS; version; release notes; APP_VERSION.

## Owner check (by hand)
1. Bar matches _review/desktop-light-dark.png; ⋯ matches _review/more-menu-dark.png.
2. Edit / Read / Map switch the main area; Read shows the rendered document; Map goes
   fullscreen; Edit returns. Ctrl+S saves; the dot turns amber while unsaved.
3. ⋯ → Theme System/Light/Dark (choice remembered after reload; System follows the OS);
   Templates, Help (F1), Release notes, Hot reload, Logs, Compact all work.
   On the S22: Layout and Export appear inside ⋯.

## Report (agent fills)
