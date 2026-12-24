// MarmapEditor — Source peek panel (R2c)
// Read-only peek into a source file from the Report Composer / Reader.
// Single owner: report-peek panel. Never writes to files.
// Slides in from the right inside #workspaceReportComposer; full-screen sheet on narrow screens.
(function () {
  'use strict';

  var panel = null;
  var currentOpen = null;

  function escapeHtml(text) {
    if (!text) return '';
    var div = document.createElement('div');
    div.textContent = String(text);
    return div.innerHTML;
  }

  function logPeek(message) {
    try {
      var fn = globalThis.log || (globalThis.MME_APP && globalThis.MME_APP.log);
      if (typeof fn === 'function') fn('[Report Peek] ' + message);
    } catch {}
  }

  function ensurePanel() {
    if (panel && panel.isConnected) return panel;
    panel = null;
    var composerContainer = document.getElementById('workspaceReportComposer');
    if (!composerContainer) {
      logPeek('Composer container not found; cannot create peek panel');
      return null;
    }
    panel = document.createElement('div');
    panel.id = 'reportPeekPanel';
    panel.className = 'reportPeekPanel';
    panel.setAttribute('aria-label', 'Source peek');
    panel.innerHTML =
      '<div class="reportPeekHeader">' +
      '  <div class="reportPeekHeaderLeft">' +
      '    <span class="reportPeekTitle"></span>' +
      '    <span class="reportPeekPath"></span>' +
      '  </div>' +
      '  <div class="reportPeekHeaderActions">' +
      '    <button type="button" class="reportPeekBtn reportPeekOpenBtn" data-peek-action="open-in-editor" title="Open in editor">Open in editor</button>' +
      '    <button type="button" class="reportPeekBtn reportPeekCloseBtn" data-peek-action="close" title="Close">✕</button>' +
      '  </div>' +
      '</div>' +
      '<div class="reportPeekBody">' +
      '  <div class="reportPeekError" role="alert"></div>' +
      '  <pre class="reportPeekText"></pre>' +
      '</div>';
    composerContainer.appendChild(panel);
    panel.querySelector('[data-peek-action="close"]').addEventListener('click', function () {
      close();
    });
    panel.querySelector('[data-peek-action="open-in-editor"]').addEventListener('click', function (ev) {
      ev.preventDefault(); ev.stopPropagation(); openInEditor();
    });
    panel.addEventListener('click', function (ev) {
      if (ev.target === panel) close();
    });
    document.addEventListener('keydown', function (ev) {
      if (panel && !panel.hidden && ev.key === 'Escape') { ev.preventDefault(); close(); }
    });
    return panel;
  }

  function highlightLine(preEl, line) {
    if (!line || line < 1) return;
    var lines = preEl.textContent.split('\n');
    if (line > lines.length) return;
    var html = lines.map(function (l, i) {
      if (i === line - 1) {
        return '<span class="reportPeekLineHighlight">' + escapeHtml(l) + '</span>';
      }
      return escapeHtml(l);
    }).join('\n');
    preEl.innerHTML = html;
    var highlightEl = preEl.querySelector('.reportPeekLineHighlight');
    if (highlightEl) highlightEl.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  async function loadContent(path) {
    var errorEl = panel.querySelector('.reportPeekError');
    var textEl = panel.querySelector('.reportPeekText');
    errorEl.textContent = ''; textEl.textContent = '';
    try {
      var findFn = typeof globalThis.findWorkspaceFileByPath === 'function'
        ? globalThis.findWorkspaceFileByPath
        : (typeof window !== 'undefined' && window.findWorkspaceFileByPath);
      if (!findFn) throw new Error('Workspace file lookup not available');
      var file = findFn(path, 'notes') || findFn(path, '');
      if (!file || !file.handle) throw new Error('File not found: ' + escapeHtml(path));
      var readFn = typeof globalThis.readWorkspaceFileText === 'function'
        ? globalThis.readWorkspaceFileText
        : (typeof window !== 'undefined' && window.readWorkspaceFileText);
      if (!readFn) throw new Error('File read not available');
      var text = await readFn(file);
      textEl.textContent = text;
      if (currentOpen && currentOpen.line && currentOpen.line > 0) {
        highlightLine(textEl, currentOpen.line);
      }
    } catch (e) {
      errorEl.textContent = 'Unable to load source: ' + (e && e.message ? e.message : String(e));
      logPeek('Load error: ' + (e && e.message ? e.message : String(e)));
    }
  }

  function openInEditor() {
    if (!currentOpen) return;
    const path = currentOpen.path;
    const line = currentOpen.line || 1;
    close();
    var NH = globalThis.MME_NAVIGATION;
    if (NH && typeof NH.setReturnTarget === 'function') {
      NH.setReturnTarget({ mode: 'report-composer', label: 'Report' });
    }
    var TB = globalThis.MME_TOPBAR;
    if (TB && typeof TB.refresh === 'function') TB.refresh();
    var host = globalThis.MME_WORKSPACE_HOST;
    if (host && typeof host.switchTo === 'function') {
      host.switchTo('journal', { reason: 'peek open in editor' });
    }
    var TR = globalThis.MME_TASK_REVIEW;
    if (TR && typeof TR.openTaskSource === 'function') {
      TR.openTaskSource(path, line);
    } else {
      logPeek('Cannot open source: MME_TASK_REVIEW.openTaskSource not available');
    }
  }

  var API = Object.freeze({
    open: function (opts) {
      if (!opts || !opts.path) { logPeek('open() called without path'); return; }
      var p = ensurePanel(); if (!p) return;
      currentOpen = { path: opts.path, line: Number(opts.line || 0) || 0, title: opts.title || '' };
      var titleEl = panel.querySelector('.reportPeekTitle');
      var pathEl = panel.querySelector('.reportPeekPath');
      if (titleEl) titleEl.textContent = currentOpen.title || currentOpen.path.split('/').pop() || '(untitled)';
      if (pathEl) pathEl.textContent = currentOpen.path + (currentOpen.line ? ' · line ' + currentOpen.line : '');
      panel.hidden = false;
      document.documentElement.classList.add('report-peek-open');
      loadContent(currentOpen.path);
    },
    close: function () {
      if (!panel) return;
      panel.hidden = true;
      document.documentElement.classList.remove('report-peek-open');
      currentOpen = null;
      var NH = globalThis.MME_NAVIGATION;
      if (NH && typeof NH.clearReturnTarget === 'function') NH.clearReturnTarget();
    },
    isOpen: function () { return Boolean(panel && !panel.hidden); },
  });

  globalThis.MME_REPORT_PEEK = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})();