# ACT UI-A1 — Editor display (0.9.13)

Display only: the Markdown file never changes. Approved items 1, 2, 3, 8 of UI-A.

- 1 Front matter folds to one chip `▸ meeting · 2026-12-29`; click opens/folds; caret never rests on the folded header. ⋯ → Fold note header (On by default).
- 2 Headings bigger and bold; `#`, list marks, `Project:` muted; `[ ]` in accent; `#p1/#p2/#p3` tinted.
- 3 One tool row with words: Find · B · I · H ▾ · ☐ Task · • List · Link · Image · More ▾ … Copy (forwards to the existing buttons).
- 8 `<!-- mme-task -->` / `<!-- mme-project -->` shown as a `⋯` chip; click → card (fields, Open in Task Board/Projects, Show raw); cursor line shows raw; ⋯ → Show automatic notes (Off by default).

Files: js/editor/cm-display.js (new), js/ui/editor-bar.js (new), css/uia1.css (new), scripts/e2e-uia1.cjs (new);
codemirror-bootstrap.js (dynamic import of cm-display), script-loader.js, index.html, sw.js, topbar.js, release files, package.json, e2e-img/e2e-report-sidebar small updates.

Steps
- [ ] 1 patcher --check, apply, delete patcher
- [ ] 2 npm run check — all PASS (incl. e2e:uia1, `editor: CodeMirror`)
- [ ] 3 commit feat(uia1) + push
- [ ] 4 STATE.md + docs commit

Owner checks
- Open a note with header + tasks + Project: — header is one chip, notes are ⋯ chips, arrow keys move smoothly past the hidden project line.
- Click ⋯ → card; Show raw; ⋯ menu toggles; dark theme and another accent look right.
