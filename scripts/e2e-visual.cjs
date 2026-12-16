const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const APP = (process.env.MME_APP_URL || 'http://127.0.0.1:8000/') + '?mme-fixture=projects-review';
const TAG = process.env.MME_SHOT_TAG || 'after';
const OUT = path.join(__dirname, '..', '.validation', 'evidence', 'visual', TAG);
fs.mkdirSync(OUT, { recursive: true });

const schemes = ['light', 'dark'];
const viewports = [
  { width: 1280, height: 800, name: 'wide' },
  { width: 390, height: 844, name: 'narrow' },
];

let fails = 0;
const check = (name, ok, got = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name} — ${JSON.stringify(got)}`);
  if (!ok) fails++;
};

async function closeOverlays(page) {
  // Dismiss any open overlay (help, release notes, welcome hint, etc.)
  // so later clicks target the page instead of being intercepted.
  // The overlays close by setting `hidden = true` on the container,
  // and the help overlay's header buttons (← Welcome / ←) navigate
  // rather than close, so hide the containers directly.
  try {
    await page.evaluate(() => {
      for (const id of ['helpOverlay', 'releaseNotesOverlay', 'welcomeOverlay']) {
        const el = document.getElementById(id);
        if (el) {
          el.hidden = true;
          el.style.display = '';
        }
      }
    });
    await page.waitForTimeout(200);
  } catch {}
}

async function runOne(scheme, vp) {
  const contextName = `${scheme}-${vp.name}`;
  const ctx = await chromium.launch({ headless: true });
  const browser = await ctx.newContext({
    serviceWorkers: 'block',
    colorScheme: scheme,
    viewport: { width: vp.width, height: vp.height },
  });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(APP);
  await page.waitForSelector('#workspaceReportPanel', { state: 'attached', timeout: 20000 });
  await page.waitForTimeout(1500);
  for (const s of ['#btnWelcomeContinue', '#btnWelcomeClose']) {
    if (await page.locator(s).isVisible()) await page.locator(s).click();
  }

  // 1 boot.png
  await page.screenshot({ path: path.join(OUT, `${contextName}-boot.png`), fullPage: false });
  // 2 report-panel.png
  try {
    const reportToggle = page.locator('[data-workspace-panel-toggle=report]');
    if (await reportToggle.isVisible()) {
      await reportToggle.click();
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(OUT, `${contextName}-report-panel.png`), fullPage: false });
    } else {
      console.log(`SKIP report-panel — selector missing for ${contextName}`);
    }
  } catch { console.log(`SKIP report-panel — error for ${contextName}`); }
  // 3 composer.png
  try {
    const composerBtn = page.locator('[data-action=open-report-composer]');
    if (await composerBtn.isVisible()) {
      await composerBtn.click();
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(OUT, `${contextName}-composer.png`), fullPage: false });
    } else {
      console.log(`SKIP composer — selector missing for ${contextName}`);
    }
  } catch { console.log(`SKIP composer — error for ${contextName}`); }
  // 4 reader.png
  try {
    const genBtn = page.locator('[data-report-action=composer-generate-report]');
    if (await genBtn.isVisible()) {
      await genBtn.click();
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(OUT, `${contextName}-reader.png`), fullPage: false });
    } else {
      console.log(`SKIP reader — selector missing for ${contextName}`);
    }
  } catch { console.log(`SKIP reader — error for ${contextName}`); }
  // 5 help.png (reload, open Help via #btnHelp)
  try {
    await page.reload();
    await page.waitForSelector('#workspaceReportPanel', { state: 'attached', timeout: 20000 });
    await page.waitForTimeout(1500);
    await closeOverlays(page);
    const helpBtn = page.locator('#btnHelp');
    if (await helpBtn.isVisible()) {
      await helpBtn.click();
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(OUT, `${contextName}-help.png`), fullPage: false });
    } else {
      console.log(`SKIP help — selector missing for ${contextName}`);
    }
  } catch { console.log(`SKIP help — error for ${contextName}`); }


  // CHECKS (only when TAG === 'after')
  if (TAG === 'after') {
    await closeOverlays(page);
    const isDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
    check(`a ${contextName} system theme followed`, scheme === 'dark' ? isDark : !isDark, isDark);

    const stored = await page.evaluate(() => localStorage.getItem('markmap:darkMode'));
    check(`b ${contextName} darkMode not persisted at boot`, stored === null, stored);

    // c. click #btnDarkMode
    try {
      const darkBtn = page.locator('#btnDarkMode');
      if (await darkBtn.isVisible()) {
        await darkBtn.click();
        await page.waitForTimeout(100);
        const afterClick = await page.evaluate(() => localStorage.getItem('markmap:darkMode'));
        const classAfter = await page.evaluate(() => document.documentElement.classList.contains('dark'));
        check(`c ${contextName} darkMode toggled`, afterClick === '0' || afterClick === '1', { storage: afterClick, class: classAfter });
      } else {
        check(`c ${contextName} darkMode toggle`, false, 'btn not visible');
      }
    } catch (e) {
      check(`c ${contextName} darkMode toggle`, false, e.message);
    }

    // Re-apply scheme class before token checks (check c toggled it)
    if (scheme === 'dark') {
      await page.evaluate(() => document.documentElement.classList.add('dark'));
    } else {
      await page.evaluate(() => document.documentElement.classList.remove('dark'));
    }
    await page.waitForTimeout(50);
    // d. --accent equals expected
    try {
      const accent = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim().toLowerCase());
      const expected = scheme === 'dark' ? '#7c9cff' : '#2f5bea';
      check(`d ${contextName} --accent matches`, accent === expected, { got: accent, expected });
    } catch (e) {
      check(`d ${contextName} --accent matches`, false, e.message);
    }

    // e. other tokens non-empty
    try {
      const tokens = ['--muted', '--danger', '--text-secondary', '--focus-ring'];
      for (const t of tokens) {
        const val = await page.evaluate((tk) => getComputedStyle(document.documentElement).getPropertyValue(tk).trim(), t);
        check(`e ${contextName} ${t} non-empty`, val !== '', val);
      }
    } catch (e) {
      check(`e ${contextName} tokens non-empty`, false, e.message);
    }

    // f. no page errors
    check(`f ${contextName} no page errors`, errors.length === 0, errors);
  }

  await browser.close();
  await ctx.close();
}

(async () => {
  for (const s of schemes) {
    for (const v of viewports) {
      await runOne(s, v);
    }
  }
  process.exit(fails > 0 ? 1 : 0);
})();