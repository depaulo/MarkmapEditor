# Tour note + syntax playground — reuse plan (for the Templates / Onboarding ACTs)

> **TPL (0.9.11) outcome — supersedes the three-document plan below.** Two pieces only:
> **Quick guide** (window, six short cards: Markdown, Map, Tasks, Projects, Links, Report) and
> **Playground** (`docs/starter/playground.md`, mirrored in `js/templates/start-content.js`; five `##` branches, complete syntax).
> The big "Tour note" is dropped: its core-loop text went into the Quick guide and Welcome cards, its syntax into the Playground.
> Journal and Slides sections stay dropped. `syntax-playground.md` and `starter-archive-0.9.0.md` remain as archives.
> Release checklist: "Quick guide + Playground still match the app" (e2e:tpl checks the Playground copy).

Source: old starter document in index.html `<textarea id="md">` (v0.9.0, 715 lines),
archived as `docs/starter/starter-archive-0.9.0.md`.

## Three documents, three jobs
| Document | Job | Size |
|---|---|---|
| Welcome (exists) | first-minute choices | small |
| **Tour note** — "Start here" (new, built-in template) | conversation with the reader; core loop with live examples | big on purpose |
| **Syntax playground** (built-in template / example) | Markdown + Markmap syntax, test area | big, reference |

## Old sections → destination
| Old section | Destination | Action |
|---|---|---|
| Welcome intro, "What can I do here?" | Tour | Rewrite around the core loop: notes → tasks/projects → report |
| Start here | Tour | Update: New note (Today/Named), Open workspace |
| Understand the three views | Tour | Update to current views (Edit/Read/Map; later Grid) |
| Try Markdown: headings, emphasis, lists, numbered, blockquotes, links, tables, code, math | **Syntax playground** | Keep almost as is |
| Tasks | Tour (live tasks with #p1, due, nested) + playground (syntax) | Split |
| Images | Tour (one line) + playground | Rewrite with the new image rule (below) |
| Open and save files | Tour (short) | Keep Save/Save As rule; check that recovery drafts still exist |
| Journal mode | Tour | Rewrite as "Workspace" (modes are gone): notes/, Today, wiki links, Task Board, Projects, Report |
| Slides mode | — | Drop (mode removed); revisit with Reveal.js (2.0) |
| Adjust the workspace | Tour (short) | Update to topbar/Layout; later panes + layouts |
| Where should I go next? | Tour | Update: Help ?, Release Notes, Syntax playground link |
| Your turn | Tour (end) | Make it the core-loop exercise: add a task, a project, generate a report |
| Markdown examples / test area | **Syntax playground** | Keep |
| (new) Project example, breadcrumb headings, sample data "Customer A", Report exercise | Tour | Add |
| (new) Markmap options (front matter: colorFreezeLevel, maxWidth, initialExpandLevel) | Syntax playground | Add if supported by the pinned markmap version |

## Rules
- Tour and playground are real `.md` notes created from built-in templates; never forced.
- Sample data clearly marked ("Customer A"); archiving the tour removes it from all views.
- Release checklist item: "Tour + playground still match the app".
