// @ts-nocheck
// UI-A4 — one scroll/position model for the editor, the Read view, the HTML Preview and the map.
//
// A position is a SOURCE LINE (fractional, 0-based). Rendered blocks carry data-src-line
// (render-parse.js: mmeStampSourceLines); the editor reports its top line (cm-display.js).
//   - A visible surface that the user scrolls drives every OTHER visible surface.
//   - Our own scrolling is marked, so it never echoes back (no loops, no jitter).
//   - Scrolling Read / Preview moves the map outline to the section on screen (it never
//     pans, zooms or unfolds the map). Scrolling the editor keeps the outline on the cursor.
//   - Clicking a map node brings the Read / Preview to that heading too.
//   - Read <-> Edit switches keep the same source line (they used to keep the scroll
//     PROPORTION, which drifts when blocks have different heights).
// If a surface has no stamped blocks the sync falls back to heading anchors, then to the
// scroll proportion, exactly like before.
(function () {
  'use strict';
  if (globalThis.MME_DOC_SYNC) return;
  const $ = (id) => document.getElementById(id);
  const MARGIN = 8;          // px between the pane top and the block that matches the top line
  const state = { entries: new Map(), raf: 0, expect: new Map(), leader: null };
  // Whoever the user is scrolling leads for a moment: scroll events the OTHER panes produce as a
  // consequence (the editor re-measures long documents and nudges its own position) must not
  // drive the leader back. Real input on another pane takes the lead at once.
  const LEAD_MS = 450;
  function lead(name) { state.leader = { name, until: Date.now() + LEAD_MS }; }
  function ledByOther(name) { const l = state.leader; return !!(l && l.name !== name && Date.now() < l.until); }
  // A scroll event is OUR echo only if the pane sits exactly where we just put it. A real user scroll
  // (a different position) is never swallowed, even right after one of ours.
  function expectEcho(el) { state.expect.set(el, { top: el.scrollTop, until: Date.now() + 500 }); }
  function isEcho(el) {
    const x = state.expect.get(el);
    if (!x) return false;
    if (Date.now() > x.until) { state.expect.delete(el); return false; }
    if (Math.abs(el.scrollTop - x.top) <= 1.5) { state.expect.delete(el); return true; }
    state.expect.delete(el);
    return false;
  }

  // ---------- surfaces ----------
  const S = {
    editor: {
      el: () => globalThis.MME_EDITOR_DISPLAY?.scrollEl?.() || null,
      visible() {
        // In Read mode the Read view covers the editor, which stays in the DOM: not a surface then.
        try { if (typeof getDocumentMode === 'function' && getDocumentMode() === 'read') return false; } catch {}
        const h = $('cmHost');
        return !!(h && h.getClientRects().length) && !!globalThis.MME_EDITOR_DISPLAY;
      },
      get() { return globalThis.MME_EDITOR_DISPLAY.lineAtTop(); },
      set(line) { globalThis.MME_EDITOR_DISPLAY.scrollTopToLine(line); },
    },
    read: {
      el: () => $('documentReadSurface'),
      visible() { const e = $('documentReadSurface'); return !!(e && !e.hidden && e.getClientRects().length); },
      get() { return renderedGet($('documentReadSurface')); },
      set(line) { return renderedSet($('documentReadSurface'), line); },
    },
    preview: {
      el: () => $('htmlPane'),
      visible() { const e = $('htmlPane'); return !!(e && e.style.display === 'block' && e.getClientRects().length); },
      get() { return renderedGet($('htmlPane')); },
      set(line) { return renderedSet($('htmlPane'), line); },
    },
  };

  // ---------- rendered surfaces: line <-> pixel ----------
  // Piecewise-linear map between source lines and pixel offsets, built from the stamped blocks:
  // pts = [{ line, top }] ascending in both, plus an end point (last line, bottom of content).
  function points(el) {
    const kind = el && el.getAttribute('data-src-map');
    if (!kind || kind === 'none') return null;
    const stamp = kind + '|' + el.scrollHeight + '|' + el.clientWidth + '|' + el.childElementCount;
    const c = state.entries.get(el);
    if (c && c.stamp === stamp) return c.pts;
    const base = el.getBoundingClientRect().top - el.scrollTop;
    const raw = [];
    el.querySelectorAll('[data-src-line]').forEach((n) => {
      raw.push({ line: Number(n.getAttribute('data-src-line')), top: n.getBoundingClientRect().top - base });
    });
    raw.sort((x, y) => x.line - y.line || x.top - y.top);
    const pts = [];
    for (const r of raw) {
      const last = pts[pts.length - 1];
      if (last && last.line === r.line) continue;                 // ul / first li share a line
      pts.push({ line: r.line, top: last ? Math.max(r.top, last.top) : r.top });
    }
    const total = Number(el.getAttribute('data-src-total')) || (pts.length ? pts[pts.length - 1].line + 1 : 0);
    if (pts.length && total > pts[pts.length - 1].line) pts.push({ line: total, top: Math.max(el.scrollHeight - 8, pts[pts.length - 1].top) });
    state.entries.set(el, { stamp, pts });
    return pts.length >= 2 ? pts : null;
  }
  function renderedGet(el) {
    const pts = points(el);
    if (!pts) return null;
    const y = el.scrollTop + MARGIN + 1;          // +1px: sub-pixel tolerance, so a heading sitting exactly at the top counts
    let lo = 0, hi = pts.length - 1, i = 0;
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (pts[mid].top <= y) { i = mid; lo = mid + 1; } else hi = mid - 1; }
    if (i >= pts.length - 1) return pts[pts.length - 1].line;
    const a = pts[i], b = pts[i + 1];
    const f = b.top > a.top ? Math.max(0, Math.min(1, (y - a.top) / (b.top - a.top))) : 0;
    return a.line + f * (b.line - a.line);
  }
  function renderedSet(el, line) {
    const pts = points(el);
    if (!pts) return false;
    let lo = 0, hi = pts.length - 1, i = 0;
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (pts[mid].line <= line) { i = mid; lo = mid + 1; } else hi = mid - 1; }
    let top;
    if (i >= pts.length - 1) top = pts[pts.length - 1].top;
    else { const a = pts[i], b = pts[i + 1]; const f = b.line > a.line ? Math.max(0, Math.min(1, (line - a.line) / (b.line - a.line))) : 0; top = a.top + f * (b.top - a.top); }
    el.scrollTop = Math.max(0, top - MARGIN);
    return true;
  }
  function fallbackProportion(el) { const max = el.scrollHeight - el.clientHeight; return max > 0 ? el.scrollTop / max : 0; }
  function totalLines() { try { return Math.max(1, String(globalThis.md ? globalThis.md.value : '').split('\n').length); } catch { return 1; } }

  // ---------- programmatic scroll marking ----------
  function setSurface(name, line) {
    const s = S[name];
    const el = s.el();
    if (!el) return;
    const before = el.scrollTop;
    const done = s.set(line);
    if (done === false) {                       // no stamped blocks on this surface: proportion fallback
      const max = el.scrollHeight - el.clientHeight;
      el.scrollTop = max > 0 ? Math.max(0, Math.min(1, line / totalLines())) * max : 0;
    }
    const after = el.scrollTop;
    if (Math.abs(after - before) > 0.5) expectEcho(el);
    // The editor only knows the real height of lines it has drawn. After a long jump it
    // re-measures, so correct the position twice (next frame, then once more).
    if (name === 'editor') {
      [16, 90].forEach((ms) => setTimeout(() => {
        try {
          if (Math.abs(S.editor.get() - line) > 0.4) { const b = el.scrollTop; S.editor.set(line); if (Math.abs(el.scrollTop - b) > 0.5) expectEcho(el); }
        } catch {}
      }, ms));
    }
  }
  function lineOf(name) {
    try { const v = S[name].get(); return typeof v === 'number' && Number.isFinite(v) ? v : null; } catch { return null; }
  }
  function visibleNames(except) { return Object.keys(S).filter((n) => n !== except && S[n].visible()); }

  // ---------- user scroll -> other surfaces ----------
  function onScroll(name) {
    const el = S[name].el();
    if (!el || isEcho(el)) return;               // our own scrolling
    if (!S[name].visible()) return;              // e.g. the editor scrolls while the Read view covers it
    if (ledByOther(name)) return;                // a consequence of the user scrolling another pane
    lead(name);
    if (state.raf) return;
    state.raf = requestAnimationFrame(() => {
      state.raf = 0;
      const line = lineOf(name);
      if (line == null) { fallbackSync(name); return; }
      visibleNames(name).forEach((n) => setSurface(n, line));
      followMap(name, line);
    });
  }
  // No stamped blocks on the leading surface: keep the proportion behaviour.
  function fallbackSync(name) {
    const el = S[name].el();
    if (!el) return;
    const r = fallbackProportion(el);
    visibleNames(name).forEach((n) => {
      const t = S[n].el(); if (!t) return;
      const max = t.scrollHeight - t.clientHeight;
      const target = max > 0 ? r * max : 0;
      if (Math.abs(t.scrollTop - target) > 1) { t.scrollTop = target; expectEcho(t); }
    });
  }
  function followMap(name, line) {
    const M = globalThis.MME_MAP_BAR;
    if (!M || typeof M.followLine !== 'function') return;
    M.followLine(name === 'editor' ? null : Math.floor(line + 0.001));
  }

  // ---------- public helpers ----------
  // Bring every visible surface (and the editor) to a source line. Used by map clicks.
  function revealLine(line, opts) {
    const l = Math.max(0, Number(line) || 0);
    visibleNames(opts && opts.except).forEach((n) => { if (n !== 'editor') setSurface(n, l); });
    if (!(opts && opts.keepEditor)) { /* the editor jump is done by the caller (cursor + center) */ }
    const M = globalThis.MME_MAP_BAR; if (M && M.followLine) M.followLine(null);
  }
  // Read <-> Edit: capture before a surface is hidden, apply after the other is shown.
  function capture(name) { return lineOf(name); }
  function apply(name, line, tries) {
    if (line == null) return false;
    const s = S[name];
    const el = s.el();
    if (!el || !s.visible()) { if ((tries || 0) < 8) setTimeout(() => apply(name, line, (tries || 0) + 1), 40); return false; }
    setSurface(name, line);
    // layout may still be settling (fonts, images): re-apply once
    setTimeout(() => { if (s.visible()) setSurface(name, line); }, 120);
    return true;
  }
  function syncAll(from, reason) {
    const line = lineOf(from);
    if (line == null) return false;
    visibleNames(from).forEach((n) => setSurface(n, line));
    return true;
  }

  // ---------- wiring ----------
  const wired = new WeakSet();
  function wire() {
    Object.keys(S).forEach((name) => {
      const el = S[name].el();
      if (!el || wired.has(el)) return;
      wired.add(el);
      el.addEventListener('scroll', () => onScroll(name), { passive: true });
      ['wheel', 'pointerdown', 'touchstart', 'keydown'].forEach((ev) => el.addEventListener(ev, () => lead(name), { passive: true, capture: true }));
    });
  }
  function boot() {
    wire();
    // the editor scroller appears after CodeMirror loads; the Read surface on first use
    const t = setInterval(() => { wire(); if (wired.has(S.editor.el() || {}) && wired.has(S.preview.el() || {})) clearInterval(t); }, 400);
    setTimeout(() => clearInterval(t), 60000);
    window.addEventListener('cm-ready', wire);
    if (typeof ResizeObserver === 'function') {
      const ro = new ResizeObserver(() => { state.entries.clear(); });
      ['htmlPane', 'documentReadSurface'].forEach((id) => { const e = $(id); if (e) ro.observe(e); });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true }); else boot();

  globalThis.MME_DOC_SYNC = {
    active: true,
    wire, revealLine, capture, apply, syncAll,
    invalidate: (el) => { if (el) state.entries.delete(el); else state.entries.clear(); },
    lineOf, visible: () => Object.keys(S).filter((n) => S[n].visible()),
    // test helpers
    surfaceSet: (n, l) => setSurface(n, l),
    mapKind: (id) => { const e = $(id); return e ? e.getAttribute('data-src-map') : null; },
  };
})();
