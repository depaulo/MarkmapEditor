// @ts-nocheck
// Workspace Projects panel, sidebar groups/order/finalize
// H3 — moved verbatim from js/main.js (function declarations only; no top-level code).
// Loaded by js/app/script-loader.js right before js/main.js; all names stay global.

// ================================
// Workspace Projects Panel — ACT C
// ================================

function ensureWorkspaceProjectsPanel() {
  const host = getWorkspaceSidebarContentHost();

  if (!host) {
    log?.('Workspace Projects: ensure failed; sidebar missing');
    return null;
  }

  let panel = document.getElementById('workspaceProjectsPanel');
  if (panel) return panel;

  panel = document.createElement('div');
  panel.id = 'workspaceProjectsPanel';
  panel.className = 'workspaceSection workspaceProjectsPanel';
  panel.hidden = true;

  panel.innerHTML = `
    <div class="workspaceProjectsHeader">
      <button
        type="button"
        class="workspacePanelHeaderButton"
        data-workspace-panel-toggle="projects"
        aria-expanded="false"
      >
        <span class="workspacePanelHeaderLeft">
          <span class="workspacePanelChevron" aria-hidden="true">▶</span>
          <span class="workspaceProjectsTitle">Projects</span>
        </span>
      </button>
      <span class="workspacePanelHeaderControls">
        <button
          id="workspaceProjectsOpenButton"
          type="button"
          class="workspaceProjectsAction"
          title="Open full Workspace Index"
          aria-label="Open full Workspace Index"
          data-workspace-action="open-index"
        >
          ▤
        </button>
        <span id="workspaceProjectsBadge" class="workspacePanelBadge">
          0
        </span>
      </span>
    </div>

    <div class="workspacePanelBody">
      <div id="workspaceProjectsSummary" class="workspaceProjectsSummary">
        0 Projects
      </div>

      <div id="workspaceProjectsList" class="workspaceProjectsList">
        <div class="workspaceProjectsEmpty">No Projects found</div>
      </div>
    </div>
  `;

  const conceptsPanel = document.getElementById('workspaceConceptsPanel');
  const relatedPanel = document.getElementById('workspaceRelatedPanel');
  const filesSection = host.querySelector('.workspaceFilesSection');

  // Insert between Concepts and Related
  if (conceptsPanel && conceptsPanel.nextSibling && conceptsPanel.nextSibling.parentNode === host) {
    host.insertBefore(panel, conceptsPanel.nextSibling);
  } else if (relatedPanel && relatedPanel.parentNode === host) {
    host.insertBefore(panel, relatedPanel);
  } else if (filesSection && filesSection.parentNode === host) {
    host.insertBefore(panel, filesSection);
  } else {
    host.appendChild(panel);
  }

  log?.('Workspace Projects: panel created');
  return panel;
}

function renderWorkspaceProjectsPanel() {
  const panel = ensureWorkspaceProjectsPanel();
  const badge = document.getElementById('workspaceProjectsBadge');
  const summary = document.getElementById('workspaceProjectsSummary');
  const list = document.getElementById('workspaceProjectsList');

  if (!panel || !badge || !summary || !list) {
    forceUpgradeWorkspacePanelMarkup('projects');
    log?.('Workspace Projects: render skipped; panel elements missing');
    return;
  }

  panel.hidden = false;

  if (!WORKSPACE_STATE?.rootHandle) {
    badge.textContent = '0';
    summary.textContent = 'Open a workspace first';
    list.innerHTML = '<div class="workspaceProjectsEmpty">Open a workspace first</div>';
    applyWorkspacePanelCollapsed(panel, 'projects', isWorkspacePanelCollapsed('projects'));
    return;
  }

  if (!WORKSPACE_INDEX_STATE?.ready) {
    badge.textContent = '0';
    summary.textContent = 'Index not ready';
    list.innerHTML = '<div class="workspaceProjectsEmpty">Index not ready</div>';
    applyWorkspacePanelCollapsed(panel, 'projects', isWorkspacePanelCollapsed('projects'));
    return;
  }

  const projects =
    typeof globalThis.getActiveWorkspaceProjects === 'function'
      ? globalThis.getActiveWorkspaceProjects(WORKSPACE_INDEX_STATE)
      : WORKSPACE_INDEX_STATE.projects || [];
  const count = projects.length;

  badge.textContent = String(count);

  if (!count) {
    // The panel shows its state in exactly ONE place: the list body. The
    // summary line carries the count only, matching the populated branch below,
    // so an empty Projects panel never renders two identical messages.
    summary.textContent = '0 Projects';
    list.innerHTML = '<div class="workspaceProjectsEmpty">No Projects found</div>';
    applyWorkspacePanelCollapsed(panel, 'projects', isWorkspacePanelCollapsed('projects'));
    return;
  }

  summary.textContent = `${count} Project${count !== 1 ? 's' : ''}`;

  // Group projects by year
  const yearGroups = new Map();
  const unscheduled = [];

  for (const project of projects) {
    const order = project.expectedOrder;
    if (order && order.valid === true && Number.isFinite(order.year)) {
      const yearKey = String(order.year);
      if (!yearGroups.has(yearKey)) {
        yearGroups.set(yearKey, { display: yearKey, projects: [] });
      }
      yearGroups.get(yearKey).projects.push(project);
    } else {
      unscheduled.push(project);
    }
  }

  // Sort year groups by year ascending, Unscheduled last
  const sortedYearKeys = Array.from(yearGroups.keys())
    .map((y) => Number(y))
    .sort((a, b) => a - b)
    .map((y) => String(y));

  let html = '';

  for (const yearKey of sortedYearKeys) {
    const group = yearGroups.get(yearKey);
    if (!group) continue;
    const groupCount = group.projects.length;

    // ACT 5B-2: within a year group the Sidebar uses the SAME canonical
    // comparator as the Workspace Index and the dedicated Projects route. The
    // previous Sidebar-local comparator lacked the sourcePath tiebreaker and
    // therefore disagreed with the Index for same-named Projects in different
    // files. Year grouping and the Unscheduled group are unchanged.
    const sortedProjects = globalThis.MME_PROJECT_RECORD_UTILS
      ? globalThis.MME_PROJECT_RECORD_UTILS.sortProjects(group.projects)
      : group.projects.slice().sort((a, b) => (a.sourceLine || 0) - (b.sourceLine || 0));

    const items = sortedProjects
      .map((p) => {
        const name = escapeHtml(p.name || '');
        const path = escapeHtml(p.sourcePath || '');
        const kind = escapeHtml(p.sourceKind || '');
        const line = Number(p.sourceLine) || 0;
        const lineAttr = line ? ` data-line="${escapeHtml(String(line))}"` : '';

        // Order from expectedOrder
        let orderDisplay = '\u2014';
        if (p.expectedOrder && p.expectedOrder.valid === true) {
          orderDisplay = escapeHtml(p.expectedOrder.display || p.expectedOrder.canonical || '');
        }

        // Value with currency
        let valueDisplay = '\u2014';
        if (p.value !== null && p.value !== undefined) {
          if (p.currency) {
            valueDisplay = escapeHtml(p.currency + ' ' + Number(p.value).toLocaleString());
          } else {
            valueDisplay = escapeHtml(Number(p.value).toLocaleString() + ' \u00b7 no currency');
          }
        }

        // Source provenance
        const sourceLabel = p.sourceName || p.sourcePath || '\u2014';
        const sourceDisplay =
          line > 0 ? `${escapeHtml(sourceLabel)} \u00b7 line ${line}` : escapeHtml(sourceLabel);

        return `
              <button
                type="button"
                class="workspaceProjectItem"
                data-workspace-project-item="1"
                data-path="${path}"
                data-kind="${kind}"
                ${lineAttr}
                title="${path}"
                aria-label="Open Project ${name}, value ${valueDisplay}, expected order ${orderDisplay}, source ${sourceLabel}${line ? ' line ' + line : ''}"
              >
                <span class="workspaceProjectName">${name}</span>
                <span class="workspaceProjectMeta">
                  <span class="workspaceProjectValue">${valueDisplay}</span>
                  <span class="workspaceProjectOrder">${orderDisplay}</span>
                </span>
                <span class="workspaceProjectSource">${sourceDisplay}</span>
              </button>
            `;
      })
      .join('');

    html += `
        <div class="workspaceProjectGroup">
          <div class="workspaceProjectGroupHeader">
            <span class="workspaceProjectGroupChevron" aria-hidden="true">▾</span>
            <span class="workspaceProjectGroupTitle">${escapeHtml(group.display)}</span>
            <span class="workspaceProjectGroupCount">${groupCount}</span>
          </div>
          <div class="workspaceProjectList">${items}</div>
        </div>
      `;
  }

  if (unscheduled.length) {
    const items = unscheduled
      .map((p) => {
        const name = escapeHtml(p.name || '');
        const path = escapeHtml(p.sourcePath || '');
        const kind = escapeHtml(p.sourceKind || '');
        const line = Number(p.sourceLine) || 0;
        const lineAttr = line ? ` data-line="${escapeHtml(String(line))}"` : '';

        // Value with currency
        let valueDisplay = '\u2014';
        if (p.value !== null && p.value !== undefined) {
          if (p.currency) {
            valueDisplay = escapeHtml(p.currency + ' ' + Number(p.value).toLocaleString());
          } else {
            valueDisplay = escapeHtml(Number(p.value).toLocaleString() + ' \u00b7 no currency');
          }
        }

        // Source provenance
        const sourceLabel = p.sourceName || p.sourcePath || '\u2014';
        const sourceDisplay =
          line > 0 ? `${escapeHtml(sourceLabel)} \u00b7 line ${line}` : escapeHtml(sourceLabel);

        return `
          <button
            type="button"
            class="workspaceProjectItem"
            data-workspace-project-item="1"
            data-path="${path}"
            data-kind="${kind}"
            ${lineAttr}
            title="${path}"
            aria-label="Open Project ${name}, value ${valueDisplay}, expected order Unscheduled, source ${sourceLabel}${line ? ' line ' + line : ''}"
          >
            <span class="workspaceProjectName">${name}</span>
            <span class="workspaceProjectMeta">
              <span class="workspaceProjectValue">${valueDisplay}</span>
            </span>
            <span class="workspaceProjectSource">${sourceDisplay}</span>
          </button>
        `;
      })
      .join('');

    html += `
      <div class="workspaceProjectGroup">
        <div class="workspaceProjectGroupHeader">
          <span class="workspaceProjectGroupChevron" aria-hidden="true">▾</span>
          <span class="workspaceProjectGroupTitle">Unscheduled</span>
          <span class="workspaceProjectGroupCount">${unscheduled.length}</span>
        </div>
        <div class="workspaceProjectList">${items}</div>
      </div>
    `;
  }

  list.innerHTML = html;
  applyWorkspacePanelCollapsed(panel, 'projects', isWorkspacePanelCollapsed('projects'));
}

function wireWorkspaceProjectsPanel() {
  ensureWorkspaceProjectsPanel();

  const panel = document.getElementById('workspaceProjectsPanel');
  if (!panel) {
    log?.('Workspace Projects: panel missing');
    return;
  }

  if (panel.__workspaceProjectsBound) {
    return;
  }

  // Open button: transition to workspace-index
  const openBtn = document.getElementById('workspaceProjectsOpenButton');
  if (openBtn && !openBtn.__workspaceProjectsOpenBound) {
    openBtn.addEventListener('click', async (event) => {
      event.preventDefault();
      event.stopPropagation();

      try {
        log?.('Workspace Projects: open requested');

        if (typeof globalThis.MME_WORKSPACE_HOST !== 'object') {
          log?.('Workspace Projects: open blocked; Host missing');
          return;
        }

        // ACT 5B-4: the Projects action opens the DEDICATED Projects route.
        // The Workspace Index remains separately accessible; its container is
        // not reused and not retitled.
        const result = await globalThis.MME_WORKSPACE_HOST.switchTo('projects', {
          reason: 'open projects view',
        });

        if (result && result.status === globalThis.MME_WORKSPACE_HOST.RESULT_STATUS.ACTIVATED) {
          log?.('Workspace Projects: open success');
        } else {
          log?.(`Workspace Projects: open unexpected result: ${result?.status || 'unknown'}`);
        }
      } catch (e) {
        log?.(`Workspace Projects: open failed: ${e?.message || e}`);
      }
    });

    openBtn.__workspaceProjectsOpenBound = true;
  }

  // Source file opening on row click
  panel.addEventListener('click', async (event) => {
    const btn = event.target?.closest?.('[data-workspace-project-item="1"]');
    if (!btn) return;

    event.preventDefault();
    event.stopPropagation();

    const path = btn.dataset.path || '';
    const kind = btn.dataset.kind || '';
    const line = Number(btn.dataset.line || 0);

    const file =
      typeof findWorkspaceFileByPath === 'function' ? findWorkspaceFileByPath(path, kind) : null;

    if (!file) {
      log?.(`Workspace Projects: source file not found path=${path} kind=${kind}`);
      if (typeof showToast === 'function') {
        showToast?.('Project source file not found', 'error', 2200);
      }
      return;
    }

    log?.(`Workspace Projects: opening ${path} line=${line}`);

    if (typeof globalThis.openWorkspaceFile === 'function') {
      await globalThis.openWorkspaceFile(file, kind || file.kind, 'workspace project source open');
    } else {
      log?.('Workspace Projects: openWorkspaceFile missing');
      return;
    }

    // Wait for file activation, then scroll to line
    if (line > 0) {
      await new Promise((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            resolve();
          });
        });
      });

      const scrollToLine =
        typeof window.__cmScrollToLine === 'function' ? window.__cmScrollToLine : null;
      if (scrollToLine) {
        scrollToLine(line - 1); // Convert 1-based to 0-based
      }
    }
  });

  panel.__workspaceProjectsBound = true;
  log?.('Workspace Projects: panel wired');
}

// ACT 3 Slice 1 — deterministic Sidebar semantic grouping.
// Single structural owner: ensures four group containers and moves existing
// panel nodes into their accepted groups. Moves nodes only (appendChild);
// never recreates panels, never re-wires listeners, never renders content,
// never mutates domain models, never owns Save or collapse state.
//
// Panel -> group mapping (accepted semantic positions from P6-CONSISTENCY.md):
//   workspace-controls:  (empty — no existing global command area is movable;
//                         owner remains the existing header/global action area)
//   current-document:    workspaceActivePanel
//   workspace-index:     workspaceIndexPanel
//   tags:                workspaceTagsPanel
//   search:              workspaceSearchPanel
//   links-in:            workspaceRelatedPanel
//   notes:               workspaceJournalsPanel
//   knowledge:           workspaceConceptsPanel
//   tasks:               workspaceTasksPanel
//   projects:            workspaceProjectsPanel
//   archive:             workspaceArchivePanel
// Report stays ungrouped (protected scope: no Reports movement or redesign).
function ensureWorkspaceSidebarGroups() {
  const host = getWorkspaceSidebarContentHost();
  if (!host) return null;

  const spec = [
    { id: 'workspaceControlsGroup', key: 'workspace-controls', label: 'Workspace Controls' },
    { id: 'workspaceCurrentDocumentGroup', key: 'current-document', label: 'Current Document' },
    { id: 'workspaceIndexGroup', key: 'workspace-index', label: 'Workspace Knowledge' },
    { id: 'workspaceTagsGroup', key: 'tags', label: 'Tags' },
    { id: 'workspaceSearchGroup', key: 'search', label: 'Search' },
    { id: 'workspaceLinksInGroup', key: 'links-in', label: 'Links In' },
    { id: 'workspaceNotesGroup', key: 'notes', label: 'Notes' },
    { id: 'workspaceKnowledgeGroup', key: 'knowledge', label: 'Knowledge' },
    { id: 'workspaceTasksGroup', key: 'tasks', label: 'Tasks' },
    { id: 'workspaceProjectsGroup', key: 'projects', label: 'Projects' },
    { id: 'workspaceArchiveGroup', key: 'archive', label: 'Archive' },
  ];

  const groups = {};
  for (const item of spec) {
    let group = document.getElementById(item.id);
    if (!group) {
      group = document.createElement('div');
      group.id = item.id;
      group.className = 'workspaceSidebarGroup';
      group.setAttribute('data-sidebar-group', item.key);
      group.setAttribute('role', 'group');
      group.setAttribute('aria-label', item.label);
      // Structural correction: a detached group is invisible to
      // document.getElementById and to the ordering loop below, and panels
      // moved into it would vanish from the rendered Sidebar. Attach the new
      // group to the host now; the ordering loop then places it after the
      // header.
      host.appendChild(group);
    } else if (group.parentNode !== host) {
      // Defensive: a group that exists but lost its host placement is
      // re-homed so the ordering loop can position it.
      host.appendChild(group);
    }
    groups[item.key] = group;
  }

  // Panel-to-group mapping. Move each panel into its accepted group.
  // appendChild preserves listeners and collapse state; panels already in the
  // correct group are left untouched.
  const panelGroupMap = {
    workspaceSearchPanel: 'search',
    workspaceActivePanel: 'current-document',
    workspaceTasksPanel: 'tasks',
    workspaceJournalsPanel: 'notes',
    workspaceConceptsPanel: 'knowledge',
    workspaceTagsPanel: 'tags',
    workspaceRelatedPanel: 'links-in',
    workspaceProjectsPanel: 'projects',
    workspaceIndexPanel: 'workspace-index',
    workspaceArchivePanel: 'archive',
  };

  for (const [panelId, groupKey] of Object.entries(panelGroupMap)) {
    const panel = document.getElementById(panelId);
    const group = groups[groupKey];
    if (panel && group && panel.parentNode !== group) {
      group.appendChild(panel);
    }
  }

  // Order groups deterministically inside the host (after the header, before
  // any ungrouped content such as Report and Navigation History).
  // Final flat owner-approved order:
  //   Controls → Current Document → Workspace Index → Tags → Search
  //   → Links In → Notes → Knowledge → Tasks → Projects → Report → Archive
  const groupOrder = [
    'workspaceControlsGroup',
    'workspaceCurrentDocumentGroup',
    'workspaceIndexGroup',
    'workspaceTagsGroup',
    'workspaceSearchGroup',
    'workspaceLinksInGroup',
    'workspaceNotesGroup',
    'workspaceKnowledgeGroup',
    'workspaceTasksGroup',
    'workspaceProjectsGroup',
    'workspaceArchiveGroup',
  ];
  let groupAnchor = host.querySelector('.workspaceHeader') || null;
  for (const groupId of groupOrder) {
    const group = document.getElementById(groupId);
    if (!group || group.parentNode !== host) continue;
    if (groupAnchor) {
      if (groupAnchor.nextSibling !== group) {
        host.insertBefore(group, groupAnchor.nextSibling);
      }
    } else {
      if (host.firstChild !== group) {
        host.insertBefore(group, host.firstChild);
      }
    }
    groupAnchor = group;
  }

  return groups;
}

// ACT A: Idempotent panel order normalizer.
// Moves existing nodes into canonical order using insertBefore/appendChild.
// Tolerates absent panels; preserves listeners and collapse state.
// ACT 3 final: each panel lives in its own group; groups are ordered
// deterministically in the host to achieve the flat owner-approved sequence.
// Ungrouped panels (e.g. Report, protected scope) remain outside groups at
// the end.
function normalizeWorkspacePanelOrder() {
  const host = getWorkspaceSidebarContentHost();
  if (!host) return;

  // Panel order within each group (by panel ID). Each group holds exactly
  // one panel for the accepted flat visible order:
  //   Controls → Projects → Report → Archive → Navigation controls
  const groupPanelOrders = {
    workspaceControlsGroup: [],
    workspaceProjectsGroup: ['workspaceProjectsPanel'],
    workspaceReportGroup: ['workspaceReportPanel'],
    workspaceArchiveGroup: ['workspaceArchivePanel'],
    workspaceNavControlsGroup: ['workspaceNavControls'],
  };

  // Group order in the host (after header, before ungrouped content).
  // Final flat owner-approved sidebar canonical order:
  //   Projects → Report → Archive → Navigation controls
  const groupOrder = [
    'workspaceProjectsGroup',
    'workspaceReportGroup',
    'workspaceArchiveGroup',
    'workspaceNavControlsGroup',
  ];

  // Order groups in the host (after header, before ungrouped content).
  const header = host.querySelector('.workspaceHeader');
  let groupAnchor = header || null;
  for (const groupId of groupOrder) {
    const group = document.getElementById(groupId);
    if (!group || group.parentNode !== host) continue;
    if (groupAnchor) {
      if (groupAnchor.nextSibling !== group) {
        host.insertBefore(group, groupAnchor.nextSibling);
      }
    } else {
      if (host.firstChild !== group) {
        host.insertBefore(group, host.firstChild);
      }
    }
    groupAnchor = group;
  }

  // Order panels within each group.
  for (const groupId of groupOrder) {
    const group = document.getElementById(groupId);
    if (!group || group.parentNode !== host) continue;
    const panelOrder = groupPanelOrders[groupId] || [];
    let panelAnchor = null;
    for (const panelId of panelOrder) {
      const panel = document.getElementById(panelId);
      if (!panel || panel.parentNode !== group) continue;
      if (panelAnchor) {
        if (panelAnchor.nextSibling !== panel) {
          group.insertBefore(panel, panelAnchor.nextSibling);
        }
      } else {
        if (group.firstChild !== panel) {
          group.insertBefore(panel, group.firstChild);
        }
      }
      panelAnchor = panel;
    }
  }

  // Navigation History controls remain last (workspaceNavControls).
  // It is created by workspace-sidebar.js and appended at the end already.
  normalizeWorkspaceSidebarTail();
}

// ACT A: Idempotent post-readiness finalizer.
// Called from mme-workspace-index-ready listener.
// Does NOT call buildWorkspaceIndex() — no recursion risk.
function finalizeWorkspaceSidebar() {
  const workspaceState = globalThis.WORKSPACE_STATE || window.WORKSPACE_STATE || null;
  if (!workspaceState) {
    globalThis.log?.('Workspace: finalize skipped; WORKSPACE_STATE not ready');
    return;
  }

  // No-Workspace initial state: panels that require Workspace data (Search,
  // Active, Related, Tasks, Tags, Projects, Index) are not created until a
  // workspace is open. The header, Open Workspace, and the existing
  // no-Workspace empty state remain the only sidebar content. The Report
  // panel is unaffected: it is ensured by its own module-ready listener and
  // gates generation on index readiness itself. When a workspace opens, the
  // mme-workspace-index-ready listener below runs this finalizer once with
  // rootHandle present, creating each panel through the existing idempotent
  // ensure/wire lifecycle.
  if (!workspaceState.rootHandle) {
    if (!window.__mmeWorkspacePanelsDeferredLogged) {
      window.__mmeWorkspacePanelsDeferredLogged = true;
      globalThis.log?.(
        'Workspace: sidebar panels deferred; no active workspace (standalone controls only)'
      );
    }
    return;
  }

  try {
    // Phase 1: ensure canonical panel markup.
    forceUpgradeWorkspacePanelMarkup('index');
    forceUpgradeWorkspacePanelMarkup('related');
    forceUpgradeWorkspacePanelMarkup('tasks');

    ensureWorkspaceSearchPanel?.();
    // Wire the Search input here too (idempotent): a workspace can be opened
    // without a Journal context switch, and the context-switch path is gated
    // on rootHandle, so this is the readiness re-entry point for Search.
    wireWorkspaceSearch?.();
    ensureWorkspaceActivePanel?.();
    ensureWorkspaceTasksPanel();
    ensureWorkspaceTagsPanel?.();
    ensureWorkspaceProjectsPanel();
    ensureWorkspaceIndexPanel();
    integrateWorkspaceKnowledge();

    // ACT F: ensure the Quick Report configuration panel (idempotent).
    try {
      globalThis.MME_REPORT_PANEL?.ensure?.({
        getWorkspaceIndexState: () => WORKSPACE_INDEX_STATE,
        onPreparedReport: openVirtualReport,
        canGenerateReport,
        canReconcileDrawioReport,
      });
    } catch {}

    // ACT H3: ensure Draw.io reconciliation adapters are registered.
    try {
      configureDrawioReportPanel?.();
    } catch {}

    // ACT 3 Slice 1: move panels into semantic groups before ordering.
    ensureWorkspaceSidebarGroups?.();

    // Phase 2: normalize panel order (within groups).
    normalizeWorkspacePanelOrder();

    // Phase 3: wire actions and collapse delegation.
    wireWorkspaceIndexRefreshButton?.();
    wireWorkspaceIndexOpenButton?.();
    wireWorkspaceActivePanel?.();
    wireWorkspaceTasksPanel();
    wireWorkspaceTagsPanel?.();
    wireWorkspaceProjectsPanel();
    wireWorkspacePanelCollapses();

    // R-TASK2 + R-TASK3: wire task review module.
    try {
      globalThis.MME_TASK_REVIEW?.wire?.();
    } catch {}

    // Phase 4: render current panel state.
    renderWorkspaceIndexSummary();
    renderWorkspaceActivePanel?.();
    renderWorkspaceTasksPanel();
    renderWorkspaceTagsPanel?.();
    renderWorkspaceProjectsPanel();
    // ACT 4 — the Notes and Knowledge Sidebar projections are part of the
    // post-readiness render, so a completed Index build (physical Save, Today,
    // Workspace activation) refreshes both. Rendering is idempotent, reads only
    // the published Index, and never triggers a rebuild or a scan.
    renderWorkspaceJournalTimeline?.();
    globalThis.renderWorkspaceKnowledgePanel?.();
    // ACT 6 — the Archive projection refreshes from the same completed build.
    globalThis.renderWorkspaceArchivePanel?.();

    // ACT F: contextual Help buttons (idempotent helper; panels own only topic IDs).
    // Accepted visual reference:
    //   Projects   [count] [?]
    //   Tasks      [count] [?]
    //   Report     [Config] [?]
    //   Related    [count] [?]
    // Buttons live inside the exact header control containers so they stay
    // visible when the panel is collapsed.
    try {
      if (typeof globalThis.attachContextualHelpButton === 'function') {
        var __attachCtxHelp = globalThis.attachContextualHelpButton;
        var __reportPanel = document.getElementById('workspaceReportPanel');
        if (__reportPanel) {
          __attachCtxHelp({ panel: __reportPanel, helpTopicId: 'journal-reports' });
        }
        var __projectsPanel = document.getElementById('workspaceProjectsPanel');
        if (__projectsPanel) {
          __attachCtxHelp({ panel: __projectsPanel, helpTopicId: 'journal-projects' });
        }
        var __tasksPanel = document.getElementById('workspaceTasksPanel');
        if (__tasksPanel) {
          __attachCtxHelp({ panel: __tasksPanel, helpTopicId: 'journal-tasks' });
        }
        var __relatedPanel = document.getElementById('workspaceRelatedPanel');
        if (__relatedPanel) {
          __attachCtxHelp({ panel: __relatedPanel, helpTopicId: 'journal-links' });
        }
      }
    } catch {}

    log?.('Workspace: panels setup complete');
    normalizeWorkspaceSidebarTail();
  } catch (e) {
    log?.(`Workspace: panels finalize failed: ${e?.message || e}`);
  }
}

function setupWorkspacePanels() {
  const workspaceState = globalThis.WORKSPACE_STATE || window.WORKSPACE_STATE || null;

  if (!workspaceState) {
    globalThis.log?.('Workspace: panels setup skipped; WORKSPACE_STATE not ready');
    return;
  }

  // Delegate to the idempotent finalizer.
  finalizeWorkspaceSidebar();
}

function normalizeWorkspaceSidebarTail() {
  const host = getWorkspaceSidebarContentHost();

  if (!host) {
    return;
  }

  const report = document.getElementById('workspaceReportPanel');
  const projectsGroup = document.getElementById('workspaceProjectsGroup');
  const archiveGroup = document.getElementById('workspaceArchiveGroup');

  // Canonical tail: all other functional panels keep their existing relative
  // order, then Projects -> Report -> Archive form one contiguous ordered
  // tail at the end of the functional-panel list.
  //
  // ProjectsGroup/ArchiveGroup move with their panels (collapse state and
  // listeners preserved); Report is ungrouped and is moved directly.
  // Navigation controls (#workspaceNavControls) live outside this host as a
  // persistent footer and are left untouched as the end anchor.
  //
  // Idempotent: re-appending already-correct nodes is a no-op move.
  if (projectsGroup && projectsGroup.parentNode === host) {
    host.appendChild(projectsGroup);
  }
  if (report && report.parentNode === host) {
    host.appendChild(report);
  }
  if (archiveGroup && archiveGroup.parentNode === host) {
    host.appendChild(archiveGroup);
  }
}
