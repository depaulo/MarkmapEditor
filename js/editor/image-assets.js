// @ts-nocheck
// IMG — Add image (0.9.10). One window, two sources — the same two the old
// add-image.js had: a LOCAL picture (file, paste or drop) and an ONLINE picture (URL).
//   Local:  saved in an assets/ folder NEXT TO THE NOTE as
//           <YYYY-MM-DD-HHMM>-<slug>.<ext> (automatic, unique) and inserted as
//           ![Name](./assets/<file>). Name = alt text, editable any time.
//   Online: the old type test — http(s) link to .png .jpg .jpeg .gif .webp .svg .avif —
//           inserted as ![Name](<url>). data: links are refused (no base64 in notes).
//   Read:   relative <img> in Read, HTML Preview, Reader and the map are shown via
//           blob: URLs — note-relative → workspace assets/ → assets/images/ (old folder).
//   Standalone note: pick the note's folder once per session. Unsaved: "save first".
(function () {
  'use strict';

  const EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/svg+xml': 'svg', 'image/avif': 'avif', 'image/bmp': 'bmp' };
  const ACCEPT = Object.keys(EXT).join(',');
  const logm = (m) => { try { globalThis.log?.(m); } catch {} };
  const toast = (m, t = 'ok', ms = 2400) => { try { globalThis.showToast?.(m, t, ms); } catch {} };

  // ---------- pure helpers (tested) ----------
  const pad = (n) => String(n).padStart(2, '0');
  function stamp(d) { d = d || new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`; }
  function slug(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/g, '');
  }
  function isLocalImageType(t) { return Object.prototype.hasOwnProperty.call(EXT, String(t || '').toLowerCase()); }
  function extFor(mime, originalName) {
    const k = String(mime || '').toLowerCase();
    if (EXT[k]) return EXT[k];
    const m = String(originalName || '').match(/\.([a-z0-9]{2,5})$/i);
    return m ? m[1].toLowerCase() : 'png';
  }
  function fileNameFor(display, mime, originalName, date) { const s = slug(display); return `${stamp(date)}${s ? '-' + s : ''}.${extFor(mime, originalName)}`; }
  function cleanDisplay(s) { return String(s || '').replace(/[\[\]\r\n]+/g, ' ').replace(/\s+/g, ' ').trim() || 'image'; }
  // Old add-image.js __filenameToAlt: last path part, no extension, - and _ → spaces.
  function nameFromFile(name) {
    const base = String(name || '').split(/[?#]/)[0].split(/[/\\]/).pop() || '';
    const dot = base.lastIndexOf('.');
    let s = dot > 0 ? base.slice(0, dot) : base;
    try { s = decodeURIComponent(s); } catch {}
    return s.replace(/[-_]+/g, ' ').trim();
  }
  // Old add-image.js type test for online images (data: links now refused: no base64 in notes).
  function checkOnlineUrl(url) {
    const u = String(url || '').trim();
    if (!u) return { ok: false, why: 'empty' };
    if (/^data:/i.test(u)) return { ok: false, why: 'data' };
    if (!/^https?:\/\//i.test(u)) return { ok: false, why: 'scheme' };
    let p;
    try { p = new URL(u); } catch { return { ok: false, why: 'invalid' }; }
    if (!/\.(png|jpe?g|gif|webp|svg|avif)$/i.test(p.pathname || '')) return { ok: false, why: 'type' };
    return { ok: true, url: u };
  }
  const WHY = {
    empty: 'Paste the direct link to the image.',
    data: 'data: links put the whole image inside the note. Paste or drop the image instead.',
    scheme: 'Use an http(s) link.',
    invalid: 'This is not a valid link.',
    type: 'Use the direct link to the image file (ending in .png, .jpg, .jpeg, .gif, .webp, .svg or .avif).',
  };
  function markdownFor(display, target) { return `![${cleanDisplay(display)}](${target})`; }
  function isRelativeSrc(src) { const s = String(src || '').trim(); return !!s && !/^(?:[a-z][a-z0-9+.-]*:|\/\/|\/|#)/i.test(s); }
  function joinPath(dirPath, rel) {
    const out = String(dirPath || '').split('/').filter(Boolean);
    for (const raw of String(rel).split(/[?#]/)[0].split('/')) {
      let seg; try { seg = decodeURIComponent(raw); } catch { seg = raw; }
      if (!seg || seg === '.') continue;
      if (seg === '..') { if (!out.length) return null; out.pop(); continue; }
      out.push(seg);
    }
    return out.join('/');
  }
  function titleOf(name) { return String(name || '').replace(/\.md$/i, '').replace(/^\d{4}-\d{2}-\d{2}[-_ ]?/, '').replace(/[-_]+/g, ' ').trim(); }

  // ---------- where is the current note? ----------
  const standaloneDirs = new WeakMap();
  async function dirAt(root, path, create) { let d = root; for (const p of String(path || '').split('/').filter(Boolean)) d = await d.getDirectoryHandle(p, { create: !!create }); return d; }
  function currentHandle() { try { return typeof currentSaveHandle !== 'undefined' ? currentSaveHandle : null; } catch { return null; } }
  async function noteContext({ ask = false } = {}) {
    if (API.__testContext !== null) return API.__testContext || null;
    let m = null;
    try { m = typeof resolveCurrentDocumentWorkspaceMembership === 'function' ? resolveCurrentDocumentWorkspaceMembership() : null; } catch {}
    const root = globalThis.WORKSPACE_STATE?.rootHandle || null;
    if (m && m.belongsToWorkspace && root) {
      const parts = String(m.workspacePath).split('/'); const noteName = parts.pop(); const noteDirPath = parts.join('/');
      return { kind: 'workspace', root, noteDirPath, dir: await dirAt(root, noteDirPath, false), noteName };
    }
    const h = currentHandle();
    if (!h) return null;
    const known = standaloneDirs.get(h);
    if (known) return { kind: 'standalone', dir: known, noteName: h.name };
    if (!ask) return null;
    if (typeof window.showDirectoryPicker !== 'function') { toast('This browser cannot save images next to a file.', 'error', 3200); return null; }
    toast(`Choose the folder that contains ${h.name} (once), so images can be saved next to it.`, 'ok', 4200);
    let d; try { d = await window.showDirectoryPicker({ id: 'mme-note-folder', mode: 'readwrite', startIn: h }); } catch { return null; }
    let ok = false; try { ok = await (await d.getFileHandle(h.name)).isSameEntry(h); } catch {}
    if (!ok) { toast(`That folder does not contain ${h.name}.`, 'error', 3600); return null; }
    standaloneDirs.set(h, d);
    return { kind: 'standalone', dir: d, noteName: h.name };
  }

  // ---------- write ----------
  async function uniqueName(dir, name) {
    const dot = name.lastIndexOf('.'); const base = dot > 0 ? name.slice(0, dot) : name, ext = dot > 0 ? name.slice(dot) : '';
    for (let i = 1; i < 500; i++) { const n = i === 1 ? name : `${base}-${i}${ext}`; try { await dir.getFileHandle(n, { create: false }); } catch { return n; } }
    throw new Error('no free file name');
  }
  async function saveImage(ctx, blob, display, originalName, date) {
    const assets = await ctx.dir.getDirectoryHandle('assets', { create: true });
    const name = await uniqueName(assets, fileNameFor(display, blob.type, originalName, date));
    const w = await (await assets.getFileHandle(name, { create: true })).createWritable();
    await w.write(blob); await w.close();
    logm(`IMG: saved assets/${name} (${ctx.kind})`);
    return name;
  }
  function insertText(text) {
    try { if (typeof window.__cmInsertAtCursor === 'function') return window.__cmInsertAtCursor(text); } catch {}
    const el = document.getElementById('md'); if (!el) return;
    const start = el.selectionStart ?? el.value.length, end = el.selectionEnd ?? el.value.length;
    el.value = el.value.slice(0, start) + text + el.value.slice(end);
    el.selectionStart = el.selectionEnd = start + text.length;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }

  // ---------- the Add image window ----------
  let open = null; // current window state
  function openWindow({ tab = 'file', blob = null, fileName = '' } = {}) {
    if (open) open.close();
    const st = { tab, blob, fileName, url: '', when: new Date(), nameTouched: false, noteName: '' };
    const wrap = document.createElement('div');
    wrap.className = 'mmeImgBackdrop';
    wrap.innerHTML =
      '<form class="mmeImgDlg" role="dialog" aria-modal="true" aria-labelledby="mmeImgTitle" novalidate>' +
      '<h3 id="mmeImgTitle">Add image</h3>' +
      '<div class="mmeImgTabs" role="tablist">' +
      '<button type="button" role="tab" class="mmeImgTab" data-tab="file">Local picture</button>' +
      '<button type="button" role="tab" class="mmeImgTab" data-tab="url">Online picture</button></div>' +
      '<div class="mmeImgPane" data-pane="file">' +
      '<div class="mmeImgDrop" tabindex="0"><div class="mmeImgThumb" hidden><img alt=""></div>' +
      '<div class="mmeImgDropText">Drop or paste an image here, or <button type="button" class="mmeImgLink" data-act="choose">choose a file…</button></div></div>' +
      '<input type="file" class="mmeImgPick" hidden accept="' + ACCEPT + '"></div>' +
      '<div class="mmeImgPane" data-pane="url">' +
      '<label class="mmeImgLabel" for="mmeImgUrl">Image link</label>' +
      '<input id="mmeImgUrl" class="mmeImgInput" type="url" autocomplete="off" spellcheck="false" placeholder="https://…/picture.png">' +
      '<div class="mmeImgThumb mmeImgUrlThumb" hidden><img alt=""></div></div>' +
      '<label class="mmeImgLabel" for="mmeImgName">Name</label>' +
      '<input id="mmeImgName" class="mmeImgInput" type="text" autocomplete="off" spellcheck="false">' +
      '<div class="mmeImgFile" aria-live="polite"></div>' +
      '<p class="mmeImgHint"></p>' +
      '<div class="mmeImgActions"><button type="button" class="mmeImgBtn" data-act="cancel">Cancel</button>' +
      '<button type="submit" class="mmeImgBtn is-primary" data-act="insert">Insert</button></div></form>';
    const $ = (s) => wrap.querySelector(s);
    const nameIn = $('#mmeImgName'), urlIn = $('#mmeImgUrl'), info = $('.mmeImgFile'), hint = $('.mmeImgHint'), insertBtn = $('[data-act="insert"]');
    const pick = $('.mmeImgPick');
    let thumbUrl = '';
    const setThumb = () => {
      const box = $('.mmeImgPane[data-pane="file"] .mmeImgThumb');
      if (thumbUrl) { URL.revokeObjectURL(thumbUrl); thumbUrl = ''; }
      if (st.blob) { thumbUrl = URL.createObjectURL(st.blob); box.querySelector('img').src = thumbUrl; box.hidden = false; } else box.hidden = true;
    };
    const defaultName = () => (st.tab === 'url' ? nameFromFile(st.url) : nameFromFile(st.fileName) && !/^image$/i.test(nameFromFile(st.fileName)) ? nameFromFile(st.fileName) : titleOf(st.noteName)) || 'image';
    const refresh = () => {
      wrap.querySelectorAll('.mmeImgTab').forEach((b) => { const on = b.dataset.tab === st.tab; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', String(on)); });
      wrap.querySelectorAll('.mmeImgPane').forEach((p) => { p.hidden = p.dataset.pane !== st.tab; });
      if (!st.nameTouched) nameIn.value = defaultName();
      let ok = false;
      if (st.tab === 'file') {
        ok = !!st.blob;
        info.textContent = st.blob ? 'Saved as assets/' + fileNameFor(nameIn.value, st.blob.type, st.fileName, st.when) : '';
        hint.textContent = st.blob ? 'Saved in an assets folder next to the note. The name is what you see and search — edit it any time.' : 'Pictures: PNG, JPEG, GIF, WebP, SVG, AVIF, BMP.';
        hint.classList.remove('is-error');
      } else {
        const c = checkOnlineUrl(urlIn.value);
        ok = c.ok;
        info.textContent = '';
        hint.textContent = c.ok ? 'The link is inserted as is; the picture stays online.' : urlIn.value.trim() ? WHY[c.why] : WHY.empty;
        hint.classList.toggle('is-error', !c.ok && !!urlIn.value.trim());
        const box = $('.mmeImgUrlThumb');
        if (c.ok) { box.hidden = false; const im = box.querySelector('img'); if (im.getAttribute('src') !== c.url) im.src = c.url; } else box.hidden = true;
      }
      insertBtn.disabled = !ok;
    };
    const setFile = (f) => {
      if (!f) return;
      if (!isLocalImageType(f.type)) { hint.textContent = `"${f.name || 'This file'}" is not a picture (PNG, JPEG, GIF, WebP, SVG, AVIF, BMP).`; hint.classList.add('is-error'); return; }
      st.blob = f; st.fileName = f.name || ''; st.when = new Date(); setThumb(); refresh();
    };
    const close = (v) => { if (!open) return; open = null; wrap.remove(); if (thumbUrl) URL.revokeObjectURL(thumbUrl); return v; };
    st.close = close;
    wrap.querySelectorAll('.mmeImgTab').forEach((b) => b.addEventListener('click', () => { st.tab = b.dataset.tab; refresh(); (st.tab === 'url' ? urlIn : nameIn).focus(); }));
    $('[data-act="choose"]').addEventListener('click', () => pick.click());
    pick.addEventListener('change', () => { setFile(pick.files && pick.files[0]); pick.value = ''; });
    const drop = $('.mmeImgDrop');
    drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('is-over'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('is-over'));
    drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('is-over'); setFile(e.dataTransfer?.files?.[0]); });
    wrap.addEventListener('paste', (e) => { const f = [...(e.clipboardData?.files || [])][0]; if (f && st.tab === 'file') { e.preventDefault(); setFile(f); } });
    nameIn.addEventListener('input', () => { st.nameTouched = true; refresh(); });
    urlIn.addEventListener('input', () => { st.url = urlIn.value; refresh(); });
    $('[data-act="cancel"]').addEventListener('click', () => close());
    wrap.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } });
    wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) close(); });
    $('form').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (insertBtn.disabled) return;
      const display = cleanDisplay(nameIn.value);
      if (st.tab === 'url') {
        const c = checkOnlineUrl(urlIn.value); if (!c.ok) return;
        close(); insertText(markdownFor(display, c.url) + '\n');
        logm('IMG: inserted online picture'); toast('Online picture inserted', 'ok', 1600);
        return;
      }
      insertBtn.disabled = true;
      try {
        const ctx = await noteContext({ ask: true });
        if (!ctx) { if (!currentHandle()) { hint.textContent = 'Save the note first — local pictures are stored next to it.'; hint.classList.add('is-error'); } insertBtn.disabled = false; return; }
        const name = await saveImage(ctx, st.blob, display, st.fileName, st.when);
        close(); insertText(markdownFor(display, './assets/' + name) + '\n');
        toast(`Picture saved: assets/${name}`, 'ok', 2200);
      } catch (err) {
        logm(`IMG: save failed: ${err?.message || err}`);
        hint.textContent = 'The picture could not be saved: ' + (err?.message || err); hint.classList.add('is-error'); insertBtn.disabled = false;
      }
    });
    open = st;
    document.body.appendChild(wrap);
    noteContext({ ask: false }).then((c) => { st.noteName = c?.noteName || (currentHandle()?.name) || (typeof currentFileName !== 'undefined' ? currentFileName : ''); refresh(); }).catch(() => refresh());
    if (blob) setFile(blob); else refresh();
    setTimeout(() => (st.tab === 'url' ? urlIn : st.blob ? nameIn : $('[data-act="choose"]')).focus(), 0);
    logm(`IMG: window opened (${tab})`);
    return wrap;
  }

  // Editor paste / drop → the window, preloaded.
  const inEditor = (t) => !!(t && ((t.closest && t.closest('.cm-editor')) || t.id === 'md'));
  const firstImage = (list) => [...(list || [])].find((f) => isLocalImageType(f.type)) || null;
  document.addEventListener('paste', (e) => {
    if (!inEditor(e.target)) return;
    const f = firstImage(e.clipboardData?.files); if (!f) return;
    e.preventDefault(); e.stopPropagation(); openWindow({ tab: 'file', blob: f, fileName: f.name });
  }, true);
  document.addEventListener('dragover', (e) => { if (inEditor(e.target) && [...(e.dataTransfer?.items || [])].some((i) => i.kind === 'file' && isLocalImageType(i.type))) e.preventDefault(); }, true);
  document.addEventListener('drop', (e) => {
    if (!inEditor(e.target)) return;
    const f = firstImage(e.dataTransfer?.files); if (!f) return;
    e.preventDefault(); e.stopPropagation(); openWindow({ tab: 'file', blob: f, fileName: f.name });
  }, true);

  // ---------- display: resolve relative <img> ----------
  const cache = new Map();
  async function fileAt(ctx, path) {
    if (path == null) return null;
    const parts = path.split('/'); const name = parts.pop();
    try { return await (await (await dirAt(ctx.root || ctx.dir, parts.join('/'), false)).getFileHandle(name)).getFile(); } catch { return null; }
  }
  async function findFile(ctx, src) {
    const base = String(src).split(/[?#]/)[0].split('/').pop();
    if (ctx.root) {
      for (const p of [joinPath(ctx.noteDirPath, src), 'assets/' + base, 'assets/images/' + base]) { const f = await fileAt(ctx, p); if (f) return { file: f, key: p }; }
      return null;
    }
    const p = joinPath('', src); const f = await fileAt(ctx, p);
    return f ? { file: f, key: (ctx.noteName || '') + '|' + p } : null;
  }
  async function resolveImg(img, ctxIn) {
    const raw = img.getAttribute('data-mme-src') || img.getAttribute('src');
    if (!isRelativeSrc(raw)) return false;
    img.setAttribute('data-mme-src', raw);
    const ctx = ctxIn || (await noteContext({ ask: false }));
    if (!ctx) return false;
    const hit = await findFile(ctx, raw);
    if (!hit) { img.classList.add('mmeImgMissing'); img.title = 'Picture not found: ' + raw; return false; }
    let c = cache.get(hit.key);
    if (!c || c.lm !== hit.file.lastModified) { if (c) { try { URL.revokeObjectURL(c.url); } catch {} } c = { url: URL.createObjectURL(hit.file), lm: hit.file.lastModified }; cache.set(hit.key, c); }
    img.classList.remove('mmeImgMissing'); img.src = c.url;
    return true;
  }
  function resolveIn(root, ctx) {
    const imgs = root.tagName === 'IMG' ? [root] : [...(root.querySelectorAll ? root.querySelectorAll('img') : [])];
    return Promise.all(imgs.filter((i) => !i.closest('.mmeImgDlg') && isRelativeSrc(i.getAttribute('data-mme-src') || i.getAttribute('src'))).map((i) => resolveImg(i, ctx).catch(() => false)));
  }
  const pending = new Set(); let timer = 0;
  new MutationObserver((muts) => {
    for (const m of muts) for (const n of m.addedNodes) if (n.nodeType === 1 && (n.tagName === 'IMG' || n.querySelector?.('img'))) pending.add(n);
    if (pending.size && !timer) timer = setTimeout(() => { timer = 0; const l = [...pending]; pending.clear(); l.forEach((n) => n.isConnected && resolveIn(n)); }, 30);
  }).observe(document.body, { childList: true, subtree: true });
  function cleanHtml(container) {
    const c = container.cloneNode(true);
    c.querySelectorAll('img[data-mme-src]').forEach((i) => { i.setAttribute('src', i.getAttribute('data-mme-src')); i.removeAttribute('data-mme-src'); i.classList.remove('mmeImgMissing'); });
    return c.innerHTML;
  }

  const API = {
    stamp, slug, fileNameFor, nameFromFile, checkOnlineUrl, isLocalImageType, markdownFor, isRelativeSrc, joinPath, titleOf, cleanDisplay,
    openWindow, saveImage, resolveImg, resolveIn, cleanHtml, noteContext,
    __testContext: null, // null = real app; set by e2e to an OPFS folder
  };
  globalThis.MME_IMG = API;
  // The toolbar "Add image" button (main.js) calls __showImageMenu — now the window.
  globalThis.__showImageMenu = () => openWindow({ tab: 'file' });
  logm('IMG: Add image ready (local + online pictures)');
})();
