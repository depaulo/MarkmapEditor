// @ts-nocheck
// UI-A2 / A3 — Map readouts (display only).
//  - "Level N" readout between the − and + buttons of the map controls.
//  - A3: the map node of the heading that holds the editor cursor is outlined.
//    It never pans, zooms or unfolds anything: if that heading is folded away,
//    the nearest visible ancestor is outlined. ⋯ → Highlight map branch turns it off.
(function () {
  'use strict';
  if (globalThis.MME_MAP_BAR) return;
  const KEY = 'mme.mapCursorBranch';
  const CLS = 'mme-cursor-branch';
  const $ = (id) => document.getElementById(id);
  let on = true;
  try { on = localStorage.getItem(KEY) !== '0'; } catch {}

  let follow = null;       // UI-A4: set while the user scrolls Read / Preview; cleared by the cursor
  let applying = false;
  let raf = 0;
  let levelTimer = 0;
  let last = { key: '', el: null };
  let cache = { text: null, heads: [] };

  function currentLevel() {
    try {
      if (typeof mm !== 'undefined' && mm && mm.state && mm.state.data) return inferCurrentExpandLevel(mm.state.data);
    } catch {}
    return null;
  }
  function updateLevel() {
    const el = $('mapLevelLabel');
    if (!el) return;
    const n = currentLevel();
    const text = n ? 'Level ' + n : 'Level';
    if (el.textContent !== text) el.textContent = text;
  }

  function clear() {
    document.querySelectorAll('#mapSvg g.' + CLS).forEach((g) => g.classList.remove(CLS));
    last = { key: '', el: null };
  }

  function cursorLine() {
    try { if (typeof window.__cmGetCursorLine === 'function') return window.__cmGetCursorLine(); } catch {}
    return null;
  }

  function apply() {
    raf = 0;
    applying = true;
    try {
      const svg = $('mapSvg'), pane = $('mapPane');
      if (!on || !svg || !pane || !pane.getClientRects().length) { clear(); return; }
      if (typeof _extractHeadingPathsFromMarkdown !== 'function' || typeof _normalizeHeadingText !== 'function' || typeof stripHeadingPrefix !== 'function' || typeof _cleanNodeTextForMatch !== 'function' || typeof md === 'undefined') { clear(); return; }
      const line = follow != null ? follow : cursorLine();
      if (typeof line !== 'number') { clear(); return; }
      const text = md.value;
      if (text !== cache.text) cache = { text, heads: _extractHeadingPathsFromMarkdown(text) };
      let head = null;
      for (const h of cache.heads) { if (h.lineNo <= line) head = h; else break; }
      if (!head) { clear(); return; }
      const key = head.pathKey + '#' + head.occurrence;
      if (key === last.key && last.el && last.el.isConnected && last.el.classList.contains(CLS)) return;

      const nodes = Array.from(svg.querySelectorAll('g.markmap-node'));
      if (!nodes.length) { clear(); return; }
      // Markmap nodes carry data-path="1.4" (ids of the ancestors, then the node).
      const byPath = new Map(nodes.map((n) => [n.getAttribute('data-path') || '', n]));
      const normOf = (n) => {
        const fo = n.querySelector('foreignObject');
        return _normalizeHeadingText(stripHeadingPrefix(_cleanNodeTextForMatch((fo ? fo.textContent : n.textContent) || '')));
      };
      const keyOf = new Map(nodes.map((n) => {
        const segs = (n.getAttribute('data-path') || '').split('.');
        const parts = [];
        for (let i = 1; i <= segs.length; i++) {
          const a = byPath.get(segs.slice(0, i).join('.'));
          const v = a ? normOf(a) : '';
          if (v) parts.push(v);
        }
        return [n, parts.join(' > ')];
      }));
      const path = head.pathNorms.filter(Boolean);
      let target = null;
      for (let depth = path.length; depth >= 1 && !target; depth--) {
        const want = path.slice(0, depth).join(' > ');
        const hits = nodes.filter((n) => keyOf.get(n) === want);
        if (hits.length) target = depth === path.length ? hits[Math.min(head.occurrence, hits.length - 1)] : hits[0];
      }
      svg.querySelectorAll('g.' + CLS).forEach((g) => { if (g !== target) g.classList.remove(CLS); });
      if (target) target.classList.add(CLS);
      last = { key, el: target };
    } catch (e) {
      try { globalThis.log?.('Map branch highlight skipped: ' + (e?.message || e)); } catch {}
    } finally {
      applying = false;
      if (mo) mo.takeRecords();
    }
  }

  function schedule() { if (!raf) raf = requestAnimationFrame(apply); }

  let mo = null;
  function observe() {
    const svg = $('mapSvg');
    if (!svg || mo) return;
    mo = new MutationObserver(() => {
      if (applying) return;
      schedule();
      clearTimeout(levelTimer);
      levelTimer = setTimeout(updateLevel, 150);
    });
    mo.observe(svg, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  }

  function setEnabled(v) {
    on = !!v;
    try { localStorage.setItem(KEY, on ? '1' : '0'); } catch {}
    if (on) schedule(); else clear();
    return on;
  }

  function init() {
    observe();
    updateLevel();
    schedule();
    const overlay = $('mapOverlayControls');
    if (overlay) overlay.addEventListener('click', () => { clearTimeout(levelTimer); levelTimer = setTimeout(updateLevel, 350); }, true);
    window.addEventListener('resize', schedule);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();

  globalThis.MME_MAP_BAR = {
    cursorChanged() { follow = null; schedule(); },
    followLine(n) { const v = (n == null ? null : Number(n)); if (v === follow) return; follow = v; schedule(); },
    refresh: () => { last = { key: '', el: null }; updateLevel(); apply(); },
    isEnabled: () => on,
    setEnabled,
    toggle: () => setEnabled(!on),
    state() {
      const g = document.querySelector('#mapSvg g.' + CLS);
      return { on, count: document.querySelectorAll('#mapSvg g.' + CLS).length, text: g ? (g.textContent || '').trim() : '', level: ($('mapLevelLabel') || {}).textContent || '' };
    },
  };
})();
