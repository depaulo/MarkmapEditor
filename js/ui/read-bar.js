// @ts-nocheck
// UI-A2 — HTML Preview actions: Top and Fullscreen stay on the bar (with words);
// Copy text, Copy HTML and Export HTML move into a "More ▾" menu. The menu only
// forwards clicks to the existing buttons, which stay in the page (hidden by
// css/uia2.css) and keep their original handlers. Close stays on the pane.
(function () {
  'use strict';
  if (globalThis.MME_READ_BAR) return;
  const $ = (id) => document.getElementById(id);
  const ITEMS = [['Copy text', 'htmlBtnCopyText'], ['Copy HTML', 'htmlBtnCopyHtml'], ['Export HTML', 'htmlBtnExport']];
  let menu = null;
  let trigger = null;

  function closeMenu() {
    if (!menu) return;
    menu.remove(); menu = null;
    if (trigger) trigger.setAttribute('aria-expanded', 'false');
    document.removeEventListener('mousedown', outside, true);
  }
  function outside(e) { if (menu && !menu.contains(e.target) && e.target !== trigger) closeMenu(); }
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !menu) return;
    e.preventDefault(); e.stopPropagation(); // do not also leave fullscreen
    closeMenu();
    if (trigger) trigger.focus();
  }, true);
  window.addEventListener('resize', closeMenu);

  function openMenu() {
    if (menu) { closeMenu(); return; }
    menu = document.createElement('div');
    menu.className = 'mmeReadMoreMenu';
    menu.setAttribute('role', 'menu');
    ITEMS.forEach(([label, id]) => {
      const b = document.createElement('button');
      b.type = 'button'; b.setAttribute('role', 'menuitem'); b.textContent = label;
      b.addEventListener('click', () => { closeMenu(); const t = $(id); if (t) t.click(); });
      menu.appendChild(b);
    });
    document.body.appendChild(menu);
    trigger.setAttribute('aria-expanded', 'true');
    const r = trigger.getBoundingClientRect();
    const mh = menu.offsetHeight || 120;
    menu.style.right = Math.max(8, window.innerWidth - r.right) + 'px';
    if (r.top - mh - 8 >= 0) menu.style.bottom = (window.innerHeight - r.top + 6) + 'px';
    else menu.style.top = (r.bottom + 6) + 'px';
    const first = menu.querySelector('button'); if (first) first.focus();
    setTimeout(() => document.addEventListener('mousedown', outside, true), 0);
  }

  function init() {
    const overlay = $('htmlOverlayControls');
    if (!overlay || $('mmeReadMore')) return;
    trigger = document.createElement('button');
    trigger.type = 'button'; trigger.id = 'mmeReadMore';
    trigger.textContent = 'More \u25BE';
    trigger.title = 'Copy text, copy HTML, export HTML';
    trigger.setAttribute('aria-haspopup', 'menu');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.addEventListener('click', openMenu);
    overlay.appendChild(trigger);
    document.documentElement.classList.add('mme-read-more');
    globalThis.MME_READ_BAR = { closeMenu, menuOpen: () => !!menu };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
