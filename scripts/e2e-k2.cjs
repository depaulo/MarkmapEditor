// e2e K2 — Task Board full screen + ← Back; opening a note skips the index rebuild.
const { openApp } = require('./lib/browser.cjs');
let fails = 0;
const check = (name, ok, got) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name} — ${JSON.stringify(got)}`); if (!ok) fails++; };
(async () => {
  const { browser, page, errors } = await openApp('?mme-fixture=projects-review');
  await page.waitForSelector('#workspaceReportPanel', { state: 'attached', timeout: 20000 });
  await page.waitForTimeout(1500);
  for (const s of ['#btnWelcomeContinue', '#btnWelcomeClose']) {
    if (await page.locator(s).isVisible()) await page.locator(s).click();
  }
  await page.evaluate(() => { const b = document.getElementById('mmeFixtureBanner'); if (b) b.remove(); });

  // Task Board full screen
  await page.evaluate(() => document.getElementById('workspaceTaskBoardBtn')?.click());
  await page.waitForTimeout(600);
  const g = await page.evaluate(() => {
    const o = document.getElementById('mmeTaskBoard'); const p = o && o.querySelector('.taskBoardPanel');
    const tb = document.getElementById('toolbar');
    if (!o || o.hidden || !p) return null;
    const pr = p.getBoundingClientRect();
    return { full: o.classList.contains('is-fullscreen'), w: Math.round(pr.width), vw: window.innerWidth,
      top: Math.round(pr.top), tbBottom: tb ? Math.round(tb.getBoundingClientRect().bottom) : 0,
      back: (document.getElementById('mmeTaskBoardClose')?.textContent || '').trim() };
  });
  check('k2 board opens full screen', !!g && g.full && g.w >= g.vw - 2, g);
  check('k2 board starts below the top bar', !!g && g.top >= g.tbBottom - 1, g && { top: g.top, tb: g.tbBottom });
  check('k2 board button reads ← Back to Workspace', !!g && g.back === '← Back to Workspace', g && g.back);
  await page.click('#mmeTaskBoardClose'); await page.waitForTimeout(300);
  const hidden = await page.evaluate(() => document.getElementById('mmeTaskBoard')?.hidden === true);
  check('k2 ← Back closes the board', hidden, hidden);

  // Opening a note does not rebuild the whole index
  const before = await page.evaluate(() => (document.getElementById('logs')?.textContent || '').length);
  const row = page.locator('#workspaceSidebar [data-path$=".md"]').first();
  if (await row.count()) {
    await row.click(); await page.waitForTimeout(1200);
    const log = await page.evaluate((n) => (document.getElementById('logs')?.textContent || '').slice(n), before);
    const opened = /Workspace: opened /.test(log);
    check('k2 note opened', opened, opened);
    check('k2 open → rebuild skipped (no full rebuild)', /rebuild skipped \(workspace file opened/.test(log) && !/rebuild complete \(workspace file opened\)/.test(log),
      (log.match(/Workspace Index: [^\n\[]*/g) || []).slice(0, 4));
  } else check('k2 a note row exists in the sidebar', false, 'missing');

  check('no page errors', errors.length === 0, errors);
  await browser.close();
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
