# MarkmapEditor — Roadmap to 1.0 and Beyond

Reviewed against: Repomix (32), branch `development`, app version 0.9.2 (sw.js), 14 Dec 2026.
Purpose: one ordered plan covering the path to 1.0, the documentation and workflow
cleanup, tests, offline libraries, code health, and every idea recorded so far.

Status words used in this file and from now on in every report:
**IMPLEMENTED** (code changed) · **STATIC PASS** (node/unit checks) ·
**BROWSER PASS** (exercised in a real browser) · **OWNER ACCEPTED** (you tested it).
Never write "PASSED" on its own.

---

## 0. Decisions in one screen

| Topic | Decision |
|---|---|
| 1.0 scope | Sidebar consistency + Report correctness + hardening. No new modes. |
| Compact view (Compact Capture) | **After 1.0 → 1.1.** Start as a layout preset (Work/Review/Presentation/Focus presets already exist). |
| AI integration | **After 1.0.** 1.1 = "Export workspace context" (no API key). 1.x = read-only Ask. 2.0 = assistant with diff + approval. |
| Report improvements | Correctness before 1.0; styles, HTML export, Groups, presets after 1.0. |
| Draw.io | 1.0 does **not** ship the reconcile button. Later: disposable export (new file each time, no round-trip). |
| Documentation | Collapse to **one state file, one workflow file, one roadmap, one architecture file, one file per ACT**. Everything else archived. |
| Tests | Stop adding regex source validators. Add real browser tests on fixtures (Playwright in Codespaces; same specs over CDP on S22). |
| CDN libraries | Pin exact versions now; vendor them locally in 1.0 hardening so S22/Termux works offline and tests are deterministic. |
| Versions | 0.9.3 Sidebar + period/zoom → 0.9.4 Report closure → 0.9.5 hardening (RC) → **1.0.0** curated on `main`. |

---

## 1. Where the project is (facts from the snapshot)

- ~68k lines of JS/CSS; `js/main.js` = 15.8k lines / ~440 functions; 46 scripts loaded in fixed order; 41 MME globals.
- **~21k lines of Markdown/TXT docs** (17.5k under `docs/`), plus 45 validator scripts (~28k lines).
- Validators are almost all **regex checks on source text**. Only 2 scripts use a browser. `npm run validate:reports` runs **nothing** (empty group).
- The period dropdown bug proved the gap: validators were green while the control was dead.
- The status files disagree: AGENTS.md says 0.7.0→0.8.0 and ACT 4 "not authorized"; ROADMAP says Package 7 "PLANNED"; `project-state.json` is from 30 Oct with target 0.9.0; `sw.js` is 0.9.2; workflow §25/§28 still plan Reminders for 0.9 and visual work for 0.10.
- ROADMAP.md contains "Package order after Package 5" **twice** with different content and the Compact Capture note **three times**.
- `PLAYWRIGHT_MCP_BROWSER_VALIDATION.md` says headless browsers cannot test Workspace features. **Not true anymore:** `?mme-fixture=projects-review` loads a read-only Workspace and I ran the Report flow headless against it.
- Sidebar Report panel: "Generate Quick Report" and Draw.io reconcile are already hidden (`hidden` fieldsets); their code paths remain and are decided in Phase 3/4.
- The service worker serves precached local files (including `report-panel.js`) cache-first until `APP_VERSION` changes, so fixes can look "not applied" during development.
- Production files contain embedded self-tests with real customer names (e.g. `workspace-parser.js`, `report-markdown-import.js`). Customer names also appear in several architecture docs.

---

## 2. Phase plan to 1.0

Each phase ends with: commit → `git tag accepted/<name>` → STATE.md updated.
Release closure (help text, release notes entry, single APP_VERSION bump) happens **once per version**, never during experiments.

### Phase 0 — Finish what is open (now) → 0.9.3
1. ~~Land the period/zoom patch~~ — OWNER ACCEPTED 14 Dec 2026; commit + tag `accepted/report-period-zoom`.
2. Finish the remaining Sidebar consistency items.
3. Fix `Help: contextual indicator missing for journal-reports`: the Report header has no `.workspacePanelBadge`, which `contextual-help.js` requires. Add a badge showing the current period label.
4. Release closure → **0.9.3**. Tag `accepted/0.9.3`.
5.

### Phase 0.5 — Visual overhaul (before 1.0; CSS + markup only, no behavior changes)
Goal: a calm, consistent look worth showing — one accent, one type scale, one icon set.
Findings (Repomix 32): 87 distinct colors (401 hard-coded), two accents
(green sidebar #16a34a / blue #1976d2) + cyan focus, 25 font sizes, 13 radii,
8 undefined variables (--muted, --text-secondary, --danger, …), 56 emoji icons,
126 !important, no system theme, no prefers-reduced-motion.
- V1 Foundation: css/tokens.css (light/dark palette, 6-step type scale,
  3 radii, 4-px spacing); alias old variables; define missing ones;
  System/Light/Dark; reduced motion.
- V2 Icons + top bar: local SVG icons; [logo · workspace / doc · saved dot]
  [Edit | Read | Map] [Save · Export · theme · ⋯]; developer tools into ⋯.
- V3 Sidebar (with C2–C3): unified headers, 32–36 px rows, selection tint,
  empty states, remembered collapse.
- V4 Read view + editor + map palette.
- V5 Expanded views + Report Reader as a printed document.
- V6 Overlays, toasts, narrow/S22 layout; remove touched !important / hex.
Rule: every V-ACT keeps npm run e2e:report green and adds screenshots
(light/dark × wide/narrow) via scripts/e2e-visual.cjs for owner approval.
Order: 0.9.3 → C1 → V1–V2 → C2–C4 + V3 → V4–V5 + report closure → V6 → hardening → 1.0
Status: PLANNED — each V-ACT needs explicit owner authorization.

### Phase 1 — Clean house (docs + deletions; no runtime change) — 1–2 sessions
1. Create the new doc structure (section 3) and move content into it.
2. Archive/delete the items in section 4.
3. Replace `.cline/rules/00-…md` with a 10-line pointer to AGENTS.md.
4. Add `scripts/check-state.cjs`: fails if APP_VERSION in `sw.js`, the release notes top entry and `docs/STATE.md` disagree.
5. Remove customer names from docs and embedded tests (replace with `Customer A/B`).

> Why now: every later ACT gets cheaper and the agent stops starting from a wrong picture. It is docs-only, so it cannot break the app.

### Phase 2 — Test foundation — 2–3 ACTs
0. Development service-worker rule: on localhost/Codespaces, skip SW registration (or use network-first for local files) so changes are always visible; keep normal SW behaviour for release tests. Until then: DevTools → Application → Service workers → **Update on reload**.
1. Add `@playwright/test` (dev dependency) and `tests/e2e/`. One `npm run e2e` that starts the static server and runs specs against fixtures.
2. Add fixture `reports` (dated projects, tasks with status/importance, notes with titles ≠ filenames, an archived note) and freeze time with Playwright's clock.
3. First specs: Sidebar ⇄ Composer period, section selection both ways, Generate → Save → reopen equals original, zoom 100/113/125, narrow layout.
4. Codespaces: devcontainer `postCreateCommand` installs dependencies + Chromium.
5. S22: same specs over CDP (`MME_CDP=http://127.0.0.1:9222`). Optional, never required for a merge.
6. Optional: GitHub Actions runs `npm run e2e` on push to `development`.
7. Validators: freeze; delete those for closed packages (section 4); convert the few that test pure logic into real unit tests (period math, parser, report Markdown builder).

### Phase 3 — Report closure → 0.9.4 — max 3 ACTs
1. **Saved Markdown fields** (proved in the downloaded file, not only on screen): task importance/priority, real created/updated where the record has them, note title + physical filename + document date + file modified date (labelled honestly), useful project fields.
2. **Reopen / Update:** reopen restores the original configuration and selections without refiltering; explicit **Update** reads the current Workspace and **saves a new report** (never overwrites). I did not find an Update action in the code.
3. Remove the Sidebar's duplicate period state (`temporaryConfig` dates) and the legacy Quick Report path; Composer is the only owner.
4. One integrated e2e scenario: non-default section order, one section period override, one excluded record, reopen old report, Update-as-new.
5. Release closure → **0.9.4**.

### Phase 4 — 1.0 hardening → 0.9.5 (release candidate)
1. **Vendor CDN libraries** (section 6).
2. One shared `escapeHtml` / `escapeAttr` module; remove the 10 + 3 copies as files are touched.
3. Replace empty `catch {}` with `catch (e) { log(...) }` in Report, Sidebar, Workspace files (≈420 empty catches overall — fix where touched, not all at once).
4. UI cleanup for release: remove unvalidated buttons/screens; decide on the mode selector; Journal as default startup (check it is still true).
5. Draw.io: decide — hide for 1.0 or ship disposable export only.
6. Owner acceptance matrix (short, only what automation can't do): real File System Access Save/Save As, PWA update card, DeX wide layout, light/dark spot checks.
7. Release closure → **0.9.5 RC**.

### Phase 5 — 1.0.0
1. Curated branch from `development`: reduced, complete, nothing unvalidated.
2. Merge to `main`, tag `v1.0.0`, release notes = "what 1.0 is".
3. `development` continues toward 1.1 / 2.0 with experimental work preserved.

---

## 3. One place for the work — new documentation structure

### Target layout

```
AGENTS.md                 ≤ 60 lines. Pointer + 10 hard rules. Cline rule file only says "read AGENTS.md".
docs/
  STATE.md                ≤ 80 lines. THE ONLY place for: version, branch, HEAD tag,
                          active phase/ACT, status, next step, open defects, known risks.
  WORKFLOW.md             ≤ 250 lines. PLAN → ACT → REPORT, ACT template, status words,
                          git rules, test commands, Codespaces + Termux notes, release closure.
  ROADMAP.md              This file. Ordering and ideas only — no live status.
  ARCHITECTURE.md         ≤ 500 lines. Current durable contracts: owners, data model,
                          Markdown/Workspace format, Report snapshot rules, Save semantics.
  decisions/ADR-*.md      Keep. One decision per file, short.
  acts/                   One file per ACT: YYYY-MM-DD-<name>.md
                          (plan, exact changes, report, acceptance). Replaces runbooks/handoffs.
  archive/                Everything historical. AGENTS.md says: never read unless asked.
```

`project-state.json` → delete, or keep generated from STATE.md by `check-state.cjs`. Pick one; never edit both.

### Rules that make the job clearer
1. **Status lives only in STATE.md.** Other files link to it; they never repeat versions or ACT states.
2. **Required reading per session ≈ 150 lines:** AGENTS.md + STATE.md + the active ACT file. WORKFLOW/ARCHITECTURE sections only when the ACT names them.
3. **Every bug ACT starts with reproduction:** record the first wrong value before editing. No speculative "race condition" fixes.
4. **One concern per ACT.** If a second problem appears, record it in STATE.md "open defects" — don't fix it in the same ACT.
5. **Accepted points are git tags** (`accepted/…`). "What changed since it worked?" = `git diff accepted/x..HEAD` or `git bisect`.
6. **Strong model diagnoses and writes the patch; a cheap model may apply it.** If a patch does not apply, apply the same hunks by hand — never redesign.
7. **The ACT file is the handoff.** When the agent finishes, it fills the REPORT section of the same file. No separate runbook/handoff files.

### ACT file template (`docs/acts/YYYY-MM-DD-name.md`)

```
# ACT: <name>            Phase: <n>   Target version: <x>
## Evidence           what was observed (logs, screenshot, values)
## Root cause         file / function / first wrong value
## Change             exact edits or patch; files allowed
## Do not touch       files, behaviours, version/cache, commits
## Acceptance         numbered browser steps with expected values
## REPORT (agent fills)
- Branch / HEAD / dirty before & after
- Per change: file, function, what, how verified
- Commands + results
- Acceptance steps: BROWSER PASS / FAIL / NOT RUN with observed values
- Open issues
## OWNER ACCEPTANCE   date, result, notes
```

### STATE.md template

```
Version: 0.9.2 (sw.js)        Branch: development     Last accepted tag: accepted/…
Phase: 0 — Finish open work   Active ACT: docs/acts/2026-12-14-report-period-zoom.md
Status: IMPLEMENTED / STATIC PASS / BROWSER PASS / OWNER ACCEPTED
Next step: <one line>
Open defects: <list, one line each>
Known risks: <list>
Do not touch: re/, sys/ (owner decision pending)
```

---

## 4. Cleanup list — delete, archive, merge

Verify each item with `git log -- <path>` before removing; untracked `re` and `sys` need your decision.

| Item | Action | Reason |
|---|---|---|
| `PY`, `import/` | Delete | Empty |
| `fix-escape-final.cjs`, `fix-escape-simple.js` | Delete | One-off agent scripts |
| `find-files-current.patch`, `r1a-new-agent-baseline.patch` | Delete | Old patches |
| `cdp-smoke.cjs`, `mme-cdp-evidence/` | Delete; gitignore evidence dirs | Replaced by `tests/e2e` |
| `tsconfig.json` + `typescript` devDependency | Delete | Default template, nothing runs `tsc` |
| `VERIFY.md` (1,335 lines), `VALIDATION_REPORT.txt`, `STATUS.md`, `TODO.md` | Archive | Historical; conflicting status |
| `NEXT_CYCLE_PLAN.md` | Move unique ideas into ROADMAP §9, then archive | Superseded |
| `EXPANDED_VIEWS_HANDOFF.md`, `MarkmapEditor_Expanded_Views_Coder_Runbook.txt` | Archive | Replaced by ACT files |
| `docs/ai-state/*` (5 files) | Delete | "Compatibility pointers only" — noise |
| `docs/work/CURRENT.md`, `docs/validation/CURRENT_VALIDATION.md`, `project-state.json`, `docs/packages/P6-CONSISTENCY.md` | Merge into STATE.md, archive originals | Four status sources → one |
| `docs/AI_DEVELOPMENT_WORKFLOW.md` (1,220) + `AI_DEVELOPMENT_ENVIRONMENT.md` (484) | Condense into WORKFLOW.md; drop §25/§28 | Too long; outdated plans |
| `docs/PRODUCT_PRINCIPLES.md` (783) | Condense to ~100 lines inside ARCHITECTURE.md | Rarely needed in full |
| `docs/validation/PLAYWRIGHT_MCP_BROWSER_VALIDATION.md` | Rewrite as WORKFLOW "Testing" section | Wrong claim about fixtures |
| `TEST_CATALOG.md`, `OWNER_TEST_MATRIX.md`, `OPERATIONAL_FOUNDATION_COMPLETE.md` | Fold into WORKFLOW Testing; archive | |
| Closed-package plans in `docs/architecture/` (Package 2, 4, ACT3 Projects Review, Projects Discovery MVP 1,770, Quick Report MVP 1,482, Workspace Host plan, Navigation History V1, Local Fixture plan, consistency plan, surface inventory) | Extract current contracts into ARCHITECTURE.md; archive | ~12k lines of plans agents keep reading |
| `report-mode-proposal.md` | Archive **after removing customer names** | Old proposal; confidential names |
| Validators for closed packages (`act2a-checkpoint-harness`, `package3-device-workspace`, `project-device-acceptance`, mutation-control scripts once e2e covers them) | Delete or archive | Regex checks; replaced by e2e/unit |
| Embedded self-tests in `workspace-parser.js`, `report-markdown-import.js` | Move to `tests/unit/` | Test code in production files |
| Legacy Task renderer paths ("legacy renderer bypassed"), Quick Report generator path | Remove in Phase 3/4 after e2e covers the replacements | Dead or duplicate paths |

---

## 5. Testing strategy

| Tier | Where | What | When |
|---|---|---|---|
| T0 syntax | S22, Codespaces | `node --check` on changed files, `git diff --check` | Every ACT |
| T1 unit | S22, Codespaces | Real code executed in Node: period math, parser, report Markdown builder (snapshot of generated Markdown from the `reports` fixture) | Every ACT touching logic |
| T2 e2e | **Codespaces (canonical)** | Playwright specs on fixtures, fixed clock, vendored libs | Every ACT touching UI; before tag |
| T2 on phone | S22 Termux Chromium via CDP | Same specs, `MME_CDP` env var | Optional, when away from laptop |
| T3 owner | Your devices | File System Access Save, PWA update, DeX layout, themes | Once per version |

Rules: no new regex-on-source validators; a test that passes while the feature is dead is deleted. The agent reports NOT RUN honestly when a tier was not executed.

**Codespaces setup:** `devcontainer.json` → `postCreateCommand: npm ci && npx playwright install --with-deps chromium`. Remove unused VS Code extensions there.
**S22 setup:** Termux Chromium started with `--headless --remote-debugging-port=9222`; specs use `chromium.connectOverCDP(process.env.MME_CDP)` when set. Playwright cannot download its own browser on Android — that's why CDP mode exists.

---

## 6. CDN libraries — pin, then vendor

Today `index.html` and `sw.js` load `d3@7`, `markmap-lib`, `markmap-view` **without exact versions**, plus marked, KaTeX (+ fonts), highlight.js, webfontloader, ~25 CodeMirror modules from deno.land, and shiki (lazy, from `main.js`).

Risks: an upstream release can break the app overnight; devices can cache different versions; first load on S22 needs internet; headless tests depend on the network.

1. **Pin now (Phase 0/1, tiny change):** replace unpinned URLs with the exact versions currently working (read them from the resolved jsDelivr URL or the SW cache). Same URLs in `index.html` and `sw.js`.
2. **Vendor in Phase 4:**
   - `vendor/manifest.json` lists `url → local path` for each file.
   - `scripts/vendor-sync.cjs` (uses `curl`, runs on Termux and Codespaces) downloads exactly those files.
   - Commit `vendor/`. `index.html`, the CodeMirror import map (`"codemirror/": "./vendor/codemirror_esm@6.0.1/esm/"`) and the SW precache point to local paths.
   - shiki: keep lazy; vendor only if it is part of 1.0, otherwise leave as optional online feature.
3. Result: app fully offline on S22, deterministic tests, no CDN outage risk.

---

## 7. Code health

**Before 1.0 (Phase 3–4, only where touched)**
- Single owner per state (period, sections) — remove Sidebar copies.
- Shared escape module; error logging instead of empty catch.
- Pinned + vendored libraries.
- Remove legacy/duplicate paths once e2e guards the replacement.
- Customer names out of code and docs.

**After 1.0 (incremental, never a big rewrite)**
- Split `main.js` (15.8k lines) by extracting a module only when working in that area.
- Move to ES modules gradually; reduce the 41 globals and the 46-script load order.
- `workspace.css`: replace the ~262 fixed `px` font sizes with shared CSS variables (better zoom and theming).
- Review the 119 `innerHTML` uses that render content from Markdown files.

---

## 8. Report — full list

**Before 1.0 (correctness)**
- Period/zoom fix accepted in browser.
- One Sidebar path to the Composer.
- Saved-Markdown fields proven (Phase 3 item 1).
- Reopen = snapshot; Update = new file.
- Help topic + English labels.
- Clear inclusion reasons; accurate status and totals.

**After 1.0**
- 1.1: per-section styles (text/list, table/columns, compact cards) — presentation only, never changes Markdown or selections; chosen in Composer, switchable per section in Reader.
- 1.1: self-contained HTML export (email/presentation).
- 1.1: saved report presets (e.g. "Weekly manager report").
- 1.2: Groups in report scope (see §9).
- 1.2: **compare with previous report** — new / closed / changed since last saved report. *(new idea)*
- 1.2: Highlights section (once the Highlights model exists).
- 1.x: Draw.io disposable export; Reveal.js presentation from a report.
- 1.x: AI-drafted Summary/Closing, shown for approval before save.

---

## 9. After 1.0 — versions and the complete wishlist

### 1.1 — "Use it daily"
- **Compact Capture** as a layout preset: menu, title, Unsaved status, Save, one surface at a time (Edit/Read/Map). Reuse existing editor, handle, dirty state, Save, Today, New Note, Open Workspace. Max 3 ACTs; defer if it needs a second editor owner, a new session model or window infrastructure. Always-on-top optional.
- Report styles + HTML export + presets.
- **AI step 1: "Export workspace context"** — JSON/Markdown snapshot of normalized Projects/Tasks/Notes for Copilot or Cline. No key, no data sent by the app.
- Back to Top control (one control, appears after meaningful scroll).

### 1.2 — "Organize"
- **Groups V1, read-only**, derived from the file prefix `<group> - <name>`: filters/columns in Tasks, Projects, Reports; optional *By Group* mode in Projects Review; filter in Find Files; generation scope in Report Composer. No schema, no automatic renaming; files without a group keep working. Later: structured Project-to-Group links, integration with Highlights, Reminders, Reports, Reveal.js, Graph.
- Workspace Knowledge / File Knowledge refinements; persistent document context; Current Document vs File Knowledge separation (re-evaluate).
- Unified Open study: one entry with "Open Workspace" / "Open Markdown File" reusing the existing editor.

### 1.x — "Ask"
- **AI step 2: read-only "Ask your workspace"** using the app's normalized data with constrained tools. Key handling and data-to-provider decision documented as an ADR first.

### 2.0 — "Second generation"
- **AI assistant** that proposes edits as a diff; nothing applied without approval.
- Shared `@` attribute layer + context-aware completion + optional insertion control (together, opt-in).
- Shared attributes for Tasks, Projects, Reminders; People/assignee identity.
- **Highlights + Reminders** as one model (undated = highlight, dated = reminder with alerts; advanced recurrence later).
- Draw.io internal architecture + embedded editor.
- Reveal.js completion; Mermaid; Graph visualizations.
- Subprojects / Project hierarchy; Milestones and Gantt.
- Rename File with automatic Wiki Link rewriting; monthly calendar; extraction to Knowledge; non-Markdown assets browser.
- Optional-feature configuration (hide UI without deleting Markdown or managed comments).
- HTML-pane tabs; generalized pane surfaces; deferred Report window composition.
- ES-module architecture; major visual redesign.

### Parked (archived, re-open only with new evidence)
Standalone Note and its variants (fourth Note mode, Journal Standalone, Recent Standalone, promotion Note⇄Workspace), Editor with persistent local Task Sidebar, Editor-as-View restructuring, Journal-first redesign, unified mode architecture.

### Principles that stay (not features, but must not regress)
Markdown is the source of truth · archive instead of delete · hidden frontmatter in UI, user tags visible · single Save overwrites the open writable file, Save As fallback, cancel does nothing, date suffix only on download fallback · Chrome as default target · saved reports are reproducible snapshots · one mutation owner per entity · release notes shown once after activation and always available.

---

## Additions (16 Dec 2026) — improvements found in Repomix 35

### Before 1.0 (small, high value)
- UX: emoji icons render as empty boxes on systems without emoji fonts → SVG icons (V2).
- UX: top bar 11 controls → [doc name · saved dot] [Edit|Read|Map] [Save · Export · theme · ⋯] (V2).
- UX: Report Composer section header has two stacked checkboxes ("Projects (0)" +
  "Use global period") → one include switch + a small "Period: global ▾" chip (R2).
- UX: "Period preset" label misaligned; zoom control larger than actions; navigator all bold (R2/V5).
- UX: Today / New Note are big full-width buttons → compact action row (S1/V3).
- UX: Empty states with one action ("No projects in this period · Change period").
- UX: Keyboard: Ctrl/Cmd+S Save, Ctrl/Cmd+E Edit/Read toggle, Esc closes overlays.
- UX: Unsaved-changes guard on tab close (beforeunload) if not already present.
- Test fixture: add one dated project in the current year, one done task with a completion
  date, and one dated note, so Report/period behavior can be smoke-tested (R2).
- Code: shared escape helper (10 copies of escapeHtml, 3 of escapeAttr) — replace where touched.
- Code: replace empty `catch {}` with a logged catch in files touched by an ACT.
- Code: pin + vendor CDN libraries (offline S22, deterministic) (H1).
- Code: dev mode — skip service-worker registration on localhost/*.app.github.dev unless
  `?sw=1`, so fixes are visible without "Update on reload" (H1).

### After 1.0
- 1.1: Compact capture preset; report styles + HTML export + presets; workspace context
  export for AI; Back-to-top; remembered sidebar collapse.
- 1.2: Groups V1 from "<group> - <name>"; compare with previous report; report health
  check (projects without stage, empty tasks) with links to fix.
- 1.x: read-only "Ask your workspace" (ADR first: keys and data).
- 2.0: AI edits as approved diffs; @ attribute layer; Highlights + Reminders; Draw.io
  internal; Reveal.js "Present"; ES modules; split main.js; CSS px → tokens everywhere.

## UI/UX revision for 1.0 (mockup-first)
Process for every visible change:
1. Planner sends an interactive mockup (light/dark, wide/phone) built from the current code.
2. Owner replies ok or asks for changes; iterate on the mockup, not on code.
3. Planner delivers one method: full kit (finished files) · patch (exact edits) · ACT only.
4. Agent copies, wires, runs `npm run check`, commits.
5. Owner checks 1–3 lines by hand against the approved mockup.
Invisible work (bugs, hardening, docs) skips step 1.

| # | Screen | Status | Main ideas |
|---|---|---|---|
| U1 | Top bar + icons (V2) | Mockup approved · kit delivered | Doc name + saved dot, Edit·Read·Map, Layout·Export·⋯·Save, SVG icons |
| U2 | Sidebar (S1+S2) | Mockup approved · kit next | 3 regions: actions · Current Document (works without workspace) · Workspace panels; same header for every panel; max 3 rows then "Open … ›"; rows only navigate; complete/priority only in Current Document + Task Board; project card in Current Document; collapse remembered; no-workspace shows only regions 1–2 |
| U3 | Welcome + starter document | Mockup next | One short screen (Journal only): what it is + Open workspace / New document / Open file; shorter starter text with 3 examples (tasks, links, map) |
| U4 | Read view + HTML viewer + CodeMirror | Mockup | Read as the main rendered view; readable column, typography, tables, task checkboxes; editor palette aligned with Read; HTML viewer only in Review/Presentation |
| U5 | Markmap | Mockup | Branch palette from tokens; floating zoom/fit pill; background |
| U6 | Task Board (expanded) | Mockup | Same header pattern; columns/filters; complete + priority here |
| U7 | Projects Expanded | Mockup | Same header pattern; stage chips; edit only here; open from sidebar with project selected |
| U8 | Report Composer + Reader | Mockup | One include switch + period chip per section; tasks grouped by source note; source buttons; priority/owner; Reader as printed document |
| U9 | Templates + OKF format | Review | Align templates and the starter with the OKF workspace format (owner to share the spec); one Templates entry in ⋯ |
| U10 | Overlays, toasts, narrow/S22 | Mockup | One modal shell (Help, Release notes, Welcome); toasts; phone layout |

Order: U1 → U2 → U3 → U4 → U5 → U6 → U7 → U8 → U9 → U10, interleaved with the
functional ACTs in docs/STATE.md; U1–U8 are required for 1.0.

After 1.0 (recorded, not planned yet):
- Editable formatted view: CodeMirror live preview (Markdown stays the source;
  formatting shown inline, symbols visible only on the active line). Not HTML editing.

## 10. What to do next (in order)

1. Commit + tag the accepted period/zoom fix; commit this roadmap as `docs/ROADMAP.md`.
2. Finish the Sidebar consistency items + Report Help badge; release **0.9.3**; tag.
3. Phase 1 docs cleanup — I can write the new AGENTS.md, STATE.md and condensed WORKFLOW.md for you to review before the agent moves files.
4. Pin CDN versions (same session as step 3 or 2).
5. Phase 2 e2e foundation, then Phase 3 Report closure guarded by those tests.
