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


function setStatus(s) {
  saveStatus.textContent = s || '';
}

function wireLogsPanelControls() {
  const btnCopyLogs = document.getElementById('btnCopyLogs');
  const btnClearLogs = document.getElementById('btnClearLogs');
  const btnCloseLogs = document.getElementById('btnCloseLogs');

  if (btnCopyLogs && !btnCopyLogs.__bound) {
    btnCopyLogs.addEventListener('click', async (event) => {
      event.preventDefault();
      event.stopPropagation();

      try {
        const text = logBox?.textContent || '';
        await navigator.clipboard.writeText(text);
        showToast?.('Logs copied', 'ok', 1400);
        log?.('Logs copied to clipboard');
      } catch (e) {
        showToast?.('Could not copy logs', 'error', 2200);
        log?.(`Copy logs failed: ${e?.message || e}`);
      }
    });

    btnCopyLogs.__bound = true;
  }

  if (btnClearLogs && !btnClearLogs.__bound) {
    btnClearLogs.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();

      if (logBox) {
        logBox.textContent = '';
      }

      log?.('Logs cleared');
    });

    btnClearLogs.__bound = true;
  }

  if (btnCloseLogs && !btnCloseLogs.__bound) {
    btnCloseLogs.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();

      if (logs) {
        logs.style.display = 'none';
      }
    });

    btnCloseLogs.__bound = true;
  }

  log?.('Logs panel controls wired');
}

function confirmDiscardIfDirty() {
  if (!dirty) return true;
  return confirm('Current document has unsaved changes. Discard?');
}

// Update Ready (0.6.1): the single application-owned reload-safety
// coordinator. The PWA update module (js/pwa/update-ready.js) consumes only
// the returned enum and never inspects dirty state, file handles, Report
// identity, Draw.io state, recovery drafts, or external stale state.
// Returns one of:
//   'proceed-clean' | 'proceed-after-save' | 'proceed-after-discard'
//   | 'cancel' | 'failure'
// Uses the existing coordinated Save / Discard / Cancel decision owner
// (resolveSaveDiscardCancelDecision) and the existing Save owner (saveSmart).
// Draw.io / in-memory session state is intentionally NOT reset here; the
// authorized page reload discards it naturally.
async function resolveBeforeApplicationReload(options) {
  const reason = (options && options.reason) || 'reload';
  log?.(`ReloadSafety: resolve reason=${reason}`);

  // Clean document (and any capability-gated clean surface): proceed.
  if (!dirty) {
    return 'proceed-clean';
  }

  // Dirty document / unsaved virtual Report: one coordinated decision using
  // the accepted Save / Discard / Cancel owner. No second generic prompt.
  const decision = resolveSaveDiscardCancelDecision({
    saveMessage: 'Save before reloading MarkmapEditor?',
    discardMessage: 'Discard the unsaved changes and reload MarkmapEditor?',
  });

  if (decision.action === 'cancel') {
    return 'cancel';
  }

  if (decision.action === 'discard') {
    // Discard authorizes reload without saving; dirty state and recovery
    // drafts are owned by their existing paths and are not forced here.
    return 'proceed-after-discard';
  }

  // Save: proceed only after successful physical persistence.
  let saveResult = null;
  try {
    saveResult = await saveSmart();
  } catch (err) {
    log?.(`ReloadSafety: save threw ${String(err)}`);
    return 'failure';
  }

  if (saveResult && saveResult.ok) {
    return 'proceed-after-save';
  }

  // Existing saveSmart() failure taxonomy: unavailable capability, canceled
  // Save As, permission denial, or physical write failure.
  const saveReason = (saveResult && saveResult.reason) || 'unknown';
  log?.(`ReloadSafety: save not ok reason=${saveReason}`);
  if (saveReason === 'canceled' || saveReason === 'cancelled' || saveReason === 'abort') {
    return 'cancel';
  }
  return 'failure';
}
// ACT G1: Decision helper for Report generation when the current source is dirty.
// Uses two sequential window.confirm calls and returns one of:
//   { action: 'save' }    — Save before generating the Report
//   { action: 'discard' } — Discard current unsaved changes and generate the Report
//   { action: 'cancel' }  — Cancel Report generation (no changes)
// Does not use window.prompt, modals, or CSS.
// ACT G2: Accepts optional alternate messages so the same helper can be reused
// when leaving an unsaved Report through openWorkspaceFile().
function resolveSaveDiscardCancelDecision(options) {
  options = options || {};
  const saveMessage = options.saveMessage || 'Save before generating the Report?';
  const discardMessage =
    options.discardMessage || 'Discard the current unsaved changes and generate the Report?';

  // First confirmation: save first, or handle unsaved changes.
  if (confirm(saveMessage)) {
    return { action: 'save' };
  }

  // Second confirmation: discard current unsaved changes and continue.
  if (confirm(discardMessage)) {
    return { action: 'discard' };
  }

  // Cancel: no changes.
  return { action: 'cancel' };
}

// ACT G2: Guard for leaving an unsaved virtual Report through a physical open.
// Called at the global main.js openWorkspaceFile() boundary only.
// Qualification: Report identity must be an unsaved virtual Report.
// Returns:
//   { ok: true,  action: 'saved' | 'discarded' | 'not-report' }
//   { ok: false, cancelled: true,  reason: 'report-navigation-cancelled' }
//   { ok: false, cancelled: false, reason: 'report-save-failed' }
// This helper never opens the requested physical target.
async function guardUnsavedReportBeforePhysicalOpen() {
  const session = __virtualReportSession;

  const isUnsavedVirtualReport = Boolean(
    session &&
      session.kind === 'report' &&
      session.virtual === true &&
      session.saved === false
  );

  if (!isUnsavedVirtualReport) {
    return { ok: true, action: 'not-report' };
  }

  const decision = resolveSaveDiscardCancelDecision({
    saveMessage: 'The current Report has not been saved.\n\nSave before leaving?',
    discardMessage: 'Discard this Report and continue?',
  });

  if (decision.action === 'save') {
    // Preserve current identity values; they are only mutated after a real save.
    const saveResult = await saveSmart();

    if (!saveResult || saveResult.ok !== true) {
      log?.(`Report: G2 guard save did not succeed — physical open blocked (${saveResult?.reason || 'unknown'})`);
      return {
        ok: false,
        cancelled: false,
        reason: 'report-save-failed',
      };
    }

    // saveSmart() already updates Report identity to virtual=false, saved=true (ACT G1).
    return { ok: true, action: 'saved' };
  }

  if (decision.action === 'discard') {
    // Intentionally discard the current Report draft.
    // Clear only the current Report draft; never Journal/Concept drafts.
    try {
      clearDraft(currentFileName);
    } catch (e) {
      log?.(`Report: G2 draft clear failed: ${e?.message || e}`);
    }
    log?.('Report: G2 discard approved — draft discarded');
    return { ok: true, action: 'discarded' };
  }

  // decision.action === 'cancel'
  log?.('Report: G2 physical open cancelled by user');
  return {
    ok: false,
    cancelled: true,
    reason: 'report-navigation-cancelled',
  };
}

// ACT G2B: Thin wrapper so auxiliary document-switch paths (context selector,
// Today, New Concept) can reuse the exact same Report leave decision without
// renaming the existing physical-open guard. Delegates directly.
async function guardUnsavedReportBeforeDocumentSwitch() {
  return guardUnsavedReportBeforePhysicalOpen();
}

// ACT G2B: Qualification helper for an unsaved virtual Report.
// Returns true only when Report identity is kind=report, virtual=true, saved=false.
function isUnsavedReportActive() {
  const session = __virtualReportSession;
  return Boolean(
    session &&
      session.kind === 'report' &&
      session.virtual === true &&
      session.saved === false
  );
}

// ACT G2B: Clear Report identity at the safe target-activation boundary and
// refresh Report panel visibility so Generate re-enables. Preserves Report
// panel configuration (dates, Project mode, sections, Report Notes).
function clearReportIdentityAfterTransition() {
  if (__virtualReportSession && __virtualReportSession.kind === 'report') {
    __virtualReportSession = null;
    log?.('Report: identity cleared after auxiliary transition');
    // ACT H3: discard any stale reconciliation session with it.
    try {
      globalThis.MME_DRAWIO_REPORT_PANEL?.resetSession?.('navigation');
    } catch {}
  }
  try {
    globalThis.MME_REPORT_PANEL?.refresh?.();
  } catch (e) {
    log?.(`Report: panel refresh after transition failed: ${e?.message || e}`);
  }
}

// ACT G2C: Narrow saved-Report recognition helper.
// Returns true only when the Markdown begins with a valid leading frontmatter
// block that explicitly contains the exact field "type: report".
// Reuses the existing frontmatter parser (parseSimpleYamlFrontmatter) when
// available. Does NOT identify Reports from filename, title, headings, or
// suggested-filename patterns. Does NOT parse Report sections, tables, Tasks,
// Projects, or Template Fields.
function isSavedReportMarkdown(text) {
  const source = String(text || '');

  // Require a leading frontmatter block.
  if (!/^\uFEFF?\s*---\s*\n/.test(source)) {
    return false;
  }

  let data = null;

  try {
    if (typeof globalThis.parseSimpleYamlFrontmatter === 'function') {
      const parsed = globalThis.parseSimpleYamlFrontmatter(source);
      data = parsed && typeof parsed === 'object' ? parsed.data : null;
    }
  } catch (e) {
    log?.(`Report: G2C frontmatter parse failed: ${e?.message || e}`);
  }

  if (!data || typeof data !== 'object') {
    return false;
  }

  // Exact field match: type: report (case-insensitive value, trimmed).
  const typeValue = String(data.type ?? '').trim().toLowerCase();
  return typeValue === 'report';
}

function setWritableHandleForCurrentFile(handle) {
  activateWritableHandle({ handle: handle || null, reason: 'setWritableHandleForCurrentFile' });
}

// ACT B: Shared programmatic text suppression helper.
// Uses the same lexical counter that the input handler reads.
// Supports nested calls; try/finally prevents stuck suppression after exceptions.
function runProgrammaticTextChange(callback) {
  __programmaticTextChange += 1;
  try {
    return callback();
  } finally {
    __programmaticTextChange -= 1;
  }
}

function openTextDocument({ text, fileName, fileHandle = null, lastModified = 0, reason = 'openTextDocument' }) {
  // Common writable-handle activation owner: stops the previous Hot Reload
  // timer, assigns/clears the handle, advances the handle generation, primes
  // the new file's authoritative lastModified (using the provided value when
  // available), and clears stale external state before polling restarts.
  activateWritableHandle({
    handle: fileHandle,
    fileName: fileName || 'journal.md',
    lastModified,
    reason,
  });

  // ACT B: Wrap text mutation with suppression helper to prevent false dirty.
  runProgrammaticTextChange(() => {
    md.value = text || '';

    if (typeof window.__cmSetText === 'function') {
      window.__cmSetText(md.value);
    }
  });

  dirty = false;
  externalStale = false;
  externalStaleModified = 0;

  // ACT G / T1B: capture the post-open Task baseline so the next physical Save
  // can reconcile checkbox changes. Report documents are excluded internally.
  captureTaskBaseline();

  setStatus(modeLabel());
  updateDocumentTitle();

  hasAutoFitted = false;
  // ACT 5C source-ready: hand the activation completion promise to the open
  // path (ignored by every other caller of openTextDocument).
  return render(reason);
}

// ACT G: Open a virtual unsaved Report document.
// Transaction order: validate -> dirty decision -> clear physical state -> set editor -> render.
// ACT G1: No previous source session is captured. The physical source file is
// handled directly by saveSmart() (save action) or left untouched (discard action).
// ACT G: Report document identity check. Returns false when a Report is active.
function canGenerateReport() {
  return !(__virtualReportSession && __virtualReportSession.kind === 'report');
}

// ACT H3: Draw.io reconciliation availability. True only while a Report
// document is active (virtual unsaved, saved, or reopened saved Report).
// Independent of canGenerateReport() — the two have opposite availability rules.
let __lastCanReconcileLog = null;
function canReconcileDrawioReport() {
  const session = __virtualReportSession;
  const kind = session?.kind || 'none';
  const virtual = session && typeof session.virtual !== 'undefined' ? String(session.virtual) : 'none';
  const savedVal = session && typeof session.saved !== 'undefined' ? String(session.saved) : 'none';
  const result = Boolean(session && session.kind === 'report');
  // Temporary structural diagnostic (verify-only); log only on change.
  const sig = `${kind}|${virtual}|${savedVal}|${result}`;
  if (sig !== __lastCanReconcileLog) {
    __lastCanReconcileLog = sig;
    log?.(`Report: canReconcile Draw.io kind=${kind} virtual=${virtual} saved=${savedVal} result=${result}`);
  }
  return result;
}

// ACT H3: Canonical editor update for Template Fields insertion.
// Uses runProgrammaticTextChange + __cmSetText, marks dirty once, updates
// status/title, renders once. Preserves Report identity, currentSaveHandle,
// currentFileName, Report Notes configuration, and the H3 template session.
function applyDrawioReportMarkdown(text) {
  const nextText = String(text == null ? '' : text);
  if (nextText === md.value) {
    return { changed: false };
  }
  runProgrammaticTextChange(() => {
    md.value = nextText;
    if (typeof window.__cmSetText === 'function') {
      window.__cmSetText(nextText);
    }
  });
  dirty = true;
  setStatus(modeLabel());
  updateDocumentTitle();
  render('drawio-report-template-fields');
  log?.('DrawioReport: editor updated through canonical setter');
  return { changed: true };
}

// ACT H3: Read-only Draw.io template picker. Temporary H3 input only —
// never touches currentSaveHandle, currentFileName, WORKSPACE_STATE.activeFile,
// Navigation History, Hot Reload, Report identity, or editor content.
async function pickDrawioTemplateFile() {
  // ACT H4.1 — Android/Chrome compatibility: .drawio files are commonly
  // classified by the device file manager as application/octet-stream
  // (displayed as BIN). Extension-to-MIME mapping avoids duplicate-extension
  // rejection by Chromium. All files stays available (excludeAcceptAllOption
  // is deliberately not set). Content remains validated by H2 afterwards;
  // file.type is never trusted as proof of validity.
  const acceptTypes = [
    {
      description: 'Draw.io templates',
      accept: {
        'application/xml': ['.xml'],
        'application/octet-stream': ['.drawio'],
      },
    },
  ];
  // Narrow assessment normalization only: optional UTF-8 BOM and leading
  // whitespace. Declaration-led XML is NOT altered here; H2 content
  // validation remains authoritative.
  const normalizeTemplateText = (text) =>
    String(text == null ? '' : text)
      .replace(/^\uFEFF/, '')
      .replace(/^\s+/, '');
  try {
    if (window.isSecureContext && 'showOpenFilePicker' in window) {
      try {
        const [handle] = await window.showOpenFilePicker({
          types: acceptTypes,
          multiple: false,
        });
        const file = await handle.getFile();
        const text = await file.text();
        return { ok: true, name: file.name, text: normalizeTemplateText(text) };
      } catch (e) {
        if (e && (e.name === 'AbortError' || e.name === 'NotAllowedError')) {
          return { ok: false, reason: 'cancelled' };
        }
        // Fall through to the input fallback for other picker errors.
      }
    }
    // Fallback: hidden file input (read-only, no writable handle).
    const picked = await new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.drawio,.xml,application/xml,text/xml,application/octet-stream';
      let settled = false;
      const done = (value) => {
        if (settled) return;
        settled = true;
        resolve(value);
      };
      input.addEventListener('change', () => {
        done(input.files && input.files[0] ? input.files[0] : null);
      });
      // Cancel detection is heuristic; treat window focus without change as cancel.
      window.addEventListener(
        'focus',
        () => {
          setTimeout(() => done(null), 300);
        },
        { once: true }
      );
      input.click();
    });
    if (!picked) {
      return { ok: false, reason: 'cancelled' };
    }
    try {
      const text = await picked.text();
      return { ok: true, name: picked.name, text: normalizeTemplateText(text) };
    } catch (e) {
      log?.(`DrawioReport: template read failed: ${e?.message || e}`);
      return { ok: false, reason: 'read-failed' };
    }
  } catch (e) {
    log?.(`DrawioReport: template picker failed: ${e?.message || e}`);
    return { ok: false, reason: 'read-failed' };
  }
}

// ACT H4: Narrow output-delivery adapter. Save As via showSaveFilePicker when
// available; Blob download fallback only when the picker path is unavailable.
// Never touches currentSaveHandle, currentFileName, dirty state, drafts,
// Navigation History, WORKSPACE_STATE.activeFile, or Hot Reload ownership.
// The generated .drawio file is a separate artifact and never becomes the
// current MarkmapEditor document.
async function saveDrawioOutput({ xml, suggestedFilename, mode }) {
  const outputXml = String(xml == null ? '' : xml);
  const name = String(suggestedFilename || 'report-visual.drawio');
  if (!outputXml.trim()) {
    log?.('DrawioReport: output failed reason=empty-output');
    return { ok: false, cancelled: false, reason: 'write-failed', error: 'empty xml' };
  }

  // Primary path: Save As picker.
  if (savePickerUsable()) {
    let handle = null;
    try {
      handle = await window.showSaveFilePicker({
        suggestedName: name,
        types: [
          {
            description: 'Draw.io diagram',
            accept: { 'text/xml': ['.drawio'] },
          },
        ],
      });
      const writable = await handle.createWritable();
      await writable.write(new Blob([outputXml], { type: 'text/xml;charset=utf-8' }));
      await writable.close();
      // Deliberately NOT assigned to currentSaveHandle and not registered
      // anywhere else as document state.
      log(`DrawioReport: output saved filename=${name} method=picker${mode ? ` mode=${mode}` : ''}`);
      return { ok: true, filename: name, method: 'picker' };
    } catch (e) {
      if (e && e.name === 'AbortError') {
        // Normal user cancellation of the dialog — never an error surface.
        log('DrawioReport: output cancelled');
        return { ok: false, cancelled: true, reason: 'cancelled' };
      }
      if (e && e.name === 'NotAllowedError') {
        // Permission-denied or write failure — a structured failure,
        // NOT cancellation and NOT success. No automatic download fallback.
        log(`DrawioReport: output failed reason=write-failed error=${e?.message || e}`);
        showToast?.('Saving the Draw.io file was not permitted. Please try again.', 'error', 4500);
        return { ok: false, cancelled: false, reason: 'write-failed', error: e?.message || e };
      }
      // Any other picker/write failure stays a structured failure too.
      log(`DrawioReport: output failed reason=write-failed error=${e?.name || ''} ${e?.message || e}`);
      showToast?.('Writing the Draw.io file failed. Please try again.', 'error', 4500);
      return { ok: false, cancelled: false, reason: 'write-failed', error: e?.message || e };
    }
  }

  // Fallback path: environment has no usable Save As picker.
  try {
    const blob = new Blob([outputXml], { type: 'text/xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    log(`DrawioReport: output delivered filename=${name} method=download${mode ? ` mode=${mode}` : ''}`);
    return { ok: true, filename: name, method: 'download' };
  } catch (e) {
    log(`DrawioReport: output failed reason=download-failed error=${e?.message || e}`);
    showToast?.('The Draw.io download could not be started.', 'error', 4500);
    return { ok: false, cancelled: false, reason: 'download-failed', error: e?.message || e };
  }
}

// ACT H3: Register adapters with the reconciliation panel module.
function configureDrawioReportPanel() {
  try {
    globalThis.MME_DRAWIO_REPORT_PANEL?.configure?.({
      getMarkdown: () => md.value,
      setMarkdown: applyDrawioReportMarkdown,
      isReportDocument: canReconcileDrawioReport,
      getCurrentFileName: () => currentFileName,
      pickTemplateFile: pickDrawioTemplateFile,
      saveDrawioOutput,
      showToast,
      log,
    });
  } catch (e) {
    log?.(`DrawioReport: adapter configuration failed: ${e?.message || e}`);
  }
}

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

// ACT: One coordinated Save / Discard / Cancel decision when creating a new
// Report while an existing Report is active (Generate New Report).
// Returns:
//   { ok: true,  action: 'saved' | 'discarded' }  after the old Report is cleared
//   { ok: true,  action: 'not-report' }            no active Report
//   { ok: false, cancelled: true,  reason: 'report-navigation-cancelled' }
//   { ok: false, cancelled: false, reason: 'report-save-failed' }
// A clean active Report (no dirty edits) proceeds directly without a prompt.
// On proceed it clears the previous Report identity and its Draw.io session so
// reconciliation from the old Report never leaks into the new one. This helper
// never opens the new Report nor mutates the new configuration.
async function resolveActiveReportForNewReport() {
  const session = __virtualReportSession;
  if (!session || session.kind !== 'report') {
    return { ok: true, action: 'not-report' };
  }

  // Clean Report: no lifecycle decision needed — clear it and proceed.
  if (!dirty) {
    __virtualReportSession = null;
    try {
      globalThis.MME_DRAWIO_REPORT_PANEL?.resetSession?.('navigation');
    } catch {}
    return { ok: true, action: 'discarded' };
  }

  const decision = resolveSaveDiscardCancelDecision({
    saveMessage: 'The current Report has not been saved.\n\nSave before creating a new Report?',
    discardMessage: 'Discard the current Report and create a new one?',
  });

  if (decision.action === 'cancel') {
    log?.('Report: new-generation cancelled — current Report unchanged');
    return { ok: false, cancelled: true, reason: 'report-navigation-cancelled' };
  }

  if (decision.action === 'save') {
    const saveResult = await saveSmart();
    if (!saveResult || saveResult.ok !== true) {
      log?.(`Report: new-generation save did not succeed (${saveResult?.reason || 'unknown'})`);
      return { ok: false, cancelled: false, reason: 'report-save-failed' };
    }
  } else if (decision.action === 'discard') {
    try {
      clearDraft(currentFileName);
    } catch (e) {
      log?.(`Report: new-generation draft clear failed: ${e?.message || e}`);
    }
  }

  // Clear the previous Report identity + its Draw.io session.
  if (__virtualReportSession && __virtualReportSession.kind === 'report') {
    __virtualReportSession = null;
    try {
      globalThis.MME_DRAWIO_REPORT_PANEL?.resetSession?.('navigation');
    } catch {}
  }

  return { ok: true, action: decision.action === 'save' ? 'saved' : 'discarded' };
}

async function openVirtualReport(preparedResult) {
  if (!preparedResult || typeof preparedResult !== 'object') {
    showToast?.('Report preparation failed: invalid result', 'error', 3000);
    log?.('Report: openVirtualReport blocked — invalid preparedResult');
    return { ok: false, reason: 'invalid-result', error: 'Report preparation failed: invalid result' };
  }

  const markdown = String(preparedResult.markdown || '');
  const suggestedFilename = String(preparedResult.suggestedFilename || 'quick-report.md');

  if (!markdown) {
    showToast?.('Report preparation failed: empty markdown', 'error', 3000);
    log?.('Report: openVirtualReport blocked — empty markdown');
    return { ok: false, reason: 'empty-markdown', error: 'Report preparation failed: empty markdown' };
  }

  // 0. A Report is already active — this is now "Generate New Report". Run the
  //    coordinated Save / Discard / Cancel decision for the CURRENT Report, then
  //    proceed to replace it only if the user approves. The new configuration is
  //    validated and prepared by the panel (prepareReport) BEFORE this point, so
  //    an invalid new config never discards the active Report.
  if (__virtualReportSession && __virtualReportSession.kind === 'report') {
    const decision = await resolveActiveReportForNewReport();
    if (!decision || decision.ok !== true) {
      log?.(
        `Report: new-generation blocked reason=${decision?.reason || 'report-guard'} cancelled=${Boolean(decision?.cancelled)}`
      );
      showToast?.('Report generation canceled — current Report unchanged.', 'warn', 3000);
      return {
        ok: false,
        cancelled: decision?.cancelled === true,
        reason: decision?.reason || 'report-already-active',
        error: 'The current Report was not changed.',
      };
    }
    log?.(`Report: prior Report resolved with action=${decision.action}; creating new virtual Report`);
  }

  // 1. Dirty-source decision using resolveSaveDiscardCancelDecision().
  //    - clean source: no confirmation needed, proceed directly.
  //    - save:       await saveSmart(); continue only if result.ok === true.
  //    - discard:    continue without saving the current source edits.
  //    - cancel:     change nothing; do NOT open the Report.
  if (dirty) {
    const decision = resolveSaveDiscardCancelDecision();

    if (decision.action === 'cancel') {
      log?.('Report: activation canceled by user');
      showToast?.('Report generation canceled', 'warn', 2000);
      return { ok: false, reason: 'canceled', error: 'Report generation canceled by user' };
    }

    if (decision.action === 'save') {
      log?.('Report: saving current source before activation');
      const saveResult = await saveSmart();
      if (!saveResult || saveResult.ok !== true) {
        log?.('Report: activation blocked — save did not succeed');
        showToast?.('Report generation canceled — current document was not saved', 'warn', 2600);
        return { ok: false, reason: 'save-failed', error: 'Current document was not saved' };
      }
      log?.('Report: current source saved OK; proceeding with activation');
    }

    // decision.action === 'discard': continue without saving.
  }

  // 2. Verify required editor/session APIs.
  if (!md || typeof md.value === 'undefined') {
    showToast?.('Report activation failed: editor unavailable', 'error', 3000);
    log?.('Report: activation failed — md element missing');
    return { ok: false, reason: 'editor-unavailable', error: 'Editor unavailable' };
  }

  // 3. Prepare Report identity (ACT G1: saved=false for virtual Reports).
  const reportIdentity = {
    kind: 'report',
    virtual: true,
    saved: false,
    sourcePath: null,
    suggestedFilename,
    generatedAt: new Date().toISOString(),
    reportRange: {
      startDate: preparedResult.dictionary?.range?.startDate || '',
      endDate: preparedResult.dictionary?.range?.endDate || '',
    },
  };

  try {
    // 4. Clear active workspace source identity.
    if (globalThis.WORKSPACE_STATE) {
      globalThis.WORKSPACE_STATE.activeFile = null;
    }

    // 5. Clear physical handle.
    activateWritableHandle({ handle: null, reason: 'openVirtualReport' });

    // 6. Clear Task baseline (Report documents are excluded from ACT D).
    __taskBaseline = null;

    // 7. Set virtual Report session identity.
    __virtualReportSession = reportIdentity;

    // 8. Replace editor content using the canonical setter.
    runProgrammaticTextChange(() => {
      md.value = markdown;
      if (typeof window.__cmSetText === 'function') {
        window.__cmSetText(markdown);
      }
    });

    // 9. Set Report filename.
    currentFileName = suggestedFilename;

    // 10. Mark dirty (Report is unsaved).
    dirty = true;

    // 11. Update UI and render.
    setStatus(modeLabel());
    updateDocumentTitle();
    render('openVirtualReport');

    // 12. Refresh workspace panels to reflect no active workspace file.
    globalThis.persistActiveWorkspaceFile?.();
    window.updateWorkspaceActiveFileHighlight?.();
    renderWorkspaceActivePanel?.();
    renderWorkspaceRelatedPanel?.();
    renderWorkspaceTasksPanel?.();

    // ACT H3: refresh the Report panel so the Draw.io enablement reflects the
    // now-active Report identity (virtual unsaved Report).
    try {
      globalThis.MME_REPORT_PANEL?.refresh?.();
    } catch (e) {
      log?.(`Report: H3 refresh after activation failed: ${e?.message || e}`);
    }

    log?.(`Report: opened virtual report filename=${suggestedFilename}`);

    return {
      ok: true,
      identity: reportIdentity,
      filename: suggestedFilename,
      virtual: true,
      saved: false,
    };
  } catch (e) {
    const msg = e?.message || String(e);
    log?.(`Report: activation failed: ${msg}`);

    // Defensive rollback: release the Report identity so a retry is possible.
    __virtualReportSession = null;
    activateWritableHandle({ handle: null, reason: 'openVirtualReport rollback' });

    showToast?.('Report activation failed', 'error', 3500);
    return { ok: false, reason: 'activation-error', error: msg };
  }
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

async function resetServiceWorkerAndCaches() {
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      for (const reg of regs) {
        await reg.unregister();
      }
    }

    if ('caches' in window) {
      const keys = await caches.keys();
      for (const key of keys) {
        await caches.delete(key);
      }
    }

    showToast?.('Cache cleared. Reloading...', 'ok', 1600);
    log?.('PWA: service workers unregistered and caches cleared');

    setTimeout(() => {
      location.reload();
    }, 500);
  } catch (e) {
    showToast?.('Could not clear cache', 'error', 2600);
    log?.(`PWA: cache reset failed: ${e?.message || e}`);
  }
}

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

function showToast(message, type = 'ok', ms = 2200) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.classList.remove('ok', 'download', 'error', 'show');
  el.classList.add(type);
  el.textContent = message;
  el.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove('show');
  }, ms);
}

// ================================
// Template Modal Editor (multiline)
// ================================
function tplEditModalOpen({ title = 'Edit template', initial = '', onSave }) {
  const modal = document.getElementById('tplModal');
  const titleEl = document.getElementById('tplModalTitle');
  const textEl = document.getElementById('tplModalText');
  const btnSave = document.getElementById('tplModalSave');
  const btnCancel = document.getElementById('tplModalCancel');

  if (!modal || !titleEl || !textEl || !btnSave || !btnCancel) {
    showToast('Template editor UI missing', 'error', 3000);
    return;
  }

  titleEl.textContent = title;
  textEl.value = String(initial ?? '');

  function close() {
    modal.style.display = 'none';
    btnSave.onclick = null;
    btnCancel.onclick = null;
    modal.onclick = null;
    document.removeEventListener('keydown', onKey);
  }

  function onKey(e) {
    if (e.key === 'Escape') close();
    // Ctrl/Cmd+Enter to save
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      trySave();
    }
  }

  function trySave() {
    const val = textEl.value;
    if (typeof onSave === 'function') onSave(val);
    close();
  }

  btnCancel.onclick = close;
  btnSave.onclick = trySave;

  // Click outside panel closes
  modal.onclick = (e) => {
    if (e.target === modal) close();
  };

  document.addEventListener('keydown', onKey);
  modal.style.display = 'block';
  setTimeout(() => textEl.focus(), 0);
}

// ================================
// Recent files (menu + IndexedDB handles)
// ================================
const RECENTS_DB = 'markmap-recents-db';
const RECENTS_STORE = 'recents';
const RECENTS_KEY = 'recentFiles:v1';
const RECENTS_MAX = 10;

function idbOpenRecents() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(RECENTS_DB, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(RECENTS_STORE)) db.createObjectStore(RECENTS_STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGetRecents(key) {
  try {
    const db = await idbOpenRecents();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(RECENTS_STORE, 'readonly');
      const store = tx.objectStore(RECENTS_STORE);
      const r = store.get(key);
      r.onsuccess = () => resolve(r.result ?? null);
      r.onerror = () => reject(r.error);
    });
  } catch {
    return null;
  }
}

async function idbSetRecents(key, value) {
  try {
    const db = await idbOpenRecents();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(RECENTS_STORE, 'readwrite');
      const store = tx.objectStore(RECENTS_STORE);
      const r = store.put(value, key);
      r.onsuccess = () => resolve(true);
      r.onerror = () => reject(r.error);
    });
  } catch {
    return false;
  }
}

async function loadRecentFiles() {
  return (await idbGetRecents(RECENTS_KEY)) || [];
}

async function saveRecentFiles(list) {
  return await idbSetRecents(RECENTS_KEY, list);
}

async function addRecentFile(handle, name) {
  if (!handle) return;
  try {
    name = sanitizeRecentName(name);
    const list = await loadRecentFiles();
    const now = Date.now();
    const filtered = list.filter((x) => x && x.name !== name);
    filtered.unshift({ name, handle, ts: now });
    await saveRecentFiles(filtered.slice(0, RECENTS_MAX));
  } catch (e) {
    log(`⚠️ Recents: failed to store handle (${e?.message || e})`);
  }
}

async function ensureReadPermission(handle) {
  try {
    if (!handle?.queryPermission || !handle?.requestPermission) return true;
    const q = await handle.queryPermission({ mode: 'read' });
    if (q === 'granted') return true;
    if (q === 'prompt') {
      const r = await handle.requestPermission({ mode: 'read' });
      return r === 'granted';
    }
    return false;
  } catch {
    return false;
  }
}

const recentMenu = document.getElementById('recentMenu');

function hideRecentMenu() {
  if (recentMenu) recentMenu.style.display = 'none';
}

function positionRecentMenu() {
  try {
    const btn = document.getElementById('btnOpen');
    if (!btn || !recentMenu) return;
    const r = btn.getBoundingClientRect();
    const top = r.bottom + 6;
    const left = Math.max(8, Math.min(window.innerWidth - 300, r.left));
    recentMenu.style.top = top + 'px';
    recentMenu.style.left = left + 'px';
  } catch {}
}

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

async function openFromRecent(item) {
  if (!item?.handle) throw new Error('Recent item has no handle');

  const ok = await ensureReadPermission(item.handle);
  if (!ok) throw new Error('Permission denied to read recent file');

  const f = await item.handle.getFile();

  const text = await f.text();

  activateWritableHandle({
    handle: item.handle,
    fileName: f.name || item.name || 'markmap.md',
    lastModified: f.lastModified || 0,
    reason: 'openRecent',
  });

  md.value = text;
  if (window.__cmSetText) window.__cmSetText(md.value);

  dirty = false;
  setStatus(modeLabel());
  updateDocumentTitle();

  // ✅ RESTAURA DRAFT SE EXISTIR
  const restored = maybeRestoreDraftAfterOpen('openRecent');
  if (!restored) {
    hasAutoFitted = false;
    render('openRecent(writable) render()');
    globalThis.synchronizeDocumentModeSurface?.()?.catch?.(() => {});
    showToast(`Opened ✓ ${currentFileName}`, 'ok');
  }

  // ACT G / T1B: capture the post-open Task baseline so the next physical Save
  // can reconcile checkbox changes. Report documents are excluded internally.
  captureTaskBaseline();
}

function sanitizeRecentName(name) {
  return String(name || '')
    .replace(/\s+/g, ' ')
    .trim();
}

function makeMenuItem(text, onClick, { danger = false, icon = '' } = {}) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'menuItem' + (danger ? ' danger' : '');
  const ic = document.createElement('span');
  ic.className = 'menuIcon';
  ic.textContent = icon;
  const tx = document.createElement('span');
  tx.className = 'menuText';
  tx.textContent = text;
  el.appendChild(ic);
  el.appendChild(tx);
  el.onclick = onClick;
  return el;
}

function makeMenuHeader(text) {
  const el = document.createElement('div');
  el.className = 'menuHeader';
  el.textContent = text;
  return el;
}

function makeMenuSep() {
  const el = document.createElement('div');
  el.className = 'menuSep';
  return el;
}

// ================================
// Headers Menu (H ▾)
// ================================
const btnHeaders = document.getElementById('qiHeaders');
const headersMenu = document.getElementById('headersMenu');

function showHeadersMenu() {
  if (!btnHeaders || !headersMenu) return;

  const r = btnHeaders.getBoundingClientRect();
  headersMenu.style.top = r.bottom + 6 + 'px';
  headersMenu.style.left = Math.max(8, r.left) + 'px';
  headersMenu.innerHTML = '';

  headersMenu.appendChild(makeMenuHeader('Headers'));
  headersMenu.appendChild(makeMenuItem('H1  Title', () => __qiToggleHeading(1)));
  headersMenu.appendChild(makeMenuItem('H2  Section', () => __qiToggleHeading(2)));
  headersMenu.appendChild(makeMenuItem('H3  Subsection 1', () => __qiToggleHeading(3)));
  headersMenu.appendChild(makeMenuItem('H4  Subsection 2', () => __qiToggleHeading(4)));
  headersMenu.appendChild(makeMenuItem('H5  Subsection 3', () => __qiToggleHeading(5)));
  headersMenu.appendChild(makeMenuSep());
  headersMenu.appendChild(makeMenuItem('Remove heading', () => __qiToggleHeading(0)));

  headersMenu.style.display = 'flex';
}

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

function __addImageLog(msg) {
  try {
    log(msg);
  } catch {}
}

function __hideImageMenu() {
  if (__imageMenu) __imageMenu.style.display = 'none';
}

function __positionImageMenu() {
  try {
    if (!__btnAddImage || !__imageMenu) return;
    const r = __btnAddImage.getBoundingClientRect();
    const top = r.bottom + 6;
    const left = Math.max(8, Math.min(window.innerWidth - 320, r.left));
    __imageMenu.style.top = top + 'px';
    __imageMenu.style.left = left + 'px';
  } catch {}
}

function __filenameToAlt(name) {
  const base = String(name || 'image')
    .split(/[/\\]/)
    .pop();
  const dot = base.lastIndexOf('.');
  const noExt = dot > 0 ? base.slice(0, dot) : base;
  return noExt.replace(/[-_]+/g, ' ').trim() || 'image';
}

function __buildImgMd(alt, url) {
  const a = String(alt || '').trim() || 'image';
  const u = String(url || '').trim();
  if (!u) return '';
  return `![${a}](${u})`;
}

function __isDirectImageUrl(url) {
  try {
    const u = String(url || '').trim();
    if (!u) return false;
    if (/^data:image\//i.test(u)) return true;
    if (!/^https?:\/\//i.test(u)) return false;
    const parsed = new URL(u);
    const path = (parsed.pathname || '').toLowerCase();
    return /\.(png|jpe?g|gif|webp|svg|avif)$/.test(path);
  } catch {
    return false;
  }
}

// ================================
// Export Menu
// ================================
const btnExportMenu = document.getElementById('btnExportMenu');
const exportMenu = document.getElementById('exportMenu');

function hideExportMenu() {
  if (exportMenu) exportMenu.style.display = 'none';
}

function positionExportMenu() {
  try {
    if (!btnExportMenu || !exportMenu) return;

    const r = btnExportMenu.getBoundingClientRect();
    const top = r.bottom + 6;
    const left = Math.max(8, Math.min(window.innerWidth - 340, r.left));

    exportMenu.style.top = top + 'px';
    exportMenu.style.left = left + 'px';
  } catch {}
}

function isSlidesContext() {
  try {
    const ctxId =
      getSelectedAppContextId?.() ||
      document.documentElement.dataset.appContext ||
      localStorage.getItem('markmap:appContext') ||
      'editor';

    return ctxId === 'slides';
  } catch {
    return false;
  }
}

function showExportMenu() {
  try {
    if (!exportMenu) return;

    positionExportMenu();
    exportMenu.innerHTML = '';

    exportMenu.appendChild(makeMenuHeader('Export'));

    exportMenu.appendChild(
      makeMenuItem(
        'Mindmap SVG (.svg)',
        () => {
          hideExportMenu();
          exportMindmapSvg();
        },
        { icon: '🖼️' }
      )
    );

    exportMenu.appendChild(
      makeMenuItem(
        'HTML Preview (.html)',
        () => {
          hideExportMenu();
          exportHtmlPreview();
        },
        { icon: '🌐' }
      )
    );

    exportMenu.appendChild(makeMenuSep());

    if (isSlidesContext()) {
      exportMenu.appendChild(
        makeMenuItem(
          'Export Slides Markdown (.md)',
          () => {
            hideExportMenu();
            exportMarkdownDownload();
          },
          { icon: '📊' }
        )
      );

      exportMenu.appendChild(makeMenuSep());
    }

    exportMenu.appendChild(makeMenuHeader('SVG is static. HTML Preview is standalone.'));

    exportMenu.style.display = 'flex';
  } catch (e) {
    const msg = e?.message || String(e);
    try {
      log('❌ showExportMenu failed: ' + msg);
    } catch {}
    showToast('Export menu error: ' + msg, 'error', 3200);
  }
}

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

// ================================
// Templates (Org + My) — TEAM MODE v1
// - Org templates: read-only (shipped in this HTML)
// - My templates: user-managed (localStorage)
// - Duplicate Org → My: recommended governance
// - My templates survive app updates automatically (stable storage key)
// ================================
async function showRecentMenu() {
  if (!recentMenu) return;
  positionRecentMenu();
  const list = await loadRecentFiles();
  recentMenu.innerHTML = '';
  recentMenu.appendChild(
    makeMenuItem(
      'New document…',
      () => {
        hideRecentMenu();
        newDocument();
      },
      { icon: '🆕' }
    )
  );
  recentMenu.appendChild(makeMenuSep());
  recentMenu.appendChild(
    makeMenuItem(
      'Browse…',
      () => {
        hideRecentMenu();
        openSmart();
      },
      { icon: '📂' }
    )
  );
  recentMenu.appendChild(
    makeMenuItem(
      'Clear draft for current file',
      () => {
        hideRecentMenu();
        clearCurrentDraftAction();
      },
      { icon: '🧹' }
    )
  );
  recentMenu.appendChild(makeMenuSep());
  recentMenu.appendChild(makeMenuHeader(list.length ? 'Recent files' : 'No recent files yet'));
  const listWrap = document.createElement('div');
  listWrap.className = 'menuList';
  for (const item of list) {
    const displayName = sanitizeRecentName(item.name);
    listWrap.appendChild(
      makeMenuItem(
        displayName,
        async () => {
          hideRecentMenu();
          try {
            await openFromRecent(item);
          } catch (err) {
            const msg = err?.message || String(err);
            setStatus(`Open error: ${msg}`);
            showToast(`Open error: ${msg}`, 'error', 3500);
            log(`❌ openFromRecent failed: ${msg}`);
          }
        },
        { icon: '📄' }
      )
    );
  }
  recentMenu.appendChild(listWrap);
  if (list.length) {
    recentMenu.appendChild(makeMenuSep());
    recentMenu.appendChild(
      makeMenuItem(
        'Clear recent files',
        async () => {
          await saveRecentFiles([]);
          hideRecentMenu();
          showToast('Recent files cleared', 'ok');
        },
        { danger: true, icon: '🧹' }
      )
    );
  }
  recentMenu.style.display = 'block';
}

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

// R-MULTI4: draft key helpers — session-aware with legacy fallback.
function draftKey(filename) {
  return `markmap-draft:${filename}`;
}

function getSessionDraftKey(filename) {
  const fileId = String(filename || '').trim();
  if (!fileId) return '';
  try {
    const key = globalThis.getModeSessionStorageKey?.(undefined, undefined, 'draft:' + fileId);
    return key || draftKey(filename);
  } catch {
    return draftKey(filename);
  }
}

function saveDraft() {
  if (!globalThis.MME_WORKSPACE_CAPABILITIES?.canActive?.('draft')) return;
  if (globalThis.__creatingNewDocument) return;
  if (!dirty) return;
  try {
    const data = {
      text: md.value,
      time: Date.now(),
    };
    const newKey = getSessionDraftKey(currentFileName);
    if (newKey) {
      localStorage.setItem(newKey, JSON.stringify(data));
    }
    log('Auto‑save: draft saved');
  } catch (e) {
    /* quota exceeded, ignore */
  }
}

function clearDraft(filename) {
  try {
    const newKey = getSessionDraftKey(filename);
    if (newKey) {
      localStorage.removeItem(newKey);
    }
    log(`Auto‑save: draft cleared for ${filename}`);
  } catch {}
}

function checkAndRestoreDraft(filename) {
  try {
    // 1. Try the new session-aware key first.
    let raw = null;
    const newKey = getSessionDraftKey(filename);
    if (newKey) {
      raw = localStorage.getItem(newKey);
    }

    // 2. Fall back to the legacy key.
    if (!raw) {
      raw = localStorage.getItem(draftKey(filename));
    }

    if (globalThis.__creatingNewDocument) return false;
    if (!raw) return false;
    const draft = JSON.parse(raw);
    if (!draft || !draft.text) return false;
    const timeStr = new Date(draft.time).toLocaleString();
    const ok = confirm(
      `Unsaved draft found for "${filename}" from ${timeStr}.\n\n` + `Do you want to restore it?`
    );
    if (ok) {
      md.value = draft.text;
      if (window.__cmSetText) window.__cmSetText(draft.text);
      dirty = true;
      setStatus(modeLabel() + ' (draft restored)');
      updateDocumentTitle();
      showToast(`Draft restored ✓ ${filename}`, 'ok', 2800);
      log(`Auto‑save: draft restored for ${filename}`);
      return true;
    } else {
      clearDraft(filename); // user rejected, remove the draft
      return false;
    }
  } catch {
    return false;
  }
}

function maybeRestoreDraftAfterOpen(sourceLabel) {
  const restored = checkAndRestoreDraft(currentFileName);
  if (restored) {
    render(`${sourceLabel} (draft restored) render()`);
    return true;
  }
  return false;
}

function startAutoSave() {
  if (autoSaveTimer) clearInterval(autoSaveTimer);
  autoSaveTimer = setInterval(saveDraft, AUTO_SAVE_INTERVAL_MS);
  log('Auto‑save: timer started');
}

// Auto-save timer runs continuously; successful save/download clears drafts elsewhere.

// ================================
// HOTRELOAD_V3 — Hot Reload (external file change detection)
// ================================
const hotEnabledEl = document.getElementById('hotEnabled');
const hotStatusEl = document.getElementById('hotStatus');
let hotTimer = null;
let hotWarnedModified = 0;

function hotSetStatus(msg) {
  if (!hotStatusEl) return;
  hotStatusEl.textContent = msg || '';
}

function hotStop(reason) {
  if (hotTimer) {
    clearInterval(hotTimer);
    hotTimer = null;
  }
  hotWarnedModified = 0;
  hotSetStatus('');
  try {
    log('HotReload: stopped (' + reason + ')');
  } catch {}
}

async function hotPrime(handle, generation) {
  try {
    const f = await handle.getFile();
    if (typeof generation === 'number' && (generation !== externalHandleGeneration || currentSaveHandle !== handle)) {
      log('HotReload: stale prime ignored (generation mismatch)');
      return;
    }
    fileLastSeenModified = f.lastModified || Date.now();
    hotWarnedModified = 0;
    hotSetStatus('Hot ✓ ' + new Date(fileLastSeenModified).toLocaleString());
  } catch (e) {
    try {
      log('HotReload: prime failed: ' + (e && e.message ? e.message : e));
    } catch {}
  }
}

async function hotApplyReload(fileObj, reason) {
  try {
    const prevView = getCurrentViewState();
    const txt = await fileObj.text();
    md.value = txt;
    if (typeof window.__cmSetText === 'function') window.__cmSetText(txt);
    dirty = false;
    externalStale = false;
    externalStaleModified = 0;
    setStatus(modeLabel());
    updateDocumentTitle();
    render(reason + ' render()');
    restoreViewStateTwice(prevView, reason + ' view');
    showToast('Reloaded ✓ ' + currentFileName, 'ok');
    log('HotReload: reloaded (' + reason + ')');
  } catch (e) {
    const msg = e && e.message ? e.message : String(e);
    log('❌ HotReload reload failed: ' + msg);
    showToast('Hot reload error: ' + msg, 'error', 3500);
  }
}

async function hotPollTick(handle, generation) {
  try {
    if (generation !== externalHandleGeneration || currentSaveHandle !== handle) return;
    if (internalSaveInProgress) return;
    if (!hotEnabledEl || !hotEnabledEl.checked) {
      hotStop('disabled');
      return;
    }
    if (!currentSaveHandle) {
      hotStop('no handle');
      return;
    }

    const f = await handle.getFile();

    if (generation !== externalHandleGeneration || currentSaveHandle !== handle) return;
    if (internalSaveInProgress) return;

    const lm = f.lastModified || 0;
    if (!lm) return;
    if (lm === fileLastSeenModified) return;
    if (hotWarnedModified === lm) return;

    log('HotReload: external change detected (' + fileLastSeenModified + ' -> ' + lm + ')');

    if (!dirty) {
      fileLastSeenModified = lm;
      hotWarnedModified = 0;
      await hotApplyReload(f, 'hotReload(auto)');
      if (generation === externalHandleGeneration && currentSaveHandle === handle)
        hotSetStatus('Hot ✓ ' + new Date(fileLastSeenModified).toLocaleString());
      return;
    }

    hotWarnedModified = lm;
    hotSetStatus('Hot ⚠ External change detected');
    const ok = confirm(
      'O arquivo "' +
        currentFileName +
        '" foi alterado externamente.\n\nRecarregar agora e perder as alterações não salvas desta aba?'
    );

    if (generation !== externalHandleGeneration || currentSaveHandle !== handle) return;

    if (ok) {
      fileLastSeenModified = lm;
      hotWarnedModified = 0;
      await hotApplyReload(f, 'hotReload(confirm)');
      if (generation === externalHandleGeneration && currentSaveHandle === handle)
        hotSetStatus('Hot ✓ ' + new Date(fileLastSeenModified).toLocaleString());
    } else {
      externalStale = true;
      externalStaleModified = lm;
      hotSetStatus('Hot ⚠ OUT OF DATE');
      setStatus(modeLabel());
      updateDocumentTitle();
      showToast('External change detected — you are out of date', 'error', 3200);
      log('HotReload: user declined reload -> externalStale=true');
    }
  } catch (e) {
    const msg = e && e.message ? e.message : String(e);
    log('HotReload: stopped due to error: ' + msg);
    hotStop('error');
  }
}

function hotStart(generation, reason, alreadyPrimed) {
  try {
    if (!hotEnabledEl || !hotEnabledEl.checked) {
      hotStop('disabled');
      return;
    }
    if (!currentSaveHandle) {
      hotStop('no handle');
      return;
    }
    if (typeof generation !== 'number' || generation !== externalHandleGeneration) return;

    if (hotTimer) {
      clearInterval(hotTimer);
      hotTimer = null;
    }

    const handle = currentSaveHandle;

    const beginPolling = () => {
      if (generation !== externalHandleGeneration || currentSaveHandle !== handle) {
        log('HotReload: activation superseded before polling (gen=' + generation + ')');
        return;
      }
      hotTimer = setInterval(() => {
        hotPollTick(handle, generation);
      }, 1500);
      log('HotReload: started (' + reason + ') gen=' + generation);
    };

    if (alreadyPrimed) {
      beginPolling();
      return;
    }

    hotPrime(handle, generation).then(beginPolling);
  } catch (e) {
    try {
      log('HotReload: start failed: ' + (e && e.message ? e.message : e));
    } catch {}
  }
}

function activateWritableHandle({ handle = null, fileName = null, lastModified = 0, reason = 'activateWritableHandle' } = {}) {
  hotStop('activation: ' + reason);

  currentSaveHandle = handle || null;
  if (fileName) currentFileName = fileName;

  externalHandleGeneration += 1;
  hotWarnedModified = 0;

  if (!handle) {
    fileLastSeenModified = 0;
    externalStale = false;
    externalStaleModified = 0;
    setStatus(modeLabel());
    return;
  }

  externalStale = false;
  externalStaleModified = 0;

  if (lastModified) {
    fileLastSeenModified = lastModified;
    if (hotEnabledEl && hotEnabledEl.checked)
      hotSetStatus('Hot ✓ ' + new Date(fileLastSeenModified).toLocaleString());
    hotStart(externalHandleGeneration, reason, true);
  } else {
    // Prime unconditionally (independent of the Hot Reload toggle) so the
    // authoritative timestamp is always established for the active handle;
    // polling only installs if still current and enabled.
    hotPrime(handle, externalHandleGeneration).then(() => {
      hotStart(externalHandleGeneration, reason, true);
    });
  }

  setStatus(modeLabel());
}

async function hotAfterSave(handle, generation) {
  try {
    const target = handle || currentSaveHandle;
    if (!target) return 0;
    const f = await target.getFile();
    if (
      typeof generation === 'number' &&
      (generation !== externalHandleGeneration || currentSaveHandle !== target)
    ) {
      log('HotReload: stale post-save sync ignored (generation mismatch)');
      return 0;
    }
    fileLastSeenModified = f.lastModified || Date.now();
    hotWarnedModified = 0;
    externalStale = false;
    externalStaleModified = 0;
    if (hotEnabledEl && hotEnabledEl.checked)
      hotSetStatus('Hot ✓ ' + new Date(fileLastSeenModified).toLocaleString());
    setStatus(modeLabel());
    updateDocumentTitle();
    return fileLastSeenModified;
  } catch {
    return 0;
  }
}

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

function modeLabel() {
  const base = currentSaveHandle
    ? `Writable ✓ ${currentFileName}`
    : `Read-only ✓ ${currentFileName}`;
  return externalStale ? base + ' — ⚠ external change (not reloaded)' : base;
}

function updateDocumentTitle() {
  const name = (currentFileName || 'markmap.md').trim();
  const dirtyMark = dirty ? ' *' : '';
  const staleMark = externalStale ? ' !' : '';
  document.title = `MME - ${name}${dirtyMark}${staleMark}`;
}

// ================================
// Mindmap engine (persistent instance)
// ================================
let transformer = null;
let mm = null;
const loadedCss = new Set();
const loadedJs = new Set();

function getMarkmapSafeMarkdown(text) {
  return text
    .split('\n')
    .filter((line) => {
      const t = line.trim();
      if (t.startsWith('layout:')) return false;
      if (t === '---') return false;
      return true;
    })
    .join('\n');
}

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

function loadMapStyleState() {
  try {
    const raw = localStorage.getItem(MAP_STYLE_STORAGE_KEY);
    if (!raw) return { ...MAP_STYLE_DEFAULT_STATE };

    const parsed = JSON.parse(raw);

    const state = {
      ...MAP_STYLE_DEFAULT_STATE,
      ...parsed,
      version: 1,
    };

    // Migration safety: if a temporary version stored "sunshine",
    // map it back to the restored "sunset" preset.
    if (state.theme === 'sunshine') {
      state.theme = 'sunset';
    }

    if (!MAP_THEME_PRESETS[state.theme]) {
      state.theme = MAP_STYLE_DEFAULT_STATE.theme;
    }

    if (!MAP_LAYOUT_PRESETS[state.layout]) {
      state.layout = MAP_STYLE_DEFAULT_STATE.layout;
    }

    if (!NODE_LENGTH_PRESETS[state.nodeLength]) {
      state.nodeLength = MAP_STYLE_DEFAULT_STATE.nodeLength;
    }

    if (!MAP_LINK_PRESETS[state.linkStyle]) {
      state.linkStyle = MAP_STYLE_DEFAULT_STATE.linkStyle;
    }

    return state;
  } catch {
    return { ...MAP_STYLE_DEFAULT_STATE };
  }
}

function saveMapStyleState() {
  try {
    localStorage.setItem(
      MAP_STYLE_STORAGE_KEY,
      JSON.stringify({
        ...mapStyleState,
        updatedAt: Date.now(),
      })
    );
  } catch {}
}

function getDefaultMarkmapColorPalette() {
  try {
    if (window.d3 && Array.isArray(window.d3.schemeCategory10)) {
      return window.d3.schemeCategory10.slice();
    }
  } catch {}

  return [
    '#1f77b4',
    '#ff7f0e',
    '#2ca02c',
    '#d62728',
    '#9467bd',
    '#8c564b',
    '#e377c2',
    '#7f7f7f',
    '#bcbd22',
    '#17becf',
  ];
}

function getCurrentMapThemeOptions() {
  const theme = MAP_THEME_PRESETS[mapStyleState.theme] || MAP_THEME_PRESETS.default;

  if (mapStyleState.theme === 'default') {
    return {
      color: getDefaultMarkmapColorPalette(),
      colorFreezeLevel: 0,
    };
  }

  return {
    color:
      Array.isArray(theme.colors) && theme.colors.length
        ? theme.colors
        : getDefaultMarkmapColorPalette(),

    colorFreezeLevel: typeof theme.colorFreezeLevel === 'number' ? theme.colorFreezeLevel : 2,
  };
}

function getCurrentMapLayoutOptions() {
  const layout = MAP_LAYOUT_PRESETS[mapStyleState.layout] || MAP_LAYOUT_PRESETS.default;

  const nodeLength = NODE_LENGTH_PRESETS[mapStyleState.nodeLength] || NODE_LENGTH_PRESETS.medium;

  const jsonOptions = {
    initialExpandLevel: 2,

    // Layout controls density/spacing.
    duration: layout.duration,
    spacingHorizontal: layout.spacingHorizontal,
    spacingVertical: layout.spacingVertical,

    // Node length controls wrapping independently.
    maxWidth: nodeLength.maxWidth,

    ...getCurrentMapThemeOptions(),
  };

  try {
    if (window.markmap && typeof window.markmap.deriveOptions === 'function') {
      return window.markmap.deriveOptions(jsonOptions);
    }
  } catch {}

  return jsonOptions;
}
// R-MULTI4: session-aware viewState key with legacy fallback.
function getViewStateKey() {
  try {
    return (
      globalThis.getModeSessionStorageKey?.(undefined, undefined, 'viewState') ||
      'markmap:viewState:v1'
    );
  } catch {
    return 'markmap:viewState:v1';
  }
}
const VIEW_STATE_KEY_LEGACY = 'markmap:viewState:v1';
const VIEW_MIN_K = 0.05;
const VIEW_MAX_K = 20;
let viewSaveTimer = null;

function isValidViewStateNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function normalizeViewState(state) {
  if (!state) return null;

  const k = Number(state.k);
  const x = Number(state.x);
  const y = Number(state.y);

  if (
    !Number.isFinite(k) ||
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    k < VIEW_MIN_K ||
    k > VIEW_MAX_K
  ) {
    return null;
  }

  return { k, x, y };
}

function getSvgElForZoom() {
  try {
    if (mm?.svg && typeof mm.svg.node === 'function') {
      return mm.svg.node();
    }
  } catch {}

  return mapSvg;
}

function getCurrentViewState() {
  try {
    if (!mm || !window.d3?.zoomTransform) return null;

    const svgEl = getSvgElForZoom();
    if (!svgEl) return null;

    const t = window.d3.zoomTransform(svgEl);

    const state = normalizeViewState({
      k: t.k,
      x: t.x,
      y: t.y,
    });

    if (!state) {
      console.warn('Invalid zoomTransform detected:', t);
      try {
        localStorage.removeItem(getViewStateKey());
      } catch {}
      return null;
    }

    return state;
  } catch (e) {
    log(`getCurrentViewState() error: ${e?.message || e}`);
    return null;
  }
}

function applyViewState(state, reason = 'applyViewState') {
  try {
    const safeState = normalizeViewState(state);

    if (!mm || !safeState || !window.d3?.zoomIdentity) {
      console.warn(`${reason}: invalid view state blocked`, state);
      try {
        localStorage.removeItem(getViewStateKey());
      } catch {}
      return;
    }

    const svgEl = getSvgElForZoom();
    if (!svgEl) return;

    const svgSel = mm?.svg && typeof mm.svg.call === 'function' ? mm.svg : window.d3.select(svgEl);

    if (!mm.zoom || !mm.zoom.transform) {
      console.warn(`${reason}: mm.zoom.transform unavailable`);
      return;
    }

    const tr = window.d3.zoomIdentity.translate(safeState.x, safeState.y).scale(safeState.k);

    svgSel.call(mm.zoom.transform, tr);

    log(
      `${reason}: restored zoom/pan k=${safeState.k.toFixed(3)} x=${Math.round(safeState.x)} y=${Math.round(safeState.y)}`
    );
  } catch (e) {
    log(`❌ ${reason} failed: ${e?.message || e}`);
  }
}

function restoreViewStateTwice(state, reason = 'restoreView') {
  try {
    const safeState = normalizeViewState(state);

    if (!safeState) {
      console.warn(`${reason}: invalid restore state blocked`, state);
      try {
        localStorage.removeItem(getViewStateKey());
      } catch {}
      return;
    }

    applyViewState(safeState, reason + ' (immediate)');

    requestAnimationFrame(() => {
      try {
        applyViewState(safeState, reason + ' (raf)');
      } catch {}
    });
  } catch {}
}

function loadViewState() {
  const newKey = getViewStateKey();
  try {
    // 1. Try the new session-aware key first.
    let raw = localStorage.getItem(newKey);

    // 2. Fall back to the legacy key.
    if (!raw) {
      raw = localStorage.getItem(VIEW_STATE_KEY_LEGACY);
    }

    if (!raw) return null;

    const parsed = JSON.parse(raw);
    const safeState = normalizeViewState(parsed);

    if (!safeState) {
      console.warn('Invalid stored view state removed:', parsed);
      try {
        localStorage.removeItem(newKey);
      } catch {}
      return null;
    }

    return safeState;
  } catch {
    try {
      localStorage.removeItem(newKey);
    } catch {}
    try {
      localStorage.removeItem(VIEW_STATE_KEY_LEGACY);
    } catch {}
    return null;
  }
}

function saveViewState(state, reason = 'saveViewState') {
  try {
    if (!state || !isFinite(state.k) || !isFinite(state.x) || !isFinite(state.y)) {
      console.warn('Skipping invalid view state save:', state);
      return;
    }
    const newKey = getViewStateKey();
    localStorage.setItem(newKey, JSON.stringify(state));
    log(`${reason}: saved zoom/pan`);
  } catch (e) {
    log(`${reason} error: ${e?.message || e}`);
  }
}

function setShowHideLabel(btnId, isVisible, name) {
  const btn = document.getElementById(btnId);
  if (!btn) return;

  const verb = isVisible ? 'Hide' : 'Show';

  // ✅ Icon-only button: keep icon, update tooltip only
  if (btn.dataset && btn.dataset.icon) {
    const label = `${verb} ${name}`;
    btn.title = label;
    btn.setAttribute('aria-label', label);
    return;
  }

  // Default behavior (text buttons)
  btn.textContent = `${verb} ${name}`;
}

function syncToolbarHeight() {
  const tb = document.getElementById('toolbar');
  if (!tb) return;
  document.documentElement.style.setProperty('--toolbar-h', tb.offsetHeight + 'px');
}
window.addEventListener('resize', syncToolbarHeight);
setTimeout(syncToolbarHeight, 0);

function scheduleViewStateSave(reason = 'interaction') {
  if (viewSaveTimer) clearTimeout(viewSaveTimer);
  viewSaveTimer = setTimeout(() => {
    viewSaveTimer = null;
    const s = getCurrentViewState();
    if (s) saveViewState(s, `viewState ${reason}`);
  }, 300);
}

mapSvg.addEventListener('wheel', () => scheduleViewStateSave('wheel'), { passive: true });
mapSvg.addEventListener('pointerup', () => scheduleViewStateSave('pointerup'));
mapSvg.addEventListener('touchend', () => scheduleViewStateSave('touchend'), {
  passive: true,
});

// ================================
// Fold preservation (in‑memory)
// ================================
let foldMap = new Map();

function walkWithIndexPath(node, cb, path = '0') {
  if (!node) return;
  cb(node, path);
  const kids = node.children || [];
  for (let i = 0; i < kids.length; i++) {
    walkWithIndexPath(kids[i], cb, `${path}.${i}`);
  }
}

function captureFoldMapFromMm() {
  const map = new Map();
  try {
    const data = mm?.state?.data;
    if (!data) {
      foldDbg('capture: mm.state.data is null/undefined');
      return map;
    }
    walkWithIndexPath(data, (n, key) => {
      const f = typeof n?.payload?.fold === 'number' ? n.payload.fold : 0;
      map.set(key, f);
    });
    const s = summarizeFoldMap(map);
    const st = foldMapStats(map);
    foldDbg(
      `capture: total=${st.total} zero=${st.zero} fold1=${st.f1} fold2=${st.f2} other=${st.other} sample=[${s.sample.join(', ')}]`
    );
  } catch (e) {
    log(`captureFoldMapFromMm() error: ${e?.message || e}`);
  }
  return map;
}

function foldMapStats(map) {
  let zero = 0,
    f1 = 0,
    f2 = 0,
    other = 0;
  for (const v of map.values()) {
    if (v === 0) zero++;
    else if (v === 1) f1++;
    else if (v === 2) f2++;
    else other++;
  }
  return { total: map.size, zero, f1, f2, other };
}

function applyFoldMapToRoot(root, map) {
  try {
    if (!root || !map) {
      foldDbg('apply: root or map missing');
      return;
    }
    const pre = countFoldedInTree(root);
    foldDbg(
      `apply: BEFORE nodes=${pre.totalNodes}, folded=${pre.foldedNodes}, zero=${pre.explicitZero}, undef=${pre.undefinedFold}, incomingMap=${map.size}`
    );
    let applied = 0;
    walkWithIndexPath(root, (n, key) => {
      if (!map.has(key)) return;
      const f = map.get(key);
      n.payload = n.payload || {};
      n.payload.fold = f;
      applied++;
    });
    const post = countFoldedInTree(root);
    foldDbg(
      `apply: AFTER  nodes=${post.totalNodes}, folded=${post.foldedNodes}, zero=${post.explicitZero}, undef=${post.undefinedFold}, applied=${applied}`
    );
  } catch (e) {
    log(`applyFoldMapToRoot() error: ${e?.message || e}`);
  }
}

const DEBUG_FOLD = false; //fold debug if we notice any problem with it we can change it later
function foldDbg(msg) {
  if (!DEBUG_FOLD) return;
  log(`🧩 FOLD: ${msg}`);
}

function summarizeFoldMap(map) {
  const sample = [];
  let i = 0;
  for (const [k, v] of map.entries()) {
    if (i++ < 10) sample.push(`${k}=${v}`);
    else break;
  }
  return { foldedNodes: map.size, sample };
}

function countFoldedInTree(root) {
  let total = 0;
  let folded = 0;
  let explicitZero = 0;
  let undefinedFold = 0;
  walkWithIndexPath(root, (n) => {
    total++;
    const f = n?.payload?.fold;
    if (typeof f !== 'number') {
      undefinedFold++;
    } else if (f > 0) {
      folded++;
    } else {
      explicitZero++;
    }
  });
  return { totalNodes: total, foldedNodes: folded, explicitZero, undefinedFold };
}

function markmapReady() {
  const ok = !!(window.markmap && window.markmap.Transformer && window.markmap.Markmap);
  if (!ok) log('render(): ⚠️ markmap engine not ready yet (window.markmap missing parts)');
  return ok;
}

// Boot safety: if markmap engine isn't ready yet (slow network / blocked), retry a few times
function __ensureMarkmapBoot() {
  let tries = 0;
  const maxTries = 20; // ~5s
  const tick = () => {
    tries++;
    const ok = !!(window.markmap && window.markmap.Transformer && window.markmap.Markmap);
    if (ok) {
      try {
        globalThis.MME_RENDER?.renderNow?.('boot ensureMarkmapBoot');
      } catch {}
      return;
    }
    if (tries >= maxTries) {
      try {
        setStatus('⚠ markmap engine not loaded (check console / network)');
      } catch {}
      try {
        showToast('Markmap engine not loaded — check console/network', 'error', 5000);
      } catch {}
      return;
    }
    setTimeout(tick, 250);
  };
  setTimeout(tick, 250);
}

function ensureTransformer() {
  if (transformer) return transformer;
  transformer = new window.markmap.Transformer();
  log('Mindmap engine: Transformer created (singleton)');
  return transformer;
}

function normalizeAssetList(x) {
  if (!x) return [];
  return Array.isArray(x) ? x : [x];
}

// Offline dependency diagnostics (0.6.1). markmap's own loaders throw the raw
// non-OK Response for stylesheets and reject with the raw Event for script
// elements, which is otherwise reported only as "[object Response]" /
// "[object Event]". This describes the failure precisely; it never replaces or
// swallows the original error.
function describeAssetFailure(err) {
  try {
    if (typeof Response !== 'undefined' && err instanceof Response) {
      return `Response(status=${err.status} statusText=${err.statusText || ''} type=${err.type || ''} url=${err.url || '(n/a)'})`;
    }
    if (typeof Event !== 'undefined' && err instanceof Event) {
      const target = err.target || null;
      const url = (target && (target.src || target.href)) || '(n/a)';
      const tag = target && target.tagName ? target.tagName : '(n/a)';
      return `Event(type=${err.type || ''} target=${tag} url=${url})`;
    }
    if (err instanceof Error) {
      return `${err.name || 'Error'}: ${err.message || ''}`;
    }
    return `non-Error ${Object.prototype.toString.call(err)}`;
  } catch {
    return 'unavailable';
  }
}

function describeAssetItem(item) {
  try {
    if (typeof item === 'string') return item;
    const data = item && item.data ? item.data : {};
    const url = data.src || data.href || '';
    const type = (item && item.type) || '';
    return `${type}${url ? ':' + url : ''}`;
  } catch {
    return '(unavailable)';
  }
}

function filterNewAssets(items, set) {
  const out = [];
  for (const it of items) {
    const key = typeof it === 'string' ? it : JSON.stringify(it);
    if (!set.has(key)) {
      set.add(key);
      out.push(it);
    }
  }
  return out;
}

async function ensureAssets(features, phase = 'render') {
  const { loadCSS, loadJS } = window.markmap;
  const t = ensureTransformer();
  const assets = t.getUsedAssets(features);
  const styles = normalizeAssetList(assets.styles);
  const scripts = normalizeAssetList(assets.scripts);
  const newStyles = filterNewAssets(styles, loadedCss);
  const newScripts = filterNewAssets(scripts, loadedJs);
  if (newStyles.length) {
    log(`Mindmap engine: loading ${newStyles.length} new CSS asset(s)`);
    try {
      await loadCSS(newStyles);
    } catch (assetErr) {
      log(
        `❌ Mindmap engine: CSS asset load failed phase=${phase} count=${newStyles.length} ` +
          `assets=[${newStyles.map(describeAssetItem).join(' | ')}] cause=${describeAssetFailure(assetErr)}`
      );
      throw assetErr;
    }
  } else {
    log('Mindmap engine: CSS assets unchanged');
  }
  if (newScripts.length) {
    log(`Mindmap engine: loading ${newScripts.length} new JS asset(s)`);
    try {
      await loadJS(newScripts, {
        getMarkmap: () => window.markmap,
      });
    } catch (assetErr) {
      log(
        `❌ Mindmap engine: JS asset load failed phase=${phase} count=${newScripts.length} ` +
          `assets=[${newScripts.map(describeAssetItem).join(' | ')}] cause=${describeAssetFailure(assetErr)}`
      );
      throw assetErr;
    }
  } else {
    log('Mindmap engine: JS assets unchanged');
  }
}

async function setAllNodesFolded(foldValue) {
  try {
    if (!mm?.state?.data) return;

    const data = mm.state.data;
    walkTree(data, (n) => {
      if (n.children && n.children.length) {
        n.payload = n.payload || {};
        n.payload.fold = foldValue;
      }
    });

    const prevView = getCurrentViewState();
    await mm.setData(data, { initialExpandLevel: 999 });
    if (prevView) applyViewState(prevView, 'set all nodes folded: restore view');

    foldMap = captureFoldMapFromMm();
  } catch (e) {
    log(`❌ setAllNodesFolded failed: ${e?.message || e}`);
  }
}

async function updateMindmap(source) {
  if (!markmapReady()) return;
  const t = ensureTransformer();
  const { Markmap } = window.markmap;
  const { root, features } = t.transform(md.value);
  log(`${source}: transform() OK`);
  await ensureAssets(features, source);
  if (!mm) {
    log(`${source}: creating Markmap instance (persistent)`);
    mm = Markmap.create(mapSvg, getCurrentMapLayoutOptions(), root);
    mapSvg.addEventListener('click', () => {
      if (!DEBUG_FOLD) return;
      setTimeout(() => {
        const d = mm?.state?.data;
        if (!d) return;
        const c = countFoldedInTree(d);
        foldDbg(
          `click->state: nodes=${c.totalNodes} folded=${c.foldedNodes} zero=${c.explicitZero} undef=${c.undefinedFold}`
        );
      }, 0);
    });
    log(`${source}: Markmap.create() OK`);
    const stored = loadViewState();

    if (forceFitNextRender) {
      requestAnimationFrame(() => {
        try {
          mm.fit();
          hasAutoFitted = true;
          forceFitNextRender = false;
          log(`${source}: forced auto-fit applied`);
        } catch (e) {
          log(`❌ ${source}: forced auto-fit failed: ${e?.message || e}`);
        }
      });
    } else if (stored) {
      applyViewState(stored, `${source}: restore from localStorage`);
    } else if (!hasAutoFitted) {
      requestAnimationFrame(() => {
        try {
          mm.fit();
          hasAutoFitted = true;
          log(`${source}: auto-fit applied`);
        } catch (e) {
          log(`❌ ${source}: auto-fit failed: ${e?.message || e}`);
        }
      });
    }
  } else {
    const preserveFolds =
      source.startsWith('debounced') || source.startsWith('blur') || source.startsWith('hotReload');
    foldDbg(`render source="${source}" preserveFolds=${preserveFolds}`);
    if (preserveFolds) {
      foldMap = captureFoldMapFromMm();
      applyFoldMapToRoot(root, foldMap);
    }
    const prevView = getCurrentViewState();
    log(`${source}: mm.setData() begin`);
    if (preserveFolds) {
      log(`${source}: mm.setData() using initialExpandLevel override (preserveFolds)`);
      await mm.setData(root, { initialExpandLevel: 999 });
    } else {
      await mm.setData(root);
    }
    log(`${source}: mm.setData() OK`);
    if (prevView) applyViewState(prevView, `${source}: restore after setData`);
    if (preserveFolds) {
      const afterData = mm?.state?.data;
      if (afterData) {
        const c = countFoldedInTree(afterData);
        foldDbg(
          `post-setData: nodes=${c.totalNodes} folded=${c.foldedNodes} zero=${c.explicitZero} undef=${c.undefinedFold}`
        );
      } else {
        foldDbg('post-setData: mm.state.data missing');
      }
    }
  }
}

function render(source = 'render()') {
  // ACT 5C source-ready: render() now RETURNS its completion promise so the
  // accepted open path can await the activation sequence (transform, asset
  // load, mm.setData, end) instead of resolving mid-flight. Existing callers
  // ignore the return value — behaviour is unchanged for them.
  return (async () => {
    try {
      log(`${source}: begin`);
      await updateMindmap(source);
      if (htmlPane.style.display === 'block') {
        htmlPane.innerHTML = await renderHtmlWithShiki(md.value);
        buildHtmlHeadingIndex();
        log(`${source}: HTML pane updated`);
        syncHtmlScrollToEditor('render html updated');
      }
      log(`${source}: end`);
    } catch (err) {
      log(`❌ ${source} crashed: ${describeAssetFailure(err)}`);
    }
  })();
}

// Canonical HTML Preview visibility path (single source of truth).
// The top-toolbar toggle, the local Close, and the edge restore all converge on
// showHtmlPreview/hideHtmlPreview so pane width, rendered content, controls,
// class and ARIA state never diverge. Edge restore must fully show + render +
// sync controls in one click (DEFECT 3).
function showHtmlPreview() {
  if (!globalThis.MME_WORKSPACE_CAPABILITIES?.canActive?.('htmlPreview')) {
    const activeId = globalThis.MME_WORKSPACE_CAPABILITIES?.getActiveId?.() || 'current workspace';
    log?.(`HTML Preview: blocked in ${activeId}`);
    return Promise.resolve(false);
  }

  htmlPane.style.display = 'block';
  // Synchronize the HTML controls with the logical state immediately, before
  // the async content render completes. This is the same final-state owner
  // (updateHtmlPreviewButtons) used everywhere else; calling it here hides
  // #btnHtmlEdgeOpen in the same synchronous flow that makes the pane visible,
  // so the Registry refresh/audit that may run during the render no longer
  // observes a stale Open control. The post-render call below remains as the
  // idempotent final sync after content is applied.
  updateHtmlPreviewButtons();
  log('HTML view SHOW');

  return renderHtmlWithShiki(md.value)
    .then((html) => {
      // S1: guard against stale async render. If the HTML pane was closed while
      // rendering (e.g. splitter drag-open then quick Close), do not re-apply
      // content, update controls, or flip the toolbar label back as if visible.
      if (htmlPane.style.display !== 'block') {
        log?.('HTML Preview show skipped: pane closed during render');
        return false;
      }
      htmlPane.innerHTML = html;
      buildHtmlHeadingIndex();
      log('HTML pane refreshed');
      syncHtmlScrollToEditor('showHtmlPreview show');
      wireHtmlCloseButton();
      updateHtmlPreviewButtons();
      syncToolbarHeight();
      constrainHtmlControlsToPane();
      try { globalThis.MME_VIEW_LAYOUT?.refresh?.(); } catch {}
      return true;
    })
    .catch((err) => {
      log?.(`❌ HTML Preview show failed: ${err?.message || err}`);
      return false;
    });
}

function hideHtmlPreview() {
  if (!globalThis.MME_WORKSPACE_CAPABILITIES?.canActive?.('htmlPreview')) {
    const activeId = globalThis.MME_WORKSPACE_CAPABILITIES?.getActiveId?.() || 'current workspace';
    log?.(`HTML Preview: blocked in ${activeId}`);
    return false;
  }

  // S2: enforce the last-useful-pane rule through the registry. A re-entrant
  // call from the registry adapter proceeds normally (isPaneActing guard).
  if (typeof hideViaRegistry === 'function' && !hideViaRegistry('html')) return true;

  htmlPane.style.display = 'none';
  log('HTML view HIDE');

  mapPane.style.width = '';
  mapPane.style.flex = '1 1 auto';

  wireHtmlCloseButton();
  updateHtmlPreviewButtons();
  syncToolbarHeight();
  constrainHtmlControlsToPane();
  try { globalThis.MME_VIEW_LAYOUT?.refresh?.(); } catch {}
  return true;
}

async function toggleHtml() {
  return isHtmlPreviewOpen() ? hideHtmlPreview() : showHtmlPreview();
}

// ================================
// S2 — Pane Registry integration
// ================================

// Route a hide request through the registry so the last-useful-pane rule is
// enforced once, centrally. Returns true when the caller should proceed with
// the direct owner hide (registry absent, re-entrant call, or fallback), false
// when the registry already performed (or blocked) the hide.
function hideViaRegistry(paneId) {
  try {
    const V = globalThis.MME_VIEW_LAYOUT;
    if (!V || typeof V.hidePane !== 'function' || V.isPaneActing?.()) return true;
    const r = V.hidePane(paneId);
    if (r && r.ok) return false; // registry already delegated to the owner
    if (r && r.reason === 'last-useful-pane') {
      try { showToast('At least one content view must remain open.', 'error', 2200); } catch {}
      return false;
    }
  } catch {}
  return true;
}

// ---- S2 Markmap visibility (narrow adapter; registry owns the edge tab) ----
let _markmapHiddenView = null;

function isMapPaneVisible() {
  const pane = document.getElementById('mapPane');
  return !!pane && pane.style.display !== 'none';
}

function hideMapPane() {
  const pane = document.getElementById('mapPane');
  if (!pane || pane.style.display === 'none') return true;
  try {
    const v = getCurrentViewState();
    if (v) _markmapHiddenView = v;
  } catch {}
  pane.style.display = 'none';
  log('Markmap view HIDE');
  return true;
}

function showMapPane() {
  const pane = document.getElementById('mapPane');
  if (!pane) return false;
  const wasHidden = pane.style.display === 'none';
  pane.style.display = 'flex';
  log('Markmap view SHOW');
  if (wasHidden) {
    // Restore the user's pan/zoom after the pane regains layout; the Markmap
    // instance and SVG are never recreated. No unconditional auto-fit that
    // would destroy the current view.
    requestAnimationFrame(() => {
      try {
        const v = _markmapHiddenView || getCurrentViewState();
        if (v && typeof applyViewState === 'function') {
          applyViewState(v, 'markmap restore');
        }
      } catch (e) {
        try { log(`markmap restore view failed: ${e?.message || e}`); } catch {}
      }
      _markmapHiddenView = null;
    });
  }
  return true;
}

function ensureMapHideButton() {
  try {
    const overlay = document.getElementById('mapOverlayControls');
    if (!overlay || document.getElementById('mapBtnHide')) return;
    const btn = document.createElement('button');
    btn.id = 'mapBtnHide';
    btn.type = 'button';
    btn.textContent = '✕';
    btn.title = 'Hide Map';
    btn.setAttribute('aria-label', 'Hide Map');
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      hideViaRegistry('markmap');
    });
    overlay.appendChild(btn);
    if (!document.getElementById('mapBtnFullscreen')) {
      const fsBtn = document.createElement('button');
      fsBtn.id = 'mapBtnFullscreen';
      fsBtn.type = 'button';
      fsBtn.textContent = '⛶';
      fsBtn.title = 'Fullscreen Map';
      fsBtn.setAttribute('aria-label', 'Fullscreen Map');
      fsBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        try { globalThis.MME_VIEW_LAYOUT?.enterFullscreen?.('markmap'); } catch {}
      });
      overlay.appendChild(fsBtn);
    }
  } catch (e) {
    try { log(`map hide button init failed: ${e?.message || e}`); } catch {}
  }
}

function ensureEditorFullscreenButton() {
  try {
    const host = document.getElementById('editorOverlayControls');
    if (!host || document.getElementById('editorBtnFullscreen')) return;
    const btn = document.createElement('button');
    btn.id = 'editorBtnFullscreen';
    btn.type = 'button';
    btn.textContent = '⛶';
    btn.title = 'Fullscreen Editor';
    btn.setAttribute('aria-label', 'Fullscreen Editor');
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      try { globalThis.MME_VIEW_LAYOUT?.enterFullscreen?.('editor'); } catch {}
    });
    host.appendChild(btn);
  } catch (e) {
    try { log(`editor fullscreen button init failed: ${e?.message || e}`); } catch {}
  }
}

function ensureHtmlFullscreenButton() {
  try {
    const overlay = ensureHtmlOverlayControls();
    if (!overlay || document.getElementById('htmlBtnFullscreen')) return;
    const btn = document.createElement('button');
    btn.id = 'htmlBtnFullscreen';
    btn.type = 'button';
    btn.textContent = '⛶';
    btn.title = 'Fullscreen HTML Preview';
    btn.setAttribute('aria-label', 'Fullscreen HTML Preview');
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      try { globalThis.MME_VIEW_LAYOUT?.enterFullscreen?.('html'); } catch {}
    });
    overlay.appendChild(btn);
  } catch (e) {
    try { log(`html fullscreen button init failed: ${e?.message || e}`); } catch {}
  }
}

function initViewLayoutRegistry() {
  try {
    const V = globalThis.MME_VIEW_LAYOUT;
    if (!V || typeof V.registerPane !== 'function') return;
    if (V.getPane?.('editor')?.adapter) { V.configure?.(); return; } // idempotent

    V.registerPane({
      id: 'sidebar',
      label: 'Workspace',
      contexts: ['journal'],
      edge: 'left',
      usefulContent: false,
      elementId: 'workspaceSidebar',
      adapter: {
        isAvailable: () => globalThis.currentAppContextId === 'journal',
        isVisible: () =>
          !document.documentElement.classList.contains('journal-sidebar-collapsed'),
        show: () => {
          try {
            if (typeof globalThis.setJournalSidebarCollapsed !== 'function') return false;
            globalThis.setJournalSidebarCollapsed(false);
            return true;
          } catch { return false; }
        },
        hide: () => {
          try {
            if (typeof globalThis.setJournalSidebarCollapsed !== 'function') return false;
            globalThis.setJournalSidebarCollapsed(true);
            return true;
          } catch { return false; }
        },
      },
    });

    V.registerPane({
      id: 'editor',
      label: 'Editor',
      contexts: ['editor', 'journal', 'slides'],
      edge: 'left',
      usefulContent: true,
      elementId: 'editor',
      splitterId: 'splitEditor',
      adapter: {
        isVisible: () => !(globalThis.MME_EDITOR_VISIBILITY?.isEditorHidden?.() ?? false),
        show: () => {
          try { globalThis.MME_EDITOR_VISIBILITY?.showEditor?.(); return true; }
          catch { return false; }
        },
        hide: () => {
          try { globalThis.MME_EDITOR_VISIBILITY?.hideEditor?.(); return true; }
          catch { return false; }
        },
        focus: () => {
          try { globalThis.__cm?.focus?.(); return true; }
          catch { return false; }
        },
        captureLayout: () => {
          try {
            const cm = globalThis.__cm;
            return { scroll: cm ? (cm.doc?.scrollTop ?? cm.getScrollInfo?.().top ?? null) : null };
          } catch { return null; }
        },
        applyLayout: () => {
          try {
            requestAnimationFrame(() => {
              try { globalThis.__cm?.refresh?.(); } catch {}
            });
            return true;
          } catch { return false; }
        },
        restoreLayout: () => {
          try {
            requestAnimationFrame(() => {
              try { globalThis.__cm?.refresh?.(); globalThis.__cm?.focus?.(); } catch {}
            });
            return true;
          } catch { return false; }
        },
      },
    });

    V.registerPane({
      id: 'markmap',
      label: 'Map',
      contexts: ['editor', 'journal', 'slides'],
      edge: 'right',
      usefulContent: true,
      elementId: 'mapPane',
      splitterId: 'splitHtml',
      adapter: {
        isVisible: isMapPaneVisible,
        show: showMapPane,
        hide: hideMapPane,
        captureLayout: () => {
          try { return getCurrentViewState() || null; } catch { return null; }
        },
        applyLayout: ({ baselineLayout }) => {
          try {
            requestAnimationFrame(() => {
              if (baselineLayout) {
                try { applyViewState(baselineLayout, 'markmap fullscreen enter'); } catch {}
              }
            });
            return true;
          } catch { return false; }
        },
        restoreLayout: ({ fullscreenLayout, baselineLayout }) => {
          try {
            const view = fullscreenLayout || baselineLayout;
            requestAnimationFrame(() => {
              if (view) {
                try { applyViewState(view, 'markmap fullscreen exit'); } catch {}
              }
            });
            return true;
          } catch { return false; }
        },
      },
    });

    V.registerPane({
      id: 'html',
      label: 'Preview',
      contexts: ['editor', 'journal', 'slides'],
      edge: 'right',
      usefulContent: true,
      elementId: 'htmlPane',
      splitterId: 'splitHtml',
      adapter: {
        isVisible: () => htmlPane.style.display === 'block',
        show: () => {
          try { showHtmlPreview(); return true; } catch { return false; }
        },
        hide: () => {
          try { return hideHtmlPreview() !== false; } catch { return false; }
        },
        captureLayout: () => {
          try { return { top: htmlPane.scrollTop, left: htmlPane.scrollLeft }; }
          catch { return null; }
        },
        applyLayout: ({ baselineLayout }) => {
          try {
            requestAnimationFrame(() => {
              try {
                if (baselineLayout?.top != null) htmlPane.scrollTop = baselineLayout.top;
                if (baselineLayout?.left != null) htmlPane.scrollLeft = baselineLayout.left;
              } catch {}
            });
            return true;
          } catch { return false; }
        },
        restoreLayout: ({ fullscreenLayout, baselineLayout }) => {
          try {
            const lay = fullscreenLayout || baselineLayout;
            requestAnimationFrame(() => {
              try {
                if (lay?.top != null) htmlPane.scrollTop = lay.top;
                if (lay?.left != null) htmlPane.scrollLeft = lay.left;
              } catch {}
            });
            return true;
          } catch { return false; }
        },
      },
    });

    V.configure?.();
    ensureMapHideButton();
    ensureEditorFullscreenButton();
    ensureHtmlFullscreenButton();
    try {
      const presetIds = (V.getAvailablePresets?.() || []).map((p) => p.id).join(', ');
      log(`Pane registry initialized (S2) — S4A presets available: ${presetIds || 'none'}`);
    } catch {
      try { log('Pane registry initialized (S2)'); } catch {}
    }
  } catch (e) {
    try { log(`❌ pane registry init failed: ${e?.message || e}`); } catch {}
  }
}

// ================================
// Scroll sync (Editor → HTML) – FIXED (single version)
// ================================
let _scrollSyncEl = null;
let _scrollSyncBusy = false;

function _onEditorScroll() {
  if (_scrollSyncBusy) return;
  syncHtmlScrollToEditor('editor scroll');
}

function attachEditorScrollSync() {
  // Prefer CodeMirror scroller if present
  const cmScroller = document.querySelector('#cmHost .cm-scroller');

  // If CodeMirror loaded, attach to it
  if (cmScroller) {
    if (_scrollSyncEl === cmScroller) return; // already attached
    if (_scrollSyncEl) _scrollSyncEl.removeEventListener('scroll', _onEditorScroll);
    _scrollSyncEl = cmScroller;
    _scrollSyncEl.addEventListener('scroll', _onEditorScroll, { passive: true });
    log('ScrollSync: attached to CodeMirror scroller');
    return;
  }

  // If CodeMirror failed, attach to textarea fallback
  if (document.body.classList.contains('cmFailed')) {
    if (_scrollSyncEl === md) return;
    if (_scrollSyncEl) _scrollSyncEl.removeEventListener('scroll', _onEditorScroll);
    _scrollSyncEl = md;
    _scrollSyncEl.addEventListener('scroll', _onEditorScroll, { passive: true });
    log('ScrollSync: attached to textarea (cmFailed)');
    return;
  }

  // Otherwise: CodeMirror not ready yet → retry soon
  setTimeout(attachEditorScrollSync, 200);
}

// Re-try when CodeMirror signals ready, and also on boot
window.addEventListener('cm-ready', attachEditorScrollSync);
setTimeout(attachEditorScrollSync, 0);

function _getEditorScrollEl() {
  return document.querySelector('#cmHost .cm-scroller') || md;
}

function _getScrollRatio(el) {
  const max = el.scrollHeight - el.clientHeight;
  return max > 0 ? el.scrollTop / max : 0;
}
function _setScrollRatio(el, ratio) {
  const max = el.scrollHeight - el.clientHeight;
  el.scrollTop = max > 0 ? ratio * max : 0;
}

let __mdHeadings = [];
let __mdTotalLines = 0;

let __htmlByNorm = new Map();
let __htmlHeadings = [];

const __HTML_SYNC_OFFSET_PX = 48;

function buildMdHeadingIndex() {
  __mdHeadings = [];

  const lines = String(md.value || '').split(/\n/);
  __mdTotalLines = lines.length;

  const occurrenceByNorm = new Map();
  let inFence = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] || '';

    // Avoid indexing headings inside fenced code blocks.
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence;
      continue;
    }

    if (inFence) continue;

    const m = line.match(/^(#{1,6})\s+(.*)$/);
    if (!m) continue;

    const raw = stripHeadingPrefix((m[2] || '').trim());
    if (!raw) continue;

    const norm = _normalizeHeadingText(raw);
    if (!norm) continue;

    const occurrence = occurrenceByNorm.get(norm) || 0;
    occurrenceByNorm.set(norm, occurrence + 1);

    __mdHeadings.push({
      norm,
      raw,
      lineNo: i,
      headingIdx: __mdHeadings.length,
      occurrence,
    });
  }
}

function buildHtmlHeadingIndex() {
  __htmlByNorm = new Map();
  __htmlHeadings = [];

  if (htmlPane.style.display !== 'block') return;

  const headings = htmlPane.querySelectorAll('h1,h2,h3,h4,h5,h6');
  const occurrenceByNorm = new Map();

  headings.forEach((h, index) => {
    const norm = _normalizeHeadingText(h.textContent || '');
    if (!norm) return;

    const occurrence = occurrenceByNorm.get(norm) || 0;
    occurrenceByNorm.set(norm, occurrence + 1);

    const item = {
      norm,
      occurrence,
      headingIdx: index,
      top: h.offsetTop || 0,
      el: h,
    };

    __htmlHeadings.push(item);

    if (!__htmlByNorm.has(norm)) {
      __htmlByNorm.set(norm, []);
    }

    __htmlByNorm.get(norm).push(item);
  });
}

function getHtmlHeadingForMdHeading(mdHeading) {
  if (!mdHeading) return null;

  // Best case: same heading order.
  const byIndex = __htmlHeadings[mdHeading.headingIdx];

  if (byIndex && byIndex.norm === mdHeading.norm) {
    return byIndex;
  }

  // Fallback: same text and same occurrence.
  const sameText = __htmlByNorm.get(mdHeading.norm) || [];

  return sameText.find((x) => x.occurrence === mdHeading.occurrence) || sameText[0] || null;
}

let htmlPaneResizeObserver = null;
function ensureHtmlPaneResizeObserver() {
  try {
    if (htmlPaneResizeObserver) return;
    if (typeof ResizeObserver !== 'function') return;
    htmlPaneResizeObserver = new ResizeObserver(() => {
      if (htmlPane.style.display !== 'block') return;
      buildHtmlHeadingIndex();
      syncHtmlScrollToEditor('htmlPane resized');
    });
    htmlPaneResizeObserver.observe(htmlPane);
  } catch {}
}
setTimeout(() => ensureHtmlPaneResizeObserver(), 0);

function _findMdAnchorPair(lineNo) {
  if (!__mdHeadings.length) return { a: null, b: null };
  let lo = 0,
    hi = __mdHeadings.length - 1,
    idx = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (__mdHeadings[mid].lineNo <= lineNo) {
      idx = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return {
    a: idx >= 0 ? __mdHeadings[idx] : null,
    b: idx >= 0 && idx + 1 < __mdHeadings.length ? __mdHeadings[idx + 1] : null,
  };
}

function _getApproxEditorLineFromScroll() {
  try {
    if (typeof window.__cmGetTopLine === 'function') return window.__cmGetTopLine();
  } catch {}
  const ed = _getEditorScrollEl();
  const max = ed.scrollHeight - ed.clientHeight;
  if (max <= 0 || __mdTotalLines <= 1) return 0;
  const r = ed.scrollTop / max;
  return Math.max(0, Math.min(__mdTotalLines - 1, Math.round(r * (__mdTotalLines - 1))));
}

function syncHtmlScrollToEditor(reason = 'sync') {
  if (htmlPane.style.display !== 'block') return;

  const ed = _getEditorScrollEl();
  if (!ed) return;

  _scrollSyncBusy = true;

  try {
    // Important for large files:
    // rebuild indexes instead of relying on possibly stale indexes.
    buildMdHeadingIndex();
    buildHtmlHeadingIndex();

    if (__mdHeadings.length && __htmlHeadings.length) {
      const curLine = _getApproxEditorLineFromScroll();
      const { a, b } = _findMdAnchorPair(curLine);

      const htmlA = getHtmlHeadingForMdHeading(a);

      if (a && htmlA) {
        let targetTop = htmlA.top;

        if (b && b.lineNo > a.lineNo) {
          const htmlB = getHtmlHeadingForMdHeading(b);

          if (htmlB && htmlB.top >= htmlA.top) {
            let ratio = (curLine - a.lineNo) / (b.lineNo - a.lineNo);

            try {
              if (typeof window.__cmGetAbsYForLine === 'function') {
                const yA = window.__cmGetAbsYForLine(a.lineNo);
                const yB = window.__cmGetAbsYForLine(b.lineNo);
                const yCur = window.__cmGetAbsYForLine(curLine);

                if (yA != null && yB != null && yCur != null && Math.abs(yB - yA) > 1) {
                  ratio = (yCur - yA) / (yB - yA);
                }
              }
            } catch {}

            ratio = Math.max(0, Math.min(1, ratio));
            targetTop = htmlA.top + ratio * (htmlB.top - htmlA.top);
          }
        }

        htmlPane.scrollTop = Math.max(0, targetTop - __HTML_SYNC_OFFSET_PX);

        return;
      }
    }

    // Fallback for documents with no headings.
    const ratio = _getScrollRatio(ed);
    _setScrollRatio(htmlPane, ratio);
  } finally {
    _scrollSyncBusy = false;
  }
}

// Markmap click → Editor jump
function _normalizeHeadingText(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[–—]/g, '-')
    .replace(/[^a-z0-9\s\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function _cleanNodeTextForMatch(text) {
  return String(text || '')
    .replace(/🔗/g, '')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/[*_~]/g, '')
    .replace(/^[-*+]\s+/, '')
    .replace(/^\d+[.)]\s+/, '')
    .replace(/^\[[ xX]\]\s+/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function _getCurrentEditorLine() {
  try {
    if (typeof window.__cmGetCursorLine === 'function') return window.__cmGetCursorLine();
  } catch {}
  try {
    const pos = md.selectionStart || 0;
    return md.value.slice(0, pos).split(/\n/).length - 1;
  } catch {}
  return 0;
}

function _extractHeadingPathsFromMarkdown(markdownText) {
  const out = [];
  const lines = String(markdownText || '').split(/\n/);
  const stack = [];
  const occurrenceByPath = new Map();

  let inFence = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] || '';

    // Ignore headings inside fenced code blocks.
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence;
      continue;
    }

    if (inFence) continue;

    const m = line.match(/^(#{1,6})\s+(.*)$/);
    if (!m) continue;

    const level = m[1].length;

    const raw = stripHeadingPrefix(_cleanNodeTextForMatch((m[2] || '').trim()));

    if (!raw) continue;

    const norm = _normalizeHeadingText(raw);
    if (!norm) continue;

    stack[level - 1] = norm;
    stack.length = level;

    const pathNorms = stack.slice();
    const pathKey = pathNorms.join(' > ');

    const occurrence = occurrenceByPath.get(pathKey) || 0;
    occurrenceByPath.set(pathKey, occurrence + 1);

    out.push({
      lineNo: i,
      raw,
      norm,
      level,
      pathNorms,
      pathKey,
      occurrence,
    });
  }

  return out;
}

function _scoreFuzzy(labelNorm, headingNorm) {
  if (!labelNorm || !headingNorm) return 0;
  if (labelNorm === headingNorm) return 100;
  if (headingNorm.includes(labelNorm) || labelNorm.includes(headingNorm)) return 85;
  const a = labelNorm.split(' ').filter((w) => w.length >= 2);
  const b = headingNorm.split(' ').filter((w) => w.length >= 2);
  if (!a.length || !b.length) return 0;
  const setB = new Set(b);
  let hit = 0;
  for (const w of a) if (setB.has(w)) hit++;
  const ratio = hit / a.length;
  return Math.round(ratio * 70);
}

function _pickClosestByLine(candidates, currentLine) {
  let best = null,
    bestDist = Infinity;
  for (const c of candidates) {
    const d = Math.abs((c.lineNo || 0) - currentLine);
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }
  return best;
}

function _scrollEditorToLine(lineNo, reason = 'jump') {
  try {
    if (typeof window.__cmScrollToLine === 'function') {
      window.__cmScrollToLine(lineNo);
    } else {
      const lines = md.value.split(/\n/);
      let pos = 0;
      for (let i = 0; i < Math.max(0, Math.min(lineNo, lines.length - 1)); i++)
        pos += lines[i].length + 1;
      md.focus();
      md.selectionStart = md.selectionEnd = pos;
      md.scrollTop = md.scrollHeight * (lineNo / Math.max(1, md.value.split('\n').length - 1));
    }
    log(`MarkmapJump: ${reason} → editor line ${lineNo}`);
    syncHtmlScrollToEditor('markmap jump');
  } catch (e) {
    log(`❌ MarkmapJump failed: ${e?.message || e}`);
  }
}

function _readMarkmapDatumText(datum) {
  try {
    const raw =
      datum?.data?.content ??
      datum?.data?.payload?.text ??
      datum?.data?.text ??
      datum?.content ??
      datum?.text ??
      '';

    if (Array.isArray(raw)) return raw.join(' ');

    return String(raw || '');
  } catch {
    return '';
  }
}

function _getClickedMarkmapNodeEl(ev) {
  let el = ev?.target;

  while (el && el !== mapSvg) {
    if (el.classList && el.classList.contains('markmap-node')) {
      return el;
    }

    el = el.parentNode;
  }

  return null;
}

function _getMarkmapNodePathNorms(nodeEl) {
  const path = [];

  try {
    if (!window.d3 || !nodeEl) return path;

    let datum = window.d3.select(nodeEl).datum();

    while (datum) {
      const raw = _cleanNodeTextForMatch(_readMarkmapDatumText(datum));

      const norm = _normalizeHeadingText(stripHeadingPrefix(raw));

      if (norm) path.push(norm);

      datum = datum.parent || null;
    }

    path.reverse();
  } catch {}

  return path;
}

function _getClickedMarkmapNodeInfo(ev) {
  const nodeEl = _getClickedMarkmapNodeEl(ev);
  if (!nodeEl) return null;

  let datum = null;

  try {
    if (window.d3?.select) datum = window.d3.select(nodeEl).datum();
  } catch {}

  const sourceLine = _findSourceLineInMarkmapDatum(datum);

  const fo = nodeEl.querySelector?.('foreignObject');
  const div = fo?.querySelector?.('div');

  const text = _cleanNodeTextForMatch(div?.textContent || nodeEl.textContent || '');

  const norm = _normalizeHeadingText(stripHeadingPrefix(text));

  const pathNorms = _getMarkmapNodePathNorms(nodeEl);

  return {
    nodeEl,
    text,
    norm,
    pathNorms,
    pathKey: pathNorms.join(' > '),
    sourceLine,
    datum,
  };
}

function _findSourceLineInMarkmapDatum(datum) {
  try {
    const candidates = [
      datum?.data?.payload?.lines,
      datum?.data?.payload?.line,
      datum?.data?.payload?.startLine,
      datum?.data?.payload?.position,
      datum?.data?.payload?.range,
      datum?.data?.lines,
      datum?.data?.line,
      datum?.payload?.lines,
      datum?.payload?.line,
      datum?.payload?.startLine,
      datum?.lines,
      datum?.line,
    ];

    for (const value of candidates) {
      const line = _normalizePossibleSourceLine(value);

      if (typeof line === 'number' && Number.isFinite(line) && line >= 0) {
        return line;
      }
    }
  } catch {}

  return null;
}

function _normalizePossibleSourceLine(value) {
  if (value == null) return null;

  // Common case: payload.lines = [start, end]
  if (Array.isArray(value)) {
    for (const item of value) {
      const line = _normalizePossibleSourceLine(item);
      if (typeof line === 'number') return line;
    }

    return null;
  }

  // Object case: { start: 10 }, { line: 10 }, etc.
  if (typeof value === 'object') {
    const keys = ['start', 'startLine', 'line', 'from', 'offset', 'index'];

    for (const key of keys) {
      const line = _normalizePossibleSourceLine(value[key]);
      if (typeof line === 'number') return line;
    }

    return null;
  }

  if (typeof value === 'number') {
    // Most Markmap/Markdown line references are zero-based.
    return Math.max(0, Math.floor(value));
  }

  if (typeof value === 'string') {
    const n = parseInt(value, 10);
    if (Number.isFinite(n)) return Math.max(0, n);
  }

  return null;
}

function jumpEditorToHeadingFromNodeText(nodeText, nodeInfo = null) {
  const labelNorm = _normalizeHeadingText(stripHeadingPrefix(_cleanNodeTextForMatch(nodeText)));

  if (!labelNorm) return false;

  // 0) Best possible match:
  // use Markmap's own source-line metadata if available.
  if (
    nodeInfo &&
    typeof nodeInfo.sourceLine === 'number' &&
    Number.isFinite(nodeInfo.sourceLine) &&
    nodeInfo.sourceLine >= 0
  ) {
    _scrollEditorToLine(nodeInfo.sourceLine, 'markmap source line match');

    return true;
  }

  const headings = _extractHeadingPathsFromMarkdown(md.value);
  if (!headings.length) return false;

  const curLine = _getCurrentEditorLine();

  // 1) Best match: full Markmap path/context.
  if (nodeInfo?.pathKey) {
    const pathMatches = headings.filter((h) => {
      if (!h.pathKey) return false;

      return (
        h.pathKey === nodeInfo.pathKey ||
        h.pathKey.endsWith(' > ' + nodeInfo.pathKey) ||
        nodeInfo.pathKey.endsWith(' > ' + h.pathKey)
      );
    });

    if (pathMatches.length) {
      const chosen =
        pathMatches.length === 1 ? pathMatches[0] : _pickClosestByLine(pathMatches, curLine);

      _scrollEditorToLine(chosen.lineNo, 'path heading match');

      return true;
    }
  }

  // 2) Exact heading text fallback.
  const exact = headings.filter((h) => h.norm === labelNorm).map((h) => ({ ...h, score: 100 }));

  if (exact.length) {
    const chosen = exact.length === 1 ? exact[0] : _pickClosestByLine(exact, curLine);

    _scrollEditorToLine(chosen.lineNo, 'exact heading match');

    return true;
  }

  // 3) Fuzzy heading fallback.
  const scored = headings
    .map((h) => ({
      ...h,
      score: _scoreFuzzy(labelNorm, h.norm),
    }))
    .filter((h) => h.score >= 45);

  if (!scored.length) return false;

  const maxScore = Math.max(...scored.map((x) => x.score));
  const top = scored.filter((x) => x.score === maxScore);

  const chosen = top.length === 1 ? top[0] : _pickClosestByLine(top, curLine);

  _scrollEditorToLine(chosen.lineNo, `fuzzy heading match score=${chosen.score}`);

  return true;
}

function stripHeadingPrefix(text) {
  return text.replace(/^\d+\)\s*/, '').trim();
}

function _getClickedMarkmapNodeText(ev) {
  let el = ev?.target;
  while (el && el !== mapSvg) {
    if (el.classList && el.classList.contains('markmap-node')) break;
    el = el.parentNode;
  }
  if (!el || el === mapSvg) return null;
  const fo = el.querySelector?.('foreignObject');
  const div = fo?.querySelector?.('div');
  return (div?.textContent || el.textContent || '').trim();
}

let _markmapJumpAttached = false;
function attachMarkmapClickJump() {
  if (_markmapJumpAttached) return;
  if (!mapSvg) return;
  mapSvg.addEventListener('click', (ev) => {
    const nodeEl = ev.target.closest('.markmap-node');

    if (nodeEl) {
      // Remove previous active node
      mapSvg
        .querySelectorAll('.markmap-node.__active')
        .forEach((n) => n.classList.remove('__active'));

      // Mark clicked node as active
      nodeEl.classList.add('__active');
    }

    const nodeInfo = _getClickedMarkmapNodeInfo(ev);
    const t = nodeInfo?.text || _getClickedMarkmapNodeText(ev);

    if (!t) return;

    const ok = jumpEditorToHeadingFromNodeText(t, nodeInfo);

    if (!ok) {
      log(
        `MarkmapJump: no heading match for "${t}"` +
          (nodeInfo?.pathKey ? ` path="${nodeInfo.pathKey}"` : '')
      );
    }
  });
  _markmapJumpAttached = true;
  log('MarkmapJump: attached (node click → editor source line/heading)');
}
attachMarkmapClickJump();

window.__suppressBlurRenderUntil = 0;
function suppressNextBlurRender(ms) {
  window.__suppressBlurRenderUntil = Date.now() + (ms || 900);
}
mapSvg.addEventListener('pointerdown', () => suppressNextBlurRender(900), true);
mapSvg.addEventListener('mousedown', () => suppressNextBlurRender(900), true);

function toggleLogs() {
  const willShow = logs.style.display !== 'block';
  logs.style.display = willShow ? 'block' : 'none';
  log(`Logs ${willShow ? 'OPEN' : 'CLOSED'}`);
  setShowHideLabel('btnLogs', willShow, 'Logs');
  syncToolbarHeight();
}

// Editor visibility logic now lives in js/editor/editor-visibility.js (R-SPLIT3).
// Keep a lightweight compatibility wrapper so existing references in main.js keep working.
let editorWasVisible = true;
let lastEditorWidth = null;

function toggleEditor() {
  try {
    if (typeof globalThis.toggleEditor === 'function') {
      globalThis.toggleEditor();
      editorWasVisible = !document.body.classList.contains('editor-hidden');
      return;
    }
    // Fallback if module not loaded.
    editorWasVisible = !(editorEl.style.display === 'none');
    const willShow = editorWasVisible;
    if (!willShow) {
      lastEditorWidth = editorEl.style.width || editorEl.getBoundingClientRect().width + 'px';
      editorEl.style.display = 'none';
      splitEditorEl.style.display = 'none';
      document.body.classList.add('editor-hidden');
      log(`Editor HIDE (saved width=${lastEditorWidth})`);
      syncToolbarHeight();
      return;
    }
    editorEl.style.display = 'block';
    splitEditorEl.style.display = 'block';
    document.body.classList.remove('editor-hidden');
    if (lastEditorWidth) editorEl.style.width = lastEditorWidth;
    log(`Editor SHOW (restored width=${lastEditorWidth || '(default)'})`);
    syncToolbarHeight();
  } catch (e) {
    log(`❌ toggleEditor() failed: ${e?.message || e}`);
  }
}

// Global expand level +1/-1
let globalExpandLevel = null;

function walkTree(node, cb, depth = 0) {
  if (!node) return;
  cb(node, depth);
  const kids = node.children || [];
  for (const c of kids) walkTree(c, cb, depth + 1);
}

function getMaxDepth(node) {
  let max = 0;
  walkTree(node, (_n, d) => {
    if (d > max) max = d;
  });
  return max;
}

function inferCurrentExpandLevel(node) {
  const maxDepth = getMaxDepth(node);
  let minFoldDepth = Infinity;
  walkTree(node, (n, depth) => {
    const hasChildren = n.children && n.children.length > 0;
    const f = n?.payload?.fold;
    if (hasChildren && typeof f === 'number' && f > 0) {
      if (depth < minFoldDepth) minFoldDepth = depth;
    }
  });
  if (minFoldDepth === Infinity) return maxDepth + 1;
  return Math.max(1, minFoldDepth + 1);
}

function applyExpandLevelToTree(node, level) {
  walkTree(node, (n, depth) => {
    const hasChildren = n.children && n.children.length > 0;
    if (!hasChildren) return;
    n.payload = n.payload || {};
    if (depth < level - 1) n.payload.fold = 0;
    else n.payload.fold = 1;
  });
}

async function changeGlobalLevel(delta) {
  try {
    if (!mm?.state?.data) {
      log('⚠️ Level change ignored: mindmap not ready yet');
      return;
    }
    const data = mm.state.data;
    const maxDepth = getMaxDepth(data);
    const minLevel = 1;
    const maxLevel = maxDepth + 1;
    if (globalExpandLevel == null) {
      globalExpandLevel = inferCurrentExpandLevel(data);
      log(
        `Level init: inferred globalExpandLevel=${globalExpandLevel} (min=${minLevel}, max=${maxLevel})`
      );
    }
    const next = Math.min(maxLevel, Math.max(minLevel, globalExpandLevel + delta));
    if (next === globalExpandLevel) {
      log(
        `Level change blocked: already at limit (level=${globalExpandLevel}, min=${minLevel}, max=${maxLevel})`
      );
      return;
    }
    globalExpandLevel = next;
    log(`Level change: applying globalExpandLevel=${globalExpandLevel} (delta=${delta})`);
    applyExpandLevelToTree(data, globalExpandLevel);
    const prevView = getCurrentViewState();
    await mm.setData(data, { initialExpandLevel: 999 });
    if (prevView) applyViewState(prevView, 'level change: restore view');
    foldMap = captureFoldMapFromMm();
    const c = countFoldedInTree(mm.state.data);
    foldDbg(
      `level change done: level=${globalExpandLevel} nodes=${c.totalNodes} folded=${c.foldedNodes} zero=${c.explicitZero} undef=${c.undefinedFold}`
    );
  } catch (e) {
    log(`❌ changeGlobalLevel() failed: ${e?.message || e}`);
  }
}

// ================================
// Map Overlay Controls
// ================================
// Global top-toolbar Dark/Light control. Updates the #btnDarkMode icon and
// title to reflect the single application theme state (documentElement.dark),
// which is owned by the theme API in main.js. Never introduces a second theme
// source of truth. Consumed by the initial wiring and by the html.class
// MutationObserver so the icon stays consistent regardless of which control
// toggled the theme (toolbar, map overlay, or any future surface).
function updateGlobalThemeButton() {
  try {
    const btn = document.getElementById('btnDarkMode');
    if (!btn) return;

    const isDark = document.documentElement.classList.contains('dark');
    btn.textContent = isDark ? '☀️' : '🌙';
    btn.title = isDark ? 'Switch to light mode' : 'Switch to dark mode';
  } catch {}
}

function wireMapOverlayControls() {
  try {
    const overlay = document.getElementById('mapOverlayControls');
    const btnUp = document.getElementById('mapBtnLevelUp');
    const btnDown = document.getElementById('mapBtnLevelDown');
    const btnFit = document.getElementById('mapBtnFit');
    const btnExpand = document.getElementById('mapBtnExpandAll');
    const btnCollapse = document.getElementById('mapBtnCollapseAll');

    if (!overlay) {
      try {
        log('Map overlay controls: overlay not found');
      } catch {}
      return;
    }

    // Prevent clicks on overlay from becoming map drag/node-click events.
    ['pointerdown', 'mousedown', 'click', 'dblclick', 'wheel', 'touchstart'].forEach((evt) => {
      overlay.addEventListener(
        evt,
        (e) => {
          e.stopPropagation();
        },
        { passive: evt === 'wheel' || evt === 'touchstart' }
      );
    });

    if (btnUp && !btnUp.__bound) {
      btnUp.addEventListener('click', () => {
        changeGlobalLevel(+1);
      });
      btnUp.__bound = true;
    }

    if (btnDown && !btnDown.__bound) {
      btnDown.addEventListener('click', () => {
        changeGlobalLevel(-1);
      });
      btnDown.__bound = true;
    }

    if (btnFit && !btnFit.__bound) {
      btnFit.addEventListener('click', () => {
        try {
          if (!mm) {
            showToast('Map not ready yet', 'error', 1800);
            return;
          }

          mm.fit();
          showToast('Map fitted ✓', 'ok');
          scheduleViewStateSave('overlay fit');
        } catch (e) {
          log(`❌ overlay fit map failed: ${e?.message || e}`);
        }
      });
      btnFit.__bound = true;
    }

    if (btnExpand && !btnExpand.__bound) {
      btnExpand.addEventListener('click', () => {
        setAllNodesFolded(0);
      });
      btnExpand.__bound = true;
    }

    if (btnCollapse && !btnCollapse.__bound) {
      btnCollapse.addEventListener('click', () => {
        setAllNodesFolded(1);
      });
      btnCollapse.__bound = true;
    }

    try {
      log('Map overlay controls: wired');
    } catch {}
  } catch (e) {
    try {
      log('❌ wireMapOverlayControls failed: ' + (e?.message || e));
    } catch {}
  }
}

wireMapOverlayControls();

// S2 — wire the pane registry after overlay controls exist.
ensureMapHideButton();
initViewLayoutRegistry();

// ================================
// Markmap Style Modifier MVP
// ================================
function getThemeVarsForCurrentMode(themeId) {
  const theme = MAP_THEME_PRESETS[themeId] || MAP_THEME_PRESETS.default;

  if (themeId === 'default') {
    const isDark = document.documentElement.classList.contains('dark');
    return isDark ? theme.dark : theme.light;
  }

  return theme.vars || MAP_THEME_PRESETS.default.light;
}

function applyMapStyleCss() {
  try {
    const pane = document.getElementById('mapPane');
    const svg = document.getElementById('mapSvg');
    if (!pane) return;

    const isDefaultTheme = mapStyleState.theme === 'default';
    const link = MAP_LINK_PRESETS[mapStyleState.linkStyle] || MAP_LINK_PRESETS.solid;

    pane.classList.toggle('mme-map-styled', !isDefaultTheme);

    // Link style is independent from color.
    // Markmap handles color; CSS handles dash/width.
    pane.style.setProperty('--mme-mm-link-dash', link.dash);
    pane.style.setProperty('--mme-mm-link-width', link.width);

    if (isDefaultTheme) {
      pane.style.removeProperty('--mme-map-bg');
      pane.style.removeProperty('--mme-mm-text');
      pane.style.removeProperty('--mme-mm-active');

      if (svg) {
        svg.style.removeProperty('background');
      }

      return;
    }

    const vars = getThemeVarsForCurrentMode(mapStyleState.theme);

    pane.style.setProperty('--mme-map-bg', vars.mapBg);
    pane.style.setProperty('--mme-mm-text', vars.text);
    pane.style.setProperty('--mme-mm-active', vars.active);

    if (svg) {
      svg.style.background = vars.mapBg;
    }
  } catch (e) {
    try {
      log('❌ applyMapStyleCss failed: ' + (e?.message || e));
    } catch {}
  }
}

async function applyMapLayoutOptions() {
  try {
    if (!mm) return;

    const opts = getCurrentMapLayoutOptions();
    try {
      log(
        `Map style options: theme=${mapStyleState.theme} color=${opts.color ? 'set' : 'none'} freeze=${opts.colorFreezeLevel ?? '(none)'}`
      );
    } catch {}

    const prevView = typeof getCurrentViewState === 'function' ? getCurrentViewState() : null;

    if (typeof mm.setOptions === 'function') {
      mm.setOptions(opts);
    } else {
      mm.options = {
        ...(mm.options || {}),
        ...opts,
      };
    }

    if (mm.state?.data && typeof mm.setData === 'function') {
      await mm.setData(mm.state.data, { initialExpandLevel: 999 });
    }

    if (prevView && typeof applyViewState === 'function') {
      applyViewState(prevView, 'map style layout: restore view');
    }

    if (typeof scheduleViewStateSave === 'function') {
      scheduleViewStateSave('map style layout');
    }
  } catch (e) {
    try {
      log('❌ applyMapLayoutOptions failed: ' + (e?.message || e));
    } catch {}
  }
}

async function applyMapStyleState({ save = true, layout = true } = {}) {
  applyMapStyleCss();

  if (layout) {
    await applyMapLayoutOptions();
  }

  if (save) {
    saveMapStyleState();
  }

  try {
    renderMapStyleModalChoices();
  } catch {}
}

function resetMapStyleToDefault() {
  mapStyleState = { ...MAP_STYLE_DEFAULT_STATE };
  applyMapStyleState({ save: true, layout: true });
  showToast('Map style reset ✓', 'ok', 2200);
  try {
    log('Map style: reset to default');
  } catch {}
}

function openMapStyleModal() {
  const modal = document.getElementById('mapStyleModal');
  if (!modal) return;

  renderMapStyleModalChoices();
  modal.style.display = 'flex';
}

function closeMapStyleModal() {
  const modal = document.getElementById('mapStyleModal');
  if (!modal) return;

  modal.style.display = 'none';
}

function makeStyleChoice({ group, id, label, sub, selected, swatches }) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'styleChoice' + (selected ? ' __selected' : '');
  btn.dataset.group = group;
  btn.dataset.id = id;

  const title = document.createElement('div');
  title.className = 'styleChoiceTitle';
  title.textContent = label;

  const subtitle = document.createElement('div');
  subtitle.className = 'styleChoiceSub';
  subtitle.textContent = sub || '';

  btn.appendChild(title);
  btn.appendChild(subtitle);

  if (Array.isArray(swatches) && swatches.length) {
    const sw = document.createElement('div');
    sw.className = 'styleSwatches';

    swatches.forEach((color) => {
      const dot = document.createElement('span');
      dot.className = 'styleSwatch';
      dot.style.background = color;
      sw.appendChild(dot);
    });

    btn.appendChild(sw);
  }

  btn.addEventListener('click', async () => {
    if (group === 'theme') {
      mapStyleState.theme = id;

      // Theme now affects native Markmap color options,
      // so we need to reapply options and refresh data.
      await applyMapStyleState({ save: true, layout: true });

      showToast(`Map theme: ${label}`, 'ok', 1600);
    }

    if (group === 'layout') {
      mapStyleState.layout = id;
      await applyMapStyleState({ save: true, layout: true });
      showToast(`Map layout: ${label}`, 'ok', 1600);
    }

    if (group === 'nodeLength') {
      mapStyleState.nodeLength = id;
      await applyMapStyleState({ save: true, layout: true });
      showToast(`Node length: ${label}`, 'ok', 1600);
    }

    if (group === 'linkStyle') {
      mapStyleState.linkStyle = id;
      await applyMapStyleState({ save: true, layout: false });
      showToast(`Link style: ${label}`, 'ok', 1600);
    }

    try {
      log(`Map style: ${group}=${id}`);
    } catch {}
  });

  return btn;
}

function renderMapStyleModalChoices() {
  const themeHost = document.getElementById('mapStyleThemeOptions');
  const layoutHost = document.getElementById('mapStyleLayoutOptions');
  const nodeLengthHost = document.getElementById('mapStyleNodeLengthOptions');
  const linkHost = document.getElementById('mapStyleLinkOptions');

  if (!themeHost || !layoutHost || !nodeLengthHost || !linkHost) {
    try {
      log(
        '❌ Map style modal render failed: missing host(s) ' +
          JSON.stringify({
            themeHost: !!themeHost,
            layoutHost: !!layoutHost,
            nodeLengthHost: !!nodeLengthHost,
            linkHost: !!linkHost,
          })
      );
    } catch {}

    return;
  }

  themeHost.innerHTML = '';
  layoutHost.innerHTML = '';
  nodeLengthHost.innerHTML = '';
  linkHost.innerHTML = '';

  Object.entries(MAP_THEME_PRESETS).forEach(([id, preset]) => {
    themeHost.appendChild(
      makeStyleChoice({
        group: 'theme',
        id,
        label: preset.label,
        sub: preset.sub,
        selected: mapStyleState.theme === id,
        swatches: preset.swatches,
      })
    );
  });

  Object.entries(MAP_LAYOUT_PRESETS).forEach(([id, preset]) => {
    layoutHost.appendChild(
      makeStyleChoice({
        group: 'layout',
        id,
        label: preset.label,
        sub: `${preset.sub} · spacing ${preset.spacingHorizontal}/${preset.spacingVertical}`,
        selected: mapStyleState.layout === id,
      })
    );
  });

  Object.entries(NODE_LENGTH_PRESETS).forEach(([id, preset]) => {
    nodeLengthHost.appendChild(
      makeStyleChoice({
        group: 'nodeLength',
        id,
        label: preset.label,
        sub: `${preset.sub} · max ${preset.maxWidth}px`,
        selected: mapStyleState.nodeLength === id,
      })
    );
  });

  Object.entries(MAP_LINK_PRESETS).forEach(([id, preset]) => {
    linkHost.appendChild(
      makeStyleChoice({
        group: 'linkStyle',
        id,
        label: preset.label,
        sub: preset.sub,
        selected: mapStyleState.linkStyle === id,
      })
    );
  });
}

function wireMapStyleModifier() {
  try {
    const btn = document.getElementById('mapBtnStyle');
    const modal = document.getElementById('mapStyleModal');
    const btnClose = document.getElementById('mapStyleClose');
    const btnReset = document.getElementById('mapStyleReset');
    const btnApply = document.getElementById('mapStyleApply');

    if (btn && !btn.__bound) {
      btn.addEventListener('click', () => {
        openMapStyleModal();
      });
      btn.__bound = true;
    }

    if (btnClose && !btnClose.__bound) {
      btnClose.addEventListener('click', closeMapStyleModal);
      btnClose.__bound = true;
    }

    if (btnReset && !btnReset.__bound) {
      btnReset.addEventListener('click', resetMapStyleToDefault);
      btnReset.__bound = true;
    }

    if (btnApply && !btnApply.__bound) {
      btnApply.addEventListener('click', async () => {
        await applyMapStyleState({ save: true, layout: true });
        showToast('Map style applied ✓', 'ok', 1800);
        closeMapStyleModal();
      });
      btnApply.__bound = true;
    }

    if (modal && !modal.__bound) {
      modal.addEventListener('mousedown', (e) => {
        if (e.target === modal) closeMapStyleModal();
      });

      ['pointerdown', 'mousedown', 'click', 'dblclick', 'wheel', 'touchstart'].forEach((evt) => {
        modal.addEventListener(
          evt,
          (e) => {
            e.stopPropagation();
          },
          { passive: evt === 'wheel' || evt === 'touchstart' }
        );
      });

      modal.__bound = true;
    }

    if (!document.__mapStyleEscapeBound) {
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeMapStyleModal();
      });
      document.__mapStyleEscapeBound = true;
    }

    applyMapStyleState({ save: false, layout: false });

    try {
      log('Map style modifier: wired');
    } catch {}
  } catch (e) {
    try {
      log('❌ wireMapStyleModifier failed: ' + (e?.message || e));
    } catch {}
  }
}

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

// S4B: pane splitter drag lifecycle migrated from mouse-only events to one
// unified Pointer Events path (mouse, touch, and pen). Geometry, minimums,
// clamping, callbacks, and the #splitHtml drag-to-open behavior are unchanged;
// only the input lifecycle was replaced. A shared idempotent finalizer prevents
// double finalization across pointerup / pointercancel / lostpointercapture.
// Pointer capture keeps the drag alive when the finger leaves the touch lane.
function makeResizable(splitter, left, container, getMaxWidth, getMinWidth, onDrag, onDragStart) {
  let dragging = false,
    activePointerId = null,
    startX = 0,
    startW = 0,
    finalized = false;
  // Shared cleanup: runs exactly once per drag, safe to call from
  // pointerup, pointercancel, or lostpointercapture.
  const finalize = (reason) => {
    if (finalized) return;
    finalized = true;
    if (dragging) log(reason === 'cancel' ? 'Splitter drag cancel' : 'Splitter drag end');
    dragging = false;
    activePointerId = null;
    try {
      if (typeof splitter.releasePointerCapture === 'function' &&
          typeof splitter.hasPointerCapture === 'function' &&
          activePointerId !== null &&
          splitter.hasPointerCapture(activePointerId)) {
        splitter.releasePointerCapture(activePointerId);
      }
    } catch {}
  };
  splitter.addEventListener('pointerdown', (e) => {
    if (dragging && activePointerId !== null && e.pointerId !== activePointerId) return; // one pointer at a time
    if (e.pointerType === 'mouse') {
      if (e.button !== 0) return; // primary button only
    } else if (e.isPrimary === false) {
      return; // touch/pen: primary pointer only where supported
    }
    finalized = false;
    activePointerId = e.pointerId;
    startX = e.clientX;
    startW = left.getBoundingClientRect().width;
    dragging = true;
    log(`Splitter drag start (${splitter.id || 'splitter'}, ${e.pointerType})`);
    try {
      if (typeof splitter.setPointerCapture === 'function') splitter.setPointerCapture(e.pointerId);
    } catch {}
    e.preventDefault(); // only for this splitter gesture
    if (typeof onDragStart === 'function') onDragStart();
  });
  window.addEventListener('pointermove', (e) => {
    if (!dragging || e.pointerId !== activePointerId) return;
    const dx = e.clientX - startX;
    let w = startW + dx;
    const minW = getMinWidth ? getMinWidth() : 200;
    const maxW = getMaxWidth ? getMaxWidth() : container.getBoundingClientRect().width - 200;
    if (w < minW) w = minW;
    if (w > maxW) w = maxW;
    left.style.width = w + 'px';
    left.style.flex = `0 0 ${w}px`;
    constrainHtmlControlsToPane();
    if (typeof onDrag === 'function') onDrag();
    e.preventDefault(); // only during the active splitter drag
  });
  window.addEventListener('pointerup', (e) => {
    if (e.pointerId !== activePointerId) return;
    finalize('end');
  });
  window.addEventListener('pointercancel', (e) => {
    if (e.pointerId !== activePointerId) return;
    finalize('cancel');
  });
  splitter.addEventListener('lostpointercapture', (e) => {
    // Capture loss alone must not duplicate the pointerup finalization.
    if (dragging && activePointerId === e.pointerId) finalize('cancel');
  });
}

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

function isTopLevel() {
  try {
    return window.self === window.top;
  } catch {
    return false;
  }
}
function openPickerUsable() {
  return isTopLevel() && window.isSecureContext && 'showOpenFilePicker' in window;
}
function savePickerUsable() {
  return isTopLevel() && window.isSecureContext && 'showSaveFilePicker' in window;
}

function normalizeMdName(name) {
  const n = (name || 'markmap.md').trim() || 'markmap.md';
  return n.toLowerCase().endsWith('.md') ? n : n + '.md';
}
function todayStamp() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}
function addDateSuffixForDownload(filename) {
  const safe = normalizeMdName(filename);
  const base = safe.replace(/\.md$/i, '');
  return `${base}_${todayStamp()}.md`;
}
function downloadFallback(text, filename) {
  const datedName = addDateSuffixForDownload(filename);
  log(`downloadFallback(): downloading "${datedName}" (${text.length} chars)`);
  const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = datedName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  dirty = false;
  setStatus(`Downloaded ✓ ${datedName}`);
  showToast(`Downloaded ✓ ${datedName}`, 'download');
  log('downloadFallback(): done');
  updateDocumentTitle();
  clearDraft(currentFileName); // successful save clears draft
}

async function ensureWritePermission(handle) {
  try {
    if (!handle?.queryPermission || !handle?.requestPermission) {
      log('ensureWritePermission(): permission API not available -> assume OK');
      return true;
    }
    const q = await handle.queryPermission({ mode: 'readwrite' });
    log(`ensureWritePermission(): queryPermission(readwrite) => ${q}`);
    if (q === 'granted') return true;
    if (q === 'prompt') {
      const r = await handle.requestPermission({ mode: 'readwrite' });
      log(`ensureWritePermission(): requestPermission(readwrite) => ${r}`);
      return r === 'granted';
    }
    return false;
  } catch (e) {
    log(`ensureWritePermission() error: ${e?.message || e}`);
    return false;
  }
}

async function saveToHandle(handle, text) {
  log('saveToHandle(): begin');
  const saveGeneration = externalHandleGeneration;
  const ok = await ensureWritePermission(handle);
  if (!ok) throw new Error('Write permission denied');
  const writable = await handle.createWritable();
  log('saveToHandle(): writable opened');
  await writable.write(text);
  log(`saveToHandle(): wrote ${text.length} chars`);
  await writable.close();
  let savedModified = 0;
  if (typeof hotAfterSave === 'function') savedModified = await hotAfterSave(handle, saveGeneration);
  log('saveToHandle(): closed');
  log('saveToHandle(): success');
  dirty = false;
  renderWorkspaceDocumentStatus();
  setStatus(`Saved ✓ ${currentFileName}`);
  showToast(`Saved ✓ ${currentFileName}`, 'ok');
  updateDocumentTitle();
  clearDraft(currentFileName); // successful save clears draft

  if (globalThis.WORKSPACE_STATE?.activeFile) {
    globalThis.scheduleWorkspaceIndexRebuild?.('save');
  }
  return savedModified;
}

async function openSmart() {
  log('openSmart(): begin (try writable first)');
  if (openPickerUsable()) {
    try {
      log('openSmart(): using showOpenFilePicker (writable)');
      const [handle] = await window.showOpenFilePicker({
        multiple: false,
        types: [
          {
            description: 'Markdown',
            accept: { 'text/markdown': ['.md', '.markdown', '.txt'] },
          },
        ],
      });
      const f = await handle.getFile();
      activateWritableHandle({
        handle,
        fileName: f.name || 'markmap.md',
        lastModified: f.lastModified || 0,
        reason: 'openSmart',
      });
      updateDocumentTitle();
      await addRecentFile(handle, currentFileName);
      log(`🕘 Recents: added ${currentFileName}`);
      const openedText = await f.text();
      md.value = openedText;
      if (window.__cmSetText) window.__cmSetText(md.value);
      dirty = false;
      setStatus(modeLabel());
      log(`openSmart(): loaded WRITABLE "${currentFileName}" (${f.size} bytes)`);
      globalThis.synchronizeDocumentModeSurface?.()?.catch?.(() => {});

      // ACT G2C: When a saved Report is reopened through the normal Open
      // workflow, classify it as a Report, clear stale workspace activeFile,
      // establish saved Report identity, and keep ACT D exclusion active.
      if (typeof isSavedReportMarkdown === 'function' && isSavedReportMarkdown(openedText)) {
        __virtualReportSession = {
          kind: 'report',
          virtual: false,
          saved: true,
          sourcePath: null,
          suggestedFilename: currentFileName,
        };
        // Clear stale workspace activeFile (previous Journal/Concept).
        if (globalThis.WORKSPACE_STATE) {
          globalThis.WORKSPACE_STATE.activeFile = null;
        }
        globalThis.persistActiveWorkspaceFile?.();
        window.updateWorkspaceActiveFileHighlight?.();
        // Clear Task baseline so ACT D stays excluded for the Report.
        __taskBaseline = null;
        // Refresh Report panel availability (Generate stays disabled).
        try {
          globalThis.MME_REPORT_PANEL?.refresh?.();
        } catch (e) {
          log?.(`Report: G2C panel refresh failed: ${e?.message || e}`);
        }
        log?.(`Report: G2C reopened saved Report identity kind=report virtual=false saved=true filename=${currentFileName}`);
      } else {
        // Normal external document: clear any stale Report identity.
        if (__virtualReportSession && __virtualReportSession.kind === 'report') {
          __virtualReportSession = null;
          log?.('Report: G2C identity cleared on normal external document open');
          // ACT H3: discard any stale reconciliation session with it.
          try {
            globalThis.MME_DRAWIO_REPORT_PANEL?.resetSession?.('navigation');
          } catch {}
          // ACT H3: refresh the Report panel so the Draw.io button disables.
          try {
            globalThis.MME_REPORT_PANEL?.refresh?.();
          } catch {}
        }
      }

      const restored = maybeRestoreDraftAfterOpen('openSmart(writable)');
      if (!restored) {
        hasAutoFitted = false;
        render('openSmart(writable) render()');
      }

      // ACT G / T1B: capture the post-open Task baseline so the next physical
      // Save can reconcile checkbox changes. Report documents are excluded
      // internally (the saved-report branch above sets report identity).
      captureTaskBaseline();
      return;
    } catch (e) {
      if (e && e.name === 'AbortError') {
        log('openSmart(): user canceled writable picker (AbortError). No fallback.');
        setStatus('Open canceled');
        return;
      }
      log(`openSmart(): writable picker failed -> ${e?.name || ''} ${e?.message || e}`);
      log('openSmart(): falling back to read-only file input...');
    }
  } else {
    log(
      `openSmart(): writable picker not usable. secure=${window.isSecureContext}, api=${'showOpenFilePicker' in window}, top=${isTopLevel()}`
    );
  }
  activateWritableHandle({ handle: null, reason: 'openSmart fallback' });
  fileInput.value = '';
  fileInput.click();
  log('openSmart(): triggered read-only file input');
}

// ================================
// New Document
// ================================
let __newDocCounter = 1;

// Programmatic dirty suppression counter.
// Incremented before programmatic text changes, decremented after.
// When > 0, the 'input' event listener does not set dirty=true.
let __programmaticTextChange = 0;

// ---- ACT D: Conservative pre-save Task reconciliation ----

// Canonical Task text cleaner (uses canonical parser when available).
function getCanonicalTaskText(rawLine) {
  try {
    const parsed = globalThis.parseMarkdownTasks?.(rawLine);
    if (parsed && parsed[0] && typeof parsed[0].text === 'string') {
      return parsed[0].text;
    }
  } catch {}

  const text = String(rawLine || '');
  const match = text.match(/^(\s*[-*+]\s+\[[ xX]\]\s+)(.*)$/);
  if (!match) return text;

  let content = match[2] || '';
  content = content.replace(/<!--\s*mme-task:[\s\S]*?-->/gi, '').trim();
  // Single shared visible-priority-token removal grammar (pure lifecycle
  // owner). Inline fallback preserves identical semantics if the lifecycle
  // module is unexpectedly absent.
  const __lifecycle = globalThis.MME_TASK_LIFECYCLE;
  if (__lifecycle && typeof __lifecycle.removePriorityTokens === 'function') {
    content = __lifecycle.removePriorityTokens(content);
  } else {
    content = content
      .replace(/#p[123]\b/gi, '')
      .replace(/\s+/g, ' ')
      .trim();
  }
  return content;
}

function getLocalIsoDate() {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// Narrow public publication for the Task Board Quick View consumer.
// main.js remains the single reader of the system clock; the Board calls this
// public owner and passes `today` explicitly to the pure lifecycle module
// (which never reads the clock itself). No duplicate date calculation is
// introduced in consumer modules.
try {
  globalThis.getLocalIsoDate = getLocalIsoDate;
  window.getLocalIsoDate = getLocalIsoDate;
} catch {}

function rewriteTaskMetadataComment(text, desiredChecked) {
  const str = String(text || '');
  const commentMatch = str.match(/(<!--\s*mme-task:)([\s\S]*?)(\s*-->)/i);

  if (!commentMatch) {
    if (!desiredChecked) return str;
    const today = getLocalIsoDate();
    return `${str.trim()} <!-- mme-task: completed=${today} -->`;
  }

  let inner = String(commentMatch[2] || '').trim();

  if (desiredChecked) {
    const hasCompleted = /(?:^|;\s*)completed\s*=/i.test(inner);
    if (!hasCompleted) {
      inner = inner ? `completed=${getLocalIsoDate()}; ${inner}` : `completed=${getLocalIsoDate()}`;
    }
  } else {
    inner = inner
      .replace(/(?:^|;\s*)completed\s*=\s*[^;]+/i, '')
      .replace(/^;\s*/, '')
      .replace(/;\s*$/, '')
      .trim();
  }

  if (!inner) {
    return str.replace(commentMatch[0], '').trim();
  }

  return `${str.slice(0, commentMatch.index)}<!-- mme-task: ${inner} -->${str.slice(commentMatch.index + commentMatch[0].length)}`;
}

// Task baseline for pre-save reconciliation.
let __taskBaseline = null;

// ACT G: Virtual Report session identity.
let __virtualReportSession = null;

function captureTaskBaseline() {
  // ACT G: Skip baseline capture for Report documents.
  if (__virtualReportSession?.kind === 'report') {
    return;
  }
  try {
    const text = String(md.value || '');
    const tasks = globalThis.parseMarkdownTasks?.(text) || [];
    __taskBaseline = tasks.map((t) => ({
      line: t.line,
      done: t.done,
      text: t.text,
      raw: t.raw,
    }));
  } catch {
    __taskBaseline = null;
  }
}

function reconcileTasksBeforeSave() {
  const currentText = String(md.value || '');
  const currentTasks = globalThis.parseMarkdownTasks?.(currentText) || [];
  const lifecycle = globalThis.MME_TASK_LIFECYCLE;

  // ACT G: Report documents are excluded from Task reconciliation by identity.
  if (__virtualReportSession?.kind === 'report') {
    return {
      changed: false,
      text: currentText,
      skippedReason: 'report-document',
      completedAdded: 0,
      completedRemoved: 0,
      openedAdded: 0,
      ambiguous: 0,
    };
  }
  if (!__taskBaseline) {
    return {
      changed: false,
      text: currentText,
      skippedReason: 'no-baseline',
      completedAdded: 0,
      completedRemoved: 0,
      openedAdded: 0,
      ambiguous: 0,
    };
  }
  if (!lifecycle || typeof lifecycle.matchTasksForSave !== 'function') {
    return {
      changed: false,
      text: currentText,
      skippedReason: 'no-lifecycle',
      completedAdded: 0,
      completedRemoved: 0,
      openedAdded: 0,
      ambiguous: 0,
    };
  }
  if (currentTasks.length === 0) {
    return {
      changed: false,
      text: currentText,
      skippedReason: 'no-tasks',
      completedAdded: 0,
      completedRemoved: 0,
      openedAdded: 0,
      ambiguous: 0,
    };
  }

  const today = getLocalIsoDate();
  const lines = currentText.split('\n');
  let changed = false;
  let completedAdded = 0;
  let completedRemoved = 0;
  let openedAdded = 0;

  // T1B (ACT D): reorder-safe matching. matchTasksForSave aligns Tasks by
  // canonical text, so a checkbox change on a MOVED Task is still reconciled
  // even though its line number changed. The observed current checkbox is
  // authoritative; applySaveLifecycle only edits the task-local mme-task
  // comment (the checkbox marker is never rewritten here).
  const match = lifecycle.matchTasksForSave(__taskBaseline, currentTasks);
  const ambiguous = match.ambiguous;

  for (const pair of match.pairs) {
    const baseline = __taskBaseline[pair.baseline];
    const current = currentTasks[pair.current];
    if (!baseline || !current) continue;

    // Checkbox-authoritative: only act when the current checkbox disagrees
    // with the baseline completion state.
    if (current.done === baseline.done) continue;

    // IDEMPOTENCE: applySaveLifecycle reports changed=false when the current
    // line already reflects the desired completion state.
    const res = lifecycle.applySaveLifecycle(current.raw, {
      today,
      isNew: false,
      checked: current.done,
      explicitStatus: null,
    });

    if (res.ok && res.changed) {
      const lineIndex = current.line - 1;
      if (lineIndex >= 0 && lineIndex < lines.length) {
        lines[lineIndex] = res.line;
        changed = true;
        if (res.added.completed) completedAdded++;
        if (res.removed.completed) completedRemoved++;
      }
    }
  }

  // ACT B: source-proven NEW Tasks (unique insertions since the last
  // successful Save) receive opened=today through the lifecycle owner.
  // Only match.newIndices is processed: ambiguous regions, cap-skipped
  // rewrites (skippedRewrite), deleted baseline entries, and legacy pairs are
  // never touched here, which preserves the no-backfill policy. The writer is
  // add-only-if-absent, so a valid hand-written opened date is preserved.
  // explicitStatus uses the parser-normalized raw status only; Todo exists by
  // absence and is never serialized. The lifecycle owner remains the only
  // metadata writer (no manual mme-task construction in main.js).
  for (const newIndex of match.newIndices || []) {
    if (!Number.isInteger(newIndex)) continue;
    const current = currentTasks[newIndex];
    if (!current || typeof current.raw !== 'string' || !current.raw) continue;

    const lineIndex = current.line - 1;
    if (!Number.isInteger(lineIndex) || lineIndex < 0 || lineIndex >= lines.length) continue;

    const res = lifecycle.applySaveLifecycle(current.raw, {
      today,
      isNew: true,
      checked: Boolean(current.done),
      explicitStatus: current.status || null,
    });

    if (res.ok && res.changed) {
      lines[lineIndex] = res.line;
      changed = true;
      if (res.added && res.added.opened) openedAdded++;
    }
  }

  if (!changed) {
    return { changed: false, text: currentText, completedAdded, completedRemoved, openedAdded, ambiguous };
  }

  return { changed: true, text: lines.join('\n'), completedAdded, completedRemoved, openedAdded, ambiguous };
}

// ---- ACT 5A: Managed Project reconciliation (pure owner + narrow orchestration) ----

// ACT 5D-FU: production short-ID generator, workspace-scoped. New IDs are
// prj_0001 … (minimum 4 digits, unbounded growth). Allocation ALWAYS
// reserves against the COMPLETE workspace inventory through the existing
// owners — never the current document alone:
//   1. every managed ID in WORKSPACE_INDEX_STATE.projects (all indexed
//      files, including archived Notes — buildWorkspaceIndex parses every
//      Note record, never filtering by archive flag);
//   2. every managed ID in the live current buffer (covers IDs minted and
//      saved since the last Index rebuild — stale-Index protection);
//   3. every ID allocated earlier in the same operation (operation
//      reservations persist across Saves within one batch so a second Save
//      sees the first Save's IDs even before a rebuild).
// When no workspace is open the generator refuses (returns ''): standalone
// Projects do not exist, so no standalone sequence is ever minted.
// When the inventory cannot be proven complete, reconcileManagedProjects
// diagnoses `inventory-incomplete` and mints nothing.
function generateManagedProjectId() {
  try {
    if (typeof globalThis.collectReservedProjectIds !== 'function'
      || typeof globalThis.nextWorkspaceProjectId !== 'function') {
      return '';
    }
    const st = (typeof WORKSPACE_STATE !== 'undefined' && WORKSPACE_STATE)
      ? WORKSPACE_STATE
      : (globalThis.WORKSPACE_STATE || null);
    const idx = (typeof WORKSPACE_INDEX_STATE !== 'undefined' && WORKSPACE_INDEX_STATE)
      ? WORKSPACE_INDEX_STATE
      : (globalThis.WORKSPACE_INDEX_STATE || null);
    // No workspace open: refuse. Allocation requires an inventory.
    if (!st || !st.rootHandle) return '';
    // Inventory must be current and complete: a non-ready Index means the
    // full file set has not been parsed, so allocation stops.
    if (!idx || idx.ready !== true || !Array.isArray(idx.projects)) return '';
    let liveText = '';
    try {
      liveText = (typeof getCurrentMarkdownText === 'function')
        ? String(getCurrentMarkdownText() || '')
        : String((typeof md !== 'undefined' && md && md.value) || '');
    } catch { liveText = ''; }
    const reservations = Array.isArray(generateManagedProjectId.__reserved)
      ? generateManagedProjectId.__reserved
      : (generateManagedProjectId.__reserved = []);
    const bundle = globalThis.collectReservedProjectIds(idx.projects, liveText, reservations);
    if (bundle.incomplete) return '';
    const id = globalThis.nextWorkspaceProjectId(bundle.ids.concat(reservations));
    if (id) reservations.push(id);
    return id || '';
  } catch { return ''; }
}
// Per-operation reservation reset: the batch adapter calls this before a
// multi-source Apply so the first Save's IDs are visible to later Saves in
// the same operation even before the Index rebuilds.
try {
  globalThis.resetWorkspaceProjectIdReservations = function resetWorkspaceProjectIdReservations() {
    try { generateManagedProjectId.__reserved = []; } catch {}
  };
} catch {}

// ACT 5A: one Project reconciliation orchestration. `today` is computed ONCE per
// Save attempt by the caller and injected here, so every newly managed Project in
// one transaction shares a single date and no per-Project date drift is possible.
// `todayProvider` and `idGenerator` are narrow injection seams used by the
// Project Save-integration validators; production passes the real owners.
function reconcileProjectsBeforeSave(taskReconciledText, today, idGenerator) {
  const currentText = String(taskReconciledText == null ? md.value || '' : taskReconciledText);
  const owner = globalThis.reconcileManagedProjects;

  // ACT 5A: Report documents are excluded by identity, exactly like Tasks.
  if (__virtualReportSession?.kind === 'report') {
    log('ProjectReconcile: skipped (report-document); changed=false inserted=0 unchanged=0 ambiguous=0 malformed=0');
    return {
      changed: false,
      text: currentText,
      skippedReason: 'report-document',
      inserted: 0,
      unchanged: 0,
      ambiguous: 0,
      malformed: 0,
      diagnostics: [],
      projects: [],
    };
  }

  if (!owner || typeof owner !== 'function') {
    return {
      changed: false,
      text: currentText,
      skippedReason: 'no-project-owner',
      inserted: 0,
      unchanged: 0,
      ambiguous: 0,
      malformed: 0,
      diagnostics: [],
      projects: [],
    };
  }

  try {
    return owner(currentText, {
      today: String(today || ''),
      generateId: typeof idGenerator === 'function' ? idGenerator : generateManagedProjectId,
    });
  } catch (e) {
    log(`ProjectReconcile: skipped (error: ${e?.message || e})`);
    return {
      changed: false,
      text: currentText,
      skippedReason: 'error',
      inserted: 0,
      unchanged: 0,
      ambiguous: 0,
      malformed: 0,
      diagnostics: [],
      projects: [],
    };
  }
}

// ACT 5A: one bounded, privacy-safe summary — emitted ONLY after a successful
// physical write. Never logs Project titles, values, currencies or IDs.
function logProjectReconcileSuccess(result) {
  log(
    `ProjectReconcile: changed=${result?.changed === true} inserted=${result?.inserted || 0}` +
      ` unchanged=${result?.unchanged || 0} ambiguous=${result?.ambiguous || 0}` +
      ` malformed=${result?.malformed || 0}`
  );
}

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

function newDocument() {
  try {
    globalThis.__creatingNewDocument = true;

    logContextState('newDocument before confirm');

    if (dirty) {
      const ok = confirm('Current document has unsaved changes. Create new document anyway?');

      if (!ok) {
        globalThis.__creatingNewDocument = false;
        logContextState('newDocument canceled');
        return;
      }
    }

    const starter = getCurrentContextStarter();

    log(
      `newDocument starter: ${JSON.stringify({
        contextId: starter.contextId,
        defaultFileName: starter.defaultFileName,
        firstLine: String(starter.defaultMarkdown || '').split('\n')[0],
        length: String(starter.defaultMarkdown || '').length,
      })}`
    );

    // Fix 5: Capture previous filename before changing it, so we only clear
    // the NEW filename's draft, not the previous mode's draft.
    const previousFileName = currentFileName;

    activateWritableHandle({
      handle: null,
      fileName: starter.defaultFileName,
      reason: 'newDocument',
    });

    // Fix 6: Suppress programmatic dirty while setting text.
    __programmaticTextChange++;
    try {
      md.value = starter.defaultMarkdown;

      if (typeof window.__cmSetText === 'function') {
        window.__cmSetText(starter.defaultMarkdown);
      } else {
        md.dispatchEvent(new Event('input', { bubbles: true }));
      }
    } finally {
      __programmaticTextChange--;
    }

    dirty = false;
    hasAutoFitted = false;
    forceFitNextRender = true;

    // ACT G / T1B: capture the post-open Task baseline for the new document so
    // the next physical Save can reconcile checkbox changes.
    captureTaskBaseline();

    setStatus(modeLabel());
    updateDocumentTitle();

    // Fix 5: Only clear the new document's draft, not the previous one.
    try {
      clearDraft(currentFileName);
    } catch {}

    render('newDocument');

    showToast(`New document ✓ ${currentFileName}`, 'ok');

    setTimeout(() => {
      log(
        `newDocument after setText: ${JSON.stringify({
          currentFileName,
          firstLine: String(md.value || '').split('\n')[0],
          length: String(md.value || '').length,
          contextId: getSelectedAppContextId(),
        })}`
      );
      globalThis.synchronizeDocumentModeSurface?.()?.catch?.(() => {});
    }, 250);
  } catch (e) {
    log('❌ newDocument failed: ' + (e?.message || e));
  } finally {
    setTimeout(() => {
      globalThis.__creatingNewDocument = false;
    }, 250);
  }
}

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

async function saveAsSmart(text, taskAmbiguous = 0) {
  if (!globalThis.MME_WORKSPACE_CAPABILITIES?.canActive?.('saveAs')) {
    const activeId = globalThis.MME_WORKSPACE_CAPABILITIES?.getActiveId?.() || 'current workspace';
    globalThis.MME_APP?.showToast?.(`Save As is not available in ${activeId}`, 'warn', 2000);
    return { ok: false, reason: 'unavailable' };
  }
  const suggestedName = normalizeMdName(currentFileName);
  log(`saveAsSmart(): begin (suggestedName="${suggestedName}")`);
  if (savePickerUsable()) {
    try {
      log('saveAsSmart(): opening showSaveFilePicker...');
      const handle = await window.showSaveFilePicker({
        suggestedName,
        types: [
          {
            description: 'Markdown',
            accept: { 'text/markdown': ['.md', '.markdown', '.txt'] },
          },
        ],
      });
      internalSaveInProgress = true;
      let savedModified = 0;
      try {
        savedModified = await saveToHandle(handle, text);
      } finally {
        internalSaveInProgress = false;
      }
      activateWritableHandle({
        handle,
        fileName: handle.name || suggestedName,
        lastModified: savedModified,
        reason: 'saveAs',
      });
      // ACT 2C — Save As membership. showSaveFilePicker() returns a
      // FileSystemFileHandle only: it carries no parent directory handle, so the
      // destination can never be PROVEN to be inside `notes/`. Following the
      // ACT 2C contract, the result is therefore treated as standalone/external
      // and any previous Workspace identity is released rather than retained.
      // Never inferred from filename, basename or H1 equality.
      //
      // The original Workspace Note is NOT touched here: it keeps its own
      // physical file, storage record and Index entry. The shared Index is not
      // patched, and no metadata writer is involved.
      if (globalThis.WORKSPACE_STATE?.activeFile) {
        globalThis.WORKSPACE_STATE.activeFile = null;
        globalThis.persistActiveWorkspaceFile?.();
        window.updateWorkspaceActiveFileHighlight?.();
        renderWorkspaceActivePanel?.();
        log('saveAsSmart(): released previous Workspace identity (destination not provable inside notes/)');
      }
      captureTaskBaseline();
      if (taskAmbiguous > 0) {
        log(
          `TaskReconcile: baseline refreshed after successful Save As (unresolved Task candidates remain: ambiguous=${taskAmbiguous}; no automatic recovery)`
        );
      }
      dirty = false;
      setStatus(modeLabel());
      log('saveAsSmart(): saved via picker; currentSaveHandle updated');
      return { ok: true };
    } catch (e) {
      if (e && e.name === 'AbortError') {
        log('saveAsSmart(): user canceled Save As dialog (AbortError). No fallback download.');
        setStatus('Save As canceled');
        return { ok: false, reason: 'canceled' };
      }
      log(`saveAsSmart(): picker failed -> ${e?.name || ''} ${e?.message || e}`);
      log('saveAsSmart(): falling back to download...');
    }
  } else {
    log(
      `saveAsSmart(): picker not usable. secure=${window.isSecureContext}, api=${'showSaveFilePicker' in window}, top=${isTopLevel()}`
    );
  }
  downloadFallback(text, suggestedName);
  return { ok: true, reason: 'download' };
}

async function confirmOverwriteExternal() {
  try {
    if (!currentSaveHandle) return true;
    if (!fileLastSeenModified) return true;
    const f = await currentSaveHandle.getFile();
    const lm = f.lastModified || 0;
    if (!lm) return true;
    const changed = lm !== fileLastSeenModified;
    if (!externalStale && !changed) return true;
    const msg =
      'O arquivo "' +
      currentFileName +
      '" foi alterado externamente desde a última versão carregada.\n\nSalvar agora pode sobrescrever mudanças feitas por outro app.\n\nDeseja continuar salvando mesmo assim?';
    const ok = confirm(msg);
    if (!ok) {
      setStatus('Save canceled (external change)');
      showToast('Save canceled — external change detected', 'ok', 2600);
      log('SaveSafeguard: user canceled overwrite');
      return false;
    }
    return true;
  } catch (e) {
    try {
      const ok = confirm(
        'Não foi possível verificar se o arquivo mudou externamente. Deseja continuar salvando?'
      );
      return !!ok;
    } catch {
      return true;
    }
  }
}

async function saveSmart() {
  if (!globalThis.MME_WORKSPACE_CAPABILITIES?.canActive?.('save')) {
    const activeId = globalThis.MME_WORKSPACE_CAPABILITIES?.getActiveId?.() || 'current workspace';
    globalThis.MME_APP?.showToast?.(`Save is not available in ${activeId}`, 'warn', 2000);
    return { ok: false, reason: 'unavailable' };
  }
  log('saveSmart(): begin');

  // ACT D: Conservative pre-save Task reconciliation.
  const reconciled = reconcileTasksBeforeSave();

  // ACT 5A: ONE local date value per Save attempt, injected into the pure
  // Project reconciler so every newly managed Project in this transaction shares
  // one date and there is no per-Project date drift. The pure owner never reads
  // the clock itself. A retry reuses the buffered comment, so no date is
  // regenerated.
  const saveToday = getLocalIsoDate();

  // ACT 5A: Project reconciliation consumes the TASK-reconciled Markdown, so
  // both reconciliations compose in one pass and produce ONE final buffer.
  const taskReconciledText = reconciled.changed ? reconciled.text : String(md.value || '');
  const projectReconciled = reconcileProjectsBeforeSave(taskReconciledText, saveToday);
  let text = projectReconciled.changed ? projectReconciled.text : taskReconciledText;

  if (reconciled.skippedReason) {
    log(
      `TaskReconcile: skipped (${reconciled.skippedReason}); changed=false opened=0 completed=0 reopened=0 ambiguous=${reconciled.ambiguous || 0}`
    );
  } else if (reconciled.changed) {
    log(
      `TaskReconcile: result changed=true opened=${reconciled.openedAdded || 0} completed=${reconciled.completedAdded} reopened=${reconciled.completedRemoved} ambiguous=${reconciled.ambiguous}` +
        (reconciled.ambiguous > 0
          ? ' (unresolved Task candidates remain; no metadata assigned)'
          : '')
    );
  } else if (reconciled.ambiguous > 0) {
    // D5: ambiguity must never be reported as a clean reconciliation.
    log(
      `TaskReconcile: unresolved Task candidates remain (no metadata assigned); changed=false opened=0 completed=0 reopened=0 ambiguous=${reconciled.ambiguous}`
    );
  } else {
    log(
      `TaskReconcile: no changes needed; changed=false opened=0 completed=0 reopened=0 ambiguous=${reconciled.ambiguous || 0}`
    );
  }

  // ACT 5A: EXACTLY ONE programmatic editor-buffer update owns BOTH
  // reconciliations. Task and Project never write the buffer separately, and the
  // accepted __programmaticTextChange guard remains authoritative.
  if (reconciled.changed || projectReconciled.changed) {
    __programmaticTextChange++;
    try {
      md.value = text;
      if (typeof window.__cmSetText === 'function') {
        window.__cmSetText(text);
      }
    } finally {
      __programmaticTextChange--;
    }
  }

  if (currentSaveHandle) {
    internalSaveInProgress = true;
    try {
      log('saveSmart(): attempting overwrite via currentSaveHandle');
      if (!(await confirmOverwriteExternal())) return { ok: false, reason: 'canceled' };
      await saveToHandle(currentSaveHandle, text);
      captureTaskBaseline();
      if (reconciled.ambiguous > 0) {
        log(
          `TaskReconcile: baseline refreshed after successful save (unresolved Task candidates remain: ambiguous=${reconciled.ambiguous}; no automatic recovery)`
        );
      } else {
        log('TaskReconcile: baseline refreshed after successful save');
      }
      log('saveSmart(): overwrite OK');
      // ACT 5A: the Project summary is emitted ONLY here — after the physical
      // write has actually succeeded.
      logProjectReconcileSuccess(projectReconciled);
      return { ok: true };
    } catch (e) {
      log(`saveSmart(): overwrite failed -> ${e?.message || e}`);
      log('saveSmart(): falling back to Save As...');
    } finally {
      internalSaveInProgress = false;
    }
  } else {
    log('saveSmart(): no writable handle -> using Save As');
  }
  const result = await saveAsSmart(text, reconciled.ambiguous || 0);

  // ACT 5A: Save As / download reached a real write. The Project summary is
  // emitted only for a genuinely successful physical write, never for a
  // cancellation (`ok:false, reason:'canceled'`).
  if (result && result.ok === true) {
    logProjectReconcileSuccess(projectReconciled);
  }

  // ACT G: After a successful Save As, mark the Report as saved.
  if (
    result &&
    result.ok === true &&
    __virtualReportSession &&
    __virtualReportSession.kind === 'report'
  ) {
    __virtualReportSession.virtual = false;
    __virtualReportSession.saved = true;
    log('Report: marked saved after Save As');
  }
  return result;
}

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

// HTML preview local panel buttons
function isHtmlPreviewOpen() {
  const pane = document.getElementById('htmlPane');
  return Boolean(pane && pane.style.display === 'block');
}

function ensureHtmlCloseButton() {
  let close = document.getElementById('btnHtmlClose');
  const viewer = document.getElementById('viewer');

  if (!viewer) {
    log?.('HTML Preview close ensure failed: #viewer missing');
    return null;
  }

  if (close) {
    // H2: index.html places the close button in #viewer (outside #htmlPane).
    return close;
  }

  close = document.createElement('button');
  close.id = 'btnHtmlClose';
  close.type = 'button';
  close.textContent = '\u00d7';
  close.title = 'Close HTML Preview';
  close.setAttribute('aria-label', 'Close HTML Preview');

  // Put close button inside viewer, outside htmlPane.
  viewer.appendChild(close);

  log?.('HTML Preview close button recreated inside viewer');

  return close;
}

function wireHtmlCloseButton() {
  const close = ensureHtmlCloseButton();
  if (!close) return;

  if (close.__htmlCloseBound) return;

  close.addEventListener(
    'click',
    (event) => {
      event.preventDefault();
      event.stopPropagation();

      log?.('HTML Preview close button clicked');

      if (typeof hideHtmlPreview === 'function') {
        hideHtmlPreview();
      } else {
        log?.('HTML Preview close failed: hideHtmlPreview missing');
      }
    },
    true
  );

  close.__htmlCloseBound = true;
  log?.('HTML Preview close button wired');
}

function htmlReopenAllowed() {
  try {
    const V = globalThis.MME_VIEW_LAYOUT;
    const cur = V?.getCurrentPreset?.();
    const id = typeof cur === 'string' ? cur : cur?.id;
    return id === 'review' || id === 'presentation';
  } catch { return false; }
}

function updateHtmlPreviewButtons() {
  const edge = document.getElementById('btnHtmlEdgeOpen');
  const close = ensureHtmlCloseButton();

  const isOpen = isHtmlPreviewOpen();
  const show = htmlReopenAllowed() && !isOpen;

  if (edge) {
    edge.textContent = '\u003c/\u003e';
    edge.setAttribute('aria-label', 'Open HTML Preview');
    edge.setAttribute('title', 'Open HTML Preview');

    edge.hidden = !show;
    edge.style.display = show ? 'inline-flex' : 'none';
    edge.setAttribute('aria-hidden', show ? 'false' : 'true');
  }

  if (close) {
    close.textContent = '\u00d7';
    close.setAttribute('aria-label', 'Close HTML Preview');
    close.setAttribute('title', 'Close HTML Preview');

    close.hidden = !isOpen;
    close.style.display = isOpen ? 'inline-flex' : 'none';
    close.setAttribute('aria-hidden', isOpen ? 'false' : 'true');

    // Force enough inline style for diagnostics.
    if (isOpen) {
      close.style.visibility = 'visible';
      close.style.opacity = '1';
      close.style.pointerEvents = 'auto';
    }
  }

  if (typeof setHtmlPreviewOpenClass === 'function') {
    setHtmlPreviewOpenClass(isOpen);
  }

  log?.(
    `HTML Preview controls updated open=${isOpen} edge=${Boolean(edge)} close=${Boolean(close)} closeHidden=${close ? close.hidden : '(missing)'} closeDisplay=${close ? close.style.display || '(css)' : '(missing)'}`
  );
}

function ensureHtmlOverlayControls() {
  let overlay = document.getElementById('htmlOverlayControls');

  const viewer = document.getElementById('viewer');

  if (overlay) {
    // H2: index.html places the overlay in #viewer (outside #htmlPane).
    return overlay;
  }

  if (!viewer) {
    log?.('HTML Preview overlay ensure failed: #viewer missing');
    return null;
  }

  overlay = document.createElement('div');
  overlay.id = 'htmlOverlayControls';
  overlay.hidden = true;

  overlay.innerHTML = `
    <button
      id="htmlBtnCopyText"
      type="button"
      title="Copy rendered text"
      aria-label="Copy rendered text"
    >
      📋<span class="htmlIconBadge" aria-hidden="true">Aa</span>
    </button>

    <button
      id="htmlBtnCopyHtml"
      type="button"
      title="Copy HTML"
      aria-label="Copy HTML"
    >
      📋<span class="htmlIconBadge" aria-hidden="true">&lt;/&gt;</span>
    </button>

    <button
      id="htmlBtnExport"
      type="button"
      title="Export HTML"
      aria-label="Export HTML"
    >
      ⬇️
    </button>

    <button
      id="htmlBtnTop"
      type="button"
      title="Scroll HTML preview to top"
      aria-label="Scroll HTML preview to top"
    >
      ⤒
    </button>
  `;

  viewer.appendChild(overlay);
  log?.('HTML Preview overlay recreated inside viewer');

  // Re-wire newly created buttons
  if (typeof wireHtmlOverlayControls === 'function') {
    wireHtmlOverlayControls();
  }

  return overlay;
}

function setHtmlPreviewOpenClass(isOpen) {
  document.documentElement.classList.toggle('html-preview-open', Boolean(isOpen));

  const overlay = ensureHtmlOverlayControls();
  ensureHtmlFullscreenButton();

  if (overlay) {
    overlay.hidden = !isOpen;
    overlay.style.display = isOpen ? 'flex' : 'none';
  }

  log?.(
    `HTML Preview open class set open=${Boolean(isOpen)} overlay=${Boolean(
      overlay
    )} hidden=${overlay ? overlay.hidden : '(missing)'} display=${
      overlay ? overlay.style.display || '(css)' : '(missing)'
    }`
  );
}

// Bounds the HTML control surface to the live HTML pane rectangle.
// The controls are reparented under #viewer at runtime, so a viewer-relative
// max-width/right would let them cross the splitter into Markmap when the HTML
// pane is narrow (DEFECT 2). We measure the real #htmlPane box and clamp the
// controls to it. Harmless no-op when HTML is hidden.
function constrainHtmlControlsToPane() {
  try {
    const pane = document.getElementById('htmlPane');
    const viewer = document.getElementById('viewer');
    if (!pane || !viewer) return;

    const isOpen = pane.style.display === 'block';
    const items = ['htmlOverlayControls', 'btnHtmlClose'];
    for (const id of items) {
      const el = document.getElementById(id);
      if (!el) continue;
      if (!isOpen) {
        el.style.maxWidth = '';
        el.style.right = '';
        continue;
      }
      const paneRect = pane.getBoundingClientRect();
      const viewerRect = viewer.getBoundingClientRect();
      const rightInset = 14;
      const avail = Math.max(0, paneRect.width - rightInset);
      const rightOffset = Math.max(0, viewerRect.right - (paneRect.right - rightInset));
      el.style.maxWidth = avail + 'px';
      el.style.right = rightOffset + 'px';
    }
  } catch (e) {
    try { log(`constrainHtmlControlsToPane failed: ${e?.message || e}`); } catch {}
  }
}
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

async function copyHtmlPreviewText() {
  const pane = document.getElementById('htmlPane');

  if (!pane) {
    showToast?.('HTML preview not found', 'error', 1800);
    return;
  }

  const text = pane.innerText || pane.textContent || '';

  try {
    await navigator.clipboard.writeText(text);
    showToast?.('HTML text copied', 'ok', 1400);
    log?.('HTML Preview: rendered text copied');
  } catch (e) {
    showToast?.('Could not copy HTML text', 'error', 2200);
    log?.(`HTML Preview: copy text failed: ${e?.message || e}`);
  }
}

async function copyHtmlPreviewHtml() {
  const pane = document.getElementById('htmlPane');

  if (!pane) {
    showToast?.('HTML preview not found', 'error', 1800);
    return;
  }

  const html = pane.innerHTML || '';

  try {
    await navigator.clipboard.writeText(html);
    showToast?.('HTML copied', 'ok', 1400);
    log?.('HTML Preview: HTML copied');
  } catch (e) {
    showToast?.('Could not copy HTML', 'error', 2200);
    log?.(`HTML Preview: copy HTML failed: ${e?.message || e}`);
  }
}

function scrollHtmlPreviewToTop() {
  const pane = document.getElementById('htmlPane');

  if (!pane) return;

  pane.scrollTo({
    top: 0,
    behavior: 'smooth',
  });

  log?.('HTML Preview: scrolled to top');
}

function wireHtmlOverlayControls() {
  const btnCopyText = document.getElementById('htmlBtnCopyText');
  const btnCopyHtml = document.getElementById('htmlBtnCopyHtml');
  const btnExport = document.getElementById('htmlBtnExport');
  const btnTop = document.getElementById('htmlBtnTop');

  if (btnCopyText && !btnCopyText.__bound) {
    btnCopyText.addEventListener('click', async (event) => {
      event.preventDefault();
      event.stopPropagation();
      await copyHtmlPreviewText();
    });

    btnCopyText.__bound = true;
  }

  if (btnCopyHtml && !btnCopyHtml.__bound) {
    btnCopyHtml.addEventListener('click', async (event) => {
      event.preventDefault();
      event.stopPropagation();
      await copyHtmlPreviewHtml();
    });

    btnCopyHtml.__bound = true;
  }

  if (btnExport && !btnExport.__bound) {
    btnExport.addEventListener('click', async (event) => {
      event.preventDefault();
      event.stopPropagation();

      if (typeof exportHtmlPreview === 'function') {
        await exportHtmlPreview();
      } else {
        showToast?.('HTML export is not available', 'error', 2200);
        log?.('HTML Preview: exportHtmlPreview missing');
      }
    });

    btnExport.__bound = true;
  }

  if (btnTop && !btnTop.__bound) {
    btnTop.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      scrollHtmlPreviewToTop();
    });

    btnTop.__bound = true;
  }

  log?.('HTML Preview overlay controls wired');

  // ACT 5D.1 — bind heading-link navigation to the persistent HTML Preview
  // surface. Binds once; innerHTML replacement does not remove the listener.
  wireRenderedHeadingAnchors(htmlPane);
}

wireHtmlOverlayControls();

async function copyMarkdownToClipboard() {
  try {
    await navigator.clipboard.writeText(md.value);
    showToast('Markdown copied ✓', 'ok');
    try {
      log('Editor overlay: markdown copied');
    } catch {}
  } catch (e) {
    showToast('Copy markdown failed', 'error');
    try {
      log('❌ copyMarkdownToClipboard failed: ' + (e?.message || e));
    } catch {}
  }
}

function getCurrentMarkdownText() {
  if (typeof window.__cmGetText === 'function') {
    return window.__cmGetText();
  }

  const mdEl = document.getElementById('md');
  return mdEl?.value || '';
}

function downloadTextFile(text, fileName, mimeType = 'text/markdown;charset=utf-8') {
  const blob = new Blob([text || ''], { type: mimeType });
  const url = URL.createObjectURL(blob);

  const a = document.createElement('a');
  a.href = url;
  a.download = fileName || 'document.md';
  document.body.appendChild(a);
  a.click();
  a.remove();

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 500);
}

function getMarkdownExportFileName(defaultName = 'document.md') {
  const name =
    typeof currentFileName !== 'undefined' && currentFileName ? currentFileName : defaultName;

  return String(name || defaultName).replace(/\.[^.]+$/, '') + '.md';
}

function exportCurrentMarkdownFile(fileName) {
  const text = getCurrentMarkdownText();
  const safeName = fileName || getMarkdownExportFileName('slides.md');
  downloadTextFile(text, safeName, 'text/markdown;charset=utf-8');
}

function exportMarkdownDownload() {
  try {
    const text = getCurrentMarkdownText();
    const fileName = getMarkdownExportFileName('slides.md');
    downloadTextFile(text, fileName, 'text/markdown;charset=utf-8');
    showToast(`Exported ✓ ${fileName}`, 'download', 2600);
    log(`Export Slides Markdown: downloaded ${fileName}`);
  } catch (e) {
    showToast(' ❌ Export failed: ' + e.message, 'error');
  }
}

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

// ================================
// Editor Overlay Controls
// ================================
function wireEditorOverlayControls() {
  try {
    const overlay = document.getElementById('editorOverlayControls');
    const btnSearch = document.getElementById('editorBtnSearch');
    const btnCopy = document.getElementById('editorBtnCopyMd');

    if (!overlay) {
      try {
        log('Editor overlay controls: overlay not found');
      } catch {}
      return;
    }

    // Prevent overlay clicks from stealing editor interactions more than necessary.
    ['pointerdown', 'mousedown', 'click', 'dblclick', 'touchstart'].forEach((evt) => {
      overlay.addEventListener(
        evt,
        (e) => {
          e.stopPropagation();
        },
        { passive: evt === 'touchstart' }
      );
    });

    if (btnSearch && !btnSearch.__bound) {
      btnSearch.addEventListener('click', () => {
        try {
          if (typeof window.__cmOpenSearchPanel === 'function') {
            window.__cmOpenSearchPanel();
          } else {
            showToast('Search: Ctrl+F | Replace: Ctrl+H', 'ok', 2600);

            if (typeof window.__cmFocus === 'function') {
              window.__cmFocus();
            } else {
              md.focus();
            }
          }
        } catch (e) {
          showToast('Search: Ctrl+F | Replace: Ctrl+H', 'ok', 2600);
        }
      });

      btnSearch.__bound = true;
    }

    if (btnCopy && !btnCopy.__bound) {
      btnCopy.addEventListener('click', copyMarkdownToClipboard);
      btnCopy.__bound = true;
    }

    try {
      log('Editor overlay controls: wired');
    } catch {}
  } catch (e) {
    try {
      log('❌ wireEditorOverlayControls failed: ' + (e?.message || e));
    } catch {}
  }
}

wireEditorOverlayControls();

// ACT 5D.1 — initial Editor-overlay presentation pass at module load.
// documentMode starts as 'edit', so this is a no-op today; it guarantees the
// helper has run once the wiring completes and guards against any future
// initial-state divergence.
renderDocumentModeTools();

function insertCheckboxFromOverlay(checked) {
  try {
    if (typeof window.__cmApplyCheckboxAtCursor === 'function') {
      window.__cmApplyCheckboxAtCursor(!!checked);
      return;
    }
  } catch (e) {
    try {
      log(`❌ CodeMirror checkbox helper failed: ${e?.message || e}`);
    } catch {}
  }

  // Do not use the hidden textarea while CodeMirror is active.
  // The hidden textarea cursor is not reliable and can point to the end/last line.
  if (!document.body.classList.contains('cmFailed')) {
    try {
      log('Checkbox insert skipped: CodeMirror checkbox helper missing');
    } catch {}
    try {
      showToast('Checkbox helper not ready', 'error', 2400);
    } catch {}
    return;
  }

  // Textarea fallback only when CodeMirror failed.
  try {
    const marker = checked ? '[x]' : '[ ]';
    const el = document.getElementById('md');
    if (!el) return;

    const value = String(el.value || '');
    const start = el.selectionStart ?? value.length;

    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    let lineEnd = value.indexOf('\n', start);
    if (lineEnd < 0) lineEnd = value.length;

    const beforeLine = value.slice(0, lineStart);
    const line = value.slice(lineStart, lineEnd);
    const afterLine = value.slice(lineEnd);

    let newLine;

    if (/^\s*$/.test(line)) {
      const indent = line.match(/^\s*/)?.[0] || '';
      newLine = `${indent}- ${marker} `;
    } else if (/^(\s*)[-*+]\s+\[[ xX]\]\s*/.test(line)) {
      newLine = line.replace(/^(\s*)[-*+]\s+\[[ xX]\]\s*/, `$1- ${marker} `);
    } else if (/^(\s*)[-*+]\s+/.test(line)) {
      newLine = line.replace(/^(\s*)[-*+]\s+/, `$1- ${marker} `);
    } else if (/^(\s*)[-*+]\s*$/.test(line)) {
      const indent = line.match(/^(\s*)/)?.[1] || '';
      newLine = `${indent}- ${marker} `;
    } else if (/^(\s*)\d+[.)]\s+/.test(line)) {
      newLine = line.replace(/^(\s*)\d+[.)]\s+/, `$1- ${marker} `);
    } else {
      const indent = line.match(/^\s*/)?.[0] || '';
      const content = line.slice(indent.length);
      newLine = `${indent}- ${marker} ${content}`;
    }

    const nextValue = beforeLine + newLine + afterLine;
    el.value = nextValue;

    const newCursor = lineStart + newLine.length;
    el.selectionStart = el.selectionEnd = newCursor;

    el.dispatchEvent(new Event('input', { bubbles: true }));
  } catch (e) {
    try {
      log(`❌ Checkbox textarea fallback failed: ${e?.message || e}`);
    } catch {}
  }
}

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

// ================================
// Export: Mindmap SVG + HTML Preview
// ================================

function __exportSafeBaseName(name) {
  try {
    return (
      String(name || 'markmap')
        .replace(/\.(md|markdown|txt)$/i, '')
        .replace(/[\\/:*?"<>|]+/g, '-')
        .replace(/\s+/g, ' ')
        .trim() || 'markmap'
    );
  } catch {
    return 'markmap';
  }
}

function __downloadBlob(textOrBlob, filename, type = 'text/plain;charset=utf-8') {
  try {
    const blob = textOrBlob instanceof Blob ? textOrBlob : new Blob([textOrBlob], { type });

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');

    a.href = url;
    a.download = filename;

    document.body.appendChild(a);
    a.click();
    a.remove();

    URL.revokeObjectURL(url);
    return true;
  } catch (e) {
    try {
      log('❌ downloadBlob failed: ' + (e?.message || e));
    } catch {}
    return false;
  }
}

function __copyComputedStylesToSvgClone(sourceRoot, cloneRoot) {
  try {
    const importantProps = [
      'fill',
      'stroke',
      'stroke-width',
      'stroke-opacity',
      'fill-opacity',
      'opacity',
      'color',
      'font',
      'font-family',
      'font-size',
      'font-weight',
      'font-style',
      'text-decoration',
      'dominant-baseline',
      'text-anchor',
    ];

    function walk(src, dst) {
      if (!src || !dst || src.nodeType !== 1 || dst.nodeType !== 1) return;

      const cs = window.getComputedStyle(src);
      let styleText = dst.getAttribute('style') || '';

      for (const prop of importantProps) {
        const val = cs.getPropertyValue(prop);
        if (val) styleText += `${prop}:${val};`;
      }

      if (styleText) dst.setAttribute('style', styleText);

      const srcChildren = Array.from(src.children || []);
      const dstChildren = Array.from(dst.children || []);

      for (let i = 0; i < Math.min(srcChildren.length, dstChildren.length); i++) {
        walk(srcChildren[i], dstChildren[i]);
      }
    }

    walk(sourceRoot, cloneRoot);
  } catch (e) {
    try {
      log('⚠️ SVG export: computed style copy failed: ' + (e?.message || e));
    } catch {}
  }
}

function __injectSvgExportStyle(svgEl, isDark) {
  try {
    const style = document.createElementNS('http://www.w3.org/2000/svg', 'style');

    const bg = isDark ? '#1e1e1e' : '#ffffff';
    const text = isDark ? '#d4d4d4' : '#1a1a1a';
    const active = isDark ? '#4fc3f7' : '#1976d2';
    const circleFill = isDark ? '#444444' : '#ffffff';
    const circleStroke = isDark ? '#666666' : '#999999';

    style.textContent = `
      svg {
        background: ${bg};
      }

      .markmap-node text {
        fill: ${text} !important;
        opacity: 1 !important;
      }

      .markmap-node foreignObject,
      .markmap-node foreignObject div {
        color: ${text} !important;
        opacity: 1 !important;
      }

      .markmap-node.__active text {
        fill: ${active} !important;
        font-weight: 700 !important;
      }

      .markmap-node.__active foreignObject div {
        color: ${active} !important;
        font-weight: 700 !important;
      }

      .markmap-node circle {
        fill: ${circleFill};
        stroke: ${circleStroke};
      }

      .markmap-link {
        stroke-opacity: ${isDark ? '0.85' : '0.65'};
        stroke-width: 2px;
      }
    `;

    svgEl.insertBefore(style, svgEl.firstChild);
  } catch (e) {
    try {
      log('⚠️ SVG export: style injection failed: ' + (e?.message || e));
    } catch {}
  }
}

function exportMindmapSvg() {
  try {
    if (!mapSvg) {
      showToast('SVG export error: map SVG not found', 'error', 3200);
      return;
    }

    const rect = mapSvg.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width || mapSvg.clientWidth || 1200));
    const height = Math.max(1, Math.round(rect.height || mapSvg.clientHeight || 800));

    const clone = mapSvg.cloneNode(true);

    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');

    // Fixed viewBox preserves the exported map coordinate system.
    clone.setAttribute('viewBox', `0 0 ${width} ${height}`);

    // Make it fill the browser viewport when opened directly.
    // This reduces the white side area in Chrome/Edge SVG viewer.
    clone.setAttribute('width', '100%');
    clone.setAttribute('height', '100%');
    clone.setAttribute('preserveAspectRatio', 'xMidYMid meet');

    const isDark = document.documentElement.classList.contains('dark');
    const bg = isDark ? '#1e1e1e' : '#ffffff';

    clone.style.background = bg;
    clone.setAttribute('style', `background:${bg};display:block;width:100vw;height:100vh;`);

    // Copy computed styles BEFORE adding extra nodes,
    // otherwise child indexes can shift.
    __copyComputedStylesToSvgClone(mapSvg, clone);

    // Inject explicit SVG-local theme styles.
    // This avoids depending on app CSS like html.dark.
    __injectSvgExportStyle(clone, isDark);

    // Add background rectangle after style copying.
    const bgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bgRect.setAttribute('x', '0');
    bgRect.setAttribute('y', '0');
    bgRect.setAttribute('width', '100%');
    bgRect.setAttribute('height', '100%');
    bgRect.setAttribute('fill', bg);

    // Put bg after <style>, but before visual content.
    const firstNonStyle = Array.from(clone.childNodes).find((n) => n.nodeName !== 'style');
    clone.insertBefore(bgRect, firstNonStyle || clone.firstChild);

    const serializer = new XMLSerializer();
    let svgText = serializer.serializeToString(clone);

    if (!svgText.startsWith('<?xml')) {
      svgText = `<?xml version="1.0" encoding="UTF-8"?>\n${svgText}`;
    }

    const base = __exportSafeBaseName(currentFileName);
    const stamp =
      typeof todayStamp === 'function' ? todayStamp() : new Date().toISOString().slice(0, 10);

    const filename = `${base}_mindmap_${stamp}.svg`;

    const ok = __downloadBlob(svgText, filename, 'image/svg+xml;charset=utf-8');

    if (ok) {
      showToast(`Exported SVG ✓ ${filename}`, 'download', 2600);
      log(`Export SVG: downloaded ${filename}`);
    } else {
      showToast('SVG export failed', 'error', 3200);
    }
  } catch (e) {
    const msg = e?.message || String(e);
    showToast('SVG export error: ' + msg, 'error', 3800);
    try {
      log('❌ exportMindmapSvg failed: ' + msg);
    } catch {}
  }
}

function __escapeHtmlText(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function __standaloneHtmlCss(isDark) {
  return `
:root {
  --bg: ${isDark ? '#1e1e1e' : '#ffffff'};
  --text: ${isDark ? '#d4d4d4' : '#1a1a1a'};
  --html-bg: ${isDark ? '#252526' : '#fafafa'};
  --html-border: ${isDark ? '#3e3e42' : '#cccccc'};
  --table-border: ${isDark ? '#555555' : '#cfcfcf'};
  --table-head-bg: ${isDark ? '#3a3a3a' : '#f3f3f3'};
  --code-bg: ${isDark ? '#2a2a2a' : '#f4f4f4'};
}

html, body {
  margin: 0;
  padding: 0;
  background: var(--bg);
  color: var(--text);
  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  line-height: 1.5;
}

body {
  padding: 24px;
}

main {
  max-width: 1100px;
  margin: 0 auto;
  background: var(--html-bg);
  border: 1px solid var(--html-border);
  border-radius: 12px;
  padding: 24px;
}

h1, h2, h3, h4, h5, h6 {
  line-height: 1.25;
}

a {
  color: ${isDark ? '#4fc3f7' : '#1976d2'};
}

table {
  border-collapse: collapse;
  width: 100%;
  margin: 12px 0;
}

th, td {
  border: 1px solid var(--table-border);
  padding: 6px 8px;
  vertical-align: top;
}

thead th {
  background: var(--table-head-bg);
  font-weight: 700;
}

tbody tr:nth-child(even) {
  background: rgba(127, 127, 127, 0.06);
}

img {
  max-width: 100%;
  height: auto;
}

pre {
  overflow: auto;
}

pre.shiki {
  padding: 12px;
  border-radius: 8px;
  border: 1px solid var(--html-border);
}

pre.shiki code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace;
  font-size: 12px;
}

:not(pre) > code {
  background: var(--code-bg);
  color: var(--text);
  padding: 2px 5px;
  border-radius: 4px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace;
  font-size: 0.9em;
}

blockquote {
  border-left: 4px solid ${isDark ? '#555' : '#ddd'};
  margin-left: 0;
  padding-left: 12px;
  opacity: 0.9;
}

.code-block {
  position: relative;
}

.copy-btn {
  position: absolute;
  top: 6px;
  right: 6px;
  font-size: 12px;
  padding: 2px 6px;
  cursor: pointer;
  opacity: 0.75;
}

.copy-btn:hover {
  opacity: 1;
}
`;
}

async function exportHtmlPreview() {
  try {
    const mdEl = document.getElementById('md');
    if (!mdEl) {
      showToast('HTML export error: markdown source not found', 'error', 3200);
      return;
    }

    if (typeof renderHtmlWithShiki !== 'function') {
      showToast('HTML export error: HTML renderer not available', 'error', 3200);
      return;
    }

    const isDark = document.documentElement.classList.contains('dark');
    const title = currentFileName || 'markmap.md';
    const bodyHtml = await renderHtmlWithShiki(mdEl.value);

    const css = __standaloneHtmlCss(isDark);

    const standalone = `<!DOCTYPE html>
<html lang="pt-BR"${isDark ? ' class="dark"' : ''}>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${__escapeHtmlText(title)} - HTML Preview</title>
  <style>
${css}
  </style>
</head>
<body>
  <main>
${bodyHtml}
  </main>

  <script>
  document.addEventListener('click', async function(e) {
    var btn = e.target.closest('.copy-btn');
    if (!btn) return;

    var block = btn.closest('.code-block');
    var codeEl = block && block.querySelector('pre code');
    var code = codeEl ? codeEl.innerText : '';

    try {
      await navigator.clipboard.writeText(code);
      btn.textContent = 'Copied!';
      setTimeout(function(){ btn.textContent = 'Copy'; }, 1200);
    } catch {
      btn.textContent = 'Failed';
      setTimeout(function(){ btn.textContent = 'Copy'; }, 1200);
    }
  });
  <\/script>
</body>
</html>`;

    const base = __exportSafeBaseName(currentFileName);
    const stamp =
      typeof todayStamp === 'function' ? todayStamp() : new Date().toISOString().slice(0, 10);
    const filename = `${base}_preview_${stamp}.html`;

    const ok = __downloadBlob(standalone, filename, 'text/html;charset=utf-8');

    if (ok) {
      showToast(`Exported HTML ✓ ${filename}`, 'download', 2600);
      log(`Export HTML: downloaded ${filename}`);
    } else {
      showToast('HTML export failed', 'error', 3200);
    }
  } catch (e) {
    const msg = e?.message || String(e);
    showToast('HTML export error: ' + msg, 'error', 3800);
    try {
      log('❌ exportHtmlPreview failed: ' + msg);
    } catch {}
  }
}

// =======================================
// LAYOUT ENGINE V1 (Pandoc)
// =======================================

// =======================================
// LAYOUT ENGINE V1 (Pandoc)
// =======================================

function transformLayouts(mdText) {
  const blocks = splitSlidesForPandoc(mdText);
  const output = [];

  let titleMeta = null;

  for (const rawBlock of blocks) {
    const block = rawBlock.trim();
    if (!block) continue;

    const lines = block.split('\n');

    let layout = 'content';
    let startIndex = 0;

    if (lines[0] && lines[0].trim().toLowerCase().startsWith('layout:')) {
      layout = lines[0]
        .replace(/^layout:/i, '')
        .trim()
        .toLowerCase();
      startIndex = 1;
    }

    const content = lines.slice(startIndex).join('\n').trim();

    switch (layout) {
      case 'title':
        if (!titleMeta) {
          titleMeta = transformTitleMetadata(content);
        } else {
          output.push(transformSection(content));
        }
        break;

      case 'twocols':
        output.push(transformTwoCols(content));
        break;

      case 'image-text':
        output.push(transformImageText(content, true));
        break;

      case 'text-image':
        output.push(transformImageText(content, false));
        break;

      case 'image-caption':
        output.push(transformImageCaption(content));
        break;

      case 'agenda':
        output.push(cleanPandocContent(content));
        break;

      case 'kpi':
        output.push(transformKpi(content));
        break;

      case 'bullets-2':
        output.push(transformBulletsTwoCols(content));
        break;

      case 'threecols':
        output.push(transformThreeCols(content));
        break;

      case 'grid2':
        output.push(transformGrid2(content));
        break;

      case 'section':
        output.push(transformSection(content));
        break;

      case 'highlight':
        output.push(transformHighlight(content));
        break;

      case 'big':
        output.push(transformBigNumber(content));
        break;

      case 'table':
      case 'content':
      default:
        output.push(cleanPandocContent(content));
        break;
    }
  }

  const body = output
    .map((s) => s.trim())
    .filter(Boolean)
    .join('\n\n---\n\n');

  if (titleMeta) {
    return titleMeta + '\n\n' + body;
  }

  return body;
}

function splitSlidesForPandoc(mdText) {
  return String(mdText || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split(/\n---\n/g);
}

function cleanPandocContent(content) {
  return String(content || '')
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .trim();
}

function transformTitleMetadata(content) {
  const lines = content
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  let title = '';
  let subtitle = '';
  let author = '';
  let date = '';

  if (lines.length > 0 && lines[0].startsWith('# ')) {
    title = lines[0].replace(/^#\s+/, '').trim();
    subtitle = lines[1] || '';
    author = lines[2] || '';
    date = lines[3] || '';
  } else {
    title = lines[0] || '';
    subtitle = lines[1] || '';
    author = lines[2] || '';
    date = lines[3] || '';
  }

  const meta = ['---', `title: "${escapeYamlString(title)}"`];

  if (subtitle) {
    meta.push(`subtitle: "${escapeYamlString(subtitle)}"`);
  }

  if (author) {
    meta.push(`author: "${escapeYamlString(author)}"`);
  }

  if (date) {
    meta.push(`date: "${escapeYamlString(date)}"`);
  }

  meta.push('---');

  return meta.join('\n');
}

function escapeYamlString(value) {
  return String(value || '')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .trim();
}

function transformTwoCols(content) {
  const lines = content.split('\n');

  let title = '';
  const left = [];
  const right = [];
  let current = 'left';

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (!line) continue;

    if (line.startsWith('# ')) {
      title = line;
      continue;
    }

    if (line.startsWith('## ')) {
      const section = line.toLowerCase();

      if (
        section.includes('right') ||
        section.includes('column 2') ||
        section.includes('col 2') ||
        section.includes('[2]')
      ) {
        current = 'right';
      } else {
        current = 'left';
      }

      continue;
    }

    if (current === 'left') {
      left.push(line);
    } else {
      right.push(line);
    }
  }

  return [
    title,
    '',
    '::: columns',
    '::: column',
    left.join('\n'),
    ':::',
    '',
    '::: column',
    right.join('\n'),
    ':::',
    ':::',
  ]
    .join('\n')
    .trim();
}

function isImageLine(line) {
  const value = String(line || '').trim();

  if (!value) return false;
  if (/^!\[.*\]\(.+\)$/.test(value)) return true;

  return /\.(png|jpe?g|gif|webp|svg|avif)$/i.test(value);
}

function formatPandocImage(line) {
  const value = String(line || '').trim();

  if (!value) return '';
  if (/^!\[.*\]\(.+\)$/.test(value)) return value;

  const alt =
    value
      .split('/')
      .pop()
      .replace(/\.[^.]+$/, '')
      .replace(/[-_]+/g, ' ')
      .trim() || 'image';

  return `![${alt}](${value})`;
}

function transformImageText(content, imageFirst = true) {
  const lines = content.split('\n');

  let title = '';
  const imageLines = [];
  const textLines = [];
  let current = 'text';

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (!line) continue;

    if (line.startsWith('# ')) {
      title = line;
      continue;
    }

    if (line.startsWith('## ')) {
      const section = line.toLowerCase();

      if (
        section.includes('image') ||
        section.includes('visual') ||
        section.includes('figure') ||
        section.includes('chart')
      ) {
        current = 'image';
      } else {
        current = 'text';
      }

      continue;
    }

    if (current === 'image' || isImageLine(line)) {
      imageLines.push(formatPandocImage(line));
    } else {
      textLines.push(line);
    }
  }

  const imageBlock = imageLines.filter(Boolean).join('\n');
  const textBlock = textLines.join('\n');

  const firstBlock = imageFirst ? imageBlock : textBlock;
  const secondBlock = imageFirst ? textBlock : imageBlock;

  return [
    title,
    '',
    '::: columns',
    '::: column',
    firstBlock,
    ':::',
    '',
    '::: column',
    secondBlock,
    ':::',
    ':::',
  ]
    .join('\n')
    .trim();
}

function transformImageCaption(content) {
  const lines = content.split('\n');

  let title = '';
  const captionLines = [];
  let imageLine = '';

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (!line) continue;

    if (line.startsWith('# ')) {
      title = line;
      continue;
    }

    if (isImageLine(line)) {
      imageLine = formatPandocImage(line);
      continue;
    }

    if (!line.startsWith('## ')) {
      captionLines.push(line);
    }
  }

  return [title, '', imageLine, '', captionLines.join('\n')].join('\n').trim();
}

function transformKpi(content) {
  const lines = content
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  let title = '';
  let metric = '';
  const body = [];

  for (const line of lines) {
    if (line.startsWith('# ')) {
      title = line;
      continue;
    }

    if (line.startsWith('## ') && !metric) {
      metric = line.replace(/^##\s+/, '').trim();
      continue;
    }

    if (!line.startsWith('## ')) {
      body.push(line);
    }
  }

  return [title, '', metric ? `# ${metric}` : '', '', body.join('\n')].join('\n').trim();
}

function transformBulletsTwoCols(content) {
  const lines = content.split('\n');

  let title = '';
  const bullets = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (!line) continue;

    if (line.startsWith('# ')) {
      title = line;
      continue;
    }

    if (line.startsWith('- ')) {
      bullets.push(line);
    }
  }

  const mid = Math.ceil(bullets.length / 2);
  const left = bullets.slice(0, mid);
  const right = bullets.slice(mid);

  return [
    title,
    '',
    '::: columns',
    '::: column',
    left.join('\n'),
    ':::',
    '',
    '::: column',
    right.join('\n'),
    ':::',
    ':::',
  ]
    .join('\n')
    .trim();
}

function transformThreeCols(content) {
  const lines = content.split('\n');

  let title = '';
  const cols = [
    { heading: '', body: [] },
    { heading: '', body: [] },
    { heading: '', body: [] },
  ];

  let current = 0;

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (!line) continue;

    if (line.startsWith('# ')) {
      title = line;
      continue;
    }

    if (line.startsWith('## ')) {
      const sectionTitle = line.replace(/^##\s+/, '').trim();
      const section = sectionTitle.toLowerCase();

      if (
        section.includes('column 3') ||
        section.includes('col 3') ||
        section.includes('[3]') ||
        section.includes('right') ||
        section.includes('option c')
      ) {
        current = 2;
      } else if (
        section.includes('column 2') ||
        section.includes('col 2') ||
        section.includes('[2]') ||
        section.includes('middle') ||
        section.includes('center') ||
        section.includes('option b')
      ) {
        current = 1;
      } else {
        current = 0;
      }

      cols[current].heading = sectionTitle;
      continue;
    }

    cols[current].body.push(line.replace(/^- /, '').trim());
  }

  const cellHeading = (col) => {
    return col.heading ? `**${escapePandocTableCell(col.heading)}**` : ' ';
  };

  const cellBody = (col) => {
    const body = col.body.map(escapePandocTableCell).join(' — ');

    return body || ' ';
  };

  return [
    title,
    '',
    `| ${cellHeading(cols[0])} | ${cellHeading(cols[1])} | ${cellHeading(cols[2])} |`,
    '|---|---|---|',
    `| ${cellBody(cols[0])} | ${cellBody(cols[1])} | ${cellBody(cols[2])} |`,
  ]
    .join('\n')
    .trim();
}

function transformGrid2(content) {
  const lines = content.split('\n');

  let title = '';
  const blocks = [];
  let currentBlock = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (!line) continue;

    if (line.startsWith('# ')) {
      title = line;
      continue;
    }

    if (line.startsWith('## ')) {
      currentBlock = {
        heading: line.replace(/^##\s+/, '').trim(),
        body: [],
      };
      blocks.push(currentBlock);
      continue;
    }

    if (currentBlock) {
      currentBlock.body.push(line);
    }
  }

  while (blocks.length < 4) {
    blocks.push({ heading: '', body: [] });
  }

  const cell = (block) => {
    const heading = escapePandocTableCell(block.heading || '');
    const body = block.body.map(escapePandocTableCell).join(' ');

    if (heading && body) return `**${heading}** — ${body}`;
    if (heading) return `**${heading}**`;
    if (body) return body;

    return ' ';
  };

  return [
    title,
    '',
    `| ${cell(blocks[0])} | ${cell(blocks[1])} |`,
    '|---|---|',
    `| ${cell(blocks[2])} | ${cell(blocks[3])} |`,
  ]
    .join('\n')
    .trim();
}

function escapePandocTableCell(text) {
  return String(text || '')
    .replace(/\|/g, '\\|')
    .trim();
}

function transformSection(content) {
  return cleanPandocContent(content);
}

function transformHighlight(content) {
  return cleanPandocContent(content);
}

function transformBigNumber(content) {
  return cleanPandocContent(content);
}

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
