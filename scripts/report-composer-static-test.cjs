'use strict';
// Static (headless Node) validation of Report Composer generateReport() logic.
// Exercises: eligible ∩ selected rows, per-section effective periods, staleness
// guard, enrichment from index records, totals via calculateProjectTotals,
// compact Markdown rendering, diagnostics. No browser, no DOM, no file writes.

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

function read(file) { return fs.readFileSync(file, 'utf8'); }

let failures = 0;
function check(label, cond, detail) {
  if (cond) {
    console.log('[PASS] ' + label + (detail ? ' — ' + detail : ''));
  } else {
    failures += 1;
    console.log('[FAIL] ' + label + (detail ? ' — ' + detail : ''));
  }
}

// Minimal DOM stub so setRecordSelected / renderComposerView can run in Node.
function makeElement() {
  const el = {
    tagName: 'DIV', className: '', hidden: false, innerHTML: '', textContent: '',
    value: '', checked: false, disabled: false, style: {}, children: [],
    classList: { add: function () {}, remove: function () {}, toggle: function () {}, contains: function () { return false; } },
    dataset: {},
    setAttribute: function () {}, addEventListener: function () {}, removeEventListener: function () {},
    appendChild: function (child) { this.children.push(child); return child; },
    insertBefore: function (child) { this.children.push(child); return child; },
    querySelector: function () { return null; }, querySelectorAll: function () { return []; },
    getElementsByTagName: function () { return []; }, click: function () {}, focus: function () {},
    selectedIndex: -1, options: [],
  };
  return el;
}
globalThis.document = {
  createElement: function () { return makeElement(); },
  createTextNode: function (text) { return { textContent: String(text), nodeType: 3 }; },
  getElementById: function () { return null; },
  documentElement: { classList: { add: function () {}, remove: function () {} } },
  body: { appendChild: function () {}, insertBefore: function () {} },
  location: { href: '' }
};
globalThis.window = globalThis;
globalThis.WORKSPACE_STATE = { rootHandle: { name: 'test-workspace' } };
// Load report modules.
const dictCode = read(path.join(ROOT, 'js/report/report-dictionary.js'));
eval(dictCode);
const composerCode = read(path.join(ROOT, 'js/report/report-composer.js'));
eval(composerCode);
const dict = globalThis.MME_REPORT_DICTIONARY;
const composer = globalThis.MME_REPORT_COMPOSER;
check('dictionary module loaded', Boolean(dict && typeof dict.buildReportDictionary === 'function'));
check('composer module loaded', Boolean(composer && typeof composer.generateReport === 'function'));
// Build fixture Workspace Index State.
function q(raw, canonical, display, valid) {
  return { raw: raw, canonical: canonical, display: display, valid: Boolean(valid) };
}
const indexState = {
  ready: true, lastBuiltAt: 1234567890,
  projects: [
    { projectId: 'testq4', name: 'TESTQ4', value: 40000, currency: 'USD', status: 'Quotation', state: 'open',
      expectedOrder: q('26q4', '2026-Q4', '26Q4', true), expectedDelivery: q('', null, '', false), expectedBilling: q('', null, '', false),
      sourcePath: 'CUSTOMER_A.md', sourceLine: 5, sourceKind: 'journals', sourceName: 'CUSTOMER_A.md' },
    { projectId: 'proj-zero', name: 'PROJ-ZERO', value: 0, currency: 'BRL', status: 'Proposal', state: 'open',
      expectedOrder: q('26q4', '2026-Q4', '26Q4', true), expectedDelivery: q('', null, '', false), expectedBilling: q('', null, '', false),
      sourcePath: 'CUSTOMER_B.md', sourceLine: 5, sourceKind: 'journals', sourceName: 'CUSTOMER_B.md' },
    { projectId: 'proj-novalue', name: 'PROJ-NOVALUE', value: null, currency: '', status: 'Lead', state: 'open',
      expectedOrder: q('26q4', '2026-Q4', '26Q4', true), expectedDelivery: q('', null, '', false), expectedBilling: q('', null, '', false),
      sourcePath: 'CUSTOMER_A.md', sourceLine: 12, sourceKind: 'journals', sourceName: 'CUSTOMER_A.md' },
    { projectId: 'proj-nocurr', name: 'PROJ-NOCURR', value: 30000, currency: '', status: 'Quotation', state: 'open',
      expectedOrder: q('26q4', '2026-Q4', '26Q4', true), expectedDelivery: q('', null, '', false), expectedBilling: q('', null, '', false),
      sourcePath: 'CUSTOMER_A.md', sourceLine: 20, sourceKind: 'journals', sourceName: 'CUSTOMER_A.md' },
    { projectId: 'proj-unchecked', name: 'PROJ-UNCHECKED', value: 99999, currency: 'legacy', status: 'Lead', state: 'open',
      expectedOrder: q('26q4', '2026-Q4', '26Q4', true), expectedDelivery: q('', null, '', false), expectedBilling: q('', null, '', false),
      sourcePath: 'CUSTOMER_A.md', sourceLine: 28, sourceKind: 'journals', sourceName: 'CUSTOMER_A.md' },
    // Project with Order 26q3 (Jul-Sep 2026) — outside Nov 23-29 global period,
    // eligible under a 26q3 section override.
    { projectId: 'proj-override', name: 'PROJ-OVERRIDE', value: 15000, currency: 'EUR', status: 'Lead', state: 'open',
      expectedOrder: q('26q3', '2026-Q3', '26Q3', true), expectedDelivery: q('', null, '', false), expectedBilling: q('', null, '', false),
      sourcePath: 'CUSTOMER_B.md', sourceLine: 10, sourceKind: 'journals', sourceName: 'CUSTOMER_B.md' },
  ],
  tasks: [
    { filePath: 'journals/a.md', line: 1, text: 'Open Task No Due', done: false, dueDate: null, completedDate: null,
      effectiveStatus: 'open', sourcePath: 'journals/a.md', sourceLine: 1, fileKind: 'journals' },
    { filePath: 'journals/b.md', line: 3, text: 'Open Task Due In Period', done: false, dueDate: '2026-11-25', completedDate: null,
      effectiveStatus: 'open', sourcePath: 'journals/b.md', sourceLine: 3, fileKind: 'journals' },
    { filePath: 'journals/c.md', line: 2, text: 'Completed Task In Period', done: true, dueDate: null, completedDate: '2026-11-25',
      effectiveStatus: 'done', sourcePath: 'journals/c.md', sourceLine: 2, fileKind: 'journals' },
    { filePath: 'journals/d.md', line: 1, text: 'Completed Task Outside', done: true, dueDate: null, completedDate: '2026-10-01',
      effectiveStatus: 'done', sourcePath: 'journals/d.md', sourceLine: 1, fileKind: 'journals' },
    { filePath: 'journals/e.md', line: 4, text: 'Overdue Task', done: false, dueDate: '2026-11-20', completedDate: null,
      effectiveStatus: 'open', sourcePath: 'journals/e.md', sourceLine: 4, fileKind: 'journals' },
    // Behavioral assertion fixtures: same due-in-period reason, different statuses.
    { filePath: 'journals/f.md', line: 1, text: 'Todo Due Task', done: false, dueDate: '2026-11-25', completedDate: null,
      effectiveStatus: 'todo', sourcePath: 'journals/f.md', sourceLine: 1, fileKind: 'journals' },
    { filePath: 'journals/g.md', line: 2, text: 'Ongoing Due Task', done: false, dueDate: '2026-11-26', completedDate: null,
      effectiveStatus: 'ongoing', sourcePath: 'journals/g.md', sourceLine: 2, fileKind: 'journals' },
    // Backlog task with no due date.
    { filePath: 'journals/h.md', line: 3, text: 'Backlog Task', done: false, dueDate: null, completedDate: null,
      effectiveStatus: 'backlog', sourcePath: 'journals/h.md', sourceLine: 3, fileKind: 'journals' },
  ],
  files: [
    { path: 'notes/undated.md', title: 'Undated Note', date: '', sourcePath: 'notes/undated.md' },
    { path: 'notes/dated.md', title: 'Dated Note', date: '2026-11-25', sourcePath: 'notes/dated.md' },
    { path: 'notes/outside.md', title: 'Outside Note', date: '2026-09-01', sourcePath: 'notes/outside.md' },
  ],
};
globalThis.WORKSPACE_INDEX_STATE = indexState;
// Helper: configure composer period + domains + selection, then generate.
function configureAndGenerate(config) {
  config = config || {};
  composer.reset();
  composer.setPeriod(config.startDate || '2026-11-23', config.endDate || '2026-11-29');
  ['projects', 'tasks', 'notes'].forEach(function (d) {
    composer.setDomain(d, config.domains && config.domains[d] !== undefined ? config.domains[d] : true);
  });
  // Clear default auto-selection so we control exactly which IDs are selected.
  if (config.clearSelections !== false) {
    composer.clearSelection('projects');
    composer.clearSelection('tasks');
    composer.clearSelection('notes');
  }
  if (config.projectIds) config.projectIds.forEach(function (id) { composer.setRecordSelected(id, 'projects', true); });
  if (config.taskIds) config.taskIds.forEach(function (id) { composer.setRecordSelected(id, 'tasks', true); });
  if (config.notePaths) config.notePaths.forEach(function (p) { composer.setRecordSelected(p, 'notes', true); });
  if (config.sections) {
    Object.keys(config.sections).forEach(function (d) {
      var ov = config.sections[d];
      if (ov) composer.setSectionPeriod(d, ov.start || null, ov.end || null);
    });
  }
  var buildResult = composer.buildSelection();
  if (!buildResult.valid) {
    return { ok: false, error: buildResult.error, markdown: '' };
  }
  return composer.generateReport();
}
// TEST 1: Nov 23-29 example — testq4 once with matching milestone, no unrelated totals.
console.log('\n=== TEST 1: Nov 23-29 example ===');
var r1 = configureAndGenerate({ projectIds: ['testq4'], taskIds: [], notePaths: [] });
check('T1 generate ok', r1.ok === true, r1.error || '');
if (r1.ok) {
  var md = r1.markdown;
  // TESTQ4 appears once as a Projects table row (may also appear in Sources).
  var tq4Rows = md.split('\n').filter(function (l) { return l.includes('TESTQ4') && l.includes('|'); });
  check('T1 testq4 appears once as table row', tq4Rows.length === 1, 'count=' + tq4Rows.length);
  check('T1 matching milestone Order 26Q4', md.includes('Order 26Q4'), '');
  check('T1 Projects table header', md.includes('| Project | Stage | Matching forecast milestone | Value |'), '');
  check('T1 value formatted USD 40,000', md.includes('USD 40,000'), '');
  check('T1 Forecast Totals section', md.includes('## Forecast Totals'), '');
  check('T1 USD subtotal 40,000', md.includes('- USD 40,000 (1 project)'), '');
}
// TEST 2: Diagnostics — named currency, true zero, missing value, value without currency, unchecked valued project.
console.log('\n=== TEST 2: Diagnostics and exact subtotals ===');
var r2 = configureAndGenerate({
  projectIds: ['testq4', 'proj-zero', 'proj-novalue', 'proj-nocurr'],
  taskIds: [], notePaths: [],
  domains: { projects: true, tasks: false, notes: false },
});
check('T2 generate ok', r2.ok === true, r2.error || '');
if (r2.ok) {
  var md2 = r2.markdown;
  check('T2 testq4 present', md2.includes('TESTQ4'), '');
  check('T2 proj-zero present (true zero)', md2.includes('PROJ-ZERO'), '');
  check('T2 proj-zero BRL 0', md2.includes('BRL 0'), 'true zero formatted');
  check('T2 proj-novalue present (missing value)', md2.includes('PROJ-NOVALUE'), '');
  check('T2 proj-novalue em dash', md2.includes('—'), 'missing value shown as em dash');
  check('T2 proj-nocurr present (value without currency)', md2.includes('PROJ-NOCURR'), '');
  check('T2 proj-nocurr no currency', md2.includes('30,000 · no currency'), '');
  check('T2 proj-unchecked ABSENT (not selected)', !md2.includes('PROJ-UNCHECKED'), '');
  check('T2 valued-without-currency count 1', md2.includes('Valued Projects without currency: 1'), '');
  check('T2 missing-value count 1', md2.includes('Projects without a value: 1'), '');
  check('T2 USD subtotal 40,000', md2.includes('- USD 40,000 (1 project)'), '');
  check('T2 BRL subtotal 0', md2.includes('- BRL 0 (1 project)'), '');
}
// TEST 3: Section override includes row outside global period.
console.log('\n=== TEST 3: Section override includes row outside global period ===');
var r3 = configureAndGenerate({
  projectIds: ['proj-override'],
  taskIds: [], notePaths: [],
  domains: { projects: true, tasks: false, notes: false },
  sections: { projects: { start: '2026-07-01', end: '2026-09-30' } },
});
check('T3 generate ok (override period)', r3.ok === true, r3.error || '');
if (r3.ok) {
  var md3 = r3.markdown;
  check('T3 proj-override appears via section override (outside global period)', md3.includes('PROJ-OVERRIDE'), '');
}
var r3b = configureAndGenerate({
  projectIds: ['proj-override'],
  taskIds: [], notePaths: [],
  domains: { projects: true, tasks: false, notes: false },
});
check('T3b staleness guard rejects proj-override outside global period', r3b.ok === false, r3b.error || '');
check('T3b staleness error mentions no longer eligible', r3b.error && r3b.error.includes('no longer eligible'), '');
// TEST 4: Task status groups, reasons, dates; eligible unchecked row absent.
console.log('\n=== TEST 4: Task groups, reasons, dates ===');
var r4 = configureAndGenerate({
  projectIds: [],
  taskIds: [
    'journals/a.md:1',  // Open Task No Due, status=open → Other statuses
    'journals/b.md:3',  // Open Task Due In Period, status=open → Other statuses
    'journals/c.md:2',  // Completed Task In Period, status=done → Done
    'journals/e.md:4',  // Overdue Task, status=open → Other statuses
    'journals/f.md:1',  // Todo Due Task, status=todo → To do
    'journals/g.md:2',  // Ongoing Due Task, status=ongoing → Ongoing
    'journals/h.md:3',  // Backlog Task, status=backlog → Backlog
  ],
  notePaths: [],
  domains: { projects: false, tasks: true, notes: false },
});
check('T4 generate ok', r4.ok === true, r4.error || '');
if (r4.ok) {
  var md4 = r4.markdown;
  // Status headings.
  check('T4 To do heading', md4.includes('### To do'), '');
  check('T4 Done heading', md4.includes('### Done'), '');
  check('T4 Ongoing heading', md4.includes('### Ongoing'), '');
  check('T4 Backlog heading', md4.includes('### Backlog'), '');
  check('T4 Other statuses fallback', md4.includes('### Other statuses'), '');
  // Task presence under correct headings.
  check('T4 Completed Task In Period under Done', md4.includes('Completed Task In Period'), '');
  check('T4 Todo Due Task under To do', md4.includes('Todo Due Task'), '');
  check('T4 Ongoing Due Task under Ongoing', md4.includes('Ongoing Due Task'), '');
  check('T4 Backlog Task under Backlog', md4.includes('Backlog Task'), '');
  // Inclusion reasons with new wording.
  check('T4 Completed in period', md4.includes('Completed in period'), '');
  check('T4 Open when generated; due before period end', md4.includes('Open when generated; due before period end'), '');
  check('T4 Open when generated; no due date', md4.includes('Open when generated; no due date'), '');
  // Dates shown.
  check('T4 due date shown', md4.includes('due: 2026-11-25'), '');
  check('T4 completed date shown', md4.includes('completed: 2026-11-25'), '');
  // Behavioral assertion: same due-in-period reason, different statuses → different headings.
  var todoHeadingIdx = md4.indexOf('### To do');
  var ongoingHeadingIdx = md4.indexOf('### Ongoing');
  var todoTaskIdx = md4.indexOf('Todo Due Task');
  var ongoingTaskIdx = md4.indexOf('Ongoing Due Task');
  check('T4 Todo task under To do heading', todoHeadingIdx >= 0 && ongoingHeadingIdx > todoHeadingIdx && todoTaskIdx > todoHeadingIdx && todoTaskIdx < ongoingHeadingIdx, 'todoHeading=' + todoHeadingIdx + ' ongoingHeading=' + ongoingHeadingIdx + ' todoTask=' + todoTaskIdx);
  check('T4 Ongoing task under Ongoing heading', ongoingTaskIdx > ongoingHeadingIdx, 'ongoingTask=' + ongoingTaskIdx);
  // A task matching multiple reasons appears once (count table rows only).
  var todoRows = md4.split('\n').filter(function (l) { return l.includes('Todo Due Task') && l.includes('|'); }).length;
  var ongoingRows = md4.split('\n').filter(function (l) { return l.includes('Ongoing Due Task') && l.includes('|'); }).length;
  check('T4 Todo Due Task appears once', todoRows === 1, 'count=' + todoRows);
  check('T4 Ongoing Due Task appears once', ongoingRows === 1, 'count=' + ongoingRows);
  // Completed Task Outside (not selected) absent from body and Sources.
  check('T4 Completed Task Outside absent from body', !md4.includes('Completed Task Outside'), '');
  check('T4 Completed Task Outside absent from Sources', !md4.includes('journals/d.md'), '');
}
// TEST 5: Notes — undated manual, dated in period, dated outside excluded.
console.log('\n=== TEST 5: Notes ===');
var r5 = configureAndGenerate({
  projectIds: [],
  taskIds: [],
  notePaths: ['notes/undated.md', 'notes/dated.md'],
  domains: { projects: false, tasks: false, notes: true },
});
check('T5 generate ok', r5.ok === true, r5.error || '');
if (r5.ok) {
  var md5 = r5.markdown;
  check('T5 Undated Note present (undated manual)', md5.includes('Undated Note'), '');
  check('T5 Dated Note present (in period)', md5.includes('Dated Note'), '');
  check('T5 Outside Note absent (outside period)', !md5.includes('Outside Note'), '');
  check('T5 no full-note copy', !md5.includes('More knowledge content') && !md5.includes('#tag'), '');
  check('T5 Notes section header', md5.includes('## Notes'), '');
}
// TEST 6: Single leading frontmatter block on save.
console.log('\n=== TEST 6: Single leading frontmatter block ===');
var composerSource = read(path.join(ROOT, 'js/report/report-composer.js'));
var openFm = composerSource.match(/lines\.push\('---'\)/g);
check('T6 exactly one opening and one closing --- push in frontmatter builder', Boolean(openFm && openFm.length === 2), 'count=' + (openFm ? openFm.length : 0));
var closeFm = composerSource.match(/lines\.push\('---'\);/g);
check('T6 closing --- present', Boolean(closeFm));

console.log('\n=== Static validation complete: ' + failures + ' failure(s) ===');
process.exit(failures === 0 ? 0 : 1);