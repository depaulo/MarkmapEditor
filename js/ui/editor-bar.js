// @ts-nocheck
// UI-A1/UI-A1b — one editor tool row with words (0.9.13). It only forwards clicks to the
// existing editor buttons (same commands, same owners); the old icon row and the
// pencil panel stay in the DOM, hidden by css/uia1.css while this bar is present.
(function () {
  'use strict';
  if (globalThis.MME_EDITOR_BAR) return;
  const $ = (id) => document.getElementById(id);
  const q = (sel) => document.querySelector(sel);
  const fire = (el) => { if (el) el.click(); else try { globalThis.log?.('editor bar: target missing'); } catch {} };

  const HEADINGS = [['1', 'H1  Title'], ['2', 'H2  Section'], ['3', 'H3  Subsection'], ['4', 'H4'], ['5', 'H5'], ['0', 'Remove heading']];
  const MORE = [['inlineCode', 'Code'], ['ordered', 'Numbered list'], ['checkboxChecked', 'Done task'], ['strike', 'Strikethrough'], ['boldItalic', 'Bold italic'], ['indent', 'Indent'], ['outdent', 'Outdent']];
  const cmd = (name) => q('#editorOverlayToolsPanel [data-editor-command="' + name + '"]');

  let menu = null;
  function closeMenu() { if (menu) { menu.remove(); menu = null; document.removeEventListener('mousedown', outside, true); } }
  function outside(e) { if (menu && !menu.contains(e.target) && !e.target.closest('.mmeEdBarMenuBtn')) closeMenu(); }
  function onKey(e) { if (e.key === 'Escape' && menu) { closeMenu(); } }
  document.addEventListener('keydown', onKey, true);
  window.addEventListener('resize', () => closeMenu());
  // Find toggles: a second click closes the search panel.
  function toggleFind() {
    const D = globalThis.MME_EDITOR_DISPLAY;
    if (D && typeof D.toggleSearch === 'function') { D.toggleSearch(); return; }
    fire($('editorBtnSearch'));
  }
  function openMenu(btn, items) {
    const was = menu && menu.__owner === btn;
    closeMenu();
    if (was) return;
    menu = document.createElement('div');
    menu.className = 'mmeEdBarMenu';
    menu.setAttribute('role', 'menu');
    menu.__owner = btn;
    items.forEach(([label, run]) => {
      const b = document.createElement('button');
      b.type = 'button'; b.setAttribute('role', 'menuitem'); b.textContent = label;
      b.addEventListener('mousedown', (e) => e.preventDefault());
      b.addEventListener('click', () => { closeMenu(); run(); });
      menu.appendChild(b);
    });
    // UI-A1b: the menu lives on <body> (fixed) so the row can never clip it.
    document.body.appendChild(menu);
    const r = btn.getBoundingClientRect();
    const mw = menu.offsetWidth || 160, mh = menu.offsetHeight || 200;
    menu.style.left = Math.max(4, Math.min(window.innerWidth - mw - 4, r.left)) + 'px';
    menu.style.top = (r.bottom + 2 + mh > window.innerHeight ? Math.max(4, r.top - mh - 2) : r.bottom + 2) + 'px';
    setTimeout(() => document.addEventListener('mousedown', outside, true), 0);
  }

  function make(label, title, run, extra) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'mmeEdBarBtn' + (extra ? ' ' + extra : ''); b.title = title;
    b.innerHTML = label;
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.addEventListener('click', () => run(b));
    return b;
  }

  function init() {
    const editor = $('editor'), overlay = $('editorOverlayControls');
    if (!editor || !overlay || $('mmeEdBar')) return;
    const bar = document.createElement('div');
    bar.id = 'mmeEdBar';
    bar.setAttribute('role', 'toolbar');
    bar.setAttribute('aria-label', 'Editor tools');
    bar.append(
      make('Find', 'Find & replace (Ctrl+F) — click again to close', () => toggleFind()),
      make('<span class="sep"></span>', '', () => {}, 'mmeEdBarSep'),
      make('<b>B</b>', 'Bold', () => fire(cmd('bold'))),
      make('<i>I</i>', 'Italic', () => fire(cmd('italic'))),
      make('H ▾', 'Heading', (b) => openMenu(b, HEADINGS.map(([lv, l]) => [l, () => fire(q('#editorOverlayToolsPanel [data-heading-level="' + lv + '"]'))])), 'mmeEdBarMenuBtn'),
      make('☐ Task', 'Task checkbox', () => fire(cmd('checkboxUnchecked'))),
      make('• List', 'Bullet list', () => fire(cmd('bullet'))),
      make('Link', 'Insert link', () => fire(cmd('link'))),
      make('Image', 'Add image', () => fire($('btnAddImage'))),
      make('More ▾', 'More tools', (b) => openMenu(b, MORE.map(([c, l]) => [l, () => fire(cmd(c))])), 'mmeEdBarMenuBtn'),
      make('', '', () => {}, 'mmeEdBarGrow'),
      make('Copy', 'Copy Markdown', () => fire($('editorBtnCopyMd'))),
    );
    bar.querySelectorAll('.mmeEdBarSep,.mmeEdBarGrow').forEach((b) => { b.tabIndex = -1; b.setAttribute('aria-hidden', 'true'); b.disabled = true; });
    editor.insertBefore(bar, overlay);
    document.documentElement.classList.add('mme-edbar');
    const sync = () => { bar.hidden = !!overlay.hidden; if (bar.hidden) closeMenu(); };
    sync();
    new MutationObserver(sync).observe(overlay, { attributes: true, attributeFilter: ['hidden'] });
    globalThis.MME_EDITOR_BAR = { bar, closeMenu, menuOpen: () => !!menu };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
