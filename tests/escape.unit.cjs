// H3 — MME_ESC must give exactly the output of the escape functions it replaced.
require('../js/core/escape.js');
const ESC = globalThis.MME_ESC;
const OLD = {
  "js/main/render-parse.js#escapeHtml": ["html", (function(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
})],
  "js/main/preview-export.js#__escapeHtmlText": ["html", (function(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
})],
  "js/ui/expanded-view-blocks.js#escapeHtml": ["html", (function(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  })],
  "js/workspace/workspace-index-document.js#escapeHtml": ["html", (function(str) {
    return String(str ?? '')
      .replace(/&/g, '\x26amp;')
      .replace(/</g, '\x26lt;')
      .replace(/>/g, '\x26gt;')
      .replace(/"/g, '\x26quot;');
  })],
  "js/report/drawio-report-panel.js#escapeHtml": ["html", (function(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  })],
  "js/tasks/task-board.js#escapeHtml": ["html", (function(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  })],
  "js/workspace/task-review.js#escapeHtml": ["attr", (function(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  })],
  "js/workspace/projects-view.js#escapeHtml": ["attr", (function(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  })],
  "js/ui/sidebar.js#esc": ["attr", ((s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])))],
};
const inputs = [null, undefined, '', 0, 1, false, true, 'plain', '<b>"x" & \'y\'</b>', 'a&amp;b', '>>><<<', 'ação · ✓', ['a', '<b>'], { toString() { return '<o>'; } }];
let fail = 0, n = 0;
for (const [name, [kind, fn]] of Object.entries(OLD)) for (const v of inputs) { n++; const a = fn(v), b = ESC[kind](v); if (a !== b) { fail++; console.log('FAIL', name, JSON.stringify(String(v)), JSON.stringify(a), JSON.stringify(b)); } }
console.log(fail ? `FAIL escape ${fail}/${n}` : `PASS escape: ${Object.keys(OLD).length} replaced functions × ${inputs.length} inputs identical (${n} checks)`);
process.exit(fail ? 1 : 0);
