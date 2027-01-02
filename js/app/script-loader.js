// @ts-nocheck

(function () {
  'use strict';

  // Classic dynamic script loader to keep index.html clean and preserve ordering.

function appendScript(src, { onload } = {}) {
  const s = document.createElement('script');
  s.src = src;
  s.async = false;
  if (onload) s.onload = onload;
  document.body.appendChild(s);
  return s;
}

// Runtime stylesheet loader (idempotent). Used for Screen Layout modules so
// index.html stays unchanged.
function appendStylesheet(href) {
  try {
    if (document.querySelector(`link[rel="stylesheet"][href="${href}"]`)) return;
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = href;
    document.head.appendChild(l);
  } catch {}
}

  // H3 — shared escape helper (MME_ESC) first: several modules delegate to it.
  appendScript('./js/core/escape.js');

  // Load order: navigation history -> UI overlays/modals -> templates data -> export helpers -> main -> editor visibility -> templates menu
  appendScript('./js/navigation/navigation-history.js');

  appendScript('./js/ui/welcome.js');
  appendScript('./js/templates/templates-data.js');

  appendScript('./js/export/export-actions.js');
  appendScript('./js/export/export-menu.js');

  // Workspace metadata/index parser (R-SPLIT2). Loaded before main.js so its
  // globals are available; main.js no longer declares these functions.
  // Task Lifecycle Core (T1A) loads first so parser normalization and future
  // reconciliation consumers resolve globalThis.MME_TASK_LIFECYCLE at call time.
  appendScript('./js/tasks/task-lifecycle.js');
  appendScript('./js/workspace/workspace-parser.js');

  // Workspace Host — lifecycle foundation. Loaded before capability/runtime
  // modules and workspace adapters.
  appendScript('./js/workspace/workspace-host.js');

  // Workspace command capability policy. Must exist before main.js command
  // guards execute.
  appendScript('./js/workspace/workspace-capabilities.js');

  // Runtime-only per-mode resources, including non-cloneable file handles.
  // Must load before mode-session.js and main.js.
  appendScript('./js/workspace/mode-runtime-sessions.js');

  // Mode session manager. Loaded after the runtime registry so capture and
  // restore can use the runtime-session API.
  appendScript('./js/core/mode-session.js');

  // Render controller (R-SPLIT4 + R-RENDER1). Loaded before main.js so
  // MME_RENDER globals are available.
  appendScript('./js/render/render-controller.js');

  // Journal Workspace Adapter — thin acknowledgement adapter. Loaded before
  // main.js so it can register with the Host and coordinate with legacy init.
  appendScript('./js/workspace/journal-workspace.js');

  // Virtual Workspace Index V1. Keep the existing relative order of these two
  // files to avoid changing already-validated Index startup behavior.
  appendScript('./js/workspace/workspace-index-workspace.js');
  appendScript('./js/workspace/workspace-index-document.js');

  // ACT 5B — Project record utilities (single currency + ordering owner) and
  // the pure Project metadata mutation owner. Both are pure and must load
  // before any Project consumer (Index build, Sidebar, Reports, Projects route).
  appendScript('./js/workspace/project-record-utils.js');
  appendScript('./js/workspace/project-metadata-mutation.js');

  // ACT 5C — Projects visual mutation adapter. PURE orchestration only: it
  // never writes files, never owns currentSaveHandle and never calls
  // createWritable. It reaches the editor/Save owners only through the
  // MME_PROJECT_EDIT_HOST bridge published by main.js.
  appendScript('./js/workspace/project-visual-adapter.js');

  // Screen Layout S2 — pane registry and edge restore. Loaded before main.js
  // so MME_VIEW_LAYOUT exists when main.js registers pane adapters.
  appendStylesheet('./css/view-layout.css');
  appendScript('./js/ui/view-layout.js');

  // Release foundation (ACT C–F): canonical release identity first, then
  // Help / Release Notes content + viewers. All must load before main.js, and
  // stylesheets stay idempotent via appendStylesheet for the cache boundary.
  appendScript('./js/release/release.js');
  appendScript('./js/ui/help-content.js');
  appendScript('./js/ui/help.js');
  appendScript('./js/ui/release-notes-content.js');
  appendScript('./js/ui/release-notes.js');
  appendScript('./js/ui/contextual-help.js');

  // Release foundation styles — loaded dynamically; also declared statically
  // in index.html as the first-paint fallback so markup renders consistently
  // even if a script load races.
  appendStylesheet('./css/release-notes.css');
  appendStylesheet('./css/contextual-help.css');

  // ACT 3B — SHARED WIKI LINK GRAMMAR. This is the single authoritative
  // extraction owner and MUST be appended before main.js: main.js carries
  // parseConceptLinks and wikiExpand, wiki-links.js loads later still, and the
  // CodeMirror bootstrap is a deferred module that evaluates last. Loading it
  // here is what lets all four consumers share one grammar without any of them
  // needing a duplicate regex fallback.
  appendScript('./js/links/wiki-link-grammar.js');

  // MME_TASK_CONTEXT — breadcrumb owner. Must load before main.js builds the
  // index so task records carry their heading context.
  appendScript('./js/workspace/task-context.js');

  // H3 — main.js split (move-only). Function declarations only, loaded right
  // before main.js so main.js top-level code finds them; names stay global.
  appendScript('./js/main/render-parse.js');
  appendScript('./js/main/workspace-index.js');
  appendScript('./js/main/document-mode.js');
  appendScript('./js/main/workspace-panels.js');
  appendScript('./js/main/workspace-sidebar.js');
  appendScript('./js/main/workspace-active.js');
  appendScript('./js/main/notes.js');
  appendScript('./js/main/document-io.js');
  appendScript('./js/main/menus-drafts.js');
  appendScript('./js/main/map-render.js');
  appendScript('./js/main/map-layout.js');
  appendScript('./js/main/file-save.js');
  appendScript('./js/main/preview-export.js');
  // H3 — end of main.js split files.

  appendScript('./js/main.js', {
    onload: function () {
      // Durable ready flag: fixture loader checks this after registering its
      // mme-main-ready listener so both startup orders activate the fixture.
      globalThis.MME_MAIN_READY = true;
      // main entry notifies other modules that UI actions can be wired
      window.dispatchEvent(new Event('mme-main-ready'));
    },
  });

  appendScript('./js/editor/editor-visibility.js');

  // IMG — Add image window (local + online pictures), paste/drop, local picture display.
  appendScript('./js/editor/image-assets.js');

  // TPL — start content (built-in templates + Playground), then the New note
  // window / Quick guide / Playground owner.
  appendScript('./js/templates/start-content.js');
  appendScript('./js/ui/new-note.js');
  // UI-A1 — one editor tool row with words (forwards to the existing buttons).
  appendScript('./js/ui/editor-bar.js');

  // UI-A2/A3 — map level readout + cursor branch, and the HTML Preview More menu.
  appendScript('./js/ui/map-bar.js');
  appendScript('./js/ui/read-bar.js');

  // UI-A4 — one scroll/position model (editor, Read, HTML Preview, map).
  appendScript('./js/ui/doc-sync.js');

  // UI-B2 — Read and the HTML Preview as one document surface (the "never twice" rule).
  appendScript('./js/ui/doc-surfaces.js');

  // R-META2 — metadata template split. Load before templates-menu so
  // metadata/body composition helpers are available.
  appendScript('./js/templates/metadata-templates.js');

  // R-META3 — frontmatter visual hide/collapse. Load after editor visibility
  // and before templates-menu so CodeMirror-dependent wiring can use the
  // editor view when available.
  appendScript('./js/editor/frontmatter-visibility.js');

  // R-LINK1 — wiki links. Load after workspace index and editor are ready.
  appendScript('./js/links/wiki-links.js');

  // ACT 4 Slice 1 — Canonical File Knowledge Projection. Pure projection over
  // the saved Workspace Index and live editor text; reuses MME_TASK_LIFECYCLE
  // and MME_WIKI_LINKS. Loads after wiki-links.js so MME_WIKI_LINKS is
  // available at call time.
  appendScript('./js/workspace/file-knowledge-projection.js');

  // R-TASK2 + R-TASK3 — task search, filters, and priority.
  appendScript('./js/workspace/task-review.js');

  // Simple Task Board Quick View — consumer of the three-level Task
  // architecture. Loaded after task-review.js so it can reuse the TaskReview
  // source resolver / navigation owner (MME_TASK_REVIEW) at call time.
  appendStylesheet('./css/task-board.css');
  appendScript('./js/tasks/task-board.js');

  appendScript('./js/templates/templates-menu.js');

  // ACT H1 — pure Reviewed Report Markdown importer. Loaded first among the
  // Report modules; it is independent and exposes MME_REPORT_MARKDOWN_IMPORT
  // without DOM, file handles, or workspace scan.
  appendScript('./js/report/report-markdown-import.js');

  // ACT H2 — pure Draw.io template reconciliation engine. Loaded after the
  // H1 importer so the reconciler can consume its fields projection; before
  // the Quick Report dictionary/generator/panel so its global is available.
  appendScript('./js/report/drawio-report-reconciler.js');

  // ACT H3 — Draw.io Report reconciliation UI. Adapter-driven and self-wiring
  // via its module-ready event; loaded before the dictionary/generator/panel.
  appendScript('./js/report/drawio-report-panel.js');

  // Expanded View presentation blocks — shared visual vocabulary for Index,
  // Composer, and Reader. Load before Report modules so MME_EXPANDED_VIEW_BLOCKS
  // is available at call time.
  appendScript('./js/ui/expanded-view-blocks.js');

  // Report period presets — single source of truth for Sidebar and Configure.
  // Must load before report-dictionary, report-composer, and report-panel.
  appendScript('./js/report/report-period.js');

  // ACT E + ACT F — Quick Report modules. Order: dictionary, generator, panel.
  // The panel tolerates an absent Workspace Index at load and dispatches a
  // narrow module-ready event; main.js ensures the panel during sidebar
  // finalization when the module is available.
  appendScript('./js/report/report-dictionary.js');
  appendScript('./js/report/quick-report-generator.js');
  appendScript('./js/report/report-panel.js');

  // ACT 5B-4 — Dedicated Projects route + container foundation. Loaded last so
  // the Host, capabilities and Project utils are already available. Registers a
  // third Host workspace (`projects`); it does NOT reuse the Workspace Index
  // container.
  appendScript('./js/workspace/projects-view.js');

  // F1 — Local-only Workspace fixture loader. Registered before the
  // 'mme-main-ready' event so it can expose the guarded activation seam used
  // by the Workspace open boundary.
  appendScript('./js/workspace/fixture-loader.js');

  // V2 — local SVG icons + top bar (re-composes #toolbar; loaded last).
  appendScript('./js/ui/icons.js');
  appendScript('./js/ui/topbar.js');

  // U2 — Sidebar (three regions: Actions, Current Document, Workspace panels).
  appendScript('./js/ui/sidebar.js');

})();
