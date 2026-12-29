// e2e H3 — main.js split (move-only), shared escape helper, CTX log only on change.
const { openApp } = require('./lib/browser.cjs');
let fails = 0;
const check = (name, ok, got) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name} — ${JSON.stringify(got)}`); if (!ok) fails++; };
const SPLIT = ['render-parse', 'workspace-index', 'document-mode', 'workspace-panels', 'workspace-sidebar', 'workspace-active', 'notes',
  'document-io', 'menus-drafts', 'map-render', 'map-layout', 'file-save', 'preview-export'];
const FNS = ['escapeHtml', 'parseMarkdownTasks', 'buildWorkspaceIndex', 'switchToRead', 'renderWorkspaceTagsPanel', 'finalizeWorkspaceSidebar',
  'openWorkspaceFile', 'renderWorkspaceNotesPanel', 'openTextDocument', 'showToast', 'render', 'attachMarkmapClickJump', 'saveSmart',
  'exportHtmlPreview', 'getSelectedAppContextId'];

(async () => {
  const { browser, page, errors } = await openApp('?mme-fixture=projects-review');
  await page.waitForSelector('#workspaceReportPanel', { state: 'attached', timeout: 20000 });
  await page.waitForTimeout(1500);
  for (const s of ['#btnWelcomeContinue', '#btnWelcomeClose']) { if (await page.locator(s).isVisible()) await page.locator(s).click(); }
  await page.evaluate(() => document.getElementById('mmeFixtureBanner')?.remove());

  const order = await page.evaluate((split) => {
    const srcs = [...document.querySelectorAll('script[src]')].map((s) => s.getAttribute('src'));
    const main = srcs.indexOf('./js/main.js');
    const idx = split.map((n) => srcs.indexOf(`./js/main/${n}.js`));
    return { main, missing: split.filter((n, i) => idx[i] < 0), after: split.filter((n, i) => idx[i] > main), esc: srcs.indexOf('./js/core/escape.js') };
  }, SPLIT);
  check('h3 all 13 split files load, before main.js', order.main >= 0 && order.missing.length === 0 && order.after.length === 0, order);
  check('h3 escape.js loads first', order.esc >= 0 && order.esc < order.main, order.esc);

  const fns = await page.evaluate((names) => names.filter((n) => typeof globalThis[n] !== 'function'), FNS);
  check('h3 moved functions are still global', fns.length === 0, fns);

  const esc = await page.evaluate(() => ({ frozen: Object.isFrozen(globalThis.MME_ESC), h: MME_ESC.html('<a "b" \'c\' &>'), a: MME_ESC.attr("'") }));
  check('h3 MME_ESC html/attr', esc.frozen && esc.h === '&lt;a &quot;b&quot; \'c\' &amp;&gt;' && esc.a === '&#39;', esc);

  for (let i = 0; i < 2; i++) {
    await page.evaluate(() => globalThis.MME_WORKSPACE_HOST.switchTo('projects', { reason: 'e2e-h3' })); await page.waitForTimeout(500);
    await page.evaluate(() => globalThis.MME_WORKSPACE_HOST.switchTo('journal', { reason: 'e2e-h3' })); await page.waitForTimeout(500);
  }
  const logs = await page.evaluate(() => document.getElementById('logs')?.textContent || '');
  const ctx = (logs.match(/CTX journal restoreState/g) || []).length;
  check('h3 CTX restoreState logged at most once for unchanged state', ctx <= 1, ctx);
  const bad = ['is not defined', 'activation failed', 'finalize failed', 'Cannot access'].filter((t) => logs.includes(t));
  check('h3 no failure log lines', bad.length === 0, bad);
  const sidebarOk = await page.evaluate(() => document.querySelectorAll('#workspaceSidebar .workspaceJournalItem').length);
  check('h3 sidebar notes rendered after switching back', sidebarOk > 0, sidebarOk);

  check('no page errors', errors.length === 0, errors);
  await browser.close();
  process.exit(fails ? 1 : 0);
})();
