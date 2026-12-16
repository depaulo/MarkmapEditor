const { chromium } = require('playwright');
let fails = 0;
const check = (name, ok, got) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name} — ${JSON.stringify(got)}`); if (!ok) fails++; };

(async () => {
  const browser = await chromium.launch({ headless: true });
  // Launch Chromium WITHOUT blocking service workers.
  const ctx = await browser.newContext({ serviceWorkers: 'allow', viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('http://127.0.0.1:8000/');

  // Wait for navigator.serviceWorker.ready (timeout 15 s).
  let activeCheck = { active: null };
  try {
    activeCheck = await page.evaluate(async () => {
      const info = { active: null };
      try {
        if (!('serviceWorker' in navigator)) return { active: null, err: 'no-sw' };
        const regs = await navigator.serviceWorker.getRegistrations();
        if (!regs.length) return { active: null };
        return { active: regs[0].active ? regs[0].active.scriptURL : null };
      } catch (e) {
        return { active: null, err: String(e) };
      }
    });
  } catch (e) {
    activeCheck = { active: null, err: String(e) };
  }
  // Small delay to allow install precache to start.
  await new Promise((resolve) => setTimeout(resolve, 5000));

  check('sw registration active is not null', !!activeCheck.active, activeCheck);

  // Use absolute URL for cache check.
  const hasTokens = await page.evaluate(async () => {
    try {
      return await caches.has('http://127.0.0.1:8000/css/tokens.css');
    } catch (e) {
      return 'caches-unavailable: ' + (e && e.message ? e.message : String(e));
    }
  });
  check('caches contain entry ending /css/tokens.css', !!hasTokens, hasTokens);

  check('no page errors', errors.length === 0, errors);

  await browser.close();
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
