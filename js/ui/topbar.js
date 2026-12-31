// MarkmapEditor — top bar (V2).
// Re-composes the existing #toolbar without changing any existing handler:
//   [logo · workspace / document · saved dot]  [Edit | Read | Map]  [Layout · Export · ⋯ · Save]
// Original buttons stay in the DOM (hidden group) and are triggered with .click(),
// so every existing listener, menu and text writer keeps working.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const icon = (n) => (globalThis.MME_ICONS ? globalThis.MME_ICONS.svg(n) : '');
  const log = (m) => { try { globalThis.log?.('Topbar: ' + m); } catch {} };
  const THEME_KEY = 'markmap:darkMode';
  let built = false;
  let flashTimer = null;

  function el(tag, attrs, html) {
    const e = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([k, v]) => {
      if (k === 'class') e.className = v; else e.setAttribute(k, v);
    });
    if (html != null) e.innerHTML = html;
    return e;
  }

  // ---------- Document status (name + saved dot) ----------
  function parseTitle() {
    const t = (document.title || '').replace(/^MME - /, '');
    const stale = /\s!$/.test(t) || /\s\*\s!$/.test(t);
    const dirty = /\s\*(\s!)?$/.test(t);
    const name = t.replace(/(\s\*)?(\s!)?$/, '').trim() || 'markmap.md';
    return { name, dirty, stale };
  }

  function workspaceName() {
    const s = globalThis.WORKSPACE_STATE || {};
    return (s.rootHandle && s.rootHandle.name) || s.rootName || '';
  }

  function refreshDoc() {
    const nm = $('mmeTbName');
    const ws = $('mmeTbWs');
    const dot = $('mmeTbDot');
    if (!nm || !dot) return;
    const st = parseTitle();
    nm.textContent = st.name;
    nm.title = st.name;
    const w = workspaceName();
    if (ws) { ws.textContent = w ? w + ' /' : ''; ws.hidden = !w; }
    const status = ($('saveStatus')?.textContent || '').trim();
    dot.dataset.state = st.stale ? 'stale' : st.dirty ? 'dirty' : 'saved';
    const label = st.stale ? 'Changed outside the app' : st.dirty ? 'Unsaved changes' : 'Saved';
    dot.setAttribute('aria-label', label);
    dot.title = status ? label + ' · ' + status : label;
  }

  function flash(text) {
    const f = $('mmeTbFlash');
    if (!f) return;
    f.textContent = text;
    f.hidden = false;
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => { f.hidden = true; }, 2600);
  }

  function onStatusChange() {
    const s = ($('saveStatus')?.textContent || '').trim();
    refreshDoc();
    if (!s || /^(Writable|Read-only) ✓/.test(s)) return;
    flash(s.replace(/\s*✓\s*/, ' · '));
  }

  // ---------- View segment (Edit | Read | Map) ----------
  function currentView() {
    const root = document.documentElement;
    if (root.classList.contains('mme-pane-fullscreen-active') && root.dataset.mmeFullscreenPane === 'markmap') return 'map';
    try { if (typeof getDocumentMode === 'function' && getDocumentMode() === 'read') return 'read'; } catch {}
    return 'edit';
  }

  function syncSegment() {
    const v = currentView();
    document.querySelectorAll('#mmeTbView button[data-view]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.view === v));
    });
  }

  async function setView(v) {
    const V = globalThis.MME_VIEW_LAYOUT;
    try {
      if (v === 'map') {
        const r = V?.enterFullscreen?.('markmap');
        if (r && r.ok === false) flash('Map is not available here');
      } else {
        if (V?.isFullscreen?.()) V.exitFullscreen({ via: 'topbar' });
        if (typeof applyDocumentMode === 'function') {
          const ok = await applyDocumentMode(v);
          if (ok === false) flash(v === 'read' ? 'Read view is not available' : 'Could not switch view');
        }
      }
    } catch (e) {
      log('view switch failed: ' + (e?.message || e));
      flash('Could not switch view');
    }
    syncSegment();
  }

  // ---------- Theme ----------
  function themeChoice() {
    let v = null;
    try { v = localStorage.getItem(THEME_KEY); } catch {}
    return v === '1' ? 'dark' : v === '0' ? 'light' : 'system';
  }
  const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  async function setTheme(choice) {
    if (choice === 'system') {
      await window.setDarkMode?.(!!(mq && mq.matches));
      try { localStorage.removeItem(THEME_KEY); } catch {}
    } else {
      await window.setDarkMode?.(choice === 'dark');
    }
    syncThemeButtons();
  }

  function syncThemeButtons() {
    const c = themeChoice();
    document.querySelectorAll('#mmeMoreMenu [data-theme]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.theme === c));
    });
  }

  // ---------- Accent (SB1 accent) ----------
  const ACCENT_KEY = 'mme:accent';
  const ACCENTS = [
    ['teal', 'Teal', '#1f7a72', '#17635c', '#5cc4b6', '#86d6cb'],
    ['blue', 'Blue', '#2f5bea', '#244ac4', '#7c9cff', '#a3b8ff'],
    ['indigo', 'Indigo', '#5b4fd6', '#4a3fc0', '#a59bff', '#c3bcff'],
    ['green', 'Green', '#2e7d32', '#24672a', '#6fcf75', '#98de9c'],
    ['orange', 'Orange', '#c2571a', '#a34712', '#f0915a', '#f5b088'],
    ['rose', 'Rose', '#c2185b', '#a3134c', '#f48fb1', '#f8b3cb'],
    ['slate', 'Slate', '#475569', '#334155', '#a3b1c6', '#c3cddb'],
  ];
  function accentChoice() { let v = null; try { v = localStorage.getItem(ACCENT_KEY); } catch {} return ACCENTS.some((a) => a[0] === v) ? v : 'teal'; }
  function hexA(h, a) { const n = parseInt(h.slice(1), 16); return 'rgba(' + ((n >> 16) & 255) + ', ' + ((n >> 8) & 255) + ', ' + (n & 255) + ', ' + a + ')'; }
  function applyAccent(id) {
    const a = ACCENTS.find((x) => x[0] === id) || ACCENTS[0];
    let st = document.getElementById('mmeAccentStyle');
    if (a[0] === 'teal') { if (st) st.remove(); }
    else {
      if (!st) { st = document.createElement('style'); st.id = 'mmeAccentStyle'; }
      st.textContent = 'html:root{--mme-accent:' + a[2] + ';--mme-accent-hover:' + a[3] + ';--mme-accent-soft:' + hexA(a[2], 0.10) + '}' +
        'html.dark:root{--mme-accent:' + a[4] + ';--mme-accent-hover:' + a[5] + ';--mme-accent-soft:' + hexA(a[4], 0.14) + '}';
      document.head.appendChild(st); // last in <head> so it wins over tokens.css
    }
    document.documentElement.dataset.accent = a[0];
  }
  function syncAccentButtons() {
    const c = accentChoice();
    document.querySelectorAll('#mmeMoreMenu [data-accent]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.accent === c)));
  }
  function setAccent(id) {
    try { if (id === 'teal') localStorage.removeItem(ACCENT_KEY); else localStorage.setItem(ACCENT_KEY, id); } catch {}
    applyAccent(id); syncAccentButtons();
  }
  try { applyAccent(accentChoice()); } catch {}

  // ---------- ⋯ menu ----------
  function hotOn() { return !!$('hotEnabled')?.checked; }

  const ITEMS = [
    { sec: 'Theme' },
    { theme: true },
    { sec: 'Accent' },
    { accent: true },
    { sep: true },
    { id: 'layout', icon: 'layout', label: 'Layout', narrow: true, run: () => openAt('mmeLayoutBtn', 'mmeLayoutMenu') },
    { id: 'export', icon: 'download', label: 'Export', narrow: true, run: () => openAt('btnExportMenu', 'exportMenu') },
    { id: 'templates', icon: 'template', label: 'Templates', run: () => openAt('btnTemplatesMarkmap', 'tplMenu') },
    { id: 'open', icon: 'folder-open', label: 'Open file…', run: () => $('btnOpen')?.click() },
    { id: 'new-window', icon: 'external', label: 'New window', run: () => $('btnSeparateMode')?.click() },
    { sep: true },
    { id: 'help', icon: 'help', label: 'Help', kb: 'F1', run: () => $('btnHelp')?.click() },
    { id: 'release-notes', icon: 'sparkle', label: 'Release notes', run: () => $('btnReleaseNotes')?.click() },
    { id: 'welcome', icon: 'map', label: 'Welcome', run: () => globalThis.showWelcomeOverlay?.() },
    { id: 'quick-guide', icon: 'help', label: 'Quick guide', run: () => globalThis.MME_NEWNOTE?.openGuide?.() },
    { id: 'playground', icon: 'file', label: 'Playground', run: () => globalThis.MME_NEWNOTE?.openPlayground?.() },
    { sep: true },
    { sec: 'Editor' },
    { id: 'auto-notes', icon: 'list', label: 'Show automatic notes', kb: () => (globalThis.MME_EDITOR_DISPLAY?.get().showAuto ? 'On' : 'Off'), run: () => globalThis.MME_EDITOR_DISPLAY?.toggle('showAuto'), keepOpen: true },
    { id: 'map-branch', icon: 'map', label: 'Highlight map branch', kb: () => (globalThis.MME_MAP_BAR?.isEnabled?.() === false ? 'Off' : 'On'), run: () => globalThis.MME_MAP_BAR?.toggle?.(), keepOpen: true },
    { id: 'fold-header', icon: 'rows', label: 'Fold note header', kb: () => (globalThis.MME_EDITOR_DISPLAY?.get().foldHeader === false ? 'Off' : 'On'), run: () => globalThis.MME_EDITOR_DISPLAY?.toggle('foldHeader'), keepOpen: true },
    { sep: true },
    { sec: 'Developer' },
    { id: 'hot-reload', icon: 'refresh', label: 'Hot reload', kb: () => (hotOn() ? 'On' : 'Off'), run: () => $('hotEnabled')?.click(), keepOpen: true },
    { id: 'logs', icon: 'list', label: 'Logs', run: () => $('btnLogs')?.click() },
    { id: 'compact', icon: 'rows', label: 'Compact mode', run: () => $('btnCompact')?.click() },
  ];

  function renderMenu(menu) {
    menu.textContent = '';
    ITEMS.forEach((it) => {
      if (it.sec) { menu.appendChild(el('div', { class: 'mmeMenuSec' }, it.sec)); return; }
      if (it.sep) { menu.appendChild(el('div', { class: 'mmeMenuSep', role: 'separator' })); return; }
      if (it.theme) {
        const g = el('div', { class: 'mmeMenuTheme', role: 'group', 'aria-label': 'Theme' });
        [['system', 'monitor', 'System'], ['light', 'sun', 'Light'], ['dark', 'moon', 'Dark']].forEach(([v, ic, lb]) => {
          const b = el('button', { type: 'button', 'data-theme': v, 'aria-pressed': 'false' }, icon(ic) + '<span>' + lb + '</span>');
          b.addEventListener('click', (e) => { e.stopPropagation(); setTheme(v); });
          g.appendChild(b);
        });
        menu.appendChild(g);
        return;
      }
      if (it.accent) {
        const g = el('div', { class: 'mmeMenuAccent', role: 'group', 'aria-label': 'Accent colour' });
        ACCENTS.forEach((a) => {
          const b = el('button', { type: 'button', 'data-accent': a[0], 'aria-pressed': 'false', title: a[1], 'aria-label': a[1] + ' accent', style: '--sw:' + a[2] }, '');
          b.addEventListener('click', (e) => { e.stopPropagation(); setAccent(a[0]); });
          g.appendChild(b);
        });
        menu.appendChild(g);
        syncAccentButtons();
        return;
      }
      const kb = typeof it.kb === 'function' ? it.kb() : it.kb;
      const b = el('button', { type: 'button', role: 'menuitem', class: 'mmeMenuItem' + (it.narrow ? ' mmeNarrowOnly' : ''), 'data-mme-item': it.id },
        icon(it.icon) + '<span class="mmeMenuLabel">' + it.label + '</span>' + (kb ? '<span class="mmeMenuKb">' + kb + '</span>' : ''));
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!it.keepOpen) closeMore();
        setTimeout(() => { it.run(); if (it.keepOpen) renderMenu(menu); syncThemeButtons(); }, 0);
      });
      menu.appendChild(b);
    });
    syncThemeButtons();
  }

  function positionUnder(menu, anchor, alignRight) {
    const r = anchor.getBoundingClientRect();
    menu.style.top = Math.round(r.bottom + 6) + 'px';
    const w = menu.offsetWidth || 240;
    const left = alignRight ? r.right - w : r.left;
    menu.style.left = Math.round(Math.max(8, Math.min(window.innerWidth - w - 8, left))) + 'px';
  }

  function openMore() {
    const menu = $('mmeMoreMenu');
    const btn = $('mmeMoreBtn');
    if (!menu || !btn) return;
    renderMenu(menu);
    menu.hidden = false;
    positionUnder(menu, btn, true);
    btn.setAttribute('aria-expanded', 'true');
    menu.querySelector('button')?.focus();
  }

  function closeMore() {
    const menu = $('mmeMoreMenu');
    const btn = $('mmeMoreBtn');
    if (menu) menu.hidden = true;
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }

  // Open a legacy menu from a hidden button, then place it under the ⋯ button.
  function openAt(btnId, menuId) {
    $(btnId)?.click();
    const m = $(menuId);
    const anchor = $('mmeMoreBtn');
    if (m && anchor && m.style.display !== 'none') positionUnder(m, anchor, true);
  }

  // ---------- Return-to-Report pill (R2c) ----------
  let returnTargetTimer = null;

  function isJournalMode() {
    const host = globalThis.MME_WORKSPACE_HOST;
    return Boolean(host && typeof host.getActiveId === 'function' && host.getActiveId() === 'journal');
  }

  function syncReturnPill() {
    const pill = $('mmeTbBackToReport');
    if (!pill) return;
    const NH = globalThis.MME_NAVIGATION;
    const target = NH && typeof NH.getReturnTarget === 'function' ? NH.getReturnTarget() : null;
    const show = Boolean(target && target.mode === 'report-composer' && isJournalMode());
    pill.hidden = !show;
    if (show) {
      pill.textContent = '← ' + (target.label || 'Report');
    }
    // Auto-clear after 1 more file navigation: handled by clearReturnTarget callers.
  }

  function onBackToReportClick() {
    const NH = globalThis.MME_NAVIGATION;
    const target = NH && typeof NH.getReturnTarget === 'function' ? NH.getReturnTarget() : null;
    if (target && target.mode === 'report-composer') {
      NH.clearReturnTarget();
      syncReturnPill();
      const host = globalThis.MME_WORKSPACE_HOST;
      if (host && typeof host.switchTo === 'function') {
        host.switchTo('report-composer', { reason: 'back to report' });
      }
    }
  }

  function clearReturnTargetAndPill() {
    const NH = globalThis.MME_NAVIGATION;
    if (NH && typeof NH.clearReturnTarget === 'function') NH.clearReturnTarget();
    syncReturnPill();
  }
  function build() {
    if (built) return true;
    const tb = $('toolbar');
    const save = $('btnSave');
    const layoutGrp = $('grpLayout');
    const exportGrp = $('grpLevels');
    if (!tb || !save || !layoutGrp || !exportGrp) return false;

    // Menus must stay visible-capable: move every legacy .menu out of groups we hide.
    const menus = el('div', { id: 'mmeMenus' });
    ['recentMenu', 'tplMenu', 'tplPandocMenu', 'imageMenu'].forEach((id) => { const m = $(id); if (m) menus.appendChild(m); });

    const legacy = el('div', { id: 'mmeLegacyControls', hidden: '' });
    ['grpContext', 'grpFile', 'grpInsert', 'grpViews', 'grpSeparateMode', 'grpHelp'].forEach((id) => { const g = $(id); if (g) legacy.appendChild(g); });
    tb.querySelectorAll(':scope > .btnSep').forEach((s) => legacy.appendChild(s));
    const status = $('saveStatus');
    if (status) { status.classList.add('mmeVisuallyHidden'); }

    const left = el('div', { class: 'mmeTbLeft' },
      '<div class="mmeTbLogo" aria-hidden="true">M</div>' +
      '<div class="mmeTbDoc">' +
        '<span id="mmeTbWs" class="mmeTbWs" hidden></span>' +
        '<span id="mmeTbName" class="mmeTbName">markmap.md</span>' +
        '<span id="mmeTbDot" class="mmeTbDot" role="img" aria-label="Saved" data-state="saved"></span>' +
        '<span id="mmeTbFlash" class="mmeTbFlash" aria-live="polite" hidden></span>' +        '<button type="button" id="mmeTbBackToReport" class="mmeTbBackToReport" data-action="back-to-report" title="Back to Report" hidden>← Report</button>' +
      '</div>');
    if (status) left.appendChild(status);

    const center = el('div', { class: 'mmeTbCenter' });
    const seg = el('div', { id: 'mmeTbView', class: 'mmeSeg', role: 'group', 'aria-label': 'View' });
    [['edit', 'Edit'], ['read', 'Read'], ['map', 'Map']].forEach(([v, lb]) => {
      const b = el('button', { type: 'button', 'data-view': v, 'aria-pressed': 'false', title: lb + ' view' }, '<span>' + lb + '</span>');
      b.addEventListener('click', () => setView(v));
      seg.appendChild(b);
    });
    center.appendChild(seg);

    const right = el('div', { class: 'mmeTbRight' });
    right.appendChild(layoutGrp);
    const exp = $('btnExportMenu');
    if (exp) { exp.innerHTML = icon('download'); exp.setAttribute('aria-label', 'Export'); exp.title = 'Export'; }
    right.appendChild(exportGrp);
    const more = el('button', { id: 'mmeMoreBtn', type: 'button', class: 'mmeIconBtn', 'aria-label': 'More', title: 'More', 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-controls': 'mmeMoreMenu' }, icon('more'));
    more.addEventListener('click', (e) => { e.stopPropagation(); ($('mmeMoreMenu').hidden ? openMore : closeMore)(); });
    right.appendChild(more);
    save.innerHTML = icon('save') + '<span class="mmeTbSaveLabel">Save</span>';
    save.classList.add('mmeTbSave');
    save.setAttribute('aria-label', 'Save (Ctrl+S)');
    save.title = 'Save (Ctrl+S)';
    right.appendChild(save);

    const moreMenu = el('div', { id: 'mmeMoreMenu', class: 'mmeMoreMenu', role: 'menu', hidden: '' });

    tb.textContent = '';
    tb.append(left, center, right, moreMenu, menus, legacy);
    tb.classList.add('mmeTopbar');
    built = true;

    // Observers: title (name/dirty), status text, view state, theme.
    const titleEl = document.querySelector('title');
    if (titleEl) new MutationObserver(refreshDoc).observe(titleEl, { childList: true, characterData: true, subtree: true });
    if (status) new MutationObserver(onStatusChange).observe(status, { childList: true, characterData: true, subtree: true });
    new MutationObserver(() => { syncSegment(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-mme-fullscreen-pane'] });
    const editor = $('editor');
    if (editor) new MutationObserver(syncSegment).observe(editor, { attributes: true, subtree: true, attributeFilter: ['hidden'] });
    mq?.addEventListener?.('change', (e) => { if (themeChoice() === 'system') setTheme('system'); });
    document.addEventListener('mme-workspace-index-ready', refreshDoc);

    document.addEventListener('click', (e) => {
      if (!e.isTrusted) return; // programmatic proxy clicks never close the menu
      const m = $('mmeMoreMenu');
      if (m && !m.hidden && !m.contains(e.target) && e.target !== $('mmeMoreBtn')) closeMore();
      // Back-to-Report pill
      if (e.target && e.target.closest && e.target.closest('#mmeTbBackToReport')) {
        e.preventDefault(); e.stopPropagation();
        onBackToReportClick();
      }
    });
    document.addEventListener('keydown', (e) => {
      const m = $('mmeMoreMenu');
      if (e.key === 'Escape' && m && !m.hidden) { closeMore(); $('mmeMoreBtn')?.focus(); return; }
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (e.key === 's' || e.key === 'S')) {
        e.preventDefault(); $('btnSave')?.click(); return;
      }
      if (e.key === 'F1') { e.preventDefault(); $('btnHelp')?.click(); }
      if (m && !m.hidden && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
        e.preventDefault();
        const items = [...m.querySelectorAll('button')];
        const i = items.indexOf(document.activeElement);
        const n = e.key === 'ArrowDown' ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
        items[n]?.focus();
      }
    });
    window.addEventListener('resize', () => { const m = $('mmeMoreMenu'); if (m && !m.hidden) positionUnder(m, $('mmeMoreBtn'), true); });

    refreshDoc();
    syncSegment();
    try { globalThis.MME_ICONS?.applyStatic(); } catch {}
    try { if (typeof syncToolbarHeight === 'function') syncToolbarHeight(); } catch {}
    setTimeout(() => { try { syncToolbarHeight(); } catch {} }, 50);
    log('built');
    return true;
  }

  function init() {
    let tries = 0;
    const tick = () => {
      if (build()) return;
      if (++tries < 100) setTimeout(tick, 50);
      else log('build skipped: toolbar parts missing');
    };
    tick();
    // Static icons for panels rendered later (sidebar lists, overlays): debounced observer.
    let pending = false;
    new MutationObserver(() => {
      if (pending) return;
      pending = true;
      requestAnimationFrame(() => { pending = false; try { globalThis.MME_ICONS?.applyStatic(); } catch {} });
    }).observe(document.body, { childList: true, subtree: true });
  }

  globalThis.MME_TOPBAR = Object.freeze({ refresh: () => { refreshDoc(); syncSegment(); syncThemeButtons(); syncReturnPill(); }, openMore, closeMore, setView, setTheme, setAccent, clearReturnTargetAndPill });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
