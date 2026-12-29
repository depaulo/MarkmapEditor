// @ts-nocheck
// Status/logs panel, unsaved-report guards, openTextDocument, Draw.io adapters, virtual report
// H3 — moved verbatim from js/main.js (function declarations only; no top-level code).
// Loaded by js/app/script-loader.js right before js/main.js; all names stay global.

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
