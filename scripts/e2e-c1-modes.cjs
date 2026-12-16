const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
const APP = (process.env.MME_APP_URL || 'http://127.0.0.1:8000/') + '?mme-fixture=projects-review';
const OUT = path.join(__dirname, '..', '.validation', 'evidence');
fs.mkdirSync(OUT, { recursive: true });
let fails = 0;
const check = (name, ok, got) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name} — ${JSON.stringify(got)}`); if (!ok) fails++; };

(async () => {
  // — a. Fresh context: #grpContext hidden, dataset.appContext === 'journal'
  const browser = await chromium.launch({ headless: true });
  const ctxA = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 800 } });
  const pageA = await ctxA.newPage();
  const errorsA = []; pageA.on('pageerror', (e) => errorsA.push(e.message));
  await pageA.goto(APP);
  await pageA.waitForSelector('#workspaceReportPanel', { state: 'attached', timeout: 20000 });
  await pageA.waitForTimeout(1500);
  for (const s of ['#btnWelcomeContinue', '#btnWelcomeClose']) {
    if (await pageA.locator(s).isVisible()) await pageA.locator(s).click();
  }
  const grpContextVisible = await pageA.locator('#grpContext').isVisible();
  const appContextDataset = await pageA.evaluate(() => document.documentElement.dataset.appContext || '');
  check('a #grpContext hidden', !grpContextVisible, grpContextVisible);
  check('a dataset.appContext === journal', appContextDataset === 'journal', appContextDataset);
  await browser.close();
  // — b. Stored 'slides' → redirected to journal
  const ctxB = await chromium.launch({ headless: true });
  const pageB = await ctxB.newPage();
  await pageB.addInitScript(() => localStorage.setItem('markmap:appContext', 'slides'));
  const errorsB = []; pageB.on('pageerror', (e) => errorsB.push(e.message));
  await pageB.goto(APP);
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
  await ctxB.close();
  // — c. Stored 'editor' → redirected to journal
  const ctxC = await chromium.launch({ headless: true });
  const pageC = await ctxC.newPage();
  await pageC.addInitScript(() => localStorage.setItem('markmap:appContext', 'editor'));
  const errorsC = []; pageC.on('pageerror', (e) => errorsC.push(e.message));
  await pageC.goto(APP);
  await pageC.waitForSelector('#workspaceReportPanel', { state: 'attached', timeout: 20000 });
  await pageC.waitForTimeout(1500);
  for (const s of ['#btnWelcomeContinue', '#btnWelcomeClose']) {
    if (await pageC.locator(s).isVisible()) await pageC.locator(s).click();
  }
  const editorCtx = await pageC.evaluate(() => document.documentElement.dataset.appContext || '');
  const editorStorage = await pageC.evaluate(() => localStorage.getItem('markmap:appContext'));
  check('c dataset.appContext === journal', editorCtx === 'journal', editorCtx);
  check('c localStorage === journal', editorStorage === 'journal', editorStorage);
  await ctxC.close();
  // — d. #btnHtmlEdgeOpen not visible; #htmlPane not displayed at boot
  const ctxD = await chromium.launch({ headless: true });
  const pageD = await ctxD.newPage();
  const errorsD = []; pageD.on('pageerror', (e) => errorsD.push(e.message));
  await pageD.goto(APP);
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
  await ctxD.close();
  // — e. Layout Review → #htmlPane visible; close → hidden; #btnHtmlEdgeOpen still hidden
  const ctxE = await chromium.launch({ headless: true });
  const pageE = await ctxE.newPage();
  const errorsE = []; pageE.on('pageerror', (e) => errorsE.push(e.message));
  await pageE.goto(APP);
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
  const edgeStillHidden = await pageE.locator('#btnHtmlEdgeOpen').isVisible();
  check('e #htmlPane visible after review preset', htmlVisible === true, htmlVisible);
  await pageE.click('#btnHtmlClose'); await pageE.waitForTimeout(400);
  const htmlHiddenAfterClose = await pageE.evaluate(() => {
    const el = document.getElementById('htmlPane');
    return el ? el.style.display !== 'block' : null;
  });
  check('e #htmlPane hidden after close', htmlHiddenAfterClose === true, htmlHiddenAfterClose);
  const edgeStillHidden2 = await pageE.locator('#btnHtmlEdgeOpen').isVisible();
  check('e #btnHtmlEdgeOpen still hidden', !edgeStillHidden2, edgeStillHidden2);
  await ctxE.close();
  // — f. Welcome: mode-editor and mode-slides cards hidden; mode-journal visible
  const ctxF = await chromium.launch({ headless: true });
  const pageF = await ctxF.newPage();
  const errorsF = []; pageF.on('pageerror', (e) => errorsF.push(e.message));
  await pageF.goto(APP);
  await pageF.waitForSelector('#workspaceReportPanel', { state: 'attached', timeout: 20000 });
  await pageF.waitForTimeout(1500);
  const editorCardVisible = await pageF.locator('[data-help-topic="mode-editor"]').isVisible();
  const slidesCardVisible = await pageF.locator('[data-help-topic="mode-slides"]').isVisible();
  const journalCardVisible = await pageF.locator('[data-help-topic="mode-journal"]').isVisible();
  check('f mode-editor card hidden', !editorCardVisible, editorCardVisible);
  check('f mode-slides card hidden', !slidesCardVisible, slidesCardVisible);
  check('f mode-journal card visible', journalCardVisible === true, journalCardVisible);
  await ctxF.close();
  // — g. Sidebar Report panel: expand, select month → badge Last 1 month
  const ctxG = await chromium.launch({ headless: true });
  const pageG = await ctxG.newPage();
  const errorsG = []; pageG.on('pageerror', (e) => errorsG.push(e.message));
  await pageG.goto(APP);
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
  await ctxG.close();
  // — h. No page errors across all contexts
  const allErrors = [...errorsA, ...errorsB, ...errorsC, ...errorsD, ...errorsE, ...errorsF, ...errorsG];
  check('h no page errors', allErrors.length === 0, allErrors);

  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
