// @ts-nocheck
// Resizers, file pickers, open/save, task/project reconcile on save, new document
// H3 — moved verbatim from js/main.js (function declarations only; no top-level code).
// Loaded by js/app/script-loader.js right before js/main.js; all names stay global.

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
  // UI-A1b: empty template placeholders ("- [ ]" with no text) have no identity;
  // leave them out so filling one in reads as a new Task (opened=…), not ambiguous.
  const __hasText = (t) => !!String((t && t.text) || '').replace(/<!--[\s\S]*?-->/g, '').replace(/(^|\s)#p[1-3]\b/g, ' ').trim();
  const baseTasks = __taskBaseline.filter(__hasText);
  const curTasks = currentTasks.filter(__hasText);
  const match = lifecycle.matchTasksForSave(baseTasks, curTasks);
  const ambiguous = match.ambiguous;

  for (const pair of match.pairs) {
    const baseline = baseTasks[pair.baseline];
    const current = curTasks[pair.current];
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
    const current = curTasks[newIndex];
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

function newDocument(options) {
  // TPL — the New note window / Playground pass { text, fileName }; plain
  // calls (and click events) keep the context starter as before.
  const newDocOpts = options && typeof options === 'object' && !(options instanceof Event) && typeof options.text === 'string' ? options : null;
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

    const baseStarter = getCurrentContextStarter();
    const starter = newDocOpts
      ? { ...baseStarter, defaultMarkdown: newDocOpts.text, defaultFileName: newDocOpts.fileName || baseStarter.defaultFileName }
      : baseStarter;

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

    if (!newDocOpts?.quiet) showToast(`New document ✓ ${currentFileName}`, 'ok');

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
