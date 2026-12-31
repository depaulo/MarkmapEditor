// e2e UI-A1b — tool row menus not clipped + wrapping, Find toggles, sidebar "where",
// ⤢ from Current Document opens Task Board / Projects filtered to the current file.
const { openApp } = require('./lib/browser.cjs');
let fails = 0;
const check = (name, ok, got) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name} — ${JSON.stringify(got)}`); if (!ok) fails++; };

(async () => {
  // ---------- A: narrow window, no workspace ----------
  let { browser, page, errors } = await openApp('', { viewport: { width: 760, height: 700 } });
  page.on('dialog', (d) => d.accept());
  await page.waitForSelector('.cm-content', { timeout: 15000 }).catch(() => {});
  console.log('editor: ' + (await page.evaluate(() => (document.querySelector('.cm-content') ? 'CodeMirror' : 'textarea fallback'))));
  await page.waitForFunction(() => !!globalThis.MME_EDITOR_BAR && !!globalThis.MME_EDITOR_DISPLAY, null, { timeout: 20000 }).catch(() => {});
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);

  const row = await page.evaluate(() => {
    const bar = document.getElementById('mmeEdBar'); const br = bar.getBoundingClientRect();
    const btns = [...bar.querySelectorAll('.mmeEdBarBtn')].filter((b) => b.textContent.trim());
    return { n: btns.length, inside: btns.every((b) => { const r = b.getBoundingClientRect(); return r.width > 0 && r.right <= br.right + 1 && r.left >= br.left - 1; }), h: Math.round(br.height) };
  });
  check('narrow editor: every tool button visible inside the row (wraps)', row.n === 10 && row.inside, row);

  await page.click('#mmeEdBar button[title=Heading]'); await page.waitForTimeout(150);
  const menu = await page.evaluate(() => {
    const m = document.querySelector('.mmeEdBarMenu'); if (!m) return { open: false };
    const it = m.querySelector('button:nth-child(2)'); const r = it.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { open: true, onBody: m.parentElement === document.body, reachable: hit === it || it.contains(hit) };
  });
  check('H ▾ menu is on top and reachable (not clipped)', menu.open && menu.onBody && menu.reachable, menu);
  await page.keyboard.press('Escape'); await page.waitForTimeout(100);
  check('Esc closes the menu', !(await page.evaluate(() => MME_EDITOR_BAR.menuOpen())), 'closed');
  await page.click('#mmeEdBar button[title^="More"]'); await page.waitForTimeout(150);
  const more = await page.evaluate(() => { const m = document.querySelector('.mmeEdBarMenu'); if (!m) return null; const it = m.querySelector('button'); const r = it.getBoundingClientRect(); const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return hit === it || it.contains(hit); });
  check('More ▾ menu reachable', more === true, more);
  await page.keyboard.press('Escape');

  await page.click('#mmeEdBar button[title^="Find"]'); await page.waitForTimeout(200);
  const f1 = await page.evaluate(() => ({ open: MME_EDITOR_DISPLAY.searchOpen(), x: !!document.querySelector('.cm-search button[name=close]')?.offsetParent }));
  check('Find opens search with a visible ×', f1.open && f1.x, f1);
  await page.click('#mmeEdBar button[title^="Find"]'); await page.waitForTimeout(200);
  check('Find again closes search', !(await page.evaluate(() => MME_EDITOR_DISPLAY.searchOpen())), 'closed');

  const sb = await page.evaluate(() => ({
    where: document.querySelector('#mmeSbDocCard .mmeSbDocWhere')?.textContent || '',
    btns: [...document.querySelectorAll('#mmeSbActions .mmeSbAct span')].map((s) => s.textContent),
  }));
  check('sidebar: "Standalone file" + New · Open file · Workspace', sb.where === 'Standalone file' && sb.btns.join('|') === 'New|Open file|Workspace', sb);
  check('no page errors (A)', errors.length === 0, errors);
  await browser.close();

  // ---------- B: workspace fixture ----------
  ({ browser, page, errors } = await openApp('?mme-fixture=projects-review'));
  page.on('dialog', (d) => d.accept());
  await page.waitForFunction(() => !!globalThis.WORKSPACE_INDEX_STATE?.ready && !!globalThis.MME_SB_OPEN_SCOPED && !!globalThis.MME_TASK_BOARD, null, { timeout: 20000 }).catch(() => {});
  const p = await page.evaluate(() => MME_TASK_BOARD.availableSourcePaths(WORKSPACE_INDEX_STATE)[0] || '');
  await page.evaluate((path) => { WORKSPACE_STATE.activeFile = Object.assign({}, WORKSPACE_STATE.activeFile || {}, { path }); }, p);
  await page.evaluate(() => { const c = document.getElementById('mmeSbDocCard'); if (c) c.dataset.k = ''; globalThis.MME_SIDEBAR?.refresh?.(); });
  await page.waitForTimeout(600);
  const where = await page.evaluate(() => document.querySelector('#mmeSbDocCard .mmeSbDocWhere')?.textContent || '');
  check('sidebar: "Workspace · <name>"', /^Workspace · /.test(where), where);

  await page.evaluate(() => MME_SB_OPEN_SCOPED('tasks')); await page.waitForTimeout(500);
  const tsrc = await page.evaluate(() => document.getElementById('mmeTaskBoardSourceFilter')?.value);
  check('⤢ Tasks opens Task Board filtered to the current file', !!p && tsrc === p, { p, tsrc });
  await page.evaluate(() => document.getElementById('mmeTaskBoardClose')?.click()); await page.waitForTimeout(300);
  await page.evaluate(() => document.getElementById('workspaceTaskBoardBtn')?.click()); await page.waitForTimeout(500);
  const tall = await page.evaluate(() => ({ v: document.getElementById('mmeTaskBoardSourceFilter')?.value, open: document.getElementById('mmeTaskBoard')?.hidden === false }));
  check('Workspace Task Board button shows all sources', tall.open && tall.v === '', tall);
  await page.evaluate(() => document.getElementById('mmeTaskBoardClose')?.click()); await page.waitForTimeout(300);

  const pp = await page.evaluate(() => { const pr = (WORKSPACE_INDEX_STATE.projects || []).find((x) => x && (x.sourcePath || x.filePath)); return pr ? (pr.sourcePath || pr.filePath) : ''; });
  await page.evaluate((path) => { WORKSPACE_STATE.activeFile = Object.assign({}, WORKSPACE_STATE.activeFile || {}, { path }); MME_SB_OPEN_SCOPED('projects'); }, pp);
  await page.waitForTimeout(800);
  const psrc = await page.evaluate(() => MME_PROJECTS_VIEW.getViewState().filters.source);
  check('⤢ Projects opens Projects filtered to the current file', !!pp && psrc === pp, { pp, psrc });

  // UI-A2 regression, with REAL clicks: back to the Workspace, then the Workspace Projects
  // button must open Projects for ALL sources (no leftover current-file filter).
  for (const sel of ['#btnWelcomeContinue', '#btnWelcomeClose']) { if (await page.locator(sel).isVisible().catch(() => false)) await page.locator(sel).click(); }
  await page.click('.projectsReturnAction', { timeout: 8000 });
  await page.waitForTimeout(600);
  if (!(await page.locator('#workspaceProjectsOpenButton').isVisible())) await page.click('[data-workspace-panel-toggle="projects"]', { timeout: 5000 });
  await page.click('#workspaceProjectsOpenButton', { timeout: 8000 });
  await page.waitForSelector('.projectsReturnAction', { state: 'visible', timeout: 8000 });
  const pall = await page.evaluate(() => ({ view: MME_PROJECTS_VIEW.getViewState().filters.source, select: document.querySelector('.projectsFilterSelect[data-filter="source"]')?.value }));
  check('Workspace Projects button (real click) opens all sources', pall.view === '' && pall.select === '', pall);

  check('no page errors (B)', errors.length === 0, errors);
  await browser.close();
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
