// MME task context (C1) — pure. Breadcrumb from headings above a task.
(function (root) {
  'use strict';
  function indentOf(raw) { var m = String(raw || '').match(/^(\s*)/); return m ? m[1].replace(/\t/g, '  ').length : 0; }
  // headings: [{level,text,line}], tasks: [{line,raw,text}] (same file, line-sorted)
  function compute(headings, tasks) {
    var hs = (headings || []).slice().sort(function (a, b) { return a.line - b.line; });
    var ts = (tasks || []).slice().sort(function (a, b) { return a.line - b.line; });
    var out = new Map(); var stack = []; var hi = 0; var taskStack = [];
    ts.forEach(function (t) {
      while (hi < hs.length && hs[hi].line < t.line) {
        var h = hs[hi++]; while (stack.length && stack[stack.length - 1].level >= h.level) stack.pop();
        stack.push(h); taskStack = [];
      }
      var ind = indentOf(t.raw);
      while (taskStack.length && taskStack[taskStack.length - 1].indent >= ind) taskStack.pop();
      var parent = taskStack.length ? taskStack[taskStack.length - 1].text : '';
      taskStack.push({ indent: ind, text: t.text || '' });
      var heads = stack.filter(function (h) { return h.level > 1; }).map(function (h) { return h.text; });
      var parts = parent ? heads.slice(-1).concat([parent]) : heads.slice();
      out.set(t.line, { headings: heads, parentTask: parent, breadcrumb: parts.join(' › ') });
    });
    return out;
  }
  var API = { compute: compute };
  root.MME_TASK_CONTEXT = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
