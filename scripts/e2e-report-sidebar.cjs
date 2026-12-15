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
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(APP);
  await page.waitForSelector('#workspaceReportPanel', { state: 'attached', timeout: 20000 });
  await page.waitForTimeout(1500);
  for (const s of ['#btnWelcomeContinue', '#btnWelcomeClose']) {
    if (await page.locator(s).isVisible()) await page.locator(s).click();
  }
  const logs = await page.evaluate(() => document.getElementById('logs')?.textContent || '');
  check('a no missing-indicator log', !logs.includes('contextual indicator missing for journal-reports'), logs.length);

  const header = await page.evaluate(() => [...document.querySelector('#workspaceReportPanel .workspacePanelHeaderControls').children].map((e) => e.textContent.trim()));
  check('b header shows ? + Last 7 days', header.join('|') === '?|Last 7 days', header);

  await page.click('[data-workspace-panel-toggle=report]');
  const st = () => page.evaluate(() => ({
    preset: reportPeriodPreset.value, s: reportStartDate.value, e: reportEndDate.value,
    status: workspaceReportStatus.textContent.trim(),
    badge: document.getElementById('workspaceReportBadge').textContent,
    comp: MME_REPORT_COMPOSER.getState().config.period,
  }));
  await page.selectOption('#reportPeriodPreset', 'month'); let v = await st();
  check('c month syncs to Composer', v.badge === 'Last 1 month' && v.comp.startDate === v.s && v.comp.endDate === v.e, v);
  await page.fill('#reportStartDate', '2026-12-01'); v = await st();
  check('c date edit -> Custom', v.badge === 'Custom', v);
  await page.fill('#reportStartDate', ''); v = await st();
  check('d missing date message', v.status === 'Choose both a start date and an end date.', v);
  await page.fill('#reportStartDate', '2099-01-01'); v = await st();
  check('d reversed message', v.status === 'Start date must be before or equal to end date.', v);
  await page.fill('#reportStartDate', '2026-12-01'); v = await st();
  check('d fixed clears message', v.status === '', v);

  await page.click('[data-action=open-report-composer]'); await page.waitForTimeout(300);
  await page.selectOption('#reportComposerPeriodPreset', 'year'); await page.waitForTimeout(100);
  const z = () => page.locator('.reportComposerZoomVal').textContent();
  await page.click('[data-action=configure-zoom-reset]'); const z0 = await z();
  await page.click('[data-action=configure-zoom-increase]'); const z1 = await z();
  await page.click('[data-action=configure-zoom-increase]'); const z2 = await z();
  check('g configure zoom 100/113/125', [z0, z1, z2].join() === '100%,113%,125%', [z0, z1, z2]);
  await page.screenshot({ path: path.join(OUT, 'g-configure-125.png') });
  await page.click('[data-action=configure-zoom-reset]');

  await page.click('[data-report-action=composer-back-to-workspace]'); await page.waitForTimeout(300);
  v = await st();
  check('e Composer year -> Sidebar', v.preset === 'year' && v.badge === 'Last 12 months' && v.s === v.comp.startDate && v.e === v.comp.endDate, v);

  await page.click('#workspaceReportPanel .ctxHelpBtn'); await page.waitForTimeout(300);
  const help = await page.evaluate(() => {
    const o = document.querySelector('#helpOverlay,.helpOverlay,[data-help-overlay]');
    return o ? { visible: !o.hidden, reports: o.textContent.includes('Report') } : null;
  });
  check('f Help opens on Reports', !!help && help.visible && help.reports, help);
  await page.evaluate(() => window.hideHelpOverlay?.()); await page.waitForTimeout(400);
  await page.click('#btnReleaseNotes'); await page.waitForTimeout(800);
  const topEntryVersion = await page.locator('.releaseEntryVersion').first().textContent();
  check('h Release Notes top entry = 0.9.3', topEntryVersion === '0.9.3', topEntryVersion);
  check('no page errors', errors.length === 0, errors);
  await browser.close();
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });