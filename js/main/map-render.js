// @ts-nocheck
// Mindmap render, map style state, view/fold state, assets, HTML Preview show/hide
// H3 — moved verbatim from js/main.js (function declarations only; no top-level code).
// Loaded by js/app/script-loader.js right before js/main.js; all names stay global.

function getMarkmapSafeMarkdown(text) {
  return text
    .split('\n')
    .filter((line) => {
      const t = line.trim();
      if (t.startsWith('layout:')) return false;
      if (t === '---') return false;
      return true;
    })
    .join('\n');
}

function loadMapStyleState() {
  try {
    const raw = localStorage.getItem(MAP_STYLE_STORAGE_KEY);
    if (!raw) return { ...MAP_STYLE_DEFAULT_STATE };

    const parsed = JSON.parse(raw);

    const state = {
      ...MAP_STYLE_DEFAULT_STATE,
      ...parsed,
      version: 1,
    };

    // Migration safety: if a temporary version stored "sunshine",
    // map it back to the restored "sunset" preset.
    if (state.theme === 'sunshine') {
      state.theme = 'sunset';
    }

    if (!MAP_THEME_PRESETS[state.theme]) {
      state.theme = MAP_STYLE_DEFAULT_STATE.theme;
    }

    if (!MAP_LAYOUT_PRESETS[state.layout]) {
      state.layout = MAP_STYLE_DEFAULT_STATE.layout;
    }

    if (!NODE_LENGTH_PRESETS[state.nodeLength]) {
      state.nodeLength = MAP_STYLE_DEFAULT_STATE.nodeLength;
    }

    if (!MAP_LINK_PRESETS[state.linkStyle]) {
      state.linkStyle = MAP_STYLE_DEFAULT_STATE.linkStyle;
    }

    return state;
  } catch {
    return { ...MAP_STYLE_DEFAULT_STATE };
  }
}

function saveMapStyleState() {
  try {
    localStorage.setItem(
      MAP_STYLE_STORAGE_KEY,
      JSON.stringify({
        ...mapStyleState,
        updatedAt: Date.now(),
      })
    );
  } catch {}
}

function getDefaultMarkmapColorPalette() {
  try {
    if (window.d3 && Array.isArray(window.d3.schemeCategory10)) {
      return window.d3.schemeCategory10.slice();
    }
  } catch {}

  return [
    '#1f77b4',
    '#ff7f0e',
    '#2ca02c',
    '#d62728',
    '#9467bd',
    '#8c564b',
    '#e377c2',
    '#7f7f7f',
    '#bcbd22',
    '#17becf',
  ];
}

function getCurrentMapThemeOptions() {
  const theme = MAP_THEME_PRESETS[mapStyleState.theme] || MAP_THEME_PRESETS.default;

  if (mapStyleState.theme === 'default') {
    return {
      color: getDefaultMarkmapColorPalette(),
      colorFreezeLevel: 0,
    };
  }

  return {
    color:
      Array.isArray(theme.colors) && theme.colors.length
        ? theme.colors
        : getDefaultMarkmapColorPalette(),

    colorFreezeLevel: typeof theme.colorFreezeLevel === 'number' ? theme.colorFreezeLevel : 2,
  };
}

function getCurrentMapLayoutOptions() {
  const layout = MAP_LAYOUT_PRESETS[mapStyleState.layout] || MAP_LAYOUT_PRESETS.default;

  const nodeLength = NODE_LENGTH_PRESETS[mapStyleState.nodeLength] || NODE_LENGTH_PRESETS.medium;

  const jsonOptions = {
    initialExpandLevel: 2,

    // Layout controls density/spacing.
    duration: layout.duration,
    spacingHorizontal: layout.spacingHorizontal,
    spacingVertical: layout.spacingVertical,

    // Node length controls wrapping independently.
    maxWidth: nodeLength.maxWidth,

    ...getCurrentMapThemeOptions(),
  };

  try {
    if (window.markmap && typeof window.markmap.deriveOptions === 'function') {
      return window.markmap.deriveOptions(jsonOptions);
    }
  } catch {}

  return jsonOptions;
}

// R-MULTI4: session-aware viewState key with legacy fallback.
function getViewStateKey() {
  try {
    return (
      globalThis.getModeSessionStorageKey?.(undefined, undefined, 'viewState') ||
      'markmap:viewState:v1'
    );
  } catch {
    return 'markmap:viewState:v1';
  }
}

function isValidViewStateNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function normalizeViewState(state) {
  if (!state) return null;

  const k = Number(state.k);
  const x = Number(state.x);
  const y = Number(state.y);

  if (
    !Number.isFinite(k) ||
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    k < VIEW_MIN_K ||
    k > VIEW_MAX_K
  ) {
    return null;
  }

  return { k, x, y };
}

function getSvgElForZoom() {
  try {
    if (mm?.svg && typeof mm.svg.node === 'function') {
      return mm.svg.node();
    }
  } catch {}

  return mapSvg;
}

function getCurrentViewState() {
  try {
    if (!mm || !window.d3?.zoomTransform) return null;

    const svgEl = getSvgElForZoom();
    if (!svgEl) return null;

    const t = window.d3.zoomTransform(svgEl);

    const state = normalizeViewState({
      k: t.k,
      x: t.x,
      y: t.y,
    });

    if (!state) {
      console.warn('Invalid zoomTransform detected:', t);
      try {
        localStorage.removeItem(getViewStateKey());
      } catch {}
      return null;
    }

    return state;
  } catch (e) {
    log(`getCurrentViewState() error: ${e?.message || e}`);
    return null;
  }
}

function applyViewState(state, reason = 'applyViewState') {
  try {
    const safeState = normalizeViewState(state);

    if (!mm || !safeState || !window.d3?.zoomIdentity) {
      console.warn(`${reason}: invalid view state blocked`, state);
      try {
        localStorage.removeItem(getViewStateKey());
      } catch {}
      return;
    }

    const svgEl = getSvgElForZoom();
    if (!svgEl) return;

    const svgSel = mm?.svg && typeof mm.svg.call === 'function' ? mm.svg : window.d3.select(svgEl);

    if (!mm.zoom || !mm.zoom.transform) {
      console.warn(`${reason}: mm.zoom.transform unavailable`);
      return;
    }

    const tr = window.d3.zoomIdentity.translate(safeState.x, safeState.y).scale(safeState.k);

    svgSel.call(mm.zoom.transform, tr);

    log(
      `${reason}: restored zoom/pan k=${safeState.k.toFixed(3)} x=${Math.round(safeState.x)} y=${Math.round(safeState.y)}`
    );
  } catch (e) {
    log(`❌ ${reason} failed: ${e?.message || e}`);
  }
}

function restoreViewStateTwice(state, reason = 'restoreView') {
  try {
    const safeState = normalizeViewState(state);

    if (!safeState) {
      console.warn(`${reason}: invalid restore state blocked`, state);
      try {
        localStorage.removeItem(getViewStateKey());
      } catch {}
      return;
    }

    applyViewState(safeState, reason + ' (immediate)');

    requestAnimationFrame(() => {
      try {
        applyViewState(safeState, reason + ' (raf)');
      } catch {}
    });
  } catch {}
}

function loadViewState() {
  const newKey = getViewStateKey();
  try {
    // 1. Try the new session-aware key first.
    let raw = localStorage.getItem(newKey);

    // 2. Fall back to the legacy key.
    if (!raw) {
      raw = localStorage.getItem(VIEW_STATE_KEY_LEGACY);
    }

    if (!raw) return null;

    const parsed = JSON.parse(raw);
    const safeState = normalizeViewState(parsed);

    if (!safeState) {
      console.warn('Invalid stored view state removed:', parsed);
      try {
        localStorage.removeItem(newKey);
      } catch {}
      return null;
    }

    return safeState;
  } catch {
    try {
      localStorage.removeItem(newKey);
    } catch {}
    try {
      localStorage.removeItem(VIEW_STATE_KEY_LEGACY);
    } catch {}
    return null;
  }
}

function saveViewState(state, reason = 'saveViewState') {
  try {
    if (!state || !isFinite(state.k) || !isFinite(state.x) || !isFinite(state.y)) {
      console.warn('Skipping invalid view state save:', state);
      return;
    }
    const newKey = getViewStateKey();
    localStorage.setItem(newKey, JSON.stringify(state));
    log(`${reason}: saved zoom/pan`);
  } catch (e) {
    log(`${reason} error: ${e?.message || e}`);
  }
}

function setShowHideLabel(btnId, isVisible, name) {
  const btn = document.getElementById(btnId);
  if (!btn) return;

  const verb = isVisible ? 'Hide' : 'Show';

  // ✅ Icon-only button: keep icon, update tooltip only
  if (btn.dataset && btn.dataset.icon) {
    const label = `${verb} ${name}`;
    btn.title = label;
    btn.setAttribute('aria-label', label);
    return;
  }

  // Default behavior (text buttons)
  btn.textContent = `${verb} ${name}`;
}

function syncToolbarHeight() {
  const tb = document.getElementById('toolbar');
  if (!tb) return;
  document.documentElement.style.setProperty('--toolbar-h', tb.offsetHeight + 'px');
}

function scheduleViewStateSave(reason = 'interaction') {
  if (viewSaveTimer) clearTimeout(viewSaveTimer);
  viewSaveTimer = setTimeout(() => {
    viewSaveTimer = null;
    const s = getCurrentViewState();
    if (s) saveViewState(s, `viewState ${reason}`);
  }, 300);
}

function walkWithIndexPath(node, cb, path = '0') {
  if (!node) return;
  cb(node, path);
  const kids = node.children || [];
  for (let i = 0; i < kids.length; i++) {
    walkWithIndexPath(kids[i], cb, `${path}.${i}`);
  }
}

function captureFoldMapFromMm() {
  const map = new Map();
  try {
    const data = mm?.state?.data;
    if (!data) {
      foldDbg('capture: mm.state.data is null/undefined');
      return map;
    }
    walkWithIndexPath(data, (n, key) => {
      const f = typeof n?.payload?.fold === 'number' ? n.payload.fold : 0;
      map.set(key, f);
    });
    const s = summarizeFoldMap(map);
    const st = foldMapStats(map);
    foldDbg(
      `capture: total=${st.total} zero=${st.zero} fold1=${st.f1} fold2=${st.f2} other=${st.other} sample=[${s.sample.join(', ')}]`
    );
  } catch (e) {
    log(`captureFoldMapFromMm() error: ${e?.message || e}`);
  }
  return map;
}

function foldMapStats(map) {
  let zero = 0,
    f1 = 0,
    f2 = 0,
    other = 0;
  for (const v of map.values()) {
    if (v === 0) zero++;
    else if (v === 1) f1++;
    else if (v === 2) f2++;
    else other++;
  }
  return { total: map.size, zero, f1, f2, other };
}

function applyFoldMapToRoot(root, map) {
  try {
    if (!root || !map) {
      foldDbg('apply: root or map missing');
      return;
    }
    const pre = countFoldedInTree(root);
    foldDbg(
      `apply: BEFORE nodes=${pre.totalNodes}, folded=${pre.foldedNodes}, zero=${pre.explicitZero}, undef=${pre.undefinedFold}, incomingMap=${map.size}`
    );
    let applied = 0;
    walkWithIndexPath(root, (n, key) => {
      if (!map.has(key)) return;
      const f = map.get(key);
      n.payload = n.payload || {};
      n.payload.fold = f;
      applied++;
    });
    const post = countFoldedInTree(root);
    foldDbg(
      `apply: AFTER  nodes=${post.totalNodes}, folded=${post.foldedNodes}, zero=${post.explicitZero}, undef=${post.undefinedFold}, applied=${applied}`
    );
  } catch (e) {
    log(`applyFoldMapToRoot() error: ${e?.message || e}`);
  }
}

//fold debug if we notice any problem with it we can change it later
function foldDbg(msg) {
  if (!DEBUG_FOLD) return;
  log(`🧩 FOLD: ${msg}`);
}

function summarizeFoldMap(map) {
  const sample = [];
  let i = 0;
  for (const [k, v] of map.entries()) {
    if (i++ < 10) sample.push(`${k}=${v}`);
    else break;
  }
  return { foldedNodes: map.size, sample };
}

function countFoldedInTree(root) {
  let total = 0;
  let folded = 0;
  let explicitZero = 0;
  let undefinedFold = 0;
  walkWithIndexPath(root, (n) => {
    total++;
    const f = n?.payload?.fold;
    if (typeof f !== 'number') {
      undefinedFold++;
    } else if (f > 0) {
      folded++;
    } else {
      explicitZero++;
    }
  });
  return { totalNodes: total, foldedNodes: folded, explicitZero, undefinedFold };
}

function markmapReady() {
  const ok = !!(window.markmap && window.markmap.Transformer && window.markmap.Markmap);
  if (!ok) log('render(): ⚠️ markmap engine not ready yet (window.markmap missing parts)');
  return ok;
}

// Boot safety: if markmap engine isn't ready yet (slow network / blocked), retry a few times
function __ensureMarkmapBoot() {
  let tries = 0;
  const maxTries = 20; // ~5s
  const tick = () => {
    tries++;
    const ok = !!(window.markmap && window.markmap.Transformer && window.markmap.Markmap);
    if (ok) {
      try {
        globalThis.MME_RENDER?.renderNow?.('boot ensureMarkmapBoot');
      } catch {}
      return;
    }
    if (tries >= maxTries) {
      try {
        setStatus('⚠ markmap engine not loaded (check console / network)');
      } catch {}
      try {
        showToast('Markmap engine not loaded — check console/network', 'error', 5000);
      } catch {}
      return;
    }
    setTimeout(tick, 250);
  };
  setTimeout(tick, 250);
}

function ensureTransformer() {
  if (transformer) return transformer;
  transformer = new window.markmap.Transformer();
  log('Mindmap engine: Transformer created (singleton)');
  return transformer;
}

function normalizeAssetList(x) {
  if (!x) return [];
  return Array.isArray(x) ? x : [x];
}

// Offline dependency diagnostics (0.6.1). markmap's own loaders throw the raw
// non-OK Response for stylesheets and reject with the raw Event for script
// elements, which is otherwise reported only as "[object Response]" /
// "[object Event]". This describes the failure precisely; it never replaces or
// swallows the original error.
function describeAssetFailure(err) {
  try {
    if (typeof Response !== 'undefined' && err instanceof Response) {
      return `Response(status=${err.status} statusText=${err.statusText || ''} type=${err.type || ''} url=${err.url || '(n/a)'})`;
    }
    if (typeof Event !== 'undefined' && err instanceof Event) {
      const target = err.target || null;
      const url = (target && (target.src || target.href)) || '(n/a)';
      const tag = target && target.tagName ? target.tagName : '(n/a)';
      return `Event(type=${err.type || ''} target=${tag} url=${url})`;
    }
    if (err instanceof Error) {
      return `${err.name || 'Error'}: ${err.message || ''}`;
    }
    return `non-Error ${Object.prototype.toString.call(err)}`;
  } catch {
    return 'unavailable';
  }
}

function describeAssetItem(item) {
  try {
    if (typeof item === 'string') return item;
    const data = item && item.data ? item.data : {};
    const url = data.src || data.href || '';
    const type = (item && item.type) || '';
    return `${type}${url ? ':' + url : ''}`;
  } catch {
    return '(unavailable)';
  }
}

function filterNewAssets(items, set) {
  const out = [];
  for (const it of items) {
    const key = typeof it === 'string' ? it : JSON.stringify(it);
    if (!set.has(key)) {
      set.add(key);
      out.push(it);
    }
  }
  return out;
}

// H1b — markmap asks for its feature assets (KaTeX, highlight.js, webfontloader)
// on jsDelivr; serve the local copies in vendor/ instead (same rule as
// scripts/lib/vendor-map.cjs). Unknown hosts are left as they are.
function mmeVendorUrl(url) {
  try {
    const u = new URL(url, document.baseURI);
    if (u.host !== 'cdn.jsdelivr.net' && u.host !== 'deno.land') return url;
    let p = u.pathname;
    if (p.endsWith('/+esm')) p = p.slice(0, -5) + '/_esm.js';
    else if (!/\.(m?js|css|woff2?|ttf|json|wasm)$/i.test(p)) p = p.replace(/\/$/, '') + '/_entry.js';
    return new URL('vendor/' + u.host + p, document.baseURI).href;
  } catch {
    return url;
  }
}
function mmeVendorAsset(item) {
  if (!item || typeof item !== 'object' || !item.data) return item;
  const data = { ...item.data };
  if (typeof data.src === 'string') data.src = mmeVendorUrl(data.src);
  if (typeof data.href === 'string') data.href = mmeVendorUrl(data.href);
  return { ...item, data };
}
globalThis.mmeVendorUrl = mmeVendorUrl;

// H1b fix2 — markmap plugins (KaTeX, highlight.js) add their own <script>/<link>
// tags with jsDelivr addresses. Rewrite those addresses to the vendor/ copy at the
// moment they are set, whatever code sets them. Other addresses are untouched.
(function installVendorShim() {
  try {
    const hook = (proto, prop) => {
      const d = Object.getOwnPropertyDescriptor(proto, prop);
      if (!d || typeof d.set !== 'function' || d.set.__mmeVendor) return;
      const set = function (v) { return d.set.call(this, typeof v === 'string' ? mmeVendorUrl(v) : v); };
      set.__mmeVendor = true;
      Object.defineProperty(proto, prop, { configurable: true, enumerable: d.enumerable, get: d.get, set });
    };
    hook(HTMLScriptElement.prototype, 'src');
    hook(HTMLLinkElement.prototype, 'href');
    const sa = Element.prototype.setAttribute;
    if (!sa.__mmeVendor) {
      const wrapped = function (name, value) {
        const n = String(name).toLowerCase();
        if ((n === 'src' && this instanceof HTMLScriptElement) || (n === 'href' && this instanceof HTMLLinkElement)) value = mmeVendorUrl(String(value));
        return sa.call(this, name, value);
      };
      wrapped.__mmeVendor = true;
      Element.prototype.setAttribute = wrapped;
    }
  } catch (err) {
    try { log('Vendor shim not installed: ' + (err?.message || err)); } catch {}
  }
})();

async function ensureAssets(features, phase = 'render') {
  const { loadCSS, loadJS } = window.markmap;
  const t = ensureTransformer();
  const assets = t.getUsedAssets(features);
  const styles = normalizeAssetList(assets.styles).map(mmeVendorAsset);
  const scripts = normalizeAssetList(assets.scripts).map(mmeVendorAsset);
  const newStyles = filterNewAssets(styles, loadedCss);
  const newScripts = filterNewAssets(scripts, loadedJs);
  if (newStyles.length) {
    log(`Mindmap engine: loading ${newStyles.length} new CSS asset(s)`);
    try {
      await loadCSS(newStyles);
    } catch (assetErr) {
      log(
        `❌ Mindmap engine: CSS asset load failed phase=${phase} count=${newStyles.length} ` +
          `assets=[${newStyles.map(describeAssetItem).join(' | ')}] cause=${describeAssetFailure(assetErr)}`
      );
      throw assetErr;
    }
  } else {
    log('Mindmap engine: CSS assets unchanged');
  }
  if (newScripts.length) {
    log(`Mindmap engine: loading ${newScripts.length} new JS asset(s)`);
    try {
      await loadJS(newScripts, {
        getMarkmap: () => window.markmap,
      });
    } catch (assetErr) {
      log(
        `❌ Mindmap engine: JS asset load failed phase=${phase} count=${newScripts.length} ` +
          `assets=[${newScripts.map(describeAssetItem).join(' | ')}] cause=${describeAssetFailure(assetErr)}`
      );
      throw assetErr;
    }
  } else {
    log('Mindmap engine: JS assets unchanged');
  }
}

async function setAllNodesFolded(foldValue) {
  try {
    if (!mm?.state?.data) return;

    const data = mm.state.data;
    walkTree(data, (n) => {
      if (n.children && n.children.length) {
        n.payload = n.payload || {};
        n.payload.fold = foldValue;
      }
    });

    const prevView = getCurrentViewState();
    await mm.setData(data, { initialExpandLevel: 999 });
    if (prevView) applyViewState(prevView, 'set all nodes folded: restore view');

    foldMap = captureFoldMapFromMm();
  } catch (e) {
    log(`❌ setAllNodesFolded failed: ${e?.message || e}`);
  }
}

async function updateMindmap(source) {
  if (!markmapReady()) return;
  const t = ensureTransformer();
  const { Markmap } = window.markmap;
  const { root, features } = t.transform(md.value);
  log(`${source}: transform() OK`);
  await ensureAssets(features, source);
  if (!mm) {
    log(`${source}: creating Markmap instance (persistent)`);
    mm = Markmap.create(mapSvg, getCurrentMapLayoutOptions(), root);
    mapSvg.addEventListener('click', () => {
      if (!DEBUG_FOLD) return;
      setTimeout(() => {
        const d = mm?.state?.data;
        if (!d) return;
        const c = countFoldedInTree(d);
        foldDbg(
          `click->state: nodes=${c.totalNodes} folded=${c.foldedNodes} zero=${c.explicitZero} undef=${c.undefinedFold}`
        );
      }, 0);
    });
    log(`${source}: Markmap.create() OK`);
    const stored = loadViewState();

    if (forceFitNextRender) {
      requestAnimationFrame(() => {
        try {
          mm.fit();
          hasAutoFitted = true;
          forceFitNextRender = false;
          log(`${source}: forced auto-fit applied`);
        } catch (e) {
          log(`❌ ${source}: forced auto-fit failed: ${e?.message || e}`);
        }
      });
    } else if (stored) {
      applyViewState(stored, `${source}: restore from localStorage`);
    } else if (!hasAutoFitted) {
      requestAnimationFrame(() => {
        try {
          mm.fit();
          hasAutoFitted = true;
          log(`${source}: auto-fit applied`);
        } catch (e) {
          log(`❌ ${source}: auto-fit failed: ${e?.message || e}`);
        }
      });
    }
  } else {
    const preserveFolds =
      source.startsWith('debounced') || source.startsWith('blur') || source.startsWith('hotReload');
    foldDbg(`render source="${source}" preserveFolds=${preserveFolds}`);
    if (preserveFolds) {
      foldMap = captureFoldMapFromMm();
      applyFoldMapToRoot(root, foldMap);
    }
    const prevView = getCurrentViewState();
    log(`${source}: mm.setData() begin`);
    if (preserveFolds) {
      log(`${source}: mm.setData() using initialExpandLevel override (preserveFolds)`);
      await mm.setData(root, { initialExpandLevel: 999 });
    } else {
      await mm.setData(root);
    }
    log(`${source}: mm.setData() OK`);
    if (prevView) applyViewState(prevView, `${source}: restore after setData`);
    if (preserveFolds) {
      const afterData = mm?.state?.data;
      if (afterData) {
        const c = countFoldedInTree(afterData);
        foldDbg(
          `post-setData: nodes=${c.totalNodes} folded=${c.foldedNodes} zero=${c.explicitZero} undef=${c.undefinedFold}`
        );
      } else {
        foldDbg('post-setData: mm.state.data missing');
      }
    }
  }
}

function render(source = 'render()') {
  // ACT 5C source-ready: render() now RETURNS its completion promise so the
  // accepted open path can await the activation sequence (transform, asset
  // load, mm.setData, end) instead of resolving mid-flight. Existing callers
  // ignore the return value — behaviour is unchanged for them.
  return (async () => {
    try {
      log(`${source}: begin`);
      await updateMindmap(source);
      if (htmlPane.style.display === 'block') {
        mmeApplyRendered(htmlPane, await renderHtmlWithShiki(md.value), md.value);
        buildHtmlHeadingIndex();
        log(`${source}: HTML pane updated`);
        syncHtmlScrollToEditor('render html updated');
      }
      log(`${source}: end`);
    } catch (err) {
      log(`❌ ${source} crashed: ${describeAssetFailure(err)}`);
    }
  })();
}

// Canonical HTML Preview visibility path (single source of truth).
// The top-toolbar toggle, the local Close, and the edge restore all converge on
// showHtmlPreview/hideHtmlPreview so pane width, rendered content, controls,
// class and ARIA state never diverge. Edge restore must fully show + render +
// sync controls in one click (DEFECT 3).
function showHtmlPreview() {
  if (!globalThis.MME_WORKSPACE_CAPABILITIES?.canActive?.('htmlPreview')) {
    const activeId = globalThis.MME_WORKSPACE_CAPABILITIES?.getActiveId?.() || 'current workspace';
    log?.(`HTML Preview: blocked in ${activeId}`);
    return Promise.resolve(false);
  }

  // UI-B2: the same document is never shown twice — if Read is on, go back to Edit first.
  const leavingRead = globalThis.MME_DOC_SURFACES?.leaveReadForPreview?.() || null;

  htmlPane.style.display = 'block';
  // Synchronize the HTML controls with the logical state immediately, before
  // the async content render completes. This is the same final-state owner
  // (updateHtmlPreviewButtons) used everywhere else; calling it here hides
  // #btnHtmlEdgeOpen in the same synchronous flow that makes the pane visible,
  // so the Registry refresh/audit that may run during the render no longer
  // observes a stale Open control. The post-render call below remains as the
  // idempotent final sync after content is applied.
  updateHtmlPreviewButtons();
  log('HTML view SHOW');

  return (leavingRead ? leavingRead.catch(() => {}) : Promise.resolve())
    .then(() => renderHtmlWithShiki(md.value))
    .then((html) => {
      // S1: guard against stale async render. If the HTML pane was closed while
      // rendering (e.g. splitter drag-open then quick Close), do not re-apply
      // content, update controls, or flip the toolbar label back as if visible.
      if (htmlPane.style.display !== 'block') {
        log?.('HTML Preview show skipped: pane closed during render');
        return false;
      }
      mmeApplyRendered(htmlPane, html, md.value);
      buildHtmlHeadingIndex();
      log('HTML pane refreshed');
      syncHtmlScrollToEditor('showHtmlPreview show');
      wireHtmlCloseButton();
      updateHtmlPreviewButtons();
      syncToolbarHeight();
      constrainHtmlControlsToPane();
      try { globalThis.MME_VIEW_LAYOUT?.refresh?.(); } catch {}
      return true;
    })
    .catch((err) => {
      log?.(`❌ HTML Preview show failed: ${err?.message || err}`);
      return false;
    });
}

function hideHtmlPreview() {
  if (!globalThis.MME_WORKSPACE_CAPABILITIES?.canActive?.('htmlPreview')) {
    const activeId = globalThis.MME_WORKSPACE_CAPABILITIES?.getActiveId?.() || 'current workspace';
    log?.(`HTML Preview: blocked in ${activeId}`);
    return false;
  }

  // S2: enforce the last-useful-pane rule through the registry. A re-entrant
  // call from the registry adapter proceeds normally (isPaneActing guard).
  if (typeof hideViaRegistry === 'function' && !hideViaRegistry('html')) return true;

  htmlPane.style.display = 'none';
  log('HTML view HIDE');

  mapPane.style.width = '';
  mapPane.style.flex = '1 1 auto';

  wireHtmlCloseButton();
  updateHtmlPreviewButtons();
  syncToolbarHeight();
  constrainHtmlControlsToPane();
  try { globalThis.MME_VIEW_LAYOUT?.refresh?.(); } catch {}
  return true;
}

async function toggleHtml() {
  return isHtmlPreviewOpen() ? hideHtmlPreview() : showHtmlPreview();
}

// ================================
// S2 — Pane Registry integration
// ================================

// Route a hide request through the registry so the last-useful-pane rule is
// enforced once, centrally. Returns true when the caller should proceed with
// the direct owner hide (registry absent, re-entrant call, or fallback), false
// when the registry already performed (or blocked) the hide.
function hideViaRegistry(paneId) {
  try {
    const V = globalThis.MME_VIEW_LAYOUT;
    if (!V || typeof V.hidePane !== 'function' || V.isPaneActing?.()) return true;
    const r = V.hidePane(paneId);
    if (r && r.ok) return false; // registry already delegated to the owner
    if (r && r.reason === 'last-useful-pane') {
      try { showToast('At least one content view must remain open.', 'error', 2200); } catch {}
      return false;
    }
  } catch {}
  return true;
}

function isMapPaneVisible() {
  const pane = document.getElementById('mapPane');
  return !!pane && pane.style.display !== 'none';
}

function hideMapPane() {
  const pane = document.getElementById('mapPane');
  if (!pane || pane.style.display === 'none') return true;
  try {
    const v = getCurrentViewState();
    if (v) _markmapHiddenView = v;
  } catch {}
  pane.style.display = 'none';
  log('Markmap view HIDE');
  return true;
}

function showMapPane() {
  const pane = document.getElementById('mapPane');
  if (!pane) return false;
  const wasHidden = pane.style.display === 'none';
  pane.style.display = 'flex';
  log('Markmap view SHOW');
  if (wasHidden) {
    // Restore the user's pan/zoom after the pane regains layout; the Markmap
    // instance and SVG are never recreated. No unconditional auto-fit that
    // would destroy the current view.
    requestAnimationFrame(() => {
      try {
        const v = _markmapHiddenView || getCurrentViewState();
        if (v && typeof applyViewState === 'function') {
          applyViewState(v, 'markmap restore');
        }
      } catch (e) {
        try { log(`markmap restore view failed: ${e?.message || e}`); } catch {}
      }
      _markmapHiddenView = null;
    });
  }
  return true;
}

function ensureMapHideButton() {
  try {
    const overlay = document.getElementById('mapOverlayControls');
    if (!overlay || document.getElementById('mapBtnHide')) return;
    const btn = document.createElement('button');
    btn.id = 'mapBtnHide';
    btn.type = 'button';
    btn.textContent = 'Hide';
    btn.title = 'Hide Map';
    btn.setAttribute('aria-label', 'Hide Map');
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      hideViaRegistry('markmap');
    });
    overlay.appendChild(btn);
    if (!document.getElementById('mapBtnFullscreen')) {
      const fsBtn = document.createElement('button');
      fsBtn.id = 'mapBtnFullscreen';
      fsBtn.type = 'button';
      fsBtn.textContent = 'Fullscreen';
      fsBtn.title = 'Fullscreen Map';
      fsBtn.setAttribute('aria-label', 'Fullscreen Map');
      fsBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        try { globalThis.MME_VIEW_LAYOUT?.enterFullscreen?.('markmap'); } catch {}
      });
      overlay.appendChild(fsBtn);
    }
  } catch (e) {
    try { log(`map hide button init failed: ${e?.message || e}`); } catch {}
  }
}

function ensureEditorFullscreenButton() {
  try {
    const host = document.getElementById('editorOverlayControls');
    if (!host || document.getElementById('editorBtnFullscreen')) return;
    const btn = document.createElement('button');
    btn.id = 'editorBtnFullscreen';
    btn.type = 'button';
    btn.textContent = '⛶';
    btn.title = 'Fullscreen Editor';
    btn.setAttribute('aria-label', 'Fullscreen Editor');
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      try { globalThis.MME_VIEW_LAYOUT?.enterFullscreen?.('editor'); } catch {}
    });
    host.appendChild(btn);
  } catch (e) {
    try { log(`editor fullscreen button init failed: ${e?.message || e}`); } catch {}
  }
}

function ensureHtmlFullscreenButton() {
  try {
    const overlay = ensureHtmlOverlayControls();
    if (!overlay || document.getElementById('htmlBtnFullscreen')) return;
    const btn = document.createElement('button');
    btn.id = 'htmlBtnFullscreen';
    btn.type = 'button';
    btn.textContent = 'Fullscreen';
    btn.title = 'Fullscreen HTML Preview';
    btn.setAttribute('aria-label', 'Fullscreen HTML Preview');
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      try { globalThis.MME_VIEW_LAYOUT?.enterFullscreen?.('html'); } catch {}
    });
    overlay.appendChild(btn);
  } catch (e) {
    try { log(`html fullscreen button init failed: ${e?.message || e}`); } catch {}
  }
}
