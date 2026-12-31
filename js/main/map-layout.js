// @ts-nocheck
// Pane registry, editor/HTML scroll sync, map click → source jump, map overlay + style
// H3 — moved verbatim from js/main.js (function declarations only; no top-level code).
// Loaded by js/app/script-loader.js right before js/main.js; all names stay global.

function initViewLayoutRegistry() {
  try {
    const V = globalThis.MME_VIEW_LAYOUT;
    if (!V || typeof V.registerPane !== 'function') return;
    if (V.getPane?.('editor')?.adapter) { V.configure?.(); return; } // idempotent

    V.registerPane({
      id: 'sidebar',
      label: 'Workspace',
      contexts: ['journal'],
      edge: 'left',
      usefulContent: false,
      elementId: 'workspaceSidebar',
      adapter: {
        isAvailable: () => globalThis.currentAppContextId === 'journal',
        isVisible: () =>
          !document.documentElement.classList.contains('journal-sidebar-collapsed'),
        show: () => {
          try {
            if (typeof globalThis.setJournalSidebarCollapsed !== 'function') return false;
            globalThis.setJournalSidebarCollapsed(false);
            return true;
          } catch { return false; }
        },
        hide: () => {
          try {
            if (typeof globalThis.setJournalSidebarCollapsed !== 'function') return false;
            globalThis.setJournalSidebarCollapsed(true);
            return true;
          } catch { return false; }
        },
      },
    });

    V.registerPane({
      id: 'editor',
      label: 'Editor',
      contexts: ['editor', 'journal', 'slides'],
      edge: 'left',
      usefulContent: true,
      elementId: 'editor',
      splitterId: 'splitEditor',
      adapter: {
        isVisible: () => !(globalThis.MME_EDITOR_VISIBILITY?.isEditorHidden?.() ?? false),
        show: () => {
          try { globalThis.MME_EDITOR_VISIBILITY?.showEditor?.(); return true; }
          catch { return false; }
        },
        hide: () => {
          try { globalThis.MME_EDITOR_VISIBILITY?.hideEditor?.(); return true; }
          catch { return false; }
        },
        focus: () => {
          try { globalThis.__cm?.focus?.(); return true; }
          catch { return false; }
        },
        captureLayout: () => {
          try {
            const cm = globalThis.__cm;
            return { scroll: cm ? (cm.doc?.scrollTop ?? cm.getScrollInfo?.().top ?? null) : null };
          } catch { return null; }
        },
        applyLayout: () => {
          try {
            requestAnimationFrame(() => {
              try { globalThis.__cm?.refresh?.(); } catch {}
            });
            return true;
          } catch { return false; }
        },
        restoreLayout: () => {
          try {
            requestAnimationFrame(() => {
              try { globalThis.__cm?.refresh?.(); globalThis.__cm?.focus?.(); } catch {}
            });
            return true;
          } catch { return false; }
        },
      },
    });

    V.registerPane({
      id: 'markmap',
      label: 'Map',
      contexts: ['editor', 'journal', 'slides'],
      edge: 'right',
      usefulContent: true,
      elementId: 'mapPane',
      splitterId: 'splitHtml',
      adapter: {
        isVisible: isMapPaneVisible,
        show: showMapPane,
        hide: hideMapPane,
        captureLayout: () => {
          try { return getCurrentViewState() || null; } catch { return null; }
        },
        applyLayout: ({ baselineLayout }) => {
          try {
            requestAnimationFrame(() => {
              if (baselineLayout) {
                try { applyViewState(baselineLayout, 'markmap fullscreen enter'); } catch {}
              }
            });
            return true;
          } catch { return false; }
        },
        restoreLayout: ({ fullscreenLayout, baselineLayout }) => {
          try {
            const view = fullscreenLayout || baselineLayout;
            requestAnimationFrame(() => {
              if (view) {
                try { applyViewState(view, 'markmap fullscreen exit'); } catch {}
              }
            });
            return true;
          } catch { return false; }
        },
      },
    });

    V.registerPane({
      id: 'html',
      label: 'Preview',
      contexts: ['editor', 'journal', 'slides'],
      edge: 'right',
      usefulContent: true,
      elementId: 'htmlPane',
      splitterId: 'splitHtml',
      adapter: {
        isVisible: () => htmlPane.style.display === 'block',
        show: () => {
          try { showHtmlPreview(); return true; } catch { return false; }
        },
        hide: () => {
          try { return hideHtmlPreview() !== false; } catch { return false; }
        },
        captureLayout: () => {
          try { return { top: htmlPane.scrollTop, left: htmlPane.scrollLeft }; }
          catch { return null; }
        },
        applyLayout: ({ baselineLayout }) => {
          try {
            requestAnimationFrame(() => {
              try {
                if (baselineLayout?.top != null) htmlPane.scrollTop = baselineLayout.top;
                if (baselineLayout?.left != null) htmlPane.scrollLeft = baselineLayout.left;
              } catch {}
            });
            return true;
          } catch { return false; }
        },
        restoreLayout: ({ fullscreenLayout, baselineLayout }) => {
          try {
            const lay = fullscreenLayout || baselineLayout;
            requestAnimationFrame(() => {
              try {
                if (lay?.top != null) htmlPane.scrollTop = lay.top;
                if (lay?.left != null) htmlPane.scrollLeft = lay.left;
              } catch {}
            });
            return true;
          } catch { return false; }
        },
      },
    });

    V.configure?.();
    ensureMapHideButton();
    ensureEditorFullscreenButton();
    ensureHtmlFullscreenButton();
    try {
      const presetIds = (V.getAvailablePresets?.() || []).map((p) => p.id).join(', ');
      log(`Pane registry initialized (S2) — S4A presets available: ${presetIds || 'none'}`);
    } catch {
      try { log('Pane registry initialized (S2)'); } catch {}
    }
  } catch (e) {
    try { log(`❌ pane registry init failed: ${e?.message || e}`); } catch {}
  }
}

function _onEditorScroll() {
  if (_scrollSyncBusy) return;
  // UI-A4: js/ui/doc-sync.js owns scroll sync when CodeMirror is running (the textarea fallback keeps this path)
  if (globalThis.MME_DOC_SYNC?.active && globalThis.MME_EDITOR_DISPLAY) return;
  syncHtmlScrollToEditor('editor scroll');
}

function attachEditorScrollSync() {
  // Prefer CodeMirror scroller if present
  const cmScroller = document.querySelector('#cmHost .cm-scroller');

  // If CodeMirror loaded, attach to it
  if (cmScroller) {
    if (_scrollSyncEl === cmScroller) return; // already attached
    if (_scrollSyncEl) _scrollSyncEl.removeEventListener('scroll', _onEditorScroll);
    _scrollSyncEl = cmScroller;
    _scrollSyncEl.addEventListener('scroll', _onEditorScroll, { passive: true });
    log('ScrollSync: attached to CodeMirror scroller');
    return;
  }

  // If CodeMirror failed, attach to textarea fallback
  if (document.body.classList.contains('cmFailed')) {
    if (_scrollSyncEl === md) return;
    if (_scrollSyncEl) _scrollSyncEl.removeEventListener('scroll', _onEditorScroll);
    _scrollSyncEl = md;
    _scrollSyncEl.addEventListener('scroll', _onEditorScroll, { passive: true });
    log('ScrollSync: attached to textarea (cmFailed)');
    return;
  }

  // Otherwise: CodeMirror not ready yet → retry soon
  setTimeout(attachEditorScrollSync, 200);
}

function _getEditorScrollEl() {
  return document.querySelector('#cmHost .cm-scroller') || md;
}

function _getScrollRatio(el) {
  const max = el.scrollHeight - el.clientHeight;
  return max > 0 ? el.scrollTop / max : 0;
}

function _setScrollRatio(el, ratio) {
  const max = el.scrollHeight - el.clientHeight;
  el.scrollTop = max > 0 ? ratio * max : 0;
}

function buildMdHeadingIndex() {
  __mdHeadings = [];

  const lines = String(md.value || '').split(/\n/);
  __mdTotalLines = lines.length;

  const occurrenceByNorm = new Map();
  let inFence = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] || '';

    // Avoid indexing headings inside fenced code blocks.
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence;
      continue;
    }

    if (inFence) continue;

    const m = line.match(/^(#{1,6})\s+(.*)$/);
    if (!m) continue;

    const raw = stripHeadingPrefix((m[2] || '').trim());
    if (!raw) continue;

    const norm = _normalizeHeadingText(raw);
    if (!norm) continue;

    const occurrence = occurrenceByNorm.get(norm) || 0;
    occurrenceByNorm.set(norm, occurrence + 1);

    __mdHeadings.push({
      norm,
      raw,
      lineNo: i,
      headingIdx: __mdHeadings.length,
      occurrence,
    });
  }
}

function buildHtmlHeadingIndex() {
  __htmlByNorm = new Map();
  __htmlHeadings = [];

  if (htmlPane.style.display !== 'block') return;

  const headings = htmlPane.querySelectorAll('h1,h2,h3,h4,h5,h6');
  const occurrenceByNorm = new Map();

  headings.forEach((h, index) => {
    const norm = _normalizeHeadingText(h.textContent || '');
    if (!norm) return;

    const occurrence = occurrenceByNorm.get(norm) || 0;
    occurrenceByNorm.set(norm, occurrence + 1);

    const item = {
      norm,
      occurrence,
      headingIdx: index,
      top: h.offsetTop || 0,
      el: h,
    };

    __htmlHeadings.push(item);

    if (!__htmlByNorm.has(norm)) {
      __htmlByNorm.set(norm, []);
    }

    __htmlByNorm.get(norm).push(item);
  });
}

function getHtmlHeadingForMdHeading(mdHeading) {
  if (!mdHeading) return null;

  // Best case: same heading order.
  const byIndex = __htmlHeadings[mdHeading.headingIdx];

  if (byIndex && byIndex.norm === mdHeading.norm) {
    return byIndex;
  }

  // Fallback: same text and same occurrence.
  const sameText = __htmlByNorm.get(mdHeading.norm) || [];

  return sameText.find((x) => x.occurrence === mdHeading.occurrence) || sameText[0] || null;
}

function ensureHtmlPaneResizeObserver() {
  try {
    if (htmlPaneResizeObserver) return;
    if (typeof ResizeObserver !== 'function') return;
    htmlPaneResizeObserver = new ResizeObserver(() => {
      if (htmlPane.style.display !== 'block') return;
      buildHtmlHeadingIndex();
      syncHtmlScrollToEditor('htmlPane resized');
    });
    htmlPaneResizeObserver.observe(htmlPane);
  } catch {}
}

function _findMdAnchorPair(lineNo) {
  if (!__mdHeadings.length) return { a: null, b: null };
  let lo = 0,
    hi = __mdHeadings.length - 1,
    idx = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (__mdHeadings[mid].lineNo <= lineNo) {
      idx = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return {
    a: idx >= 0 ? __mdHeadings[idx] : null,
    b: idx >= 0 && idx + 1 < __mdHeadings.length ? __mdHeadings[idx + 1] : null,
  };
}

function _getApproxEditorLineFromScroll() {
  try {
    if (typeof window.__cmGetTopLine === 'function') return window.__cmGetTopLine();
  } catch {}
  const ed = _getEditorScrollEl();
  const max = ed.scrollHeight - ed.clientHeight;
  if (max <= 0 || __mdTotalLines <= 1) return 0;
  const r = ed.scrollTop / max;
  return Math.max(0, Math.min(__mdTotalLines - 1, Math.round(r * (__mdTotalLines - 1))));
}

function syncHtmlScrollToEditor(reason = 'sync') {
  if (htmlPane.style.display !== 'block') return;
  // UI-A4: line-based sync. Falls through to the heading/proportion code below only when
  // the new module is missing or has no source-line map for this render.
  try {
    if (globalThis.MME_DOC_SYNC?.active && htmlPane.getAttribute('data-src-map') && htmlPane.getAttribute('data-src-map') !== 'none') {
      if (globalThis.MME_DOC_SYNC.syncAll('editor', reason)) return;
    }
  } catch {}

  const ed = _getEditorScrollEl();
  if (!ed) return;

  _scrollSyncBusy = true;

  try {
    // Important for large files:
    // rebuild indexes instead of relying on possibly stale indexes.
    buildMdHeadingIndex();
    buildHtmlHeadingIndex();

    if (__mdHeadings.length && __htmlHeadings.length) {
      const curLine = _getApproxEditorLineFromScroll();
      const { a, b } = _findMdAnchorPair(curLine);

      const htmlA = getHtmlHeadingForMdHeading(a);

      if (a && htmlA) {
        let targetTop = htmlA.top;

        if (b && b.lineNo > a.lineNo) {
          const htmlB = getHtmlHeadingForMdHeading(b);

          if (htmlB && htmlB.top >= htmlA.top) {
            let ratio = (curLine - a.lineNo) / (b.lineNo - a.lineNo);

            try {
              if (typeof window.__cmGetAbsYForLine === 'function') {
                const yA = window.__cmGetAbsYForLine(a.lineNo);
                const yB = window.__cmGetAbsYForLine(b.lineNo);
                const yCur = window.__cmGetAbsYForLine(curLine);

                if (yA != null && yB != null && yCur != null && Math.abs(yB - yA) > 1) {
                  ratio = (yCur - yA) / (yB - yA);
                }
              }
            } catch {}

            ratio = Math.max(0, Math.min(1, ratio));
            targetTop = htmlA.top + ratio * (htmlB.top - htmlA.top);
          }
        }

        htmlPane.scrollTop = Math.max(0, targetTop - __HTML_SYNC_OFFSET_PX);

        return;
      }
    }

    // Fallback for documents with no headings.
    const ratio = _getScrollRatio(ed);
    _setScrollRatio(htmlPane, ratio);
  } finally {
    _scrollSyncBusy = false;
  }
}

// Markmap click → Editor jump
function _normalizeHeadingText(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[–—]/g, '-')
    .replace(/[^a-z0-9\s\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function _cleanNodeTextForMatch(text) {
  return String(text || '')
    .replace(/🔗/g, '')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/[*_~]/g, '')
    .replace(/^[-*+]\s+/, '')
    .replace(/^\d+[.)]\s+/, '')
    .replace(/^\[[ xX]\]\s+/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function _getCurrentEditorLine() {
  try {
    if (typeof window.__cmGetCursorLine === 'function') return window.__cmGetCursorLine();
  } catch {}
  try {
    const pos = md.selectionStart || 0;
    return md.value.slice(0, pos).split(/\n/).length - 1;
  } catch {}
  return 0;
}

function _extractHeadingPathsFromMarkdown(markdownText) {
  const out = [];
  const lines = String(markdownText || '').split(/\n/);
  const stack = [];
  const occurrenceByPath = new Map();

  let inFence = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] || '';

    // Ignore headings inside fenced code blocks.
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence;
      continue;
    }

    if (inFence) continue;

    const m = line.match(/^(#{1,6})\s+(.*)$/);
    if (!m) continue;

    const level = m[1].length;

    const raw = stripHeadingPrefix(_cleanNodeTextForMatch((m[2] || '').trim()));

    if (!raw) continue;

    const norm = _normalizeHeadingText(raw);
    if (!norm) continue;

    stack[level - 1] = norm;
    stack.length = level;

    const pathNorms = stack.slice();
    const pathKey = pathNorms.join(' > ');

    const occurrence = occurrenceByPath.get(pathKey) || 0;
    occurrenceByPath.set(pathKey, occurrence + 1);

    out.push({
      lineNo: i,
      raw,
      norm,
      level,
      pathNorms,
      pathKey,
      occurrence,
    });
  }

  return out;
}

function _scoreFuzzy(labelNorm, headingNorm) {
  if (!labelNorm || !headingNorm) return 0;
  if (labelNorm === headingNorm) return 100;
  if (headingNorm.includes(labelNorm) || labelNorm.includes(headingNorm)) return 85;
  const a = labelNorm.split(' ').filter((w) => w.length >= 2);
  const b = headingNorm.split(' ').filter((w) => w.length >= 2);
  if (!a.length || !b.length) return 0;
  const setB = new Set(b);
  let hit = 0;
  for (const w of a) if (setB.has(w)) hit++;
  const ratio = hit / a.length;
  return Math.round(ratio * 70);
}

function _pickClosestByLine(candidates, currentLine) {
  let best = null,
    bestDist = Infinity;
  for (const c of candidates) {
    const d = Math.abs((c.lineNo || 0) - currentLine);
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }
  return best;
}

function _scrollEditorToLine(lineNo, reason = 'jump') {
  try {
    // UI-A4: the map click also brings the Read view / HTML Preview to this heading
    // (the editor may be hidden while Read is shown).
    globalThis.MME_DOC_SYNC?.revealLine?.(lineNo, { source: 'map' });
  } catch {}
  try {
    if (typeof window.__cmScrollToLine === 'function') {
      window.__cmScrollToLine(lineNo);
    } else {
      const lines = md.value.split(/\n/);
      let pos = 0;
      for (let i = 0; i < Math.max(0, Math.min(lineNo, lines.length - 1)); i++)
        pos += lines[i].length + 1;
      md.focus();
      md.selectionStart = md.selectionEnd = pos;
      md.scrollTop = md.scrollHeight * (lineNo / Math.max(1, md.value.split('\n').length - 1));
    }
    log(`MarkmapJump: ${reason} → editor line ${lineNo}`);
    syncHtmlScrollToEditor('markmap jump');
  } catch (e) {
    log(`❌ MarkmapJump failed: ${e?.message || e}`);
  }
}

function _readMarkmapDatumText(datum) {
  try {
    const raw =
      datum?.data?.content ??
      datum?.data?.payload?.text ??
      datum?.data?.text ??
      datum?.content ??
      datum?.text ??
      '';

    if (Array.isArray(raw)) return raw.join(' ');

    return String(raw || '');
  } catch {
    return '';
  }
}

function _getClickedMarkmapNodeEl(ev) {
  let el = ev?.target;

  while (el && el !== mapSvg) {
    if (el.classList && el.classList.contains('markmap-node')) {
      return el;
    }

    el = el.parentNode;
  }

  return null;
}

function _getMarkmapNodePathNorms(nodeEl) {
  const path = [];

  try {
    if (!window.d3 || !nodeEl) return path;

    let datum = window.d3.select(nodeEl).datum();

    while (datum) {
      const raw = _cleanNodeTextForMatch(_readMarkmapDatumText(datum));

      const norm = _normalizeHeadingText(stripHeadingPrefix(raw));

      if (norm) path.push(norm);

      datum = datum.parent || null;
    }

    path.reverse();
  } catch {}

  return path;
}

function _getClickedMarkmapNodeInfo(ev) {
  const nodeEl = _getClickedMarkmapNodeEl(ev);
  if (!nodeEl) return null;

  let datum = null;

  try {
    if (window.d3?.select) datum = window.d3.select(nodeEl).datum();
  } catch {}

  const sourceLine = _findSourceLineInMarkmapDatum(datum);

  const fo = nodeEl.querySelector?.('foreignObject');
  const div = fo?.querySelector?.('div');

  const text = _cleanNodeTextForMatch(div?.textContent || nodeEl.textContent || '');

  const norm = _normalizeHeadingText(stripHeadingPrefix(text));

  const pathNorms = _getMarkmapNodePathNorms(nodeEl);

  return {
    nodeEl,
    text,
    norm,
    pathNorms,
    pathKey: pathNorms.join(' > '),
    sourceLine,
    datum,
  };
}

function _findSourceLineInMarkmapDatum(datum) {
  try {
    const candidates = [
      datum?.data?.payload?.lines,
      datum?.data?.payload?.line,
      datum?.data?.payload?.startLine,
      datum?.data?.payload?.position,
      datum?.data?.payload?.range,
      datum?.data?.lines,
      datum?.data?.line,
      datum?.payload?.lines,
      datum?.payload?.line,
      datum?.payload?.startLine,
      datum?.lines,
      datum?.line,
    ];

    for (const value of candidates) {
      const line = _normalizePossibleSourceLine(value);

      if (typeof line === 'number' && Number.isFinite(line) && line >= 0) {
        return line;
      }
    }
  } catch {}

  return null;
}

function _normalizePossibleSourceLine(value) {
  if (value == null) return null;

  // Common case: payload.lines = [start, end]
  if (Array.isArray(value)) {
    for (const item of value) {
      const line = _normalizePossibleSourceLine(item);
      if (typeof line === 'number') return line;
    }

    return null;
  }

  // Object case: { start: 10 }, { line: 10 }, etc.
  if (typeof value === 'object') {
    const keys = ['start', 'startLine', 'line', 'from', 'offset', 'index'];

    for (const key of keys) {
      const line = _normalizePossibleSourceLine(value[key]);
      if (typeof line === 'number') return line;
    }

    return null;
  }

  if (typeof value === 'number') {
    // Most Markmap/Markdown line references are zero-based.
    return Math.max(0, Math.floor(value));
  }

  if (typeof value === 'string') {
    const n = parseInt(value, 10);
    if (Number.isFinite(n)) return Math.max(0, n);
  }

  return null;
}

function jumpEditorToHeadingFromNodeText(nodeText, nodeInfo = null) {
  const labelNorm = _normalizeHeadingText(stripHeadingPrefix(_cleanNodeTextForMatch(nodeText)));

  if (!labelNorm) return false;

  // 0) Best possible match:
  // use Markmap's own source-line metadata if available.
  if (
    nodeInfo &&
    typeof nodeInfo.sourceLine === 'number' &&
    Number.isFinite(nodeInfo.sourceLine) &&
    nodeInfo.sourceLine >= 0
  ) {
    _scrollEditorToLine(nodeInfo.sourceLine, 'markmap source line match');

    return true;
  }

  const headings = _extractHeadingPathsFromMarkdown(md.value);
  if (!headings.length) return false;

  const curLine = _getCurrentEditorLine();

  // 1) Best match: full Markmap path/context.
  if (nodeInfo?.pathKey) {
    const pathMatches = headings.filter((h) => {
      if (!h.pathKey) return false;

      return (
        h.pathKey === nodeInfo.pathKey ||
        h.pathKey.endsWith(' > ' + nodeInfo.pathKey) ||
        nodeInfo.pathKey.endsWith(' > ' + h.pathKey)
      );
    });

    if (pathMatches.length) {
      const chosen =
        pathMatches.length === 1 ? pathMatches[0] : _pickClosestByLine(pathMatches, curLine);

      _scrollEditorToLine(chosen.lineNo, 'path heading match');

      return true;
    }
  }

  // 2) Exact heading text fallback.
  const exact = headings.filter((h) => h.norm === labelNorm).map((h) => ({ ...h, score: 100 }));

  if (exact.length) {
    const chosen = exact.length === 1 ? exact[0] : _pickClosestByLine(exact, curLine);

    _scrollEditorToLine(chosen.lineNo, 'exact heading match');

    return true;
  }

  // 3) Fuzzy heading fallback.
  const scored = headings
    .map((h) => ({
      ...h,
      score: _scoreFuzzy(labelNorm, h.norm),
    }))
    .filter((h) => h.score >= 45);

  if (!scored.length) return false;

  const maxScore = Math.max(...scored.map((x) => x.score));
  const top = scored.filter((x) => x.score === maxScore);

  const chosen = top.length === 1 ? top[0] : _pickClosestByLine(top, curLine);

  _scrollEditorToLine(chosen.lineNo, `fuzzy heading match score=${chosen.score}`);

  return true;
}

function stripHeadingPrefix(text) {
  return text.replace(/^\d+\)\s*/, '').trim();
}

function _getClickedMarkmapNodeText(ev) {
  let el = ev?.target;
  while (el && el !== mapSvg) {
    if (el.classList && el.classList.contains('markmap-node')) break;
    el = el.parentNode;
  }
  if (!el || el === mapSvg) return null;
  const fo = el.querySelector?.('foreignObject');
  const div = fo?.querySelector?.('div');
  return (div?.textContent || el.textContent || '').trim();
}

function attachMarkmapClickJump() {
  if (_markmapJumpAttached) return;
  if (!mapSvg) return;
  mapSvg.addEventListener('click', (ev) => {
    const nodeEl = ev.target.closest('.markmap-node');

    if (nodeEl) {
      // Remove previous active node
      mapSvg
        .querySelectorAll('.markmap-node.__active')
        .forEach((n) => n.classList.remove('__active'));

      // Mark clicked node as active
      nodeEl.classList.add('__active');
    }

    const nodeInfo = _getClickedMarkmapNodeInfo(ev);
    const t = nodeInfo?.text || _getClickedMarkmapNodeText(ev);

    if (!t) return;

    const ok = jumpEditorToHeadingFromNodeText(t, nodeInfo);

    if (!ok) {
      log(
        `MarkmapJump: no heading match for "${t}"` +
          (nodeInfo?.pathKey ? ` path="${nodeInfo.pathKey}"` : '')
      );
    }
  });
  _markmapJumpAttached = true;
  log('MarkmapJump: attached (node click → editor source line/heading)');
}

function suppressNextBlurRender(ms) {
  window.__suppressBlurRenderUntil = Date.now() + (ms || 900);
}

function toggleLogs() {
  const willShow = logs.style.display !== 'block';
  logs.style.display = willShow ? 'block' : 'none';
  log(`Logs ${willShow ? 'OPEN' : 'CLOSED'}`);
  setShowHideLabel('btnLogs', willShow, 'Logs');
  syncToolbarHeight();
}

function toggleEditor() {
  try {
    if (typeof globalThis.toggleEditor === 'function') {
      globalThis.toggleEditor();
      editorWasVisible = !document.body.classList.contains('editor-hidden');
      return;
    }
    // Fallback if module not loaded.
    editorWasVisible = !(editorEl.style.display === 'none');
    const willShow = editorWasVisible;
    if (!willShow) {
      lastEditorWidth = editorEl.style.width || editorEl.getBoundingClientRect().width + 'px';
      editorEl.style.display = 'none';
      splitEditorEl.style.display = 'none';
      document.body.classList.add('editor-hidden');
      log(`Editor HIDE (saved width=${lastEditorWidth})`);
      syncToolbarHeight();
      return;
    }
    editorEl.style.display = 'block';
    splitEditorEl.style.display = 'block';
    document.body.classList.remove('editor-hidden');
    if (lastEditorWidth) editorEl.style.width = lastEditorWidth;
    log(`Editor SHOW (restored width=${lastEditorWidth || '(default)'})`);
    syncToolbarHeight();
  } catch (e) {
    log(`❌ toggleEditor() failed: ${e?.message || e}`);
  }
}

function walkTree(node, cb, depth = 0) {
  if (!node) return;
  cb(node, depth);
  const kids = node.children || [];
  for (const c of kids) walkTree(c, cb, depth + 1);
}

function getMaxDepth(node) {
  let max = 0;
  walkTree(node, (_n, d) => {
    if (d > max) max = d;
  });
  return max;
}

function inferCurrentExpandLevel(node) {
  const maxDepth = getMaxDepth(node);
  let minFoldDepth = Infinity;
  walkTree(node, (n, depth) => {
    const hasChildren = n.children && n.children.length > 0;
    const f = n?.payload?.fold;
    if (hasChildren && typeof f === 'number' && f > 0) {
      if (depth < minFoldDepth) minFoldDepth = depth;
    }
  });
  if (minFoldDepth === Infinity) return maxDepth + 1;
  return Math.max(1, minFoldDepth + 1);
}

function applyExpandLevelToTree(node, level) {
  walkTree(node, (n, depth) => {
    const hasChildren = n.children && n.children.length > 0;
    if (!hasChildren) return;
    n.payload = n.payload || {};
    if (depth < level - 1) n.payload.fold = 0;
    else n.payload.fold = 1;
  });
}

async function changeGlobalLevel(delta) {
  try {
    if (!mm?.state?.data) {
      log('⚠️ Level change ignored: mindmap not ready yet');
      return;
    }
    const data = mm.state.data;
    const maxDepth = getMaxDepth(data);
    const minLevel = 1;
    const maxLevel = maxDepth + 1;
    if (globalExpandLevel == null) {
      globalExpandLevel = inferCurrentExpandLevel(data);
      log(
        `Level init: inferred globalExpandLevel=${globalExpandLevel} (min=${minLevel}, max=${maxLevel})`
      );
    }
    const next = Math.min(maxLevel, Math.max(minLevel, globalExpandLevel + delta));
    if (next === globalExpandLevel) {
      log(
        `Level change blocked: already at limit (level=${globalExpandLevel}, min=${minLevel}, max=${maxLevel})`
      );
      return;
    }
    globalExpandLevel = next;
    log(`Level change: applying globalExpandLevel=${globalExpandLevel} (delta=${delta})`);
    applyExpandLevelToTree(data, globalExpandLevel);
    const prevView = getCurrentViewState();
    await mm.setData(data, { initialExpandLevel: 999 });
    if (prevView) applyViewState(prevView, 'level change: restore view');
    foldMap = captureFoldMapFromMm();
    const c = countFoldedInTree(mm.state.data);
    foldDbg(
      `level change done: level=${globalExpandLevel} nodes=${c.totalNodes} folded=${c.foldedNodes} zero=${c.explicitZero} undef=${c.undefinedFold}`
    );
  } catch (e) {
    log(`❌ changeGlobalLevel() failed: ${e?.message || e}`);
  }
}

// ================================
// Map Overlay Controls
// ================================
// Global top-toolbar Dark/Light control. Updates the #btnDarkMode icon and
// title to reflect the single application theme state (documentElement.dark),
// which is owned by the theme API in main.js. Never introduces a second theme
// source of truth. Consumed by the initial wiring and by the html.class
// MutationObserver so the icon stays consistent regardless of which control
// toggled the theme (toolbar, map overlay, or any future surface).
function updateGlobalThemeButton() {
  try {
    const btn = document.getElementById('btnDarkMode');
    if (!btn) return;

    const isDark = document.documentElement.classList.contains('dark');
    btn.textContent = isDark ? '☀️' : '🌙';
    btn.title = isDark ? 'Switch to light mode' : 'Switch to dark mode';
  } catch {}
}

function wireMapOverlayControls() {
  try {
    const overlay = document.getElementById('mapOverlayControls');
    const btnUp = document.getElementById('mapBtnLevelUp');
    const btnDown = document.getElementById('mapBtnLevelDown');
    const btnFit = document.getElementById('mapBtnFit');
    const btnExpand = document.getElementById('mapBtnExpandAll');
    const btnCollapse = document.getElementById('mapBtnCollapseAll');

    if (!overlay) {
      try {
        log('Map overlay controls: overlay not found');
      } catch {}
      return;
    }

    // Prevent clicks on overlay from becoming map drag/node-click events.
    ['pointerdown', 'mousedown', 'click', 'dblclick', 'wheel', 'touchstart'].forEach((evt) => {
      overlay.addEventListener(
        evt,
        (e) => {
          e.stopPropagation();
        },
        { passive: evt === 'wheel' || evt === 'touchstart' }
      );
    });

    if (btnUp && !btnUp.__bound) {
      btnUp.addEventListener('click', () => {
        changeGlobalLevel(+1);
      });
      btnUp.__bound = true;
    }

    if (btnDown && !btnDown.__bound) {
      btnDown.addEventListener('click', () => {
        changeGlobalLevel(-1);
      });
      btnDown.__bound = true;
    }

    if (btnFit && !btnFit.__bound) {
      btnFit.addEventListener('click', () => {
        try {
          if (!mm) {
            showToast('Map not ready yet', 'error', 1800);
            return;
          }

          mm.fit();
          showToast('Map fitted ✓', 'ok');
          scheduleViewStateSave('overlay fit');
        } catch (e) {
          log(`❌ overlay fit map failed: ${e?.message || e}`);
        }
      });
      btnFit.__bound = true;
    }

    if (btnExpand && !btnExpand.__bound) {
      btnExpand.addEventListener('click', () => {
        setAllNodesFolded(0);
      });
      btnExpand.__bound = true;
    }

    if (btnCollapse && !btnCollapse.__bound) {
      btnCollapse.addEventListener('click', () => {
        setAllNodesFolded(1);
      });
      btnCollapse.__bound = true;
    }

    try {
      log('Map overlay controls: wired');
    } catch {}
  } catch (e) {
    try {
      log('❌ wireMapOverlayControls failed: ' + (e?.message || e));
    } catch {}
  }
}

// ================================
// Markmap Style Modifier MVP
// ================================
function getThemeVarsForCurrentMode(themeId) {
  const theme = MAP_THEME_PRESETS[themeId] || MAP_THEME_PRESETS.default;

  if (themeId === 'default') {
    const isDark = document.documentElement.classList.contains('dark');
    return isDark ? theme.dark : theme.light;
  }

  return theme.vars || MAP_THEME_PRESETS.default.light;
}

function applyMapStyleCss() {
  try {
    const pane = document.getElementById('mapPane');
    const svg = document.getElementById('mapSvg');
    if (!pane) return;

    const isDefaultTheme = mapStyleState.theme === 'default';
    const link = MAP_LINK_PRESETS[mapStyleState.linkStyle] || MAP_LINK_PRESETS.solid;

    pane.classList.toggle('mme-map-styled', !isDefaultTheme);

    // Link style is independent from color.
    // Markmap handles color; CSS handles dash/width.
    pane.style.setProperty('--mme-mm-link-dash', link.dash);
    pane.style.setProperty('--mme-mm-link-width', link.width);

    if (isDefaultTheme) {
      pane.style.removeProperty('--mme-map-bg');
      pane.style.removeProperty('--mme-mm-text');
      pane.style.removeProperty('--mme-mm-active');

      if (svg) {
        svg.style.removeProperty('background');
      }

      return;
    }

    const vars = getThemeVarsForCurrentMode(mapStyleState.theme);

    pane.style.setProperty('--mme-map-bg', vars.mapBg);
    pane.style.setProperty('--mme-mm-text', vars.text);
    pane.style.setProperty('--mme-mm-active', vars.active);

    if (svg) {
      svg.style.background = vars.mapBg;
    }
  } catch (e) {
    try {
      log('❌ applyMapStyleCss failed: ' + (e?.message || e));
    } catch {}
  }
}

async function applyMapLayoutOptions() {
  try {
    if (!mm) return;

    const opts = getCurrentMapLayoutOptions();
    try {
      log(
        `Map style options: theme=${mapStyleState.theme} color=${opts.color ? 'set' : 'none'} freeze=${opts.colorFreezeLevel ?? '(none)'}`
      );
    } catch {}

    const prevView = typeof getCurrentViewState === 'function' ? getCurrentViewState() : null;

    if (typeof mm.setOptions === 'function') {
      mm.setOptions(opts);
    } else {
      mm.options = {
        ...(mm.options || {}),
        ...opts,
      };
    }

    if (mm.state?.data && typeof mm.setData === 'function') {
      await mm.setData(mm.state.data, { initialExpandLevel: 999 });
    }

    if (prevView && typeof applyViewState === 'function') {
      applyViewState(prevView, 'map style layout: restore view');
    }

    if (typeof scheduleViewStateSave === 'function') {
      scheduleViewStateSave('map style layout');
    }
  } catch (e) {
    try {
      log('❌ applyMapLayoutOptions failed: ' + (e?.message || e));
    } catch {}
  }
}

async function applyMapStyleState({ save = true, layout = true } = {}) {
  applyMapStyleCss();

  if (layout) {
    await applyMapLayoutOptions();
  }

  if (save) {
    saveMapStyleState();
  }

  try {
    renderMapStyleModalChoices();
  } catch {}
}

function resetMapStyleToDefault() {
  mapStyleState = { ...MAP_STYLE_DEFAULT_STATE };
  applyMapStyleState({ save: true, layout: true });
  showToast('Map style reset ✓', 'ok', 2200);
  try {
    log('Map style: reset to default');
  } catch {}
}

function openMapStyleModal() {
  const modal = document.getElementById('mapStyleModal');
  if (!modal) return;

  renderMapStyleModalChoices();
  modal.style.display = 'flex';
}

function closeMapStyleModal() {
  const modal = document.getElementById('mapStyleModal');
  if (!modal) return;

  modal.style.display = 'none';
}

function makeStyleChoice({ group, id, label, sub, selected, swatches }) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'styleChoice' + (selected ? ' __selected' : '');
  btn.dataset.group = group;
  btn.dataset.id = id;

  const title = document.createElement('div');
  title.className = 'styleChoiceTitle';
  title.textContent = label;

  const subtitle = document.createElement('div');
  subtitle.className = 'styleChoiceSub';
  subtitle.textContent = sub || '';

  btn.appendChild(title);
  btn.appendChild(subtitle);

  if (Array.isArray(swatches) && swatches.length) {
    const sw = document.createElement('div');
    sw.className = 'styleSwatches';

    swatches.forEach((color) => {
      const dot = document.createElement('span');
      dot.className = 'styleSwatch';
      dot.style.background = color;
      sw.appendChild(dot);
    });

    btn.appendChild(sw);
  }

  btn.addEventListener('click', async () => {
    if (group === 'theme') {
      mapStyleState.theme = id;

      // Theme now affects native Markmap color options,
      // so we need to reapply options and refresh data.
      await applyMapStyleState({ save: true, layout: true });

      showToast(`Map theme: ${label}`, 'ok', 1600);
    }

    if (group === 'layout') {
      mapStyleState.layout = id;
      await applyMapStyleState({ save: true, layout: true });
      showToast(`Map layout: ${label}`, 'ok', 1600);
    }

    if (group === 'nodeLength') {
      mapStyleState.nodeLength = id;
      await applyMapStyleState({ save: true, layout: true });
      showToast(`Node length: ${label}`, 'ok', 1600);
    }

    if (group === 'linkStyle') {
      mapStyleState.linkStyle = id;
      await applyMapStyleState({ save: true, layout: false });
      showToast(`Link style: ${label}`, 'ok', 1600);
    }

    try {
      log(`Map style: ${group}=${id}`);
    } catch {}
  });

  return btn;
}

function renderMapStyleModalChoices() {
  const themeHost = document.getElementById('mapStyleThemeOptions');
  const layoutHost = document.getElementById('mapStyleLayoutOptions');
  const nodeLengthHost = document.getElementById('mapStyleNodeLengthOptions');
  const linkHost = document.getElementById('mapStyleLinkOptions');

  if (!themeHost || !layoutHost || !nodeLengthHost || !linkHost) {
    try {
      log(
        '❌ Map style modal render failed: missing host(s) ' +
          JSON.stringify({
            themeHost: !!themeHost,
            layoutHost: !!layoutHost,
            nodeLengthHost: !!nodeLengthHost,
            linkHost: !!linkHost,
          })
      );
    } catch {}

    return;
  }

  themeHost.innerHTML = '';
  layoutHost.innerHTML = '';
  nodeLengthHost.innerHTML = '';
  linkHost.innerHTML = '';

  Object.entries(MAP_THEME_PRESETS).forEach(([id, preset]) => {
    themeHost.appendChild(
      makeStyleChoice({
        group: 'theme',
        id,
        label: preset.label,
        sub: preset.sub,
        selected: mapStyleState.theme === id,
        swatches: preset.swatches,
      })
    );
  });

  Object.entries(MAP_LAYOUT_PRESETS).forEach(([id, preset]) => {
    layoutHost.appendChild(
      makeStyleChoice({
        group: 'layout',
        id,
        label: preset.label,
        sub: `${preset.sub} · spacing ${preset.spacingHorizontal}/${preset.spacingVertical}`,
        selected: mapStyleState.layout === id,
      })
    );
  });

  Object.entries(NODE_LENGTH_PRESETS).forEach(([id, preset]) => {
    nodeLengthHost.appendChild(
      makeStyleChoice({
        group: 'nodeLength',
        id,
        label: preset.label,
        sub: `${preset.sub} · max ${preset.maxWidth}px`,
        selected: mapStyleState.nodeLength === id,
      })
    );
  });

  Object.entries(MAP_LINK_PRESETS).forEach(([id, preset]) => {
    linkHost.appendChild(
      makeStyleChoice({
        group: 'linkStyle',
        id,
        label: preset.label,
        sub: preset.sub,
        selected: mapStyleState.linkStyle === id,
      })
    );
  });
}

function wireMapStyleModifier() {
  try {
    const btn = document.getElementById('mapBtnStyle');
    const modal = document.getElementById('mapStyleModal');
    const btnClose = document.getElementById('mapStyleClose');
    const btnReset = document.getElementById('mapStyleReset');
    const btnApply = document.getElementById('mapStyleApply');

    if (btn && !btn.__bound) {
      btn.addEventListener('click', () => {
        openMapStyleModal();
      });
      btn.__bound = true;
    }

    if (btnClose && !btnClose.__bound) {
      btnClose.addEventListener('click', closeMapStyleModal);
      btnClose.__bound = true;
    }

    if (btnReset && !btnReset.__bound) {
      btnReset.addEventListener('click', resetMapStyleToDefault);
      btnReset.__bound = true;
    }

    if (btnApply && !btnApply.__bound) {
      btnApply.addEventListener('click', async () => {
        await applyMapStyleState({ save: true, layout: true });
        showToast('Map style applied ✓', 'ok', 1800);
        closeMapStyleModal();
      });
      btnApply.__bound = true;
    }

    if (modal && !modal.__bound) {
      modal.addEventListener('mousedown', (e) => {
        if (e.target === modal) closeMapStyleModal();
      });

      ['pointerdown', 'mousedown', 'click', 'dblclick', 'wheel', 'touchstart'].forEach((evt) => {
        modal.addEventListener(
          evt,
          (e) => {
            e.stopPropagation();
          },
          { passive: evt === 'wheel' || evt === 'touchstart' }
        );
      });

      modal.__bound = true;
    }

    if (!document.__mapStyleEscapeBound) {
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeMapStyleModal();
      });
      document.__mapStyleEscapeBound = true;
    }

    applyMapStyleState({ save: false, layout: false });

    try {
      log('Map style modifier: wired');
    } catch {}
  } catch (e) {
    try {
      log('❌ wireMapStyleModifier failed: ' + (e?.message || e));
    } catch {}
  }
}
