// @ts-nocheck
// Toast, recent files, menus, image/export menus, drafts, hot reload
// H3 — moved verbatim from js/main.js (function declarations only; no top-level code).
// Loaded by js/app/script-loader.js right before js/main.js; all names stay global.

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
