# ACT UI-B2 — Read and the HTML Preview as one document surface (0.9.18)

Display and navigation only: Markdown files are never changed. Built on the owner's 0.9.17 findings and approved mockup;
tested in Chromium (full vendor/) before the kit was written.

## Findings (0.9.17, checked in the running app)
- A `[[wiki link]]` in Read looked like a link but did nothing (the click was handled only on the HTML Preview).
- Read + Layout ▸ Review showed the same note twice, side by side.
- Read had no Top / Fullscreen / Copy / Export. Copy text from Read would also have included the chips (CSS rule only for the Preview).
- Rendering, stamps, chips, Project card, code theme and scroll sync were already shared (UI-A2, UI-A4).

## What changes
- `mmeApplyRendered()` (render-parse.js): the ONE place that puts rendered HTML into a surface (markup, stamps, chips, card).
- `js/ui/doc-surfaces.js` (new, `MME_DOC_SURFACES`): the "never twice" rule.
  `beforeRead` (Preview steps aside, editor pane shown if a layout hid it), `afterEdit(line)` (Preview returns only if Read hid it;
  both panes re-aligned to the reading line once the layout settles), `leaveReadForPreview` (called by `showHtmlPreview`: Read → Edit first).
- document-mode.js: the editor's SOURCE LINE is captured before the Preview steps aside (hiding it widens the editor and re-wraps lines).
- `js/ui/read-bar.js`: Read bar `#readOverlayControls` — Top · Fullscreen (editor pane fullscreen, Esc leaves) · More ▾; the Preview's More ▾ shares the menu code.
- preview-export.js: `copyHtmlPreviewText/Html(surface)` work on either surface.
- wiki-links.js: delegated click/auxclick on the Read surface, same `openTarget` as the Preview.
- css/uib2.css (new): Read bar (same look and place as the Preview bar), links use the accent, Copy text hides decorations in Read too.

## Not changed
The two surfaces are still two elements (the Preview keeps its pane, splitter and registry); expanded views (UI-B3); Find inside Read.

## Steps
- [x] 1 patcher --check, apply, delete patcher
- [x] 2 npm run check — all PASS (incl. e2e:surf)
- [x] 3 commit feat(uib2) + push
- [x] 4 STATE.md + docs commit
- [ ] 5 Repomix without vendor (name = RepomixOutput-<sw version>.xml), NOT committed

## Owner checks
1. Edit + HTML Preview open → Read: the Preview steps aside; → Edit: it comes back. Layout ▸ Review while in Read: you land in Edit with the Preview, never both.
2. In Read: click a [[link]] (you stay in Read on the linked note); Top; More ▾ ▸ Copy text / Copy HTML / Export HTML; Fullscreen, then Esc.
3. Light and dark: the bar and the links look right; a layout that hid the editor (Presentation) still shows Read.
