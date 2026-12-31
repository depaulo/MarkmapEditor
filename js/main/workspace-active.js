// @ts-nocheck
// Current document panel, workspace search, openWorkspaceFile
// H3 — moved verbatim from js/main.js (function declarations only; no top-level code).
// Loaded by js/app/script-loader.js right before js/main.js; all names stay global.

function getWorkspaceParsedActiveFile() {
  const active = WORKSPACE_STATE?.activeFile;

  if (!active?.path || !WORKSPACE_INDEX_STATE?.ready) {
    return null;
  }

  const parsed = WORKSPACE_INDEX_STATE.byPath?.get(active.path);

  return parsed || null;
}

function getWorkspaceActiveStats(parsed) {
  if (!parsed) {
    return {
      openTasks: 0,
      doneTasks: 0,
      related: 0,
      linksOut: 0,
      tags: 0,
    };
  }

  const openTasks = (parsed.tasks || []).filter((task) => !task.done).length;
  const doneTasks = (parsed.tasks || []).filter((task) => task.done).length;

  // ACT 3C — the inbound count now comes from the CANONICAL Links In provider
  // (exact resolved targetPath), replacing the retired name-keyed Related
  // algorithm. Unavailable is reported as 0 here because this is a numeric
  // metric, but the PANEL distinguishes available-zero from unavailable.
  let related = 0;

  const activePath = String(parsed.path || '');

  if (activePath && typeof globalThis.MME_WIKI_LINKS?.getLinksIn === 'function') {
    const linksIn = globalThis.MME_WIKI_LINKS.getLinksIn({
      targetPath: activePath,
      indexSnapshot: WORKSPACE_INDEX_STATE,
    });
    if (linksIn.available) related = linksIn.rows.length;
  }

  return {
    openTasks,
    doneTasks,
    related,
    linksOut: (parsed.conceptLinks || []).length,
    tags: (parsed.tags || []).length,
  };
}

function getWorkspaceKindLabel(kind) {
  const normalized =
    typeof normalizeWorkspaceKindForCompare === 'function'
      ? normalizeWorkspaceKindForCompare(kind || '')
      : String(kind || '').trim();

  // ACT 2A — 'Note' is canonical; legacy branches stay as display fallbacks.
  if (normalized === 'notes') return 'Note';
  if (normalized === 'journals') return 'Journal';
  if (normalized === 'concepts') return 'Concept';

  return 'File';
}

function getWorkspaceKindIcon(kind) {
  const normalized =
    typeof normalizeWorkspaceKindForCompare === 'function'
      ? normalizeWorkspaceKindForCompare(kind || '')
      : String(kind || '').trim();

  // ACT 2A — see getWorkspaceKindLabel.
  if (normalized === 'notes') return '📄';
  if (normalized === 'journals') return '📝';
  if (normalized === 'concepts') return '🧠';

  return '📄';
}

// ---------------------------------------------------------------------------
// ACT 4 Slice 2 — Current Document knowledge card markup
// ---------------------------------------------------------------------------

/**
 * Render one Task-status card as an actual <button> with ARIA semantics.
 * statusKey is the canonical MME_TASK_REVIEW filter value ('backlog' | 'todo' | 'ongoing' | 'done').
 * label is the visible card label ('Backlog' | 'Open' | 'Ongoing' | 'Done').
 */
function taskCard(statusKey, label, count, selected = false) {
  const disabled = count === 0;
  const ariaLabel = `${label}, ${count} task${count !== 1 ? 's' : ''} in current document`;
  return `
    <button
      type="button"
      class="workspaceActiveCard workspaceActiveCard--task${disabled ? ' workspaceActiveCard--disabled' : ''}${selected ? ' workspaceActiveCard--selected' : ''}"
      data-card="task"
      data-status="${statusKey}"
      aria-label="${escapeHtml(ariaLabel)}"
      aria-disabled="${disabled}"
      aria-pressed="${selected}"
      ${disabled ? 'disabled' : ''}
    >
      <span class="workspaceActiveCardLabel">${escapeHtml(label)}</span>
      <span class="workspaceActiveCardCount">${count}</span>
    </button>
  `;
}

/**
 * Render one Links card as an actual <button> with ARIA semantics.
 * modeKey is 'linksIn' | 'linksOut'. label is 'Links In' | 'Links Out'.
 * count is the numeric count; available is false when the data source cannot answer.
 */
function linksCard(modeKey, label, count, available, selected = false) {
  const disabled = count === 0 || !available;
  const displayCount = available ? count : '—';
  const direction = modeKey === 'linksIn' ? 'documents linking to' : 'links from';
  const ariaLabel = available
    ? `${label}, ${count} ${direction} current document`
    : `${label}, unavailable`;
  return `
    <button
      type="button"
      class="workspaceActiveCard workspaceActiveCard--links${disabled ? ' workspaceActiveCard--disabled' : ''}${selected ? ' workspaceActiveCard--selected' : ''}"
      data-card="links"
      data-mode="${modeKey}"
      aria-label="${escapeHtml(ariaLabel)}"
      aria-disabled="${disabled}"
      aria-pressed="${selected}"
      ${disabled ? 'disabled' : ''}
    >
      <span class="workspaceActiveCardLabel">${escapeHtml(label)}</span>
      <span class="workspaceActiveCardCount">${displayCount}</span>
    </button>
  `;
}

function renderWorkspaceActiveDetail(active, fk, displayName) {
  const detail = workspaceActiveDetail;
  if (!detail || detail.path !== active.path) {
    if (detail && detail.path !== active.path) {
      workspaceActiveDetail = null;
    }
    return '';
  }

  const mode = detail.mode;
  const closeBtn = '<button type="button" class="workspaceActiveDetailClose" data-workspace-active-detail-close="1" aria-label="Close file knowledge details" title="Close">&times;</button>';

  if (mode === 'backlog' || mode === 'todo' || mode === 'ongoing' || mode === 'done') {
    const statusMap = { backlog: 'backlog', todo: 'open', ongoing: 'ongoing', done: 'done' };
    const fkKey = statusMap[mode];
    const tasks = fk.tasks?.[fkKey] || [];
    const labelMap = { backlog: 'Backlog Tasks', todo: 'Open Tasks', ongoing: 'Ongoing Tasks', done: 'Done Tasks' };
    const label = labelMap[mode] || mode;
    const count = tasks.length;

    if (tasks.length === 0) {
      return `
        <div class="workspaceActiveDetailHeader">
          <span class="workspaceActiveDetailTitle">${escapeHtml(label)} (${count})</span>
          ${closeBtn}
        </div>
        <div class="workspaceActiveDetailEmpty">No ${escapeHtml(label.toLowerCase())} tasks in this document</div>
      `;
    }

    const rows = tasks.map((t, idx) => {
      const text = t.text || t.title || '';
      const priority = t.priority || '';
      const line = t.line || t.sourceLine || null;
      const completed = (mode === 'done');
      const indicator = completed ? '[x]' : '[ ]';
      const statusLabel = completed ? 'Completed' : 'Not completed';
      const sourcePath = t.sourcePath || t.path || activeFile.path;
      const baseName = String(sourcePath).split('/').pop() || sourcePath;
      const icon = getWorkspaceKindIcon('notes');
      const parts = [];
      if (priority) parts.push(priority);
      parts.push(`${icon} ${baseName}${line ? ` · line ${line}` : ''}`);
      const secondary = parts.join('  ');
      return `
        <button type="button" class="workspaceActiveDetailRow" data-workspace-active-detail-nav="task" data-line="${escapeHtml(String(line))}" aria-label="Open task source, ${escapeHtml(statusLabel)}">
          <span class="workspaceActiveDetailContent">
            <span class="workspaceActiveDetailTitle">${escapeHtml(indicator)} ${escapeHtml(text)}</span>
            <span class="workspaceActiveDetailMeta">${escapeHtml(secondary)}</span>
          </span>
          <span class="workspaceActiveDetailChevron" aria-hidden="true">›</span>
        </button>
      `;
    }).join('');

    return `
      <div class="workspaceActiveDetailHeader">
        <span class="workspaceActiveDetailTitle">${escapeHtml(label)}</span>
        ${closeBtn}
      </div>
      <div class="workspaceActiveDetailList">${rows}</div>
    `;
  }

  if (mode === 'links-in') {
    const linksIn = fk.links?.linksIn;
    const linksInCount = linksIn?.rows?.length || 0;
    if (!linksIn?.available) {
      return `
        <div class="workspaceActiveDetailHeader">
          <span class="workspaceActiveDetailTitle">Links In (0)</span>
          ${closeBtn}
        </div>
        <div class="workspaceActiveDetailEmpty">Links In unavailable</div>
      `;
    }
    const rows = (linksIn.rows || []).map((r) => {
      const title = r.sourceTitle || r.sourceName || r.sourcePath || '';
      const path = r.sourcePath || '';
      const icon = getWorkspaceKindIcon('notes');
      return `
        <button type="button" class="workspaceActiveDetailRow" data-workspace-active-detail-nav="links-in" data-path="${escapeHtml(path)}" aria-label="Open source">
          <span class="workspaceActiveDetailContent">
            <span class="workspaceActiveDetailTitle">${escapeHtml(title)}</span>
            <span class="workspaceActiveDetailMeta">${escapeHtml(icon)} ${escapeHtml(path)}</span>
          </span>
          <span class="workspaceActiveDetailChevron" aria-hidden="true">›</span>
        </button>
      `;
    }).join('');

    if (rows === '') {
      return `
        <div class="workspaceActiveDetailHeader">
          <span class="workspaceActiveDetailTitle">Links In (${linksInCount})</span>
          ${closeBtn}
        </div>
        <div class="workspaceActiveDetailEmpty">No links in</div>
      `;
    }

    return `
      <div class="workspaceActiveDetailHeader">
        <span class="workspaceActiveDetailTitle">Links In (${linksInCount})</span>
        ${closeBtn}
      </div>
      <div class="workspaceActiveDetailList">${rows}</div>
    `;
  }

  if (mode === 'links-out') {
    const linksOut = fk.links?.linksOut;
    const linksOutCount = linksOut?.relationships?.length || 0;
    if (!linksOut?.available) {
      return `
        <div class="workspaceActiveDetailHeader">
          <span class="workspaceActiveDetailTitle">Links Out (0)</span>
          ${closeBtn}
        </div>
        <div class="workspaceActiveDetailEmpty">Links Out unavailable</div>
      `;
    }
    const rows = (linksOut.relationships || []).map((r) => {
      const label = r.label || r.targetPath || '';
      const state = r.state || 'resolved';
      const targetPath = r.targetPath || '';
      const resolved = state === 'resolved' && targetPath;
      const icon = getWorkspaceKindIcon('notes');
      const secondary = resolved ? `${icon} ${targetPath}` : `${targetPath || label} (${state})`;
      if (resolved) {
        return `
          <button type="button" class="workspaceActiveDetailRow" data-workspace-active-detail-nav="links-out" data-path="${escapeHtml(targetPath)}" aria-label="Open target">
            <span class="workspaceActiveDetailContent">
              <span class="workspaceActiveDetailTitle">${escapeHtml(label)}</span>
              <span class="workspaceActiveDetailMeta">${escapeHtml(secondary)}</span>
            </span>
            <span class="workspaceActiveDetailChevron" aria-hidden="true">›</span>
          </button>
        `;
      }
      return `
        <div class="workspaceActiveDetailRow">
          <span class="workspaceActiveDetailContent">
            <span class="workspaceActiveDetailTitle">${escapeHtml(label)}</span>
            <span class="workspaceActiveDetailMeta">${escapeHtml(secondary)}</span>
          </span>
        </div>
      `;
    }).join('');

    if (rows === '') {
      return `
        <div class="workspaceActiveDetailHeader">
          <span class="workspaceActiveDetailTitle">Links Out (${linksOutCount})</span>
          ${closeBtn}
        </div>
        <div class="workspaceActiveDetailEmpty">No links out</div>
      `;
    }

    return `
      <div class="workspaceActiveDetailHeader">
        <span class="workspaceActiveDetailTitle">Links Out (${linksOutCount})</span>
        ${closeBtn}
      </div>
      <div class="workspaceActiveDetailList">${rows}</div>
    `;
  }

  return '';
}

function wireWorkspaceActivePanelCards() {
  const body = document.getElementById('workspaceActiveBody');
  if (!body) return;
  if (body.__workspaceActiveCardsBound) return;

  body.addEventListener('click', (event) => {
    const activeFile = WORKSPACE_STATE?.activeFile;
    if (!activeFile?.path) return;

    // 1. Close
    const closeBtn = event.target?.closest?.('[data-workspace-active-detail-close]');
    if (closeBtn && body.contains(closeBtn)) {
      event.preventDefault();
      workspaceActiveDetail = null;
      renderWorkspaceActivePanel();
      return;
    }

    // 2. Task-row navigation
    const taskNav = event.target?.closest?.('[data-workspace-active-detail-nav="task"]');
    if (taskNav && body.contains(taskNav)) {
      event.preventDefault();
      const line = parseInt(taskNav.dataset.line, 10);
      if (typeof MME_TASK_REVIEW?.openTaskSource === 'function') {
        MME_TASK_REVIEW.openTaskSource(activeFile.path, 'notes', isNaN(line) ? null : line);
      } else if (typeof window.openTaskSource === 'function') {
        window.openTaskSource(activeFile.path, 'notes', isNaN(line) ? null : line);
      }
      return;
    }

    // 3. Link-row navigation
    const linkNav = event.target?.closest?.('[data-workspace-active-detail-nav^="links-"]');
    if (linkNav && body.contains(linkNav)) {
      event.preventDefault();
      const path = linkNav.dataset.path;
      if (!path) return;
      const file = (typeof findWorkspaceFileByPath === 'function')
        ? findWorkspaceFileByPath(path, 'notes')
        : null;
      if (file && typeof openWorkspaceFile === 'function') {
        openWorkspaceFile(file, 'notes', 'Current Document detail');
      }
      return;
    }

    // 4. Card selection
    const btn = event.target?.closest?.('button.workspaceActiveCard');
    if (!btn || !body.contains(btn)) return;
    if (btn.matches('[disabled], [aria-disabled="true"]')) return;

    event.preventDefault();

    const cardType = btn.dataset.card;

    if (cardType === 'task') {
      const statusKey = btn.dataset.status;
      const modeMap = { backlog: 'backlog', todo: 'todo', ongoing: 'ongoing', done: 'done' };
      const mode = modeMap[statusKey];
      if (mode) {
        if (!(workspaceActiveDetail?.path === activeFile.path && workspaceActiveDetail?.mode === mode)) {
          workspaceActiveDetail = { path: activeFile.path, mode };
        }
        renderWorkspaceActivePanel();
        const selectedBtn = document.querySelector(`button.workspaceActiveCard[data-status="${statusKey}"]`);
        if (selectedBtn) selectedBtn.focus();
      }
    } else if (cardType === 'links') {
      const modeKey = btn.dataset.mode;
      const mode = modeKey === 'linksIn' ? 'links-in' : 'links-out';
      if (!(workspaceActiveDetail?.path === activeFile.path && workspaceActiveDetail?.mode === mode)) {
        workspaceActiveDetail = { path: activeFile.path, mode };
      }
      renderWorkspaceActivePanel();
      const selectedBtn = document.querySelector(`button.workspaceActiveCard[data-mode="${modeKey}"]`);
      if (selectedBtn) selectedBtn.focus();
    }
  });

  body.__workspaceActiveCardsBound = true;
}

function renderWorkspaceActivePanel() {
  const panel = ensureWorkspaceActivePanel();
  const badge = document.getElementById('workspaceActiveBadge');
  const body = document.getElementById('workspaceActiveBody');

  if (!panel || !badge || !body) {
    log?.(
      `Workspace Active: render skipped panel=${Boolean(panel)} badge=${Boolean(
        badge
      )} body=${Boolean(body)}`
    );
    return;
  }

  if (!WORKSPACE_STATE?.rootHandle) {
    panel.hidden = true;
    badge.textContent = 'No file';
    body.innerHTML = '<div class="workspaceActiveEmpty">Open a workspace first</div>';
    return;
  }

  panel.hidden = false;

  const active = WORKSPACE_STATE?.activeFile;

  if (!active?.path) {
    badge.textContent = 'No file';
    body.innerHTML = '<div class="workspaceActiveEmpty">No active workspace file</div>';

    applyWorkspacePanelCollapsed(panel, 'active', isWorkspacePanelCollapsed('active'));

    return;
  }

  // ACT 4.2C-A — clear stale detail on file switch
  if (workspaceActiveDetail && workspaceActiveDetail.path !== active?.path) {
    workspaceActiveDetail = null;
  }

  const parsed = getWorkspaceParsedActiveFile();
  const kind = active.kind || parsed?.kind || '';
  const kindLabel = getWorkspaceKindLabel(kind);
  const icon = getWorkspaceKindIcon(kind);
  const displayName = parsed?.title || active.name || active.path || 'Untitled';

  badge.textContent = kindLabel;

  if (!parsed) {
    body.innerHTML = `
      <div class="workspaceActiveName">
        <span aria-hidden="true">${icon}</span>
        <span class="workspaceActiveNameText">${escapeHtml(displayName)}</span>
      </div>

      <div class="workspaceActiveMeta">
        Index not ready for this file
      </div>
    `;

    applyWorkspacePanelCollapsed(panel, 'active', isWorkspacePanelCollapsed('active'));

    return;
  }

  const tagHtml = (parsed.tags || [])
    .slice(0, 8)
    .map((tag) => {
      return `<span class=\"workspaceActiveTag\">#${escapeHtml(tag)}</span>`;
    })
    .join('');

  // ACT 4 Slice 2 — single projection call yields all six cards.
  const fk =
    globalThis.MME_FILE_KNOWLEDGE?.projectFileKnowledge(
      WORKSPACE_INDEX_STATE,
      active.path,
      String(md?.value ?? ''),
      displayName
    ) || {
      tasks: { backlog: [], open: [], ongoing: [], done: [] },
      links: {
        linksIn: { available: false, rows: [], relationships: [] },
        linksOut: { available: false, relationships: [] },
      },
    };

  const taskCounts = {
    backlog: (fk.tasks?.backlog || []).length,
    open: (fk.tasks?.open || []).length,
    ongoing: (fk.tasks?.ongoing || []).length,
    done: (fk.tasks?.done || []).length,
  };

  // ACT 4 Slice 2 — Links counts: null when unavailable (not a false zero).
  const linksInCount = fk.links?.linksIn?.available
    ? (fk.links.linksIn.rows || []).length
    : null;
  const linksOutCount = fk.links?.linksOut?.available
    ? (fk.links.linksOut.relationships || []).length
    : null;

  body.innerHTML = `
    <div class="workspaceActiveName">
      <span aria-hidden="true">${icon}</span>
      <span class="workspaceActiveNameText">${escapeHtml(displayName)}</span>
    </div>

    <div class="workspaceActiveMeta">
      ${escapeHtml(kindLabel)}${parsed.date ? ` · ${escapeHtml(parsed.date)}` : ''}
    </div>

    ${
      // ACT 4 — physical identity stays visible next to the saved H1 title, so
      // two Notes sharing an H1 remain distinguishable here too. The active
      // document itself is untouched: no unsaved live H1 is used.
      active.name || active.path
        ? `<div class="workspaceActiveMeta">${escapeHtml(active.path || active.name)}</div>`
        : ''
    }

    <div class="workspaceDocumentModeRegion">
      <div id="workspaceDocumentModeControl" class="workspaceActiveModeControl"></div>
      <span id="workspaceDocumentModeStatus" class="workspaceDocumentModeStatus">Editing</span>
      <span id="workspaceDocumentDirtyStatus" class="workspaceDocumentDirtyStatus" aria-live="polite" hidden>Unsaved</span>
    </div>

    <div id="workspaceActiveActions" class="workspaceActiveActions" hidden></div>

    ${
      tagHtml
        ? `<div class="workspaceActiveTags">${tagHtml}</div>`
        : '<div class="workspaceActiveMeta">No tags</div>'
    }

    <div class="workspaceActiveCards">
      ${taskCard('backlog', 'Backlog', taskCounts.backlog, workspaceActiveDetail?.mode === 'backlog' && workspaceActiveDetail?.path === active.path)}
      ${taskCard('todo', 'Open', taskCounts.open, workspaceActiveDetail?.mode === 'todo' && workspaceActiveDetail?.path === active.path)}
      ${taskCard('ongoing', 'Ongoing', taskCounts.ongoing, workspaceActiveDetail?.mode === 'ongoing' && workspaceActiveDetail?.path === active.path)}
      ${taskCard('done', 'Done', taskCounts.done, workspaceActiveDetail?.mode === 'done' && workspaceActiveDetail?.path === active.path)}
      ${linksCard('linksIn', 'Links In', linksInCount, fk.links?.linksIn?.available, workspaceActiveDetail?.mode === 'links-in' && workspaceActiveDetail?.path === active.path)}
      ${linksCard('linksOut', 'Links Out', linksOutCount, fk.links?.linksOut?.available, workspaceActiveDetail?.mode === 'links-out' && workspaceActiveDetail?.path === active.path)}
    </div>
    ${workspaceActiveDetail && workspaceActiveDetail.path === active.path ? `<div id="workspaceActiveDetail" class="workspaceActiveDetail">${renderWorkspaceActiveDetail(active, fk, displayName)}</div>` : ''}
  `;

  log?.(`Workspace Active: rendered path=${active?.path || '(none)'}`);

  // ACT 6 — the action row reflects the LIVE buffer flags, so a just-applied
  // (still unsaved) action is reflected immediately without touching the Index.
  renderWorkspaceActiveNoteActions();

  applyWorkspacePanelCollapsed(panel, 'active', isWorkspacePanelCollapsed('active'));

  // Wire the delegated card click handler exactly once (idempotent).
  wireWorkspaceActivePanelCards();

  // ACT 5B — document mode control (Edit / Read)
  renderWorkspaceDocumentModeControl();
  wireWorkspaceDocumentModeControl();
}

function wireWorkspaceActivePanel() {
  ensureWorkspaceActivePanel();
}

function renderWorkspaceDocumentModeControl() {
  const modeContainer = document.getElementById('workspaceDocumentModeControl');
  if (!modeContainer) return;

  const mode = getDocumentMode();

  modeContainer.setAttribute('data-document-mode', mode);

  modeContainer.innerHTML = `
    <button
      type="button"
      class="workspaceActiveModeBtn ${mode === 'edit' ? 'active' : ''}"
      data-mode="edit"
      aria-pressed="${mode === 'edit'}"
      title="Switch to Edit mode"
    >
      Edit
    </button>
    <button
      type="button"
      class="workspaceActiveModeBtn ${mode === 'read' ? 'active' : ''}"
      data-mode="read"
      aria-pressed="${mode === 'read'}"
      title="Switch to Read mode"
    >
      Read
    </button>
  `;

  renderWorkspaceDocumentStatus();
}

function renderWorkspaceDocumentStatus() {
  const status = document.getElementById('workspaceDocumentModeStatus');
  const dirtyStatus = document.getElementById('workspaceDocumentDirtyStatus');

  if (!status) return;

  status.textContent = getDocumentMode() === 'read' ? 'Reading' : 'Editing';

  if (dirtyStatus) {
    dirtyStatus.hidden = !dirty;
  }
}

function wireWorkspaceDocumentModeControl() {
  const modeContainer = document.getElementById('workspaceDocumentModeControl');
  if (!modeContainer) return;

  if (modeContainer.dataset.modeWired === 'true') return;

  modeContainer.addEventListener('click', async (e) => {
    const btn = e.target.closest('.workspaceActiveModeBtn');
    if (!btn) return;

    const mode = btn.dataset.mode;
    if (mode !== 'edit' && mode !== 'read') return;

    try {
      await applyDocumentMode(mode);
    } catch (err) {
      log?.(
        `Document mode switch failed: ${
          err?.message ||
          String(err || 'unknown error')
        }`
      );

      showToast?.(
        'Could not change document mode',
        'error',
        2200
      );
    }
  });

  modeContainer.dataset.modeWired = 'true';
}

function renderWorkspaceIndexSummary() {
  const panel = ensureWorkspaceIndexPanel();
  if (!panel) return;

  const summaryEl = panel.querySelector('#workspaceIndexSummary');
  const metricsEl = panel.querySelector('#workspaceIndexMetrics');
  const index = WORKSPACE_INDEX_STATE;

  if (!summaryEl || !metricsEl) {
    forceUpgradeWorkspacePanelMarkup('index');
    log?.('Workspace Index: render failed; summary elements missing');
    return;
  }

  if (!index?.ready) {
    summaryEl.textContent = WORKSPACE_STATE?.rootHandle ? 'Index building...' : 'No workspace open';
    metricsEl.innerHTML = '';

    const badge = document.getElementById('workspaceIndexBadge');
    if (badge) badge.textContent = 'Not ready';

    applyWorkspacePanelCollapsed(panel, 'index', isWorkspacePanelCollapsed('index'));
    return;
  }

  const activeTasks = getActiveWorkspaceTasks(index);
  const openTasks = activeTasks.filter((task) => !task.done).length;
  const doneTasks = activeTasks.filter((task) => task.done).length;
  const updatedAt = index.lastBuiltAt
    ? new Date(index.lastBuiltAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  /*
    Expanded Workspace Index should show ONLY one line:
    - keep #workspaceIndexUpdated
    - hide/clear #workspaceIndexSummary to avoid duplicate Updated row
  */
  summaryEl.innerHTML = '';

  const badge = document.getElementById('workspaceIndexBadge');
  if (badge) {
    // §4 presentation: the SAME two dynamic count owners, stacked into a
    // two-line count block so the title, the counts and the Refresh/Open
    // actions never fight for one crowded line. The badge stays inside the
    // panel-toggle button, so collapse delegation and the existing handlers
    // are untouched.
    // UI-B1: one short count (indexed files — like Notes and Knowledge show their item count) so the
    // title "Workspace Knowledge" is never cut off by its own badge; the open tasks move to the tooltip.
    badge.innerHTML = `<span class="workspaceIndexBadgeCount">${index.files.length}</span>`;
    badge.title = `${index.files.length} files \u00b7 ${openTasks} open ${openTasks === 1 ? 'task' : 'tasks'}`;
  }

  const updated = document.getElementById('workspaceIndexUpdated');
  if (updated) {
    updated.textContent = updatedAt ? `Updated ${updatedAt}` : '';
  }

  // ACT 2A — the Journals/Concepts metric rows belonged to the removed
  // authoritative buckets and are retired here (removes the ACT 1C
  // compatibility-view gate on this consumer). Only Notes metrics remain.
  const metrics = [
    { label: 'Files', value: index.files.length },
    { label: 'Notes', value: (index.byKind.notes || []).length },
    { label: 'Tags', value: index.tags.size },
    { label: 'Tasks', value: activeTasks.length },
    { label: 'Open', value: openTasks },
    { label: 'Done', value: doneTasks },
    { label: 'Links', value: index.links.size },
  ];

  metricsEl.innerHTML = metrics
    .map(
      (metric) => `
        <div class="workspaceActiveCard workspaceIndexMetricItem">
          <span class="workspaceActiveCardLabel">${escapeHtml(metric.label)}</span>
          <span class="workspaceActiveCardCount">${escapeHtml(String(metric.value))}</span>
        </div>
      `
    )
    .join('');

  applyWorkspacePanelCollapsed(panel, 'index', isWorkspacePanelCollapsed('index'));
}

function runWorkspaceSearch(query) {
  const normalized = normalizeWorkspaceSearchQuery(query);
  const input = document.getElementById('workspaceSearchInput');
  const resultsEl = document.getElementById('workspaceSearchResults');

  if (!input || !resultsEl) {
    log?.(`Workspace Search: run failed input=${Boolean(input)} results=${Boolean(resultsEl)}`);
    return;
  }

  if (!normalized || normalized.length < WORKSPACE_SEARCH_MIN_CHARS) {
    resultsEl.hidden = true;
    resultsEl.innerHTML = '';
    __workspaceSearchLastQuery = '';
    return;
  }

  // ACT 2A — candidates come from the saved Workspace Index (one record per
  // physical notes/ file). Matching stays filename/path substring, unchanged;
  // the saved H1 title is PRESENTATION ONLY (never matched, H1 never the
  // navigation key). Archived-note decision (fixture S13): archived Notes are
  // INCLUDED — excluding them now would silently hide files while ACT 2A adds
  // no Archive view; a later package may scope archived-note search there.
  // Staleness guard: the query cache is keyed on the Index build id, so a
  // rebuild invalidates a possibly stale rendered label set (fixture S12).
  const __searchBuildId = Number(WORKSPACE_INDEX_STATE?.lastBuiltAt || 0);
  if (normalized === __workspaceSearchLastQuery && input.dataset.searchBuildId === String(__searchBuildId)) {
    return;
  }

  __workspaceSearchLastQuery = normalized;
  input.dataset.searchBuildId = String(__searchBuildId);

  const candidates = [...(WORKSPACE_INDEX_STATE?.byKind?.notes || [])];

  const matches = candidates.filter((file) => {
    const name = String(file.name || '').toLowerCase();
    const path = String(file.path || '').toLowerCase();
    return name.includes(normalized) || path.includes(normalized);
  });

  if (!matches.length) {
    resultsEl.hidden = true;
    resultsEl.innerHTML = '';
    return;
  }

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
          </span>
        </button>
      `;
    })
    .join('');

  resultsEl.innerHTML = rows;
  resultsEl.hidden = false;
}

function normalizeWorkspaceSearchPath(value) {
  return String(value || '')
    .trim()
    .replace(/\\/g, '/')
    .replace(/^\\.?\//, '');
}

function findWorkspaceFileByPath(path, preferredKind = '') {
  const target = normalizeWorkspaceSearchPath(path);
  if (!target) return null;

  // ACT 2A — navigation resolves against the unified notes/ storage. The
  // Index records carry no handles, so WORKSPACE_STATE.files.notes (which
  // owns the physical handles) is the lookup source; consumers pass
  // kind 'notes' and the exact target path.
  const state = globalThis.WORKSPACE_STATE || {};
  const allFiles = [...(state.files?.notes || [])];
  const kind = normalizeWorkspaceKindForCompare(preferredKind || '');

  if (kind) {
    const byKind = allFiles.filter(
      (file) => normalizeWorkspaceKindForCompare(file.kind || '') === kind
    );

    const exactMatch = byKind.find((file) => normalizeWorkspaceSearchPath(file.path) === target);

    if (exactMatch) return exactMatch;
  }

  return allFiles.find((file) => normalizeWorkspaceSearchPath(file.path) === target) || null;
}

async function openWorkspaceSearchResultFile(path, preferredKind = '') {
  const fileRecord = findWorkspaceFileByPath(path, preferredKind);
  if (!fileRecord || !fileRecord.handle) {
    return null;
  }

  if (!globalThis.MME_APP?.confirmDiscardIfDirty?.()) {
    return null;
  }

  const file = await fileRecord.handle.getFile();
  const text = await file.text();

  globalThis.MME_APP.openTextDocument({
    text,
    fileName: file.name,
    fileHandle: fileRecord.handle,
    reason: 'workspace search result open',
  });

  WORKSPACE_STATE.activeFile = {
    // ACT 2A — unified kind; the journals fallback belonged to the removed buckets.
    kind: fileRecord.kind || 'notes',
    name: fileRecord.name,
    path: fileRecord.path,
    handle: fileRecord.handle,
  };

  globalThis.persistActiveWorkspaceFile?.();
  window.updateWorkspaceActiveFileHighlight?.();
  renderWorkspaceActivePanel?.();
  renderWorkspaceRelatedPanel?.();

  return fileRecord;
}

// ACT C1 — Report-aware duplicate-current no-op predicate.
// Previously the current-file no-op relied only on MME_NAVIGATION.sameLocation,
// which compares the remembered navigation-history location. That path match is
// NOT sufficient to conclude the requested file is already displayed: while a
// virtual or saved Report is active, the Editor shows the Report even when
// WORKSPACE_STATE.activeFile / navigation-history still reference the source
// path. A real physical open must occur so the existing Report guard and the
// identity-clear/physical-open cleanup can run.
//
// Returns true (no-op eligible) only when:
//   - the requested target is the same location as the remembered navigation
//     current (sameLocation passed in from the caller); AND
//   - no Report identity is active.
// Pure and side-effect free so it can be validated in isolation.
function isWorkspaceCurrentFileNoop({ reportActive, sameLocation }) {
  if (reportActive) return false;
  return Boolean(sameLocation);
}

async function openWorkspaceFile(file, kind = '', reason = 'workspace open file', options = {}) {
  if (!file || !file.handle) {
    throw new Error('Workspace file handle missing');
  }

  const historyMode = options.historyMode === 'restore' ? 'restore' : 'normal';

  const fileKind =
    typeof normalizeWorkspaceKindForCompare === 'function'
      ? normalizeWorkspaceKindForCompare(kind || file.kind || '')
      : String(kind || file.kind || '').trim();

  const fileName =
    file.name ||
    (typeof getWorkspaceFileNameFromPath === 'function'
      ? getWorkspaceFileNameFromPath(file.path)
      : String(file.path || '')
          .split('/')
          .pop());

  const filePath = file.path || `${fileKind}/${fileName}`;

  // ACT G2: One guard at the global openWorkspaceFile() boundary only.
  // If an unsaved virtual Report is active, require Save, Discard, or Cancel
  // before the physical target may replace it.
  const guard = await guardUnsavedReportBeforePhysicalOpen();
  if (!guard || guard.ok !== true) {
    log?.(
      `Report: G2 physical open blocked reason=${guard?.reason || 'unknown'} target=${filePath}`
    );
    return {
      ok: false,
      cancelled: guard?.cancelled === true,
      reason: guard?.reason || 'report-guard',
    };
  }

  // Normal mode: block competing opens during Back/Forward restore.
  if (historyMode === 'normal' && globalThis.MME_NAVIGATION?.isNavigationInProgress?.()) {
    globalThis.MME_APP?.showToast?.('Navigation in progress. Try again shortly.', 'warn', 2000);
    return null;
  }

  // Normal mode: duplicate-current preflight before file read and dirty prompt.
  if (historyMode === 'normal' && typeof globalThis.MME_NAVIGATION === 'object') {
    const current = globalThis.MME_NAVIGATION.getCurrent?.();
    const target = {
      type: 'workspace-file',
      path: filePath,
      kind: fileKind,
      name: fileName,
      source: reason,
    };

    if (isWorkspaceCurrentFileNoop({
      reportActive: canReconcileDrawioReport(),
      sameLocation: globalThis.MME_NAVIGATION.sameLocation?.(current, target),
    })) {
      log?.(`Workspace: noop — ${filePath} is already current`);
      // ACT 5C: navigation state alone is NOT a completed activation. The
      // caller gets an explicit result whose `ready` flag stays false so a
      // source-ready consumer never mistakes "already current" for a proven
      // freshly-activated buffer (the editor may still hold old/intermediate
      // Markdown when navigation and buffer have diverged).
      return Object.assign({}, file, { ok: true, ready: false, sourcePath: filePath, sourceKind: fileKind });
    }
  }

  const blob = await file.handle.getFile();
  const text = await blob.text();

  // No duplicate decision for a Report transition: guardUnsavedReportBeforePhysicalOpen
  // above already resolved Save / Discard / Cancel for an unsaved virtual Report and
  // returned action 'saved' or 'discarded'. Only run the generic dirty-document guard
  // when no Report decision was made (not-report), so the same transition never asks
  // the dirty question twice.
  if (
    (!guard ? true : guard.action === 'not-report') &&
    !globalThis.MME_APP?.confirmDiscardIfDirty?.()
  ) {
    return null;
  }

  // ACT B: Use the shared suppression helper (lexical counter) instead of globalThis.
  // ACT 5C source-ready: capture THIS document's activation completion. The
  // render() pipeline (transform -> assets -> mm.setData -> end) used to run
  // as a fire-and-forget IIFE, so `await openWorkspaceFile(...)` could resolve
  // while the editor was still activating — the batch then verified projectId
  // against not-yet-ready buffer state. The promise below is awaited just
  // before returning, with no timeout and no polling.
  let activation = null;
  runProgrammaticTextChange(() => {
    activation = openTextDocument({
      text,
      fileName,
      fileHandle: file.handle,
      lastModified: blob.lastModified || 0,
      reason,
    });
  });

  WORKSPACE_STATE.activeFile = {
    // ACT 2A — unified kind; the journals fallback belonged to the removed buckets.
    kind: fileKind || 'notes',
    name: fileName,
    path: filePath,
    handle: file.handle,
  };

  // ACT G: A successfully opened physical source is authoritative.
  // Clear any stale virtual Report identity so the Report panel does not
  // remain in "report-already-active" state after opening a Journal/Concept.
  if (__virtualReportSession && __virtualReportSession.kind === 'report') {
    __virtualReportSession = null;
    log?.('Report: identity cleared on physical source open');
    // ACT H3: discard any stale reconciliation session with it.
    try {
      globalThis.MME_DRAWIO_REPORT_PANEL?.resetSession?.('navigation');
    } catch {}
    // ACT H3: refresh the Report panel so the Draw.io button disables.
    try {
      globalThis.MME_REPORT_PANEL?.refresh?.();
    } catch {}
  }

  globalThis.persistActiveWorkspaceFile?.();
  window.updateWorkspaceActiveFileHighlight?.();
  renderWorkspaceActivePanel?.();
  renderWorkspaceRelatedPanel?.();
  renderWorkspaceTasksPanel?.();
  scheduleWorkspaceIndexRebuild?.('workspace file opened', { lastModified: blob.lastModified || 0 });

  log?.(`Workspace: opened ${filePath}`);

  // Record successful normal navigation after physical lifecycle completes.
  if (historyMode === 'normal' && typeof globalThis.MME_NAVIGATION === 'object') {
    globalThis.MME_NAVIGATION.recordSuccessfulNavigation({
      type: 'workspace-file',
      path: filePath,
      kind: fileKind,
      name: fileName,
      source: reason,
    });
  }

  // ACT 5C source-ready barrier: resolve ONLY after the accepted activation
  // sequence for this document completes (`<reason>: end`). render() catches
  // its own failures, so this await always settles — never a timeout.
  if (activation && typeof activation.then === 'function') {
    try {
      await activation;
    } catch (e) {
      log?.('Workspace: activation completion wait failed (render owns its errors)');
    }
  }

  // ACT 5B — if in Read mode, refresh the Read Surface for the newly activated document
  try {
    await synchronizeDocumentModeSurface();
  } catch (error) {
    log?.(
      `Document Read refresh failed: ${
        error?.message ||
        String(error || 'unknown error')
      }`
    );
  }

  // ACT 5C — reset editor state when a new physical document activates
  documentModeEditorState.anchor = null;
  documentModeEditorState.head = null;
  documentModeEditorState.scrollTop = 0;

  // Explicit source-open result for readiness-aware callers; the file
  // properties are preserved for every existing consumer.
  return Object.assign({}, file, { ok: true, ready: true, sourcePath: filePath, sourceKind: fileKind });
}

function wireWorkspaceSearch() {
  ensureWorkspaceSearchPanel();

  const input = document.getElementById('workspaceSearchInput');
  const resultsEl = document.getElementById('workspaceSearchResults');

  if (!input || !resultsEl) {
    log?.(`Workspace Search: not wired input=${Boolean(input)} results=${Boolean(resultsEl)}`);
    return;
  }

  if (input.__workspaceSearchBound) {
    log?.('Workspace Search: already wired');
    return;
  }

  input.addEventListener('input', () => {
    const query = input.value || '';

    clearTimeout(__workspaceSearchTimer);

    __workspaceSearchTimer = setTimeout(() => {
      renderWorkspaceFindFilesResults();
    }, 180);
  });

  input.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      input.value = '';
      clearTimeout(__workspaceSearchTimer);
      resultsEl.hidden = true;
      resultsEl.innerHTML = '';
      __workspaceSearchLastQuery = '';
      renderWorkspaceTagChips();
      renderWorkspaceFindFilesResults();
      updateWorkspaceTagsToggleVisibility();
      focusWorkspaceFindFilesSearch();
      log?.('Workspace Search: cleared');
    }
  });

  resultsEl.addEventListener('click', async (event) => {
    const btn = event.target?.closest?.('[data-workspace-search-result="1"]');

    if (!btn) return;

    event.preventDefault();
    event.stopPropagation();

    const path = btn.dataset.path || '';
    const kind = btn.dataset.kind || '';
    const file = findWorkspaceFileByPath(path, kind);

    if (!file) {
      showToast?.('Search result file not found', 'error', 2200);
      log?.(`Workspace Search: result file not found path=${path} kind=${kind}`);
      return;
    }

    log?.(`Workspace Search: opening result ${path} kind=${kind}`);

    if (typeof globalThis.openWorkspaceFile === 'function') {
      await globalThis.openWorkspaceFile(file);
      return;
    }

    const opened = await openWorkspaceSearchResultFile(path, kind);

    if (!opened) {
      showToast?.('Workspace open helper missing', 'error', 2200);
      log?.('Workspace Search: open helper missing');
    }
  });

  input.__workspaceSearchBound = true;

  setupWorkspacePanels();

  log?.('Workspace Search: wired');
}

function handleWorkspacePanelCollapseClick(event) {
  const btn = event.target?.closest?.('[data-workspace-panel-toggle]');

  if (!btn) return;

  event.preventDefault();
  event.stopPropagation();

  const panelId = btn.dataset.workspacePanelToggle || '';

  if (!panelId) return;

  toggleWorkspacePanel(panelId);
}

function wireWorkspacePanelCollapses() {
  const sidebar = document.getElementById('workspaceSidebar');

  if (!sidebar) {
    log?.('Workspace Panels: collapse wiring skipped; sidebar missing');
    return;
  }

  if (__workspacePanelCollapseOwner === sidebar) return;

  if (__workspacePanelCollapseOwner) {
    __workspacePanelCollapseOwner.removeEventListener('click', handleWorkspacePanelCollapseClick);
  }

  sidebar.addEventListener('click', handleWorkspacePanelCollapseClick);

  __workspacePanelCollapseOwner = sidebar;
  log?.('Workspace Panels: collapse delegation wired');
}
