# MME — Decisions and plan to 1.0
Status: 29 Dec 2026 · K2 done (`27ea26d`, 0.9.6) · this file ships with SB1 (0.9.7)

## A. Decisions (owner-approved)

### Way of working
- **Kits by default:** the planner analyzes, writes and tests the exact changes. Each kit is an anchor-based patcher (writes nothing if an anchor is missing) + HOW_TO + a paste-ready Cline message. Cline applies, wires, runs checks and commits. Written instructions only for tiny fixes or git/release chores.
- Bigger kits are fine when the parts don't overlap. A fresh Repomix after each kit lands.
- One version source: `release.js` = `sw.js` APP_VERSION, enforced by strict `release-parity` in `npm run check`.

### Look
- Default accent **teal** (`#1f7a72` light / `#5cc4b6` dark). **⋯ → Accent** lets the user pick Teal, Blue, Indigo, Green, Orange, Rose or Slate; the choice is remembered on the device. Status and priority colours never change with the accent.
- Coloured icon tiles only on Welcome; Sidebar/topbar icons grey. SVG only. App icon in topbar and Welcome.
- Breadcrumbs: last 2 non-H1 headings, or heading + parent task. Shown on Board, Current Document, Composer and Reader; not in Find Files.

### Reports
- Default ticked tasks: **Ongoing** (always) + **Done / New / Due / Overdue** in the period. Backlog and old to-dos are listed but unticked.
- Why = one word: Done › Overdue › Due › Ongoing › New › Open.

### Expanded views (Task Board, Projects, Workspace Index, Report Composer)
- Full screen under the top bar.
- **One Back button:** same label **"← Back to Workspace"** (or "← Back to Report" when opened from a report), same style, **top-left** in every view. Esc also closes where it already did.

### Performance
- Opening a note does not rebuild the whole index unless the file changed on disk.

### Sidebar (SB1) — same model; separation and fewer lines
- **Three regions, three frames:** 1) workspace header, 2) Current Document, 3) Workspace panels in one frame with thin lines between panels.
- No frame inside a frame; thin dividers between items.
- **Current Document:** line 1 = name · saved dot · Pin/Knowledge/Archive as icons; line 2 = `path · date`.
- **Tasks:** priority label only when set; a faint **P** sets it (tap or hover shows P1/P2/P3).
- **Notes, Knowledge, Archive:** line 1 = name; line 2 = `file.md · date`. One line when the file only repeats the name and there is no date.
- **Projects:** left = **!** (stage or value missing) or a faint dot; middle = name / `stage · date` (order, else billing); right = value bold, currency small. Grouping by year stays as today. Total per currency, only when values exist. Source in the tooltip; the name opens the source line. "N more in Projects ›" only when rows are hidden.
- **Workspace Knowledge:** compact numbers; small "Updated"; short badge.
- Search stays inside Workspace Knowledge until the 1.0 UI revision. Today stays until the New note dialog exists.

## B. Plan to 1.0

| # | Kit | Content | Status |
|---|-----|---------|--------|
| 1 | K2 | Version parity · report task rule · Task Board full screen · no rebuild on open | **Done** (0.9.6) |
| 2 | **SB1** | Sidebar regions/rows · one Back in all expanded views · accent picker · report-crumb test fix | **Done** (0.9.7) |
| 3 | H1b Offline libraries | On hold — owner decision. The service worker already precaches all 89 pinned CDN files (app works offline after first load). Local copies would only make tests CDN-free and need Shiki/markmap import rewriting. | on hold |
| 4 | **H2 Cleanup** | Legacy Tasks renderer removed · HTML Preview controls in index.html · Workspace Tasks 2-line rows · Knowledge badge fits · Board To do = accent. CTX, Draw.io and escape helper reviewed and moved to H3 (see docs/acts/H2-cleanup.md) | **Done** (0.9.8) |
| 5 | **H3 Split** | `main.js` → 13 files in `js/main/` (move-only) · shared escape helper · CTX log on change. `report-composer.js` is one closure (IIFE): splitting it is not move-only — deferred until Report work touches it | **Done** (0.9.9) |
| 6 | **IMG Add image** | One window: Local picture (choose/paste/drop → `assets/<date-time>-<slug>.<ext>` next to the note) + Online picture (direct-link type test); name from file/link/note title; display via blob: (note-relative → `assets/` → `assets/images/`); no base64; Add image button fixed | **This kit** (0.9.10) |
| 7 | TPL + New note + Welcome | New note dialog (Today · Named · From template, remembers last) · built-ins Blank, Meeting notes, Weekly review, Project, Tour · workspace `templates/` with `{{date}}`/`{{title}}` · Welcome (loop cards with Markdown examples, accent-following, app icon, Open workspace + New note, Quick guide link; shown until first workspace) · Quick guide (6 screens at top of Help) · Playground starter (five branches, map folded, unsaved, ⋯ → Playground) | screenshots first |
| 8 | UI simplification (scope decided later) | to be defined after TPL | |
| 9 | 1.0 RC | Reduced, polished build on `main` · Help/Release Notes · tag `v1.0.0` | |

Each kit: `npm run check` all pass → commit → owner checks → Repomix → next kit.

## C. Parked (after 1.0 unless they block)
- Links In breadcrumb where a line is stored.
- Unsaved-report warning · Report summary line.
- Sidebar Projects grouped by stage (today by year).
- 1.x: Groups · compact meeting notes · period comparison · presentation export · Reminders · Highlights · Grid · view zone/slots · Mermaid · content search with hit-level crumbs.
- 2.0: Draw.io architecture · @ layer · Reveal.js · AI-assisted plans.
