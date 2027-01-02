// @ts-nocheck
// UI-A2 / UI-B2 — the action bar of the document surfaces: Top · Fullscreen · More ▾.
//   HTML Preview (UI-A2): Top and Fullscreen stay on the bar; Copy text, Copy HTML and Export HTML
//     are in "More ▾". The menu forwards clicks to the existing buttons (hidden by css/uia2.css).
//   Read view (UI-B2): the same three buttons in the same place (bottom right of the reading area).
//     Top scrolls the Read view; Fullscreen is the editor pane's fullscreen (Esc leaves it);
//     More ▾ copies/exports the Read document through the same handlers.
(function () {
  'use strict';
  if (globalThis.MME_READ_BAR) return;
  const $ = (id) => document.getElementById(id);
  const PREVIEW_ITEMS = [['Copy text', 'htmlBtnCopyText'], ['Copy HTML', 'htmlBtnCopyHtml'], ['Export HTML', 'htmlBtnExport']];
  const READ_ITEMS = [
    ['Copy text', () => (typeof copyHtmlPreviewText === 'function' ? copyHtmlPreviewText('documentReadSurface') : null)],
    ['Copy HTML', () => (typeof copyHtmlPreviewHtml === 'function' ? copyHtmlPreviewHtml('documentReadSurface') : null)],
    ['Export HTML', () => (typeof exportHtmlPreview === 'function' ? exportHtmlPreview() : null)],
  ];
  let menu = null;
  let owner = null;   // the "More" button that opened the menu

  function closeMenu() {
    if (!menu) return;
    menu.remove(); menu = null;
    if (owner) owner.setAttribute('aria-expanded', 'false');
    document.removeEventListener('mousedown', outside, true);
  }
  function outside(e) { if (menu && !menu.contains(e.target) && e.target !== owner) closeMenu(); }
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !menu) return;
    e.preventDefault(); e.stopPropagation(); // do not also leave fullscreen
    closeMenu();
    if (owner) owner.focus();
  }, true);
  window.addEventListener('resize', closeMenu);

  function openMenu(btn, items) {
    if (menu && owner === btn) { closeMenu(); return; }
    closeMenu();
    owner = btn;
    menu = document.createElement('div');
    menu.className = 'mmeReadMoreMenu';
    menu.setAttribute('role', 'menu');
    items.forEach(([label, run]) => {
      const b = document.createElement('button');
      b.type = 'button'; b.setAttribute('role', 'menuitem'); b.textContent = label;
      b.addEventListener('click', () => { closeMenu(); try { run(); } catch (e) { try { globalThis.log?.('Read bar action failed: ' + (e?.message || e)); } catch {} } });
      menu.appendChild(b);
    });
    document.body.appendChild(menu);
    btn.setAttribute('aria-expanded', 'true');
    const r = btn.getBoundingClientRect();
    const mh = menu.offsetHeight || 120;
    menu.style.right = Math.max(8, window.innerWidth - r.right) + 'px';
    if (r.top - mh - 8 >= 0) menu.style.bottom = (window.innerHeight - r.top + 6) + 'px';
    else menu.style.top = (r.bottom + 6) + 'px';
    const first = menu.querySelector('button'); if (first) first.focus();
    setTimeout(() => document.addEventListener('mousedown', outside, true), 0);
  }

  function moreButton(id, items) {
    const b = document.createElement('button');
    b.type = 'button'; b.id = id;
    b.textContent = 'More \u25BE';
    b.title = 'Copy text, copy HTML, export HTML';
    b.setAttribute('aria-haspopup', 'menu');
    b.setAttribute('aria-expanded', 'false');
    b.addEventListener('click', (e) => { e.stopPropagation(); openMenu(b, items); });
    return b;
  }

  // ---------- HTML Preview bar ----------
  function initPreview() {
    const overlay = $('htmlOverlayControls');
    if (!overlay || $('mmeReadMore')) return;
    overlay.appendChild(moreButton('mmeReadMore', PREVIEW_ITEMS.map(([label, id]) => [label, () => { const t = $(id); if (t) t.click(); }])));
    document.documentElement.classList.add('mme-read-more');
  }

  // ---------- Read view bar ----------
  const RB = 'readOverlayControls';
  function initRead() {
    const editor = $('editor');
    if (!editor || $(RB)) return;
    const bar = document.createElement('div');
    bar.id = RB; bar.hidden = true;
    bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'Read view tools');
    const top = document.createElement('button');
    top.type = 'button'; top.id = 'readBtnTop'; top.textContent = 'Top'; top.title = 'Scroll the Read view to the top';
    top.addEventListener('click', () => { const s = $('documentReadSurface'); if (s) s.scrollTo({ top: 0, behavior: 'smooth' }); });
    const fs = document.createElement('button');
    fs.type = 'button'; fs.id = 'readBtnFullscreen'; fs.textContent = 'Fullscreen'; fs.title = 'Fullscreen Read view (Esc leaves)';
    fs.addEventListener('click', () => {
      const V = globalThis.MME_VIEW_LAYOUT; if (!V) return;
      try { if (V.isFullscreen?.()) V.exitFullscreen({ via: 'button' }); else V.enterFullscreen('editor'); } catch {}
    });
    bar.append(top, fs, moreButton('readBtnMore', READ_ITEMS));
    // pointer events on the bar must not reach the Read text underneath
    ['pointerdown', 'mousedown', 'click'].forEach((ev) => bar.addEventListener(ev, (e) => e.stopPropagation()));
    editor.appendChild(bar);
  }
  function sync() {
    initRead();
    const bar = $(RB);
    if (!bar) return;
    let isRead = false;
    try { isRead = typeof getDocumentMode === 'function' && getDocumentMode() === 'read'; } catch {}
    bar.hidden = !isRead;
    if (!isRead) closeMenu();
  }

  function init() { initPreview(); initRead(); sync(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true }); else init();

  globalThis.MME_READ_BAR = { closeMenu, menuOpen: () => !!menu, sync };
})();
