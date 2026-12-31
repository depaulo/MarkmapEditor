# ACT UI-B1 — One grammar for tasks and projects in the sidebar (0.9.17)

Display only: no handler, action or data changes. Built from the owner's 0.9.15 findings, with the mockup approved in the chat,
and tested in Chromium (full vendor/) before the kit was written.

## Finding
Current Document (js/ui/sidebar.js) and the Workspace panels (task-review.js, workspace-sidebar.js) are two renderers with
different CSS from four generations: header size/typography/chevron/count/order, group header, task row, project card.

## What changes
- css/sbgrammar.css (new, loaded last): header (chevron · icon · name · count pill · ⤢ · ? only on Workspace panels), group header,
  task row grid, project row grid, chip look. Tokens only: theme + accent.
- sidebar.js: section header markup (chevron first, same glyph/turn), one project-row builder shared by Current Document and the
  Workspace panel (badge = `!` or stage initial; value + currency; "stage · date"), header icons injected into the Workspace panels.
  Tasks pill is "N open" (the done count stays in the group below).
- task-review.js: each Workspace task row gets `data-status`; the breadcrumb moves into the sub line (same element, still `.mmeCrumb`).
- workspace-active.js: the Workspace Knowledge badge is the file count; open tasks in the tooltip (the title was cut off).
- Collapsed Workspace panels still show only title + count.

## Not changed
Which actions exist where; what each click opens; the data; the Workspace panels stay read-only; the expanded views (Task Board,
Projects, Index, Report) — their consistency is UI-B2.

## Steps
- [x] 1 patcher --check, apply, delete patcher
- [x] 2 npm run check — all PASS (incl. e2e:sbg)
- [x] 3 commit feat(uib1) + push
- [x] 4 STATE.md + docs commit

## Owner checks
1. Light and dark, sidebar at your usual width: Current Document vs the Tasks and Projects panels look like one family (header, rows, pill).
2. Tasks: Current Document keeps checkbox + editable priority; the Workspace panel shows a dot and file:line. Projects: the same card in both.
3. "Workspace Knowledge" is complete; hover its count for "N files · N open tasks". Collapse Tasks: only title and count remain.
