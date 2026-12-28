// report-layout.js — R2 report layout (pure; no DOM, no state).
// Single owner of: grouping, sorting, one-word "Why" labels, per-currency
// totals, source numbering and the Markdown tables for Projects/Tasks/Notes
// and the numbered Sources list. report-composer.js calls buildSections().
// Markdown stays the source of truth: names are links to "path#Lnn", the
// superscript after the name ([¹](#src-1)) points to the numbered Sources list.
(function (root) {
  'use strict';

  var DEFAULTS = {
    projects: { groupBy: 'stage', sortBy: 'name' },
    tasks: { groupBy: 'status', sortBy: 'priority' },
    notes: { groupBy: 'reason', sortBy: 'date' }
  };
  var OPTIONS = {
    projects: { groupBy: ['stage', 'state', 'none'], sortBy: ['name', 'value', 'date'] },
    tasks: { groupBy: ['status', 'priority', 'none'], sortBy: ['priority', 'date', 'name'] },
    notes: { groupBy: ['reason', 'none'], sortBy: ['date', 'name'] }
  };
  var LABELS = {
    stage: 'Stage', state: 'State', status: 'Status', priority: 'Priority',
    reason: 'Why', none: 'None', name: 'Name', value: 'Value', date: 'Date'
  };

  var STAGE_ORDER = ['lead', 'opportunity', 'pipeline', 'quoted', 'proposal', 'negotiation', 'won', 'ordered', 'delivered', 'billed', 'lost'];
  var STATUS_ORDER = ['overdue', 'ongoing', 'todo', 'backlog', 'open', 'done'];
  var STATUS_LABEL = { backlog: 'Backlog', todo: 'To do', ongoing: 'Ongoing', done: 'Done', open: 'Open', overdue: 'Overdue' };
  var PRIORITY_LABEL = { p1: 'P1', p2: 'P2', p3: 'P3' };

  var PROJECT_WHY = { 'expected-order': 'Order', 'expected-delivery': 'Delivery', 'expected-billing': 'Billing' };
  // First match wins (most informative first).
  var TASK_WHY = [
    ['completed-in-period', 'Done'],
    ['overdue-at-period-end', 'Overdue'],
    ['due-in-period', 'Due'],
    ['ongoing', 'Ongoing'],
    ['created-in-period', 'New'],
    ['open-at-period-end', 'Open']
  ];
  var NOTE_WHY = { 'dated-in-period': 'Dated', 'undated-manual': 'Manual' };
  var NOTE_WHY_ORDER = ['Dated', 'Manual'];

  var SUP = ['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹'];
  function sup(n) { return String(n).split('').map(function (d) { return SUP[+d] || d; }).join(''); }

  function normalizeSectionLayout(domain, cfg) {
    var d = DEFAULTS[domain] || { groupBy: 'none', sortBy: 'name' };
    var o = OPTIONS[domain] || { groupBy: ['none'], sortBy: ['name'] };
    cfg = cfg || {};
    return {
      groupBy: o.groupBy.indexOf(cfg.groupBy) >= 0 ? cfg.groupBy : d.groupBy,
      sortBy: o.sortBy.indexOf(cfg.sortBy) >= 0 ? cfg.sortBy : d.sortBy
    };
  }

  function cell(text) {
    if (text == null) return '';
    return String(text).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').trim();
  }
  function linkText(text) { return cell(text).replace(/([\[\]])/g, '\\$1'); }
  function href(path, line) {
    var p = encodeURI(String(path || '')).replace(/\(/g, '%28').replace(/\)/g, '%29').replace(/#/g, '%23');
    return p + (line > 0 ? '#L' + line : '');
  }
  function baseName(path) {
    var s = String(path || '');
    var i = s.lastIndexOf('/');
    return i >= 0 ? s.slice(i + 1) : s;
  }
  function cmpText(a, b) { return String(a || '').localeCompare(String(b || ''), undefined, { sensitivity: 'base', numeric: true }); }
  function rankIn(list, v) { var i = list.indexOf(String(v || '').toLowerCase()); return i < 0 ? list.length : i; }
  function fmtNum(v) { return Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 }); }
  function cap(s) { s = String(s || ''); return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }

  // ---- Why labels ----
  function projectWhy(p) {
    var out = [];
    (p.matchReasons || []).forEach(function (r) { if (PROJECT_WHY[r] && out.indexOf(PROJECT_WHY[r]) < 0) out.push(PROJECT_WHY[r]); });
    return out.join(', ');
  }
  function taskWhy(t) {
    var r = t.matchReasons || [];
    for (var i = 0; i < TASK_WHY.length; i++) if (r.indexOf(TASK_WHY[i][0]) >= 0) return TASK_WHY[i][1];
    return '';
  }
  function noteWhy(n) {
    var r = n.matchReasons || [];
    for (var k in NOTE_WHY) if (r.indexOf(k) >= 0) return NOTE_WHY[k];
    return '';
  }
  function whyWord(domain, record) {
    if (domain === 'projects') return projectWhy(record) || '—';
    if (domain === 'tasks') return taskWhy(record) || '—';
    if (domain === 'notes') return noteWhy(record) || '—';
    return '—';
  }

  // ---- Totals ----
  function totalsOf(rows) {
    var map = {}, order = [], noCurrency = 0, noValue = 0;
    rows.forEach(function (p) {
      var v = typeof p.value === 'number' ? p.value : parseFloat(p.value);
      if (!isFinite(v)) { noValue++; return; }
      var c = String(p.currency || '').trim().toUpperCase();
      if (!c) { noCurrency++; return; }
      if (!map[c]) { map[c] = { currency: c, total: 0, count: 0 }; order.push(c); }
      map[c].total += v; map[c].count++;
    });
    order.sort();
    return { list: order.map(function (c) { return map[c]; }), noCurrency: noCurrency, noValue: noValue };
  }
  function totalsText(t, withCounts) {
    var parts = t.list.map(function (x) { return x.currency + ' ' + fmtNum(x.total) + (withCounts ? ' (' + x.count + ')' : ''); });
    return parts.join(' · ');
  }
  function projectValueText(p) {
    var v = typeof p.value === 'number' ? p.value : parseFloat(p.value);
    if (!isFinite(v)) return '—';
    return (p.currency ? String(p.currency).toUpperCase() + ' ' : '') + fmtNum(v);
  }

  // ---- Sorting ----
  function sortProjects(rows, sortBy) {
    return rows.slice().sort(function (a, b) {
      if (sortBy === 'value') {
        var av = parseFloat(a.value), bv = parseFloat(b.value);
        av = isFinite(av) ? av : -Infinity; bv = isFinite(bv) ? bv : -Infinity;
        if (av !== bv) return bv - av;
      } else if (sortBy === 'date') {
        var c = cmpText(b.created || '', a.created || '');
        if (c) return c;
      }
      return cmpText(a.name, b.name);
    });
  }
  function taskDate(t) {
    var d = t.relevantDates || {};
    if (d.completedDate) return { date: d.completedDate, source: 'done' };
    if (d.dueDate) return { date: d.dueDate, source: 'due' };
    var nd = t.sourceNoteDate || '';
    if (nd) return { date: nd, source: 'note' };
    return { date: '', source: 'note' };
  }
  function sortTasks(rows, sortBy) {
    return rows.slice().sort(function (a, b) {
      var pa = rankIn(['p1', 'p2', 'p3'], a.priority), pb = rankIn(['p1', 'p2', 'p3'], b.priority);
      var da = taskDate(a).date || '9999-99-99', db = taskDate(b).date || '9999-99-99';
      if (sortBy === 'priority') { if (pa !== pb) return pa - pb; if (da !== db) return da < db ? -1 : 1; }
      else if (sortBy === 'date') { if (da !== db) return da < db ? -1 : 1; }
      return cmpText(a.text, b.text);
    });
  }
  function sortNotes(rows, sortBy) {
    return rows.slice().sort(function (a, b) {
      if (sortBy === 'date') {
        var da = a.documentDate || '', db = b.documentDate || '';
        if (da !== db) { if (!da) return 1; if (!db) return -1; return da < db ? 1 : -1; } // newest first, undated last
      }
      return cmpText(a.title || baseName(a.path), b.title || baseName(b.path));
    });
  }

  // ---- Grouping ----
  function groupRows(rows, keyFn, rankFn) {
    var map = {}, keys = [];
    rows.forEach(function (r) {
      var k = keyFn(r) || '—';
      if (!map[k]) { map[k] = []; keys.push(k); }
      map[k].push(r);
    });
    keys.sort(function (a, b) { var d = rankFn(a) - rankFn(b); return d || cmpText(a, b); });
    return keys.map(function (k) { return { key: k, rows: map[k] }; });
  }

  // ---- Arrange: sort + group, returns [{ key, label, rows }] ----
  function arrange(domain, records, layout) {
    var sorted, g;
    if (layout) {
      sorted = domain === 'projects' ? sortProjects(records.slice(), layout.sortBy) :
               domain === 'tasks' ? sortTasks(records.slice(), layout.sortBy) :
               sortNotes(records.slice(), layout.sortBy);
      g = layout.groupBy;
    } else {
      sorted = records.slice();
      g = 'none';
    }
    if (g === 'none') return [{ key: '', label: '', rows: sorted }];
    var keyFn, rankFn;
    if (domain === 'projects') {
      keyFn = function(p) { return cap(g === 'stage' ? p.stage : p.state); };
      rankFn = function(k) { return rankIn(STAGE_ORDER, k); };
    } else if (domain === 'tasks') {
      keyFn = function(t) { return STATUS_LABEL[String(t.status || '').toLowerCase()] || cap(t.status) || 'Other'; };
      rankFn = function(k) { var i = STATUS_ORDER.map(function(s) { return STATUS_LABEL[s]; }).indexOf(k); return i < 0 ? 99 : i; };
    } else {
      keyFn = function(n) { return noteWhy(n) || '—'; };
      rankFn = function(k) { var i = NOTE_WHY_ORDER.indexOf(k); return i < 0 ? 99 : i; };
    }
    var groups = groupRows(sorted, keyFn, rankFn);
    return groups.map(function(gr) { return { key: gr.key, label: gr.key, rows: gr.rows }; });
  }

  // ---- Sources registry ----
  function createRegistry() {
    var list = [];
    return {
      list: list,
      add: function (kind, name, path, line, breadcrumb) {
        list.push({ n: list.length + 1, kind: kind, name: name, path: path || '', line: line > 0 ? line : 0, breadcrumb: breadcrumb || '' });
        return list.length;
      }
    };
  }
  // "[Name](path#L11) [¹](#src-1) _file.md_" — name and number are separate links.
  function nameCell(reg, kind, name, path, line, showFile, breadcrumb) {
    var label = name || baseName(path) || '(untitled)';
    var n = reg.add(kind, label, path, line, breadcrumb);
    var out = path ? '[' + linkText(label) + '](' + href(path, line) + ')' : linkText(label);
    out += ' [' + sup(n) + '](#src-' + n + ')';
    if (breadcrumb) out += ' <br>_' + breadcrumb + '_';
    if (showFile && path && baseName(path) !== label) out += ' _' + cell(baseName(path)) + '_';
    return out;
  }

  function table(header, rows) {
    var out = ['| ' + header.join(' | ') + ' |', '|' + header.map(function () { return '---'; }).join('|') + '|'];
    rows.forEach(function (r) { out.push('| ' + r.join(' | ') + ' |'); });
    out.push('');
    return out;
  }

  // ---- Sections ----
  function projectsBlock(rows, layout, reg) {
    var lines = ['## Projects', ''];
    var sorted = sortProjects(rows, layout.sortBy);
    var g = layout.groupBy;
    function rowsFor(list) {
      var head = ['Project'];
      if (g !== 'stage') head.push('Stage');
      if (g !== 'state') head.push('State');
      head.push('Value', 'Why');
      return table(head, list.map(function (p) {
        var r = [nameCell(reg, 'Project', p.name, p.sourcePath, p.sourceLine, true)];
        if (g !== 'stage') r.push(cell(cap(p.stage)) || '—');
        if (g !== 'state') r.push(cell(cap(p.state)) || '—');
        r.push(projectValueText(p), projectWhy(p) || '—');
        return r;
      }));
    }
    if (g === 'none') {
      lines.push.apply(lines, rowsFor(sorted));
    } else {
      var groups = groupRows(sorted, function (p) { return cap(g === 'stage' ? p.stage : p.state); },
        function (k) { return rankIn(STAGE_ORDER, k); });
      groups.forEach(function (gr) {
        var sub = totalsText(totalsOf(gr.rows), false);
        lines.push('### ' + cell(gr.key) + ' (' + gr.rows.length + ')' + (sub ? ' · ' + sub : ''), '');
        lines.push.apply(lines, rowsFor(gr.rows));
      });
    }
    var t = totalsOf(rows);
    var tt = totalsText(t, true);
    if (t.list.length === 0) {
      lines.push('**Total:** no values · ' + rows.length + ' project' + (rows.length !== 1 ? 's' : '') + ' without value', '');
      return lines;
    }
    var extra = [];
    if (t.noCurrency) extra.push(t.noCurrency + ' without currency');
    if (t.noValue) extra.push(t.noValue + ' without value');
    lines.push('**Total:** ' + (tt || '—') + (extra.length ? ' · ' + extra.join(' · ') : ''), '');
    return lines;
  }

  function tasksBlock(rows, layout, reg) {
    var lines = ['## Tasks', ''];
    var sorted = sortTasks(rows, layout.sortBy);
    var g = layout.groupBy;
    var hasNoteDate = false;
    function rowsFor(list) {
      var head = ['Task'];
      if (g !== 'status') head.push('Status');
      if (g !== 'priority') head.push('Priority');
      head.push('Date', 'Why');
      return table(head, list.map(function (t) {
        var r = [nameCell(reg, 'Task', t.text, t.sourcePath, t.sourceLine, false, t.context && t.context.breadcrumb)];
        if (g !== 'status') r.push(STATUS_LABEL[String(t.status || '').toLowerCase()] || cell(cap(t.status)) || '—');
        if (g !== 'priority') r.push(PRIORITY_LABEL[t.priority] || '—');
        var td = taskDate(t);
        var dateCell = td.date || '—';
        if (td.source === 'note') { dateCell = '_' + dateCell + '_'; hasNoteDate = true; }
        r.push(dateCell, taskWhy(t) || '—');
        return r;
      }));
    }
    if (g === 'none') {
      lines.push.apply(lines, rowsFor(sorted));
    } else {
      var groups = g === 'status'
        ? groupRows(sorted, function (t) { return STATUS_LABEL[String(t.status || '').toLowerCase()] || cap(t.status) || 'Other'; },
            function (k) { var i = STATUS_ORDER.map(function (s) { return STATUS_LABEL[s]; }).indexOf(k); return i < 0 ? 99 : i; })
        : groupRows(sorted, function (t) { return PRIORITY_LABEL[t.priority] || 'No priority'; },
            function (k) { var i = ['P1', 'P2', 'P3'].indexOf(k); return i < 0 ? 99 : i; });
      groups.forEach(function (gr) {
        lines.push('### ' + cell(gr.key) + ' (' + gr.rows.length + ')', '');
        lines.push.apply(lines, rowsFor(gr.rows));
      });
    }
    if (hasNoteDate) lines.push('_Italic dates = note date (no due date)._', '');
    return lines;
  }

  function notesBlock(rows, layout, reg) {
    var lines = ['## Notes', ''];
    var sorted = sortNotes(rows, layout.sortBy);
    var g = layout.groupBy;
    // Detect duplicate note titles; show folder context only when titles repeat.
    var titleCounts = {};
    rows.forEach(function (n) {
      var t = String(n.title || '');
      titleCounts[t] = (titleCounts[t] || 0) + 1;
    });
    function folderFor(path) {
      var s = String(path || '');
      var i = s.lastIndexOf('/');
      return i > 0 ? s.slice(0, i) : '';
    }
    function rowsFor(list) {
      var head = ['Note', 'Date'];
      if (g !== 'reason') head.push('Why');
      return table(head, list.map(function (n) {
        var showFolder = titleCounts[String(n.title || '')] > 1;
        var r = [nameCell(reg, 'Note', n.title, n.path, 0, true, showFolder ? folderFor(n.path) : ''), n.documentDate || '—'];
        if (g !== 'reason') r.push(noteWhy(n) || '—');
        return r;
      }));
    }
    if (g === 'none') {
      lines.push.apply(lines, rowsFor(sorted));
    } else {
      groupRows(sorted, noteWhy, function (k) { var i = NOTE_WHY_ORDER.indexOf(k); return i < 0 ? 99 : i; })
        .forEach(function (gr) {
          lines.push('### ' + cell(gr.key) + ' (' + gr.rows.length + ')', '');
          lines.push.apply(lines, rowsFor(gr.rows));
        });
    }
    return lines;
  }

  function sourcesBlock(reg) {
    if (!reg.list.length) return [];
    var lines = ['## Sources', ''];
    reg.list.forEach(function (s) {
      var name = s.path ? '[' + linkText(s.name) + '](' + href(s.path, s.line) + ')' : linkText(s.name);
      var breadcrumbHtml = s.breadcrumb ? ' _' + cell(s.breadcrumb) + '_' : '';
      lines.push(s.n + '. ' + s.kind + ' · ' + name + ' — ' + cell(s.path || '—') + (s.line ? ' · line ' + s.line : '') + breadcrumbHtml);
    });
    lines.push('');
    return lines;
  }

  // input: { order: ['summary','projects',...], projects: [], tasks: [], notes: [],
  //          layouts: { projects: {groupBy,sortBy}, ... } }
  // output: { blocks: { projects: [lines], tasks: [...], notes: [...] }, sources: [lines], count }
  function buildSections(input) {
    var reg = createRegistry();
    var blocks = {};
    var layouts = input.layouts || {};
    (input.order || ['projects', 'tasks', 'notes']).forEach(function (id) {
      var rows = input[id];
      if (!rows || !rows.length) return;
      var layout = normalizeSectionLayout(id, layouts[id]);
      if (id === 'projects') blocks.projects = projectsBlock(rows, layout, reg);
      else if (id === 'tasks') blocks.tasks = tasksBlock(rows, layout, reg);
      else if (id === 'notes') blocks.notes = notesBlock(rows, layout, reg);
    });
    return { blocks: blocks, sources: sourcesBlock(reg), count: reg.list.length };
  }

  // Parse a report link href ("dir/a%20b.md#L12") into { path, line } or null.
  function parseSourceHref(h) {
    if (!h || /^[a-z][a-z0-9+.-]*:/i.test(h) || h.charAt(0) === '#') return null;
    var m = String(h).match(/^([^#]*)(?:#L(\d+))?$/);
    if (!m || !m[1]) return null;
    var path;
    try { path = decodeURI(m[1]).replace(/%23/g, '#'); } catch (e) { path = m[1]; }
    return { path: path, line: m[2] ? parseInt(m[2], 10) : 0 };
  }

  var API = {
    DEFAULTS: DEFAULTS, OPTIONS: OPTIONS, LABELS: LABELS,
    normalizeSectionLayout: normalizeSectionLayout,
    buildSections: buildSections,
    arrange: arrange,
    whyWord: whyWord,
    parseSourceHref: parseSourceHref,
    _test: { sup: sup, href: href, totalsOf: totalsOf, projectWhy: projectWhy, taskWhy: taskWhy, noteWhy: noteWhy, whyWord: whyWord, arrange: arrange }
  };
  root.MME_REPORT_LAYOUT = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
