// @ts-nocheck
// H3 — one shared HTML escape helper. Loaded first by script-loader.js.
// html(): & < > "   (null/undefined → '')
// attr(): & < > " '  (null/undefined → '')
// The local escape functions in the modules below now delegate here; their
// output is unchanged (tests/escape.unit.cjs compares against the old code).
(function () {
  'use strict';
  function html(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  function attr(value) {
    return html(value).replace(/'/g, '&#39;');
  }
  const api = Object.freeze({ html, attr });
  try { globalThis.MME_ESC = api; } catch {}
})();
