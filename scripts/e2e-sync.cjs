// e2e UI-A4 — one scroll/position model (editor · Read · HTML Preview · map) and instant theme change.
const { openApp } = require('./lib/browser.cjs');
const fs = require('fs');
let fails = 0;
const check = (name, ok, got) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name} — ${JSON.stringify(got)}`); if (!ok) fails++; };

function makeDoc() {
  const L = ['---', 'type: meeting', 'date: 2026-12-29', '---', '# Long document', ''];
  for (let i = 1; i <= 12; i++) {
    L.push(`## Section ${i}`, '', `Intro paragraph of section ${i}. ` + 'Lorem ipsum dolor sit amet. '.repeat(6), '');
    L.push('```markdown'); for (let k = 1; k <= 8; k++) L.push(`- code line ${i}.${k}`); L.push('```', '');
    L.push('| Item | Status |', '|---|---|'); for (let k = 1; k <= 4; k++) L.push(`| row ${i}.${k} | open |`); L.push('');
    for (let j = 1; j <= 2; j++) { L.push(`### Part ${i}.${j}`, ''); for (let k = 1; k <= 11; k++) L.push(`- bullet ${i}.${j}.${k} ` + 'text '.repeat(10)); L.push(''); }
  }
  return L.join('\n') + '\n';
}
const DOC = makeDoc();
const LINES = DOC.split('\n');
const lineOf = (s) => LINES.findIndex((l) => l.startsWith(s));

async function boot(opts) {
  const ctx = await openApp('', opts);
  const { page } = ctx;
  page.on('dialog', (d) => d.accept());
  await page.waitForSelector('.cm-content', { timeout: 20000 }).catch(() => {});
  await page.waitForFunction(() => !!globalThis.MME_DOC_SYNC && !!globalThis.MME_MAP_BAR && !!globalThis.MME_EDITOR_DISPLAY, null, { timeout: 20000 }).catch(() => {});
  for (const s of ['#btnWelcomeContinue', '#btnWelcomeClose']) { if (await page.locator(s).isVisible().catch(() => false)) await page.locator(s).click(); }
  await page.keyboard.press('Escape');
  return ctx;
}
const setDoc = async (page, text) => { await page.evaluate((t) => window.__cmSetText(t), text); await page.waitForTimeout(1300); };
const edTop = (page) => page.evaluate(() => MME_EDITOR_DISPLAY.lineAtTop());
const lineOfSurface = (page, n) => page.evaluate((x) => MME_DOC_SYNC.lineOf(x), n);
// A real user starts scrolling a pane with input (wheel / touch / key / scrollbar press); scripted
// scrollTop changes have no input, so announce the pane the same way the browser would.
const touch = (page, id) => page.evaluate((x) => { const e = document.getElementById(x) || MME_EDITOR_DISPLAY.scrollEl(); e.dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaY: 1 })); }, id);
const outline = (page) => page.evaluate(() => MME_MAP_BAR.state().text);
// Wait (up to 4 s) for a condition instead of a fixed sleep: slow machines must not make this flaky.
async function until(page, fn, ms = 4000) { const t = Date.now(); let v; while (Date.now() - t < ms) { v = await fn(); if (v.ok) return v; await page.waitForTimeout(100); } return v; }
const outlineIs = (page, want) => until(page, async () => { const t = await outline(page); return { ok: t === want, t }; });

(async () => {
  // ================= A: themes =================
  let { browser, page, errors } = await boot({ colorScheme: 'light', viewport: { width: 1600, height: 1000 } });
  console.log('editor: ' + (await page.evaluate(() => (document.querySelector('.cm-content') ? 'CodeMirror' : 'textarea fallback'))));
  await setDoc(page, '# T\n\n```js\nconst a = 1;\n```\n\n- item\n\n| A | B |\n|---|---|\n| 1 | 2 |\n');
  await page.evaluate(() => MME_VIEW_LAYOUT.applyPreset('review')); await page.waitForTimeout(1800);
  await page.click('#mmeTbView button[data-view="read"]'); await page.waitForSelector('#documentReadSurface:not([hidden])'); await page.waitForTimeout(800);
  const probe = () => page.evaluate(() => ['htmlPane', 'documentReadSurface'].map((id) => { const s = document.getElementById(id); const pre = s.querySelector('pre.shiki'); const tok = pre.querySelector('span span'); return { id, bg: getComputedStyle(pre).backgroundColor, tok: getComputedStyle(tok).color, same: !!pre.__mark }; }));
  await page.evaluate(() => { document.querySelectorAll('#htmlPane pre.shiki, #documentReadSurface pre.shiki').forEach((p) => { p.__mark = true; }); });
  const light = await probe();
  await page.evaluate(() => window.setDarkMode(true));
  const dark0 = await probe();                      // read in the SAME task: no waiting at all
  check('theme light → dark: code blocks change at once in Read and HTML Preview', light.every((x, i) => x.bg !== dark0[i].bg && x.tok !== dark0[i].tok) && dark0.every((x) => x.bg === 'rgb(36, 41, 46)'), { light, dark0 });
  check('theme change does not re-render the document (same code block elements)', dark0.every((x) => x.same), dark0.map((x) => x.same));
  await page.evaluate(() => window.setDarkMode(false));
  const light1 = await probe();
  check('theme dark → light: back at once', light1.every((x) => x.bg === 'rgb(255, 255, 255)'), light1);
  const tbl = await page.evaluate(() => { window.setDarkMode(true); const th = document.querySelector('#documentReadSurface th'); return getComputedStyle(th).backgroundColor; });
  check('tables and lists follow the theme in the same frame', tbl === 'rgb(28, 33, 40)', tbl);
  await page.evaluate(() => window.setDarkMode(false));
  // Export HTML keeps ONE fixed theme (the file has no theme switch)
  await page.click('#mmeTbView button[data-view="edit"]'); await page.waitForTimeout(400);
  await page.evaluate(() => window.setDarkMode(true));
  await page.evaluate(() => MME_VIEW_LAYOUT.applyPreset('review')); await page.waitForTimeout(1500);
  const dl = page.waitForEvent('download', { timeout: 8000 }).catch(() => null);
  await page.click('#mmeReadMore'); await page.click('.mmeReadMoreMenu button:nth-child(3)');
  const d = await dl; const exported = d ? fs.readFileSync(await d.path(), 'utf8') : '';
  check('Export HTML (dark) keeps a single static theme, no theme variables, no sync stamps', !!d && /background-color:#24292e/.test(exported) && !/--shiki-|data-src/.test(exported), { got: !!d, hasVars: /--shiki-/.test(exported) });
  check('no page errors (A)', errors.length === 0, errors);
  await browser.close();

  // ================= B: scroll sync =================
  ({ browser, page, errors } = await boot({ colorScheme: 'light', viewport: { width: 1600, height: 1000 } }));
  await setDoc(page, DOC);
  await page.evaluate(() => MME_VIEW_LAYOUT.applyPreset('review'));
  const built = await until(page, async () => { const k = await page.evaluate(() => MME_DOC_SYNC.mapKind('htmlPane')); return { ok: k === 'blocks', k }; }, 15000);
  check('source-line map is built for the HTML Preview', built.ok, built.k);
  await page.waitForTimeout(500);

  const worst = { a: 0, b: 0 };
  const agree = (tol) => until(page, async () => { const e = await edTop(page), v = await lineOfSurface(page, 'preview'); return { ok: Math.abs(v - e) <= tol, d: Math.abs(v - e) }; });
  for (const target of [60, 200, 330, 480]) {
    await page.evaluate((n) => MME_EDITOR_DISPLAY.scrollTopToLine(n), target);
    const r = await agree(0.6); worst.a = Math.max(worst.a, r.d);
  }
  check('editor → HTML Preview: same source line at the top (max difference ≤ 0.6 line)', worst.a <= 0.6, worst);
  for (const f of [0.2, 0.5, 0.8]) {
    await touch(page, 'htmlPane'); await page.evaluate((x) => { const p = document.getElementById('htmlPane'); p.scrollTop = (p.scrollHeight - p.clientHeight) * x; }, f);
    const r = await agree(0.6); worst.b = Math.max(worst.b, r.d);
  }
  check('HTML Preview → editor: the editor follows (max difference ≤ 0.6 line)', worst.b <= 0.6, worst);
  await page.evaluate((n) => MME_EDITOR_DISPLAY.scrollTopToLine(n), 400); await agree(0.6); await page.waitForTimeout(300);
  const samples = []; for (let i = 0; i < 6; i++) { samples.push(Math.round((await edTop(page)) * 10) / 10); await page.waitForTimeout(100); }
  check('no oscillation after a sync (editor stays put)', Math.max(...samples) - Math.min(...samples) <= 0.2, samples);

  // typing re-renders the preview: the position is kept
  await page.evaluate((n) => MME_EDITOR_DISPLAY.scrollTopToLine(n), 300); await page.waitForTimeout(400);
  await page.evaluate((n) => MME_EDITOR_DISPLAY.setCursorLine(n + 1), 300); await page.keyboard.type('x'); await page.waitForTimeout(1500);
  const ty = await until(page, async () => { const e = await edTop(page), v = await lineOfSurface(page, 'preview'); return { ok: Math.abs(e - v) <= 1.2 && Math.abs(e - 300) <= 2, e1: e, v1: v }; });
  check('typing (the preview is re-rendered) keeps editor and preview on the same line', ty.ok, { e1: ty.e1, v1: ty.v1 });
  await page.keyboard.press('Backspace');

  // real mouse-wheel scrolling over the editor, then over the preview: the other pane keeps up
  await page.evaluate((n) => MME_EDITOR_DISPLAY.scrollTopToLine(n), 60); await page.waitForTimeout(500);
  const box = await page.evaluate(() => { const r = MME_EDITOR_DISPLAY.scrollEl().getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await page.mouse.move(box.x, box.y);
  let slow = 0, worstW = 0;
  for (let i = 0; i < 14; i++) {
    await page.mouse.wheel(0, 320);
    const r = await agree(1.5); worstW = Math.max(worstW, r.d); if (!r.ok) slow++;
  }
  check('mouse wheel on the editor: the preview keeps up (≥ 90 % of the steps within 1.5 lines)', slow <= 1, { slow, worstW });
  const pbox = await page.evaluate(() => { const r = document.getElementById('htmlPane').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await page.mouse.move(pbox.x, pbox.y);
  let slow2 = 0, worstP = 0;
  for (let i = 0; i < 10; i++) {
    await page.mouse.wheel(0, -400);
    const r = await agree(1.5); worstP = Math.max(worstP, r.d); if (!r.ok) slow2++;
  }
  check('mouse wheel on the preview: the editor keeps up (≥ 90 % of the steps within 1.5 lines)', slow2 <= 1, { slow2, worstP });

  // ================= C: Read <-> Edit keep the line =================
  await page.evaluate(() => MME_VIEW_LAYOUT.applyPreset('work')); await page.waitForTimeout(800);
  let worstC = 0;
  for (const t of [120, 300, 456]) {
    await page.evaluate((n) => MME_EDITOR_DISPLAY.scrollTopToLine(n), t); await page.waitForTimeout(400);
    await page.click('#mmeTbView button[data-view="read"]'); await page.waitForSelector('#documentReadSurface:not([hidden])'); await page.waitForTimeout(1200);
    const r = await lineOfSurface(page, 'read'); worstC = Math.max(worstC, Math.abs(r - t));
    await touch(page, 'documentReadSurface'); await page.evaluate(() => { const s = document.getElementById('documentReadSurface'); const h = [...s.querySelectorAll('h2')].find((x) => x.textContent.includes('Section 10')); s.scrollTop = h.offsetTop - 8; }); await page.waitForTimeout(400);
    await page.click('#mmeTbView button[data-view="edit"]'); await page.waitForTimeout(1400);
    worstC = Math.max(worstC, Math.abs((await edTop(page)) - lineOf('## Section 10')));
  }
  check('Edit ⇄ Read keeps the same source line (max difference ≤ 0.8 line)', worstC <= 0.8, worstC);

  // ================= D: map =================
  await page.click('#mmeTbView button[data-view="read"]'); await page.waitForSelector('#documentReadSurface:not([hidden])'); await page.waitForTimeout(900);
  await page.evaluate(() => { document.getElementById('documentReadSurface').scrollTop = 0; }); await page.waitForTimeout(300);
  await page.click('#mapBtnFit'); await page.waitForTimeout(600);
  await page.locator('#mapSvg g.markmap-node', { hasText: 'Section 8' }).first().click({ timeout: 5000 }); await page.waitForTimeout(900);
  const rdv = await until(page, async () => { const r = await lineOfSurface(page, 'read'); return { ok: Math.abs(r - lineOf('## Section 8')) <= 1.2 && (await outline(page)) === 'Section 8', rd: r, outline: await outline(page) }; });
  check('map click while Read is shown: Read scrolls to that heading', rdv.ok, { rd: rdv.rd, want: lineOf('## Section 8'), outline: rdv.outline });
  const got = [];
  for (const k of [3, 6, 11]) { await touch(page, 'documentReadSurface'); await page.evaluate((x) => { const s = document.getElementById('documentReadSurface'); const h = [...s.querySelectorAll('h2')].find((y) => y.textContent.includes('Section ' + x)); s.scrollTop = h.offsetTop - 8; }, k); got.push((await outlineIs(page, 'Section ' + k)).t); }
  check('scrolling the Read view moves the map outline to the section on screen', got.join('|') === 'Section 3|Section 6|Section 11', got);
  await page.click('#mmeTbView button[data-view="edit"]'); await page.waitForTimeout(1200);
  await page.evaluate(() => MME_VIEW_LAYOUT.applyPreset('review')); await page.waitForTimeout(1500);
  const got2 = [];
  for (const k of [2, 9]) { await touch(page, 'htmlPane'); await page.evaluate((x) => { const s = document.getElementById('htmlPane'); const h = [...s.querySelectorAll('h2')].find((y) => y.textContent.includes('Section ' + x)); s.scrollTop = h.offsetTop - 8; }, k); got2.push((await outlineIs(page, 'Section ' + k)).t); }
  check('scrolling the HTML Preview moves the map outline too', got2.join('|') === 'Section 2|Section 9', got2);
  // click on a map node in Edit + Preview: editor and preview agree
  await page.click('#mapBtnFit'); await page.waitForTimeout(500);
  await page.locator('#mapSvg g.markmap-node', { hasText: 'Section 5' }).first().dispatchEvent('click'); await page.waitForTimeout(1000); // the narrow review map sits under the preview: send the click to the node
  const mv = await until(page, async () => { const e = await edTop(page), v = await lineOfSurface(page, 'preview'); return { ok: Math.abs(e - v) <= 1.2 && e <= lineOf('## Section 5') && e > lineOf('## Section 5') - 40, e2: e, v2: v }; });
  check('map click with editor + preview: both show the heading, on the same line', mv.ok, { e2: mv.e2, v2: mv.v2, heading: lineOf('## Section 5') });

  // ================= E: click in the editor -> map outline =================
  await page.evaluate((n) => MME_EDITOR_DISPLAY.scrollTopToLine(n - 3), lineOf('## Section 2')); await page.waitForTimeout(500);
  await page.locator('.cm-line', { hasText: '## Section 2' }).first().click();
  check('a real click in the editor outlines that section on the map', (await outlineIs(page, 'Section 2')).ok, await outline(page));
  await page.evaluate((n) => MME_EDITOR_DISPLAY.scrollTopToLine(n), 440); await page.waitForTimeout(600);
  check('scrolling the editor does not move the outline (it stays on the cursor)', (await outline(page)) === 'Section 2', await outline(page));
  check('the file text is never changed by any of this', (await page.evaluate(() => window.__cmGetText())) === DOC, null);
  check('no page errors (B)', errors.length === 0, errors);
  await browser.close();

  // ================= F: fall-backs =================
  ({ browser, page, errors } = await boot({ colorScheme: 'light', viewport: { width: 1600, height: 1000 } }));
  const HTMLDOC = DOC.replace('## Section 3\n', '## Section 3\n\n<div class="x">raw <b>html</b></div>\n');
  await setDoc(page, HTMLDOC);
  await page.evaluate(() => MME_VIEW_LAYOUT.applyPreset('review'));
  const kv = await until(page, async () => { const k = await page.evaluate(() => MME_DOC_SYNC.mapKind('htmlPane')); return { ok: k === 'headings', k }; }, 15000);
  check('a raw HTML block: falls back to heading anchors', kv.ok, kv.k);
  await page.evaluate((n) => MME_EDITOR_DISPLAY.scrollTopToLine(n), 300);
  const hv = await until(page, async () => { const e = await edTop(page), v = await lineOfSurface(page, 'preview'); return { ok: v != null && Math.abs(e - v) <= 8, ev: e, pv: v }; });
  check('heading-anchor fall-back still keeps the preview near the editor (≤ 8 lines)', hv.ok, { ev: hv.ev, pv: hv.pv });
  const NOHEAD = Array.from({ length: 400 }, (_, i) => `Paragraph ${i} ` + 'words '.repeat(12) + '\n').join('\n') + '\n<div>raw</div>\n';
  await setDoc(page, NOHEAD);
  const k2 = await until(page, async () => { const k = await page.evaluate(() => MME_DOC_SYNC.mapKind('htmlPane')); return { ok: k === 'none', k }; }, 15000);
  await touch(page, 'htmlPane'); await page.evaluate(() => { const p = document.getElementById('htmlPane'); p.scrollTop = (p.scrollHeight - p.clientHeight) * 0.5; });
  const pr = await until(page, async () => { const r = await page.evaluate(() => { const s = MME_EDITOR_DISPLAY.scrollEl(); return s.scrollTop / Math.max(1, s.scrollHeight - s.clientHeight); }); return { ok: r > 0.25 && r < 0.75, r }; });
  check('no headings, raw HTML: proportion fall-back moves the editor with the preview', k2.ok && pr.ok, { kind2: k2.k, ratioEditor: pr.r });
  check('no page errors (F)', errors.length === 0, errors);
  await browser.close();
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
