// @ts-nocheck
// HTML Preview controls, copy/export (Markdown, SVG, HTML), Pandoc layout transforms
// H3 — moved verbatim from js/main.js (function declarations only; no top-level code).
// Loaded by js/app/script-loader.js right before js/main.js; all names stay global.

// HTML preview local panel buttons
function isHtmlPreviewOpen() {
  const pane = document.getElementById('htmlPane');
  return Boolean(pane && pane.style.display === 'block');
}

function ensureHtmlCloseButton() {
  let close = document.getElementById('btnHtmlClose');
  const viewer = document.getElementById('viewer');

  if (!viewer) {
    log?.('HTML Preview close ensure failed: #viewer missing');
    return null;
  }

  if (close) {
    // H2: index.html places the close button in #viewer (outside #htmlPane).
    return close;
  }

  close = document.createElement('button');
  close.id = 'btnHtmlClose';
  close.type = 'button';
  close.textContent = '\u00d7';
  close.title = 'Close HTML Preview';
  close.setAttribute('aria-label', 'Close HTML Preview');

  // Put close button inside viewer, outside htmlPane.
  viewer.appendChild(close);

  log?.('HTML Preview close button recreated inside viewer');

  return close;
}

function wireHtmlCloseButton() {
  const close = ensureHtmlCloseButton();
  if (!close) return;

  if (close.__htmlCloseBound) return;

  close.addEventListener(
    'click',
    (event) => {
      event.preventDefault();
      event.stopPropagation();

      log?.('HTML Preview close button clicked');

      if (typeof hideHtmlPreview === 'function') {
        hideHtmlPreview();
      } else {
        log?.('HTML Preview close failed: hideHtmlPreview missing');
      }
    },
    true
  );

  close.__htmlCloseBound = true;
  log?.('HTML Preview close button wired');
}

function htmlReopenAllowed() {
  try {
    const V = globalThis.MME_VIEW_LAYOUT;
    const cur = V?.getCurrentPreset?.();
    const id = typeof cur === 'string' ? cur : cur?.id;
    return id === 'review' || id === 'presentation';
  } catch { return false; }
}

function updateHtmlPreviewButtons() {
  const edge = document.getElementById('btnHtmlEdgeOpen');
  const close = ensureHtmlCloseButton();

  const isOpen = isHtmlPreviewOpen();
  const show = htmlReopenAllowed() && !isOpen;

  if (edge) {
    edge.textContent = '\u003c/\u003e';
    edge.setAttribute('aria-label', 'Open HTML Preview');
    edge.setAttribute('title', 'Open HTML Preview');

    edge.hidden = !show;
    edge.style.display = show ? 'inline-flex' : 'none';
    edge.setAttribute('aria-hidden', show ? 'false' : 'true');
  }

  if (close) {
    close.textContent = '\u00d7';
    close.setAttribute('aria-label', 'Close HTML Preview');
    close.setAttribute('title', 'Close HTML Preview');

    close.hidden = !isOpen;
    close.style.display = isOpen ? 'inline-flex' : 'none';
    close.setAttribute('aria-hidden', isOpen ? 'false' : 'true');

    // Force enough inline style for diagnostics.
    if (isOpen) {
      close.style.visibility = 'visible';
      close.style.opacity = '1';
      close.style.pointerEvents = 'auto';
    }
  }

  if (typeof setHtmlPreviewOpenClass === 'function') {
    setHtmlPreviewOpenClass(isOpen);
  }

  log?.(
    `HTML Preview controls updated open=${isOpen} edge=${Boolean(edge)} close=${Boolean(close)} closeHidden=${close ? close.hidden : '(missing)'} closeDisplay=${close ? close.style.display || '(css)' : '(missing)'}`
  );
}

function ensureHtmlOverlayControls() {
  let overlay = document.getElementById('htmlOverlayControls');

  const viewer = document.getElementById('viewer');

  if (overlay) {
    // H2: index.html places the overlay in #viewer (outside #htmlPane).
    return overlay;
  }

  if (!viewer) {
    log?.('HTML Preview overlay ensure failed: #viewer missing');
    return null;
  }

  overlay = document.createElement('div');
  overlay.id = 'htmlOverlayControls';
  overlay.hidden = true;

  overlay.innerHTML = `
    <button
      id="htmlBtnCopyText"
      type="button"
      title="Copy rendered text"
      aria-label="Copy rendered text"
    >
      📋<span class="htmlIconBadge" aria-hidden="true">Aa</span>
    </button>

    <button
      id="htmlBtnCopyHtml"
      type="button"
      title="Copy HTML"
      aria-label="Copy HTML"
    >
      📋<span class="htmlIconBadge" aria-hidden="true">&lt;/&gt;</span>
    </button>

    <button
      id="htmlBtnExport"
      type="button"
      title="Export HTML"
      aria-label="Export HTML"
    >
      ⬇️
    </button>

    <button
      id="htmlBtnTop"
      type="button"
      title="Scroll HTML preview to top"
      aria-label="Scroll HTML preview to top"
    >
      ⤒
    </button>
  `;

  viewer.appendChild(overlay);
  log?.('HTML Preview overlay recreated inside viewer');

  // Re-wire newly created buttons
  if (typeof wireHtmlOverlayControls === 'function') {
    wireHtmlOverlayControls();
  }

  return overlay;
}

function setHtmlPreviewOpenClass(isOpen) {
  document.documentElement.classList.toggle('html-preview-open', Boolean(isOpen));

  const overlay = ensureHtmlOverlayControls();
  ensureHtmlFullscreenButton();

  if (overlay) {
    overlay.hidden = !isOpen;
    overlay.style.display = isOpen ? 'flex' : 'none';
  }

  log?.(
    `HTML Preview open class set open=${Boolean(isOpen)} overlay=${Boolean(
      overlay
    )} hidden=${overlay ? overlay.hidden : '(missing)'} display=${
      overlay ? overlay.style.display || '(css)' : '(missing)'
    }`
  );
}

// Bounds the HTML control surface to the live HTML pane rectangle.
// The controls are reparented under #viewer at runtime, so a viewer-relative
// max-width/right would let them cross the splitter into Markmap when the HTML
// pane is narrow (DEFECT 2). We measure the real #htmlPane box and clamp the
// controls to it. Harmless no-op when HTML is hidden.
function constrainHtmlControlsToPane() {
  try {
    const pane = document.getElementById('htmlPane');
    const viewer = document.getElementById('viewer');
    if (!pane || !viewer) return;

    const isOpen = pane.style.display === 'block';
    const items = ['htmlOverlayControls', 'btnHtmlClose'];
    for (const id of items) {
      const el = document.getElementById(id);
      if (!el) continue;
      if (!isOpen) {
        el.style.maxWidth = '';
        el.style.right = '';
        continue;
      }
      const paneRect = pane.getBoundingClientRect();
      const viewerRect = viewer.getBoundingClientRect();
      const rightInset = 14;
      const avail = Math.max(0, paneRect.width - rightInset);
      const rightOffset = Math.max(0, viewerRect.right - (paneRect.right - rightInset));
      el.style.maxWidth = avail + 'px';
      el.style.right = rightOffset + 'px';
    }
  } catch (e) {
    try { log(`constrainHtmlControlsToPane failed: ${e?.message || e}`); } catch {}
  }
}

// UI-B2: `surface` = a surface id ('htmlPane' | 'documentReadSurface'); click handlers call without one.
function mmeSurfaceFromArg(surface) {
  return document.getElementById(typeof surface === 'string' ? surface : 'htmlPane');
}

async function copyHtmlPreviewText(surface) {
  const pane = mmeSurfaceFromArg(surface);

  if (!pane) {
    showToast?.('HTML preview not found', 'error', 1800);
    return;
  }

  // UI-A2: copy the document text, not the chips/cards added for display.
  pane.classList.add('mmeCopying');
  let text;
  try { text = pane.innerText || pane.textContent || ''; } finally { pane.classList.remove('mmeCopying'); }

  try {
    await navigator.clipboard.writeText(text);
    showToast?.('HTML text copied', 'ok', 1400);
    log?.('HTML Preview: rendered text copied');
  } catch (e) {
    showToast?.('Could not copy HTML text', 'error', 2200);
    log?.(`HTML Preview: copy text failed: ${e?.message || e}`);
  }
}

async function copyHtmlPreviewHtml(surface) {
  const pane = mmeSurfaceFromArg(surface);

  if (!pane) {
    showToast?.('HTML preview not found', 'error', 1800);
    return;
  }

  // IMG: copy the original ./assets paths, not the blob: URLs used for display.
  const plain = mmeStripReadDecorations(pane); // UI-A2: without display-only decorations
  const html = (globalThis.MME_IMG ? globalThis.MME_IMG.cleanHtml(plain) : plain.innerHTML) || '';

  try {
    await navigator.clipboard.writeText(html);
    showToast?.('HTML copied', 'ok', 1400);
    log?.('HTML Preview: HTML copied');
  } catch (e) {
    showToast?.('Could not copy HTML', 'error', 2200);
    log?.(`HTML Preview: copy HTML failed: ${e?.message || e}`);
  }
}

function scrollHtmlPreviewToTop() {
  const pane = document.getElementById('htmlPane');

  if (!pane) return;

  pane.scrollTo({
    top: 0,
    behavior: 'smooth',
  });

  log?.('HTML Preview: scrolled to top');
}

function wireHtmlOverlayControls() {
  const btnCopyText = document.getElementById('htmlBtnCopyText');
  const btnCopyHtml = document.getElementById('htmlBtnCopyHtml');
  const btnExport = document.getElementById('htmlBtnExport');
  const btnTop = document.getElementById('htmlBtnTop');

  if (btnCopyText && !btnCopyText.__bound) {
    btnCopyText.addEventListener('click', async (event) => {
      event.preventDefault();
      event.stopPropagation();
      await copyHtmlPreviewText();
    });

    btnCopyText.__bound = true;
  }

  if (btnCopyHtml && !btnCopyHtml.__bound) {
    btnCopyHtml.addEventListener('click', async (event) => {
      event.preventDefault();
      event.stopPropagation();
      await copyHtmlPreviewHtml();
    });

    btnCopyHtml.__bound = true;
  }

  if (btnExport && !btnExport.__bound) {
    btnExport.addEventListener('click', async (event) => {
      event.preventDefault();
      event.stopPropagation();

      if (typeof exportHtmlPreview === 'function') {
        await exportHtmlPreview();
      } else {
        showToast?.('HTML export is not available', 'error', 2200);
        log?.('HTML Preview: exportHtmlPreview missing');
      }
    });

    btnExport.__bound = true;
  }

  if (btnTop && !btnTop.__bound) {
    btnTop.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      scrollHtmlPreviewToTop();
    });

    btnTop.__bound = true;
  }

  log?.('HTML Preview overlay controls wired');

  // ACT 5D.1 — bind heading-link navigation to the persistent HTML Preview
  // surface. Binds once; innerHTML replacement does not remove the listener.
  wireRenderedHeadingAnchors(htmlPane);
}

async function copyMarkdownToClipboard() {
  try {
    await navigator.clipboard.writeText(md.value);
    showToast('Markdown copied ✓', 'ok');
    try {
      log('Editor overlay: markdown copied');
    } catch {}
  } catch (e) {
    showToast('Copy markdown failed', 'error');
    try {
      log('❌ copyMarkdownToClipboard failed: ' + (e?.message || e));
    } catch {}
  }
}

function getCurrentMarkdownText() {
  if (typeof window.__cmGetText === 'function') {
    return window.__cmGetText();
  }

  const mdEl = document.getElementById('md');
  return mdEl?.value || '';
}

function downloadTextFile(text, fileName, mimeType = 'text/markdown;charset=utf-8') {
  const blob = new Blob([text || ''], { type: mimeType });
  const url = URL.createObjectURL(blob);

  const a = document.createElement('a');
  a.href = url;
  a.download = fileName || 'document.md';
  document.body.appendChild(a);
  a.click();
  a.remove();

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 500);
}

function getMarkdownExportFileName(defaultName = 'document.md') {
  const name =
    typeof currentFileName !== 'undefined' && currentFileName ? currentFileName : defaultName;

  return String(name || defaultName).replace(/\.[^.]+$/, '') + '.md';
}

function exportCurrentMarkdownFile(fileName) {
  const text = getCurrentMarkdownText();
  const safeName = fileName || getMarkdownExportFileName('slides.md');
  downloadTextFile(text, safeName, 'text/markdown;charset=utf-8');
}

function exportMarkdownDownload() {
  try {
    const text = getCurrentMarkdownText();
    const fileName = getMarkdownExportFileName('slides.md');
    downloadTextFile(text, fileName, 'text/markdown;charset=utf-8');
    showToast(`Exported ✓ ${fileName}`, 'download', 2600);
    log(`Export Slides Markdown: downloaded ${fileName}`);
  } catch (e) {
    showToast(' ❌ Export failed: ' + e.message, 'error');
  }
}

// ================================
// Editor Overlay Controls
// ================================
function wireEditorOverlayControls() {
  try {
    const overlay = document.getElementById('editorOverlayControls');
    const btnSearch = document.getElementById('editorBtnSearch');
    const btnCopy = document.getElementById('editorBtnCopyMd');

    if (!overlay) {
      try {
        log('Editor overlay controls: overlay not found');
      } catch {}
      return;
    }

    // Prevent overlay clicks from stealing editor interactions more than necessary.
    ['pointerdown', 'mousedown', 'click', 'dblclick', 'touchstart'].forEach((evt) => {
      overlay.addEventListener(
        evt,
        (e) => {
          e.stopPropagation();
        },
        { passive: evt === 'touchstart' }
      );
    });

    if (btnSearch && !btnSearch.__bound) {
      btnSearch.addEventListener('click', () => {
        try {
          if (typeof window.__cmOpenSearchPanel === 'function') {
            window.__cmOpenSearchPanel();
          } else {
            showToast('Search: Ctrl+F | Replace: Ctrl+H', 'ok', 2600);

            if (typeof window.__cmFocus === 'function') {
              window.__cmFocus();
            } else {
              md.focus();
            }
          }
        } catch (e) {
          showToast('Search: Ctrl+F | Replace: Ctrl+H', 'ok', 2600);
        }
      });

      btnSearch.__bound = true;
    }

    if (btnCopy && !btnCopy.__bound) {
      btnCopy.addEventListener('click', copyMarkdownToClipboard);
      btnCopy.__bound = true;
    }

    try {
      log('Editor overlay controls: wired');
    } catch {}
  } catch (e) {
    try {
      log('❌ wireEditorOverlayControls failed: ' + (e?.message || e));
    } catch {}
  }
}

function insertCheckboxFromOverlay(checked) {
  try {
    if (typeof window.__cmApplyCheckboxAtCursor === 'function') {
      window.__cmApplyCheckboxAtCursor(!!checked);
      return;
    }
  } catch (e) {
    try {
      log(`❌ CodeMirror checkbox helper failed: ${e?.message || e}`);
    } catch {}
  }

  // Do not use the hidden textarea while CodeMirror is active.
  // The hidden textarea cursor is not reliable and can point to the end/last line.
  if (!document.body.classList.contains('cmFailed')) {
    try {
      log('Checkbox insert skipped: CodeMirror checkbox helper missing');
    } catch {}
    try {
      showToast('Checkbox helper not ready', 'error', 2400);
    } catch {}
    return;
  }

  // Textarea fallback only when CodeMirror failed.
  try {
    const marker = checked ? '[x]' : '[ ]';
    const el = document.getElementById('md');
    if (!el) return;

    const value = String(el.value || '');
    const start = el.selectionStart ?? value.length;

    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    let lineEnd = value.indexOf('\n', start);
    if (lineEnd < 0) lineEnd = value.length;

    const beforeLine = value.slice(0, lineStart);
    const line = value.slice(lineStart, lineEnd);
    const afterLine = value.slice(lineEnd);

    let newLine;

    if (/^\s*$/.test(line)) {
      const indent = line.match(/^\s*/)?.[0] || '';
      newLine = `${indent}- ${marker} `;
    } else if (/^(\s*)[-*+]\s+\[[ xX]\]\s*/.test(line)) {
      newLine = line.replace(/^(\s*)[-*+]\s+\[[ xX]\]\s*/, `$1- ${marker} `);
    } else if (/^(\s*)[-*+]\s+/.test(line)) {
      newLine = line.replace(/^(\s*)[-*+]\s+/, `$1- ${marker} `);
    } else if (/^(\s*)[-*+]\s*$/.test(line)) {
      const indent = line.match(/^(\s*)/)?.[1] || '';
      newLine = `${indent}- ${marker} `;
    } else if (/^(\s*)\d+[.)]\s+/.test(line)) {
      newLine = line.replace(/^(\s*)\d+[.)]\s+/, `$1- ${marker} `);
    } else {
      const indent = line.match(/^\s*/)?.[0] || '';
      const content = line.slice(indent.length);
      newLine = `${indent}- ${marker} ${content}`;
    }

    const nextValue = beforeLine + newLine + afterLine;
    el.value = nextValue;

    const newCursor = lineStart + newLine.length;
    el.selectionStart = el.selectionEnd = newCursor;

    el.dispatchEvent(new Event('input', { bubbles: true }));
  } catch (e) {
    try {
      log(`❌ Checkbox textarea fallback failed: ${e?.message || e}`);
    } catch {}
  }
}

// ================================
// Export: Mindmap SVG + HTML Preview
// ================================

function __exportSafeBaseName(name) {
  try {
    return (
      String(name || 'markmap')
        .replace(/\.(md|markdown|txt)$/i, '')
        .replace(/[\\/:*?"<>|]+/g, '-')
        .replace(/\s+/g, ' ')
        .trim() || 'markmap'
    );
  } catch {
    return 'markmap';
  }
}

function __downloadBlob(textOrBlob, filename, type = 'text/plain;charset=utf-8') {
  try {
    const blob = textOrBlob instanceof Blob ? textOrBlob : new Blob([textOrBlob], { type });

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');

    a.href = url;
    a.download = filename;

    document.body.appendChild(a);
    a.click();
    a.remove();

    URL.revokeObjectURL(url);
    return true;
  } catch (e) {
    try {
      log('❌ downloadBlob failed: ' + (e?.message || e));
    } catch {}
    return false;
  }
}

function __copyComputedStylesToSvgClone(sourceRoot, cloneRoot) {
  try {
    const importantProps = [
      'fill',
      'stroke',
      'stroke-width',
      'stroke-opacity',
      'fill-opacity',
      'opacity',
      'color',
      'font',
      'font-family',
      'font-size',
      'font-weight',
      'font-style',
      'text-decoration',
      'dominant-baseline',
      'text-anchor',
    ];

    function walk(src, dst) {
      if (!src || !dst || src.nodeType !== 1 || dst.nodeType !== 1) return;

      const cs = window.getComputedStyle(src);
      let styleText = dst.getAttribute('style') || '';

      for (const prop of importantProps) {
        const val = cs.getPropertyValue(prop);
        if (val) styleText += `${prop}:${val};`;
      }

      if (styleText) dst.setAttribute('style', styleText);

      const srcChildren = Array.from(src.children || []);
      const dstChildren = Array.from(dst.children || []);

      for (let i = 0; i < Math.min(srcChildren.length, dstChildren.length); i++) {
        walk(srcChildren[i], dstChildren[i]);
      }
    }

    walk(sourceRoot, cloneRoot);
  } catch (e) {
    try {
      log('⚠️ SVG export: computed style copy failed: ' + (e?.message || e));
    } catch {}
  }
}

function __injectSvgExportStyle(svgEl, isDark) {
  try {
    const style = document.createElementNS('http://www.w3.org/2000/svg', 'style');

    const bg = isDark ? '#1e1e1e' : '#ffffff';
    const text = isDark ? '#d4d4d4' : '#1a1a1a';
    const active = isDark ? '#4fc3f7' : '#1976d2';
    const circleFill = isDark ? '#444444' : '#ffffff';
    const circleStroke = isDark ? '#666666' : '#999999';

    style.textContent = `
      svg {
        background: ${bg};
      }

      .markmap-node text {
        fill: ${text} !important;
        opacity: 1 !important;
      }

      .markmap-node foreignObject,
      .markmap-node foreignObject div {
        color: ${text} !important;
        opacity: 1 !important;
      }

      .markmap-node.__active text {
        fill: ${active} !important;
        font-weight: 700 !important;
      }

      .markmap-node.__active foreignObject div {
        color: ${active} !important;
        font-weight: 700 !important;
      }

      .markmap-node circle {
        fill: ${circleFill};
        stroke: ${circleStroke};
      }

      .markmap-link {
        stroke-opacity: ${isDark ? '0.85' : '0.65'};
        stroke-width: 2px;
      }
    `;

    svgEl.insertBefore(style, svgEl.firstChild);
  } catch (e) {
    try {
      log('⚠️ SVG export: style injection failed: ' + (e?.message || e));
    } catch {}
  }
}

function exportMindmapSvg() {
  try {
    if (!mapSvg) {
      showToast('SVG export error: map SVG not found', 'error', 3200);
      return;
    }

    const rect = mapSvg.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width || mapSvg.clientWidth || 1200));
    const height = Math.max(1, Math.round(rect.height || mapSvg.clientHeight || 800));

    const clone = mapSvg.cloneNode(true);

    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');

    // Fixed viewBox preserves the exported map coordinate system.
    clone.setAttribute('viewBox', `0 0 ${width} ${height}`);

    // Make it fill the browser viewport when opened directly.
    // This reduces the white side area in Chrome/Edge SVG viewer.
    clone.setAttribute('width', '100%');
    clone.setAttribute('height', '100%');
    clone.setAttribute('preserveAspectRatio', 'xMidYMid meet');

    const isDark = document.documentElement.classList.contains('dark');
    const bg = isDark ? '#1e1e1e' : '#ffffff';

    clone.style.background = bg;
    clone.setAttribute('style', `background:${bg};display:block;width:100vw;height:100vh;`);

    // Copy computed styles BEFORE adding extra nodes,
    // otherwise child indexes can shift.
    __copyComputedStylesToSvgClone(mapSvg, clone);

    // Inject explicit SVG-local theme styles.
    // This avoids depending on app CSS like html.dark.
    __injectSvgExportStyle(clone, isDark);

    // Add background rectangle after style copying.
    const bgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bgRect.setAttribute('x', '0');
    bgRect.setAttribute('y', '0');
    bgRect.setAttribute('width', '100%');
    bgRect.setAttribute('height', '100%');
    bgRect.setAttribute('fill', bg);

    // Put bg after <style>, but before visual content.
    const firstNonStyle = Array.from(clone.childNodes).find((n) => n.nodeName !== 'style');
    clone.insertBefore(bgRect, firstNonStyle || clone.firstChild);

    const serializer = new XMLSerializer();
    let svgText = serializer.serializeToString(clone);

    if (!svgText.startsWith('<?xml')) {
      svgText = `<?xml version="1.0" encoding="UTF-8"?>\n${svgText}`;
    }

    const base = __exportSafeBaseName(currentFileName);
    const stamp =
      typeof todayStamp === 'function' ? todayStamp() : new Date().toISOString().slice(0, 10);

    const filename = `${base}_mindmap_${stamp}.svg`;

    const ok = __downloadBlob(svgText, filename, 'image/svg+xml;charset=utf-8');

    if (ok) {
      showToast(`Exported SVG ✓ ${filename}`, 'download', 2600);
      log(`Export SVG: downloaded ${filename}`);
    } else {
      showToast('SVG export failed', 'error', 3200);
    }
  } catch (e) {
    const msg = e?.message || String(e);
    showToast('SVG export error: ' + msg, 'error', 3800);
    try {
      log('❌ exportMindmapSvg failed: ' + msg);
    } catch {}
  }
}

function __escapeHtmlText(s) {
    return globalThis.MME_ESC.html(s);
  }

function __standaloneHtmlCss(isDark) {
  return `
:root {
  --bg: ${isDark ? '#1e1e1e' : '#ffffff'};
  --text: ${isDark ? '#d4d4d4' : '#1a1a1a'};
  --html-bg: ${isDark ? '#252526' : '#fafafa'};
  --html-border: ${isDark ? '#3e3e42' : '#cccccc'};
  --table-border: ${isDark ? '#555555' : '#cfcfcf'};
  --table-head-bg: ${isDark ? '#3a3a3a' : '#f3f3f3'};
  --code-bg: ${isDark ? '#2a2a2a' : '#f4f4f4'};
}

html, body {
  margin: 0;
  padding: 0;
  background: var(--bg);
  color: var(--text);
  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  line-height: 1.5;
}

body {
  padding: 24px;
}

main {
  max-width: 1100px;
  margin: 0 auto;
  background: var(--html-bg);
  border: 1px solid var(--html-border);
  border-radius: 12px;
  padding: 24px;
}

h1, h2, h3, h4, h5, h6 {
  line-height: 1.25;
}

a {
  color: ${isDark ? '#4fc3f7' : '#1976d2'};
}

table {
  border-collapse: collapse;
  width: 100%;
  margin: 12px 0;
}

th, td {
  border: 1px solid var(--table-border);
  padding: 6px 8px;
  vertical-align: top;
}

thead th {
  background: var(--table-head-bg);
  font-weight: 700;
}

tbody tr:nth-child(even) {
  background: rgba(127, 127, 127, 0.06);
}

img {
  max-width: 100%;
  height: auto;
}

pre {
  overflow: auto;
}

pre.shiki {
  padding: 12px;
  border-radius: 8px;
  border: 1px solid var(--html-border);
}

pre.shiki code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace;
  font-size: 12px;
}

:not(pre) > code {
  background: var(--code-bg);
  color: var(--text);
  padding: 2px 5px;
  border-radius: 4px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace;
  font-size: 0.9em;
}

blockquote {
  border-left: 4px solid ${isDark ? '#555' : '#ddd'};
  margin-left: 0;
  padding-left: 12px;
  opacity: 0.9;
}

.code-block {
  position: relative;
}

.copy-btn {
  position: absolute;
  top: 6px;
  right: 6px;
  font-size: 12px;
  padding: 2px 6px;
  cursor: pointer;
  opacity: 0.75;
}

.copy-btn:hover {
  opacity: 1;
}
`;
}

async function exportHtmlPreview() {
  try {
    const mdEl = document.getElementById('md');
    if (!mdEl) {
      showToast('HTML export error: markdown source not found', 'error', 3200);
      return;
    }

    if (typeof renderHtmlWithShiki !== 'function') {
      showToast('HTML export error: HTML renderer not available', 'error', 3200);
      return;
    }

    const isDark = document.documentElement.classList.contains('dark');
    const title = currentFileName || 'markmap.md';
    const bodyHtml = await renderHtmlWithShiki(mdEl.value, { staticTheme: true });

    const css = __standaloneHtmlCss(isDark);

    const standalone = `<!DOCTYPE html>
<html lang="pt-BR"${isDark ? ' class="dark"' : ''}>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${__escapeHtmlText(title)} - HTML Preview</title>
  <style>
${css}
  </style>
</head>
<body>
  <main>
${bodyHtml}
  </main>

  <script>
  document.addEventListener('click', async function(e) {
    var btn = e.target.closest('.copy-btn');
    if (!btn) return;

    var block = btn.closest('.code-block');
    var codeEl = block && block.querySelector('pre code');
    var code = codeEl ? codeEl.innerText : '';

    try {
      await navigator.clipboard.writeText(code);
      btn.textContent = 'Copied!';
      setTimeout(function(){ btn.textContent = 'Copy'; }, 1200);
    } catch {
      btn.textContent = 'Failed';
      setTimeout(function(){ btn.textContent = 'Copy'; }, 1200);
    }
  });
  <\/script>
</body>
</html>`;

    const base = __exportSafeBaseName(currentFileName);
    const stamp =
      typeof todayStamp === 'function' ? todayStamp() : new Date().toISOString().slice(0, 10);
    const filename = `${base}_preview_${stamp}.html`;

    const ok = __downloadBlob(standalone, filename, 'text/html;charset=utf-8');

    if (ok) {
      showToast(`Exported HTML ✓ ${filename}`, 'download', 2600);
      log(`Export HTML: downloaded ${filename}`);
    } else {
      showToast('HTML export failed', 'error', 3200);
    }
  } catch (e) {
    const msg = e?.message || String(e);
    showToast('HTML export error: ' + msg, 'error', 3800);
    try {
      log('❌ exportHtmlPreview failed: ' + msg);
    } catch {}
  }
}

// =======================================
// LAYOUT ENGINE V1 (Pandoc)
// =======================================

// =======================================
// LAYOUT ENGINE V1 (Pandoc)
// =======================================

function transformLayouts(mdText) {
  const blocks = splitSlidesForPandoc(mdText);
  const output = [];

  let titleMeta = null;

  for (const rawBlock of blocks) {
    const block = rawBlock.trim();
    if (!block) continue;

    const lines = block.split('\n');

    let layout = 'content';
    let startIndex = 0;

    if (lines[0] && lines[0].trim().toLowerCase().startsWith('layout:')) {
      layout = lines[0]
        .replace(/^layout:/i, '')
        .trim()
        .toLowerCase();
      startIndex = 1;
    }

    const content = lines.slice(startIndex).join('\n').trim();

    switch (layout) {
      case 'title':
        if (!titleMeta) {
          titleMeta = transformTitleMetadata(content);
        } else {
          output.push(transformSection(content));
        }
        break;

      case 'twocols':
        output.push(transformTwoCols(content));
        break;

      case 'image-text':
        output.push(transformImageText(content, true));
        break;

      case 'text-image':
        output.push(transformImageText(content, false));
        break;

      case 'image-caption':
        output.push(transformImageCaption(content));
        break;

      case 'agenda':
        output.push(cleanPandocContent(content));
        break;

      case 'kpi':
        output.push(transformKpi(content));
        break;

      case 'bullets-2':
        output.push(transformBulletsTwoCols(content));
        break;

      case 'threecols':
        output.push(transformThreeCols(content));
        break;

      case 'grid2':
        output.push(transformGrid2(content));
        break;

      case 'section':
        output.push(transformSection(content));
        break;

      case 'highlight':
        output.push(transformHighlight(content));
        break;

      case 'big':
        output.push(transformBigNumber(content));
        break;

      case 'table':
      case 'content':
      default:
        output.push(cleanPandocContent(content));
        break;
    }
  }

  const body = output
    .map((s) => s.trim())
    .filter(Boolean)
    .join('\n\n---\n\n');

  if (titleMeta) {
    return titleMeta + '\n\n' + body;
  }

  return body;
}

function splitSlidesForPandoc(mdText) {
  return String(mdText || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split(/\n---\n/g);
}

function cleanPandocContent(content) {
  return String(content || '')
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .trim();
}

function transformTitleMetadata(content) {
  const lines = content
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  let title = '';
  let subtitle = '';
  let author = '';
  let date = '';

  if (lines.length > 0 && lines[0].startsWith('# ')) {
    title = lines[0].replace(/^#\s+/, '').trim();
    subtitle = lines[1] || '';
    author = lines[2] || '';
    date = lines[3] || '';
  } else {
    title = lines[0] || '';
    subtitle = lines[1] || '';
    author = lines[2] || '';
    date = lines[3] || '';
  }

  const meta = ['---', `title: "${escapeYamlString(title)}"`];

  if (subtitle) {
    meta.push(`subtitle: "${escapeYamlString(subtitle)}"`);
  }

  if (author) {
    meta.push(`author: "${escapeYamlString(author)}"`);
  }

  if (date) {
    meta.push(`date: "${escapeYamlString(date)}"`);
  }

  meta.push('---');

  return meta.join('\n');
}

function escapeYamlString(value) {
  return String(value || '')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .trim();
}

function transformTwoCols(content) {
  const lines = content.split('\n');

  let title = '';
  const left = [];
  const right = [];
  let current = 'left';

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (!line) continue;

    if (line.startsWith('# ')) {
      title = line;
      continue;
    }

    if (line.startsWith('## ')) {
      const section = line.toLowerCase();

      if (
        section.includes('right') ||
        section.includes('column 2') ||
        section.includes('col 2') ||
        section.includes('[2]')
      ) {
        current = 'right';
      } else {
        current = 'left';
      }

      continue;
    }

    if (current === 'left') {
      left.push(line);
    } else {
      right.push(line);
    }
  }

  return [
    title,
    '',
    '::: columns',
    '::: column',
    left.join('\n'),
    ':::',
    '',
    '::: column',
    right.join('\n'),
    ':::',
    ':::',
  ]
    .join('\n')
    .trim();
}

function isImageLine(line) {
  const value = String(line || '').trim();

  if (!value) return false;
  if (/^!\[.*\]\(.+\)$/.test(value)) return true;

  return /\.(png|jpe?g|gif|webp|svg|avif)$/i.test(value);
}

function formatPandocImage(line) {
  const value = String(line || '').trim();

  if (!value) return '';
  if (/^!\[.*\]\(.+\)$/.test(value)) return value;

  const alt =
    value
      .split('/')
      .pop()
      .replace(/\.[^.]+$/, '')
      .replace(/[-_]+/g, ' ')
      .trim() || 'image';

  return `![${alt}](${value})`;
}

function transformImageText(content, imageFirst = true) {
  const lines = content.split('\n');

  let title = '';
  const imageLines = [];
  const textLines = [];
  let current = 'text';

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (!line) continue;

    if (line.startsWith('# ')) {
      title = line;
      continue;
    }

    if (line.startsWith('## ')) {
      const section = line.toLowerCase();

      if (
        section.includes('image') ||
        section.includes('visual') ||
        section.includes('figure') ||
        section.includes('chart')
      ) {
        current = 'image';
      } else {
        current = 'text';
      }

      continue;
    }

    if (current === 'image' || isImageLine(line)) {
      imageLines.push(formatPandocImage(line));
    } else {
      textLines.push(line);
    }
  }

  const imageBlock = imageLines.filter(Boolean).join('\n');
  const textBlock = textLines.join('\n');

  const firstBlock = imageFirst ? imageBlock : textBlock;
  const secondBlock = imageFirst ? textBlock : imageBlock;

  return [
    title,
    '',
    '::: columns',
    '::: column',
    firstBlock,
    ':::',
    '',
    '::: column',
    secondBlock,
    ':::',
    ':::',
  ]
    .join('\n')
    .trim();
}

function transformImageCaption(content) {
  const lines = content.split('\n');

  let title = '';
  const captionLines = [];
  let imageLine = '';

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (!line) continue;

    if (line.startsWith('# ')) {
      title = line;
      continue;
    }

    if (isImageLine(line)) {
      imageLine = formatPandocImage(line);
      continue;
    }

    if (!line.startsWith('## ')) {
      captionLines.push(line);
    }
  }

  return [title, '', imageLine, '', captionLines.join('\n')].join('\n').trim();
}

function transformKpi(content) {
  const lines = content
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  let title = '';
  let metric = '';
  const body = [];

  for (const line of lines) {
    if (line.startsWith('# ')) {
      title = line;
      continue;
    }

    if (line.startsWith('## ') && !metric) {
      metric = line.replace(/^##\s+/, '').trim();
      continue;
    }

    if (!line.startsWith('## ')) {
      body.push(line);
    }
  }

  return [title, '', metric ? `# ${metric}` : '', '', body.join('\n')].join('\n').trim();
}

function transformBulletsTwoCols(content) {
  const lines = content.split('\n');

  let title = '';
  const bullets = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (!line) continue;

    if (line.startsWith('# ')) {
      title = line;
      continue;
    }

    if (line.startsWith('- ')) {
      bullets.push(line);
    }
  }

  const mid = Math.ceil(bullets.length / 2);
  const left = bullets.slice(0, mid);
  const right = bullets.slice(mid);

  return [
    title,
    '',
    '::: columns',
    '::: column',
    left.join('\n'),
    ':::',
    '',
    '::: column',
    right.join('\n'),
    ':::',
    ':::',
  ]
    .join('\n')
    .trim();
}

function transformThreeCols(content) {
  const lines = content.split('\n');

  let title = '';
  const cols = [
    { heading: '', body: [] },
    { heading: '', body: [] },
    { heading: '', body: [] },
  ];

  let current = 0;

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (!line) continue;

    if (line.startsWith('# ')) {
      title = line;
      continue;
    }

    if (line.startsWith('## ')) {
      const sectionTitle = line.replace(/^##\s+/, '').trim();
      const section = sectionTitle.toLowerCase();

      if (
        section.includes('column 3') ||
        section.includes('col 3') ||
        section.includes('[3]') ||
        section.includes('right') ||
        section.includes('option c')
      ) {
        current = 2;
      } else if (
        section.includes('column 2') ||
        section.includes('col 2') ||
        section.includes('[2]') ||
        section.includes('middle') ||
        section.includes('center') ||
        section.includes('option b')
      ) {
        current = 1;
      } else {
        current = 0;
      }

      cols[current].heading = sectionTitle;
      continue;
    }

    cols[current].body.push(line.replace(/^- /, '').trim());
  }

  const cellHeading = (col) => {
    return col.heading ? `**${escapePandocTableCell(col.heading)}**` : ' ';
  };

  const cellBody = (col) => {
    const body = col.body.map(escapePandocTableCell).join(' — ');

    return body || ' ';
  };

  return [
    title,
    '',
    `| ${cellHeading(cols[0])} | ${cellHeading(cols[1])} | ${cellHeading(cols[2])} |`,
    '|---|---|---|',
    `| ${cellBody(cols[0])} | ${cellBody(cols[1])} | ${cellBody(cols[2])} |`,
  ]
    .join('\n')
    .trim();
}

function transformGrid2(content) {
  const lines = content.split('\n');

  let title = '';
  const blocks = [];
  let currentBlock = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (!line) continue;

    if (line.startsWith('# ')) {
      title = line;
      continue;
    }

    if (line.startsWith('## ')) {
      currentBlock = {
        heading: line.replace(/^##\s+/, '').trim(),
        body: [],
      };
      blocks.push(currentBlock);
      continue;
    }

    if (currentBlock) {
      currentBlock.body.push(line);
    }
  }

  while (blocks.length < 4) {
    blocks.push({ heading: '', body: [] });
  }

  const cell = (block) => {
    const heading = escapePandocTableCell(block.heading || '');
    const body = block.body.map(escapePandocTableCell).join(' ');

    if (heading && body) return `**${heading}** — ${body}`;
    if (heading) return `**${heading}**`;
    if (body) return body;

    return ' ';
  };

  return [
    title,
    '',
    `| ${cell(blocks[0])} | ${cell(blocks[1])} |`,
    '|---|---|',
    `| ${cell(blocks[2])} | ${cell(blocks[3])} |`,
  ]
    .join('\n')
    .trim();
}

function escapePandocTableCell(text) {
  return String(text || '')
    .replace(/\|/g, '\\|')
    .trim();
}

function transformSection(content) {
  return cleanPandocContent(content);
}

function transformHighlight(content) {
  return cleanPandocContent(content);
}

function transformBigNumber(content) {
  return cleanPandocContent(content);
}
