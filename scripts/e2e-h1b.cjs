// e2e H1b — the app runs with every outside request blocked: real CodeMirror, map,
// KaTeX, Shiki, and no request leaves localhost.
const { openApp, APP_URL } = require('./lib/browser.cjs');
let fails = 0;
const check = (name, ok, got) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name} — ${JSON.stringify(got)}`); if (!ok) fails++; };
const local = new URL(APP_URL).host;

(async () => {
  const outside = [];
  const { browser, context, page, errors } = await openApp('', {
    initScript: () => { try { localStorage.setItem('mme:welcomeVersionSeen', 'x'); } catch {} },
  });
  // From here on only localhost is reachable (openApp already navigated; reload under the block).
  await context.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (u.host === local || u.protocol === 'data:' || u.protocol === 'blob:') return route.continue();
    outside.push(u.href);
    return route.abort();
  });
  await page.reload({ timeout: 30000 });
  await page.waitForFunction(() => !!globalThis.MME_NEWNOTE, null, { timeout: 20000 });
  await page.waitForTimeout(3000);
  for (const s of ['#btnWelcomeContinue', '#btnWelcomeClose']) { if (await page.locator(s).isVisible().catch(() => false)) await page.locator(s).click(); }

  const libs = await page.evaluate(() => ({ d3: !!window.d3, markmap: !!(window.markmap && window.markmap.Markmap), lib: !!(window.markmap && window.markmap.Transformer), marked: !!window.marked }));
  check('libraries load from vendor/ (d3, markmap view+lib, marked)', libs.d3 && libs.markmap && libs.lib && libs.marked, libs);

  await page.waitForSelector('.cm-content', { timeout: 15000 }).catch(() => {});
  const editor = await page.evaluate(() => (document.querySelector('.cm-content') ? 'CodeMirror' : 'textarea fallback'));
  console.log('editor: ' + editor);
  check('real CodeMirror editor (no fallback)', editor === 'CodeMirror', editor);

  // map + KaTeX + highlight assets through markmap
  await page.evaluate(() => MME_NEWNOTE.openPlayground({ quiet: true }));
  await page.evaluate(() => { const t = '# H1b\n\n## Math $x^2$\n\n## Code\n\n```js\nconst a = 1;\n```\n'; if (window.__cmSetText) window.__cmSetText(t); else { md.value = t; md.dispatchEvent(new Event('input')); } });
  await page.evaluate(() => (typeof render === 'function' ? render('h1b test') : null));
  // wait for the map instead of a fixed pause: a slow machine draws it later (this check flaked once under load)
  const readMap = () => page.evaluate(() => ({ nodes: document.querySelectorAll('#mapSvg g.markmap-node').length, katex: !!window.katex, katexInMap: !!document.querySelector('#mapSvg .katex') }));
  let map = await readMap();
  for (let i = 0; i < 150 && !(map.nodes >= 3 && map.katexInMap); i++) { await page.waitForTimeout(100); map = await readMap(); }
  check('map renders nodes', map.nodes >= 3, map);
  check('KaTeX loaded from vendor/ and used in the map', map.katex && map.katexInMap, map);

  const shiki = await page.evaluate(async () => {
    try { const h = await initShiki(); const html = h.codeToHtml('const a = 1;', { lang: 'javascript', theme: 'github-light' }); return { ok: /class="shiki/.test(html), len: html.length }; }
    catch (e) { return { ok: false, err: String(e && e.message || e) }; }
  });
  check('Shiki highlighter works from vendor/ (wasm engine, langs, themes)', shiki.ok, shiki);

  const vend = await page.evaluate(async () => {
    const r = await fetch('./vendor/vendor-files.js'); const t = await r.text();
    return { ok: r.ok, count: (t.match(/"\.\/vendor\//g) || []).length };
  });
  check('vendor/vendor-files.js lists the offline set', vend.ok && vend.count > 50, vend);

  check('no request left localhost', outside.length === 0, outside.slice(0, 5));
  check('no page errors', errors.length === 0, errors);
  await browser.close();
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
