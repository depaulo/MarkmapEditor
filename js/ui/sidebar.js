// MarkmapEditor — sidebar (U2: S1 + S2).
// Three regions: 1 Actions · 2 Current document · 3 Workspace panels.
// Works without a workspace (regions 1–2 only). Reuses existing buttons and
// owners: newDocument(), #btnOpen, #btnOpenWorkspace, #btnJournalToday,
// #btnNewConcept, MME_TASK_LIFECYCLE (task line writers), __cmReplaceLine,
// MME_WORKSPACE_HOST / MME_PROJECTS_VIEW. Sidebar rows only navigate.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const icon = (n) => (globalThis.MME_ICONS ? globalThis.MME_ICONS.svg(n) : '');
  const log = (m) => { try { globalThis.log?.('Sidebar: ' + m); } catch {} };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MAX_ROWS = 3;
  const MAX_DOC_TASKS = 12;
  const TASK_RE = /^(\s*)([-*+]|\d+[.)])\s+\[( |x|X|\/|-)\]\s+(.*)$/;

  // ---------- state ----------
  function wsOpen() {
    const s = globalThis.WORKSPACE_STATE || {};
    return !!(s.rootHandle || (globalThis.WORKSPACE_INDEX_STATE && globalThis.WORKSPACE_INDEX_STATE.ready === true));
  }
  function syncStateClass() {
    const root = document.documentElement;
    const open = wsOpen();
    root.classList.toggle('mme-ws-open', open);
    root.classList.toggle('mme-ws-none', !open);
    return open;
  }
  function docTitle() {
    const t = (document.title || '').replace(/^MME - /, '');
    const dirty = /\s\*(\s!)?$/.test(t);
    const name = t.replace(/(\s\*)?(\s!)?$/, '').trim() || 'Untitled.md';
    return { name, dirty };
  }
  function editorText() {
    try { if (typeof window.__cmGetText === 'function') return window.__cmGetText(); } catch {}
    return $('md')?.value || '';
  }
  function activePath() {
    return (globalThis.WORKSPACE_STATE && globalThis.WORKSPACE_STATE.activeFile && globalThis.WORKSPACE_STATE.activeFile.path) || '';
  }

  // ---------- Region 1: actions ----------
  function click(id) { const b = $(id); if (b) b.click(); else log('missing #' + id); }
  function newDoc() {
    try { if (typeof newDocument === 'function') { newDocument(); return; } } catch (e) { log('newDocument failed: ' + (e?.message || e)); }
    click('btnNew');
  }
  const ACTIONS = {
    none: [
      { id: 'new', icon: 'file-plus', label: 'New', primary: true, run: newDoc, title: 'New document (first Save asks where to save it)' },
      { id: 'open-file', icon: 'folder-open', label: 'Open file', run: () => click('btnOpen'), title: 'Open a Markdown file' },
      { id: 'open-ws', icon: 'folder', label: 'Workspace', run: () => click('btnOpenWorkspace'), title: 'Open a workspace folder' },
    ],
    ws: [
      { id: 'today', icon: 'calendar', label: 'Today', primary: true, run: () => click('btnJournalToday'), title: "Open or create today's journal" },
      { id: 'new-note', icon: 'file-plus', label: 'New note', run: () => click('btnNewConcept'), title: 'Create a named note' },
      { id: 'open-file', icon: 'folder-open', label: 'Open file', run: () => click('btnOpen'), title: 'Open a file outside the workspace' },
    ],
  };
  let lastActionsKey = '';
  function renderActions() {
    const header = document.querySelector('#workspaceSidebar .workspaceHeader');
    if (!header) return;
    let bar = $('mmeSbActions');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'mmeSbActions';
      bar.className = 'mmeSbActions';
      bar.setAttribute('role', 'group');
      bar.setAttribute('aria-label', 'Actions');
      const top = header.querySelector('.workspaceHeaderTop');
      if (top) top.insertAdjacentElement('afterend', bar); else header.prepend(bar);
      bar.addEventListener('click', (e) => {
        const b = e.target.closest('button[data-sb-act]');
        if (!b) return;
        const key = wsOpen() ? 'ws' : 'none';
        const a = ACTIONS[key].find((x) => x.id === b.dataset.sbAct) || ACTIONS.none.concat(ACTIONS.ws).find((x) => x.id === b.dataset.sbAct);
        if (a) a.run();
      });
    }
    const key = wsOpen() ? 'ws' : 'none';
    if (key === lastActionsKey && bar.childElementCount) return;
    lastActionsKey = key;
    bar.innerHTML = ACTIONS[key].map((a) =>
      '<button type="button" class="mmeSbAct' + (a.primary ? ' is-primary' : '') + '" data-sb-act="' + a.id + '" title="' + esc(a.title) + '">' +
      icon(a.icon) + '<span>' + esc(a.label) + '</span></button>').join('');
    // Workspace switch icon next to the title (workspace state only).
    const top = header.querySelector('.workspaceHeaderTop');
    let sw = $('mmeSbSwitchWs');
    if (top && !sw) {
      sw = document.createElement('button');
      sw.id = 'mmeSbSwitchWs';
      sw.type = 'button';
      sw.className = 'mmeSbIconBtn';
      sw.title = 'Switch workspace';
      sw.setAttribute('aria-label', 'Switch workspace');
      sw.innerHTML = icon('folder');
      sw.addEventListener('click', () => click('btnOpenWorkspace'));
      const collapse = $('btnWorkspaceCollapse');
      if (collapse) collapse.insertAdjacentElement('beforebegin', sw); else top.appendChild(sw);
    }
  }

  // ---------- Region 2: current document ----------
  function parseTasks(text) {
    const out = [];
    const lines = text.split('\n');
    let inFence = false;
    for (let i = 0; i < lines.length; i++) {
      const raw = lines[i];
      if (/^\s*(```|~~~)/.test(raw)) { inFence = !inFence; continue; }
      if (inFence) continue;
      const m = TASK_RE.exec(raw);
      if (!m) continue;
      const mark = m[3];
      const body = m[4];
      const p = (body.match(/#p([123])\b/i) || [])[1] || '';
      const display = body.replace(/\s*#p[123]\b/gi, '').replace(/<!--[\s\S]*?-->/g, '').trim();
      out.push({ line: i + 1, raw, done: mark === 'x' || mark === 'X', priority: p ? 'p' + p : '', text: display || '(empty task)' });
    }
    return out;
  }

  function writeLine(lineNo, newText) {
    const rep = window.__cmReplaceLine;
    if (typeof rep === 'function') return rep(lineNo, newText) !== false;
    // Textarea fallback (CodeMirror not loaded): same line edit + input event.
    const md = $('md');
    if (!md) { globalThis.showToast?.('Editor not ready', 'error', 2000); return false; }
    const lines = md.value.split('\n');
    if (lineNo < 1 || lineNo > lines.length) return false;
    lines[lineNo - 1] = String(newText);
    md.value = lines.join('\n');
    md.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  }

  function toggleDone(t) {
    const L = globalThis.MME_TASK_LIFECYCLE;
    let next = null;
    if (L && typeof L.applyTransition === 'function') {
      const r = L.applyTransition(t.raw, { target: t.done ? 'todo' : 'done', today: todayIso() });
      if (r && r.ok && typeof r.line === 'string') next = r.line;
    }
    if (next == null) next = t.raw.replace(/\[( |x|X|\/|-)\]/, t.done ? '[ ]' : '[x]');
    if (next !== t.raw) writeLine(t.line, next);
  }

  function setPriority(t, level) {
    const value = t.priority === level ? '' : level;
    const L = globalThis.MME_TASK_LIFECYCLE;
    let next = null;
    if (L && typeof L.applyPriority === 'function') {
      const r = L.applyPriority(t.raw, { value });
      if (r && r.ok && typeof r.line === 'string') next = r.line;
    }
    if (next == null) {
      next = t.raw.replace(/\s*#p[123]\b/gi, '');
      if (value) next = next.replace(/\s*$/, '') + ' #' + value;
    }
    if (next !== t.raw) writeLine(t.line, next);
  }

  function todayIso() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function projectsForActive() {
    const path = activePath();
    const idx = globalThis.WORKSPACE_INDEX_STATE;
    if (!path || !idx || !Array.isArray(idx.projects)) return [];
    return idx.projects.filter((p) => p && p.sourcePath === path).slice(0, 2);
  }

  function projectValue(p) {
    if (p.value == null || !Number.isFinite(Number(p.value))) return 'no value';
    const n = Number(p.value);
    const short = n >= 1e6 ? (n / 1e6).toFixed(n % 1e6 ? 1 : 0) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'k' : String(n);
    return (p.currency ? String(p.currency).toUpperCase() + ' ' : '') + short;
  }
  function projectWhen(p) {
    const o = p.expectedBilling || p.expectedOrder;
    return o && o.valid !== false ? (o.display || o.canonical || '') : '';
  }

  function docTasksHtml(tasks) {
    if (!tasks.length) return '<div class="mmeSbMuted">No tasks in this file</div>';
    const open = tasks.filter((t) => !t.done);
    const done = tasks.filter((t) => t.done);
    const list = open.concat(done).slice(0, MAX_DOC_TASKS);
    const rows = list.map((t) =>
      '<div class="mmeSbTask' + (t.done ? ' is-done' : '') + '" data-line="' + t.line + '">' +
        '<button type="button" class="mmeSbCheck" data-sb-task="toggle" aria-label="' + (t.done ? 'Reopen task' : 'Complete task') + '">' + (t.done ? icon('check') : '') + '</button>' +
        '<button type="button" class="mmeSbTaskText" data-sb-task="goto" title="Go to line ' + t.line + '">' + esc(t.text) + '</button>' +
        (t.done ? '' : '<span class="mmeSbPrio" role="group" aria-label="Priority">' +
          ['p1', 'p2', 'p3'].map((p) => '<button type="button" data-sb-task="' + p + '" aria-pressed="' + (t.priority === p) + '" class="is-' + p + '">' + p.toUpperCase() + '</button>').join('') +
        '</span>') +
      '</div>').join('');
    const more = tasks.length > list.length ? '<div class="mmeSbMuted">+' + (tasks.length - list.length) + ' more in the editor</div>' : '';
    return rows + more;
  }

  function docCardInner() {
    const st = docTitle();
    const tasks = parseTasks(editorText());
    const openN = tasks.filter((t) => !t.done).length;
    const doneN = tasks.length - openN;
    const projects = projectsForActive();
    const proj = projects.map((p) => {
      const warn = !p.stage || p.value == null;
      return '<div class="mmeSbProject">' +
        '<div class="mmeSbRowTitle"><span class="mmeSbEllip">' + esc(p.name || 'Project') + '</span>' +
        (p.stage ? '<span class="mmeSbStage">' + esc(p.stage) + '</span>' : '') + (warn ? '<span class="mmeSbWarn" title="Stage or value missing">!</span>' : '') + '</div>' +
        '<div class="mmeSbMeta">' + esc(projectValue(p)) + (projectWhen(p) ? ' · ' + esc(projectWhen(p)) : '') + '</div>' +
        '<button type="button" class="mmeSbLink" data-sb-project="' + esc(p.name || '') + '">Open in Projects ›</button></div>';
    }).join('');
    const tOpen = isOpen('tasks');
    const pOpen = isOpen('project');
    const taskSummary = tasks.length ? openN + ' open · ' + doneN + ' done' : 'none';
    return '<div class="mmeSbDocName"><b class="mmeSbEllip" title="' + esc(st.name) + '">' + esc(st.name) + '</b>' +
        '<span class="mmeSbDot" data-state="' + (st.dirty ? 'dirty' : 'saved') + '" role="img" aria-label="' + (st.dirty ? 'Unsaved changes' : 'Saved') + '"></span></div>' +
      section('tasks', 'check-square', 'Tasks', taskSummary, tOpen, tasks.length > 0,
        '<div class="mmeSbTasks">' + docTasksHtml(tasks) + '</div><div class="mmeSbHint">Changes go to the editor; Save writes them.</div>') +
      (projects.length ? section('project', 'layout', projects.length > 1 ? 'Projects' : 'Project', String(projects.length), pOpen, true, proj) : '');
  }

  // Collapsible sub-sections (closed by default; remembered per section).
  const SEC_KEY = 'markmap:sidebar:docSections';
  function secState() { try { return JSON.parse(localStorage.getItem(SEC_KEY) || '{}') || {}; } catch { return {}; } }
  function isOpen(id) { return secState()[id] === true; }
  function setOpen(id, v) { const st = secState(); st[id] = !!v; try { localStorage.setItem(SEC_KEY, JSON.stringify(st)); } catch {} }
  function section(id, ic, label, summary, open, enabled, body) {
    return '<div class="mmeSbSec' + (open ? ' is-open' : '') + '" data-sec="' + id + '">' +
      '<button type="button" class="mmeSbSecHead" data-sb-sec="' + id + '" aria-expanded="' + open + '"' + (enabled ? '' : ' disabled') + '>' +
        icon(ic) + '<span class="mmeSbSecLabel">' + esc(label) + '</span><span class="mmeSbSecSum">' + esc(summary) + '</span>' +
        '<span class="mmeSbSecChev" aria-hidden="true"></span></button>' +
      (open && enabled ? '<div class="mmeSbSecBody">' + body + '</div>' : '') + '</div>';
  }

  function onDocClick(e) {
    const sec = e.target.closest('[data-sb-sec]');
    if (sec) { setOpen(sec.dataset.sbSec, !isOpen(sec.dataset.sbSec)); renderDoc(true); return; }
    const pb = e.target.closest('[data-sb-project]');
    if (pb) { openProjects(pb.dataset.sbProject); return; }
    const b = e.target.closest('[data-sb-task]');
    if (!b) return;
    const row = b.closest('.mmeSbTask');
    const line = Number(row?.dataset.line || 0);
    const t = parseTasks(editorText()).find((x) => x.line === line);
    if (!t) { renderDoc(); return; }
    const act = b.dataset.sbTask;
    if (act === 'toggle') toggleDone(t);
    else if (act === 'goto') { try { window.__cmScrollToLine?.(line); window.__cmFocus?.(); } catch {} }
    else setPriority(t, act);
    setTimeout(renderDoc, 30);
  }

  let docKey = '';
  function renderDoc(force) {
    const open = wsOpen();
    const st = docTitle();
    const text = editorText();
    const key = (open ? 'w' : 'n') + '|' + st.name + '|' + st.dirty + '|' + text.length + '|' + hash(text) + '|' + activePath() + '|' + (globalThis.WORKSPACE_INDEX_STATE?.projects?.length || 0);
    if (!force && key === docKey) return;
    docKey = key;
    // No workspace: standalone card in the sidebar.
    let card = $('mmeSbDocCard');
    if (!open) {
      const header = document.querySelector('#workspaceSidebar .workspaceHeader');
      if (!header) return;
      if (!card) {
        card = document.createElement('section');
        card.id = 'mmeSbDocCard';
        card.className = 'workspaceSection mmeSbCard';
        card.innerHTML = '<div class="mmeSbCardHead"><span>Current document</span></div><div class="mmeSbCardBody"></div>';
        card.addEventListener('click', onDocClick);
        header.insertAdjacentElement('afterend', card);
        let empty = $('mmeSbNoWs');
        if (!empty) {
          empty = document.createElement('div');
          empty.id = 'mmeSbNoWs';
          empty.className = 'mmeSbEmpty';
          empty.innerHTML = 'Open a workspace to see tasks, projects, notes and reports from all your files.';
          card.insertAdjacentElement('afterend', empty);
        }
      }
      card.querySelector('.mmeSbCardBody').innerHTML = docCardInner();
      return;
    }
    // Workspace: inject into the existing Current Document panel.
    const panel = $('workspaceActivePanel');
    const body = panel?.querySelector('.workspacePanelBody');
    if (!body) return;
    let box = body.querySelector('.mmeSbDocTasksHost');
    if (!activePath()) { if (box) box.remove(); return; }
    if (!box) {
      box = document.createElement('div');
      box.className = 'mmeSbDocTasksHost';
      box.addEventListener('click', onDocClick);
      body.appendChild(box);
    }
    const html = docCardInner();
    if (box.innerHTML !== html) box.innerHTML = html;
  }

  function hash(s) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h; }

  // ---------- Region 3: compact workspace panels ----------
  async function openProjects(name) {
    try {
      const V = globalThis.MME_PROJECTS_VIEW;
      if (V && name) { V.clearFilters?.(); V.setFilter?.('search', name); }
      const H = globalThis.MME_WORKSPACE_HOST;
      if (H && typeof H.switchTo === 'function') await H.switchTo('projects', { reason: 'sidebar project open' });
      else click('workspaceProjectsOpenButton');
    } catch (e) { log('open projects failed: ' + (e?.message || e)); }
  }

  function moreButton(host, cls, label, onClick) {
    let m = host.querySelector(':scope > .' + cls);
    if (!m) {
      m = document.createElement('button');
      m.type = 'button';
      m.className = 'mmeSbMore ' + cls;
      m.addEventListener('click', onClick);
      host.appendChild(m);
    }
    if (m.textContent !== label) m.textContent = label;
    return m;
  }

  function compactTasks() {
    const list = $('workspaceTasksList') || document.querySelector('#workspaceTasksPanel .workspaceTasksList');
    if (!list) return;
    const rows = [...list.querySelectorAll('.workspaceTaskRow')];
    const open = rows.filter((r) => !r.classList.contains('workspaceTaskRow--done') && !r.classList.contains('is-done'));
    rows.forEach((r) => { r.hidden = true; r.classList.add('mmeSbRow'); });
    open.slice(0, MAX_ROWS).forEach((r) => { r.hidden = false; });
    list.querySelectorAll('.workspaceTaskGroup').forEach((g) => {
      g.hidden = ![...g.querySelectorAll('.workspaceTaskRow')].some((r) => !r.hidden);
    });
    const rest = Math.max(0, open.length - MAX_ROWS);
    const board = document.querySelector('#workspaceTasksPanel .workspaceTaskBoardButton');
    const m = moreButton(list.parentElement || list, 'mmeSbMoreTasks', rest ? 'Open Task Board · ' + rest + ' more ›' : 'Open Task Board ›', () => board?.click());
    m.hidden = !board;
  }

  function onTaskRowClick(e) {
    if (!e.isTrusted) return;
    const row = e.target.closest('#workspaceTasksPanel .workspaceTaskRow');
    if (!row || e.target.closest('.workspaceTaskOpenBtn')) return;
    const open = row.querySelector('.workspaceTaskOpenBtn');
    if (open) { e.preventDefault(); e.stopPropagation(); open.click(); }
  }

  function indexProject(path, line) {
    const idx = globalThis.WORKSPACE_INDEX_STATE;
    if (!idx || !Array.isArray(idx.projects)) return null;
    return idx.projects.find((p) => p.sourcePath === path && (!line || Number(p.sourceLine) === line)) || null;
  }

  function compactProjects() {
    const panel = $('workspaceProjectsPanel');
    if (!panel) return;
    const items = [...panel.querySelectorAll('.workspaceProjectItem')];
    items.forEach((it, i) => {
      it.hidden = i >= MAX_ROWS;
      if (it.dataset.mmeSb === '1') return;
      it.dataset.mmeSb = '1';
      const p = indexProject(it.dataset.path || '', Number(it.dataset.line || 0));
      const nameEl = it.querySelector('.workspaceProjectName');
      if (p && nameEl) {
        if (p.stage) nameEl.insertAdjacentHTML('afterend', '<span class="mmeSbStage">' + esc(p.stage) + '</span>');
        if (!p.stage || p.value == null) nameEl.insertAdjacentHTML('afterend', '<span class="mmeSbWarn" title="Stage or value missing">!</span>');
      }
      const src = it.querySelector('.workspaceProjectSource');
      if (src) { it.title = src.textContent.trim(); }
    });
    panel.querySelectorAll('.workspaceProjectGroup').forEach((g) => {
      g.hidden = ![...g.querySelectorAll('.workspaceProjectItem')].some((r) => !r.hidden);
    });
    const body = panel.querySelector('.workspacePanelBody') || panel;
    const rest = Math.max(0, items.length - MAX_ROWS);
    moreButton(body, 'mmeSbMoreProjects', rest ? 'Open Projects · ' + rest + ' more ›' : 'Open Projects ›', () => openProjects(''));
  }

  function onProjectClick(e) {
    if (!e.isTrusted) return;
    const it = e.target.closest('#workspaceProjectsPanel .workspaceProjectItem');
    if (!it) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const name = it.querySelector('.workspaceProjectName')?.textContent.trim() || '';
    openProjects(name);
  }

  // ---------- scheduling ----------
  let raf = 0;
  function schedule(force) {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      try {
        syncStateClass();
        renderActions();
        renderDoc(force);
        if (wsOpen()) { compactTasks(); compactProjects(); }
        globalThis.MME_ICONS?.applyStatic?.();
      } catch (e) { log('render failed: ' + (e?.message || e)); }
    });
  }

  function init() {
    const sb = $('workspaceSidebar');
    if (!sb) { setTimeout(init, 100); return; }
    document.documentElement.classList.add('mme-sb');
    sb.addEventListener('click', onTaskRowClick, true);
    sb.addEventListener('click', onProjectClick, true);
    const titleEl = document.querySelector('title');
    if (titleEl) new MutationObserver(() => schedule()).observe(titleEl, { childList: true, characterData: true, subtree: true });
    new MutationObserver((muts) => {
      if (muts.every((m) => m.target.closest && m.target.closest('#mmeSbDocCard, .mmeSbDocTasksHost, #mmeSbActions, .mmeSbMore'))) return;
      schedule();
    }).observe(sb, { childList: true, subtree: true });
    let t = 0;
    const onEdit = () => { clearTimeout(t); t = setTimeout(() => schedule(), 350); };
    $('editor')?.addEventListener('keyup', onEdit);
    $('editor')?.addEventListener('input', onEdit);
    document.addEventListener('mme-workspace-index-ready', () => schedule(true));
    schedule(true);
    setTimeout(() => schedule(true), 600);
    log('ready');
  }

  globalThis.MME_SIDEBAR = Object.freeze({ refresh: () => schedule(true), parseTasks });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();