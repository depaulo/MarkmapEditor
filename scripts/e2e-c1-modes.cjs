const { openApp } = require('./lib/browser.cjs');
const fs = require('fs'); const path = require('path');
const OUT = path.join(__dirname, '..', '.validation', 'evidence');
fs.mkdirSync(OUT, { recursive: true });
let fails = 0;
const check = (name, ok, got) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name} — ${JSON.stringify(got)}`); if (!ok) fails++; };

(async () => {
  // — a. Fresh context: #grpContext hidden, dataset.appContext === 'journal'
  const { browser: browserA, context: ctxA, page: pageA, errors: errorsA } = await openApp('?mme-fixture=projects-review');
  await pageA.waitForSelector('#workspaceReportPanel', { state: 'attached', timeout: 20000 });
  await pageA.waitForTimeout(1500);
  for (const s of ['#btnWelcomeContinue', '#btnWelcomeClose']) {
    if (await pageA.locator(s).isVisible()) await pageA.locator(s).click();
  }
  const grpContextVisible = await pageA.locator('#grpContext').isVisible();
  const appContextDataset = await pageA.evaluate(() => document.documentElement.dataset.appContext || '');
  check('a #grpContext hidden', !grpContextVisible, grpContextVisible);
  check('a dataset.appContext === journal', appContextDataset === 'journal', appContextDataset);

  // Regression guard: no "is not defined" in app logs
  const logA = await pageA.evaluate(() => document.getElementById('logs')?.textContent || '');
  check('a no "is not defined" in app logs', !/is not defined/.test(logA), logA.match(/.{0,60}is not defined/)?.[0] || '');

  // Accept any confirm dialog (e.g., New document confirmation)
  pageA.on('dialog', d => d.accept());

  // Wait for sidebar New note button to be visible (workspace mode), then click
  await pageA.waitForSelector('[data-sb-act="new-note"]', { state: 'visible', timeout: 10000 });
  await pageA.click('[data-sb-act="new-note"]');
  await pageA.waitForTimeout(500);
  const logA2 = await pageA.evaluate(() => document.getElementById('logs')?.textContent || '');
  check('a New works (no newDocument failed)', !/newDocument failed/.test(logA2), '');

  await browserA.close();
  // — b. Stored 'slides' → redirected to journal
  const { browser: browserB, context: ctxB, page: pageB, errors: errorsB } = await openApp('?mme-fixture=projects-review', {
    initScript: () => localStorage.setItem('markmap:appContext', 'slides')
  });
  await pageB.waitForSelector('#workspaceReportPanel', { state: 'attached', timeout: 20000 });
  await pageB.waitForTimeout(1500);
  for (const s of ['#btnWelcomeContinue', '#btnWelcomeClose']) {
    if (await pageB.locator(s).isVisible()) await pageB.locator(s).click();
  }
  const slidesCtx = await pageB.evaluate(() => document.documentElement.dataset.appContext || '');
  const slidesStorage = await pageB.evaluate(() => localStorage.getItem('markmap:appContext'));
  const pandocBtnVisible = await pageB.locator('#btnTemplatesPandoc').isVisible();
  check('b dataset.appContext === journal', slidesCtx === 'journal', slidesCtx);
  check('b localStorage === journal', slidesStorage === 'journal', slidesStorage);
  check('b #btnTemplatesPandoc not visible', !pandocBtnVisible, pandocBtnVisible);
  await browserB.close();
  // — c. Stored 'editor' → redirected to journal
  const { browser: browserC, context: ctxC, page: pageC, errors: errorsC } = await openApp('?mme-fixture=projects-review', {
    initScript: () => localStorage.setItem('markmap:appContext', 'editor')
  });
  await pageC.waitForSelector('#workspaceReportPanel', { state: 'attached', timeout: 20000 });
  await pageC.waitForTimeout(1500);
  for (const s of ['#btnWelcomeContinue', '#btnWelcomeClose']) {
    if (await pageC.locator(s).isVisible()) await pageC.locator(s).click();
  }
  const editorCtx = await pageC.evaluate(() => document.documentElement.dataset.appContext || '');
  const editorStorage = await pageC.evaluate(() => localStorage.getItem('markmap:appContext'));
  check('c dataset.appContext === journal', editorCtx === 'journal', editorCtx);
  check('c localStorage === journal', editorStorage === 'journal', editorStorage);
  await browserC.close();
  // — d. #btnHtmlEdgeOpen not visible; #htmlPane not displayed at boot
  const { browser: browserD, context: ctxD, page: pageD, errors: errorsD } = await openApp('?mme-fixture=projects-review');
  await pageD.waitForSelector('#workspaceReportPanel', { state: 'attached', timeout: 20000 });
  await pageD.waitForTimeout(1500);
  for (const s of ['#btnWelcomeContinue', '#btnWelcomeClose']) {
    if (await pageD.locator(s).isVisible()) await pageD.locator(s).click();
  }
  const edgeVisible = await pageD.locator('#btnHtmlEdgeOpen').isVisible();
  const htmlPaneDisplayed = await pageD.evaluate(() => {
    const el = document.getElementById('htmlPane');
    return el ? el.style.display === 'block' : null;
  });
  check('d #btnHtmlEdgeOpen not visible', !edgeVisible, edgeVisible);
  check('d #htmlPane not displayed at boot', htmlPaneDisplayed === false, htmlPaneDisplayed);
  await browserD.close();
  // — e. Layout Review → #htmlPane visible; close → hidden; #btnHtmlEdgeOpen still hidden
  const { browser: browserE, context: ctxE, page: pageE, errors: errorsE } = await openApp('?mme-fixture=projects-review');
  await pageE.waitForSelector('#workspaceReportPanel', { state: 'attached', timeout: 20000 });
  await pageE.waitForTimeout(1500);
  for (const s of ['#btnWelcomeContinue', '#btnWelcomeClose']) {
    if (await pageE.locator(s).isVisible()) await pageE.locator(s).click();
  }
  await pageE.evaluate(() => MME_VIEW_LAYOUT.applyPreset('review'));
  await pageE.waitForTimeout(400);
  const htmlVisible = await pageE.evaluate(() => {
    const el = document.getElementById('htmlPane');
    return el ? el.style.display === 'block' : null;
  });
  check('e #htmlPane visible after review preset', htmlVisible === true, htmlVisible);
  // Dismiss fixture banner if present (intercepts clicks)
  await pageE.evaluate(() => { const b = document.getElementById('mmeFixtureBanner'); if (b) b.remove(); });
  await pageE.click('#btnHtmlClose'); await pageE.waitForTimeout(400);
  const edgeVisibleAfterClose = await pageE.locator('#btnHtmlEdgeOpen').isVisible();
  check('e #btnHtmlEdgeOpen visible after close', edgeVisibleAfterClose === true, edgeVisibleAfterClose);
  await pageE.click('#btnHtmlEdgeOpen'); await pageE.waitForTimeout(400);
  const htmlVisibleAfterEdgeClick = await pageE.evaluate(() => {
    const el = document.getElementById('htmlPane');
    return el ? el.style.display === 'block' : null;
  });
  check('e #htmlPane visible after edge click', htmlVisibleAfterEdgeClick === true, htmlVisibleAfterEdgeClick);
  await browserE.close();
  // — f. Welcome: mode-editor and mode-slides cards hidden; mode-journal visible
  const { browser: browserF, context: ctxF, page: pageF, errors: errorsF } = await openApp('?mme-fixture=projects-review');
  await pageF.waitForSelector('#workspaceReportPanel', { state: 'attached', timeout: 20000 });
  await pageF.waitForTimeout(1500);
  const welActions = await pageF.evaluate(() => ['btnWelcomeOpenWs', 'btnWelcomeNew', 'btnWelcomeOpenFile']
    .map((id) => { const el = document.getElementById(id); return !!(el && el.offsetParent); }));
  const oldModeCards = await pageF.locator('[data-help-topic^="mode-"]').count();
  check('f Welcome shows Open workspace / New / Open file', welActions.every(Boolean), welActions);
  check('f old mode cards removed', oldModeCards === 0, oldModeCards);
  await browserF.close();
  // — g. Sidebar Report panel: expand, select month → badge Last 1 month
  const { browser: browserG, context: ctxG, page: pageG, errors: errorsG } = await openApp('?mme-fixture=projects-review');
  await pageG.waitForSelector('#workspaceReportPanel', { state: 'attached', timeout: 20000 });
  await pageG.waitForTimeout(1500);
  for (const s of ['#btnWelcomeContinue', '#btnWelcomeClose']) {
    if (await pageG.locator(s).isVisible()) await pageG.locator(s).click();
  }
  await pageG.click('[data-workspace-panel-toggle=report]');
  await pageG.waitForTimeout(300);
  await pageG.selectOption('#reportPeriodPreset', 'month');
  const badge = await pageG.evaluate(() => document.getElementById('workspaceReportBadge').textContent);
  check('g badge Last 1 month', badge === 'Last 1 month', badge);
  await browserG.close();

  // — i. C1 breadcrumb displays (.mmeCrumb) across panels (REIMB_TEST fixture)
  const { browser: browserI, context: ctxI, page: pageI, errors: errorsI } = await openApp('?mme-fixture=projects-review');
  await pageI.waitForSelector('#workspaceReportPanel', { state: 'attached', timeout: 20000 });
  await pageI.waitForTimeout(2000);
  for (const s of ['#btnWelcomeContinue', '#btnWelcomeClose']) {
    if (await pageI.locator(s).isVisible()) await pageI.locator(s).click();
  }
  await pageI.waitForTimeout(500);

  // Sidebar Tasks: open Tasks panel, check for .mmeCrumb on task rows
  await pageI.click('[data-workspace-panel-toggle=tasks]');
  await pageI.waitForTimeout(1000);
  const sidebarCrumb = await pageI.evaluate(() => {
    const el = document.querySelector('.workspaceTaskRow .mmeCrumb');
    return el ? el.textContent.trim() : null;
  });
  check('i Sidebar task row shows .mmeCrumb', sidebarCrumb !== null, sidebarCrumb);

  // Task Board: open Board from Tasks panel, check for .mmeCrumb on a card
  await pageI.waitForTimeout(500);
  const boardBtnVisible = await pageI.locator('#workspaceTaskBoardBtn').isVisible();
  if (boardBtnVisible) {
    await pageI.click('#workspaceTaskBoardBtn');
    await pageI.waitForTimeout(1000);
    const boardCrumbExact = await pageI.evaluate(() => {
      const crumbs = Array.from(document.querySelectorAll('.taskBoardCard .mmeCrumb'));
      const found = crumbs.find((el) => el.textContent.trim() === 'Reimbursements Leon › September');
      return found ? found.textContent.trim() : null;
    });
    check('i Board card crumb = Reimbursements Leon › September', boardCrumbExact === 'Reimbursements Leon › September', boardCrumbExact);
    await pageI.keyboard.press('Escape');
    await pageI.waitForTimeout(300);
  }

  // Search: type "reimbursement" → results show breadcrumbs
  await pageI.waitForTimeout(500);
  const searchInputVisible = await pageI.locator('#workspaceSearchInput').isVisible();
  if (searchInputVisible) {
    await pageI.click('#workspaceSearchInput');
    await pageI.type('#workspaceSearchInput', 'reimbursement');
    await pageI.waitForTimeout(1000);
    const searchCrumb = await pageI.evaluate(() => {
      const crumbs = Array.from(document.querySelectorAll('.workspaceSearchResultItem .mmeCrumb'));
      return crumbs.length > 0 ? crumbs[0].textContent.trim() : null;
    });
    check('i Search result shows breadcrumb', searchCrumb !== null, searchCrumb);
  }

  // Report (C1/K2): Composer → tick a task with a breadcrumb → Generate → crumb in the Reader task cell
  await pageI.evaluate(() => document.getElementById('mmeFixtureBanner')?.remove());
  await pageI.evaluate(() => globalThis.MME_WORKSPACE_HOST?.switchTo?.('report-composer', { reason: 'e2e-c1-i' }));
  await pageI.waitForTimeout(1000);
  try { await pageI.selectOption('#reportComposerPeriodPreset', 'year'); } catch {}
  await pageI.waitForTimeout(600);
  await pageI.evaluate(() => {
    const row = [...document.querySelectorAll('.reportComposerRecordRow')].find((r) => r.querySelector('.mmeCrumb') && r.querySelector('.reportComposerRecordCheckbox'));
    const cb = row && row.querySelector('.reportComposerRecordCheckbox');
    if (cb && !cb.checked) cb.click();
  });
  await pageI.waitForTimeout(500);
  await pageI.click('[data-report-action=composer-generate-report]');
  await pageI.waitForTimeout(1200);
  const reportCrumb = await pageI.evaluate(() => {
    const ems = [...document.querySelectorAll('.r2Reader td em')].map((e) => e.textContent.trim()).filter(Boolean);
    return ems.find((t) => t.includes('›')) || ems[0] || null;
  });
  check('i Report task cell shows breadcrumb', reportCrumb !== null, reportCrumb);

  await browserI.close();

  // — h. No page errors across all contexts
  const allErrors = [...errorsA, ...errorsB, ...errorsC, ...errorsD, ...errorsE, ...errorsF, ...errorsG, ...errorsI];
  check('h no page errors', allErrors.length === 0, allErrors);

})().catch((e) => { console.error(e); process.exit(1); });
