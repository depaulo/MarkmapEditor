// MarkmapEditor — local SVG icon set (V2). No network, same on every device.
// MME_ICONS.svg(name) → inline <svg> string using currentColor.
// MME_ICONS.applyStatic() replaces emoji glyphs on known buttons (idempotent).
(function () {
  'use strict';
  const P = {
    'folder-open': 'M3 7h6l2 2h10v10H3z',
    folder: 'M3 6h6l2 2h10v11H3z',
    save: 'M5 3h11l3 3v15H5zM8 3v5h7V3M8 21v-7h8v7',
    layout: 'M3 4h18v16H3zM9 4v16M15 4v16',
    download: 'M12 3v12M7 10l5 5 5-5M5 21h14',
    more: 'M5 10.8a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4zM12 10.8a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4zM19 10.8a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4z',
    sun: 'M12 4V2M12 22v-2M4 12H2M22 12h-2M5.6 5.6 4.2 4.2M19.8 19.8l-1.4-1.4M5.6 18.4l-1.4 1.4M19.8 4.2l-1.4 1.4M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8z',
    moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',
    monitor: 'M3 4h18v12H3zM8 20h8M12 16v4',
    template: 'M4 4h16v16H4zM4 9h16M9 9v11',
    external: 'M14 4h6v6M20 4l-9 9M19 14v6H4V5h6',
    help: 'M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5M12 17h.01',
    sparkle: 'M12 3l2.5 5.5L20 9l-4 4 1 6-5-3-5 3 1-6-4-4 5.5-.5z',
    refresh: 'M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5',
    list: 'M5 6h14M5 12h14M5 18h9',
    rows: 'M4 9h16M4 15h16',
    search: 'M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14zM20 20l-3.5-3.5',
    pencil: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
    clipboard: 'M9 4h6v3H9zM7 5H5v16h14V5h-2',
    image: 'M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 6M15 9h.01',
    link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
    plus: 'M12 5v14M5 12h14',
    minus: 'M5 12h14',
    target: 'M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zM12 12h.01',
    expand: 'M12 3v6M9 6l3-3 3 3M12 21v-6M9 18l3 3 3-3M5 12h14',
    collapse: 'M12 3v6M9 6l3 3 3-3M12 21v-6M9 18l3-3 3 3M5 12h14',
    palette: 'M12 3a9 9 0 0 0 0 18c1 0 1.5-.8 1.5-1.5 0-1.2-1-1.5-1-2.5s.8-1.5 1.8-1.5H17a4 4 0 0 0 4-4c0-4.7-4-8.5-9-8.5zM7.5 11h.01M10 7.5h.01M14.5 7.5h.01',
    type: 'M5 6V4h14v2M12 4v16M9 20h6',
    code: 'M8 7l-5 5 5 5M16 7l5 5-5 5',
    calendar: 'M4 5h16v15H4zM4 10h16M8 3v4M16 3v4',
    'file-plus': 'M6 3h8l4 4v14H6zM14 3v4h4M12 11v6M9 14h6',
    edit: 'M4 20h4L19 9l-4-4L4 16z',
    read: 'M3 5h7a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H3zM21 5h-7a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h8z',
    map: 'M5 12h4M15 6h4M15 18h4M9 12c3 0 3-6 6-6M9 12c3 0 3 6 6 6',
    check: 'M5 12l5 5 9-10',
    maximize: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
    file: 'M6 3h8l4 4v14H6zM14 3v4h4',
    square: 'M5 5h14v14H5z',
    'check-square': 'M5 5h14v14H5zM8.5 12l2.5 2.5 4.5-5',
    'list-bullet': 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
    'list-number': 'M10 6h10M10 12h10M10 18h10M4 5h1.5v4M4 9h3M4 15.5c0-1 2.5-1.2 2.5 0S4 18 4 19h2.5',
    indent: 'M4 6h16M10 10h10M10 14h10M4 18h16M4 9.5l3 2.5-3 2.5',
    outdent: 'M4 6h16M10 10h10M10 14h10M4 18h16M7 9.5l-3 2.5 3 2.5',
    'heading-remove': 'M4 12h10M4 6v12M14 6v12M17 9l4 6M21 9l-4 6',
  };

  function svg(name, size) {
    const d = P[name];
    if (!d) return '';
    const s = size || 16;
    return (
      '<svg class="mme-icon" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" ' +
      'stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ' +
      'aria-hidden="true" focusable="false"><path d="' + d + '"/></svg>'
    );
  }

  const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}]/u;

  const GLYPH = /^[\s•·↦↤↩⟨⟩\/.0-9]+$/;
  function replaceEmoji(el, name) {
    if (!el || el.dataset.mmeIcon === name) return;
    Array.from(el.childNodes).forEach(function (n) {
      if (n.nodeType === 3 && (EMOJI.test(n.textContent) || (el.hasAttribute('data-editor-command') || el.hasAttribute('data-heading-level')) && GLYPH.test(n.textContent) && n.textContent.trim())) n.remove();
    });
    el.insertAdjacentHTML('afterbegin', svg(name));
    el.dataset.mmeIcon = name;
  }

  const STATIC = [
    ['#editorBtnSearch', 'search'],
    ['#editorBtnEditToggle', 'pencil'],
    ['#editorBtnCopyMd', 'clipboard'],
    ['#btnAddImage', 'image'],
    ['[data-editor-command="link"]', 'link'],
    ['#mapBtnLevelUp', 'plus'],
    ['#mapBtnLevelDown', 'minus'],
    ['#mapBtnFit', 'target'],
    ['#mapBtnExpandAll', 'expand'],
    ['#mapBtnCollapseAll', 'collapse'],
    ['#mapBtnStyle', 'palette'],
    ['#htmlBtnCopyText', 'type'],
    ['#htmlBtnCopyHtml', 'code'],
    ['#htmlBtnExport', 'download'],
    ['#btnOpenWorkspace .workspaceIcon', 'folder'],
    ['#btnJournalToday .workspaceIcon', 'calendar'],
    ['#btnNewConcept .workspaceIcon', 'file-plus'],
    ['#editorBtnFullscreen', 'maximize'],
    ['#mapBtnFullscreen', 'maximize'],
    ['.workspaceJournalIcon', 'file'],
    ['.workspaceTaskGroupTitleIcon', 'file'],
    ['.workspaceActiveName > span[aria-hidden="true"]', 'file'],
    ['.welcomeModeIcon', 'read'],
    ['.wsIndexFileIcon', 'file'],
    ['[data-editor-command="inlineCode"]', 'code'],
    ['[data-editor-command="bullet"]', 'list-bullet'],
    ['[data-editor-command="ordered"]', 'list-number'],
    ['[data-editor-command="checkboxUnchecked"]', 'square'],
    ['[data-editor-command="checkboxChecked"]', 'check-square'],
    ['[data-editor-command="indent"]', 'indent'],
    ['[data-editor-command="outdent"]', 'outdent'],
    ['[data-heading-level="0"]', 'heading-remove'],
  ];

  function applyStatic() {
    applyBrand(); // COL1
    STATIC.forEach(function (pair) {
      document.querySelectorAll(pair[0]).forEach(function (el) {
        if (/Icon$/.test(el.className.split(' ')[0] || '') || (el.tagName === 'SPAN' && el.getAttribute('aria-hidden') === 'true' && !el.className)) {
          if (el.dataset.mmeIcon === pair[1] && el.querySelector('svg')) return;
          if (el.querySelector('svg') && !EMOJI.test(el.textContent)) return;
          el.innerHTML = svg(pair[1]);
          el.dataset.mmeIcon = pair[1];
        } else {
          replaceEmoji(el, pair[1]);
        }
      });
    });
  }

  // COL1 — app brand mark (same drawing as icon.svg), inline, no network.
  let brandN = 0;
  function brand() {
    const g = 'mmeBrandGrad' + (++brandN);
    return '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false"><defs><linearGradient id="' + g + '" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#1F7A72"/><stop offset="100%" stop-color="#5CC4B6"/></linearGradient></defs>' +
      '<rect width="24" height="24" rx="5" fill="#F8FAFC"/>' +
      '<path d="M3 7V17C3 19.2 4.8 21 7 21H17C19.2 21 21 19.2 21 17V7C21 4.8 19.2 3 17 3H7C4.8 3 3 4.8 3 7Z" stroke="url(#' + g + ')" stroke-width="2" fill="#F8FAFC"/>' +
      '<path d="M7 12H11M11 12C11 9 12 8 15 8H17M11 12C11 15 12 16 15 16H17" stroke="url(#' + g + ')" stroke-width="2.5" stroke-linecap="round"/>' +
      '<circle cx="7" cy="12" r="2" fill="#1F7A72"/><circle cx="17" cy="8" r="1.5" fill="#5CC4B6"/><circle cx="17" cy="16" r="1.5" fill="#5CC4B6"/>' +
      '<path d="M18 4L20 6M19 3L21 5" stroke="#D08A2E" stroke-width="1.5" stroke-linecap="round"/></svg>';
  }
  function applyBrand() {
    try {
      document.querySelectorAll('.mmeBrandMark').forEach(function (el) { if (!el.querySelector('svg')) el.innerHTML = brand(); });
      // Top bar: replace the 'M' letter tile (topbar.js .mmeTbLogo) with the brand mark.
      document.querySelectorAll('#toolbar .mmeTbLogo').forEach(function (el) {
        if (el.querySelector('svg')) return;
        el.classList.add('mmeTbBrand', 'mmeBrandMark');
        el.innerHTML = brand();
      });
    } catch (e) { /* cosmetic only */ }
  }

  globalThis.MME_ICONS = Object.freeze({ svg: svg, applyStatic: applyStatic, brand: brand, applyBrand: applyBrand, names: Object.keys(P) });
})();