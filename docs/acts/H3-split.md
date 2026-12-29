# ACT H3 — Split main.js (0.9.9)

Kit-applied in four steps, one commit each. Cline applies, checks, commits. No design decisions.

- [ ] H3a — move workspace/document functions to js/main/ (7 files)
- [ ] H3b — move I/O, menus, map, save, preview/export functions (6 files); CTX log only on change
- [ ] H3c — js/core/escape.js (MME_ESC); 9 local escape functions delegate to it; tests/escape.unit.cjs
- [ ] H3d — 0.9.9, release notes, e2e:h3, docs

## Rules the split follows
- Only top-level `function` declarations moved, byte-for-byte; every top-level statement
  (let/const, wiring, calls) stays in js/main.js in the same order.
- Split files contain no top-level code and load right before js/main.js, so every name
  stays global and main.js finds them exactly as before.
- Verified by the planner: each of the 424 functions exists exactly once, text unchanged.

## Not done (and why)
- report-composer.js: one closure (IIFE); splitting needs a shared namespace — not move-only.
- report-composer/report-peek escapeAttr use the DOM (do not escape quotes) — left as-is;
  candidate fix when Report work resumes.
- release-notes `esc` (no quotes) and report-panel `escapeHtml` (`||` semantics) differ — left as-is.

## Owner checks
1. Boot: log says MarkmapEditor 0.9.9 started; no red errors in DevTools console.
2. Open workspace, open notes, edit + Save, Read/Map/Edit, HTML Preview, Export menu.
3. Task Board, Projects, Workspace Index, Report Composer → generate → Reader → Back.
4. Go to Projects and back twice: "CTX journal restoreState" appears at most once.
