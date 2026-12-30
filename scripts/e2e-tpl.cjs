// e2e TPL — New note window (Today / Named + templates), workspace templates/,
// type header, sidebar buttons, Welcome accent, Quick guide, Playground.
const { openApp } = require('./lib/browser.cjs');
const fs = require('fs'), path = require('path');
let fails = 0;
const check = (name, ok, got) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name} — ${JSON.stringify(got)}`); if (!ok) fails++; };
const PG = fs.readFileSync(path.join(__dirname, '..', 'docs', 'starter', 'playground.md'), 'utf8');
const ymd = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })();

(async () => {
  // ---------- A: first start, no workspace ----------
  const { browser, page, errors } = await openApp('');
  page.on('dialog', (d) => d.accept());
  await page.waitForFunction(() => !!globalThis.MME_NEWNOTE && !!globalThis.MME_START, null, { timeout: 20000 });
  await page.evaluate(() => {
    globalThis.__edText = () => (window.__cmGetText ? window.__cmGetText() : document.getElementById('md').value);
  });
  console.log('editor: ' + (await page.evaluate(() => (document.querySelector('.cm-content') ? 'CodeMirror' : 'textarea fallback'))));

  // Playground source and shape
  const pg = await page.evaluate(() => MME_START.PLAYGROUND);
  check('playground: app copy equals docs/starter/playground.md', pg === PG, pg.length + '/' + PG.length);
  const h2 = (() => { let inFence = false; const out = []; for (const l of PG.split('\n')) { if (/^(```|````)/.test(l)) inFence = !inFence; else if (!inFence && /^## /.test(l)) out.push(l); } return out; })();
  check('playground: exactly 5 main branches (## outside code)', h2.length === 5, h2);
  check('playground: has Project:, tasks, #p1, [[link]], type header example', /Project: .*\[\d+ [A-Z]{3}\]/.test(PG) && /- \[ \]/.test(PG) && /#p1/.test(PG) && /\[\[Customer A\]\]/.test(PG) && /type: meeting/.test(PG), true);

  // Welcome + first-run Playground
  await page.waitForSelector('#welcomeOverlay:not([hidden])', { timeout: 10000 });
  await page.waitForFunction(() => /^# Playground/.test(__edText()), null, { timeout: 15000 }).catch(() => {});
  const first = await page.evaluate(() => ({ text: __edText().split('\n')[0], title: document.title }));
  check('first start: Playground opened behind Welcome (unsaved)', first.text === '# Playground', first);
  const wel = await page.evaluate(() => ({
    newLabel: document.querySelector('#btnWelcomeNew .mmeWelActLabel')?.textContent,
    cards: document.querySelectorAll('#welcomeTiles .mmeWelCard pre').length,
    guide: !!document.getElementById('btnWelcomeGuide'), play: !!document.getElementById('btnWelcomePlayground'),
    sub: document.querySelector('.mmeWelSub')?.textContent || '',
  }));
  check('welcome: New note + 3 example cards + Quick guide + Playground, says Markdown', wel.newLabel === 'New note' && wel.cards === 3 && wel.guide && wel.play && /Markdown/.test(wel.sub), wel);
  const col = await page.evaluate(() => {
    const ic = document.querySelector('#btnWelcomeOpenFile .mmeWelActIcon');
    const before = getComputedStyle(ic).color;
    document.documentElement.style.setProperty('--mme-accent', 'rgb(200, 30, 90)');
    const after = getComputedStyle(ic).color;
    document.documentElement.style.removeProperty('--mme-accent');
    return { before, after };
  });
  check('welcome: icons follow the accent (no fixed colours)', col.after === 'rgb(200, 30, 90)' && col.before !== col.after, col);

  // Quick guide from Welcome
  await page.click('#btnWelcomeGuide');
  await page.waitForSelector('#mmeGuide:not([hidden])');
  const g = await page.evaluate(() => [...document.querySelectorAll('#mmeGuide .mmeGuideCard h3')].map((h) => h.textContent));
  check('quick guide: six cards', g.join('|') === 'Markdown|Map|Tasks|Projects|Links|Report', g);
  await page.keyboard.press('Escape');
  check('quick guide: Esc closes', await page.evaluate(() => document.getElementById('mmeGuide').hidden), true);

  // Sidebar: same 3 buttons (no workspace)
  const sbNone = await page.evaluate(() => [...document.querySelectorAll('#mmeSbActions .mmeSbAct span')].map((s) => s.textContent));
  check('sidebar (no workspace): New · Open file · Open workspace', sbNone.join('|') === 'New|Open file|Open workspace', sbNone);

  // New → Named without workspace
  await page.evaluate(() => MME_NEWNOTE.open('named'));
  await page.waitForSelector('#mmeNewNote:not([hidden])');
  const opts = await page.evaluate(() => [...document.querySelectorAll('#mmeNNTemplate option')].map((o) => o.value));
  check('window: built-in templates', opts.join('|') === 'empty|capture|meeting|review|project', opts);
  await page.fill('#mmeNNName', 'a/b');
  await page.click('#mmeNNGo');
  const bad = await page.evaluate(() => ({ err: document.getElementById('mmeNNError').textContent, open: !document.getElementById('mmeNewNote').hidden }));
  check('named: invalid name refused, window stays open', /characters/.test(bad.err) && bad.open, bad);
  await page.fill('#mmeNNName', 'Reunião ALIBABA');
  await page.selectOption('#mmeNNTemplate', 'meeting');
  const info = await page.evaluate(() => document.getElementById('mmeNNInfo').textContent);
  check('named: preview shows file + type', /Reunião ALIBABA\.md/.test(info) && /type: meeting/.test(info), info);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(600);
  const t1 = await page.evaluate(() => __edText());
  check('named (no workspace): header = type + date only, then template', t1.startsWith(`---\ntype: meeting\ndate: ${ymd}\n---\n\n# Reunião ALIBABA\n`) && !/tags:|title:|created:/.test(t1.split('---')[1]), t1.slice(0, 90));
  check('named (no workspace): file name', await page.evaluate(() => (typeof currentFileName !== 'undefined' ? currentFileName : '')) === 'Reunião ALIBABA.md', await page.evaluate(() => (typeof currentFileName !== 'undefined' ? currentFileName : '')));

  // Alt+N → window remembers Named; switch to Today, Enter
  await page.keyboard.press('Alt+KeyN');
  await page.waitForSelector('#mmeNewNote:not([hidden])');
  check('Alt+N opens the window on the last tab', await page.evaluate(() => document.getElementById('mmeNewNote').dataset.tab), 'named');
  await page.click('[data-nn-tab="today"]');
  const tdef = await page.evaluate(() => document.getElementById('mmeNNTemplate').value);
  check('today: default template Capture', tdef === 'capture', tdef);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(600);
  const t2 = await page.evaluate(() => __edText());
  check('today (no workspace): type only + Capture body', t2.startsWith(`---\ntype: note\n---\n\n# ${ymd}\n\n## Notes`), t2.slice(0, 60));

  // ---------- B: workspace in the browser private file system ----------
  await page.evaluate(async () => {
    const root = await navigator.storage.getDirectory();
    try { await root.removeEntry('mmetpl', { recursive: true }); } catch {}
    const ws = await root.getDirectoryHandle('mmetpl', { create: true });
    const notes = await ws.getDirectoryHandle('notes', { create: true });
    const tpl = await ws.getDirectoryHandle('templates', { create: true });
    const w = await (await tpl.getFileHandle('Site visit.md', { create: true })).createWritable();
    await w.write('---\ntype: visit\ncustomer: Customer A\ndate: 2000-01-01\n---\n\n# {{title}}\n\nVisited on {{date}}\n'); await w.close();
    const st = globalThis.WORKSPACE_STATE;
    st.rootHandle = ws; st.rootName = 'mmetpl'; st.folders.notes = notes; st.files.notes = [];
    globalThis.updateWorkspaceUiState?.();
    globalThis.__tplRead = async (name) => { try { return await (await (await notes.getFileHandle(name)).getFile()).text(); } catch { return null; } };
  });
  await page.waitForTimeout(500);
  await page.evaluate(() => MME_NEWNOTE.open('named'));
  await page.waitForSelector('#mmeNewNote:not([hidden])');
  const wsOpts = await page.evaluate(() => ({ group: document.querySelector('#mmeNNTemplate optgroup')?.label, last: [...document.querySelectorAll('#mmeNNTemplate option')].pop()?.value }));
  check('workspace: templates/ listed under Your templates', wsOpts.group === 'Your templates (templates/)' && wsOpts.last === 'ws:Site visit.md', wsOpts);
  await page.fill('#mmeNNName', 'Visit Customer A');
  await page.selectOption('#mmeNNTemplate', 'ws:Site visit.md');
  await page.check('#mmeNNKnowledge');
  await page.click('#mmeNNGo');
  await page.waitForFunction(() => document.getElementById('mmeNewNote').hidden, null, { timeout: 8000 }).catch(() => {});
  const f1 = await page.evaluate(() => __tplRead('Visit Customer A.md'));
  check('workspace named: file written with template type, date, knowledge, kept header line, {{title}}/{{date}}', f1 === `---\ntype: visit\ndate: ${ymd}\nknowledge: true\ncustomer: Customer A\n---\n\n# Visit Customer A\n\nVisited on ${ymd}\n`, f1);
  await page.evaluate(() => MME_NEWNOTE.open('named'));
  await page.fill('#mmeNNName', 'Visit Customer A');
  await page.click('#mmeNNGo');
  await page.waitForTimeout(400);
  const dup = await page.evaluate(() => document.getElementById('mmeNNError').textContent);
  check('workspace named: existing name refused (never overwritten)', /already exists/.test(dup), dup);
  await page.keyboard.press('Escape');

  await page.evaluate(() => MME_NEWNOTE.open('today'));
  await page.waitForSelector('#mmeNewNote:not([hidden])');
  await page.selectOption('#mmeNNTemplate', 'empty');
  await page.click('#mmeNNGo');
  await page.waitForTimeout(1200);
  const f2 = await page.evaluate((n) => __tplRead(n), ymd + '.md');
  check('workspace today: notes/<today>.md with type only + template', f2 === `---\ntype: note\n---\n\n# ${ymd}\n\n`, f2);
  await page.evaluate(() => MME_NEWNOTE.open('today'));
  await page.waitForSelector('#mmeNewNote:not([hidden])');
  const again = await page.evaluate(() => ({ dis: document.getElementById('mmeNNTemplate').disabled, go: document.getElementById('mmeNNGo').textContent, info: document.getElementById('mmeNNInfo').textContent }));
  check('workspace today again: opens existing, template off', again.dis && again.go === 'Open today' && /already exists/.test(again.info), again);
  await page.keyboard.press('Escape');
  const sbWs = await page.evaluate(() => ({ b: [...document.querySelectorAll('#mmeSbActions .mmeSbAct span')].map((s) => s.textContent), sw: !!document.getElementById('mmeSbSwitchWs') }));
  check('sidebar (workspace): same 3 buttons, no extra switch icon', sbWs.b.join('|') === 'New|Open file|Open workspace' && !sbWs.sw, sbWs);

  // ⋯ menu + Playground reopen
  await page.evaluate(() => MME_NEWNOTE.openPlayground());
  await page.waitForTimeout(400);
  check('Playground reopens from ⋯ / guide', await page.evaluate(() => __edText().startsWith('# Playground')), true);
  check('no page errors', errors.length === 0, errors);
  await browser.close();
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
