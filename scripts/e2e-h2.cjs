// e2e H2 — cleanup: HTML Preview controls in #viewer, no legacy-path logs,
// Workspace Tasks rows on 2 lines, Knowledge badge inside the panel, To do title = accent.
const { openApp } = require('./lib/browser.cjs');
let fails = 0;
const check = (name, ok, got) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name} — ${JSON.stringify(got)}`); if (!ok) fails++; };

(async () => {
  const { browser, page, errors } = await openApp('?mme-fixture=projects-review');
  await page.waitForSelector('#workspaceReportPanel', { state: 'attached', timeout: 20000 });
  await page.waitForTimeout(1500);
  for (const s of ['#btnWelcomeContinue', '#btnWelcomeClose']) { if (await page.locator(s).isVisible()) await page.locator(s).click(); }
  await page.evaluate(() => document.getElementById('mmeFixtureBanner')?.remove());
  await page.waitForTimeout(500);

  const par = await page.evaluate(() => ({
    close: document.getElementById('btnHtmlClose')?.parentElement?.id,
    overlay: document.getElementById('htmlOverlayControls')?.parentElement?.id,
    paneChildren: document.getElementById('htmlPane')?.querySelectorAll('#btnHtmlClose, #htmlOverlayControls').length,
  }));
  check('h2 HTML Preview close + overlay are children of #viewer', par.close === 'viewer' && par.overlay === 'viewer' && par.paneChildren === 0, par);

  await page.evaluate(() => ensureWorkspacePanelExpanded('tasks')); await page.waitForTimeout(500);
  const rows = await page.evaluate(() => [...document.querySelectorAll('#workspaceTasksPanel .workspaceTaskRow')].filter((r) => r.offsetParent)
    .map((r) => ({ h: Math.round(r.getBoundingClientRect().height), t: r.querySelector('.workspaceTaskRowText')?.textContent.trim() })));
  check('h2 Workspace Tasks rows exist', rows.length > 0, rows.length);
  check('h2 Workspace Tasks rows are 2 lines (≤ 46px)', rows.every((r) => r.h <= 46), rows);

  // H2b — notes stay on 2 lines even in a narrow sidebar with long file names
  const nrows = await page.evaluate(async () => {
    const sb = document.getElementById('workspaceSidebar'); const w = sb.style.width; sb.style.width = '200px';
    document.querySelectorAll('#workspaceSidebar .workspaceJournalItem .workspaceNoteSecondary').forEach((s) => { s.textContent = '2026-04-01-A-Very-Long-File-Name-For-Testing.md'; s.classList.remove('is-dup'); });
    document.querySelectorAll('#workspaceSidebar .workspaceJournalItem .workspaceJournalDate').forEach((d) => { d.textContent = '2026-04-01'; });
    await new Promise((r) => setTimeout(r, 200));
    const hs = [...document.querySelectorAll('#workspaceSidebar .workspaceJournalItem')].filter((e) => e.offsetParent).map((e) => Math.round(e.getBoundingClientRect().height));
    sb.style.width = w; return hs;
  });
  check('h2b notes ≤ 2 lines in a 200px sidebar with long file names + dates', nrows.length > 0 && nrows.every((h) => h <= 48), nrows);

  const badge = await page.evaluate(() => { const b = document.getElementById('workspaceIndexBadge').getBoundingClientRect(), p = document.getElementById('workspaceIndexPanel').getBoundingClientRect(); return { b: Math.round(b.right), p: Math.round(p.right) }; });
  check('h2 Knowledge badge inside the panel', badge.b <= badge.p, badge);

  await page.evaluate(() => MME_VIEW_LAYOUT.applyPreset('review')); await page.waitForTimeout(500);
  const open = await page.evaluate(() => ({ pane: document.getElementById('htmlPane').style.display, close: !!document.getElementById('btnHtmlClose').offsetParent, top: !!document.getElementById('htmlBtnTop').offsetParent }));
  check('h2 HTML Preview open shows close + overlay buttons', open.pane === 'block' && open.close && open.top, open);
  await page.click('#btnHtmlClose'); await page.waitForTimeout(400);
  const closed = await page.evaluate(() => document.getElementById('htmlPane').style.display);
  check('h2 HTML Preview closes', closed !== 'block', closed);
  await page.evaluate(() => MME_VIEW_LAYOUT.applyPreset('work')); await page.waitForTimeout(400);

  const logs = await page.evaluate(() => document.getElementById('logs')?.textContent || '');
  const bad = ['legacy renderer bypassed', 'legacy click wiring bypassed', 'moved out of htmlPane', 'is not defined', 'activation failed', 'finalize failed'].filter((t) => logs.includes(t));
  check('h2 no legacy-path or failure log lines', bad.length === 0, bad);

  await page.evaluate(() => document.getElementById('workspaceTaskBoardBtn')?.click()); await page.waitForTimeout(900);
  const todo = await page.evaluate(() => { const n = document.querySelector('.taskBoardColumn[data-column="todo"] .taskBoardColumnName'); const probe = document.createElement('span'); probe.style.color = 'var(--mme-accent)'; document.body.appendChild(probe);
    const a = getComputedStyle(probe).color; probe.remove(); return { title: n ? getComputedStyle(n).color : null, accent: a }; });
  check('h2 Task Board To do title uses the accent', !!todo.title && todo.title === todo.accent, todo);
  await page.click('#mmeTaskBoardClose').catch(() => {});

  check('no page errors', errors.length === 0, errors);
  await browser.close();
  process.exit(fails ? 1 : 0);
})();
