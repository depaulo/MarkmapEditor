# MME Roadmap

Status: official · updated 2026-12-27 · current release 0.9.5

## Direction
**Positioning:** Write meeting notes; get your tasks, pipeline and a source-linked report for your manager — local, in the browser.

**Principles**
- 1.0 = clarity and the core loop: **capture → tasks/projects → report**.
- ~5 visible concepts: **Notes, Tasks, Projects, Report, Views**; advanced items one step away.
- One view model (panes + layouts), one expanded-view model (full screen + "← Back"), no legacy controls.
- Differentiators before parity. `.md` is the single source of truth. Files stay local.
- Workflow: inspect → mockup (if visible) → approval → kit / ACT → Cline → `npm run check` → owner checks → release.

## 0.9.x → 1.0
1. **C1 Context breadcrumb** + pin CDN versions + report style restore + docs (in progress → 0.9.6)
2. Task Board → full-screen expanded view
3. **H1b Vendor libraries** (offline, deterministic tests)
4. **H2 Source cleanup** — legacy controls/paths, dead validators, shared escape helper
5. **H3 Split big files** (move-only, no behavior change): `main.js` (3–4 ACTs), `report-composer.js` (1–2)
6. **Images rule** — one portable rule for workspace and standalone (see below)
7. **Templates system** — `.md` templates with `{{date}}`/`{{title}}`; built-ins (Today, Meeting, Project, Report, Tour, Syntax playground) + workspace `templates/`; OKF compliant
8. **1.0 UI revision**
   - Core-loop onboarding: Welcome (small) + **Tour note** (big, live examples) + **Syntax playground**
   - Single **New note** popover: Today · Named · From template
   - ~5 visible concepts; Sidebar cleanup; Editor, Markmap, Read/HTML (+ panes/layouts base)
   - Tasks/Projects expanded views; Reports polish; visual consistency
   - Name and tagline review
9. **1.0 release** — reduced, polished version on main

## Images rule (decision draft)
- **Write:** Add Image copies the file to an `assets/` folder **next to the note** and inserts `./assets/<name>` (same rule in workspace and standalone → portable; works in other Markdown apps).
- **Standalone:** copying needs folder access → ask once for the note's folder; if refused, insert the path and tell the user where to put the file.
- **Read/resolve order:** 1) relative to the note (`./assets/`, `./images/`, legacy `../assets/images/`); 2) workspace root `assets/` and `assets/images/` (legacy); 3) by file name anywhere in the workspace (first unique match).
- Never embed images as base64 by default.

## 1.x — differentiators first
Groups · Compact meeting notes · Report period comparison · Report presentation export · Reminders · Highlights · Grid view (read-only → Copy/CSV → simple formulas) · View zone + slot templates (→ drag-to-swap) · Mermaid · Workspace/File Knowledge · Tasks table (.md format first) · Unsaved-report warning · Content search with hit-level breadcrumb

## 1.x — parity (last)
Graph view · Live preview (evaluate)

## 2.0
Draw.io architecture · @ layer · Reveal.js · AI-assisted plans (bundle → reviewed plan → deterministic apply) · major redesigns

## Done
0.9.4 Welcome/starter, Read refresh, Current Document · 0.9.5 Report tables, sources, group/sort, peek, Back to Report · Standalone note (working)
