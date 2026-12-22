# ACT R2 — Reports: tables, source links, superscripts, group/sort, ⤢

Base: `development` at 0.9.4 (after CD1b). Target release: 0.9.5 (only after owner acceptance).

## Objective
Reports become scannable tables that link back to their sources:
- Every item **name** is a link to its source file and line (opens in the editor).
- A small **superscript number** follows the name, separated by a space (`Name ¹`). It is a separate click target and jumps to the numbered **Sources** list at the end, which shows the kind, logical name, file path and line, so a printed or emailed copy can still be traced.
- The separate **Source** column is removed.
- **Projects** are grouped by Stage, with per-currency subtotals in each group heading and a per-currency **Total** line. The Order/Delivery/Billing column is replaced by a one-word **Why** (`Order`, `Delivery`, `Billing`).
- **Tasks** are grouped by Status and sorted by priority, then date, then name. Columns: Task · Priority · Date · Why (`Done`, `Overdue`, `Due`, `Open`).
- **Notes** are grouped by reason (`Dated`, `Manual`), newest first, with no expanded view.
- **⤢** beside the Projects and Tasks titles (in the Composer cards and Reader headings) opens the Projects view or Task Board. This is screen-only and is not added to the Markdown or print output.
- Group/Sort selectors on each Composer section card are saved in the report frontmatter and restored when the report is reopened.
- Default selection: dated notes in the period are preselected; undated (Manual) notes are not.

## Files (single owners)
| File | Change |
|---|---|
| `js/report/report-layout.js` | NEW. Pure layout owner for grouping, sorting, Why words, totals, numbering, and Markdown tables/Sources. |
| `js/report/report-composer.js` | Anchored edits only (see `tools/apply_r2.py`, edits 1–9b). |
| `css/report-r2.css` | NEW. Low-contrast tables, links, superscripts, ⤢, and selectors. |
| `index.html`, `sw.js` | Load and cache the two new files. |
| `scripts/e2e-r2-report.cjs`, `package.json` | NEW e2e and `e2e:r2` script, included in `npm run e2e`. |

## Must NOT change
- Eligibility rules, period logic, parked selection, section order or reordering, narrative blocks, zoom, Save/Open flow, and the Reader navigation column.
- `initialView` (style) behavior. Note: the frontmatter parser lowercases keys, so the existing `sections_*_initialView` values are not restored on reopen. This is a pre-existing bug and is **out of scope**. Record it in STATE.md as a follow-up.
- No version bump, release notes, or help changes until owner acceptance.

## Steps
1. `python3 tools/apply_r2.py` from the repo root. The script is all-or-nothing; if any anchor fails, it writes nothing. If it fails, stop and report the failing anchor.
2. `npm run check`. All checks must pass, including the new `e2e:r2` (13 checks).
3. Commit `feat(r2): report tables, source links, superscripts, group/sort, expanded views`. Push to `development`. Update STATE.md (Done ACTs, Owner checks pending below, and the initialView follow-up).
4. STOP. Wait for owner checks.

## Owner checks (by hand, real workspace)
- [ ] Generate a report: Projects are grouped by Stage with subtotals; the Total line shows each currency separately.
- [ ] Click a project, task, or note **name** → the editor opens that file at the correct line.
- [ ] Click the **superscript** → the Reader scrolls to the matching Sources entry, and it highlights briefly.
- [ ] ⤢ next to Projects/Tasks (Composer and Reader) → Projects view / Task Board.
- [ ] Change Group/Sort in Composer → Generate → Save → reopen the file → the selectors and layout are the same.
- [ ] Print or export: no ⤢ or selectors appear; Sources numbers match the superscripts.
- [ ] Phone width: no page-level horizontal scroll; wide tables scroll inside their box.

## Closing (only after owner acceptance)
Bump to 0.9.5 (`APP_VERSION` + Release Notes with a short example), align Reports help, tag, and update STATE.md.
