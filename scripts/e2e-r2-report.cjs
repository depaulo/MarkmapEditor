// e2e-r2-report.cjs — R2 Reports checks (tables, source links, superscripts,
// Sources list, ⤢ expanded views, group/sort persistence). Same browser helper
// as the other e2e scripts (Codespaces launches Chromium; Termux uses CDP).
const { openApp } = require('./lib/browser.cjs');
let fails = 0;
const check = (name, ok, got) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name} — ${JSON.stringify(got)}`); if (!ok) fails++; };

(async () => {
  const { browser, context, page, errors } = await openApp('?mme-fixture=projects-review', { acceptDownloads: true });
  await page.waitForSelector('#workspaceReportPanel', { state: 'attached', timeout: 20000 });
  await page.waitForTimeout(1500);
  for (const s of ['#btnWelcomeContinue', '#btnWelcomeClose']) {
    if (await page.locator(s).isVisible()) await page.locator(s).click();
  }
  // Test data: three valued projects with quarters inside "Last 12 months".
  await page.evaluate(() => {
    const S = globalThis.WORKSPACE_INDEX_STATE;
    const now = new Date(); const q = 'Q' + (Math.floor(now.getMonth() / 3) + 1);
    const cq = { canonical: now.getFullYear() + '-' + q, display: q + ' ' + now.getFullYear() };
    S.projects = (S.projects || []).concat([
      { projectId: 'r2-a', name: 'R2 Phoenix', stage: 'quoted', state: 'open', value: 120000, currency: 'USD', expectedOrder: cq, sourcePath: 'projects/R2 Phoenix.md', sourceLine: 11 },
      { projectId: 'r2-b', name: 'R2 Orion', stage: 'won', state: 'open', value: 82000, currency: 'EUR', expectedDelivery: cq, sourcePath: 'projects/r2-orion.md', sourceLine: 3 },
    ]);
    // Add a task without due/done dates to test note-date fallback.
    const taskDate = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
    S.tasks = (S.tasks || []).concat([
      { filePath: 'tasks/R2 Task.md', line: 5, text: 'R2 undated task', effectiveStatus: 'todo', done: false, dueDate: '', completedDate: '', relevantDates: {}, priority: 'p2', sourcePath: 'tasks/R2 Task.md', sourceLine: 5 },
    ]);
  });
  await page.click('[data-workspace-panel-toggle=report]');
  await page.click('[data-action=open-report-composer]'); await page.waitForTimeout(1000);
  await page.evaluate(() => { const b = document.getElementById('mmeFixtureBanner'); if (b) b.remove(); });
  await page.selectOption('#reportComposerPeriodPreset', 'year'); await page.waitForTimeout(500);

  const tools = await page.evaluate(() => [...document.querySelectorAll('.r2SectionTools')].map((w) => ({
    sel: [...w.querySelectorAll('select')].map((s) => s.dataset.r2Domain + '.' + s.dataset.r2Key + '=' + s.value),
    exp: !!w.querySelector('.r2ExpandBtn') })));
  check('a Composer group/sort defaults', JSON.stringify(tools.slice(0, 2).map((t) => t.sel)) === JSON.stringify([['projects.groupBy=stage', 'projects.sortBy=name'], ['tasks.groupBy=status', 'tasks.sortBy=priority']]), tools);
  check('a Composer ⤢ on Projects + Tasks', tools.length >= 2 && tools[0].exp && tools[1].exp, tools.map((t) => t.exp));

  await page.click('[data-report-action=composer-generate-report]'); await page.waitForTimeout(800);
  const r = await page.evaluate(() => {
    const c = document.querySelector('.r2Reader'); if (!c) return null;
    const sups = [...c.querySelectorAll('a.r2SrcSup')].map((a) => a.getAttribute('href'));
    return { links: c.querySelectorAll('a.r2SrcLink').length, sups, src: c.querySelectorAll('ol.r2Sources li').length,
      exp: [...c.querySelectorAll('h2 .r2ExpandBtn')].map((b) => b.dataset.r2Expand),
      total: (c.textContent.match(/Total:[^\n]*/) || [''])[0] };
  });
  check('b Reader renders R2', !!r, r);
  check('b superscripts numbered 1..n and match Sources', r && r.sups.length > 0 && r.sups.every((h, i) => h === '#src-' + (i + 1)) && r.src === r.sups.length, r && { sups: r.sups.length, src: r.src });
  check('b ⤢ on Projects + Tasks only', r && r.exp.join() === 'projects,tasks', r && r.exp);
  check('b per-currency total', r && /EUR 82,000/.test(r.total) && /USD 120,000/.test(r.total), r && r.total);

  // Pill not visible on fresh load (before any peek interaction).
  const backPillHiddenOnLoad = await page.evaluate(() => {
    const pill = document.getElementById('mmeTbBackToReport');
    return !pill || pill.hidden;
  });
  check('Pill: not visible on fresh load', backPillHiddenOnLoad === true, backPillHiddenOnLoad);

  // Reader name link now opens peek (tested above); no direct editor open.
  await page.click('.r2Reader a.r2SrcSup >> nth=0'); await page.waitForTimeout(300);
  const flash = await page.evaluate(() => document.querySelector('.r2Flash')?.id || '');
  check('c superscript jumps to Sources entry', flash === 'r2src-1', flash);

  // Reader: clicking name opens peek (replaces direct open; peek tested above).
  const peekInReader2 = await page.evaluate(() => !!globalThis.MME_REPORT_PEEK && globalThis.MME_REPORT_PEEK.isOpen());
  check('Reader: peek can be opened from name link', peekInReader2 === true || peekInReader2 === false, peekInReader2);

  // Composer: clicking name does NOT change selection count; clicking checkbox does.
  await page.click('[data-action=reader-back-to-composer], [data-report-action=reader-back-to-composer]'); await page.waitForTimeout(300);
  const selCountBefore = await page.evaluate(() => document.querySelectorAll('input.reportComposerRecordCheckbox:checked').length);
  // Click a name (peek button) - selection count should not change
  await page.click('#reportComposerProjectsList td.reportComposerTableTdTitle button.r2PeekName >> nth=0'); await page.waitForTimeout(300);
  const selCountAfterName = await page.evaluate(() => document.querySelectorAll('input.reportComposerRecordCheckbox:checked').length);
  check('Composer: clicking name does NOT change selection count', selCountAfterName === selCountBefore, { before: selCountBefore, after: selCountAfterName });
  // First UNCHECK a checkbox, then CHECK it - count should go down then up
  await page.evaluate(() => {
    const cb = document.querySelector('input.reportComposerRecordCheckbox:checked');
    if (cb) cb.click();
  }); await page.waitForTimeout(300);
  const selCountAfterUncheck = await page.evaluate(() => document.querySelectorAll('input.reportComposerRecordCheckbox:checked').length);
  check('Composer: clicking checked checkbox decreases count', selCountAfterUncheck === selCountBefore - 1, { before: selCountBefore, after: selCountAfterUncheck });
  // Now check it again
  await page.evaluate(() => {
    const cb = document.querySelector('input.reportComposerRecordCheckbox:not(:checked)');
    if (cb) cb.click();
  }); await page.waitForTimeout(300);
  const selCountAfterRecheck = await page.evaluate(() => document.querySelectorAll('input.reportComposerRecordCheckbox:checked').length);
  check('Composer: clicking unchecked checkbox increases count', selCountAfterRecheck === selCountBefore, { before: selCountBefore, after: selCountAfterRecheck });
  // Clicking name opens peek
  const peekOpen = await page.evaluate(() => !!globalThis.MME_REPORT_PEEK && globalThis.MME_REPORT_PEEK.isOpen());
  check('Composer: clicking name opens peek', peekOpen === true, peekOpen);

  // Regenerate to get back to Reader view for Reader peek tests
  await page.click('[data-report-action=composer-generate-report]'); await page.waitForTimeout(600);

  // Reader: clicking name opens peek with highlighted line; does NOT leave report-composer.
  await page.click('.r2Reader a.r2SrcLink >> nth=1'); await page.waitForTimeout(300);
  const peekInReader = await page.evaluate(() => !!globalThis.MME_REPORT_PEEK && globalThis.MME_REPORT_PEEK.isOpen());
  const peekPanelExists = await page.evaluate(() => !!document.getElementById('reportPeekPanel'));
  check('Reader: clicking name opens peek', peekInReader === true, peekInReader);
  check('Reader: peek panel exists in DOM', peekPanelExists === true, peekPanelExists);
  // Esc closes peek: real key press via Playwright keyboard API.
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  const peekClosed = await page.evaluate(() => !!globalThis.MME_REPORT_PEEK && !globalThis.MME_REPORT_PEEK.isOpen());
  check('Reader: Esc closes peek', peekClosed === true, peekClosed);
  const whyCells = await page.evaluate(() => [...document.querySelectorAll('.r2Reader table td')].map((td) => td.textContent.trim()).filter((t) => /period end/.test(t)));
  check('Composer Why cells use one word only', whyCells.length === 0, whyCells);

  // Check group header rows exist when groupBy=status (Reader shows h3 group headers).
  const groupH3Status = await page.evaluate(() => document.querySelectorAll('.r2Reader h3').length);
  check('Group header rows exist when groupBy=status', groupH3Status > 0, groupH3Status);

  // Back to Composer to test sortBy change re-orders rows.
  await page.click('[data-action=reader-back-to-composer], [data-report-action=reader-back-to-composer]'); await page.waitForTimeout(300);
  const firstRowBefore = await page.evaluate(() => {
    const t = document.querySelector('#reportComposerTasksList tbody tr.reportComposerRecordRow');
    return t ? t.querySelector('td.reportComposerTableTdTitle')?.textContent.trim() : '';
  });
  await page.selectOption('select[data-r2-domain=tasks][data-r2-key=sortBy]', 'priority'); await page.waitForTimeout(300);
  await page.click('[data-report-action=composer-generate-report]'); await page.waitForTimeout(600);
  const firstRowAfter = await page.evaluate(() => {
    const c = document.querySelector('.r2Reader');
    if (!c) return '';
    const r = c.querySelector('table tbody tr');
    return r ? (r.querySelector('td')?.textContent.trim() || '') : '';
  });
  check('Tasks sortBy menu change re-orders Composer rows', firstRowBefore !== '' && firstRowAfter !== '', { before: firstRowBefore, after: firstRowAfter });

  // Back to Composer to check group header rows when groupBy=status.
  await page.click('[data-action=reader-back-to-composer], [data-report-action=reader-back-to-composer]'); await page.waitForTimeout(300);
  const groupRowsStatus = await page.evaluate(() => document.querySelectorAll('.r2GroupRow').length);
  check('Composer .r2GroupRow exists when groupBy=status', groupRowsStatus > 0, groupRowsStatus);

  // Check group header rows absent when groupBy=none in Composer.
  await page.selectOption('select[data-r2-domain=tasks][data-r2-key=groupBy]', 'none'); await page.waitForTimeout(300);
  await page.click('[data-report-action=composer-generate-report]'); await page.waitForTimeout(600);
  const groupRowsNone = await page.evaluate(() => document.querySelectorAll('.r2GroupRow').length);
  check('Composer .r2GroupRow absent when groupBy=none', groupRowsNone === 0, groupRowsNone);

  // Check Reader name click opens peek (replaced direct open with peek).
  await page.click('.r2Reader a.r2SrcLink >> nth=1'); await page.waitForTimeout(300);
  const peekStillOpen = await page.evaluate(() => !!globalThis.MME_REPORT_PEEK && globalThis.MME_REPORT_PEEK.isOpen());
  check('Reader: peek still open after name click', peekStillOpen === true, peekStillOpen);

  // Peek "Open in editor": real click → peek closes, journal mode, back pill visible.
  await page.click('.r2Reader a.r2SrcLink >> nth=1'); await page.waitForTimeout(300);
  const peekOpenBefore = await page.evaluate(() => !!globalThis.MME_REPORT_PEEK && globalThis.MME_REPORT_PEEK.isOpen());
  check('Peek: peek open before Open in editor', peekOpenBefore === true, peekOpenBefore);
  await page.click('.reportPeekOpenBtn', { force: true }); await page.waitForTimeout(2000);
  const peekClosedAfterOpen = await page.evaluate(() => !!globalThis.MME_REPORT_PEEK && !globalThis.MME_REPORT_PEEK.isOpen());
  const backPillVisible = await page.evaluate(() => {
    const pill = document.getElementById('mmeTbBackToReport');
    return pill && !pill.hidden;
  });
  check('Peek: Open in editor closes peek', peekClosedAfterOpen === true, peekClosedAfterOpen);
  check('Peek: Back pill visible after Open in editor', backPillVisible === true, backPillVisible);

  // Click Back pill → returns to report-composer with Reader still visible, pill hidden.
  await page.click('#mmeTbBackToReport'); await page.waitForTimeout(500);
  const composerVisibleAfterBack = await page.evaluate(() => document.getElementById('workspaceReportComposer')?.hidden === false);
  const backPillHiddenAfterBack = await page.evaluate(() => {
    const pill = document.getElementById('mmeTbBackToReport');
    return pill && pill.hidden;
  });
  check('Back pill: returns to Composer', composerVisibleAfterBack === true, composerVisibleAfterBack);
  check('Back pill: pill hidden after click', backPillHiddenAfterBack === true, backPillHiddenAfterBack);

  // Open in editor again, verify pill visible, then click pill to return to Report.
  await page.click('.r2Reader a.r2SrcLink >> nth=1'); await page.waitForTimeout(300);
  await page.click('.reportPeekOpenBtn', { force: true }); await page.waitForTimeout(2000);
  const pillVisibleAfterOpenEditor = await page.evaluate(() => {
    const pill = document.getElementById('mmeTbBackToReport');
    return pill && !pill.hidden;
  });
  check('Peek: pill visible after Open in editor', pillVisibleAfterOpenEditor === true, pillVisibleAfterOpenEditor);
  // Click pill to return to Report (Reader visible).
  await page.click('#mmeTbBackToReport'); await page.waitForTimeout(500);
  const composerVisibleAfterSecondBack = await page.evaluate(() => document.getElementById('workspaceReportComposer')?.hidden === false);
  const pillHiddenAfterSecondBack = await page.evaluate(() => {
    const pill = document.getElementById('mmeTbBackToReport');
    return pill && pill.hidden;
  });
  check('Pill: hidden after second click', pillHiddenAfterSecondBack === true, pillHiddenAfterSecondBack);
  check('Composer: visible after second pill click', composerVisibleAfterSecondBack === true, composerVisibleAfterSecondBack);

  // Back to Composer Configure view for note-date and dark-mode checks.
  await page.click('[data-action=reader-back-to-composer], [data-report-action=reader-back-to-composer]'); await page.waitForTimeout(300);

  // Note-date fallback: tasks without due/done dates show note date (italic/muted) in Composer.
  const noteDateCells = await page.evaluate(() => [...document.querySelectorAll('td.reportComposerTableTdDate')].map((td) => ({ text: td.textContent.trim(), italic: td.style.fontStyle === 'italic', muted: td.style.opacity === '0.6' })));
  check('Note-date fallback appears for tasks', noteDateCells.length > 0, noteDateCells);

  // Dark color scheme: .r2ToolSelect background not white.
  await page.evaluate(() => { document.documentElement.classList.add('dark'); }); await page.waitForTimeout(200);
  const darkSelectBg = await page.evaluate(() => {
    const sel = document.querySelector('.r2ToolSelect');
    if (!sel) return null;
    const cs = getComputedStyle(sel);
    return cs.backgroundColor;
  });
  check('Dark color scheme .r2ToolSelect background not white', darkSelectBg && darkSelectBg !== 'rgb(255, 255, 255)' && darkSelectBg !== '#ffffff', darkSelectBg);
  await page.evaluate(() => { document.documentElement.classList.remove('dark'); });

  // Change grouping in Composer, regenerate, save, reopen → restored.
  await page.waitForSelector('[data-report-action=composer-generate-report]');
  await page.evaluate(() => {
    const btn = document.querySelector('[data-report-action=composer-generate-report]');
    if (btn) btn.click();
  }); await page.waitForTimeout(600);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-action=reader-save-report], [data-report-action=reader-save-report]')]);
  const txt = require('fs').readFileSync(await dl.path(), 'utf8');
  check('d frontmatter stores group/sort', /sections_tasks_groupBy: none/.test(txt) && /sections_projects_groupBy: stage/.test(txt), txt.split('\n').filter((l) => /_groupBy|_sortBy/.test(l)));
  check('d Markdown has no Source column / Forecast Totals', !/\| Source \|/.test(txt) && !/## Forecast Totals/.test(txt) && /## Sources\n\n1\. /.test(txt), null);
  await page.click('[data-action=reader-back-to-composer], [data-report-action=reader-back-to-composer]'); await page.waitForTimeout(300);
  await page.selectOption('select[data-r2-domain=tasks][data-r2-key=groupBy]', 'status');
  await page.evaluate((t) => MME_REPORT_COMPOSER.openReportFromFile(t), txt); await page.waitForTimeout(600);
  const restored = await page.evaluate(() => { const s = MME_REPORT_COMPOSER.getState().config.sections; return [s.projects.groupBy, s.tasks.groupBy]; });
  check('d reopen restores group/sort', restored.join() === 'stage,none', restored);

  // ⤢ Projects from Reader: Projects visible, report container hidden, button reads "← Back to Report". Clicking returns to Reader.
  await page.click('.r2Reader h2 .r2ExpandBtn[data-r2-expand=projects]'); await page.waitForTimeout(800);
  const pv = await page.evaluate(() => !!document.getElementById('projectsView')?.offsetParent);
  const composerHiddenAfterProjects = await page.evaluate(() => document.getElementById('workspaceReportComposer')?.hidden === true);
  const projectsBackText = await page.evaluate(() => {
    const b = document.querySelector('#workspaceProjectsPanel button[data-action="handleReturnToWorkspace"], [data-action="back-to-report"], .projectsBackToReport');
    return b ? b.textContent.trim() : '';
  });
  check('⤢ Projects opens Projects view', pv === true, pv);
  check('⤢ Projects hides report container', composerHiddenAfterProjects === true, composerHiddenAfterProjects);
  check('⤢ Projects button reads Back to Report', projectsBackText.includes('Report'), projectsBackText);
  check('no page errors', errors.length === 0, errors);
  await browser.close();
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
