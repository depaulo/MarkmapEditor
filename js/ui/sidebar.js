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
  const esc = (s) => globalThis.MME_ESC.attr(s);
  const MAX_ROWS = 3;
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
  // TPL — the same three buttons with or without a workspace. New opens the
  // New note window (Today / Named + template); nothing moves when a workspace opens.
  function newNote() {
    if (globalThis.MME_NEWNOTE?.open) { globalThis.MME_NEWNOTE.open(); return; }
    if (wsOpen()) click('btnNewConcept'); else newDoc();
  }
  const ACTIONS = {
    none: [
      { id: 'new', icon: 'file-plus', label: 'New', primary: true, run: newNote, title: 'New note — Today or named (Alt+N; Alt+T = Today)' },
      { id: 'open-file', icon: 'folder-open', label: 'Open file', run: () => click('btnOpen'), title: 'Open one Markdown file on its own (standalone)' },
      { id: 'open-ws', icon: 'folder', label: 'Workspace', run: () => click('btnOpenWorkspace'), title: 'Open a workspace folder (notes, tasks, projects)' },
    ],
    ws: [
      { id: 'new-note', icon: 'file-plus', label: 'New', primary: true, run: newNote, title: 'New note — Today or named (Alt+N; Alt+T = Today)' },
      { id: 'open-file', icon: 'folder-open', label: 'Open file', run: () => click('btnOpen'), title: 'Open a file outside the workspace' },
      { id: 'open-ws', icon: 'folder', label: 'Workspace', run: () => click('btnOpenWorkspace'), title: 'Open another workspace folder' },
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
    // TPL — the old switch icon next to the title is gone: Workspace is always in the row.
    $('mmeSbSwitchWs')?.remove();
  }

  // ---------- Region 2: current document (CD1) ----------
  // One framed card in both modes. Sections: Tasks (grouped by status),
  // Links (Links to / Linked from), Projects. A section appears only when it
  // has something to show. Names navigate; checkbox/priority write the line.
  const STATUS_GROUPS = [['ongoing', 'Ongoing'], ['todo', 'To do'], ['backlog', 'Backlog'], ['done', 'Done']];
  const MAX_GROUP_ROWS = 5;
  let showDone = false;

  function parseTasks(text) {
    const out = [];
    const heads = []; // C1b
    const lines = text.split('\n');
    const L = globalThis.MME_TASK_LIFECYCLE;
    let inFence = false;
    for (let i = 0; i < lines.length; i++) {
      const raw = lines[i];
      if (/^\s*(```|~~~)/.test(raw)) { inFence = !inFence; continue; }
      if (inFence) continue;
      const hm = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(raw); // C1b heading capture
      if (hm) { heads.push({ level: hm[1].length, text: hm[2], line: i + 1 }); continue; }
      const m = TASK_RE.exec(raw);
      if (!m) continue;
      const mark = m[3];
      const body = m[4];
      const done = mark === 'x' || mark === 'X';
      const rawStatus = (body.match(/status\s*=\s*([a-z]+)/i) || [])[1] || '';
      let status;
      try { status = L && typeof L.effectiveStatusOf === 'function' ? L.effectiveStatusOf(done, rawStatus) : null; } catch { status = null; }
      if (!status) status = done ? 'done' : /^(ongoing|backlog)$/i.test(rawStatus) ? rawStatus.toLowerCase() : 'todo';
      const p = (body.match(/#p([123])\b/i) || [])[1] || '';
      const display = body.replace(/\s*#p[123]\b/gi, '').replace(/<!--[\s\S]*?-->/g, '').trim();
      out.push({ line: i + 1, raw, done, status, priority: p ? 'p' + p : '', text: display || '(empty task)' });
    }
    const CTX = globalThis.MME_TASK_CONTEXT; // C1b crumbs
    if (CTX && typeof CTX.compute === 'function') {
      try { const map = CTX.compute(heads, out); out.forEach((t) => { const c = map.get(t.line); t.crumb = c ? c.breadcrumb : ''; }); }
      catch (e) { log('crumb failed: ' + (e?.message || e)); }    }
    return out;
  }

  function writeLine(lineNo, newText) {
    const rep = window.__cmReplaceLine;
    if (typeof rep === 'function') return rep(lineNo, newText) !== false;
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

  // Projects: workspace index for the active file (has stage), else parsed
  // from the live text (works without a workspace).
  function projectsForDoc(text) {
    const path = activePath();
    const idx = globalThis.WORKSPACE_INDEX_STATE;
    if (wsOpen() && path && idx && Array.isArray(idx.projects)) {
      return idx.projects.filter((p) => p && p.sourcePath === path);
    }
    try {
      if (typeof globalThis.parseProjects === 'function') return globalThis.parseProjects(text, {}) || [];
    } catch {}
    return [];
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

  function linksForDoc(text) {
    const W = globalThis.MME_WIKI_LINKS;
    const idx = globalThis.WORKSPACE_INDEX_STATE;
    const ws = wsOpen();
    const path = activePath();
    let out = [];
    let inn = [];
    try {
      if (W && typeof W.getLinksOut === 'function') {
        const r = W.getLinksOut({ markdown: text, sourcePath: path, indexSnapshot: ws ? idx : undefined });
        const seen = new Set();
        out = (r.relationships || []).filter((x) => {
          const k = String(x.rawTarget);
          if (seen.has(k)) return false;
          seen.add(k);
          return true;
        });
      }
      if (ws && path && W && typeof W.getLinksIn === 'function') {
        const r = W.getLinksIn({ targetPath: path, indexSnapshot: idx });
        if (r && r.available) inn = r.rows || [];
      }
    } catch (e) { log('links failed: ' + (e?.message || e)); }
    return { out, inn, ws };
  }

  function taskRow(t) {
    return '<div class="mmeSbTask' + (t.done ? ' is-done' : '') + '" data-line="' + t.line + '">' +
      '<button type="button" class="mmeSbCheck" data-sb-task="toggle" aria-label="' + (t.done ? 'Reopen task' : 'Complete task') + '">' + (t.done ? icon('check') : '') + '</button>' +
      '<button type="button" class="mmeSbTaskText" data-sb-task="goto" title="Go to line ' + t.line + '"><span class="mmeSbTaskLabel">' + esc(t.text) + '</span>' + (t.crumb ? '<span class="mmeCrumb">' + esc(t.crumb) + '</span>' : '') + '</button>' +
      (t.done ? '' : '<span class="mmeSbPrio" role="group" aria-label="Priority">' +
        ['p1', 'p2', 'p3'].map((p) => '<button type="button" data-sb-task="' + p + '" aria-pressed="' + (t.priority === p) + '" class="is-' + p + '">' + p.toUpperCase() + '</button>').join('') +
        (t.priority ? '' : '<button type="button" class="mmeSbPrioMore" data-sb-task="prio-more" aria-label="Set priority" title="Set priority">P</button>') +
      '</span>') +
    '</div>';
  }

  function tasksBody(tasks) {
    let h = '';
    STATUS_GROUPS.forEach(([id, label]) => {
      const list = tasks.filter((t) => t.status === id);
      if (!list.length) return;
      if (id === 'done' && !showDone) {
        h += '<div class="mmeSbSub mmeSbSubRow"><span>Done</span><button type="button" class="mmeSbMoreLink" data-sb-done="show">Show ' + list.length + ' ›</button></div>';
        return;
      }
      h += '<div class="mmeSbSub mmeSbSubRow"><span>' + label + '</span><span>' + list.length + '</span></div>';
      h += list.slice(0, MAX_GROUP_ROWS).map(taskRow).join('');
      if (list.length > MAX_GROUP_ROWS) h += '<div class="mmeSbMuted">+' + (list.length - MAX_GROUP_ROWS) + ' more in the editor</div>';
      if (id === 'done') h += '<button type="button" class="mmeSbMoreLink" data-sb-done="hide">Hide done</button>';
    });
    return h + '<div class="mmeSbHint">Changes go to the editor; Save writes them.</div>';
  }

  function linksBody(l) {
    let h = '';
    if (l.out.length) {
      h += '<div class="mmeSbSub mmeSbSubRow"><span>Links to</span><span>' + l.out.length + '</span></div>';
      h += l.out.map((r) => {
        const ok = l.ws && r.status === 'resolved';
        const label = r.displayLabel || r.rawTarget;
        const why = !l.ws ? 'Open a workspace to follow links' : r.status === 'missing' ? 'Note not found' : r.status === 'ambiguous' ? 'More than one note matches' : 'Open ' + label;
        return '<button type="button" class="mmeSbLinkRow' + (ok ? '' : ' is-off') + '" data-sb-link="' + esc(r.rawTarget) + '"' + (ok ? '' : ' aria-disabled="true"') + ' title="' + esc(why) + '">→ ' + esc(label) + '</button>';
      }).join('');
    }
    if (l.inn.length) {
      h += '<div class="mmeSbSub mmeSbSubRow"><span>Linked from</span><span>' + l.inn.length + '</span></div>';
      h += l.inn.map((r) => {
        const label = r.sourceTitle || r.sourceName || String(r.sourcePath || '').split('/').pop();
        return '<button type="button" class="mmeSbLinkRow" data-sb-from="' + esc(r.sourcePath) + '" title="Open ' + esc(label) + '">← ' + esc(label) + '</button>';
      }).join('');
    }
    if (!l.ws) h += '<div class="mmeSbHint">Linked from needs a workspace.</div>';
    return h;
  }

  // UI-B1 — one project row for Current Document and the Workspace panel:
  // badge (! when stage or value is missing, else the stage initial) · name · value (currency under it),
  // then "stage · date". Same classes, same CSS (css/sbgrammar.css).
  function stageInitial(stage) { const s = String(stage || '').trim(); return s ? s.charAt(0).toUpperCase() : ''; }
  function projectBadgeHtml(warn, stage) {
    return '<span class="sbPjIcon ' + (warn ? 'is-warn" title="Stage or value missing">!' : 'is-ok"' + (stage ? ' title="' + esc(stage) + '"' : '') + '>' + esc(stageInitial(stage))) + '</span>';
  }
  function projectValueHtml(p) {
    const hasVal = !!p && p.value != null && p.value !== '' && isFinite(Number(p.value));
    const cur = hasVal ? (p.currency ? String(p.currency).toUpperCase() : 'no cur.') : '';
    return '<span class="sbPjVal' + (hasVal ? '' : ' is-none') + '">' + (hasVal ? esc(Number(p.value).toLocaleString()) : '\u2014') + (cur ? '<small>' + esc(cur) + '</small>' : '') + '</span>';
  }
  function projectsBody(projects, ws) {
    return projects.map((p) => {
      const hasVal = p.value != null && p.value !== '' && isFinite(Number(p.value));
      const warn = ws && (!p.stage || !hasVal);
      const line = Number(p.sourceLine || p.line || 0);
      const sub = (p.stage ? p.stage : 'No stage') + ' \u00b7 ' + (sbProjectDate(p) || 'no date');
      return '<div class="mmeSbProject sbPj">' + projectBadgeHtml(warn, p.stage) +
        '<span class="sbPjMain"><button type="button" class="mmeSbNameLink workspaceProjectName" data-sb-project="' + esc(p.name || '') + '" data-line="' + line + '" title="Go to line ' + line + '">' + esc(p.name || 'Project') + '</button>' +
        '<span class="sbPjSub">' + esc(sub) + '</span></span>' + projectValueHtml(p) + '</div>';
    }).join('');
  }

  function docMeta() {
    if (!wsOpen() || !activePath()) return '';
    try {
      const parsed = typeof getWorkspaceParsedActiveFile === 'function' ? getWorkspaceParsedActiveFile() : null;
      if (!parsed) return '';
      const kind = typeof getWorkspaceKindLabel === 'function' ? getWorkspaceKindLabel(parsed.kind || '') : '';
      const tags = (parsed.tags || []).slice(0, 4).map((t) => '#' + t).join(' ');
      const bits = [activePath() || kind, parsed.date || '', tags].filter(Boolean);
      return bits.length ? '<div class="mmeSbMeta mmeSbDocMeta">' + esc(bits.join(' · ')) + '</div>' : '';
    } catch { return ''; }
  }

  // Pin / Knowledge / Archive — same owners and handlers as the old
  // Current Document panel (renderWorkspaceActiveNoteActions in main.js).
  function noteActionsHtml(text) {
    try {
      if (!wsOpen() || !activePath()) return '';
      if (typeof describeNoteActionTarget !== 'function' || typeof readNoteMetadataFlags !== 'function') return '';
      if (!describeNoteActionTarget().eligible) return '';
      const f = readNoteMetadataFlags(text);
      const acts = [
        f.pinned ? ['Unpin', 'unpinActiveNote', 'target'] : ['Pin', 'pinActiveNote', 'target'],
        f.knowledge ? ['Knowledge ✓', 'removeActiveNoteFromKnowledge', 'sparkle'] : ['Knowledge', 'addActiveNoteToKnowledge', 'sparkle'],
        f.archived ? ['Restore', 'restoreActiveNote', 'refresh'] : ['Archive', 'archiveActiveNote', 'download'],
      ];
      return '<div class="mmeSbNoteActs" role="group" aria-label="Note actions">' + acts.map(([label, fn, ic], i) => {
        const on = (i === 0 && f.pinned) || (i === 1 && f.knowledge) || (i === 2 && f.archived);
        return '<button type="button" class="mmeSbNoteAct' + (on ? ' is-on' : '') + '" data-sb-note="' + fn + '" aria-pressed="' + on + '"' + ' title="' + esc(label) + '" aria-label="' + esc(label) + '">' + icon(ic) + '<span>' + esc(label) + '</span></button>';
      }).join('') + '</div>';
    } catch { return ''; }
  }

  // UI-A1b — where the current file lives (quiet line above the file name).
  function wsName() { const s = globalThis.WORKSPACE_STATE; return (s && (s.rootHandle?.name || s.rootName || s.name)) || 'workspace'; }
  function whereHtml() {
    if (!wsOpen()) return '<div class="mmeSbDocWhere" data-where="standalone">Standalone file</div>';
    if (activePath()) return '<div class="mmeSbDocWhere" data-where="workspace" title="' + esc(activePath()) + '">Workspace · <b>' + esc(wsName()) + '</b></div>';
    return '<div class="mmeSbDocWhere" data-where="outside" title="This file is not part of the open workspace">Outside workspace · ' + esc(wsName()) + '</div>';
  }

  function docCardInner() {
    const st = docTitle();
    const text = editorText();
    const ws = wsOpen();
    const tasks = parseTasks(text);
    const links = linksForDoc(text);
    const projects = projectsForDoc(text);
    const openN = tasks.filter((t) => !t.done).length;
    let h = whereHtml() + '<div class="mmeSbDocName"><b class="mmeSbEllip" title="' + esc(st.name) + '">' + esc(st.name) + '</b>' +
      '<span class="mmeSbDot" data-state="' + (st.dirty ? 'dirty' : 'saved') + '" role="img" aria-label="' + (st.dirty ? 'Unsaved changes' : 'Saved') + '"></span>' + noteActionsHtml(text) + '</div>' + docMeta();
    let secs = '';
    if (tasks.length) secs += section('tasks', 'check-square', 'Tasks', openN + ' open', tasksBody(tasks), ws ? { kind: 'tasks', title: 'Open Task Board' } : null);
    if (links.out.length || links.inn.length) secs += section('links', 'link', 'Links', links.out.length + ' out' + (ws ? ' · ' + links.inn.length + ' in' : ''), linksBody(links));
    if (projects.length) secs += section('projects', 'layout', 'Projects', String(projects.length), projectsBody(projects, ws), ws ? { kind: 'projects', name: projects.length === 1 ? projects[0].name || '' : '', title: 'Open in Projects' } : null);
    h += secs || '<div class="mmeSbMuted mmeSbEmptyDoc">Nothing tracked yet. Type <code>- [ ]</code> for a task, <code>[[Note]]</code> for a link or <code>Project:</code> for a project.</div>';
    return h;
  }

  // Collapsible sections: Tasks and Links open by default, Projects closed;
  // the choice is remembered per section.
  const SEC_KEY = 'markmap:sidebar:docSections:v2';
  const SEC_DEFAULT = { tasks: true, links: true, projects: false };
  function secState() { try { return JSON.parse(localStorage.getItem(SEC_KEY) || '{}') || {}; } catch { return {}; } }
  function isOpen(id) { const s = secState(); return id in s ? s[id] === true : !!SEC_DEFAULT[id]; }
  function setOpen(id, v) { const st = secState(); st[id] = !!v; try { localStorage.setItem(SEC_KEY, JSON.stringify(st)); } catch {} }
  function section(id, ic, label, summary, body, expand) {
    const open = isOpen(id);
    return '<div class="mmeSbSec' + (open ? ' is-open' : '') + '" data-sec="' + id + '">' +
      '<div class="mmeSbSecHeadRow">' +
      '<button type="button" class="mmeSbSecHead" data-sb-sec="' + id + '" aria-expanded="' + open + '">' +
        '<span class="mmeSbSecChev" aria-hidden="true">\u25B6</span>' + icon(ic) + '<span class="mmeSbSecLabel">' + esc(label) + '</span><span class="mmeSbSecSum">' + esc(summary) + '</span></button>' +
      (expand ? '<button type="button" class="mmeSbExpand" data-sb-expand="' + esc(expand.kind) + '" data-name="' + esc(expand.name || '') + '" title="' + esc(expand.title) + '" aria-label="' + esc(expand.title) + '">' + icon('maximize') + '</button>' : '') +
      '</div>' +
      (open ? '<div class="mmeSbSecBody">' + body + '</div>' : '') + '</div>';
  }

  function gotoLine(line) {
    if (!line) return;
    const go = () => {
      try {
        if (typeof window.__cmScrollToLine === 'function') { window.__cmScrollToLine(line - 1); window.__cmFocus?.(); return; }
        const md = $('md');
        if (!md) return;
        const lines = md.value.split('\n');
        let pos = 0;
        for (let i = 0; i < Math.min(line - 1, lines.length); i++) pos += lines[i].length + 1;
        md.focus();
        md.setSelectionRange(pos, pos);
      } catch {}
    };
    const edit = document.querySelector('#mmeTbView button[data-view="edit"]');
    if (edit && edit.getAttribute('aria-pressed') !== 'true') { edit.click(); setTimeout(go, 120); } else go();
  }

  function onDocClick(e) {
    const ex = e.target.closest('[data-sb-expand]');
    if (ex) {
      // UI-A1b: ⤢ from Current Document opens the view filtered to this file.
      openScoped(ex.dataset.sbExpand === 'tasks' ? 'tasks' : 'projects');
      return;
    }
    const sec = e.target.closest('[data-sb-sec]');
    if (sec) { setOpen(sec.dataset.sbSec, !isOpen(sec.dataset.sbSec)); renderDoc(true); return; }
    const na = e.target.closest('[data-sb-note]');
    if (na) {
      const fn = globalThis[na.dataset.sbNote];
      if (typeof fn !== 'function') { log('note action unavailable: ' + na.dataset.sbNote); return; }
      Promise.resolve(fn()).catch((err) => log('note action failed: ' + (err?.message || err))).finally(() => {
        try { renderWorkspaceActivePanel?.(); } catch {}
        renderDoc(true);
      });
      return;
    }
    const dn = e.target.closest('[data-sb-done]');
    if (dn) { showDone = dn.dataset.sbDone === 'show'; renderDoc(true); return; }
    const pb = e.target.closest('[data-sb-project]');
    if (pb) { gotoLine(Number(pb.dataset.line || 0)); return; }
    const lk = e.target.closest('[data-sb-link]');
    if (lk) {
      if (lk.getAttribute('aria-disabled') === 'true') { globalThis.showToast?.(lk.title, 'info', 2000); return; }
      globalThis.MME_WIKI_LINKS?.openTarget?.(lk.dataset.sbLink);
      return;
    }
    const fr = e.target.closest('[data-sb-from]');
    if (fr) {
      const path = fr.dataset.sbFrom;
      const file = (globalThis.WORKSPACE_INDEX_STATE?.files || []).find((f) => f && f.path === path);
      globalThis.MME_WIKI_LINKS?.openTarget?.(file || { path });
      return;
    }
    const b = e.target.closest('[data-sb-task]');
    if (!b) return;
    const row = b.closest('.mmeSbTask');
    const line = Number(row?.dataset.line || 0);
    const t = parseTasks(editorText()).find((x) => x.line === line);
    if (!t) { renderDoc(); return; }
    const act = b.dataset.sbTask;
    if (act === 'prio-more') { row.classList.toggle('is-prio-open'); return; }
    if (act === 'toggle') toggleDone(t);
    else if (act === 'goto') gotoLine(line);
    else setPriority(t, act);
    setTimeout(renderDoc, 30);
  }

  function placeDoc(cardEl, emptyEl) {
    const card = cardEl || $('mmeSbDocCard');
    const header = document.querySelector('#workspaceSidebar .workspaceHeader');
    if (!card || !header) return;
    const group = wsOpen() ? $('workspaceCurrentDocumentGroup') : null;
    if (group) {
      if (group.firstElementChild !== card) group.prepend(card);
    } else if (card.previousElementSibling !== header) {
      header.insertAdjacentElement('afterend', card);
    }
    const empty = emptyEl || $('mmeSbNoWs');
    if (empty && card.nextElementSibling !== empty && !group) card.insertAdjacentElement('afterend', empty);
  }

  let docKey = '';
  function renderDoc(force) {
    const open = wsOpen();
    const st = docTitle();
    const text = editorText();
    const idx = globalThis.WORKSPACE_INDEX_STATE;
    const key = (open ? 'w' : 'n') + '|' + st.name + '|' + st.dirty + '|' + text.length + '|' + hash(text) + '|' + activePath() + '|' + (idx?.projects?.length || 0) + '|' + (idx?.files?.length || 0) + '|' + (idx?.ready ? 1 : 0);
    placeDoc();
    if (!force && key === docKey) return;
    docKey = key;
    document.documentElement.classList.add('mme-cd1');
    const header = document.querySelector('#workspaceSidebar .workspaceHeader');
    if (!header) return;
    let card = $('mmeSbDocCard');
    if (!card) {
      card = document.createElement('section');
      card.id = 'mmeSbDocCard';
      card.className = 'workspaceSection mmeSbCard';
      card.setAttribute('aria-label', 'Current document');
      card.innerHTML = '<div class="mmeSbCardHead"><span>Current document</span></div><div class="mmeSbCardBody"></div>';
      card.addEventListener('click', onDocClick);
    }
    let empty = $('mmeSbNoWs');
    if (!empty) {
      empty = document.createElement('div');
      empty.id = 'mmeSbNoWs';
      empty.className = 'mmeSbEmpty';
      empty.textContent = 'Open a workspace to see tasks, projects, notes and reports from all your files.';
    }
    empty.hidden = open;
    placeDoc(card, empty);
    // Old in-panel host from U2/B1 is no longer used.
    document.querySelectorAll('.mmeSbDocTasksHost').forEach((n) => n.remove());
    const html = docCardInner();
    const bodyEl = card.querySelector('.mmeSbCardBody');
    if (bodyEl.innerHTML !== html) bodyEl.innerHTML = html;
  }

  function hash(s) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h; }

  // ---------- Region 3: compact workspace panels ----------
  // UI-A1b — open Task Board / Projects filtered to the current file.
  function openScoped(kind) {
    const path = activePath();
    if (kind === 'tasks') {
      if (globalThis.MME_TOPBAR?.clearReturnTargetAndPill) globalThis.MME_TOPBAR.clearReturnTargetAndPill();
      const B = globalThis.MME_TASK_BOARD, btn = $('workspaceTaskBoardBtn');
      if (B && typeof B.open === 'function') B.open(btn, { source: path });
      else if (btn) btn.click(); else log('missing #workspaceTaskBoardBtn');
      return;
    }
    openProjects('', path);
  }
  globalThis.MME_SB_OPEN_SCOPED = openScoped;

  async function openProjects(name, source) {
    try {
      if (globalThis.MME_TOPBAR?.clearReturnTargetAndPill) globalThis.MME_TOPBAR.clearReturnTargetAndPill();
      const V = globalThis.MME_PROJECTS_VIEW;
      if (V && (name || source)) { V.clearFilters?.(); if (source) V.setFilter?.('source', source); else V.setFilter?.('search', name); }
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

  // SB1: Notes rows — hide line 2's file name when it only repeats the name.
  function sbSlug(s) { return String(s || '').toLowerCase().replace(/\.md$/, '').replace(/[^a-z0-9\u00c0-\u024f]+/g, ''); }
  function compactNotes() {
    document.querySelectorAll('#workspaceSidebar .workspaceJournalItem').forEach((it) => {
      const t = it.querySelector('.workspaceJournalTitle');
      const s = it.querySelector('.workspaceNoteSecondary');
      if (!t || !s) return;
      const dup = sbSlug(t.textContent) === sbSlug(s.textContent);
      if (s.classList.contains('is-dup') !== dup) s.classList.toggle('is-dup', dup);
    });
  }
  // SB1: one project date — order, else billing.
  function sbProjectDate(p) {
    if (!p) return '';
    const o = p.expectedOrder; if (o && o.valid !== false && (o.display || o.canonical)) return 'order ' + (o.display || o.canonical);
    const b = p.expectedBilling; if (b && b.valid !== false && (b.display || b.canonical)) return 'billing ' + (b.display || b.canonical);
    return '';
  }

  // UI-B1 — same header grammar as Current Document: chevron · icon · label · count · actions.
  const PANEL_ICONS = { workspaceTasksPanel: 'check-square', workspaceProjectsPanel: 'layout', workspaceJournalsPanel: 'file', workspaceConceptsPanel: 'sparkle', workspaceReportPanel: 'file', workspaceArchivePanel: 'download' };
  function decorateHeaders() {
    Object.keys(PANEL_ICONS).forEach((id) => {
      const left = document.querySelector('#' + id + ' .workspacePanelHeaderLeft');
      if (!left || left.querySelector(':scope > .mmeSbHdIcon')) return;
      const s = document.createElement('span');
      s.className = 'mmeSbHdIcon';
      s.setAttribute('aria-hidden', 'true');
      s.innerHTML = icon(PANEL_ICONS[id]);
      const chev = left.querySelector(':scope > .workspacePanelChevron');
      if (chev) chev.insertAdjacentElement('afterend', s); else left.insertBefore(s, left.firstChild);
    });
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
      // SB1 project row: icon · name / stage · date · value
      const p = indexProject(it.dataset.path || '', Number(it.dataset.line || 0));
      const nameEl = it.querySelector('.workspaceProjectName');
      const src = it.querySelector('.workspaceProjectSource');
      const srcText = src ? src.textContent.trim() : '';
      if (nameEl) {
        const hasVal = !!p && p.value != null && p.value !== '' && isFinite(Number(p.value));
        const warn = !p || !p.stage || !hasVal;
        const sub = (p && p.stage ? p.stage : 'No stage') + ' · ' + (sbProjectDate(p) || 'no date');
        it.classList.add('sbPj');
        it.innerHTML = projectBadgeHtml(warn, p && p.stage) +
          '<span class="sbPjMain"><span class="workspaceProjectName">' + esc(nameEl.textContent.trim()) + '</span><span class="sbPjSub">' + esc(sub) + '</span></span>' +
          projectValueHtml(p) +
          '<span class="workspaceProjectSource" hidden>' + esc(srcText) + '</span>';
      }
      if (srcText) it.title = 'Go to ' + srcText;
    });
    panel.querySelectorAll('.workspaceProjectGroup').forEach((g) => {
      g.hidden = ![...g.querySelectorAll('.workspaceProjectItem')].some((r) => !r.hidden);
    });
    const ob = $('workspaceProjectsOpenButton');
    if (ob && ob.dataset.mmeSb !== '1') {
      ob.dataset.mmeSb = '1';
      // UI-A1b: the Workspace Projects button (a real click) always opens everything.
      ob.addEventListener('click', (ev) => { if (ev.isTrusted) { try { globalThis.MME_PROJECTS_VIEW?.clearFilters?.(); } catch {} } }, true);
      ob.title = 'Open Projects';
      ob.setAttribute('aria-label', 'Open Projects');
      if (globalThis.MME_ICONS?.svg) ob.innerHTML = globalThis.MME_ICONS.svg('maximize');
    }
    const tb = $('workspaceTaskBoardBtn');
    if (tb && tb.dataset.mmeSb !== '1') {
      tb.dataset.mmeSb = '1';
      tb.title = 'Open Task Board';
      if (globalThis.MME_ICONS?.svg) tb.innerHTML = globalThis.MME_ICONS.svg('maximize');
    }
    const body = panel.querySelector('.workspacePanelBody') || panel;
    const rest = Math.max(0, items.length - MAX_ROWS);
    const mp = moreButton(body, 'mmeSbMoreProjects', rest ? rest + ' more in Projects ›' : 'Open Projects ›', () => openProjects(''));
    mp.hidden = !rest;
    // SB1 total per currency (all projects in the panel, not only the visible rows)
    const totals = {};
    items.forEach((it) => {
      const p = indexProject(it.dataset.path || '', Number(it.dataset.line || 0));
      if (p && p.currency && p.value != null && p.value !== '' && isFinite(Number(p.value))) {
        const c = String(p.currency).toUpperCase(); totals[c] = (totals[c] || 0) + Number(p.value);
      }
    });
    const keys = Object.keys(totals).sort();
    let tot = body.querySelector(':scope > .sbPjTotal');
    if (!tot) { tot = document.createElement('div'); tot.className = 'sbPjTotal'; }
    if (tot.nextElementSibling !== mp) body.insertBefore(tot, mp);
    const html = keys.length ? '<span>Total</span><b>' + esc(keys.map((c) => c + ' ' + totals[c].toLocaleString()).join(' · ')) + '</b>' : '';
    if (tot.innerHTML !== html) tot.innerHTML = html;
    tot.hidden = !keys.length;
  }

  function onProjectClick(e) {
    if (!e.isTrusted) return;
    const it = e.target.closest('#workspaceProjectsPanel .workspaceProjectItem');
    if (!it) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const p = it.dataset.path || '';
    const line = Number(it.dataset.line || 0);
    const T = globalThis.MME_TASK_REVIEW;
    if (p && T && typeof T.openTaskSource === 'function') { if (globalThis.MME_TOPBAR?.clearReturnTargetAndPill) globalThis.MME_TOPBAR.clearReturnTargetAndPill(); T.openTaskSource(p, it.dataset.kind || '', line); }
    else openProjects(it.querySelector('.workspaceProjectName')?.textContent.trim() || '');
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
        if (wsOpen()) { decorateHeaders(); compactNotes(); compactTasks(); compactProjects(); }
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

  globalThis.MME_SIDEBAR = Object.freeze({ refresh: () => schedule(true), parseTasks, __projectRowHtml: (p, ws) => projectsBody([p], ws) }); // __projectRowHtml: test hook
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
