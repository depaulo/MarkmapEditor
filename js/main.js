// @ts-nocheck
// Legacy browser runtime extracted from index.html.
// TypeScript checking is intentionally disabled for this file during the refactor.
// Use node --check and browser testing for validation until this file is split into typed modules.
// ================================
// Shiki HTML syntax highlighting
// Uses dynamic ESM import instead of global window.shiki
// ================================

let __shikiHighlighterPromise = null;


// ============================================================
// APP SCRIPT (classic <script>)
// ============================================================

// --- Dark Mode Toggle / Theme API ---
(function () {
  const html = document.documentElement;
  const STORAGE_KEY = 'markmap:darkMode';

  function applyDarkMode(enabled, persist = true) {
    html.classList.toggle('dark', enabled);

    // Persist only on explicit user toggles; boot-time system-follow
    // (prefers-color-scheme) must not write a stored preference.
    if (persist) {
      try {
        localStorage.setItem(STORAGE_KEY, enabled ? '1' : '0');
      } catch {}
    }
  }

  async function refreshHtmlForTheme() {
    try {
      const htmlPaneEl = document.getElementById('htmlPane');
      const mdEl = document.getElementById('md');

      if (
        htmlPaneEl &&
        mdEl &&
        htmlPaneEl.style.display === 'block' &&
        typeof renderHtmlWithShiki === 'function'
      ) {
        htmlPaneEl.innerHTML = await renderHtmlWithShiki(mdEl.value);
        mmeDecorateRendered(htmlPaneEl, mdEl.value);

        if (typeof buildHtmlHeadingIndex === 'function') {
          buildHtmlHeadingIndex();
        }

        if (typeof syncHtmlScrollToEditor === 'function') {
          syncHtmlScrollToEditor('dark mode html refresh');
        }

        if (typeof log === 'function') {
          log('Dark mode: HTML pane refreshed only');
        }
      }

      if (typeof syncToolbarHeight === 'function') {
        syncToolbarHeight();
      }
    } catch (e) {
      try {
        console.error('Dark mode HTML refresh failed:', e);
      } catch {}
    }
  }

  window.setDarkMode = async function setDarkMode(enabled) {
    applyDarkMode(!!enabled);
    window.__cmSetThemeMode?.(!!enabled);
    await refreshHtmlForTheme();
  };

  window.toggleDarkMode = async function toggleDarkMode() {
    const enabled = !html.classList.contains('dark');
    await window.setDarkMode(enabled);
  };

  window.isDarkMode = function isDarkMode() {
    return html.classList.contains('dark');
  };

  const saved = localStorage.getItem(STORAGE_KEY);
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const initial = saved === '1' || (saved === null && prefersDark);

  // Boot follows the system theme without persisting (ACT V1: only
  // explicit user toggles are stored).
  applyDarkMode(initial, false);

  // Global top-toolbar Dark/Light control binding. This is the single global
  // theme control in the top toolbar (reuses the established global theme API).
  const themeBtn = document.getElementById('btnDarkMode');
  if (themeBtn && !themeBtn.__bound) {
    if (typeof updateGlobalThemeButton === 'function') {
      updateGlobalThemeButton();
    }

    themeBtn.addEventListener('click', async () => {
      await window.toggleDarkMode();
      if (typeof updateGlobalThemeButton === 'function') {
        updateGlobalThemeButton();
      }
    });

    themeBtn.__bound = true;
  }
})();

// ================================
// Release 38 — Debug + logs
// ================================
const logs = document.getElementById('logs');
const logBox = document.getElementById('log');
const saveStatus = document.getElementById('saveStatus');
const mapPane = document.getElementById('mapPane');

// PWA diagnostics flag.
// Set to false after debugging is finished.
const PWA_DEBUG_LOGS = false;

// Expose for js/pwa/diagnostics.js
globalThis.log = log;
globalThis.pwaDebugLog = pwaDebugLog;


const WORKSPACE_SIDEBAR_WIDTH_STORAGE_KEY = 'markmap:workspace:sidebarWidth';
const WORKSPACE_SIDEBAR_WIDTH_DEFAULT = 280;
const WORKSPACE_SIDEBAR_WIDTH_MIN = 220;
const WORKSPACE_SIDEBAR_WIDTH_MAX = 420;
const DEBUG_WORKSPACE_RESIZE = false;


const WORKSPACE_INDEX_STATE = {
  ready: false,
  lastBuiltAt: 0,
  files: [],
  byPath: new Map(),
  // ACT 1C: one canonical bucket. Knowledge/Pinned/Archived are classification
  // FIELDS on Note records (workspace-parser.js), never buckets here, and no
  // journals/concepts/knowledge/pinned/archived bucket is authoritative.
  byKind: {
    notes: [],
  },
  tags: new Map(),
  tasks: [],
  links: new Map(),
  projects: [],
};

try {
  window.WORKSPACE_INDEX_STATE = WORKSPACE_INDEX_STATE;
  globalThis.WORKSPACE_INDEX_STATE = WORKSPACE_INDEX_STATE;
} catch {}


// ---- Dormant Task metadata parser validator (ACT B) ----
// Does not run during normal application startup.
// To execute, open browser console and call: window.__validateTaskMetadataParser()
if (typeof window !== 'undefined') {
  try {
    window.__validateTaskMetadataParser = function validateTaskMetadataParser() {
      const cases = [
        {
          label: 'Open without metadata',
          line: '- [ ] Update quotation',
          expected: {
            done: false,
            text: 'Update quotation',
            metadata: {},
            completedDate: null,
            priority: null,
            owner: null,
            dueDate: null,
          },
        },
        {
          label: 'Completed without metadata',
          line: '- [x] Historical task',
          expected: {
            done: true,
            text: 'Historical task',
            metadata: {},
            completedDate: null,
            priority: null,
            owner: null,
            dueDate: null,
          },
        },
        {
          label: 'Valid completed date',
          line: '- [x] Update quotation <!-- mme-task: completed=2026-08-05 -->',
          expected: {
            done: true,
            text: 'Update quotation',
            metadata: { completed: '2026-08-05' },
            completedDate: '2026-08-05',
            priority: null,
            owner: null,
            dueDate: null,
          },
        },
        {
          label: 'Invalid completed date',
          line: '- [x] Bad <!-- mme-task: completed=2026-02-30 -->',
          expected: {
            done: true,
            text: 'Bad',
            metadata: { completed: '2026-02-30' },
            completedDate: null,
          },
        },
        {
          label: 'Impossible date',
          line: '- [x] Bad <!-- mme-task: completed=26-08-05 -->',
          expected: {
            done: true,
            text: 'Bad',
            metadata: { completed: '26-08-05' },
            completedDate: null,
          },
        },
        {
          label: 'Valid due date',
          line: '- [ ] Task <!-- mme-task: due=2026-08-10 -->',
          expected: {
            done: false,
            text: 'Task',
            metadata: { due: '2026-08-10' },
            completedDate: null,
            dueDate: '2026-08-10',
          },
        },
        {
          label: 'Invalid due date',
          line: '- [ ] Task <!-- mme-task: due=2026-13-01 -->',
          expected: {
            done: false,
            text: 'Task',
            metadata: { due: '2026-13-01' },
            completedDate: null,
            dueDate: null,
          },
        },
        {
          label: 'Priority (canonical: unrecognized metadata -> null, raw preserved)',
          line: '- [ ] Task <!-- mme-task: priority=high -->',
          expected: { done: false, text: 'Task', metadata: { priority: 'high' }, priority: null },
        },
        {
          label: 'Owner',
          line: '- [ ] Task <!-- mme-task: owner=Adelson -->',
          expected: { done: false, text: 'Task', metadata: { owner: 'Adelson' }, owner: 'Adelson' },
        },
        {
          label: 'Multiple fields',
          line: '- [x] Task <!-- mme-task: completed=2026-08-05; priority=high; owner=Adelson; due=2026-08-10 -->',
          expected: {
            done: true,
            text: 'Task',
            metadata: {
              completed: '2026-08-05',
              priority: 'high',
              owner: 'Adelson',
              due: '2026-08-10',
            },
            completedDate: '2026-08-05',
            priority: null,
            owner: 'Adelson',
            dueDate: '2026-08-10',
          },
        },
        {
          label: 'Unknown field preserved',
          line: '- [x] Task <!-- mme-task: completed=2026-08-05; unknown=value -->',
          expected: {
            metadata: { completed: '2026-08-05', unknown: 'value' },
            completedDate: '2026-08-05',
          },
        },
        {
          label: 'Duplicate key last wins',
          line: '- [x] Task <!-- mme-task: completed=2026-08-05; completed=2026-08-06 -->',
          expected: { metadata: { completed: '2026-08-06' }, completedDate: '2026-08-06' },
        },
        {
          label: 'Metadata removed from text',
          line: '- [x] Update quotation <!-- mme-task: completed=2026-08-05; owner=Adelson -->',
          expected: { text: 'Update quotation' },
        },
        {
          label: 'Raw line preserved',
          line: '- [x] Task <!-- mme-task: completed=2026-08-05 -->',
          expected: { raw: '- [x] Task <!-- mme-task: completed=2026-08-05 -->' },
        },
        {
          label: 'Unrelated HTML comment not parsed',
          line: '- [ ] Task <!-- some-other: value -->',
          expected: { metadata: {}, text: 'Task <!-- some-other: value -->' },
        },
        {
          label: 'Spacing tolerance',
          line: '- [x] Task <!-- mme-task: completed = 2026-08-05; owner = Adelson -->',
          expected: {
            metadata: { completed: '2026-08-05', owner: 'Adelson' },
            completedDate: '2026-08-05',
            owner: 'Adelson',
          },
        },
        {
          label: 'Duplicate task text lines separate',
          line: '- [ ] Task\n- [ ] Task',
          expected: { count: 2 },
        },
      ];

      const results = [];
      let passCount = 0;
      let failCount = 0;

      for (const c of cases) {
        if (c.label === 'Duplicate task text lines separate') {
          const parsed = parseMarkdownTasks(c.line);
          const ok = parsed.length === 2;
          results.push({ label: c.label, pass: ok, actual: parsed.length, expected: 2 });
          if (ok) passCount++;
          else failCount++;
          continue;
        }

        const parsed = parseMarkdownTasks(c.line);
        const task = parsed[0];
        if (!task) {
          results.push({
            label: c.label,
            pass: false,
            actual: 'no task parsed',
            expected: c.expected,
          });
          failCount++;
          continue;
        }

        let ok = true;
        for (const key of Object.keys(c.expected)) {
          if (key === 'count') continue;
          const actual = task[key];
          const expected = c.expected[key];
          if (JSON.stringify(actual) !== JSON.stringify(expected)) {
            ok = false;
            break;
          }
        }
        results.push({ label: c.label, pass: ok, actual: task, expected: c.expected });
        if (ok) passCount++;
        else failCount++;
      }

      return {
        ok: failCount === 0,
        total: results.length,
        passed: passCount,
        failed: failCount,
        results,
      };
    };
  } catch {}
}


let __workspaceIndexTimer = null;


// ============================================================
// ACT 3 — Current Document / Workspace SCOPE contract
// ============================================================
//
// Markdown stays canonical, the simple Editor stays first-class, a standalone
// file works without a Workspace, and Workspace is optional aggregation. This
// block adds NO parser, NO second Index and NO second document store. It only
// makes the two existing read sources explicit and separately named:
//
//   1. Current Document scope — ONE parse of the live editor buffer
//      (md.value) through the existing shared parser (parseWorkspaceDocument,
//      the same owner the saved Index uses). It is computed on request, is
//      never persisted, and never mutates WORKSPACE_STATE or
//      WORKSPACE_INDEX_STATE.
//
//   2. Workspace scope — a projection of the already-published
//      WORKSPACE_INDEX_STATE, i.e. SAVED physical-file snapshots only.
//
// The two scopes deliberately share no ambiguous field name:
// `sourceFreshness: 'live'` vs `'saved'` states which source a record came
// from. Unsaved editor changes therefore live ONLY in the live scope; the
// saved scope catches up exclusively through the existing physical-Save path,
// which remains the only thing that rebuilds the Index.
//
// Membership is proven, never guessed. `belongsToWorkspace` is true only when
// the current writable handle IS the handle of the active physical Workspace
// record. It is never inferred from filename equality, basename equality, H1
// equality, the mere presence of a Workspace root, or a previous activeFile
// left over from before an external Save As.

// Neutral identity for a document that has no physical file yet (a brand-new
// unsaved document). It must never look like a Workspace path, or a scope
// consumer could mistake a standalone document for a Workspace Note.
const CURRENT_DOCUMENT_FALLBACK_NAME = 'untitled.md';
const CURRENT_DOCUMENT_FALLBACK_PATH = '';


try {
  window.getCurrentDocumentScope = getCurrentDocumentScope;
  window.getWorkspaceScope = getWorkspaceScope;
  window.logDocumentScopes = logDocumentScopes;
  globalThis.getCurrentDocumentScope = getCurrentDocumentScope;
  globalThis.getWorkspaceScope = getWorkspaceScope;
  globalThis.logDocumentScopes = logDocumentScopes;
} catch {}

try {
  window.buildWorkspaceIndex = buildWorkspaceIndex;
  window.scheduleWorkspaceIndexRebuild = scheduleWorkspaceIndexRebuild;
  window.logWorkspaceIndexSummary = logWorkspaceIndexSummary;
  globalThis.buildWorkspaceIndex = buildWorkspaceIndex;
  globalThis.scheduleWorkspaceIndexRebuild = scheduleWorkspaceIndexRebuild;
  globalThis.logWorkspaceIndexSummary = logWorkspaceIndexSummary;

  // Workspace Panels debug helper exposure
  window.wireWorkspacePanelCollapseControls = wireWorkspacePanelCollapses;
} catch {}


const WORKSPACE_SEARCH_MIN_CHARS = 2;
let __workspaceSearchTimer = null;
let __workspaceSearchLastQuery = '';


const WORKSPACE_PANEL_COLLAPSE_STORAGE_KEY = 'markmap:workspace:panelCollapsed';

const WORKSPACE_PANEL_DEFAULT_COLLAPSED = {
  active: false,
  index: true,
  related: false,
  tasks: false,
  tags: true,
  journals: true,
  concepts: true,
  // ACT 6: the Archive panel persists under its own key, exactly like every
  // other collapsible Workspace panel. Without this entry the persisted payload
  // for "archive" would be dropped on read and the panel could never restore a
  // collapsed state across a reopen.
  archive: true,
  projects: false,
  report: true,
};

// ACT 4 Slice 2 — Links detail panel mode: 'in' shows incoming references
// (Links In), 'out' shows outgoing references (Links Out). Shared by the
// Links In and Links Out cards via the existing workspaceRelatedPanel owner.
let workspaceLinksMode = 'in';
let documentMode = 'edit'; // 'edit' or 'read'

// Session-local preference: remembers the user's expanded/collapsed choice for the
// editor overlay within the current page session. Defaults to collapsed when no
// previous choice exists (e.g. new page session).
let workspaceEditorOverlayExpanded = false;

// Module-local reference to the canonical overlay state owner (setOpen).
// Set by the overlay IIFE during initialization.
let setEditorOverlayOpen = null;


// ACT 5C — Document editor presentation state (selection + scroll only).
const documentModeEditorState = {
  anchor: null,
  head: null,
  scrollTop: 0,
};


// ACT 5C — serialized mode transitions. The last accepted command wins or the
// current transition completes before the next begins; no timers or arbitrary
// delays. One in-flight transition Promise is the single transition guard.
let documentModeTransitionChain = Promise.resolve();


globalThis.synchronizeDocumentModeSurface = synchronizeDocumentModeSurface;

let workspaceActiveDetail = null;


let __workspaceActiveTag = '';
const workspaceSelectedTags = new Set();
let workspaceTagsExpanded = false;


normalizeWorkspaceSidebarTail();


// ACT A: Post-readiness finalization listener.
// Fires when buildWorkspaceIndex() completes and dispatches mme-workspace-index-ready.
// This is the canonical re-entry point that ensures panels are wired after reload.
// Guard against duplicate listener registration.
if (!window.__mmeWorkspaceIndexReadyFinalizerBound) {
  window.addEventListener('mme-workspace-index-ready', () => {
    try {
      finalizeWorkspaceSidebar();
    } catch (e) {
      log?.(`Workspace: index-ready finalizer failed: ${e?.message || e}`);
    }
  });
  window.__mmeWorkspaceIndexReadyFinalizerBound = true;
}

// ACT F: late-load Report module signal. Ensures the panel once after the
// module files load (they are appended after main.js in script-loader).
if (!window.__mmeReportPanelReadyFinalizerBound) {
  window.addEventListener('mme-report-panel-ready', () => {
    try {
      globalThis.MME_REPORT_PANEL?.ensure?.({
        getWorkspaceIndexState: () => WORKSPACE_INDEX_STATE,
        onPreparedReport: openVirtualReport,
        canGenerateReport,
        canReconcileDrawioReport,
      });
      log?.('Report: panel ready-signal handled');
    } catch (e) {
      log?.(`Report: ready-signal handling failed: ${e?.message || e}`);
    }
  });
  window.__mmeReportPanelReadyFinalizerBound = true;
}


try {
  window.openWorkspaceFile = openWorkspaceFile;
  globalThis.openWorkspaceFile = openWorkspaceFile;
} catch {}

try {
  globalThis.findWorkspaceFileByPath = findWorkspaceFileByPath;
} catch {}

// ACT G2B: Expose the auxiliary document-switch guard and helpers so
// workspace-controller.js (loaded as a module after main.js) can reuse them.
try {
  globalThis.guardUnsavedReportBeforeDocumentSwitch =
    guardUnsavedReportBeforeDocumentSwitch;
  globalThis.isUnsavedReportActive = isUnsavedReportActive;
  globalThis.clearReportIdentityAfterTransition = clearReportIdentityAfterTransition;
} catch {}


let __workspacePanelCollapseOwner = null;


// ACT H3: Draw.io reconciliation availability. True only while a Report
// document is active (virtual unsaved, saved, or reopened saved Report).
// Independent of canGenerateReport() — the two have opposite availability rules.
let __lastCanReconcileLog = null;


// ACT H3: Late-load signal for the Draw.io Report panel module.
if (!window.__mmeDrawioReportPanelReadyBound) {
  window.addEventListener('mme-drawio-report-panel-ready', () => {
    try {
      configureDrawioReportPanel();
      log?.('DrawioReport: panel ready-signal handled');
    } catch (e) {
      log?.(`DrawioReport: ready-signal handling failed: ${e?.message || e}`);
    }
  });
  window.__mmeDrawioReportPanelReadyBound = true;
}


globalThis.MME_APP = {
  isDirty: () => dirty,
  confirmDiscardIfDirty,
  resolveBeforeApplicationReload,
  openTextDocument,
  setWritableHandleForCurrentFile,
  showToast,
  log,
  // ACT B: Expose the programmatic text suppression helper for mode-session.js.
  runProgrammaticTextChange,

  // Runtime bridge for mode-session capture/restore.
  // Returns clone-safe fields only. saveHandle is a FileSystemHandle
  // and must NOT be placed in Host snapshots or localStorage.
  getCurrentDocumentRuntimeState() {
    return {
      dirty,
      fileName: currentFileName || '',
      saveHandle: currentSaveHandle || null,
      fileLastSeenModified,
      externalStale,
      externalStaleModified,
      hotReloadEnabled: Boolean(hotEnabledEl?.checked),
    };
  },

  applyCurrentDocumentRuntimeState(state) {
    if (!state || typeof state !== 'object') return;

    if (typeof state.fileName === 'string') {
      currentFileName = state.fileName || 'markmap.md';
    }

    if (typeof state.saveHandle !== 'undefined') {
      currentSaveHandle = state.saveHandle || null;
    }

    if (typeof state.fileLastSeenModified === 'number') {
      fileLastSeenModified = state.fileLastSeenModified;
    }

    if (typeof state.externalStale === 'boolean') {
      externalStale = state.externalStale;
    }

    if (typeof state.externalStaleModified === 'number') {
      externalStaleModified = state.externalStaleModified;
    }

    if (typeof state.dirty === 'boolean') {
      dirty = state.dirty;
    }

    // Invalidate any in-flight prime/poll/post-save work captured before this
    // restore so it cannot mutate the restored document state.
    externalHandleGeneration += 1;

    // Update status/title once.
    setStatus(modeLabel());
    updateDocumentTitle();
  },

  // ACT D: Expose document editor mode so mode-session can bridge presentation
  // across the React wrapper when a document is suspended/reactivated.
  getDocumentMode,

  applyDocumentMode,
};


try {
  window.resetServiceWorkerAndCaches = resetServiceWorkerAndCaches;
  globalThis.resetServiceWorkerAndCaches = resetServiceWorkerAndCaches;
} catch {}

wireLogsPanelControls();


// ============================================================
// ACT 6 — Note metadata writer (the single managed writer)
// ============================================================
//
// ONE pure, narrowly owned patcher. It is the only place in the application
// that may change a managed frontmatter key, and it changes nothing else:
// unknown keys, unrelated lines, comments, key order and the Markdown body
// outside the frontmatter boundary are preserved byte-for-byte.
//
// Managed keys (classification only):
//   knowledge, pinned, archived
// Date is NOT managed here: date writing belongs to creation and to a future
// date-editing action, so this writer can never silently re-date a Note.
//
// The patcher is pure — it takes text and returns text. It performs NO I/O and
// has no knowledge of files, handles, the Workspace or the Index. The caller
// decides what to do with the result, and the user still decides when to Save.

const NOTE_METADATA_MANAGED_KEYS = ['knowledge', 'pinned', 'archived'];

const NOTE_FRONTMATTER_OPEN = /^\uFEFF?---[ \t]*\r?\n/;


try {
  globalThis.patchNoteMetadata = patchNoteMetadata;
  globalThis.readNoteMetadataFlags = readNoteMetadataFlags;
  globalThis.NOTE_METADATA_MANAGED_KEYS = NOTE_METADATA_MANAGED_KEYS;
  window.patchNoteMetadata = patchNoteMetadata;
  window.readNoteMetadataFlags = readNoteMetadataFlags;
} catch {}

// ACT 6 — Active-Note metadata actions.
//
// These actions exist ONLY for the active Workspace Note. They patch the LIVE
// editor buffer and mark it dirty; they never call Save, never write an
// inactive file, and never move, rename or remove anything. The physical Save
// stays entirely user-controlled, and the Workspace Index stays the saved-state
// authority: a metadata change is visible in the Sidebar only after that Save
// and the Index rebuild it triggers.

const NOTE_ACTION_UNAVAILABLE_MESSAGES = {
  'no-active-note': 'Open a note first.',
  'not-a-workspace-note': 'This action works on a note inside the workspace.',
  'report-active': 'Reports cannot be classified. Open a note first.',
};


try {
  globalThis.describeNoteActionTarget = describeNoteActionTarget;
  globalThis.applyActiveNoteMetadata = applyActiveNoteMetadata;
  globalThis.pinActiveNote = pinActiveNote;
  globalThis.unpinActiveNote = unpinActiveNote;
  globalThis.addActiveNoteToKnowledge = addActiveNoteToKnowledge;
  globalThis.removeActiveNoteFromKnowledge = removeActiveNoteFromKnowledge;
  globalThis.archiveActiveNote = archiveActiveNote;
  globalThis.restoreActiveNote = restoreActiveNote;
} catch {}


// ============================================================
// ACT 4 — derived Notes / Knowledge Sidebar view model
// ============================================================
//
// ONE pure derived projection, computed on demand from the SAVED Index
// (WORKSPACE_INDEX_STATE). It is a local value, never stored: nothing is added
// to WORKSPACE_INDEX_STATE, no new authoritative Notes/Knowledge array exists,
// and the Note records themselves are never mutated.
//
// It reads only metadata the ACT 1C parser already produces (title, date,
// knowledge, pinned, archived) and performs NO file access, NO write and NO
// Workspace scan.

// A Note date is the saved contract: valid YYYY-MM-DD frontmatter, otherwise an
// exactly dated filename, otherwise ''. The Sidebar never invents a date.
const WORKSPACE_NOTE_DATE_SHAPE = /^\d{4}-\d{2}-\d{2}$/;
const WORKSPACE_DATED_NOTE_FILENAME = /(\d{4}-\d{2}-\d{2})\.md$/i;


// ================================
// PART E — Export helper
// ================================

try {
  window.renderWorkspaceJournalTimeline = renderWorkspaceJournalTimeline;
  globalThis.renderWorkspaceJournalTimeline = renderWorkspaceJournalTimeline;
  // ACT 4 — the Notes and Knowledge projections are exposed under their real
  // names. renderWorkspaceJournalTimeline is kept as the retained alias.
  window.renderWorkspaceNotesPanel = renderWorkspaceNotesPanel;
  globalThis.renderWorkspaceNotesPanel = renderWorkspaceNotesPanel;
  window.renderWorkspaceKnowledgePanel = renderWorkspaceKnowledgePanel;
  globalThis.renderWorkspaceKnowledgePanel = renderWorkspaceKnowledgePanel;
  window.renderWorkspaceArchivePanel = renderWorkspaceArchivePanel;
  globalThis.renderWorkspaceArchivePanel = renderWorkspaceArchivePanel;
  window.buildWorkspaceNotesViewModel = buildWorkspaceNotesViewModel;
  globalThis.buildWorkspaceNotesViewModel = buildWorkspaceNotesViewModel;
  window.getActiveWorkspaceTasks = getActiveWorkspaceTasks;
  globalThis.getActiveWorkspaceTasks = getActiveWorkspaceTasks;
  window.getActiveWorkspaceProjects = getActiveWorkspaceProjects;
  globalThis.getActiveWorkspaceProjects = getActiveWorkspaceProjects;
} catch {}


try {
  window.updateWorkspaceJournalSidebarTitlesFromIndex =
    updateWorkspaceJournalSidebarTitlesFromIndex;
  globalThis.updateWorkspaceJournalSidebarTitlesFromIndex =
    updateWorkspaceJournalSidebarTitlesFromIndex;
} catch {}


window.addEventListener('error', (e) => {
  const msg = e?.message || 'Script error.';
  const src = e?.filename || '';
  const line = e?.lineno || 0;
  const col = e?.colno || 0;
  if (msg === 'Script error.' && !src && line === 0 && col === 0) {
    log('⚠️ Cross-origin script error masked by browser (Script error. @ :0:0) — ignored');
    return;
  }
  log(`❌ window.error: ${msg} @ ${src || '(unknown)'}:${line}:${col}`);
});

window.addEventListener('unhandledrejection', (e) =>
  log(`❌ unhandledrejection: ${e.reason?.message || e.reason}`)
);

log(`MarkmapEditor ${globalThis.MME_RELEASE?.productVersion || window.MME_RELEASE?.productVersion || '(unversioned)'} started ✅`);
log(`Env: href=${location.href}`);
log(`Env: protocol=${location.protocol}`);
log(`Env: isSecureContext=${window.isSecureContext}`);
log(
  `Env: topLevel=${(() => {
    try {
      return window.self === window.top;
    } catch {
      return false;
    }
  })()}`
);
log(`Env: showOpenFilePicker=${'showOpenFilePicker' in window}`);
log(`Env: showSaveFilePicker=${'showSaveFilePicker' in window}`);

// Workspace active-file highlight helpers moved to ./js/workspace/workspace-highlight.js (R5B.1)
// main.js intentionally does not define normalizeWorkspacePathForCompare / isSameWorkspaceFileButton /
// updateWorkspaceActiveFileHighlight anymore.

try {
  if (typeof WORKSPACE_STATE !== 'undefined') globalThis.WORKSPACE_STATE = WORKSPACE_STATE;
} catch {}

log?.(
  `Workspace: active highlight function ready = ${
    typeof window.updateWorkspaceActiveFileHighlight === 'function'
  }`
);

// ================================
// Toast helper (Saved / Downloaded / Error)
// ================================
let toastTimer = null;


// ================================
// Recent files (menu + IndexedDB handles)
// ================================
const RECENTS_DB = 'markmap-recents-db';
const RECENTS_STORE = 'recents';
const RECENTS_KEY = 'recentFiles:v1';
const RECENTS_MAX = 10;


const recentMenu = document.getElementById('recentMenu');


try {
  window.renderWorkspaceTagsPanel = renderWorkspaceTagsPanel;
  window.wireWorkspaceTagsPanel = wireWorkspaceTagsPanel;
  window.ensureWorkspaceTagsPanel = ensureWorkspaceTagsPanel;

  globalThis.renderWorkspaceTagsPanel = renderWorkspaceTagsPanel;
  globalThis.wireWorkspaceTagsPanel = wireWorkspaceTagsPanel;
  globalThis.ensureWorkspaceTagsPanel = ensureWorkspaceTagsPanel;
} catch {}

try {
  window.renderWorkspaceActivePanel = renderWorkspaceActivePanel;
  window.ensureWorkspaceActivePanel = ensureWorkspaceActivePanel;
  window.wireWorkspaceActivePanel = wireWorkspaceActivePanel;

  globalThis.renderWorkspaceActivePanel = renderWorkspaceActivePanel;
  globalThis.ensureWorkspaceActivePanel = ensureWorkspaceActivePanel;
  globalThis.wireWorkspaceActivePanel = wireWorkspaceActivePanel;
} catch {}


// ================================
// Headers Menu (H ▾)
// ================================
const btnHeaders = document.getElementById('qiHeaders');
const headersMenu = document.getElementById('headersMenu');


if (btnHeaders) {
  btnHeaders.addEventListener('click', () => {
    const open = headersMenu.style.display === 'flex';
    headersMenu.style.display = open ? 'none' : 'flex';
    if (!open) showHeadersMenu();
  });
}

document.addEventListener('mousedown', (e) => {
  if (!headersMenu || headersMenu.style.display !== 'flex') return;
  if (headersMenu.contains(e.target)) return;
  if (btnHeaders.contains(e.target)) return;
  headersMenu.style.display = 'none';
});

// ================================
// Add Image (Online / Local) — inserts Markdown link into the EDITOR
// ================================
const __btnAddImage = document.getElementById('btnAddImage');
const __imageMenu = document.getElementById('imageMenu');
const __imageFileInput = document.getElementById('imageFile');


// ================================
// Export Menu
// ================================
const btnExportMenu = document.getElementById('btnExportMenu');
const exportMenu = document.getElementById('exportMenu');


if (btnExportMenu && !btnExportMenu.__bound) {
  btnExportMenu.addEventListener('click', () => {
    const open = exportMenu && exportMenu.style.display === 'flex';

    if (open) {
      hideExportMenu();
    } else {
      showExportMenu();
    }
  });

  btnExportMenu.__bound = true;
}

document.addEventListener('mousedown', (e) => {
  if (!exportMenu || exportMenu.style.display !== 'flex') return;

  if (exportMenu.contains(e.target)) return;

  if (btnExportMenu && (e.target === btnExportMenu || btnExportMenu.contains(e.target))) {
    return;
  }

  hideExportMenu();
});

window.addEventListener('resize', () => {
  if (exportMenu && exportMenu.style.display === 'flex') {
    positionExportMenu();
  }
});

try {
  if (btnExportMenu) log('Export menu: wired');
} catch {}


document.addEventListener('mousedown', (e) => {
  if (!recentMenu || recentMenu.style.display !== 'block') return;
  const openBtn = document.getElementById('btnOpen');
  if (recentMenu.contains(e.target)) return;
  if (openBtn && (e.target === openBtn || openBtn.contains(e.target))) return;
  hideRecentMenu();
});

window.addEventListener('resize', () => {
  if (recentMenu && recentMenu.style.display === 'block') positionRecentMenu();
});

document.addEventListener('click', async (e) => {
  const btn = e.target.closest('.copy-btn');
  if (!btn) return;

  const block = btn.closest('.code-block');
  const codeEl = block?.querySelector('pre code');
  const code = codeEl?.innerText || '';

  try {
    await navigator.clipboard.writeText(code);
    btn.textContent = 'Copied!';
    setTimeout(() => (btn.textContent = 'Copy'), 1200);
  } catch {
    btn.textContent = 'Failed';
    setTimeout(() => (btn.textContent = 'Copy'), 1200);
  }
});

document.addEventListener('click', async (e) => {
  const code = e.target.closest('#htmlPane :not(pre) > code');
  if (!code) return;

  try {
    await navigator.clipboard.writeText(code.innerText || '');
    showToast('Inline code copied ✓', 'ok', 1200);
  } catch {
    showToast('Copy failed', 'error', 1200);
  }
});

// Elements + state
const md = document.getElementById('md');
const mapSvg = document.getElementById('mapSvg');
const htmlPane = document.getElementById('htmlPane');
const fileInput = document.getElementById('file');
const editorEl = document.getElementById('editor');
const splitEditorEl = document.getElementById('splitEditor');

let dirty = false;
let currentFileName = 'markmap.md';

let currentSaveHandle = null;
let externalHandleGeneration = 0;
let internalSaveInProgress = false;
let fileLastSeenModified = 0;
let externalStale = false;
let externalStaleModified = 0;
let hasAutoFitted = false;
let forceFitNextRender = false;

// ================================
// AUTO‑SAVE (draft in localStorage) — Feature #2
// ================================
const AUTO_SAVE_INTERVAL_MS = 30000; // 30 seconds
let autoSaveTimer = null;


// Auto-save timer runs continuously; successful save/download clears drafts elsewhere.

// ================================
// HOTRELOAD_V3 — Hot Reload (external file change detection)
// ================================
const hotEnabledEl = document.getElementById('hotEnabled');
const hotStatusEl = document.getElementById('hotStatus');
let hotTimer = null;
let hotWarnedModified = 0;


if (hotEnabledEl && !hotEnabledEl.__bound) {
  hotEnabledEl.addEventListener('change', () => {
    if (!hotEnabledEl.checked) {
      hotStop('toggle off');
      return;
    }
    if (currentSaveHandle) hotStart(externalHandleGeneration, 'toggle on');
  });
  hotEnabledEl.__bound = true;
}


// ================================
// Mindmap engine (persistent instance)
// ================================
let transformer = null;
let mm = null;
const loadedCss = new Set();
const loadedJs = new Set();


// ================================
// Markmap style/layout state
// ================================
const MAP_STYLE_STORAGE_KEY = 'markmap:style:v1';

const MAP_LAYOUT_PRESETS = {
  default: {
    label: 'Default',
    sub: 'Current app layout',
    maxWidth: 600, // fallback only; nodeLength now controls active maxWidth
    spacingHorizontal: 80,
    spacingVertical: 8,
    duration: 300,
  },
  compact: {
    label: 'Compact',
    sub: 'Denser map',
    maxWidth: 420, // fallback only
    spacingHorizontal: 55,
    spacingVertical: 4,
    duration: 200,
  },
  spacious: {
    label: 'Spacious',
    sub: 'Presentation-friendly',
    maxWidth: 760, // fallback only
    spacingHorizontal: 120,
    spacingVertical: 14,
    duration: 350,
  },
};

const NODE_LENGTH_PRESETS = {
  short: {
    label: 'Short',
    sub: 'Wrap long nodes earlier',
    maxWidth: 280,
  },
  medium: {
    label: 'Medium',
    sub: 'Balanced node length',
    maxWidth: 420,
  },
  long: {
    label: 'Long',
    sub: 'Keep more text in one line',
    maxWidth: 600,
  },
  free: {
    label: 'Free',
    sub: 'Very wide nodes',
    maxWidth: 900,
  },
};

const MAP_THEME_PRESETS = {
  default: {
    label: 'Default',
    sub: 'Original Markmap palette',
    swatches: ['#1f77b4', '#ff7f0e', '#2ca02c', '#d62728'],
    colors: null,
    colorFreezeLevel: 0,
    light: {
      mapBg: '',
      text: '',
      active: '#1976d2',
    },
    dark: {
      mapBg: '',
      text: '',
      active: '#4fc3f7',
    },
  },

  ocean: {
    label: 'Ocean',
    sub: 'Blue / cyan, calmer range',
    swatches: ['#0077b6', '#0096c7', '#00b4d8', '#48cae4'],
    colors: [
      '#0077b6',
      '#0096c7',
      '#00b4d8',
      '#48cae4',
      '#2a9d8f',
      '#168aad',
      '#1a759f',
      '#34a0a4',
    ],
    colorFreezeLevel: 2,
    vars: {
      mapBg: '#eef8fb',
      text: '#073b4c',
      active: '#0077b6',
    },
  },

  forest: {
    label: 'Forest',
    sub: 'Green / earth, stronger contrast',
    swatches: ['#2d6a4f', '#52b788', '#bc6c25', '#5a189a'],
    colors: [
      '#2d6a4f',
      '#52b788',
      '#40916c',
      '#386641',
      '#bc6c25',
      '#99582a',
      '#007f5f',
      '#5a189a',
    ],
    colorFreezeLevel: 2,
    vars: {
      mapBg: '#f3f8f1',
      text: '#143d2a',
      active: '#1b7f4c',
    },
  },

  sunset: {
    label: 'Sunset',
    sub: 'Warm orange / purple palette',
    swatches: ['#ff7043', '#ffb300', '#ab47bc', '#7e57c2'],
    colors: [
      '#ff7043',
      '#ffb300',
      '#ffa726',
      '#f06292',
      '#ab47bc',
      '#7e57c2',
      '#ec407a',
      '#fb8c00',
    ],
    colorFreezeLevel: 2,
    vars: {
      mapBg: '#fff3e0',
      text: '#4e342e',
      active: '#ff7043',
    },
  },

  mono: {
    label: 'Mono',
    sub: 'Grayscale, wider range',
    swatches: ['#111111', '#444444', '#777777', '#aaaaaa'],
    colors: ['#111111', '#333333', '#555555', '#777777', '#999999', '#bbbbbb'],
    colorFreezeLevel: 2,
    vars: {
      mapBg: '#ffffff',
      text: '#111111',
      active: '#111111',
    },
  },
};

const MAP_LINK_PRESETS = {
  solid: {
    label: 'Solid',
    sub: 'Default line',
    dash: 'none',
    width: '2px',
  },
  dashed: {
    label: 'Dashed',
    sub: 'Dash links',
    dash: '6 4',
    width: '2px',
  },
  dotted: {
    label: 'Dotted',
    sub: 'Dot links',
    dash: '2 4',
    width: '2px',
  },
};

const MAP_STYLE_DEFAULT_STATE = {
  version: 1,
  theme: 'default',
  layout: 'default',
  nodeLength: 'medium',
  linkStyle: 'solid',
};

let mapStyleState = loadMapStyleState();


const VIEW_STATE_KEY_LEGACY = 'markmap:viewState:v1';
const VIEW_MIN_K = 0.05;
const VIEW_MAX_K = 20;
let viewSaveTimer = null;


window.addEventListener('resize', syncToolbarHeight);
setTimeout(syncToolbarHeight, 0);


mapSvg.addEventListener('wheel', () => scheduleViewStateSave('wheel'), { passive: true });
mapSvg.addEventListener('pointerup', () => scheduleViewStateSave('pointerup'));
mapSvg.addEventListener('touchend', () => scheduleViewStateSave('touchend'), {
  passive: true,
});

// ================================
// Fold preservation (in‑memory)
// ================================
let foldMap = new Map();


const DEBUG_FOLD = false;


// ---- S2 Markmap visibility (narrow adapter; registry owns the edge tab) ----
let _markmapHiddenView = null;


// ================================
// Scroll sync (Editor → HTML) – FIXED (single version)
// ================================
let _scrollSyncEl = null;
let _scrollSyncBusy = false;


// Re-try when CodeMirror signals ready, and also on boot
window.addEventListener('cm-ready', attachEditorScrollSync);
setTimeout(attachEditorScrollSync, 0);


let __mdHeadings = [];
let __mdTotalLines = 0;

let __htmlByNorm = new Map();
let __htmlHeadings = [];

const __HTML_SYNC_OFFSET_PX = 48;


let htmlPaneResizeObserver = null;

setTimeout(() => ensureHtmlPaneResizeObserver(), 0);


let _markmapJumpAttached = false;

attachMarkmapClickJump();

window.__suppressBlurRenderUntil = 0;

mapSvg.addEventListener('pointerdown', () => suppressNextBlurRender(900), true);
mapSvg.addEventListener('mousedown', () => suppressNextBlurRender(900), true);


// Editor visibility logic now lives in js/editor/editor-visibility.js (R-SPLIT3).
// Keep a lightweight compatibility wrapper so existing references in main.js keep working.
let editorWasVisible = true;
let lastEditorWidth = null;


// Global expand level +1/-1
let globalExpandLevel = null;


wireMapOverlayControls();

// S2 — wire the pane registry after overlay controls exist.
ensureMapHideButton();
initViewLayoutRegistry();


wireMapStyleModifier();

try {
  const __themeObserver = new MutationObserver(() => {
    if (typeof updateGlobalThemeButton === 'function') {
      updateGlobalThemeButton();
    }

    if (typeof applyMapStyleCss === 'function') {
      applyMapStyleCss();
    }
  });

  __themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class'],
  });
} catch {}

// ================================
// Compact Mode toggle
// ================================
const btnCompact = document.getElementById('btnCompact');
if (btnCompact) {
  btnCompact.addEventListener('click', () => {
    document.documentElement.classList.toggle('compact');
    syncToolbarHeight();
  });
}

// S1: minimum resizable pane widths (px). These are small usability floors for the
// splitter drag only. They are deliberately far below the natural local-toolbar/
// overlay widths so a pane can shrink below its controls (the toolbar never defines
// the pane minimum). No snap-to-hide, no auto-hide, no persistent migration needed.
const MIN_EDITOR_PX = 96;
const MIN_MAP_PX = 140;
const MIN_HTML_PX = 140;
// Hint width (px) at which a hidden HTML pane is considered intentionally revealed
// by the user dragging the #splitHtml splitter. Kept below MIN_HTML_PX so content
// appears before the usability minimum, and large enough to ignore tiny movement.
const HTML_REVEAL_THRESHOLD = 90;
// Guards the single hidden->visible HTML show during one #splitHtml drag.
let _splitHtmlDragShown = false;


makeResizable(
  document.getElementById('splitEditor'),
  document.getElementById('editor'),
  document.getElementById('layout'),
  () => document.getElementById('layout').getBoundingClientRect().width - 300,
  () => MIN_EDITOR_PX
);

makeResizable(
  document.getElementById('splitHtml'),
  document.getElementById('mapPane'),
  document.getElementById('viewer'),
  () => {
    const viewerW = document.getElementById('viewer').getBoundingClientRect().width;
    const htmlVisible = htmlPane.style.display === 'block';
    const htmlMin = htmlVisible ? MIN_HTML_PX : 0;
    const splitterW = document.getElementById('splitHtml').getBoundingClientRect().width || 6;
    return viewerW - htmlMin - splitterW;
  },
  () => MIN_MAP_PX,
  () => {
    // S1 drag-to-open: when HTML is hidden and the user drags #splitHtml to free
    // room for it, treat the gesture as an explicit reopen via the canonical show
    // path (single source of truth). Fires at most once per drag.
    try {
      if (htmlPane.style.display !== 'block') {
        const viewerEl = document.getElementById('viewer');
        const splitEl = document.getElementById('splitHtml');
        const mapEl = document.getElementById('mapPane');
        const viewerW = viewerEl.getBoundingClientRect().width;
        const splitterW = splitEl.getBoundingClientRect().width || 6;
        const mapW = mapEl.getBoundingClientRect().width;
        const availHtml = viewerW - mapW - splitterW;
        if (availHtml > HTML_REVEAL_THRESHOLD && !_splitHtmlDragShown) {
          _splitHtmlDragShown = true;
        }
      }
    } catch (e) {
      try { log(`HTML drag-to-open failed: ${e?.message || e}`); } catch {}
    }
  },
  () => {
    _splitHtmlDragShown = false;
  }
);


// ================================
// New Document
// ================================
let __newDocCounter = 1;

// Programmatic dirty suppression counter.
// Incremented before programmatic text changes, decremented after.
// When > 0, the 'input' event listener does not set dirty=true.
let __programmaticTextChange = 0;


// Narrow public publication for the Task Board Quick View consumer.
// main.js remains the single reader of the system clock; the Board calls this
// public owner and passes `today` explicitly to the pure lifecycle module
// (which never reads the clock itself). No duplicate date calculation is
// introduced in consumer modules.
try {
  globalThis.getLocalIsoDate = getLocalIsoDate;
  window.getLocalIsoDate = getLocalIsoDate;
} catch {}


// Task baseline for pre-save reconciliation.
let __taskBaseline = null;

// ACT G: Virtual Report session identity.
let __virtualReportSession = null;


// Per-operation reservation reset: the batch adapter calls this before a
// multi-source Apply so the first Save's IDs are visible to later Saves in
// the same operation even before the Index rebuilds.
try {
  globalThis.resetWorkspaceProjectIdReservations = function resetWorkspaceProjectIdReservations() {
    try { generateManagedProjectId.__reserved = []; } catch {}
  };
} catch {}


// ---- ACT 5C: Projects visual-edit owner bridge ----
//
// The Projects visual adapter must never become a second editor-buffer, dirty
// or Save owner. main.js remains the single owner of all three and publishes
// exactly ONE narrow bridge so the adapter can orchestrate through accepted
// owners instead of duplicating them.
try {
  globalThis.MME_PROJECT_EDIT_HOST = Object.freeze({
    // --- read: the accepted live Markdown owner (CodeMirror first) ---
    isDirty: () => Boolean(dirty),
    getMarkdown: () => getCurrentMarkdownText(),
    currentFileName: () => String(currentFileName || ''),
    currentSourcePath: () => String(currentSaveHandle?.__workspacePath || ''),
    // --- active-document identity (privacy-safe: no handle, no content) ---
    getActiveDocumentIdentity: () => {
      try {
        const st = (typeof WORKSPACE_STATE !== 'undefined' && WORKSPACE_STATE)
          ? WORKSPACE_STATE
          : (globalThis.WORKSPACE_STATE || null);
        const af = st ? st.activeFile : null;
        const fileName = String((typeof currentFileName !== 'undefined' && currentFileName) || (af && af.name) || '');
        const sourcePath = String((af && af.path) || (currentSaveHandle && currentSaveHandle.__workspacePath) || '');
        const sourceKind = String((af && af.kind) || 'notes');
        const hasWritableHandle = Boolean(currentSaveHandle);
        return { sourcePath, sourceKind, fileName, hasWritableHandle };
      } catch { return { sourcePath: '', sourceKind: '', fileName: '', hasWritableHandle: false }; }
    },
    // --- write: the ONLY programmatic Project buffer update owner ---
    applyMarkdown: (text) => {
      const next = String(text == null ? '' : text);
      __programmaticTextChange++;
      try {
        md.value = next;
        if (typeof window.__cmSetText === 'function') window.__cmSetText(next);
      } finally {
        __programmaticTextChange--;
      }
      dirty = true;
      updateDocumentTitle();
      return true;
    },
    // --- Save: the ONLY Save owner ---
    save: () => saveSmart(),
    // --- Index: rebuilt only AFTER a successful physical Save ---
    rebuildIndex: async () => {
      if (typeof buildWorkspaceIndex === 'function') return buildWorkspaceIndex();
      return null;
    },
  });
} catch {}


fileInput.addEventListener('change', async (e) => {
  try {
    const f = e.target.files && e.target.files[0];
    if (!f) {
      log('read-only open: no file selected');
      return;
    }
    currentFileName = f.name || 'markmap.md';
    updateDocumentTitle();
    activateWritableHandle({ handle: null, reason: 'read-only open' });
    const openedText = await f.text();
    md.value = openedText;
    if (window.__cmSetText) window.__cmSetText(md.value);
    dirty = false;
    setStatus(modeLabel());
    log(`read-only open: loaded "${currentFileName}" (${f.size} bytes)`);
    globalThis.synchronizeDocumentModeSurface?.()?.catch?.(() => {});

    // ACT G2C: A normal external document opened read-only must clear any
    // stale Report identity so the Report panel does not remain in
    // "report-already-active" state.
    if (__virtualReportSession && __virtualReportSession.kind === 'report') {
      __virtualReportSession = null;
      log?.('Report: G2C identity cleared on read-only external document open');
      // ACT H3: discard any stale reconciliation session with it.
      try {
        globalThis.MME_DRAWIO_REPORT_PANEL?.resetSession?.('navigation');
      } catch {}
      // ACT H3: refresh the Report panel so the Draw.io button disables.
      try {
        globalThis.MME_REPORT_PANEL?.refresh?.();
      } catch {}
    }

    const restored = maybeRestoreDraftAfterOpen('openSmart(read-only)');
    if (!restored) {
      hasAutoFitted = false;
      render('openSmart(read-only) render()');
    }

    // ACT G / T1B: capture the post-open Task baseline so the next physical
    // Save can reconcile checkbox changes. Report documents are excluded
    // internally (stale Report identity was cleared above for read-only docs).
    captureTaskBaseline();
  } catch (err) {
    log(`❌ read-only open error: ${err?.message || err}`);
  }
});


// Wiring buttons
document.getElementById('btnOpen').addEventListener('click', () => {
  const isOpen = recentMenu && recentMenu.style.display === 'block';
  if (isOpen) hideRecentMenu();
  else showRecentMenu();
});

document.getElementById('btnSave').addEventListener('click', () =>
  saveSmart().catch((e) => {
    if (e && e.name === 'AbortError') {
      log('saveSmart(): canceled (AbortError) — no toast');
      return;
    }
    const msg = e?.message || String(e);
    log(`saveSmart() error: ${msg}`);
    setStatus(`Save error: ${msg}`);
    showToast(`Save error: ${msg}`, 'error', 3500);
  })
);

const btnCopyMd = document.getElementById('btnCopyMd');
if (btnCopyMd) {
  btnCopyMd.addEventListener('click', copyMarkdownToClipboard);
}

document.getElementById('btnLogs').addEventListener('click', toggleLogs);


window.addEventListener('resize', constrainHtmlControlsToPane);

updateHtmlPreviewButtons();
wireHtmlCloseButton();

  // HTML viewer reopen button only in Review/Presentation layouts when the pane is closed
  document.getElementById('btnHtmlEdgeOpen')?.addEventListener('click', showHtmlPreview);

// Editor visibility (hide/show) is now owned by js/editor/editor-visibility.js (R-SPLIT3).
// The module wires editorBtnHide / btnEditorEdgeOpen itself (idempotent per
// control); call it unconditionally here — the former btnToggleEditor guard
// no longer applies because the top-toolbar access point was removed.
if (window.MME_EDITOR_VISIBILITY) {
  window.MME_EDITOR_VISIBILITY.wireEditorVisibilityControls();
}


wireHtmlOverlayControls();


// Expose template/menu helpers for templates-menu.js (loaded after main.js)
try {
  window.makeMenuItem = makeMenuItem;
  window.makeMenuHeader = makeMenuHeader;
  window.makeMenuSep = makeMenuSep;
  window.tplEditModalOpen = tplEditModalOpen;
  window.showToast = showToast;
  window.exportMarkdownDownload = exportMarkdownDownload;
  window.__insertIntoEditor = __insertIntoEditor;

  globalThis.makeMenuItem = makeMenuItem;
  globalThis.makeMenuHeader = makeMenuHeader;
  globalThis.makeMenuSep = makeMenuSep;
  globalThis.tplEditModalOpen = tplEditModalOpen;
  globalThis.showToast = showToast;
  globalThis.exportMarkdownDownload = exportMarkdownDownload;
  globalThis.__insertIntoEditor = __insertIntoEditor;
} catch {}

// Expose log for add-image.js and other extracted modules
try {
  window.log = log;
  globalThis.log = log;
} catch {}


wireEditorOverlayControls();

// ACT 5D.1 — initial Editor-overlay presentation pass at module load.
// documentMode starts as 'edit', so this is a no-op today; it guarantees the
// helper has run once the wiring completes and guards against any future
// initial-state divergence.
renderDocumentModeTools();


// ================================
// Editor Overlay — separate expandable tools panel
// ================================
(function wireEditorOverlayToolsPanel() {
  function initEditorOverlayToolsPanel() {
    const overlay = document.getElementById('editorOverlayControls');
    const btnToggle = document.getElementById('editorBtnEditToggle');
    const panel = document.getElementById('editorOverlayToolsPanel');

    if (!overlay || !btnToggle || !panel) {
      try {
        log('Editor overlay tools panel: missing elements');
      } catch {}
      return;
    }

    if (panel.__bound) return;

    function setOpen(open) {
      open = !!open;

      // Capture the user's explicit expand/collapse choice for this page session.
      workspaceEditorOverlayExpanded = open;

      panel.hidden = !open;
      overlay.classList.toggle('__expanded', open);

      btnToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      btnToggle.title = open ? 'Hide edit tools' : 'Show edit tools';
    }

    function isOpen() {
      return !panel.hidden;
    }

    function runEditorCommand(commandName) {
      try {
        const commands = {
          link: () => __qiInsertLink(),
          inlineCode: () => __qiWrap('`', '`', 'code'),

          bold: () => __qiWrap('**', '**', 'bold'),
          italic: () => __qiWrap('*', '*', 'italic'),
          boldItalic: () => __qiWrap('***', '***', 'bold italic'),
          strike: () => __qiWrap('~~', '~~', 'strike'),

          bullet: () => __qiToggleList('- '),
          ordered: () => __qiToggleList('1. '),

          checkboxUnchecked: () => insertCheckboxFromOverlay(false),
          checkboxChecked: () => insertCheckboxFromOverlay(true),

          indent: () => __qiIndent(2),
          outdent: () => __qiIndent(-2),
        };

        const fn = commands[commandName];

        if (!fn) {
          try {
            log(`Editor overlay: unknown command ${commandName}`);
          } catch {}
          try {
            showToast(`Unknown editor command: ${commandName}`, 'error', 2400);
          } catch {}
          return;
        }

        if (typeof window.__cmFocus === 'function') {
          window.__cmFocus();
        }

        fn();
      } catch (e) {
        try {
          log(`❌ Editor overlay command failed (${commandName}): ${e?.message || e}`);
        } catch {}
        try {
          showToast('Editor command failed', 'error', 2400);
        } catch {}
      }
    }

    function runHeading(level) {
      try {
        const fn =
          window.__qiToggleHeading ||
          (typeof __qiToggleHeading === 'function' ? __qiToggleHeading : null);

        if (!fn) {
          try {
            log('Editor overlay: __qiToggleHeading missing');
          } catch {}
          try {
            showToast('Heading command missing', 'error', 2400);
          } catch {}
          return;
        }

        fn(level);
      } catch (e) {
        try {
          log(`❌ Editor overlay heading failed: ${e?.message || e}`);
        } catch {}
        try {
          showToast('Heading command failed', 'error', 2400);
        } catch {}
      }
    }

    btnToggle.addEventListener('mousedown', (e) => {
      e.preventDefault();
      e.stopPropagation();
    });

    btnToggle.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      setOpen(!isOpen());
    });

    panel.addEventListener('mousedown', (e) => {
      e.preventDefault();
      e.stopPropagation();
    });

    panel.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn || !panel.contains(btn)) return;

      e.preventDefault();
      e.stopPropagation();

      const commandName = btn.dataset.editorCommand;
      const headingLevel = btn.dataset.headingLevel;

      if (commandName) {
        runEditorCommand(commandName);
        return;
      }

      if (headingLevel != null) {
        runHeading(parseInt(headingLevel, 10));
      }
    });

    function insertIntoEditorFromOverlay(text) {
      try {
        if (typeof window.__cmInsertAtCursor === 'function') {
          window.__cmInsertAtCursor(text);
          return;
        }
      } catch {}

      try {
        if (typeof __insertIntoEditor === 'function') {
          __insertIntoEditor(text);
          return;
        }
      } catch {}

      try {
        const el = document.getElementById('md');
        if (!el) return;

        const start = el.selectionStart ?? el.value.length;
        const end = el.selectionEnd ?? el.value.length;

        el.value = el.value.slice(0, start) + text + el.value.slice(end);

        const pos = start + text.length;
        el.selectionStart = el.selectionEnd = pos;

        el.dispatchEvent(new Event('input', { bubbles: true }));
      } catch (e) {
        try {
          log(`❌ Editor overlay insert failed: ${e?.message || e}`);
        } catch {}
      }
    }

    // Keep editor tools open until the user clicks the edit button again.
    // Do not close when clicking the editor, top toolbar, map, or map overlay.

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && isOpen()) {
        setOpen(false);
      }
    });

    panel.__bound = true;
    setEditorOverlayOpen = setOpen;
    setOpen(false);

    try {
      log('Editor overlay tools panel: wired');
    } catch {}
  }

  setTimeout(initEditorOverlayToolsPanel, 0);
  window.addEventListener('cm-ready', initEditorOverlayToolsPanel);
})();


try {
  if (__btnAddImage) {
    __btnAddImage.addEventListener('click', () => {
      __addImageLog('AddImage: button click');
      const open = __imageMenu && __imageMenu.style.display === 'flex';
      if (open) __hideImageMenu();
      else __showImageMenu();
    });
    __addImageLog('AddImage: listener attached');
  }
} catch (e) {
  __addImageLog('AddImage wiring error: ' + (e && e.message ? e.message : e));
}

log('✅ UI wiring: buttons listeners attached (Open/Save/HTML/Logs)');

// ================================
// Quick Insert Toolbar (Enhanced)
// - Prefix toggles apply to ALL selected lines
// - Indent/Outdent apply to ALL selected lines
// - Uses CodeMirror helpers when available (cursor-correct)
// ================================
function __qiSyncCm() {
  try {
    if (typeof window.__cmSetText === 'function') window.__cmSetText(md.value);
  } catch {}
}
function __qiGetSel() {
  const start = md.selectionStart ?? 0;
  const end = md.selectionEnd ?? start;
  return { start, end, text: md.value.slice(start, end) };
}
function __qiSetSel(start, end) {
  try {
    md.focus();
    md.selectionStart = start;
    md.selectionEnd = end;
  } catch {}
}
function __qiLineBlockRange() {
  const { start, end } = __qiGetSel();
  const v = md.value;
  // If selection ends exactly at a line start, back up one char so we don't include the next line.
  const end2 = end > start && end > 0 && v[end - 1] === '\n' ? end - 1 : end;
  const from = v.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
  const ix = v.indexOf('\n', end2);
  const to = ix === -1 ? v.length : ix;
  return { from, to };
}
function __qiWrapTextarea(before, after, placeholder = '') {
  const { start, end, text } = __qiGetSel();
  const has = end > start;
  const inner = has ? text : placeholder || '';
  const insert = String(before) + inner + String(after);
  md.value = md.value.slice(0, start) + insert + md.value.slice(end);
  __qiSyncCm();
  md.dispatchEvent(new Event('input', { bubbles: true }));
  const selStart = start + String(before).length;
  const selEnd = selStart + inner.length;
  __qiSetSel(selStart, selEnd);
}
function __qiTogglePrefixTextarea(prefix) {
  prefix = String(prefix || '');
  const v = md.value;
  const { from, to } = __qiLineBlockRange();
  const block = v.slice(from, to);
  const lines = block.split('\n');
  const allHave = lines.length && lines.every((ln) => ln.startsWith(prefix));
  const nextLines = lines.map((ln) =>
    allHave ? (ln.startsWith(prefix) ? ln.slice(prefix.length) : ln) : prefix + ln
  );
  md.value = v.slice(0, from) + nextLines.join('\n') + v.slice(to);
  __qiSyncCm();
  md.dispatchEvent(new Event('input', { bubbles: true }));
}
function __qiIndentTextarea(delta) {
  const v = md.value;
  const { from, to } = __qiLineBlockRange();
  const block = v.slice(from, to);
  const lines = block.split('\n');
  const n = Math.min(8, Math.max(1, Math.abs(delta)));
  const indent = ' '.repeat(n);
  const nextLines = lines.map((ln) => {
    if (delta > 0) return indent + ln;
    if (ln.startsWith('	')) return ln.slice(1);
    let cut = 0;
    while (cut < n && cut < ln.length && ln[cut] === ' ') cut++;
    return ln.slice(cut);
  });
  md.value = v.slice(0, from) + nextLines.join('\n') + v.slice(to);
  __qiSyncCm();
  md.dispatchEvent(new Event('input', { bubbles: true }));
}
function __qiWrap(before, after, placeholder) {
  if (typeof window.__cmWrapSelection === 'function') {
    window.__cmWrapSelection(before, after, placeholder);
    return;
  }
  __qiWrapTextarea(before, after, placeholder);
}
function __qiToggleHeading(level) {
  if (typeof window.__cmToggleHeading === 'function') {
    window.__cmToggleHeading(level);
    return;
  }
  __qiTogglePrefixTextarea('#'.repeat(level) + ' ');
}
function __qiToggleList(prefix) {
  if (typeof window.__cmToggleLinePrefix === 'function') {
    window.__cmToggleLinePrefix(prefix);
    return;
  }
  __qiTogglePrefixTextarea(prefix);
}
function __qiIndent(delta) {
  if (typeof window.__cmIndentLines === 'function') {
    window.__cmIndentLines(delta);
    return;
  }
  __qiIndentTextarea(delta);
}
function __qiInsertLink() {
  if (typeof window.__cmInsertLink === 'function') {
    window.__cmInsertLink();
    return;
  }
  const { start, end, text } = __qiGetSel();
  const label = end > start ? text : 'link text';
  const url = 'https://';
  const insert = `[${label}](${url})`;
  md.value = md.value.slice(0, start) + insert + md.value.slice(end);
  __qiSyncCm();
  md.dispatchEvent(new Event('input', { bubbles: true }));
  const urlStart = start + 1 + label.length + 2;
  __qiSetSel(urlStart, urlStart + url.length);
}
function __qiBind(id, fn) {
  const el = document.getElementById(id);
  if (!el) return;
  // Prevent the toolbar button from stealing focus/selection from CodeMirror
  el.addEventListener(
    'pointerdown',
    (ev) => {
      try {
        ev.preventDefault();
      } catch {}
    },
    { passive: false }
  );
  el.addEventListener(
    'mousedown',
    (ev) => {
      try {
        ev.preventDefault();
      } catch {}
    },
    { passive: false }
  );
  el.addEventListener('click', () => {
    try {
      if (typeof window.__cmFocus === 'function') window.__cmFocus();
      fn();
    } catch (e) {
      try {
        log('QuickInsert error: ' + (e?.message || e));
      } catch {}
    }
  });
}

__qiBind('qiLink', () => __qiInsertLink());
__qiBind('qiCode', () => __qiWrap('`', '`', 'code'));
__qiBind('qiBold', () => __qiWrap('**', '**', 'bold'));
__qiBind('qiItalic', () => __qiWrap('*', '*', 'italic'));
__qiBind('qiBoldItalic', () => __qiWrap('***', '***', 'bold italic'));
__qiBind('qiStrike', () => __qiWrap('~~', '~~', 'strike'));
__qiBind('qiH1', () => __qiToggleHeading(1));
__qiBind('qiH2', () => __qiToggleHeading(2));
__qiBind('qiH3', () => __qiToggleHeading(3));
__qiBind('qiH4', () => __qiToggleHeading(4));
__qiBind('qiH5', () => __qiToggleHeading(5));
__qiBind('qiCheck', () => __qiToggleList('- [ ] '));
__qiBind('qiBullet', () => __qiToggleList('- '));
__qiBind('qiOrdered', () => __qiToggleList('1. '));
__qiBind('qiIndent', () => __qiIndent(2));
__qiBind('qiOutdent', () => __qiIndent(-2));
log('QuickInsert: wired');
log('✅ UI wiring: editor toggle attached');

// ================================
// App Context Selector
// ================================
function getContextApi() {
  return globalThis.APP_CONTEXT_API || null;
}

function normalizeEnabledAppContextId(id) {
  const api = globalThis.APP_CONTEXT_API;
  if (api && typeof api.normalizeEnabledAppContextId === 'function') {
    return api.normalizeEnabledAppContextId(id);
  }
  return 'journal';
}

function getSelectedAppContextId() {
  const select = document.getElementById('appContextSelect');

  const selectValue =
    select && typeof select.value === 'string' && select.value ? select.value : '';

  const globalValue =
    typeof globalThis.currentAppContextId === 'string' && globalThis.currentAppContextId
      ? globalThis.currentAppContextId
      : '';

  const datasetValue = document.documentElement.dataset.appContext || '';

  let storedValue = '';
  try {
    storedValue = localStorage.getItem('markmap:appContext') || '';
  } catch {}

  return normalizeEnabledAppContextId(selectValue) || normalizeEnabledAppContextId(globalValue) || normalizeEnabledAppContextId(datasetValue) || normalizeEnabledAppContextId(storedValue) || 'journal';
}

function getCurrentContextStarter() {
  const api = getContextApi();
  const selectedId = getSelectedAppContextId();
  const ctx = api ? api.getAppContext(selectedId) : null;

  return {
    contextId: ctx?.id || 'editor',
    defaultFileName: ctx?.defaultFileName || 'mindmap.md',
    defaultMarkdown:
      ctx?.defaultMarkdown ||
      `# New Mindmap

## Ideas
- `,
  };
}

function logContextState(reason = 'context') {
  try {
    const select = document.getElementById('appContextSelect');

    const payload = {
      reason,
      selectValue: select?.value || null,
      globalCurrentAppContextId: globalThis.currentAppContextId || null,
      datasetAppContext: document.documentElement.dataset.appContext || null,
      storedAppContext: localStorage.getItem('markmap:appContext') || null,
      resolved: getSelectedAppContextId(),
      hasApi: !!globalThis.APP_CONTEXT_API,
    };

    // H3: log only when the resolved context state changes (was logged on
    // every return to the workspace).
    const key = JSON.stringify({ ...payload, reason: undefined });
    if (key === globalThis.__mmeLastCtxLogKey) return;
    globalThis.__mmeLastCtxLogKey = key;
    log(`CTX ${reason}: ${JSON.stringify(payload)}`);
  } catch (e) {
    try {
      log(`CTX ${reason}: failed ${e?.message || e}`);
    } catch {}
  }
}

function applyAppContextUi(contextId, reason = 'applyAppContextUi') {
  // Correction 8: Do not reveal Journal while workspace-index is active
  const host = globalThis.MME_WORKSPACE_HOST;
  if (host && host.getActiveId?.() === 'workspace-index') {
    // Store context but do not remove journal-suspended or reveal Journal
    try {
      const api = getContextApi();
      if (api) {
        api.storeAppContextId(contextId);
        globalThis.currentAppContextId = contextId;
        const select = document.getElementById('appContextSelect');
        if (select) select.value = contextId;
      }
    } catch {}
    return;
  }
  const api = getContextApi();

  if (!api) {
    try {
      log(`CTX ${reason}: APP_CONTEXT_API missing`);
    } catch {}
    return;
  }

  const ctx = api.storeAppContextId(contextId);
  api.applyAppContextDataset(ctx.id);

  globalThis.currentAppContextId = ctx.id;

  const select = document.getElementById('appContextSelect');
  if (select) {
    select.value = ctx.id;
  }

  const markmapBtn = document.getElementById('btnTemplatesMarkmap');
  const pandocBtn = document.getElementById('btnTemplatesPandoc');

  if (ctx.id === 'editor') {
    if (markmapBtn) {
      markmapBtn.style.display = '';
      markmapBtn.textContent = '🧠 Templates ▾';
      markmapBtn.title = 'Markmap templates';
    }
    if (pandocBtn) {
      pandocBtn.style.display = '';
      pandocBtn.textContent = '📊 Pandoc ▾';
      pandocBtn.title = 'Pandoc templates';
    }
  }

  if (ctx.id === 'journal') {
    if (markmapBtn) {
      markmapBtn.style.display = '';
      markmapBtn.textContent = '📓 MMJ Templates ▾';
      markmapBtn.title = 'MarkMap Journal templates';
    }
    if (pandocBtn) {
      pandocBtn.style.display = 'none';
    }
  }

  if (ctx.id === 'slides') {
    if (markmapBtn) {
      markmapBtn.style.display = 'none';
    }
    if (pandocBtn) {
      pandocBtn.style.display = '';
      pandocBtn.textContent = '📊 Pandoc Templates ▾';
      pandocBtn.title = 'Pandoc slide templates';
    }
  }

  logContextState(reason);

  try {
    restoreWorkspaceSidebarWidth?.();
    wireWorkspaceSidebarResize?.();
    // Workspace-dependent sidebar setup: deferred until a workspace is open.
    // Width/resize restore above is standalone-safe and stays unconditional.
    // When a workspace opens later, finalizeWorkspaceSidebar (index-ready)
    // creates the panels and wires Search exactly once.
    if (globalThis.WORKSPACE_STATE?.rootHandle) {
      ensureWorkspaceSearchPanel?.();
      wireWorkspaceSearch?.();
      setupWorkspacePanels?.();
    }
  } catch (e) {
    log?.(`Workspace: sidebar resize restore/wire failed: ${e?.message || e}`);
  }
}

// Mode session helpers moved to js/core/mode-session.js (R-SPLIT1 + R-MULTI3).
// wireAppContextSelector below still uses captureCurrentModeSession /
// restoreModeSession, which are now provided as globals by that module.

function wireAppContextSelector() {
  const select = document.getElementById('appContextSelect');
  const api = getContextApi();

  if (!select) {
    try {
      log('CTX wireAppContextSelector: select missing');
    } catch {}
    return;
  }

  if (!api) {
    try {
      log('CTX wireAppContextSelector: APP_CONTEXT_API missing; retrying');
    } catch {}
    setTimeout(wireAppContextSelector, 100);
    return;
  }

  if (select.__bound) {
    try {
      log('CTX wireAppContextSelector: already bound');
    } catch {}
    logContextState('selector already bound');
    return;
  }

  const rawInitialId =
    globalThis.currentAppContextId || api.getStoredAppContextId() || select.value || 'editor';
  const initialId = api.normalizeEnabledAppContextId(rawInitialId);

  if (rawInitialId !== initialId) {
    try { log(`CTX hidden mode redirected from=${rawInitialId} to=journal`); } catch {}
  }

  applyAppContextUi(initialId, 'context boot');

  select.addEventListener('change', async () => {
    const nextId = api.normalizeEnabledAppContextId(select.value);

    try {
      log(`CTX selector change: nextId=${nextId}`);
    } catch {}

    // ACT G2B: Before a context switch that replaces editor content, run the
    // Report leave decision. Cancel keeps the Report active and resets the
    // selector to the actual current context.
    if (typeof globalThis.guardUnsavedReportBeforeDocumentSwitch === 'function') {
      const guard = await globalThis.guardUnsavedReportBeforeDocumentSwitch();
      if (!guard || guard.ok !== true) {
        try {
          log(`CTX selector change: blocked reason=${guard?.reason || 'unknown'}`);
        } catch {}
        const actual = api.normalizeEnabledAppContextId(globalThis.currentAppContextId);
        if (select.value !== actual) {
          select.value = actual;
        }
        return;
      }
      // Approved transition: clear Report identity at the safe activation boundary.
      globalThis.clearReportIdentityAfterTransition?.();
    }

    // R-MULTI1: switching modes must NOT prompt to save/discard.
    // Each mode keeps its own unsaved session state.
    captureCurrentModeSession('before context switch');
    applyAppContextUi(nextId, 'context switch');
    restoreModeSession(nextId, 'after context switch');
  });

  select.__bound = true;
  logContextState('selector wired');
}

wireAppContextSelector();

syncToolbarHeight();
setShowHideLabel('btnLogs', logs.style.display === 'block', 'Logs');
syncToolbarHeight();

// ================================
// CLEAN DRAFT: clean the draft so it doesnt request more to be recovered
// ================================

function clearCurrentDraftAction() {
  try {
    clearDraft(currentFileName);

    showToast(`Draft cleared ✓ ${currentFileName}`, 'ok', 2200);

    try {
      log(`Auto-save: draft manually cleared for ${currentFileName}`);
    } catch {}
  } catch (e) {
    const msg = e?.message || String(e);
    showToast('Clear draft error: ' + msg, 'error', 3200);

    try {
      log('❌ clearCurrentDraftAction failed: ' + msg);
    } catch {}
  }
}

// ================================
// AUTO‑SAVE: check for draft on load & start timer
// ================================
const restored = checkAndRestoreDraft(currentFileName);
if (restored) {
  // If restored, render immediately to reflect the draft content
  globalThis.MME_RENDER?.renderNow?.('draft restore render()');
} else {
  // Normal initial render
  setStatus(modeLabel());
  updateDocumentTitle();
  __ensureMarkmapBoot();
  globalThis.MME_RENDER?.renderNow?.('boot render()');
  setTimeout(() => globalThis.MME_RENDER?.renderNow?.('boot delayed render()'), 1000);
}

wireHelpOverlay?.();

startAutoSave();

// Boot contract (Welcome precedence over What's New):
// - If Welcome must display on this boot: show Welcome, suppress automatic
//   What's New for this boot, do NOT mark the release as seen.
// - On a later boot, if the current release remains unseen: show What's New once.
// - Welcome and What's New never display simultaneously (separate overlays,
//   separate storage/acknowledgment state).
maybeShowWelcomeOverlay();
try {
  if (typeof window.shouldShowWelcome === 'function' && window.shouldShowWelcome()) {
    log?.('Release: Welcome shown; automatic What\'s New suppressed for this boot');
  } else if (typeof window.showWhatsNewIfNeeded === 'function') {
    var __whatsNewShown = window.showWhatsNewIfNeeded();
    log?.('Release: automatic What\'s New shown=' + String(!!__whatsNewShown));
  }
} catch {}

// Debounced rendering via MME_RENDER (R-SPLIT4 + R-RENDER1)
const RENDER_DEBOUNCE_MS = 1000;
md.addEventListener('input', () => {
  // Fix 6: Suppress programmatic dirty when __programmaticTextChange > 0
  if (typeof __programmaticTextChange === 'number' && __programmaticTextChange > 0) {
    return;
  }
  dirty = true;
  renderWorkspaceDocumentStatus();
  setStatus(modeLabel() + ' (modified)');
  updateDocumentTitle();
  globalThis.MME_RENDER?.scheduleRender?.('editor input');
});

md.addEventListener('blur', () => {
  if (window.__suppressBlurRenderUntil && Date.now() < window.__suppressBlurRenderUntil) {
    log('Editor blur suppressed (map interaction)');
    window.__suppressBlurRenderUntil = 0;
    return;
  }
  log('Editor blur -> rendering immediately');
  globalThis.MME_RENDER?.renderNow?.('editor blur');
});

window.addEventListener('beforeunload', (ev) => {
  const s = getCurrentViewState();
  if (s) saveViewState(s, 'beforeunload');
  // Auto‑save will have saved recently, but we also save now for safety
  saveDraft();
  if (!dirty) return;
  ev.preventDefault();
  ev.returnValue = '';
  log('beforeunload: blocked due to dirty=true');
});

// ================================
// End of APP SCRIPT
// ================================
