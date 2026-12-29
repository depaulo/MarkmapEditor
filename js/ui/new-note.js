// @ts-nocheck
// TPL — New note window (Today / Named + template), workspace templates/,
// Quick guide window and Playground. Uses the existing owners:
//   workspace: openToday(opts) · createNamedNote(opts)   (workspace-controller.js)
//   no workspace: newDocument({ text, fileName })        (file-save.js)
(function () {
  'use strict';
  if (globalThis.MME_NEWNOTE) return;

  const LAST_KEY = 'mme:newNote:last'; // { tab, today, named }
  const TEMPLATES_DIR = 'templates';
  const $ = (id) => document.getElementById(id);
  const log = (m) => { try { (globalThis.MME_APP?.log || globalThis.log)?.('NewNote: ' + m); } catch {} };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  function today() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  // A window opened over Welcome (Alt+N) closes Welcome first.
  function closeWelcome() {
    const w = document.getElementById('welcomeOverlay');
    if (w && !w.hidden) { try { globalThis.hideWelcomeOverlay?.({ remember: true }); } catch {} }
  }
  function wsState() { return globalThis.WORKSPACE_STATE || null; }
  function wsOpen() { const s = wsState(); return !!(s && s.rootHandle && s.folders && s.folders.notes); }
  function todayExists() {
    const s = wsState();
    const name = today() + '.md';
    return !!(s && (s.files?.notes || []).some((r) => r && r.name === name));
  }
  function loadLast() { try { return JSON.parse(localStorage.getItem(LAST_KEY) || '{}') || {}; } catch { return {}; } }
  function saveLast(v) { try { localStorage.setItem(LAST_KEY, JSON.stringify(v)); } catch {} }

  // ---------- templates ----------
  function fill(body, title, date) {
    return String(body || '').replace(/\{\{\s*title\s*\}\}/g, title).replace(/\{\{\s*date\s*\}\}/g, date || today());
  }
  // Split a template file: header `type` is used, date/knowledge are owned by
  // the window, other header lines are kept.
  function parseTemplateFile(text) {
    const src = String(text || '').replace(/^\uFEFF/, '');
    const m = src.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
    if (!m) return { type: 'note', extra: [], body: src };
    let type = 'note';
    const extra = [];
    m[1].split(/\r?\n/).forEach((line) => {
      const k = line.match(/^([A-Za-z_][\w-]*)\s*:\s*(.*)$/);
      if (k && k[1].toLowerCase() === 'type') { type = k[2].trim() || 'note'; return; }
      if (k && /^(date|knowledge)$/i.test(k[1])) return;
      if (line.trim()) extra.push(line);
    });
    return { type, extra, body: src.slice(m[0].length).replace(/^\r?\n/, '') };
  }
  async function workspaceTemplates() {
    const s = wsState();
    if (!s || !s.rootHandle) return [];
    let dir;
    try { dir = await s.rootHandle.getDirectoryHandle(TEMPLATES_DIR); } catch { return []; }
    const out = [];
    try {
      for await (const [name, h] of dir.entries()) {
        if (h.kind !== 'file' || !/\.md$/i.test(name) || name.startsWith('.')) continue;
        try {
          const t = parseTemplateFile(await (await h.getFile()).text());
          out.push({ id: 'ws:' + name, label: name.replace(/\.md$/i, ''), type: t.type, extra: t.extra, body: t.body, workspace: true });
        } catch {}
      }
    } catch {}
    out.sort((a, b) => a.label.localeCompare(b.label));
    return out;
  }
  function builtins() { return (globalThis.MME_START?.BUILTINS || [{ id: 'empty', label: 'Empty', type: 'note', body: '# {{title}}\n\n' }]).map((b) => ({ ...b })); }

  // Text for a new note outside a workspace (same header rule as the workspace path).
  function composeText({ title, date, knowledge, tpl }) {
    const lines = ['type: ' + (tpl?.type || 'note')];
    if (date) lines.push('date: ' + date);
    if (knowledge) lines.push('knowledge: true');
    (tpl?.extra || []).forEach((l) => lines.push(l));
    return '---\n' + lines.join('\n') + '\n---\n\n' + fill(tpl?.body || '# {{title}}\n\n', title, date);
  }

  // ---------- window ----------
  let state = { tab: 'today', list: [], busy: false };
  function ensureDom() {
    let ov = $('mmeNewNote');
    if (ov) return ov;
    ov = document.createElement('div');
    ov.id = 'mmeNewNote';
    ov.className = 'mmeNN';
    ov.hidden = true;
    ov.innerHTML =
      '<div class="mmeNNPanel" role="dialog" aria-modal="true" aria-labelledby="mmeNNTitle">' +
      '<div class="mmeNNHead"><span id="mmeNNTitle" class="mmeNNTitle">New note</span>' +
      '<button type="button" class="mmeNNX" data-nn="close" aria-label="Close">×</button></div>' +
      '<div class="mmeNNTabs" role="tablist">' +
      '<button type="button" role="tab" class="mmeNNTab" data-nn-tab="today">Today</button>' +
      '<button type="button" role="tab" class="mmeNNTab" data-nn-tab="named">Named</button></div>' +
      '<div class="mmeNNBody">' +
      '<div class="mmeNNNamed"><label class="mmeNNField"><span>Name</span><input id="mmeNNName" type="text" autocomplete="off" spellcheck="false" placeholder="e.g. Reunião ALIBABA" /></label>' +
      '<div class="mmeNNRow"><label class="mmeNNField mmeNNDate"><span>Date</span><input id="mmeNNDate" type="date" /></label>' +
      '<label class="mmeNNCheck"><input id="mmeNNKnowledge" type="checkbox" /><span>Knowledge</span></label></div></div>' +
      '<label class="mmeNNField"><span>Template</span><select id="mmeNNTemplate"></select></label>' +
      '<p id="mmeNNInfo" class="mmeNNInfo"></p><p id="mmeNNError" class="mmeNNError" role="alert"></p>' +
      '</div>' +
      '<div class="mmeNNFoot"><span class="mmeNNKbd">Enter ↵</span><span class="mmeNNSpacer"></span>' +
      '<button type="button" class="mmeNNBtn" data-nn="close">Cancel</button>' +
      '<button type="button" class="mmeNNBtn is-primary" data-nn="go" id="mmeNNGo">Create</button></div></div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', (e) => {
      if (e.target === ov) return close();
      const t = e.target.closest('[data-nn-tab]');
      if (t) { setTab(t.dataset.nnTab); return; }
      const a = e.target.closest('[data-nn]');
      if (!a) return;
      if (a.dataset.nn === 'close') close();
      else if (a.dataset.nn === 'go') submit();
    });
    ov.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === 'Enter' && !e.isComposing && e.target.tagName !== 'SELECT') {
        const tab = e.target.closest?.('[data-nn-tab]');
        if (e.target.tagName === 'BUTTON' && !tab) return; // Cancel / Create / × click natively
        e.preventDefault();
        if (tab && tab.dataset.nnTab !== state.tab) setTab(tab.dataset.nnTab);
        submit();
      }
    });
    ['mmeNNName', 'mmeNNDate', 'mmeNNTemplate'].forEach((id) => $(id).addEventListener('input', refreshInfo));
    $('mmeNNTemplate').addEventListener('change', refreshInfo);
    return ov;
  }

  function currentTemplate() {
    const id = $('mmeNNTemplate')?.value;
    return state.list.find((t) => t.id === id) || state.list[0] || null;
  }
  function fillSelect() {
    const sel = $('mmeNNTemplate');
    const last = loadLast();
    const want = last[state.tab] || (state.tab === 'today' ? 'capture' : 'empty');
    const b = state.list.filter((t) => !t.workspace), w = state.list.filter((t) => t.workspace);
    sel.innerHTML = b.map((t) => '<option value="' + esc(t.id) + '">' + esc(t.label) + '</option>').join('') +
      (w.length ? '<optgroup label="Your templates (templates/)">' + w.map((t) => '<option value="' + esc(t.id) + '">' + esc(t.label) + '</option>').join('') + '</optgroup>' : '');
    sel.value = state.list.some((t) => t.id === want) ? want : (state.list[0]?.id || '');
  }
  function setTab(tab) {
    state.tab = tab === 'named' ? 'named' : 'today';
    const ov = ensureDom();
    ov.dataset.tab = state.tab;
    ov.querySelectorAll('[data-nn-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.nnTab === state.tab)));
    $('mmeNNError').textContent = '';
    fillSelect();
    refreshInfo();
    setTimeout(() => { (state.tab === 'named' ? $('mmeNNName') : $('mmeNNGo'))?.focus?.(); }, 0);
  }
  function refreshInfo() {
    const info = $('mmeNNInfo'), go = $('mmeNNGo'), sel = $('mmeNNTemplate');
    if (!info) return;
    const ws = wsOpen();
    const tpl = currentTemplate();
    const type = tpl?.type || 'note';
    if (state.tab === 'today') {
      const exists = ws && todayExists();
      sel.disabled = exists;
      go.textContent = exists ? 'Open today' : 'Create today';
      info.textContent = ws
        ? (exists ? `notes/${today()}.md already exists — it opens as it is (the template is not used).` : `notes/${today()}.md · type: ${type}`)
        : `${today()}.md · type: ${type} — no workspace: Save asks where to keep it, and an earlier note for today cannot be found.`;
    } else {
      sel.disabled = false;
      go.textContent = 'Create';
      const name = String($('mmeNNName').value || '').trim();
      const v = name && typeof globalThis.buildNamedNoteFileName === 'function' ? globalThis.buildNamedNoteFileName(name) : null;
      const file = v && v.ok ? v.fileName : (name ? name + '.md' : '<name>.md');
      info.textContent = (ws ? 'notes/' + file : file + ' — Save asks where to keep it') + ' · type: ' + type;
    }
  }

  async function open(tab) {
    closeWelcome();
    const ov = ensureDom();
    globalThis.__mmeNewNoteActive = true;
    state.opener = document.activeElement || null;
    state.list = builtins().concat(await workspaceTemplates());
    const last = loadLast();
    $('mmeNNName').value = '';
    $('mmeNNDate').value = today();
    $('mmeNNKnowledge').checked = false;
    ov.hidden = false;
    setTab(tab || last.tab || 'today');
    log('opened tab=' + state.tab + ' workspace=' + wsOpen() + ' templates=' + state.list.length);
    return true;
  }
  function close() {
    const ov = $('mmeNewNote');
    if (ov) ov.hidden = true;
    globalThis.__mmeNewNoteActive = false;
    try { state.opener?.focus?.(); } catch {}
  }
  function showError(msg) { const el = $('mmeNNError'); if (el) el.textContent = msg; log('rejected: ' + msg); }

  async function submit() {
    if (state.busy) return;
    const tpl = currentTemplate();
    const last = loadLast();
    last.tab = state.tab;
    if (tpl && !$('mmeNNTemplate').disabled) last[state.tab] = tpl.id;
    const render = (title, date) => fill(tpl?.body || '', title, date);
    state.busy = true;
    try {
      if (state.tab === 'today') {
        saveLast(last);
        if (wsOpen()) {
          close();
          await globalThis.openToday?.({ type: tpl?.type || 'note', render: tpl ? render : null });
        } else {
          close();
          globalThis.newDocument?.({ text: composeText({ title: today(), tpl }), fileName: today() + '.md' });
        }
        log('today done workspace=' + wsOpen() + ' template=' + (tpl?.id || '-'));
        return;
      }
      const name = String($('mmeNNName').value || '').trim();
      const v = typeof globalThis.buildNamedNoteFileName === 'function' ? globalThis.buildNamedNoteFileName(name) : { ok: !!name, fileName: name + '.md', title: name, reason: name ? '' : 'empty-name' };
      const MSG = globalThis.MME_NAMED_NOTE_ERRORS || {};
      if (!v.ok && !(v.reason === 'reserved-today-name' && !wsOpen())) { showError(MSG[v.reason] || 'Check the name.'); return; }
      const date = String($('mmeNNDate').value || '').trim();
      const knowledge = $('mmeNNKnowledge').checked;
      saveLast(last);
      if (wsOpen()) {
        const r = await globalThis.createNamedNote?.({ name, date, knowledge, type: tpl?.type || 'note', extra: tpl?.extra, render: tpl ? render : null });
        if (r && r.ok === false) {
          if (r.reason === 'discard-declined' || r.reason === 'report-guard' || r.reason === 'navigation-in-progress') { close(); return; }
          showError(MSG[r.reason] || 'The note could not be created.');
          return;
        }
        close();
      } else {
        close();
        globalThis.newDocument?.({ text: composeText({ title: v.title || name, date, knowledge, tpl }), fileName: v.fileName || name + '.md' });
      }
      log('named done workspace=' + wsOpen() + ' template=' + (tpl?.id || '-'));
    } catch (e) {
      showError('The note could not be created. Nothing was changed.');
      log('failed ' + (e?.message || e));
    } finally {
      state.busy = false;
    }
  }

  // ---------- Quick guide ----------
  const GUIDE = [
    ['Markdown', 'You type plain text with a few marks. # makes a heading.', '# Customer A\n## Meeting 29/12\n- **Price** agreed'],
    ['Map', 'Each heading is a branch. Press Map; click a node to jump to its line.', '## Notes      → branch\n### Pricing  → sub-branch'],
    ['Tasks', 'A list item with a box. #p1 is the most urgent. The Task Board collects them.', '- [ ] Send the quote #p1\n- [x] Book the visit'],
    ['Projects', 'One line. Value and quarter are optional. Save once, then open Projects.', 'Project: Site B [1200000 BRL] [27Q1]'],
    ['Links', 'Two brackets link notes. The other note shows "Linked from".', '[[Customer A]]'],
    ['Report', 'Report in the sidebar: pick a period, tick items, generate. Items link back.', 'Report → Week → Generate'],
  ];
  function ensureGuide() {
    let ov = $('mmeGuide');
    if (ov) return ov;
    ov = document.createElement('div');
    ov.id = 'mmeGuide';
    ov.className = 'mmeNN mmeGuide';
    ov.hidden = true;
    ov.innerHTML =
      '<div class="mmeNNPanel mmeGuidePanel" role="dialog" aria-modal="true" aria-labelledby="mmeGuideTitle">' +
      '<div class="mmeNNHead"><span id="mmeGuideTitle" class="mmeNNTitle">Quick guide</span>' +
      '<button type="button" class="mmeNNX" data-g="close" aria-label="Close">×</button></div>' +
      '<p class="mmeGuideLead">You write in <strong>Markdown</strong>. The app turns the same text into a map, tasks, projects and a report.</p>' +
      '<div class="mmeGuideGrid">' + GUIDE.map(([h, p, c]) =>
        '<section class="mmeGuideCard"><h3>' + esc(h) + '</h3><p>' + esc(p) + '</p><pre>' + esc(c) + '</pre></section>').join('') + '</div>' +
      '<div class="mmeNNFoot"><span class="mmeGuideMore">Everything, with examples: the Playground.</span><span class="mmeNNSpacer"></span>' +
      '<button type="button" class="mmeNNBtn" data-g="close">Close</button>' +
      '<button type="button" class="mmeNNBtn is-primary" data-g="playground">Open Playground</button></div></div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', (e) => {
      if (e.target === ov) return closeGuide();
      const a = e.target.closest('[data-g]');
      if (!a) return;
      closeGuide();
      if (a.dataset.g === 'playground') openPlayground();
    });
    ov.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); closeGuide(); } });
    return ov;
  }
  function openGuide() {
    closeWelcome();
    const ov = ensureGuide();
    ov.hidden = false;
    setTimeout(() => ov.querySelector('[data-g="playground"]')?.focus?.(), 0);
    log('Quick guide opened');
  }
  function closeGuide() { const ov = $('mmeGuide'); if (ov) ov.hidden = true; }

  function openPlayground(opts) {
    const text = globalThis.MME_START?.PLAYGROUND;
    if (!text || typeof globalThis.newDocument !== 'function') { log('Playground unavailable'); return false; }
    globalThis.newDocument({ text, fileName: 'Playground.md', quiet: !!opts?.quiet });
    log('Playground opened');
    return true;
  }

  // Today without the window: last Today template (default Capture).
  async function quickToday() {
    if (!wsOpen()) return open('today');
    const want = loadLast().today || 'capture';
    const list = builtins().concat(await workspaceTemplates());
    const tpl = list.find((t) => t.id === want) || list.find((t) => t.id === 'capture') || null;
    return globalThis.openToday?.({ type: tpl?.type || 'note', render: tpl ? (title, date) => fill(tpl.body, title, date) : null });
  }

  // ---------- shortcuts: Alt+N = New note window, Alt+T = Today ----------
  document.addEventListener('keydown', (e) => {
    if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.code === 'KeyN') { e.preventDefault(); open(); }
    else if (e.code === 'KeyT') {
      e.preventDefault();
      quickToday();
    }
  });

  globalThis.MME_NEWNOTE = Object.freeze({ open, close, submit, openGuide, closeGuide, openPlayground, quickToday, parseTemplateFile, composeText, fill, workspaceTemplates });
  log('ready');
})();
