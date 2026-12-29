// @ts-nocheck
// Workspace sidebar panels: collapse state, Knowledge, Related, Tags / Find Files
// H3 — moved verbatim from js/main.js (function declarations only; no top-level code).
// Loaded by js/app/script-loader.js right before js/main.js; all names stay global.

// null or { path, mode } — ACT 4.2C-A local detail state

function getWorkspacePanelCollapsedState() {
  try {
    const raw = localStorage.getItem(WORKSPACE_PANEL_COLLAPSE_STORAGE_KEY);
    if (!raw) return { ...WORKSPACE_PANEL_DEFAULT_COLLAPSED };

    return {
      ...WORKSPACE_PANEL_DEFAULT_COLLAPSED,
      ...JSON.parse(raw),
    };
  } catch {
    return { ...WORKSPACE_PANEL_DEFAULT_COLLAPSED };
  }
}

function setWorkspacePanelCollapsedState(panelId, collapsed) {
  const state = getWorkspacePanelCollapsedState();
  state[panelId] = Boolean(collapsed);

  try {
    localStorage.setItem(WORKSPACE_PANEL_COLLAPSE_STORAGE_KEY, JSON.stringify(state));
  } catch {}

  return state;
}

function isWorkspacePanelCollapsed(panelId) {
  return Boolean(getWorkspacePanelCollapsedState()[panelId]);
}

function hasWorkspacePanelMarkup(panelId) {
  if (panelId === 'active') {
    return !!(
      document.getElementById('workspaceActivePanel')?.querySelector?.('#workspaceActiveBadge') &&
      document.getElementById('workspaceActivePanel')?.querySelector?.('#workspaceActiveBody')
    );
  }

  if (panelId === 'index') {
    return !!(
      document.getElementById('workspaceIndexPanel')?.querySelector?.('#workspaceIndexSummary') &&
      document.getElementById('workspaceIndexPanel')?.querySelector?.('#workspaceIndexMetrics') &&
      document.getElementById('workspaceIndexPanel')?.querySelector?.('#workspaceIndexUpdated')
    );
  }

  if (panelId === 'related') {
    return !!(
      document
        .getElementById('workspaceRelatedPanel')
        ?.querySelector?.('#workspaceRelatedSummary') &&
      document.getElementById('workspaceRelatedPanel')?.querySelector?.('#workspaceRelatedList') &&
      document.getElementById('workspaceRelatedPanel')?.querySelector?.('#workspaceRelatedBadge')
    );
  }

  if (panelId === 'tasks') {
    return !!(
      document.getElementById('workspaceTasksPanel')?.querySelector?.('#workspaceTasksSummary') &&
      document.getElementById('workspaceTasksPanel')?.querySelector?.('#workspaceTasksList') &&
      document.getElementById('workspaceTasksPanel')?.querySelector?.('#workspaceTasksBadge')
    );
  }

  if (panelId === 'journals') {
    return !!(
      document
        .getElementById('workspaceJournalsPanel')
        ?.querySelector?.('#workspaceJournalsList') &&
      document.getElementById('workspaceJournalsPanel')?.querySelector?.('#workspaceJournalsBadge')
    );
  }

  if (panelId === 'concepts') {
    return !!(
      document
        .getElementById('workspaceConceptsPanel')
        ?.querySelector?.('#workspaceConceptsList') &&
      document.getElementById('workspaceConceptsPanel')?.querySelector?.('#workspaceConceptsBadge')
    );
  }

  // ACT 6: the Archive panel uses the identical header/toggle/badge/list
  // contract as the Notes (journals) and Knowledge (concepts) panels, so it
  // must be recognized here exactly as they are.
  if (panelId === 'archive') {
    return !!(
      document.getElementById('workspaceArchivePanel') &&
      document.getElementById('workspaceArchivePanel')?.querySelector?.('#workspaceArchiveList') &&
      document.getElementById('workspaceArchivePanel')?.querySelector?.('#workspaceArchiveBadge') &&
      document
        .getElementById('workspaceArchivePanel')
        ?.querySelector?.('[data-workspace-panel-toggle]')
    );
  }

  if (panelId === 'projects') {
    return !!(
      document
        .getElementById('workspaceProjectsPanel')
        ?.querySelector?.('#workspaceProjectsBadge') &&
      document.getElementById('workspaceProjectsPanel')?.querySelector?.('#workspaceProjectsList')
    );
  }

  return false;
}

function ensureWorkspaceSearchPanel() {
  const host = getWorkspaceSidebarContentHost();

  if (!host) {
    log?.('Workspace Search: ensure failed; sidebar missing');
    return null;
  }

  let panel = document.getElementById('workspaceSearchPanel');

  if (panel) {
    return panel;
  }

  panel = document.createElement('div');
  panel.id = 'workspaceSearchPanel';

  panel.innerHTML = `
    <label id="workspaceSearchLabel" for="workspaceSearchInput">
      Search
    </label>

    <input
      id="workspaceSearchInput"
      type="search"
      placeholder="Search notes..."
      autocomplete="off"
      spellcheck="false"
    />

    <div id="workspaceSearchResults" hidden></div>
  `;

  const header = host.querySelector('.workspaceHeader');
  const filesSection = host.querySelector('.workspaceFilesSection');

  if (header && header.nextSibling && header.nextSibling.parentNode === host) {
    host.insertBefore(panel, header.nextSibling);
  } else if (filesSection && filesSection.parentNode === host) {
    host.insertBefore(panel, filesSection);
  } else {
    host.appendChild(panel);
  }

  log?.('Workspace Search: panel created');

  return panel;
}

function ensureWorkspaceActivePanel() {
  const host = getWorkspaceSidebarContentHost();

  if (!host) {
    log?.('Workspace Active: ensure failed; sidebar missing');
    return null;
  }

  let panel = document.getElementById('workspaceActivePanel');

  if (panel) {
    return panel;
  }

  panel = document.createElement('div');
  panel.id = 'workspaceActivePanel';
  panel.hidden = true;

  panel.innerHTML = `
    <button
      type="button"
      class="workspacePanelHeaderButton"
      data-workspace-panel-toggle="active"
      aria-expanded="true"
    >
      <span class="workspacePanelHeaderLeft">
        <span class="workspacePanelChevron" aria-hidden="true">▶</span>
        <span class="workspaceActiveTitle">Current Document</span>
      </span>

      <span id="workspaceActiveBadge" class="workspaceActiveBadge">
        No file
      </span>
    </button>

    <div class="workspacePanelBody">
      <div id="workspaceActiveBody" class="workspaceActiveBody">
        <div class="workspaceActiveEmpty">No active workspace file</div>
      </div>
    </div>
  `;

  const searchPanel = document.getElementById('workspaceSearchPanel');
  const indexPanel = document.getElementById('workspaceIndexPanel');
  const filesSection = host.querySelector('.workspaceFilesSection');

  if (searchPanel && searchPanel.nextSibling && searchPanel.nextSibling.parentNode === host) {
    host.insertBefore(panel, searchPanel.nextSibling);
  } else if (indexPanel && indexPanel.parentNode === host) {
    host.insertBefore(panel, indexPanel);
  } else if (filesSection && filesSection.parentNode === host) {
    host.insertBefore(panel, filesSection);
  } else {
    host.appendChild(panel);
  }

  log?.('Workspace Active: panel created');

  return panel;
}

function ensureWorkspaceIndexPanel() {
  const host = getWorkspaceSidebarContentHost();

  if (!host) {
    log?.('Workspace Index: ensure failed; sidebar missing');
    return null;
  }

  let panel = document.getElementById('workspaceIndexPanel');
  if (panel) return panel;

  panel = document.createElement('div');
  panel.id = 'workspaceIndexPanel';
  panel.className = 'workspaceSection workspaceIndexPanel';

  panel.innerHTML = `
    <div class="workspaceIndexHeader">
      <button
        type="button"
        class="workspacePanelHeaderButton"
        data-workspace-panel-toggle="index"
        aria-expanded="false"
      >
        <span class="workspacePanelHeaderLeft">
          <span class="workspacePanelChevron" aria-hidden="true">▶</span>
          <span class="workspaceIndexTitle">Workspace Knowledge</span>
        </span>
      </button>

      <span class="workspacePanelHeaderControls">
        <button
          id="btnRefreshWorkspaceIndex"
          type="button"
          title="Refresh workspace index"
          aria-label="Refresh workspace index"
        >
          ↻
        </button>

        <button
          id="btnOpenWorkspaceIndex"
          type="button"
          title="Open full Workspace Index"
          aria-label="Open full Workspace Index"
        >
          ▤
        </button>

        <span id="workspaceIndexBadge" class="workspacePanelBadge">
          Not ready
        </span>
      </span>
    </div>

    <div class="workspacePanelBody">
      <div id="workspaceIndexUpdated" class="workspaceIndexUpdated"></div>

      <div id="workspaceIndexSummary" class="workspaceIndexSummary">
        Index not ready
      </div>

      <div id="workspaceIndexMetrics" class="workspaceActiveCards workspaceIndexMetrics"></div>

      <div
        id="workspaceKnowledgeFindFilesSection"
        class="workspaceKnowledgeSection workspaceKnowledgeFindFilesSection"
      >
        <div class="workspaceKnowledgeSectionLabel">Find Files</div>
        <div class="workspaceKnowledgeSectionDescription">
          Search by file name or narrow the results with tags.
        </div>

        <div id="workspaceFindFilesSearchHost"></div>

        <div
          id="workspaceFindFilesSelectedTags"
          hidden
        ></div>

        <div id="workspaceFindFilesTagsHost"></div>

        <button
          id="workspaceFindFilesTagsToggle"
          type="button"
          class="workspaceFindFilesTagsToggle"
          hidden
          aria-expanded="false"
        >
          Show more
        </button>

        <div id="workspaceFindFilesResultsHost"></div>
      </div>
    </div>
  `;

  // Creation-time anchor only: place the newly created panel near the old
  // flat-sidebar position (after Tags, before Navigation History). Final
  // placement is owned by normalizeWorkspacePanelOrder(), which moves this
  // node into the accepted Workspace Knowledge order: Search, Workspace
  // Index, Notes, Knowledge, Projects, Tags, Archive.
  const tagsPanel = host.querySelector('#workspaceTagsPanel');
  const navControls = host.querySelector('.workspaceNavControls');

  let insertAnchor = null;
  if (
    tagsPanel &&
    tagsPanel.nextElementSibling &&
    tagsPanel.nextElementSibling.parentNode === host
  ) {
    insertAnchor = tagsPanel.nextElementSibling;
  } else if (navControls && navControls.parentNode === host) {
    insertAnchor = navControls;
  }

  if (insertAnchor) {
    host.insertBefore(panel, insertAnchor);
  } else {
    host.appendChild(panel);
  }

  log?.('Workspace Index: panel created');
  return panel;
}

function integrateWorkspaceKnowledge() {
  const indexPanel = document.getElementById('workspaceIndexPanel');
  const searchPanel = document.getElementById('workspaceSearchPanel');
  const tagsPanel = document.getElementById('workspaceTagsPanel');

  const findFilesHost = document.getElementById('workspaceKnowledgeFindFilesSection');

  if (!indexPanel || !searchPanel || !tagsPanel || !findFilesHost) {
    return false;
  }

  if (searchPanel.parentNode !== findFilesHost) {
    findFilesHost.appendChild(searchPanel);
  }

  if (tagsPanel.parentNode !== findFilesHost) {
    findFilesHost.appendChild(tagsPanel);
  }

  searchPanel.hidden = false;
  tagsPanel.hidden = false;

  tagsPanel.classList.remove('workspacePanelCollapsed');
  tagsPanel.dataset.collapsed = '0';

  const tagsHeader = tagsPanel.querySelector('.workspaceTagsHeader');
  if (tagsHeader) {
    tagsHeader.hidden = true;
  }

  const tagsToggle = tagsPanel.querySelector('[data-workspace-panel-toggle="tags"]');

  if (tagsToggle) {
    tagsToggle.setAttribute('aria-expanded', 'true');
  }

  // Remove now-empty standalone groups (Search, Tags) so they don't reappear.
  for (const groupId of ['workspaceSearchGroup', 'workspaceTagsGroup']) {
    const group = document.getElementById(groupId);

    if (group && !group.firstElementChild) {
      group.remove();
    }
  }

  // Render the shared Find Files result list based on current query/tag state.
  normalizeWorkspaceFindFilesOrder();
  renderWorkspaceFindFiles();

  return true;
}

function applyWorkspaceTagsPresentation(panel) {
  const embedded = panel?.parentElement?.id === 'workspaceKnowledgeFindFilesSection';

  if (embedded) {
    panel.classList.remove('workspacePanelCollapsed');
    panel.dataset.collapsed = '0';

    const toggle = panel.querySelector('[data-workspace-panel-toggle="tags"]');

    if (toggle) {
      toggle.setAttribute('aria-expanded', 'true');
    }

    return;
  }

  applyWorkspacePanelCollapsed(panel, 'tags', isWorkspacePanelCollapsed('tags'));
}

function applyWorkspacePanelCollapsed(panelEl, panelId, collapsed) {
  if (!panelEl) return;

  panelEl.classList.toggle('workspacePanelCollapsed', Boolean(collapsed));
  panelEl.dataset.collapsed = collapsed ? '1' : '0';

  const btn = panelEl.querySelector('[data-workspace-panel-toggle]');
  if (btn) {
    btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
  }
}

// ACT 4 Slice 2 — shared panel-element lookup so toggleWorkspacePanel() and
// ensureWorkspacePanelExpanded() never duplicate the mapping.
function getWorkspacePanelElement(panelId) {
  if (panelId === 'active') return document.getElementById('workspaceActivePanel');
  if (panelId === 'index') return document.getElementById('workspaceIndexPanel');
  if (panelId === 'related') return document.getElementById('workspaceRelatedPanel');
  if (panelId === 'tasks') return document.getElementById('workspaceTasksPanel');
  if (panelId === 'tags') return document.getElementById('workspaceTagsPanel');
  if (panelId === 'journals') return document.getElementById('workspaceJournalsPanel');
  if (panelId === 'concepts') return document.getElementById('workspaceConceptsPanel');
  if (panelId === 'archive') return document.getElementById('workspaceArchivePanel');
  if (panelId === 'projects') return document.getElementById('workspaceProjectsPanel');
  if (panelId === 'report') return document.getElementById('workspaceReportPanel');
  return null;
}

// Shared state application: persists the collapse state and applies the
// collapsed/expanded CSS class to the panel element.
function applyWorkspacePanelCollapsedState(panelId, collapsed) {
  const panelEl = getWorkspacePanelElement(panelId);
  if (!panelEl) return;
  setWorkspacePanelCollapsedState(panelId, collapsed);
  applyWorkspacePanelCollapsed(panelEl, panelId, collapsed);
}

function toggleWorkspacePanel(panelId) {
  const panelEl = getWorkspacePanelElement(panelId);
  if (!panelEl) return;

  const nextCollapsed = !panelEl.classList.contains('workspacePanelCollapsed');
  applyWorkspacePanelCollapsedState(panelId, nextCollapsed);

  try {
    log?.(`Workspace Panels: toggled ${panelId} collapsed=${String(nextCollapsed)}`);
  } catch {}
}

// ACT 4 Slice 2 — idempotent expand-only: expands when collapsed, no-ops when
// already expanded. Never toggles back to collapsed; never triggers a Save.
function ensureWorkspacePanelExpanded(panelId) {
  const panelEl = getWorkspacePanelElement(panelId);
  if (!panelEl) return;
  if (!panelEl.classList.contains('workspacePanelCollapsed')) return;
  applyWorkspacePanelCollapsedState(panelId, false);
}

function ensureWorkspaceRelatedPanel() {
  const host = getWorkspaceSidebarContentHost();

  if (!host) {
    log?.('Workspace Related: ensure failed; sidebar missing');
    return null;
  }

  let panel = document.getElementById('workspaceRelatedPanel');
  if (panel) return panel;

  panel = document.createElement('div');
  panel.id = 'workspaceRelatedPanel';
  panel.dataset.standaloneRetired = '1';
  panel.hidden = true;
  panel.setAttribute('aria-hidden', 'true');
  try {
    panel.inert = true;
  } catch (e) {}

  panel.innerHTML = `
    <div class="workspaceRelatedHeader">
      <button
        type="button"
        class="workspacePanelHeaderButton"
        data-workspace-panel-toggle="related"
        aria-expanded="true"
      >
        <span class="workspacePanelHeaderLeft">
          <span class="workspacePanelChevron" aria-hidden="true">▶</span>
          <span class="workspaceRelatedTitle" id="workspaceRelatedTitle">${workspaceLinksMode === 'out' ? 'Links Out' : 'Links In'}</span>
        </span>
      </button>
      <span class="workspacePanelHeaderControls">
        <span id="workspaceRelatedBadge" class="workspacePanelBadge">
          0
        </span>
      </span>
    </div>

    <div class="workspacePanelBody">
      <div id="workspaceRelatedSummary" class="workspaceRelatedSummary">
        No active note
      </div>

      <div id="workspaceRelatedList" class="workspaceRelatedList"></div>
    </div>
  `;

  const indexPanel = document.getElementById('workspaceIndexPanel');
  const filesSection = host.querySelector('.workspaceFilesSection');

  if (indexPanel && indexPanel.nextSibling && indexPanel.nextSibling.parentNode === host) {
    host.insertBefore(panel, indexPanel.nextSibling);
  } else if (filesSection && filesSection.parentNode === host) {
    host.insertBefore(panel, filesSection);
  } else {
    host.appendChild(panel);
  }

  log?.('Workspace Related: panel created');
  return panel;
}

function ensureWorkspaceTasksPanel() {
  const host = getWorkspaceSidebarContentHost();

  if (!host) {
    log?.('Workspace Tasks: ensure failed; sidebar missing');
    return null;
  }

  let panel = document.getElementById('workspaceTasksPanel');
  if (panel) return panel;

  panel = document.createElement('div');
  panel.id = 'workspaceTasksPanel';
  panel.className = 'workspaceSection workspaceTasksPanel';
  panel.hidden = true;

  panel.innerHTML = `
    <div class="workspaceTasksHeader">
      <button
        type="button"
        class="workspacePanelHeaderButton"
        data-workspace-panel-toggle="tasks"
        aria-expanded="false"
      >
        <span class="workspacePanelHeaderLeft">
          <span class="workspacePanelChevron" aria-hidden="true">▶</span>
          <span class="workspaceTasksTitle">Open Tasks</span>
        </span>
      </button>
      <span class="workspacePanelHeaderControls">
        <span id="workspaceTasksBadge" class="workspacePanelBadge">
          0 open
        </span>
      </span>
    </div>

    <div class="workspacePanelBody">
      <div id="workspaceTasksSummary" class="workspaceRelatedSummary">
        No open tasks
      </div>

      <div id="workspaceTasksList" class="workspaceTasksList">
        <div class="workspaceTasksEmpty">No open tasks</div>
      </div>
    </div>
  `;

  const relatedPanel = document.getElementById('workspaceRelatedPanel');
  const filesSection = host.querySelector('.workspaceFilesSection');

  if (relatedPanel && relatedPanel.nextSibling && relatedPanel.nextSibling.parentNode === host) {
    host.insertBefore(panel, relatedPanel.nextSibling);
  } else if (filesSection && filesSection.parentNode === host) {
    host.insertBefore(panel, filesSection);
  } else {
    host.appendChild(panel);
  }

  log?.('Workspace Tasks: panel created');
  return panel;
}

// ACT 1 — shared active Task projection: excludes Tasks whose source file is
// archived. Consumers: Task Review, Task Board, Workspace Knowledge counts.
// Missing source records keep the Task visible (never silently lose data).
function getActiveWorkspaceTasks(index) {
  if (!index || !Array.isArray(index.tasks)) {
    return [];
  }

  return index.tasks.filter((task) => {
    const sourcePath = String(task?.filePath || '');
    const sourceFile = sourcePath ? index.byPath?.get(sourcePath) : null;
    if (!sourceFile) {
      return true;
    }
    return !globalThis.isWorkspaceFileArchived?.(sourceFile);
  });
}

// ACT 1 — shared active Project projection: excludes Projects whose source
// file is archived. Consumers: compact Projects, Expanded Projects Review,
// active Project counts and value summaries.
// Missing source records keep the Project visible (never silently lose data).
function getActiveWorkspaceProjects(index) {
  if (!index || !Array.isArray(index.projects)) {
    return [];
  }

  return index.projects.filter((project) => {
    const sourcePath = String(project?.sourcePath || '');
    const sourceFile = sourcePath ? index.byPath?.get(sourcePath) : null;
    if (!sourceFile) {
      return true;
    }
    return !globalThis.isWorkspaceFileArchived?.(sourceFile);
  });
}

function getWorkspaceTaskFileDisplayName(path, fallback = '') {
  if (!WORKSPACE_INDEX_STATE?.ready || !path) {
    return fallback || path || '';
  }

  const parsed = WORKSPACE_INDEX_STATE.byPath?.get(path);

  if (!parsed) {
    return fallback || path || '';
  }

  return parsed.title || parsed.name || fallback || path;
}

// H2 — the Workspace Tasks panel is owned by Task Review
// (js/workspace/task-review.js). The pre-Task-Review renderer and click wiring
// were removed; these names stay as thin delegates for existing callers.
function renderWorkspaceTasksPanel() {
  if (globalThis.MME_TASK_REVIEW?.refresh) {
    globalThis.MME_TASK_REVIEW.refresh();
    return;
  }
  log?.('Workspace Tasks: Task Review not loaded; render skipped');
}

function wireWorkspaceTasksPanel() {
  if (globalThis.MME_TASK_REVIEW?.wire) {
    globalThis.MME_TASK_REVIEW.wire();
    return;
  }
  log?.('Workspace Tasks: Task Review not loaded; wiring skipped');
}

// ACT 3C — the legacy name-keyed Related algorithm (findBacklinksForConcept and
// its normalizeBacklinkConceptKey key) has been REMOVED. Source search proved
// exactly two active callers (the panel render and getWorkspaceActiveStats);
// both now use the canonical Links In provider, and no fallback is kept. Keeping
// it would have left two competing inbound-relationship algorithms alive.
//
// getActiveConceptName SURVIVES: it is a display helper (the summary label), not
// an inbound algorithm, and it never resolves a target.

function getActiveConceptName() {
  // ACT 3C — display helper only: the summary label for the active Note. It does
  // NOT resolve anything and is not an inbound-relationship algorithm.
  const active = WORKSPACE_STATE.activeFile;

  if (!active) return '';

  // Display identity: strip the notes/ prefix so the Links In summary shows the
  // bare note name. Presentation only — matching never goes through this.
  const raw = String(active.name || active.path || '');
  const withoutPrefix = raw.replace(/^notes\//i, '');
  return normalizeConceptName
    ? normalizeConceptName(withoutPrefix)
    : String(withoutPrefix)
        .replace(/\.md$/i, '')
        .trim();
}

// ACT 3C — RETIRED AND REMOVED: normalizeBacklinkConceptKey and
// findBacklinksForConcept formed the legacy name-keyed Related algorithm, which
// ACT 3B proved is NOT canonical Links In (it misses H1-resolved inbound links).
// Both former call sites now use the canonical Links In provider, no fallback is
// kept, and the concepts/ path assumption is gone from the active Notes-based
// relationship path. (Marker only; the functions themselves are deleted.)

function renderWorkspaceRelatedPanel() {
  const panel = ensureWorkspaceRelatedPanel();
  if (panel) {
    panel.dataset.standaloneRetired = '1';
    panel.hidden = true;
    panel.setAttribute('aria-hidden', 'true');
    try {
      panel.inert = true;
    } catch (e) {}
  }
  const badge = document.getElementById('workspaceRelatedBadge');
  const summary = document.getElementById('workspaceRelatedSummary');
  const list = document.getElementById('workspaceRelatedList');

  if (!panel || !badge || !summary || !list) {
    forceUpgradeWorkspacePanelMarkup('related');
    log?.(
      `Workspace Related: render skipped panel=${Boolean(panel)} summary=${Boolean(summary)} list=${Boolean(list)} badge=${Boolean(badge)}`
    );
    wireWorkspaceRelatedPanel();
    return;
  }

  // ACT 3C — the panel is now LINKS IN, sourced from the canonical Links In
  // provider. The legacy name-keyed Related algorithm is retired from this path.
  //
  // Internal IDs and the 'related' collapse-storage key are deliberately KEPT so
  // existing user collapse preferences are not reset (§4). Only the VISIBLE
  // terminology and the data source change.
  const activePath = String(WORKSPACE_STATE?.activeFile?.path || '');
  const activeLabel = getActiveConceptName();

  // ACT V0 — the badge carries the numeric count only.
  if (!activePath) {
    panel.hidden = true;
    badge.textContent = '0';
    summary.textContent = 'No active note';
    list.innerHTML = '';
    applyWorkspacePanelCollapsed(panel, 'related', isWorkspacePanelCollapsed('related'));
    return;
  }

  panel.hidden = false;
  summary.textContent = `Current note: ${activeLabel || activePath}`;

  // Keep the visible panel title in sync with the active links mode.
  const titleEl = document.getElementById('workspaceRelatedTitle');
  if (titleEl) {
    titleEl.textContent = workspaceLinksMode === 'out' ? 'Links Out' : 'Links In';
  }

  if (workspaceLinksMode === 'out') {
    // ACT 4 Slice 2 — Links Out via the existing MME_WIKI_LINKS.getLinksOut
    // projection. Preserves resolved / missing / ambiguous / not-ready
    // distinctions; no second parser, resolver, or relationship store.
    const mdText = String(
      (typeof md !== 'undefined' && md && typeof md.value !== 'undefined'
        ? md.value
        : '') || ''
    );
    const linksOutResult =
      typeof globalThis.MME_WIKI_LINKS?.getLinksOut === 'function'
        ? globalThis.MME_WIKI_LINKS.getLinksOut({
            markdown: mdText,
            sourcePath: activePath,
            sourceTitle: activeLabel || '',
            indexSnapshot: WORKSPACE_INDEX_STATE,
          })
        : { available: false, sourcePath: activePath, relationships: [] };

    if (!linksOutResult.available) {
      badge.textContent = '—';
      list.innerHTML =
        '<div class="workspaceRelatedEmpty">Links Out unavailable — wiki-link grammar not ready</div>';
      applyWorkspacePanelCollapsed(panel, 'related', isWorkspacePanelCollapsed('related'));
      return;
    }

    const relationships = linksOutResult.relationships || [];
    badge.textContent = `${relationships.length}`;

    if (!relationships.length) {
      list.innerHTML = '<div class="workspaceRelatedEmpty">No Links Out.</div>';
      applyWorkspacePanelCollapsed(panel, 'related', isWorkspacePanelCollapsed('related'));
      return;
    }

    const resolved = relationships.filter((r) => r.status === 'resolved');
    const missing = relationships.filter((r) => r.status === 'missing');
    const ambiguous = relationships.filter((r) => r.status === 'ambiguous');
    const notReady = relationships.filter((r) => r.status === 'not-ready');

    const rows = [];

    for (const rel of resolved) {
      const path = escapeHtml(String(rel.targetPath || ''));
      const name = escapeHtml(
        String(rel.targetTitle || rel.displayLabel || rel.rawTarget || path)
      );
      const kind = String(rel.resolutionKind || 'notes');
      const icon = getWorkspaceSearchIcon(kind);
      const meta = escapeHtml(
        [getWorkspaceSearchKindLabel(kind), 'resolved'].filter(Boolean).join(' · ')
      );
      rows.push(`
        <button
          type="button"
          class="workspaceRelatedItem"
          data-workspace-related-item="1"
          data-path="${path}"
          data-kind="${escapeHtml(kind)}"
          title="${path}"
        >
          <span class="workspaceRelatedIcon" aria-hidden="true">${icon}</span>
          <span class="workspaceRelatedBody">
            <span class="workspaceRelatedName">${name}</span>
            <span class="workspaceRelatedMeta">${meta}</span>
          </span>
        </button>
      `);
    }

    for (const rel of missing) {
      const raw = escapeHtml(String(rel.rawTarget || rel.displayLabel || ''));
      rows.push(`
        <button
          type="button"
          class="workspaceRelatedItem workspaceRelatedItem--missing"
          data-workspace-related-item="1"
          data-path=""
          data-kind="notes"
          title="${raw}"
          disabled
        >
          <span class="workspaceRelatedIcon" aria-hidden="true">📄</span>
          <span class="workspaceRelatedBody">
            <span class="workspaceRelatedName">${raw}</span>
            <span class="workspaceRelatedMeta">missing</span>
          </span>
        </button>
      `);
    }

    for (const rel of ambiguous) {
      const raw = escapeHtml(String(rel.rawTarget || rel.displayLabel || ''));
      const candCount = Number(rel.candidates?.length || 0);
      rows.push(`
        <button
          type="button"
          class="workspaceRelatedItem workspaceRelatedItem--ambiguous"
          data-workspace-related-item="1"
          data-path=""
          data-kind="notes"
          title="${raw}"
          disabled
        >
          <span class="workspaceRelatedIcon" aria-hidden="true">📄</span>
          <span class="workspaceRelatedBody">
            <span class="workspaceRelatedName">${raw}</span>
            <span class="workspaceRelatedMeta">ambiguous (${candCount} candidates)</span>
          </span>
        </button>
      `);
    }

    for (const rel of notReady) {
      const raw = escapeHtml(String(rel.rawTarget || rel.displayLabel || ''));
      rows.push(`
        <button
          type="button"
          class="workspaceRelatedItem workspaceRelatedItem--not-ready"
          data-workspace-related-item="1"
          data-path=""
          data-kind="notes"
          title="${raw}"
          disabled
        >
          <span class="workspaceRelatedIcon" aria-hidden="true">📄</span>
          <span class="workspaceRelatedBody">
            <span class="workspaceRelatedName">${raw}</span>
            <span class="workspaceRelatedMeta">not ready</span>
          </span>
        </button>
      `);
    }

    list.innerHTML = rows.join('');
    applyWorkspacePanelCollapsed(panel, 'related', isWorkspacePanelCollapsed('related'));
    return;
  }

  // ACT 3C — canonical Links In. `available` is false when the saved Workspace
  // Index cannot answer, which is DIFFERENT from a confirmed zero: an
  // unavailable panel must never be shown as "no inbound links".
  const linksInResult =
    typeof globalThis.MME_WIKI_LINKS?.getLinksIn === 'function'
      ? globalThis.MME_WIKI_LINKS.getLinksIn({
          targetPath: activePath,
          indexSnapshot: WORKSPACE_INDEX_STATE,
        })
      : { available: false, rows: [], relationships: [] };

  if (!linksInResult.available) {
    badge.textContent = '—';
    list.innerHTML =
      '<div class="workspaceRelatedEmpty">Links In unavailable — workspace index not ready</div>';
    applyWorkspacePanelCollapsed(panel, 'related', isWorkspacePanelCollapsed('related'));
    return;
  }

  const linksInRows = linksInResult.rows;
  badge.textContent = `${linksInRows.length}`;

  if (!linksInRows.length) {
    list.innerHTML = '<div class="workspaceRelatedEmpty">No Links In.</div>';
    applyWorkspacePanelCollapsed(panel, 'related', isWorkspacePanelCollapsed('related'));
    return;
  }

  list.innerHTML = linksInRows
    .map((row) => {
      // ACT 3C — normalize the canonical Links In row to the shape the existing
      // row template already consumes. `path` is the EXACT source path used for
      // navigation; `title` is display only. The occurrence count appears in the
      // meta line so repeated links from one source stay visible WITHOUT
      // duplicating the row.
      const file = {
        path: row.sourcePath || '',
        name: row.sourceName || '',
        title: row.sourceTitle || row.sourceName || row.sourcePath || '',
        kind: row.kind || 'notes',
        occurrenceCount: Number(row.occurrenceCount || 0),
      };
      const kind = String(file.kind || 'notes');
      const icon = getWorkspaceSearchIcon(kind);
      const name = escapeHtml(file.title || file.name || file.path || '');
      const path = escapeHtml(file.path || '');
      const meta = escapeHtml(
        [
          getWorkspaceSearchKindLabel(kind),
          file.name || '',
          file.occurrenceCount > 1 ? `${file.occurrenceCount} links` : '',
        ]
          .filter(Boolean)
          .join(' · ')
      );

      return `
        <button
          type="button"
          class="workspaceRelatedItem"
          data-workspace-related-item="1"
          data-path="${path}"
          data-kind="${escapeHtml(kind)}"
          title="${path}"
        >
          <span class="workspaceRelatedIcon" aria-hidden="true">${icon}</span>
          <span class="workspaceRelatedBody">
            <span class="workspaceRelatedName">${name}</span>
            <span class="workspaceRelatedMeta">${meta}</span>
          </span>
        </button>
      `;
    })
    .join('');

  applyWorkspacePanelCollapsed(panel, 'related', isWorkspacePanelCollapsed('related'));
}

function wireWorkspaceRelatedPanel() {
  ensureWorkspaceRelatedPanel();

  const panel = document.getElementById('workspaceRelatedPanel');
  if (!panel) {
    log?.('Workspace Related: panel missing');
    return;
  }

  if (panel.__workspaceRelatedBound) {
    return;
  }

  panel.addEventListener('click', async (event) => {
    const btn = event.target?.closest?.('[data-workspace-related-item="1"]');
    if (!btn) return;

    event.preventDefault();
    event.stopPropagation();

    const path = btn.dataset.path || '';
    const kind = btn.dataset.kind || '';

    log?.(`Workspace Related: clicked path=${path} kind=${kind}`);

    const file =
      typeof findWorkspaceFileByPath === 'function' ? findWorkspaceFileByPath(path, kind) : null;

    if (!file) {
      // ACT 2A — diagnostic known-list follows the unified notes/ storage.
      const known = [...(WORKSPACE_STATE.files?.notes || [])]
        .map((f) => `${f.kind || '?'}:${f.path || f.name || '?'}`)
        .join(', ');

      showToast?.('Related file not found', 'error', 2200);
      log?.(`Workspace Related: file not found path=${path} kind=${kind} known=${known}`);
      return;
    }

    log?.(`Workspace Related: opening ${path}`);

    if (typeof openWorkspaceFile === 'function') {
      await openWorkspaceFile(file, kind || file.kind, 'workspace related open');
      return;
    }

    showToast?.('Workspace open helper missing', 'error', 2200);
    log?.('Workspace Related: openWorkspaceFile missing');
  });

  panel.__workspaceRelatedBound = true;
  log?.('Workspace Related: panel wired');
}

function forceUpgradeWorkspacePanelMarkup(panelId) {
  if (!hasWorkspacePanelMarkup(panelId)) {
    const panel =
      panelId === 'index'
        ? document.getElementById('workspaceIndexPanel')
        : panelId === 'related'
          ? document.getElementById('workspaceRelatedPanel')
          : panelId === 'tasks'
            ? document.getElementById('workspaceTasksPanel')
            : panelId === 'projects'
              ? document.getElementById('workspaceProjectsPanel')
              : null;

    if (panel) {
      log?.(`Workspace: upgrading ${panelId} panel markup`);
      panel.outerHTML = '';
    }
  }
}

function wireWorkspaceIndexRefreshButton() {
  const btn = document.getElementById('btnRefreshWorkspaceIndex');

  if (!btn) {
    log?.('Workspace Index: refresh button missing');
    return;
  }

  if (btn.__workspaceIndexRefreshBound) {
    return;
  }

  btn.addEventListener('click', async (event) => {
    event.preventDefault();
    event.stopPropagation();

    try {
      log?.('Workspace Index: manual refresh clicked');

      if (typeof buildWorkspaceIndex === 'function') {
        await buildWorkspaceIndex();

        renderWorkspaceIndexSummary?.();
        renderWorkspaceRelatedPanel?.();
        renderWorkspaceTasksPanel?.();
        renderWorkspaceTagsPanel?.();

        showToast?.('Workspace index refreshed', 'ok', 1400);
        log?.('Workspace Index: manual refresh complete');
      } else {
        showToast?.('Workspace index builder missing', 'error', 2200);
        log?.('Workspace Index: buildWorkspaceIndex missing');
      }
    } catch (e) {
      const msg = e?.message || String(e);
      showToast?.(`Index refresh failed: ${msg}`, 'error', 3000);
      log?.(`Workspace Index: manual refresh failed: ${msg}`);
    }
  });

  btn.__workspaceIndexRefreshBound = true;
  log?.('Workspace Index: refresh button wired');
}

function wireWorkspaceIndexOpenButton() {
  const btn = document.getElementById('btnOpenWorkspaceIndex');

  if (!btn) {
    log?.('Workspace Index: open button missing');
    return;
  }

  if (btn.__workspaceIndexOpenBound) {
    return;
  }

  btn.addEventListener('click', async (event) => {
    event.preventDefault();
    event.stopPropagation();

    try {
      log?.('WorkspaceIndex: open requested');

      if (typeof globalThis.MME_WORKSPACE_HOST !== 'object') {
        log?.('WorkspaceIndex: open blocked; Host missing');
        return;
      }

      const result = await globalThis.MME_WORKSPACE_HOST.switchTo('workspace-index', {
        reason: 'open full workspace index',
      });

      if (result && result.status === globalThis.MME_WORKSPACE_HOST.RESULT_STATUS.ACTIVATED) {
        if (typeof globalThis.MME_NAVIGATION === 'object') {
          globalThis.MME_NAVIGATION.recordSuccessfulNavigation({
            type: 'virtual-workspace-index',
            id: 'mme://workspace/index',
          });
        }
        log?.('WorkspaceIndex: open success');
      } else {
        log?.(`WorkspaceIndex: open unexpected result: ${result?.status || 'unknown'}`);
      }
    } catch (e) {
      log?.(`WorkspaceIndex: open failed: ${e?.message || e}`);
    }
  });

  btn.__workspaceIndexOpenBound = true;
  log?.('Workspace Index: open button wired');
}

function ensureWorkspaceTagsPanel() {
  const host = getWorkspaceSidebarContentHost();

  if (!host) {
    log?.('Workspace Tags: ensure failed; sidebar missing');
    return null;
  }

  let panel = document.getElementById('workspaceTagsPanel');

  if (panel) {
    return panel;
  }

  panel = document.createElement('div');
  panel.id = 'workspaceTagsPanel';
  panel.hidden = true;

  panel.innerHTML = `
    <div class="workspaceTagsHeader">
      <button
        type="button"
        class="workspacePanelHeaderButton"
        data-workspace-panel-toggle="tags"
        aria-expanded="false"
      >
        <span class="workspacePanelHeaderLeft">
          <span class="workspacePanelChevron" aria-hidden="true">▶</span>
          <span class="workspaceTagsTitle">Tags</span>
        </span>

        <span id="workspaceTagsBadge" class="workspacePanelBadge">
          0
        </span>
      </button>
    </div>

    <div class="workspacePanelBody">
      <div id="workspaceTagsSummary" class="workspaceTagsSummary">
        No tags
      </div>

      <div id="workspaceFindFilesTagLabel" class="workspaceFindFilesTagLabel">
        Filter by tag
      </div>

      <div id="workspaceTagsList" class="workspaceTagsList"></div>

      <div id="workspaceTagResults" class="workspaceTagResults" hidden></div>
    </div>
  `;

  const tasksPanel = document.getElementById('workspaceTasksPanel');
  const filesSection = host.querySelector('.workspaceFilesSection');

  if (tasksPanel && tasksPanel.nextSibling && tasksPanel.nextSibling.parentNode === host) {
    host.insertBefore(panel, tasksPanel.nextSibling);
  } else if (filesSection && filesSection.parentNode === host) {
    host.insertBefore(panel, filesSection);
  } else {
    host.appendChild(panel);
  }

  log?.('Workspace Tags: panel created');

  return panel;
}

function getWorkspaceTagsSummary() {
  if (!WORKSPACE_INDEX_STATE?.ready || !WORKSPACE_INDEX_STATE.tags) {
    return [];
  }

  const rows = [];

  for (const [tag, paths] of WORKSPACE_INDEX_STATE.tags.entries()) {
    const uniquePaths = Array.from(new Set(paths || []))
      .map((path) => WORKSPACE_INDEX_STATE.byPath?.get(String(path || '')))
      .filter(Boolean)
      .filter((file) => !globalThis.isWorkspaceFileArchived?.(file))
      .map((file) => String(file.path || ''));

    if (!uniquePaths.length) continue;

    rows.push({
      tag,
      count: uniquePaths.length,
      paths: uniquePaths,
    });
  }

  rows.sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return String(a.tag || '').localeCompare(String(b.tag || ''));
  });

  return rows;
}

function getWorkspaceTagFiles(tag) {
  if (!WORKSPACE_INDEX_STATE?.ready) {
    return [];
  }

  const tagKey = String(tag || '').trim();

  if (!tagKey) return [];

  const paths = Array.from(new Set(WORKSPACE_INDEX_STATE.tags?.get(tagKey) || []));

  return paths
    .map((path) => WORKSPACE_INDEX_STATE.byPath?.get(path))
    .filter(Boolean)
    // ACT 1 — exclude archived files from tag selection results
    .filter((file) => !globalThis.isWorkspaceFileArchived?.(file))
    // ACT 2A — ordering preserved minus the legacy kind tier: date desc,
    // then name asc. No kind comparison remains.
    .sort((a, b) => {
      const dateA = String(a.date || '');
      const dateB = String(b.date || '');

      if (dateA !== dateB) {
        return dateB.localeCompare(dateA);
      }

      return String(a.name || '').localeCompare(String(b.name || ''));
    });
}

function renderWorkspaceTagsPanel(options = {}) {
  const panel = ensureWorkspaceTagsPanel();
  const badge = document.getElementById('workspaceTagsBadge');
  const summary = document.getElementById('workspaceTagsSummary');
  const list = document.getElementById('workspaceTagsList');
  const results = document.getElementById('workspaceTagResults');

  if (!panel || !badge || !summary || !list || !results) {
    log?.(
      `Workspace Tags: render skipped panel=${Boolean(panel)} badge=${Boolean(
        badge
      )} summary=${Boolean(summary)} list=${Boolean(list)} results=${Boolean(results)}`
    );
    return;
  }

  // ACT V0 — the Tags badge carries the numeric tag count only. The panel title
  // already says "Tags", so the previous "0 tags" / "<n> tags" text repeated the
  // title. The underlying tag count, tag rows and tag filter are unchanged.
  if (!WORKSPACE_STATE?.rootHandle) {
    panel.hidden = true;
    badge.textContent = '0';
    summary.textContent = 'Open a workspace first';
    list.innerHTML = '';
    results.hidden = true;
    results.innerHTML = '';
    return;
  }

  panel.hidden = false;

  if (!WORKSPACE_INDEX_STATE?.ready) {
    badge.textContent = '0';
    summary.textContent = 'Index not ready';
    list.innerHTML = '<div class="workspaceTagsEmpty">Index not ready</div>';
    results.hidden = true;
    results.innerHTML = '';

    applyWorkspaceTagsPresentation(panel);

    return;
  }

  const tags = getWorkspaceTagsSummary();

  badge.textContent = `${tags.length}`;

  const totalTaggedFiles = new Set(tags.flatMap((row) => row.paths || [])).size;

  summary.textContent = tags.length
    ? `${tags.length} tags across ${totalTaggedFiles} files`
    : 'No tags';

  if (!tags.length) {
    list.innerHTML = '<div class="workspaceTagsEmpty">No tags found</div>';
    results.hidden = true;
    results.innerHTML = '';

    applyWorkspaceTagsPresentation(panel);

    return;
  }

  list.innerHTML = tags
    .map((row) => {
      const tag = escapeHtml(row.tag || '');
      const activeClass = workspaceSelectedTags.has(row.tag) ? ' __active' : '';

      return `
        <button
          type="button"
          class="workspaceTagItem${activeClass}"
          data-workspace-tag-item="1"
          data-tag="${tag}"
          title="#${tag}"
        >
          <span class="workspaceTagName">#${tag}</span>
          <span class="workspaceTagCount">${row.count}</span>
        </button>
      `;
    })
    .join('');

  // Render tag results into the dedicated results host.
  normalizeWorkspaceFindFilesOrder();
  renderWorkspaceTagResults(__workspaceActiveTag);

  if (!options.skipFindFiles) {
    renderWorkspaceFindFiles();
  }
}

// ACT 4 — render the selected-tags summary row above the tag chip list.
// Shows "#tag" with a clear button, or hides when no tag is selected.
function renderWorkspaceSelectedTags() {
  const host = document.getElementById('workspaceFindFilesSelectedTags');

  if (!host) {
    return;
  }

  host.hidden = true;
  host.innerHTML = '';
}

function ensureChildOrder() {
  const section = document.getElementById('workspaceKnowledgeFindFilesSection');
  if (!section) return false;

  const searchHost = document.getElementById('workspaceFindFilesSearchHost');
  const tagsHost = document.getElementById('workspaceFindFilesTagsHost');
  const resultsHost = document.getElementById('workspaceFindFilesResultsHost');
  const searchPanel = document.getElementById('workspaceSearchPanel');
  const tagsPanel = document.getElementById('workspaceTagsPanel');
  const searchResults = document.getElementById('workspaceSearchResults');
  const tagsToggle = document.getElementById('workspaceFindFilesTagsToggle');

  if (!searchHost || !tagsHost || !resultsHost || !searchPanel || !tagsPanel || !searchResults) return false;

  // Idempotent: only move a node when it is not already where it belongs.
  // Never reparent an already correctly placed connected node.
  if (searchPanel.parentNode !== searchHost) {
    searchHost.appendChild(searchPanel);
  }
  if (tagsPanel.parentNode !== tagsHost) {
    tagsHost.appendChild(tagsPanel);
  }
  if (searchResults.parentNode !== resultsHost) {
    resultsHost.appendChild(searchResults);
  }

  // Preserve the direct-child order of the section. Reorder only when the
  // current children are not already in the expected sequence, so a correctly
  // placed node is never detached/re-attached.
  const label = section.querySelector('.workspaceKnowledgeSectionLabel');
  const description = section.querySelector('.workspaceKnowledgeSectionDescription');
  const selectedHost = document.getElementById('workspaceFindFilesSelectedTags');

  const orderedNodes = [
    label,
    description,
    searchHost,
  ];
  if (selectedHost) orderedNodes.push(selectedHost);
  orderedNodes.push(tagsHost, tagsToggle, resultsHost);

  const children = Array.from(section.children).filter((c) => orderedNodes.includes(c));
  let needsReorder = false;
  for (let i = 0; i < children.length; i++) {
    if (children[i] !== orderedNodes[i]) { needsReorder = true; break; }
  }

  if (needsReorder) {
    for (const node of orderedNodes) {
      if (node && node.parentNode === section) {
        section.appendChild(node);
      }
    }
  }

  return true;
}

function normalizeWorkspaceFindFilesOrder() {
  return ensureChildOrder();
}

// ACT 4 — show/hide the "Show more tags" toggle based on the number of tags.
function updateWorkspaceTagsToggleVisibility() {
  const section =
    document.getElementById(
      'workspaceKnowledgeFindFilesSection'
    );

  const list =
    document.getElementById('workspaceTagsList');

  const toggle =
    document.getElementById(
      'workspaceFindFilesTagsToggle'
    );

  if (!section || !list || !toggle) {
    return;
  }

  section.classList.toggle(
    'workspaceTagsExpanded',
    workspaceTagsExpanded
  );

  toggle.textContent =
    workspaceTagsExpanded
      ? 'Show less'
      : 'Show more';

  toggle.setAttribute(
    'aria-expanded',
    workspaceTagsExpanded
      ? 'true'
      : 'false'
  );

  requestAnimationFrame(() => {
    const measuringExpanded =
      section.classList.contains(
        'workspaceTagsExpanded'
      );

    if (measuringExpanded) {
      section.classList.remove(
        'workspaceTagsExpanded'
      );
    }

    const collapsedHeight =
      list.clientHeight;

    const fullHeight =
      list.scrollHeight;

    const hasCollapsedOverflow =
      fullHeight > collapsedHeight + 1;

    if (measuringExpanded) {
      section.classList.add(
        'workspaceTagsExpanded'
      );
    }

    toggle.hidden =
      !hasCollapsedOverflow &&
      !workspaceTagsExpanded;

    // Reset expanded state when overflow disappears.
    if (!hasCollapsedOverflow) {
      workspaceTagsExpanded = false;

      section.classList.remove(
        'workspaceTagsExpanded'
      );

      toggle.textContent = 'Show more';

      toggle.setAttribute(
        'aria-expanded',
        'false'
      );
    }
  });
}

// ACT 4 — Find Files focus preservation (bounded 0.9.2 hotfix).
// Captures focus/selection/scroll only when focus is inside the Find Files
// section, then restores after a rerender. The Search input is the single
// focus-restoration target when it (or another Find Files control) owned
// focus; focus outside Find Files is never stolen, and unrelated Workspace
// refresh never auto-focuses Search.
function captureWorkspaceFindFilesFocus() {
  const findFilesSection = document.getElementById('workspaceKnowledgeFindFilesSection');
  const input = document.getElementById('workspaceSearchInput');
  const resultsEl = document.getElementById('workspaceSearchResults');
  const sidebar = document.getElementById('workspaceSidebar');

  const active = document.activeElement;
  const focusInsideFindFiles = Boolean(
    findFilesSection && active && findFilesSection.contains(active)
  );

  if (!focusInsideFindFiles) {
    return null;
  }

  return {
    searchOwnedFocus: Boolean(input && active === input),
    query: input ? String(input.value || '') : '',
    selectionStart: input && typeof input.selectionStart === 'number' ? input.selectionStart : null,
    selectionEnd: input && typeof input.selectionEnd === 'number' ? input.selectionEnd : null,
    sidebarScrollTop: sidebar ? sidebar.scrollTop : 0,
    resultsScrollTop: resultsEl ? resultsEl.scrollTop : 0,
  };
}

function restoreWorkspaceFindFilesFocus(snapshot) {
  if (!snapshot) return;

  const input = document.getElementById('workspaceSearchInput');
  const resultsEl = document.getElementById('workspaceSearchResults');
  const sidebar = document.getElementById('workspaceSidebar');

  // Restore scroll positions where practical.
  if (sidebar) sidebar.scrollTop = snapshot.sidebarScrollTop;
  if (resultsEl) resultsEl.scrollTop = snapshot.resultsScrollTop;

  // Only restore focus/selection when the search input owned focus before the
  // rerender, per the Find Files focus-preservation contract.
  // If focus was on a tag button or other control, leave focus undisturbed.
  if (!input || !snapshot.searchOwnedFocus) return;

  if (typeof snapshot.query === 'string' && input.value !== snapshot.query) {
    input.value = snapshot.query;
  }

  try {
    input.focus();
    if (typeof snapshot.selectionStart === 'number' &&
        typeof snapshot.selectionEnd === 'number') {
      input.setSelectionRange(snapshot.selectionStart, snapshot.selectionEnd);
    }
  } catch {}
}

// ACT 4 — focus the Find Files Search input after a tag action destroys the
// clicked tag control. Preserves the current cursor/selection range.
function focusWorkspaceFindFilesSearch() {
  const input = document.getElementById('workspaceSearchInput');
  if (!input) return;

  const start = input.selectionStart;
  const end = input.selectionEnd;

  try {
    input.focus();
    if (typeof start === 'number' && typeof end === 'number') {
      input.setSelectionRange(start, end);
    }
  } catch {}
}

// ACT 4 — shared Find Files result coordinator. Reuses existing Search query
// state (__workspaceSearchLastQuery / workspaceSearchInput) and selected-Tag
// ACT 4 — Find Files rendering split (0.9.2 hotfix).
//
// renderWorkspaceFindFilesControls()  — ensures persistent Search/Tags
//   controls exist and are wired once; never replaces connected controls.
// renderWorkspaceTagChips()           — updates tag chips + toggle visibility
//   only; does not touch Search input or results.
// renderWorkspaceFindFilesResults()   — reads current query + selected tags,
//   updates only results/count/empty state; the single path used by input.
// renderWorkspaceFindFiles()          — public coordinator for structural /
//   external refreshes; ensures controls, normalizes order only when needed,
//   renders chips and results.
// ensureChildOrder()                  — idempotent child-order guard; never
//   moves an already correctly placed connected node.

// Ensure persistent Search/Tags controls exist and are wired once.
// Called only when controls may be absent (initial creation / structural
// refresh). Does not replace or reparent already-connected controls.
function renderWorkspaceFindFilesControls() {
  ensureWorkspaceSearchPanel();
  ensureWorkspaceTagsPanel();
  wireWorkspaceTagsPanel();
}

// Update tag-chip state and bounded visibility only.
// Preserves workspaceSelectedTags and workspaceTagsExpanded owners.
// Does not recreate Search; does not rebuild the Workspace Index.
function renderWorkspaceTagChips() {
  const chipsContainer = document.getElementById('workspaceTagsList');
  const selectedTagsContainer = document.getElementById('workspaceFindFilesSelectedTags');
  const tagsToggle = document.getElementById('workspaceFindFilesTagsToggle');

  if (!chipsContainer) return;

  // Render selected-tags summary above the chip list.
  renderWorkspaceSelectedTags(selectedTagsContainer);

  // Render Tag chips (always, independent of query state).
  const tags = WORKSPACE_INDEX_STATE?.ready && WORKSPACE_INDEX_STATE.tags
    ? getWorkspaceTagsSummary()
    : [];

  chipsContainer.innerHTML = tags
    .map((row) => {
      const tag = escapeHtml(row.tag || '');
      const activeClass = workspaceSelectedTags.has(row.tag) ? ' __active' : '';
      return `
        <button
          type="button"
          class="workspaceTagItem${activeClass}"
          data-workspace-tag-item="1"
          data-tag="${tag}"
          title="#${tag}"
        >
          <span class="workspaceTagName">#${tag}</span>
          <span class="workspaceTagCount">${row.count}</span>
        </button>
      `;
    })
    .join('');

  // Update tags toggle visibility (show when > N tags).
  updateWorkspaceTagsToggleVisibility(tagsToggle, tags.length);
}

// Update only result count, results, and empty state.
// Reads the current query and selected tags. Does not touch Search input,
// tag chips, toggle, or Workspace Index.
function renderWorkspaceFindFilesResults() {
  const input = document.getElementById('workspaceSearchInput');
  const resultsEl = document.getElementById('workspaceSearchResults');

  if (!input || !resultsEl) return;

  const query = String(input.value || '').trim();
  const normalized = normalizeWorkspaceSearchQuery(query);

  // Candidates come from the saved Workspace Index (notes only — existing file-search scope).
  const candidates = [...(WORKSPACE_INDEX_STATE?.byKind?.notes || [])]
    .filter((file) => !globalThis.isWorkspaceFileArchived?.(file));

  // Filter by query (existing Search behavior: filename/path substring match).
  let matches = candidates;
  if (normalized) {
    const needle = normalized.toLowerCase();
    matches = matches.filter((file) => {
      const name = String(file.name || '').toLowerCase();
      const path = String(file.path || '').toLowerCase();
      return name.includes(needle) || path.includes(needle);
    });
  }

  // Filter by selected Tags (intersection when query and/or Tags are present).
  if (workspaceSelectedTags.size > 0) {
    for (const tagKey of workspaceSelectedTags) {
      const tagFiles = getWorkspaceTagFiles(tagKey);
      const tagPaths = new Set(tagFiles.map((f) => String(f.path || '')));
      matches = matches.filter((file) => tagPaths.has(String(file.path || '')));
    }
  }

  if (!normalized && workspaceSelectedTags.size === 0) {
    resultsEl.hidden = false;
    resultsEl.innerHTML = `
      <div class="workspaceFindFilesEmpty">
        Search or select a tag to find files.
      </div>
    `;
    return;
  }

  if (!matches.length) {
    resultsEl.hidden = true;
    resultsEl.innerHTML = '';
    return;
  }

  // Render matching files using the proven Note row structure.
  const rows = matches
    .slice(0, 20)
    .map((file) => {
      const path = String(file.path || '');
      const kind = String(file.kind || 'notes');
      const name = String(file.title || file.name || '');
      const fileName = String(file.name || '');
      const displayTitle = getWorkspaceNoteTitle(file) || name || fileName || path || 'Untitled';
      const secondaryIdentity = file.name || '';
      const date = file.date ? `${file.date}` : '';

      // C1b: no heading crumb — Find Files matches filename/path only; revisit with content search.
      const crumbHtml = '';
      return `
        <button
          type="button"
          data-workspace-search-result="1"
          data-path="${escapeHtml(path)}"
          data-kind="${escapeHtml(kind)}"
          class="workspaceSearchResultItem workspaceFindFilesNoteRow workspaceJournalItem"
        >
          <span
            class="workspaceJournalIcon workspaceSearchResultIcon"
            aria-hidden="true"
          >${getWorkspaceSearchIcon(kind)}</span>
          <span
            class="workspaceJournalBody workspaceSearchResultBody"
          >
            <span
              class="workspaceJournalTitle workspaceSearchResultName"
            >${displayTitle}</span>
            <span
              class="workspaceNoteSecondary workspaceSearchResultMeta"
            >${secondaryIdentity}</span>
            ${date ? `
              <span
                class="workspaceJournalDate workspaceFindFilesResultDate"
              >${escapeHtml(date)}</span>` : ''}
            ${crumbHtml}
          </span>
        </button>
      `;
    })
    .join('');

  resultsEl.innerHTML = rows;
  window.updateWorkspaceActiveFileHighlight?.();
  resultsEl.hidden = false;
}

// Public coordinator for structural and external refreshes.
// Ensures controls exist; normalizes order only when a node is not already
// in its correct persistent location; renders tag chips; renders results.
// Focus restoration remains only a fallback for unavoidable structural
// refresh, not the ordinary input path.
function renderWorkspaceFindFiles() {
  renderWorkspaceFindFilesControls();
  normalizeWorkspaceFindFilesOrder();
  renderWorkspaceTagChips();
  renderWorkspaceFindFilesResults();

  // Bounded post-layout measurement for Show more visibility.
  // The toggle must reflect the correct state immediately after structural
  // setup, without requiring a Note open or Index rebuild.
  requestAnimationFrame(() => {
    updateWorkspaceTagsToggleVisibility();
  });
}

function renderWorkspaceTagResults(tag) {
  const results = document.getElementById('workspaceTagResults');

  if (!results) return;

  const tagKey = String(tag || '').trim();

  if (!tagKey || !WORKSPACE_INDEX_STATE?.ready) {
    results.hidden = true;
    results.innerHTML = '';
    return;
  }

  const files = getWorkspaceTagFiles(tagKey);

  results.hidden = false;

  if (!files.length) {
    results.innerHTML = `
      <div class="workspaceTagResultHeader">#${escapeHtml(tagKey)}</div>
      <div class="workspaceTagsEmpty">No files for this tag</div>
    `;
    return;
  }

  results.innerHTML = `
    <div class="workspaceTagResultHeader">
      #${escapeHtml(tagKey)} · ${files.length} file${files.length !== 1 ? 's' : ''}
    </div>

    ${files
      .map((file) => {
        const kind = String(file.kind || 'notes');
        // ACT 2A — unified Notes presentation (see Related rows): H1 title
        // primary, filename/path secondary, navigation by exact path.
        const icon = getWorkspaceSearchIcon(kind);

        const name = escapeHtml(file.title || file.name || file.path || '');
        const path = escapeHtml(file.path || '');
        const meta = escapeHtml(
          [
            getWorkspaceSearchKindLabel(kind),
            file.name || '',
            file.date || '',
          ]
            .filter(Boolean)
            .join(' · ')
        );

        return `
          <button
            type="button"
            class="workspaceTagResultItem"
            data-workspace-tag-result="1"
            data-path="${path}"
            data-kind="${escapeHtml(kind)}"
            title="${path}"
          >
            <span class="workspaceTagResultIcon" aria-hidden="true">${icon}</span>
            <span class="workspaceTagResultBody">
              <span class="workspaceTagResultName">${name}</span>
              <span class="workspaceTagResultMeta">${meta}</span>
            </span>
          </button>
        `;
      })
      .join('')}
  `;
}

function wireWorkspaceTagsPanel() {
  ensureWorkspaceTagsPanel();

  const panel = document.getElementById('workspaceTagsPanel');

  if (!panel) {
    log?.('Workspace Tags: panel missing');
    return;
  }

  if (panel.__workspaceTagsBound) {
    return;
  }

  panel.addEventListener('click', async (event) => {
    const tagBtn = event.target?.closest?.('[data-workspace-tag-item="1"]');

    if (tagBtn) {
      event.preventDefault();
      event.stopPropagation();

      const tag = (tagBtn.dataset.tag || '').trim();

      if (!tag) {
        return;
      }

      if (workspaceSelectedTags.has(tag)) {
        workspaceSelectedTags.delete(tag);
      } else {
        workspaceSelectedTags.add(tag);
      }

      renderWorkspaceTagsPanel({ skipFindFiles: true });
      renderWorkspaceSelectedTags();
      renderWorkspaceTagChips();
      renderWorkspaceFindFilesResults();
      updateWorkspaceTagsToggleVisibility();
      focusWorkspaceFindFilesSearch();

      log?.(
        `Workspace Find Files: tags selected=${workspaceSelectedTags.size}`
      );

      return;
    }

    const clearTagBtn = event.target?.closest?.('[data-workspace-clear-tag="1"]');
    if (clearTagBtn) {
      event.preventDefault();
      event.stopPropagation();
      workspaceSelectedTags.clear();
      renderWorkspaceTagsPanel({ skipFindFiles: true });
      renderWorkspaceSelectedTags();
      renderWorkspaceTagChips();
      renderWorkspaceFindFilesResults();
      updateWorkspaceTagsToggleVisibility();
      focusWorkspaceFindFilesSearch();
      log?.('Workspace Find Files: cleared all tags');
      return;
    }

    const removeChipBtn = event.target?.closest?.('[data-workspace-remove-chip-tag]');
    if (removeChipBtn) {
      event.preventDefault();
      event.stopPropagation();
      const tag = removeChipBtn.dataset.workspaceRemoveChipTag || '';
      if (tag) {
        workspaceSelectedTags.delete(tag);
        renderWorkspaceTagsPanel({ skipFindFiles: true });
        renderWorkspaceSelectedTags();
        renderWorkspaceTagChips();
        renderWorkspaceFindFilesResults();
        updateWorkspaceTagsToggleVisibility();
        focusWorkspaceFindFilesSearch();
        log?.(`Workspace Find Files: removed tag #${tag}`);
      }
      return;
    }

    const fileBtn = event.target?.closest?.('[data-workspace-tag-result="1"]');

    if (!fileBtn) return;

    event.preventDefault();
    event.stopPropagation();

    const path = fileBtn.dataset.path || '';
    const kind = fileBtn.dataset.kind || '';

    const file =
      typeof findWorkspaceFileByPath === 'function' ? findWorkspaceFileByPath(path, kind) : null;

    if (!file) {
      showToast?.('Tagged file not found', 'error', 2200);
      log?.(`Workspace Tags: file not found path=${path} kind=${kind}`);
      return;
    }

    log?.(`Workspace Tags: opening ${path}`);

    if (typeof openWorkspaceFile === 'function') {
      await openWorkspaceFile(file, kind || file.kind, 'workspace tag open');
    } else {
      showToast?.('Workspace open helper missing', 'error', 2200);
      log?.('Workspace Tags: openWorkspaceFile missing');
    }
  });

  // ACT 4 — tags list toggle: one idempotent listener only.
  // The click toggles workspaceTagsExpanded and re-runs the measurement;
  // it must NOT re-render Tags, re-render Search results, clear Search,
  // clear selected Tags, or rebuild the Index.
  const tagsToggle = document.getElementById('workspaceFindFilesTagsToggle');
  if (tagsToggle && !tagsToggle.__workspaceTagsToggleBound) {
    tagsToggle.addEventListener('click', () => {
      workspaceTagsExpanded = !workspaceTagsExpanded;
      updateWorkspaceTagsToggleVisibility();
    });
    tagsToggle.__workspaceTagsToggleBound = true;
  }

  panel.__workspaceTagsBound = true;

  log?.('Workspace Tags: panel wired');
}
