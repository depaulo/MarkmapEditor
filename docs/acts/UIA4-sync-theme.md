# ACT UI-A4 — Scroll/position sync + instant theme (0.9.16)

Display and navigation only: Markdown files are never changed. Built from the owner's 0.9.15 findings and tested in Chromium
with the full vendor/ before the kit was written.

## Findings (0.9.15, measured)
- **Theme:** code blocks (Shiki) were rendered with ONE theme baked into inline colours. The HTML Preview was re-rendered
  (asynchronously) on a theme change, the Read view never — so white code blocks stayed in dark mode (and the reverse).
  Tables and lists are CSS and already switched at once; code blocks that show table/list syntax looked like "tables and lists".
- **Edit → Read → Edit** moved by scroll PROPORTION: up to ~9 lines off on a 600-line note.
- **HTML Preview → editor:** no handler (the editor never followed).
- **Map click while Read was shown:** Read did not move. **Scrolling Read/Preview:** map outline did not follow.

## What changes
- `renderHtmlWithShiki(md, opts)`: both themes as CSS variables (`--shiki-light` / `--shiki-dark`); css/html-preview.css picks
  by `html.dark`. No re-render on theme change. Export HTML passes `{ staticTheme: true }` (one fixed theme, as before).
- `mmeStampSourceLines()` (render-parse.js): the Markdown lexer's top-level blocks are matched to the rendered children and stamped
  `data-src-line` (0-based, like the editor); list items too. All-or-nothing; falls back to headings only, then to proportion.
- `js/ui/doc-sync.js` (new): position = source line. A surface the user scrolls drives the other VISIBLE surfaces
  (editor · Read · HTML Preview); programmatic scrolls are marked (no loops). Read/Preview scrolling moves the map outline
  (`MME_MAP_BAR.followLine`); a map click reveals the heading in Read/Preview; Read ⇄ Edit keep the same line.
- `cm-display.js`: `MME_EDITOR_DISPLAY.lineAtTop()` / `scrollTopToLine()` (fractional lines, off-screen safe).
- `map-layout.js`: old one-way editor scroll listener steps aside when CodeMirror runs (textarea fallback keeps it).
- Copy HTML strips the new stamps.

## Not changed
Which surfaces exist (Read view and HTML Preview are still two surfaces; unifying them is a separate step), the map's pan/zoom/fold,
files, export content.

## Steps
- [ ] 1 patcher --check, apply, delete patcher
- [ ] 2 npm run check — all PASS (incl. e2e:sync)
- [ ] 3 commit feat(uia4) + push
- [ ] 4 STATE.md + docs commit

## Owner checks
1. Open a long note with code blocks. Switch the theme (top bar) with Read and with the HTML Preview open: code blocks change at once.
2. HTML Preview open: scroll the editor, then the preview — the other side follows. Switch Edit → Read → Edit: you stay on the same text.
3. Read view + map visible: click a map node (the Read view scrolls to it); scroll the Read view (the map outline follows). Click in the editor: its section is outlined.
