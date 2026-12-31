// @ts-nocheck
// UI-A1 — editor display (0.9.13). DISPLAY ONLY: nothing here changes the file.
//  1. Front matter folded to one line  "▸ meeting · 2026-12-29"  (click to open).
//  2. Headings bigger/bold, Markdown marks (#, -, [ ], #p1, Project:) muted.
//  8. Automatic notes (<!-- mme-task: … --> / <!-- mme-project: … -->) shown as a
//     "⋯" chip; the cursor line shows the raw text; ⋯ menu "Show automatic notes".
import { StateField, StateEffect } from 'codemirror/state/dist/index.js';
import { EditorView, Decoration, WidgetType } from 'codemirror/view/dist/index.js';
import { openSearchPanel, closeSearchPanel, searchPanelOpen } from 'codemirror/search/dist/index.js';

const K_AUTO = 'mme.showAutoNotes';
const K_FOLD = 'mme.foldHeader';
function loadPrefs() {
  let a = null, f = null;
  try { a = localStorage.getItem(K_AUTO); f = localStorage.getItem(K_FOLD); } catch {}
  return { showAuto: a === '1', foldHeader: f !== '0' };
}
function savePrefs(p) {
  try { localStorage.setItem(K_AUTO, p.showAuto ? '1' : '0'); localStorage.setItem(K_FOLD, p.foldHeader ? '1' : '0'); } catch {}
}

const setPrefs = StateEffect.define();
const setOpen = StateEffect.define();

const TASK_RE = /\s*<!--\s*mme-task:([^]*?)-->/;
const PROJ_LINE_RE = /^\s*<!--\s*mme-project:([^]*?)-->\s*$/;
const PROJECT_RE = /^(\s*(?:[-*+]\s+)?)(Project:)/;
const HEAD_RE = /^(#{1,6})(\s+)/;
const LIST_RE = /^(\s*)([-*+]|\d+[.)])(\s+)(\[[ xX]\])?/;
const PRI_RE = /(^|\s)(#p([1-3]))\b/g;
const FENCE_RE = /^\s*(```|~~~)/;

function parseFields(raw) {
  const out = [];
  String(raw || '').split(';').forEach((s) => {
    s = s.trim(); if (!s) return;
    const i = s.indexOf('=');
    out.push(i < 0 ? [s, ''] : [s.slice(0, i).trim(), s.slice(i + 1).trim()]);
  });
  return out;
}
function dm(v) { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v || ''); return m ? m[3] + '/' + m[2] : (v || ''); }
function summaryOf(kind, fields) {
  const g = (k) => (fields.find((f) => f[0] === k) || [])[1] || '';
  if (kind === 'task') {
    if (g('completed')) return 'done ' + dm(g('completed'));
    if (g('status')) return g('status');
    if (g('started')) return 'started ' + dm(g('started'));
    if (g('opened')) return 'opened ' + dm(g('opened'));
    return 'notes';
  }
  return [g('stage') || g('status') || g('state'), g('quarter') || g('close') || g('delivery')].filter(Boolean).join(' · ') || 'notes';
}
const LABELS = { status: 'Status', started: 'Started', completed: 'Done', opened: 'Opened', created: 'Created', updated: 'Updated', id: 'Id', stage: 'Stage', due: 'Due' };

let card = null;
function closeCard() { if (card) { card.remove(); card = null; document.removeEventListener('mousedown', onDocDown, true); document.removeEventListener('keydown', onKey, true); } }
function onDocDown(e) { if (card && !card.contains(e.target)) closeCard(); }
function onKey(e) { if (e.key === 'Escape') closeCard(); }
function openCard(view, w, anchor) {
  closeCard();
  card = document.createElement('div');
  card.className = 'mmeAutoCard';
  card.setAttribute('role', 'dialog');
  const h = document.createElement('div'); h.className = 'mmeAutoCardTitle';
  h.textContent = w.kind === 'task' ? 'Task — automatic notes' : 'Project — automatic notes';
  card.appendChild(h);
  const dl = document.createElement('dl');
  parseFields(w.raw).forEach(([k, v]) => {
    const dt = document.createElement('dt'); dt.textContent = LABELS[k] || k;
    const dd = document.createElement('dd'); dd.textContent = v;
    dl.append(dt, dd);
  });
  card.appendChild(dl);
  const row = document.createElement('div'); row.className = 'mmeAutoCardBtns';
  const btn = (label, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.addEventListener('click', () => { closeCard(); fn(); }); row.appendChild(b); };
  const openId = w.kind === 'task' ? 'workspaceTaskBoardBtn' : 'workspaceProjectsOpenButton';
  if (document.getElementById(openId)) btn(w.kind === 'task' ? 'Open in Task Board' : 'Open in Projects', () => {
    const scoped = globalThis.MME_SB_OPEN_SCOPED;
    if (typeof scoped === 'function') scoped(w.kind === 'task' ? 'tasks' : 'projects');
    else document.getElementById(openId)?.click();
  });
  btn('Show raw', () => {
    try {
      const ln = Math.min(Math.max(1, w.line), view.state.doc.lines);
      view.dispatch({ selection: { anchor: view.state.doc.line(ln).from }, scrollIntoView: true });
      view.focus();
    } catch {}
  });
  card.appendChild(row);
  document.body.appendChild(card);
  const r = anchor.getBoundingClientRect();
  const cw = card.offsetWidth || 260;
  card.style.left = Math.max(8, Math.min(window.innerWidth - cw - 8, r.left)) + 'px';
  card.style.top = (r.bottom + 4 + window.scrollY) + 'px';
  setTimeout(() => { document.addEventListener('mousedown', onDocDown, true); document.addEventListener('keydown', onKey, true); }, 0);
}

class AutoChip extends WidgetType {
  constructor(kind, raw, line) { super(); this.kind = kind; this.raw = raw; this.line = line; }
  eq(o) { return o.kind === this.kind && o.raw === this.raw && o.line === this.line; }
  toDOM(view) {
    const s = document.createElement('span');
    s.className = 'cm-mme-auto cm-mme-auto-' + this.kind;
    s.textContent = '⋯ ' + summaryOf(this.kind, parseFields(this.raw));
    s.title = 'Automatic notes — click for details';
    s.setAttribute('role', 'button');
    s.addEventListener('mousedown', (e) => { e.preventDefault(); e.stopPropagation(); });
    s.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); openCard(view, this, s); });
    return s;
  }
  ignoreEvent() { return true; }
}
class HeaderChip extends WidgetType {
  constructor(text, open) { super(); this.text = text; this.open = open; }
  eq(o) { return o.text === this.text && o.open === this.open; }
  toDOM(view) {
    const s = document.createElement('span');
    s.className = 'cm-mme-fm' + (this.open ? ' cm-mme-fm-open' : '');
    s.textContent = (this.open ? '▾ ' : '▸ ') + this.text;
    s.title = this.open ? 'Fold the note header' : 'Show the note header';
    s.setAttribute('role', 'button');
    s.addEventListener('mousedown', (e) => { e.preventDefault(); e.stopPropagation(); });
    s.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); view.dispatch({ effects: setOpen.of(!this.open) }); });
    return s;
  }
  ignoreEvent() { return true; }
}

function headerSummary(doc, end) {
  const kv = {};
  for (let i = 2; i < end; i++) { const m = /^([A-Za-z_][\w-]*)\s*:\s*(.*)$/.exec(doc.line(i).text); if (m) kv[m[1].toLowerCase()] = m[2].trim().replace(/^["']|["']$/g, ''); }
  const parts = [kv.type || 'note'];
  if (kv.date) parts.push(kv.date);
  if (/^true$/i.test(kv.knowledge || '')) parts.push('knowledge');
  return parts.join(' · ');
}

const mark = (cls) => Decoration.mark({ class: cls });
const lineCls = (cls) => Decoration.line({ class: cls });

function build(state, prefs, open) {
  const doc = state.doc;
  const ranges = [], atomic = [];
  const reveal = new Set();
  for (const r of state.selection.ranges) { reveal.add(doc.lineAt(r.head).number); reveal.add(doc.lineAt(r.anchor).number); }
  let fmEnd = 0, fmTo = null, folded = false, chips = 0, hiddenLines = 0;

  if (doc.lines >= 2 && /^---\s*$/.test(doc.line(1).text)) {
    for (let i = 2; i <= Math.min(doc.lines, 80); i++) if (/^(---|\.\.\.)\s*$/.test(doc.line(i).text)) { fmEnd = i; break; }
  }
  if (fmEnd && prefs.foldHeader) {
    const text = headerSummary(doc, fmEnd);
    if (!open) {
      fmTo = doc.line(fmEnd).to;
      const d = Decoration.replace({ widget: new HeaderChip(text, false) }).range(0, fmTo);
      ranges.push(d); atomic.push(d); folded = true;
    } else {
      ranges.push(Decoration.widget({ widget: new HeaderChip(text, true), side: -1 }).range(0));
    }
  }

  let inFence = false;
  for (let i = fmEnd ? fmEnd + 1 : 1; i <= doc.lines; i++) {
    const line = doc.line(i), t = line.text, from = line.from;
    if (FENCE_RE.test(t)) { inFence = !inFence; continue; }
    if (inFence || !t) continue;
    let m = HEAD_RE.exec(t);
    if (m) {
      ranges.push(lineCls('cm-mme-h cm-mme-h' + Math.min(m[1].length, 4)).range(from));
      ranges.push(mark('cm-mme-mark').range(from, from + m[1].length));
    }
    m = LIST_RE.exec(t);
    if (m && !HEAD_RE.test(t)) {
      const a = from + m[1].length;
      ranges.push(mark('cm-mme-mark').range(a, a + m[2].length));
      if (m[4]) { const b = a + m[2].length + m[3].length; ranges.push(mark('cm-mme-box').range(b, b + 3)); }
    }
    m = PROJECT_RE.exec(t);
    if (m) { ranges.push(lineCls('cm-mme-prj').range(from)); const a = from + m[1].length; ranges.push(mark('cm-mme-mark').range(a, a + m[2].length)); }
    PRI_RE.lastIndex = 0;
    let p;
    while ((p = PRI_RE.exec(t))) { const a = from + p.index + p[1].length; ranges.push(mark('cm-mme-pri cm-mme-pri' + p[3]).range(a, a + p[2].length)); }

    if (prefs.showAuto) continue;
    const tm = TASK_RE.exec(t);
    if (tm && !reveal.has(i)) {
      const d = Decoration.replace({ widget: new AutoChip('task', tm[1], i) }).range(from + tm.index, from + tm.index + tm[0].length);
      ranges.push(d); atomic.push(d); chips++;
    }
    const pm = PROJ_LINE_RE.exec(t);
    if (pm) {
      let owner = 0;
      if (i > 1 && PROJECT_RE.test(doc.line(i - 1).text)) owner = i - 1;
      else if (i > 2 && !doc.line(i - 1).text.trim() && PROJECT_RE.test(doc.line(i - 2).text)) owner = i - 2;
      let shown = false;
      for (let k = owner || i; k <= i; k++) if (reveal.has(k)) shown = true;
      if (!shown) {
        const a = owner ? doc.line(owner).to : from;
        const d = Decoration.replace({ widget: new AutoChip('project', pm[1], i) }).range(a, line.to);
        ranges.push(d); atomic.push(d); chips++; if (owner) hiddenLines += i - owner;
      }
    }
  }
  return {
    prefs, open,
    deco: Decoration.set(ranges, true),
    atomic: Decoration.set(atomic, true),
    fmTo, folded, chips, hiddenLines,
  };
}

function fullReplace(tr) {
  let full = false;
  tr.changes.iterChanges((fA, tA) => { if (fA === 0 && tA === tr.startState.doc.length && tA > 0) full = true; });
  return full;
}

const displayField = StateField.define({
  create: (state) => build(state, loadPrefs(), false),
  update(v, tr) {
    let prefs = v.prefs, open = v.open;
    for (const e of tr.effects) {
      if (e.is(setPrefs)) prefs = { ...prefs, ...e.value };
      if (e.is(setOpen)) open = !!e.value;
    }
    if (tr.docChanged && fullReplace(tr)) open = false;
    if (tr.docChanged || tr.selection || prefs !== v.prefs || open !== v.open) return build(tr.state, prefs, open);
    return v;
  },
  provide: (f) => [
    EditorView.decorations.from(f, (v) => v.deco),
    EditorView.atomicRanges.of((view) => view.state.field(f).atomic),
  ],
});

// Keep the caret out of a folded header (typing at its edges would edit '---').
const caretGuard = EditorView.updateListener.of((u) => {
  if (!u.selectionSet && !u.docChanged) return;
  const v = u.state.field(displayField, false);
  if (!v || !v.folded || v.fmTo == null) return;
  const sel = u.state.selection.main;
  if (!sel.empty || sel.head > v.fmTo) return;
  setTimeout(() => {
    try {
      const view = u.view, s = view.state, vv = s.field(displayField, false);
      if (!vv || !vv.folded || vv.fmTo == null) return;
      const m = s.selection.main;
      if (!m.empty || m.head > vv.fmTo) return;
      if (vv.fmTo + 1 <= s.doc.length) view.dispatch({ selection: { anchor: vv.fmTo + 1 } });
      else view.dispatch({ effects: setOpen.of(true) });
    } catch {}
  }, 0);
});

// UI-A3 — tell the map where the cursor is (outline only; never moves the map).
const cursorToMap = EditorView.updateListener.of((u) => {
  if (u.selectionSet || u.docChanged) { try { globalThis.MME_MAP_BAR?.cursorChanged?.(); } catch {} }
});

export function installEditorDisplay(view) {
  view.dispatch({ effects: StateEffect.appendConfig.of([displayField, caretGuard, cursorToMap]) });
  const api = {
    get: () => ({ ...view.state.field(displayField).prefs }),
    set(p) {
      const next = { ...view.state.field(displayField).prefs, ...p };
      savePrefs(next);
      view.dispatch({ effects: setPrefs.of(next) });
      return next;
    },
    toggle(key) { return api.set({ [key]: !view.state.field(displayField).prefs[key] }); },
    state() { const v = view.state.field(displayField); return { folded: v.folded, chips: v.chips, hiddenLines: v.hiddenLines, open: v.open, prefs: { ...v.prefs } }; },
    setCursorLine(n) { const ln = Math.min(Math.max(1, n), view.state.doc.lines); view.dispatch({ selection: { anchor: view.state.doc.line(ln).from } }); },
    cursor() { return view.state.selection.main.head; },
    // UI-A4 — scroll position as a (fractional, 0-based) SOURCE LINE, used by the scroll sync.
    lineAtTop() {
      try {
        const sc = view.scrollDOM;
        const block = view.lineBlockAtHeight(sc.scrollTop - view.documentPadding.top);
        const ln = view.state.doc.lineAt(block.from).number - 1;
        const frac = block.height > 0 ? Math.max(0, Math.min(1, (sc.scrollTop - view.documentPadding.top - block.top) / block.height)) : 0;
        return ln + frac;
      } catch { return 0; }
    },
    scrollTopToLine(line) {
      try {
        const doc = view.state.doc;
        const l = Math.max(0, Math.min(doc.lines - 1, Math.floor(line)));
        const frac = Math.max(0, Math.min(1, line - l));
        const block = view.lineBlockAt(doc.line(l + 1).from);
        const sc = view.scrollDOM;
        sc.scrollTop = Math.max(0, block.top + frac * block.height + view.documentPadding.top);
        return sc.scrollTop;
      } catch { return null; }
    },
    scrollEl() { return view.scrollDOM; },
    searchOpen() { try { return !!searchPanelOpen(view.state); } catch { return false; } },
    toggleSearch() {
      try {
        if (searchPanelOpen(view.state)) { closeSearchPanel(view); view.focus(); }
        else { openSearchPanel(view); }
      } catch (e) { try { window.__cmOpenSearchPanel?.(); } catch {} }
    },
    openHeader(o) { view.dispatch({ effects: setOpen.of(o !== false) }); },
  };
  globalThis.MME_EDITOR_DISPLAY = api;
  return api;
}