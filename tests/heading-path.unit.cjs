'use strict';
// C1b — tests the REAL js/workspace/task-context.js (loaded in a vm sandbox).
const fs = require('fs'); const path = require('path'); const vm = require('vm');
const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'workspace', 'task-context.js'), 'utf8');
const sb = {}; sb.globalThis = sb; vm.createContext(sb); vm.runInContext(src, sb);
const C = sb.MME_TASK_CONTEXT;
let fails = 0;
const check = (n, got, want) => { const ok = got === want; console.log((ok ? 'PASS' : 'FAIL') + ' ' + n + ' — got ' + JSON.stringify(got)); if (!ok) fails++; };
const H = [{ level: 1, text: 'Top', line: 1 }, { level: 2, text: 'A', line: 2 }, { level: 3, text: 'A1', line: 3 }, { level: 2, text: 'B', line: 10 }];
check('sibling heading resets path', C.headingPathAt(H, 12), 'B');
check('nested path', C.headingPathAt(H, 5), 'A › A1');
check('H1 only → empty', C.headingPathAt([{ level: 1, text: 'Top', line: 1 }], 5), '');
const t = C.compute(H, [{ line: 12, raw: '- [ ] x', text: 'x' }]).get(12);
check('compute agrees with headingPathAt', t.breadcrumb, 'B');
process.exit(fails ? 1 : 0);
