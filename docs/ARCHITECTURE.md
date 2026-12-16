# Architecture — current durable contracts
Short on purpose. Detail lives in code comments and docs/decisions/ADR-*.md.
Old plans are in docs/archive/ — read only if an ACT points there.

## Runtime shape
- Static PWA, no build step, no backend. `index.html` → `js/app/script-loader.js`
  loads classic scripts in a fixed order (order matters; see the loader).
- Modules publish one global API each (`globalThis.MME_*`). Prefer calling the API over
  reaching into another module's internals.
- `sw.js` precaches the app shell; `APP_VERSION` there and `js/release/release.js` must match.
- External libraries (d3, markmap, marked, CodeMirror via deno.land, KaTeX, shiki) load
  from CDNs today — to be pinned and vendored in H1.

## Module map (owner → global)
| Area | Files | Global |
|---|---|---|
| App shell, editor, toolbar, save/open, sidebar panels | js/main.js (large; split only when touched) | MME_APP, WORKSPACE_STATE, WORKSPACE_INDEX_STATE |
| Modes | js/core/context.js, js/core/mode-session.js | APP_CONTEXT_API, MME_MODE_SESSION |
| Layout presets + panes | js/ui/view-layout.js | MME_VIEW_LAYOUT |
| Workspace open/scan/state | js/workspace/workspace-controller.js, -scanner, -open, -state | WORKSPACE_API |
| Parser + index | js/workspace/workspace-parser.js, workspace-index-*.js | WORKSPACE_PARSER, MME_WORKSPACE_INDEX_DOCUMENT |
| Host (switches expanded views) | js/workspace/workspace-host.js | MME_WORKSPACE_HOST |
| Tasks | js/tasks/task-lifecycle.js, task-board.js, js/workspace/task-review.js | MME_TASK_LIFECYCLE, MME_TASK_BOARD, MME_TASK_REVIEW |
| Projects | js/workspace/projects-view.js, project-*.js | MME_PROJECTS_VIEW, MME_PROJECT_* |
| Report | js/report/report-composer.js (Composer + Reader), report-panel.js (Sidebar), report-period.js, report-dictionary.js | MME_REPORT_COMPOSER, MME_REPORT_PANEL, MME_REPORT_PERIOD |
| Links | js/links/wiki-link-grammar.js, wiki-links.js | MME_WIKI_LINKS |
| Help / release notes | js/ui/help*.js, release-notes*.js, js/release/release.js | MME_HELP_TOPICS, MME_RELEASE |
| Test fixture | js/workspace/fixture-loader.js (`?mme-fixture=projects-review`, localhost only, read-only) | MME_FIXTURE |
| Design tokens | css/tokens.css (loaded last; legacy variables alias to --mme-*) | — |

## Contracts that must not regress
- Markdown files are the source of truth; UI never silently rewrites them.
- One mutation owner per entity (Tasks: task-lifecycle; Projects: Projects Expanded).
- Save: one Save overwrites the open writable file; otherwise Save As; Cancel does nothing;
  date suffix only on download fallback.
- Archive instead of delete. Hidden frontmatter in UI; user tags visible.
- Reports: Composer owns the global period; Sidebar mirrors it. Saved report Markdown is a
  snapshot; reopening never refilters; explicit Update saves a NEW file.
  Selections outside the period are parked (kept, ignored, never in output).
- Modes: only Journal is enabled (`ENABLED_APP_CONTEXT_IDS`); Editor/Slides code is kept
  hidden. HTML viewer opens only via layout presets; reopen button only in Review/Presentation.
- Theme follows the system until the user toggles (`markmap:darkMode` only after a toggle).
