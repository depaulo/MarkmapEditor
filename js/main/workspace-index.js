// @ts-nocheck
// Workspace index build, document scopes, sidebar resize, search helpers
// H3 — moved verbatim from js/main.js (function declarations only; no top-level code).
// Loaded by js/app/script-loader.js right before js/main.js; all names stay global.

// parseWorkspaceDocument moved to js/workspace/workspace-parser.js
// (exposed as window.WORKSPACE_PARSER.parseWorkspaceDocument)
async function readWorkspaceFileText(file) {
  if (!file?.handle) return '';

  const blob = await file.handle.getFile();
  return await blob.text();
}

async function buildWorkspaceIndex() {
  if (!WORKSPACE_STATE?.rootHandle) {
    WORKSPACE_INDEX_STATE.ready = false;
    WORKSPACE_INDEX_STATE.lastBuiltAt = 0;
    WORKSPACE_INDEX_STATE.files = [];
    WORKSPACE_INDEX_STATE.byPath = new Map();
    WORKSPACE_INDEX_STATE.byKind = {
      notes: [],
    };
    WORKSPACE_INDEX_STATE.tags = new Map();
    WORKSPACE_INDEX_STATE.tasks = [];
    WORKSPACE_INDEX_STATE.links = new Map();
    WORKSPACE_INDEX_STATE.projects = [];

    log?.('Workspace Index: skipped; workspace not open');
    return WORKSPACE_INDEX_STATE;
  }

  // ACT 1C — the single source of the saved Workspace Index is
  // WORKSPACE_STATE.files.notes (ACT 1B storage records). The array and its
  // records are only read: never mutated, never re-scanned, never sorted.
  const allFiles = [...(WORKSPACE_STATE.files?.notes || [])];

  // Transactional build: every fallible read/parse runs against local
  // structures only, so a failure mid-build can never corrupt the previously
  // published Index snapshot. Documented per-file policy: an unreadable or
  // malformed Note is skipped with its exact path logged, the remaining
  // records still index, and the file itself is never written.
  const parsedFiles = [];

  for (const file of allFiles) {
    try {
      const kind =
        typeof normalizeWorkspaceKindForCompare === 'function'
          ? normalizeWorkspaceKindForCompare(file.kind || '')
          : String(file.kind || '').trim();

      const name = file.name || '';
      const path = file.path || `${kind}/${name}`;
      const text = await readWorkspaceFileText(file);

      const parsed = parseWorkspaceDocument({
        kind,
        name,
        path,
        text,
      });

      parsedFiles.push(parsed);
    } catch (e) {
      log?.(`Workspace Index: failed parsing ${file.path || file.name}: ${e?.message || e}`);
    }
  }

  const byPath = new Map();
  const byKind = {
    notes: [],
  };
  const tags = new Map();
  const tasks = [];
  const links = new Map();
  const projects = [];

  for (const parsed of parsedFiles) {
    byPath.set(parsed.path, parsed);

    // One canonical bucket. The source array is notes/-only, so every parsed
    // record is a Note; no journals/concepts (or any second) bucket is ever
    // created by this builder.
    byKind.notes.push(parsed);

    for (const tag of parsed.tags) {
      if (!tags.has(tag)) tags.set(tag, []);
      tags.get(tag).push(parsed.path);
    }

    // Task ordering contract (source-proven, unchanged): tasks appear in
    // record order × in-file line order, with no re-sorting here.
    const ctx = globalThis.MME_TASK_CONTEXT?.compute(parsed.headings || [], parsed.tasks || []);
    for (const task of parsed.tasks) {
      tasks.push({
        ...task,
        filePath: parsed.path,
        fileName: parsed.name,
        fileKind: parsed.kind,
        context: ctx?.get(task.line) || { headings: [], parentTask: '', breadcrumb: '' },
      });
    }

    for (const concept of parsed.conceptLinks) {
      if (!links.has(concept)) links.set(concept, []);
      links.get(concept).push(parsed.path);
    }

    const parsedProjects = Array.isArray(parsed.projects) ? parsed.projects : [];
    for (const project of parsedProjects) {
      // Enrich source metadata when missing
      if (!project.sourcePath) project.sourcePath = parsed.path || '';
      if (!project.sourceKind) project.sourceKind = parsed.kind || '';
      if (!project.sourceName) project.sourceName = parsed.name || '';
      projects.push(project);
    }
  }

  // ACT 5B-2: ONE canonical Project comparator (MME_PROJECT_RECORD_UTILS).
  // It preserves the accepted Index order exactly and appends projectId as the
  // final stable tiebreaker. The Sidebar and the dedicated Projects route share
  // it, so they can no longer diverge.
  //
  // ACT 5B-1: each record also gets a stable key — projectId for managed
  // Projects, `legacy:<sourcePath>:<sourceLine>` for Projects that have not been
  // reconciled yet. The title is never used as identity and duplicate titles are
  // never merged.
  const __projectUtils = globalThis.MME_PROJECT_RECORD_UTILS;
  for (const project of projects) {
    if (__projectUtils) {
      project.recordKey = __projectUtils.projectRecordKey(project);
      project.managed = __projectUtils.isManagedProjectRecord(project);
    } else {
      project.recordKey = project.projectId
        ? project.projectId
        : `legacy:${project.sourcePath || ''}:${project.sourceLine || 0}`;
      project.managed = Boolean(project.projectId);
    }
  }

  if (__projectUtils && typeof __projectUtils.compareProjects === 'function') {
    projects.sort(__projectUtils.compareProjects);
  } else {
    // Fallback preserves the historical comparator if the utils module is absent.
    projects.sort(function (a, b) {
      const orderA = a.expectedOrder;
      const orderB = b.expectedOrder;
      const validA = orderA && orderA.valid === true;
      const validB = orderB && orderB.valid === true;
      if (validA && !validB) return -1;
      if (!validA && validB) return 1;
      if (validA && validB) {
        const canA = orderA.canonical || '';
        const canB = orderB.canonical || '';
        if (canA !== canB) return canA < canB ? -1 : 1;
      }
      const nameA = String(a.name || '').toLowerCase();
      const nameB = String(b.name || '').toLowerCase();
      if (nameA !== nameB) return nameA < nameB ? -1 : 1;
      const pathA = String(a.sourcePath || '');
      const pathB = String(b.sourcePath || '');
      if (pathA !== pathB) return pathA < pathB ? -1 : 1;
      return (a.sourceLine || 0) - (b.sourceLine || 0);
    });
  }

  // Single controlled assignment boundary: the snapshot is fully built
  // locally before any field becomes visible, `ready` flips only after every
  // field is assigned, and index-ready dispatches only after the snapshot is
  // complete — so a failed build leaves the previous Index untouched and a
  // successful build is never observed half-applied.
  WORKSPACE_INDEX_STATE.files = parsedFiles;
  WORKSPACE_INDEX_STATE.byPath = byPath;
  WORKSPACE_INDEX_STATE.byKind = byKind;
  WORKSPACE_INDEX_STATE.tags = tags;
  WORKSPACE_INDEX_STATE.tasks = tasks;
  WORKSPACE_INDEX_STATE.links = links;
  WORKSPACE_INDEX_STATE.projects = projects;
  WORKSPACE_INDEX_STATE.lastBuiltAt = Date.now();
  WORKSPACE_INDEX_STATE.ready = true;

  // Dispatch workspace index ready event for late modules (existing event
  // name and contract; exactly once per completed build, and only after the
  // snapshot above — no listener can observe a partial Index).
  try {
    window.dispatchEvent(
      new CustomEvent('mme-workspace-index-ready', {
        detail: {
          files: parsedFiles.length,
          tasks: tasks.length,
        },
      })
    );
  } catch {}

  renderWorkspaceIndexSummary();
  renderWorkspaceActivePanel?.();
  renderWorkspaceTasksPanel();
  renderWorkspaceTagsPanel?.();
  updateWorkspaceJournalSidebarTitlesFromIndex?.();
  renderWorkspaceJournalTimeline?.();
  // ACT 4 — the Knowledge projection refreshes from the same completed build.
  // Reached through globalThis so an extraction harness that does not declare
  // the identifier cannot fail the build with a ReferenceError.
  globalThis.renderWorkspaceKnowledgePanel?.();
  // ACT 6 — Archive shares the same saved snapshot.
  globalThis.renderWorkspaceArchivePanel?.();

  const openTasks = tasks.filter((task) => !task.done).length;
  const doneTasks = tasks.filter((task) => task.done).length;

  log?.(
    `Workspace Index: built files=${parsedFiles.length} notes=${
      byKind.notes.length
    } tags=${tags.size} tasks=${
      tasks.length
    } openTasks=${openTasks} doneTasks=${doneTasks} links=${links.size} projects=${projects.length}`
  );

  return WORKSPACE_INDEX_STATE;
}

function scheduleWorkspaceIndexRebuild(reason = 'scheduled', opts = {}) {
  // K2 skip rebuild on open: opening a note does not change files. Rebuild only
  // when the index is not ready, the file is not indexed, or it changed on disk
  // after the last build (edited outside the app).
  if (reason === 'workspace file opened') {
    const st = WORKSPACE_INDEX_STATE;
    const p = WORKSPACE_STATE?.activeFile?.path || '';
    const lm = Number(opts?.lastModified) || 0;
    if (st?.ready && p && st.byPath?.has?.(p) && lm && st.lastBuiltAt && lm <= st.lastBuiltAt) {
      log?.(`Workspace Index: rebuild skipped (${reason}; unchanged)`);
      return;
    }
  }
  clearTimeout(__workspaceIndexTimer);

  __workspaceIndexTimer = setTimeout(async () => {
    try {
      await buildWorkspaceIndex();
      renderWorkspaceActivePanel?.();
      renderWorkspaceTasksPanel?.();
      renderWorkspaceRelatedPanel?.();
      renderWorkspaceTagsPanel?.();
      renderWorkspaceJournalTimeline?.();
      // ACT 4 — Knowledge shares the same debounced refresh.
      globalThis.renderWorkspaceKnowledgePanel?.();
      // ACT 6 — Archive shares the same debounced refresh.
      globalThis.renderWorkspaceArchivePanel?.();
      log?.(`Workspace Index: rebuild complete (${reason})`);
    } catch (e) {
      log?.(`Workspace Index: rebuild failed (${reason}): ${e?.message || e}`);
    }
  }, 350);
}

function logWorkspaceIndexSummary() {
  const index = WORKSPACE_INDEX_STATE;

  if (!index.ready) {
    log?.('Workspace Index: not ready');
    return;
  }

  const openTasks = index.tasks.filter((task) => !task.done).length;
  const doneTasks = index.tasks.filter((task) => task.done).length;

  // ACT 2A — the ACT 1C compatibility-view gate on this logger is removed:
  // the journals/concepts fragments are retired with the buckets they
  // described. This logger now reports the canonical notes-only shape.
  log?.(
    `Workspace Index Summary: files=${index.files.length} notes=${
      (index.byKind?.notes || []).length
    } tags=${index.tags.size} tasks=${
      index.tasks.length
    } openTasks=${openTasks} doneTasks=${doneTasks} links=${index.links.size} projects=${index.projects.length}`
  );
}

// Parser context normalization. The shared parser takes {kind,name,path,text}.
// Current Document passes kind 'notes' because that is the parser's existing
// vocabulary, but membership is NEVER derived from it — belongsToWorkspace is
// computed separately, from the physical handle proof below.
function buildCurrentDocumentParserContext({ name, path, text }) {
  return {
    kind: 'notes',
    name: String(name || CURRENT_DOCUMENT_FALLBACK_NAME),
    path: String(path || ''),
    text: String(text || ''),
  };
}

// Handle-proofed Workspace membership for the currently active document.
//
//   workspaceAvailable — a valid Workspace root is open.
//   belongsToWorkspace — the active document is PROVEN to be one of that
//                        Workspace's physical files, by exact handle identity
//                        against WORKSPACE_STATE.activeFile AND against a
//                        current storage record in WORKSPACE_STATE.files.notes.
//   workspacePath      — the exact proven `notes/...` path, or null.
//
// When membership cannot be proven (no active physical handle, an external
// file, a rejected/absent Workspace) belongsToWorkspace is simply false, so a
// consumer never needs a third "unknown" state to stay safe.
function resolveCurrentDocumentWorkspaceMembership() {
  const state = globalThis.WORKSPACE_STATE || null;

  const workspaceAvailable = Boolean(state && state.rootHandle);
  const active = state?.activeFile || null;
  const currentHandle = typeof currentSaveHandle !== 'undefined' ? currentSaveHandle : null;

  const none = (reason) => ({
    workspaceAvailable,
    belongsToWorkspace: false,
    workspacePath: null,
    membershipReason: reason,
  });

  if (!workspaceAvailable) return none('no-workspace');
  if (!active || !active.handle) return none('no-active-workspace-record');
  if (!currentHandle) return none('no-writable-handle');

  // The proof: the document being edited is backed by the very same physical
  // handle the active Workspace record points at. An external standalone file
  // (including one with an identical basename or an identical H1) fails here.
  if (active.handle !== currentHandle) return none('handle-not-active-workspace-record');

  // Secondary confirmation against the canonical storage collection, so a
  // released or replaced record can never keep a stale identity alive.
  const records = Array.isArray(state.files?.notes) ? state.files.notes : [];
  const record = records.find((entry) => entry?.handle === active.handle);

  if (!record) return none('handle-not-in-storage-records');

  const workspacePath = String(record.path || active.path || '');

  if (!workspacePath) return none('no-proven-path');

  return {
    workspaceAvailable,
    belongsToWorkspace: true,
    workspacePath,
    membershipReason: 'proven-handle-match',
  };
}

// Report guards, read-only. ACT 3 must not change any Report lifecycle, so this
// only REPORTS the existing identity; it never creates, saves or clears one.
function describeCurrentDocumentReportState() {
  const session = typeof __virtualReportSession !== 'undefined' ? __virtualReportSession : null;

  const isReport = Boolean(session && session.kind === 'report');
  const virtual = isReport && session.virtual === true && session.saved === false;
  const saved = isReport && session.saved === true;

  return {
    isReport,
    isVirtualReport: virtual,
    isSavedReport: saved,
    reportKind: isReport ? 'report' : '',
    reportPath: isReport ? String(session.sourcePath || '') : '',
  };
}

// ACT 3 — Current Document scope.
//
// Calls the shared parser exactly once per request, against the live editor
// buffer. It never rebuilds the Index, never scans the Workspace, never reads a
// physical file and never persists anything.
function getCurrentDocumentScope() {
  const text = String((md && typeof md.value !== 'undefined' ? md.value : '') || '');
  const membership = resolveCurrentDocumentWorkspaceMembership();
  const report = describeCurrentDocumentReportState();
  const currentHandle = typeof currentSaveHandle !== 'undefined' ? currentSaveHandle : null;

  // A proven Workspace Note keeps its real name and path; a standalone document
  // keeps its own filename with a neutral (empty) Workspace path, so it can
  // never be mistaken for a Workspace Note.
  const physicalName = String((typeof currentFileName !== 'undefined' && currentFileName) || '') ||
    CURRENT_DOCUMENT_FALLBACK_NAME;

  const parserContext = buildCurrentDocumentParserContext({
    name: physicalName,
    path: membership.belongsToWorkspace ? membership.workspacePath : CURRENT_DOCUMENT_FALLBACK_PATH,
    text,
  });

  let parsed = null;
  let parseError = '';

  try {
    parsed = parseWorkspaceDocument(parserContext);
  } catch (e) {
    // A parse failure must never corrupt either scope: the live scope reports no
    // record, and the saved scope is left completely untouched.
    parseError = String(e?.message || e);
    log?.(`Current Document: parse failed — ${parseError}`);
  }

  return {
    scope: 'current-document',
    sourceFreshness: 'live',

    text,
    parsed,
    parseError,

    dirty: Boolean(typeof dirty !== 'undefined' ? dirty : false),
    hasWritableHandle: Boolean(currentHandle),
    handle: currentHandle,

    workspaceAvailable: membership.workspaceAvailable,
    belongsToWorkspace: membership.belongsToWorkspace,
    workspacePath: membership.workspacePath,
    membershipReason: membership.membershipReason,

    physicalName,

    // Report identity is reported separately, so a future metadata action can
    // exclude Reports from Note eligibility without merging the two states.
    documentCategory: report.isReport ? 'report' : 'document',
    isReport: report.isReport,
    isVirtualReport: report.isVirtualReport,
    isSavedReport: report.isSavedReport,
    reportPath: report.reportPath,
    // ACT 3 exposes this flag only; no metadata writer consumes it yet.
    noteMetadataEligible: report.isReport === false,
  };
}

// ACT 3 — Workspace scope. A pure projection of the published saved Index.
function getWorkspaceScope() {
  const index = WORKSPACE_INDEX_STATE;

  return {
    scope: 'workspace',
    sourceFreshness: 'saved',

    ready: Boolean(index.ready),
    files: index.files,
    tasks: index.tasks,
    tags: index.tags,
    links: index.links,
    projects: index.projects,
    byPath: index.byPath,
    byKind: index.byKind,
    lastBuiltAt: index.lastBuiltAt,
  };
}

// Minimal diagnostic used for validation: both scopes side by side, so the
// live/saved difference can be confirmed without opening any feature panel.
function logDocumentScopes() {
  const current = getCurrentDocumentScope();
  const workspace = getWorkspaceScope();

  log?.(
    `Scopes: current(live) title="${current.parsed?.title || ''}" tasks=${
      current.parsed?.tasks?.length || 0
    } dirty=${current.dirty} handle=${current.hasWritableHandle} inWorkspace=${
      current.belongsToWorkspace
    } path=${current.workspacePath || '(none)'} | workspace(saved) ready=${workspace.ready} files=${
      workspace.files.length
    } tasks=${workspace.tasks.length}`
  );

  return { current, workspace };
}

function ensureWorkspaceSidebarResizeHandle() {
  const sidebar = document.getElementById('workspaceSidebar');

  if (!sidebar) {
    log?.('Workspace: sidebar resize handle ensure failed; sidebar missing');
    return null;
  }

  let handle = document.getElementById('workspaceSidebarResizeHandle');

  if (!handle) {
    handle = document.createElement('div');
    handle.id = 'workspaceSidebarResizeHandle';
    handle.setAttribute('aria-hidden', 'true');
    // Resize handle belongs to the sidebar container itself, not the scrolling content.
    sidebar.appendChild(handle);

    log?.('Workspace: sidebar resize handle recreated');
  }

  return handle;
}

function getWorkspaceSidebarContentHost() {
  const sidebar = document.getElementById('workspaceSidebar');
  if (!sidebar) return null;

  // Navigation History V1: if the persistent scroller is present, panels belong there.
  const scroller = sidebar.querySelector(':scope > .workspaceNavScroller');
  return scroller || sidebar;
}

function wireWorkspaceSidebarResize() {
  const sidebar = document.getElementById('workspaceSidebar');
  const handle = ensureWorkspaceSidebarResizeHandle();

  if (!sidebar || !handle) {
    log?.(
      `Workspace: sidebar resize not wired sidebar=${Boolean(sidebar)} handle=${Boolean(handle)}`
    );
    return;
  }

  if (handle.__workspaceSidebarResizeBound) {
    log?.('Workspace: sidebar resize already wired');
    return;
  }

  let startX = 0;
  let startWidth = 0;
  let dragging = false;

  function isSidebarCollapsed() {
    return document.documentElement.classList.contains('journal-sidebar-collapsed');
  }

  function onPointerMove(event) {
    if (!dragging) return;

    event.preventDefault();

    const delta = event.clientX - startX;
    const nextWidth = clampWorkspaceSidebarWidth(startWidth + delta);

    if (DEBUG_WORKSPACE_RESIZE) {
      log?.(`Workspace: sidebar width live ${nextWidth}px`);
    }

    applyWorkspaceSidebarWidth(nextWidth);
  }

  function onPointerUp(event) {
    if (!dragging) return;

    event.preventDefault();

    dragging = false;

    document.removeEventListener('pointermove', onPointerMove, true);
    document.removeEventListener('pointerup', onPointerUp, true);
    document.body.classList.remove('workspace-sidebar-resizing');

    const rect = sidebar.getBoundingClientRect();
    const finalWidth = clampWorkspaceSidebarWidth(rect.width);

    storeWorkspaceSidebarWidth(finalWidth);
    applyWorkspaceSidebarWidth(finalWidth);

    log?.(`Workspace: sidebar resize end ${finalWidth}px`);
  }

  handle.addEventListener(
    'pointerdown',
    (event) => {
      if (isSidebarCollapsed()) {
        log?.('Workspace: sidebar resize ignored while collapsed');
        return;
      }

      event.preventDefault();
      event.stopPropagation();

      const rect = sidebar.getBoundingClientRect();

      startX = event.clientX;
      startWidth = rect.width;
      dragging = true;

      document.body.classList.add('workspace-sidebar-resizing');

      document.addEventListener('pointermove', onPointerMove, true);
      document.addEventListener('pointerup', onPointerUp, true);

      try {
        handle.setPointerCapture?.(event.pointerId);
      } catch {}

      log?.(`Workspace: sidebar resize start ${Math.round(startWidth)}px`);
    },
    true
  );

  handle.__workspaceSidebarResizeBound = true;
  log?.('Workspace: sidebar resize wired');
}

function normalizeWorkspaceSearchQuery(value) {
  return String(value || '')
    .trim()
    .toLowerCase();
}

function getWorkspaceSearchIcon(kind) {
  const normalized =
    typeof normalizeWorkspaceKindForCompare === 'function'
      ? normalizeWorkspaceKindForCompare(kind)
      : String(kind || '').trim();

  // ACT 2A — unified Notes presentation. Legacy journal/concept branches are
  // retained only as a harmless display fallback for stale records; they are
  // not lookup groups and no authoritative journals/concepts array exists.
  if (normalized === 'notes') return '📄';
  if (normalized === 'journals') return '📝';
  if (normalized === 'concepts') return '🧠';

  return '📄';
}

function getWorkspaceSearchKindLabel(kind) {
  const normalized =
    typeof normalizeWorkspaceKindForCompare === 'function'
      ? normalizeWorkspaceKindForCompare(kind)
      : String(kind || '').trim();

  // ACT 2A — see getWorkspaceSearchIcon: 'Note' is the canonical label.
  if (normalized === 'notes') return 'Note';
  if (normalized === 'journals') return 'Journal';
  if (normalized === 'concepts') return 'Concept';

  return 'File';
}
