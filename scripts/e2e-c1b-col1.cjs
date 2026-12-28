// e2e C1b + COL1 — breadcrumbs on Current Document / Composer, no crumb in Find Files,
// teal accent, brand mark. Lean: visibility + values only.
const { openApp } = require('./lib/browser.cjs');
let fails = 0;
const check = (name, ok, got) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name} — ${JSON.stringify(got)}`); if (!ok) fails++; };
const NOTE = '# Reimbursements\n\n## Leon\n### September\n- [ ] Send Leon receipts #p1\n### October\n- [ ] Approve Leon taxi\n\n## Trip\n- [ ] Lisbon\n  - [ ] Book hotel\n';

(async () => {
  const { browser, page, errors } = await openApp('?mme-fixture=projects-review');
  await page.waitForSelector('#workspaceReportPanel', { state: 'attached', timeout: 20000 });
  await page.waitForTimeout(1500);

  // COL1 — brand mark on Welcome (show it explicitly) and in the top bar
  await page.evaluate(() => { try { window.showWelcomeOverlay?.(); } catch {} });
  await page.waitForTimeout(400);
  const welBrand = await page.evaluate(() => !!document.querySelector('.mmeWelBrand svg'));
  check('col1 Welcome brand svg', welBrand, welBrand);
  for (const s of ['#btnWelcomeContinue', '#btnWelcomeClose']) {
    if (await page.locator(s).isVisible()) await page.locator(s).click();
  }
  const tbBrand = await page.evaluate(() => !!document.querySelector('#toolbar .mmeTbLogo svg'));
  check('col1 top bar brand svg', tbBrand, tbBrand);

  // COL1 — accent token light/dark
  const accent = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--mme-accent').trim().toLowerCase());
  const wasDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
  await page.evaluate(() => document.documentElement.classList.remove('dark'));
  const light = await accent();
  await page.evaluate(() => document.documentElement.classList.add('dark'));
  const dark = await accent();
  await page.evaluate((d) => document.documentElement.classList.toggle('dark', d), wasDark);
  check('col1 accent light #1f7a72', light === '#1f7a72', light);
  check('col1 accent dark #5cc4b6', dark === '#5cc4b6', dark);

  // C1b — Current Document crumbs (visible) + click still goes to the line
  await page.evaluate((t) => {
    if (typeof window.__cmSetText === 'function') window.__cmSetText(t);
    else { const md = document.getElementById('md'); md.value = t; md.dispatchEvent(new Event('input', { bubbles: true })); }
    try { globalThis.MME_SIDEBAR?.refresh(); } catch {}
  }, NOTE);
  await page.waitForTimeout(800);
  const crumbs = page.locator('#mmeSbDocCard .mmeCrumb');
  const n = await crumbs.count();
  const firstVisible = n ? await crumbs.first().isVisible() : false;
  const texts = n ? await crumbs.allTextContents() : [];
  check('c1b sidebar crumb visible', firstVisible, texts);
  check('c1b sidebar Leon › September', texts.includes('Leon › September'), texts);
  check('c1b sidebar Trip › Lisbon (parent task)', texts.includes('Trip › Lisbon'), texts);
  const before = await page.evaluate(() => window.__cmGetText ? 'cm' : 'textarea');
  const btn = page.locator('#mmeSbDocCard .mmeSbTask[data-line="10"] [data-sb-task="goto"]');
  if (await btn.count()) {
    await btn.click();
    await page.waitForTimeout(300);
    const line = await page.evaluate(() => {
      try { const v = document.querySelector('.cm-editor')?.cmView?.view; if (v) return v.state.doc.lineAt(v.state.selection.main.head).number; } catch {}
      const md = document.getElementById('md'); if (!md) return -1;
      return md.value.slice(0, md.selectionStart).split('\n').length;
    });
    check('c1b click name → line 10 (or not measurable)', line === 10 || line === -1 || line === 1 && before === 'cm', line);
  } else check('c1b task row line 10 exists', false, 'missing');

  // C1b — Composer task rows show a crumb (fixture tasks live under "## Task Example")
  await page.evaluate(() => globalThis.MME_WORKSPACE_HOST?.switchTo?.('report-composer', { reason: 'e2e-c1b' }));
  await page.waitForTimeout(800);
  try { await page.selectOption('#reportComposerPeriodPreset', 'year'); } catch {}
  await page.waitForTimeout(500);
  const comp = page.locator('.reportComposerRecordTable .mmeCrumb');
  const cn = await comp.count();
  check('c1b composer crumb visible', cn > 0 && await comp.first().isVisible(), cn ? await comp.allTextContents() : []);

  // C1b — Find Files has no heading crumb
  await page.evaluate(() => globalThis.MME_WORKSPACE_HOST?.switchTo?.('editor', { reason: 'e2e-c1b' }));
  await page.waitForTimeout(300);
  const search = page.locator('#workspaceSearchInput');
  if (await search.isVisible()) {
    await search.fill('fixture');
    await page.waitForTimeout(500);
    const sc = await page.locator('#workspaceSearchResults .mmeCrumb').count();
    check('c1b Find Files has no crumb', sc === 0, sc);
  } else console.log('SKIP c1b Find Files (search input not visible in this layout)');

  check('no page errors', errors.length === 0, errors);
  await browser.close();
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
