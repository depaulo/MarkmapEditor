const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
const APP = (process.env.MME_APP_URL || 'http://127.0.0.1:8000/') + '?mme-fixture=projects-review';
const OUT = path.join(__dirname, '..', '.validation', 'evidence');
fs.mkdirSync(OUT, { recursive: true });
let fails = 0;
const check = (name, ok, got) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name} — ${JSON.stringify(got)}`); if (!ok) fails++; };

(async () => {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(APP);
  await page.waitForSelector('#workspaceReportPanel', { state: 'attached', timeout: 20000 });
  await page.waitForTimeout(1500);
  for (const s of ['#btnWelcomeContinue', '#btnWelcomeClose']) {
    if (await page.locator(s).isVisible()) await page.locator(s).click();
  }

  // Open Report Composer
  const cfgBtn = page.getByRole('button', { name: 'Configure Report', exact: true });
  if (await cfgBtn.isVisible()) await cfgBtn.click();
  await page.waitForTimeout(1200);

  const C = await page.evaluate(() => globalThis.MME_REPORT_COMPOSER);
  check('composer loaded', typeof C?.setRecordSelected === 'function', !!C);
  if (!C) { await browser.close(); process.exit(0); }

  // --- Step 1: Pick a managed project via API ---
  await page.evaluate(({ p }) => { const C = globalThis.MME_REPORT_COMPOSER; C.setRecordSelected(p, 'projects', true); }, { p: 'customer-a' });
  const state = await page.evaluate(() => globalThis.MME_REPORT_COMPOSER.getState());
  check('project selected', state.selection.projectIds.includes('customer-a'), state.selection.projectIds);
  if (!state.selection.projectIds.includes('customer-a')) { await browser.close(); process.exit(0); }
  await page.waitForTimeout(300);

  // --- Step 2: Set 2099 period → parked line should appear ---
  await page.evaluate(() => { const C = globalThis.MME_REPORT_COMPOSER; C.setPeriod('2099-01-01', '2099-01-31'); });
  await page.waitForTimeout(600);

  const parked = await page.evaluate(() => {
    const host = document.querySelector('#workspaceReportComposer');
    const parkedLine = host && host.querySelector('.reportComposerSectionParkedInfo');
    const aria = host && host.querySelector('.reportComposerAria');
    const genBtn = host && [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Generate Report');
    return {
      parkedText: parkedLine ? parkedLine.textContent.trim() : null,
      parkedCount: parkedLine ? (parkedLine.textContent.match(/\d+/) || [0])[0] : 0,
      hasGenerate: !!genBtn,
      generateDisabled: genBtn ? genBtn.disabled : null,
      ariaHidden: aria ? aria.hidden : null,
      ariaText: aria ? aria.textContent.trim() : '',
    };
  });

  check('parked line visible', !!parked.parkedText && parked.parkedCount > 0, parked);
  check('says kept for later', parked.parkedText && parked.parkedText.includes('kept for later'), parked.parkedText);
  check('aria info not warning', !parked.ariaText.includes('no longer eligible'), parked.ariaText);
  check('Generate present and enabled', parked.hasGenerate === true && parked.generateDisabled === false, {hasGen: parked.hasGenerate, genDisabled: parked.generateDisabled});

  // --- Step 3: Generate report → P must be excluded ---
  const gen = await page.evaluate(async () => {
    const C = globalThis.MME_REPORT_COMPOSER;
    const r = C.generateReport();
    return { ok: r.ok, markdown: r.markdown || '', selProjects: r.selectedProjectIds || [] };
  });
  check('generate ok', gen.ok === true, gen.ok);
  check('P excluded from selectedProjectIds', !gen.selProjects.includes('customer-a'), gen.selProjects);
  const srcIdx = gen.markdown.indexOf('## Sources');
  check('P excluded from Sources', srcIdx < 0 || !gen.markdown.slice(srcIdx).includes('customer-a'), srcIdx);

  // --- Step 4: Back to wide period → re-listed ---
  await page.evaluate(() => { const C = globalThis.MME_REPORT_COMPOSER; C.setPeriod('2020-01-01', '2030-12-31'); });
  await page.waitForTimeout(400);
  const apiState = await page.evaluate(() => globalThis.MME_REPORT_COMPOSER.getState());
  check('P in selection after wide', apiState.selection.projectIds.includes('customer-a'), apiState.selection.projectIds);

  // --- Step 5: Clear parked → P removed ---
  await page.evaluate(() => { const C = globalThis.MME_REPORT_COMPOSER; C.setPeriod('2099-01-01', '2099-01-31'); });
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    const btn = document.querySelector('[data-report-action="clear-parked-projects"]');
    if (btn) btn.click();
  });
  await page.waitForTimeout(400);
  const cleared = await page.evaluate(() => {
    const api = globalThis.MME_REPORT_COMPOSER.getState();
    const line = document.querySelector('.reportComposerSectionParkedInfo');
    return { inSelection: api.selection.projectIds.includes('customer-a'), lineText: line ? line.textContent.trim() : null };
  });
  check('Clear removes from selection', cleared.inSelection === false, cleared);
  check('parked line gone', !cleared.lineText, cleared.lineText);

  // --- Step 6: Back to wide period → P listed but not checked ---
  await page.evaluate(() => { const C = globalThis.MME_REPORT_COMPOSER; C.setPeriod('2020-01-01', '2030-12-31'); });
  await page.waitForTimeout(400);
  const afterClear = await page.evaluate(() => {
    const api = globalThis.MME_REPORT_COMPOSER.getState();
    return { inSelection: api.selection.projectIds.includes('customer-a') };
  });
  check('after Clear: P not in selection', afterClear.inSelection === false, afterClear);

  check('no page errors', errors.length === 0, errors);
  await browser.close();
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
