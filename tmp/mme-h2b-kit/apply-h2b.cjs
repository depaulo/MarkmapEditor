#!/usr/bin/env node
// H2b patcher — all-or-nothing. Run from the repo root: node <kit>/apply-h2.cjs
// Every anchor must match exactly once, and new files must not exist yet;
// otherwise NOTHING is written.
const fs = require('fs'), path = require('path');
const kit = __dirname, root = process.cwd();
const edits = JSON.parse(fs.readFileSync(path.join(kit, 'edits-h2b.json'), 'utf8'));
const newFiles = [];
const problems = [], out = {};
for (const e of edits) {
  const p = path.join(root, e.file);
  if (!fs.existsSync(p)) { problems.push(`missing file ${e.file}`); continue; }
  const src = out[e.file] ?? fs.readFileSync(p, 'utf8');
  if (e.guard && src.includes(e.guard)) { problems.push(`${e.file}: already applied ("${e.why}")`); continue; }
  const n = src.split(e.find).length - 1;
  if (n !== 1) { problems.push(`${e.file}: anchor "${e.why}" found ${n}× (need 1)`); continue; }
  out[e.file] = src.replace(e.find, () => e.replace);
}
for (const f of newFiles) if (fs.existsSync(path.join(root, f))) problems.push(`already exists: ${f}`);
if (problems.length) { console.error('H2b NOT APPLIED — nothing written:\n  ' + problems.join('\n  ')); process.exit(1); }
for (const [f, s] of Object.entries(out)) fs.writeFileSync(path.join(root, f), s);
for (const f of newFiles) { fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); fs.copyFileSync(path.join(kit, 'files', f), path.join(root, f)); }
console.log(`H2b applied: ${edits.length} edits in ${Object.keys(out).length} files + ${newFiles.length} new files.`);
