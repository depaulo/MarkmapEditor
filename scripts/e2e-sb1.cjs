// e2e SB1 — Sidebar regions/rows, one Back in expanded views, accent picker.
const { openApp } = require('./lib/browser.cjs');
let fails = 0;
const check = (name, ok, got) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name} — ${JSON.stringify(got)}`); if (!ok) fails++; };
const closeWelcome = async (page) => { for (const s of ['#btnWelcomeContinue', '#btnWelcomeClose']) { if (await page.locator(s).isVisible()) await page.locator(s).click(); } };

(async () => {
  const { browser, page, errors } = await openApp('?mme-fixture=projects-review');
  await page.waitForSelector('#workspaceReportPanel', { state: 'attached', timeout: 20000 });
  await page.waitForTimeout(1500);
  await closeWelcome(page);
  await page.evaluate(() => document.getElementById('mmeFixtureBanner')?.remove());
  await page.waitForTimeout(600);

  // Regions
  const reg = await page.evaluate(() => {
    const cs = (sel) => { const e = document.querySelector(sel); return e ? getComputedStyle(e) : null; };
    const h = cs('#workspaceSidebar .workspaceHeader'), top = cs('#workspaceIndexPanel'), bot = cs('#workspaceArchivePanel'), mid = cs('#workspaceJournalsPanel');
    return { header: h && h.borderTopWidth, topR: top && top.borderTopLeftRadius, botR: bot && bot.borderBottomLeftRadius, midR: mid && mid.borderTopLeftRadius };
  });
  check('sb1 region 1 framed', reg.header === '1px', reg);
  check('sb1 region 3 is one frame (rounded top/bottom, square middle)', reg.topR === '10px' && reg.botR === '10px' && reg.midR === '0px', reg);

  // Notes rows
  const notes = await page.evaluate(() => [...document.querySelectorAll('#workspaceJournalsPanel .workspaceJournalItem')].map((it) => ({
    t: it.querySelector('.workspaceJournalTitle')?.textContent.trim(),
    sec: it.querySelector('.workspaceNoteSecondary') ? getComputedStyle(it.querySelector('.workspaceNoteSecondary')).display : 'none',
    h: Math.round(it.getBoundingClientRect().height) })));
  const dup = notes.find((n) => n.t === 'REIMB_TEST' || n.t === 'Projects Test');
  const diff = notes.find((n) => n.t === 'FIXTURE_A');
  check('sb1 notes: file line hidden when it repeats the name', !!dup && dup.sec === 'none', dup);
  check('sb1 notes: file line shown when different', !!diff && diff.sec !== 'none', diff);
  check('sb1 notes: never 3 lines', notes.every((n) => n.h <= 48), notes.map((n) => n.h));

  // Projects rows + total
  const pj = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('#workspaceProjectsPanel .workspaceProjectItem.sbPj')];
    const tot = document.querySelector('#workspaceProjectsPanel .sbPjTotal');
    return { n: rows.length, cols: rows.every((r) => r.querySelector('.sbPjIcon') && r.querySelector('.sbPjMain .workspaceProjectName') && r.querySelector('.sbPjVal')),
      warnInline: rows.every((r) => { const i = r.querySelector('.sbPjIcon').getBoundingClientRect(), n = r.querySelector('.workspaceProjectName').getBoundingClientRect(); return Math.abs(i.top - n.top) < 8; }),
      total: tot && !tot.hidden ? tot.textContent.trim() : null, title: rows[0] && rows[0].title };
  });
  check('sb1 projects: 3-column rows', pj.n > 0 && pj.cols, pj);
  check('sb1 projects: ! on the name line', pj.warnInline, pj.warnInline);
  check('sb1 projects: source in tooltip', /^Go to /.test(pj.title || ''), pj.title);
  check('sb1 projects: total when values exist', pj.total === null || /^Total/.test(pj.total), pj.total);

  // Current Document: priority only when set; P toggles
  const pr = await page.evaluate(() => {
    const row = [...document.querySelectorAll('#mmeSbDocCard .mmeSbTask')].find((r) => r.querySelector('.mmeSbPrioMore'));
    if (!row) return null;
    const vis = () => [...row.querySelectorAll('.mmeSbPrio button[data-sb-task^="p"]')].filter((b) => b.dataset.sbTask !== 'prio-more' && getComputedStyle(b).display !== 'none').length;
    const before = vis(); row.querySelector('.mmeSbPrioMore').click(); const after = vis();
    return { before, after };
  });
  check('sb1 task priority hidden until P is tapped', !!pr && pr.before === 0 && pr.after === 3, pr);

  // One Back in all expanded views
  const backs = [];
  const grab = async (name, sel) => {
    await page.waitForTimeout(900);
    backs.push(await page.evaluate(([n, s]) => { const b = [...document.querySelectorAll(s)].find((x) => x.offsetParent); if (!b) return { n, missing: true };
      const r = b.getBoundingClientRect(); return { n, text: b.textContent.trim(), x: Math.round(r.left), y: Math.round(r.top) }; }, [name, sel]));
  };
  await page.evaluate(() => document.getElementById('workspaceTaskBoardBtn')?.click()); await grab('tasks', '#mmeTaskBoardClose');
  await page.click('#mmeTaskBoardClose'); await page.waitForTimeout(300);
  await page.evaluate(() => globalThis.MME_WORKSPACE_HOST.switchTo('projects', { reason: 'e2e-sb1' })); await grab('projects', '.projectsReturnAction');
  await page.evaluate(() => globalThis.MME_WORKSPACE_HOST.switchTo('journal', { reason: 'e2e-sb1' })); await page.waitForTimeout(400);
  await page.evaluate(() => globalThis.MME_WORKSPACE_HOST.switchTo('workspace-index', { reason: 'e2e-sb1' })); await grab('index', '.wsIndexReturnAction');
  await page.evaluate(() => globalThis.MME_WORKSPACE_HOST.switchTo('journal', { reason: 'e2e-sb1' })); await page.waitForTimeout(400);
  await page.evaluate(() => globalThis.MME_WORKSPACE_HOST.switchTo('report-composer', { reason: 'e2e-sb1' })); await grab('report', '.reportComposerBackButton');
  await page.evaluate(() => globalThis.MME_WORKSPACE_HOST.switchTo('journal', { reason: 'e2e-sb1' })); await page.waitForTimeout(400);
  check('sb1 all expanded views say "← Back to Workspace"', backs.every((b) => b.text === '← Back to Workspace'), backs.map((b) => b.n + ':' + b.text));
  const xs = backs.map((b) => b.x), ys = backs.map((b) => b.y);
  check('sb1 Back is top-left in every view (same place ±16px)', Math.max(...xs) - Math.min(...xs) <= 16 && Math.max(...ys) - Math.min(...ys) <= 16, backs);

  // Accent picker
  const acc = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--mme-accent').trim().toLowerCase());
  await page.evaluate(() => globalThis.MME_TOPBAR.openMore()); await page.waitForTimeout(300);
  const sw = await page.locator('#mmeMoreMenu [data-accent]').count();
  check('sb1 ⋯ menu shows 7 accent swatches', sw === 7, sw);
  await page.click('#mmeMoreMenu [data-accent="blue"]'); await page.waitForTimeout(200);
  const blue = await acc();
  await page.evaluate(() => document.documentElement.classList.add('dark')); const blueDark = await acc();
  await page.evaluate(() => document.documentElement.classList.remove('dark'));
  check('sb1 accent Blue applied (light/dark)', blue === '#2f5bea' && blueDark === '#7c9cff', { blue, blueDark });
  await page.reload(); await page.waitForTimeout(2500); await closeWelcome(page);
  const kept = await acc();
  check('sb1 accent remembered after reload', kept === '#2f5bea', kept);
  await page.evaluate(() => globalThis.MME_TOPBAR.setAccent('teal')); const teal = await acc();
  check('sb1 accent back to Teal', teal === '#1f7a72', teal);

  check('no page errors', errors.length === 0, errors);
  await browser.close();
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
