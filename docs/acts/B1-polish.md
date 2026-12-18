# ACT B1 — UI polish bug fixes (owner list, 17 Dec)
Target version: 0.9.4 package · Status: TODO · Method: full kit
Built and screenshot-checked on Repomix 37 (light/dark, fixture, no workspace). No page errors.

## Fixes
1. Current document: Tasks and Project are collapsible sections (closed by default, a chevron
   shows they expand; choice remembered). Same in the no-workspace card.
2. Projects view: text-size control is a small segmented control (− 100% + Reset), English
   labels, aligned on the title row.
3. Editor tools: docked bar above the text (no longer floats over it); all buttons use the
   SVG icon style (checkboxes, lists, indent, code, remove heading); no green ring.
4. Sidebar Notes / Knowledge / Archive / Find-files rows: compact rows like Tasks.
5. Find files: search box, tag chips and the empty text use the same style.
6. Projects panel rows: name + stage chip + "!" inline; lighter group headers.
7. Collapsed sidebar: action icons stacked vertically, labels hidden.
8. Workspace Index: Notes in a responsive grid (3 columns on wide screens), SVG file icon.
9. Tasks panel: lighter file group headers.

## Kit files
- css/polish.css (new) · js/ui/sidebar.js · js/ui/icons.js · js/workspace/projects-view.js
  (projects-view.js: only the 4 text-size labels changed, from Repomix 37)

## Anchors (STOP if missing)
- `grep -n 'href="./css/sidebar.css"' index.html`
- `grep -n "'./css/sidebar.css'," sw.js`
- `grep -n 'aria-label="Tamanho do texto"' js/workspace/projects-view.js`
  (if this is missing, do NOT copy projects-view.js; report instead)

## Steps
- [ ] 1. Copy the 4 files from the kit.
- [ ] 2. index.html: after the sidebar.css link add `<link rel="stylesheet" href="./css/polish.css" />`
- [ ] 3. sw.js: after `'./css/sidebar.css',` add `'./css/polish.css',` ; `node --check sw.js`
- [ ] 4. Tests (shell stops at 30 s: background + poll):
        (npm run e2e:c1 > /tmp/c.txt 2>&1; echo EXIT=$? >> /tmp/c.txt) &
        (npm run e2e:report > /tmp/r.txt 2>&1; echo EXIT=$? >> /tmp/r.txt) &   (after c finishes)
        Both EXIT=0. `npm run validate:quick` passes.
- [ ] 5. Commit `fix(b1): UI polish — doc sections, editor bar, sidebar rows, projects size, index grid` → push.
- [ ] 6. docs/STATE.md: add owner checks below; add to "Found during work":
        "Workspace Index filter buttons still use the old green accent — consistency pass (U4+)."
        Active ACT → "none — waiting for U3 mockup approval". Commit + push.

## Do not touch
Other JS, report-*.js, version, release notes, APP_VERSION.

## Owner check (by hand)
1. Current document: Tasks/Project closed by default with a chevron; open and they stay open
   after reload. Tick/P2 still write to the editor.
2. Edit tools open as a bar above the text; icons match; nothing covers the text.
3. Collapse the sidebar: icons stacked. Projects: − 100% + Reset works. Index: notes in columns.

## Report (agent fills)
