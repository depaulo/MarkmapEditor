'use strict';
// K2 — tests the REAL classifyTaskForPeriod + one-word Why (sources extracted from the app files).
const fs = require('fs'); const path = require('path'); const vm = require('vm');
const root = path.join(__dirname, '..');
const comp = fs.readFileSync(path.join(root, 'js/report/report-composer.js'), 'utf8');
const grab = (re, name) => { const m = comp.match(re); if (!m) throw new Error('cannot find ' + name); return m[0]; };
const src = [
  grab(/function parseIsoDate\(dateStr\) \{[\s\S]*?\n  \}\n/, 'parseIsoDate'),
  grab(/function isDateWithinInclusivePeriod\(dateStr, period\) \{[\s\S]*?\n  \}\n/, 'isDateWithinInclusivePeriod'),
  grab(/function classifyTaskForPeriod\(task, period, noteDate\) \{[\s\S]*?\n\}\n/, 'classifyTaskForPeriod'),
].join('\n');
const sb = {}; vm.createContext(sb); vm.runInContext(src + '\nthis.classify = classifyTaskForPeriod;', sb);
const layout = fs.readFileSync(path.join(root, 'js/report/report-layout.js'), 'utf8');
const lsb = { globalThis: {} }; lsb.globalThis = lsb; vm.createContext(lsb); vm.runInContext(layout, lsb);
const L = lsb.MME_REPORT_LAYOUT;
const P = { startDate: '2026-12-22', endDate: '2026-12-28', status: 'complete' };
const DEF = ['ongoing', 'completed-in-period', 'created-in-period', 'due-in-period', 'overdue-at-period-end'];
let fails = 0;
const run = (name, task, note, wantSel, wantWhy) => {
  const c = sb.classify(task, P, note);
  const sel = String(task.effectiveStatus || '') !== 'backlog' && DEF.some((r) => c.matchReasons.indexOf(r) >= 0);
  const why = L ? L.whyWord('tasks', { matchReasons: c.matchReasons }) : '(no layout)';
  const ok = sel === wantSel && (!wantWhy || why === wantWhy);
  console.log((ok ? 'PASS ' : 'FAIL ') + name + ' — sel=' + sel + ' why=' + why + ' reasons=' + JSON.stringify(c.matchReasons));
  if (!ok) fails++;
};
run('ongoing always', { done: false, effectiveStatus: 'ongoing' }, '2026-01-01', true, 'Ongoing');
run('done in period', { done: true, completedDate: '2026-12-23' }, '', true, 'Done');
run('done before period → out', { done: true, completedDate: '2026-12-01' }, '', false);
run('new: opened in period', { done: false, effectiveStatus: 'todo', openedDate: '2026-12-24' }, '', true, 'New');
run('new: note date in period (no opened)', { done: false, effectiveStatus: 'todo' }, '2026-12-22', true, 'New');
run('old to-do, no dates → listed, not ticked', { done: false, effectiveStatus: 'todo' }, '2026-10-14', false, 'Open');
run('due in period', { done: false, effectiveStatus: 'todo', dueDate: '2026-12-27' }, '', true, 'Due');
run('overdue', { done: false, effectiveStatus: 'todo', dueDate: '2026-12-01' }, '', true, 'Overdue');
run('backlog overdue → not ticked', { done: false, effectiveStatus: 'backlog', dueDate: '2026-12-01' }, '', false);
run('ongoing + overdue → Overdue wins', { done: false, effectiveStatus: 'ongoing', dueDate: '2026-12-01' }, '', true, 'Overdue');
process.exit(fails ? 1 : 0);
