# ACT UI-A2 + A3 — Map controls, Read / HTML Preview, map branch outline (0.9.15)

Display only: Markdown files are never changed. Tested in Chromium with the full vendor/ before this kit was written.

## What changes
- Sidebar: third button is **Workspace** (was "Open workspace", cut off at 280px).
- Map controls with words: `− Level N + · Fit · Expand all · Fold all · Style ▾ · Hide · Fullscreen`.
  Level N is read from the map's fold state.
- **Esc leaves Fullscreen** (`bindFsListeners()` existed but was never called; `fsModalOwnsEscape()` also counted
  dialogs inside hidden overlays). Exit Fullscreen button unchanged.
- **A3**: the node of the heading that holds the editor cursor gets an accent outline (css `.mme-cursor-branch`).
  No pan / zoom / unfold; a folded heading outlines its nearest visible parent; front matter outlines nothing.
  ⋯ → Highlight map branch (On by default) switches it off. Matching uses `data-path` + heading text.
- Read view and HTML Preview share one look: header chips (type, date), reading column ≤ 720 px,
  **tables styled in light and dark** (the Read view had no table styles at all), Project line → card
  (`name · 500,000 USD · 28Q2`, "View in Projects ↗" only when the note is in a workspace).
  Decorations are `data-mme-deco` nodes; Copy text / Copy HTML / Export HTML stay plain.
- HTML Preview bar: **Top · Fullscreen · More ▾** (Copy text · Copy HTML · Export HTML); × closes only the Preview.
  (The Edit | Read | Map switch's Read view has no action bar; those actions exist only on the HTML Preview pane.)
- Test: real-click regression — Workspace Projects button opens all sources after a filtered ⤢ opening.

## Files
New: `js/ui/map-bar.js`, `js/ui/read-bar.js`, `css/uia2.css`, `scripts/e2e-uia2.cjs` (39 checks).
Changed: index.html, js/ui/{icons,sidebar,topbar,view-layout}.js, js/editor/cm-display.js, js/main/{render-parse,map-render,document-mode,preview-export}.js,
js/main.js, js/app/script-loader.js, css/html-preview.css, sw.js, release files, package.json, e2e-{uia1b,tpl,report-sidebar}.

## Steps
- [x] 1 patcher --check, apply, delete patcher
- [x] 2 npm run check — all PASS (incl. e2e:uia2)
- [x] 3 commit feat(uia2) + push
- [x] 4 STATE.md + docs commit

## Owner checks
1. Edit + Map: controls have words; "Level N" follows − / +; click Fullscreen, then press Esc.
2. Put the cursor in different sections: the matching map node is outlined; nothing moves. ⋯ → Highlight map branch toggles it.
3. HTML Preview (Layout → Review): Top · Fullscreen · More ▾; Copy/Export under More; Read mode and Preview show chips, the Project card and bordered tables in light and dark.
