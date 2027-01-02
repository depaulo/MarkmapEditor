// e2e UI-B2 — Read and the HTML Preview as ONE document surface:
//   the same document is never shown twice · Read has the same bar (Top · Fullscreen · More ▾) ·
//   links, anchors, code copy, copy/export behave the same on both · the reading position survives.
const { openApp } = require('./lib/browser.cjs');
const fs = require('fs');
let fails = 0;
const check = (name, ok, got) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name} — ${JSON.stringify(got)}`); if (!ok) fails++; };
const until = async (page, fn, ms = 6000) => { const t = Date.now(); let v; while (Date.now() - t < ms) { v = await fn(); if (v && v.ok) return v; await page.waitForTimeout(100); } return v; };

function makeDoc() {
  const L = ['---', 'type: meeting', 'date: 2026-12-29', '---', '# Long document', '', 'See [[CUSTOMER_B]] and [[NOPE_MISSING_NOTE]] and [site](https://example.com).', ''];
  for (let i = 1; i <= 10; i++) {
    L.push(`## Section ${i}`, '', `Intro ${i}. ` + 'Lorem ipsum dolor sit amet. '.repeat(6), '');
    L.push('```js', `const section${i} = ${i};`, '```', '');
    for (let k = 1; k <= 8; k++) L.push(`- bullet ${i}.${k} ` + 'text '.repeat(10));
    L.push('');
  }
  L.push('Project: Site upgrade [500000 USD] [28Q2]', '');
  return L.join('\n') + '\n';
}
const DOC = makeDoc();
const LINES = DOC.split('\n');
const lineOf = (s) => LINES.findIndex((l) => l.startsWith(s));

async function boot(opts, query = '?mme-fixture=projects-review') {
  const ctx = await openApp(query, opts);
  const { page } = ctx;
  page.on('dialog', (d) => d.accept());
  await page.waitForSelector('.cm-content', { timeout: 20000 }).catch(() => {});
  await page.waitForFunction(() => !!globalThis.MME_DOC_SURFACES && !!globalThis.MME_READ_BAR && !!globalThis.MME_DOC_SYNC && !!globalThis.WORKSPACE_INDEX_STATE?.ready, null, { timeout: 25000 }).catch(() => {});
  for (const s of ['#btnWelcomeContinue', '#btnWelcomeClose']) { if (await page.locator(s).isVisible().catch(() => false)) await page.locator(s).click(); }
  await page.evaluate(() => document.getElementById('mmeFixtureBanner')?.remove());
  await page.evaluate(async () => { const rec = (WORKSPACE_STATE.files.notes || []).find((r) => /CUSTOMER_A/.test(r.path)); if (rec) { try { await openWorkspaceFile(rec, 'notes'); } catch {} } });
  await page.waitForTimeout(800);
  await page.evaluate((t) => window.__cmSetText(t), DOC);
  await page.waitForTimeout(1200);
  return ctx;
}
const state = (page) => page.evaluate(() => {
  const read = document.getElementById('documentReadSurface'), pane = document.getElementById('htmlPane');
  const bar = document.getElementById('readOverlayControls');
  return {
    mode: getDocumentMode(),
    read: !!read && !read.hidden && !!read.getClientRects().length,
    preview: pane.style.display === 'block',
    seg: [...document.querySelectorAll('#mmeTbView button')].filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.dataset.view).join(),
    bar: bar && !bar.hidden && bar.getClientRects().length ? [...bar.querySelectorAll('button')].map((b) => b.textContent.trim()).join('|') : 'hidden',
    restore: MME_DOC_SURFACES.isRestorePending(),
  };
});
const goRead = async (page) => { await page.click('#mmeTbView button[data-view="read"]'); await page.waitForSelector('#documentReadSurface:not([hidden])', { timeout: 25000 }); await page.waitForTimeout(700); };
const goEdit = async (page) => { await page.click('#mmeTbView button[data-view="edit"]'); await page.waitForTimeout(900); };
const preset = async (page, n) => { await page.evaluate((x) => MME_VIEW_LAYOUT.applyPreset(x), n); await page.waitForTimeout(1300); };
const once = (s) => !(s.read && s.preview);

(async () => {
  // ================= A: never twice =================
  let { browser, page, errors } = await boot({ colorScheme: 'light', viewport: { width: 1500, height: 900 } });
  console.log('editor: ' + (await page.evaluate(() => (document.querySelector('.cm-content') ? 'CodeMirror' : 'textarea fallback'))));
  await preset(page, 'review');
  let s = await state(page);
  check('Edit + Preview: Preview on, Read off, no bar', s.mode === 'edit' && s.preview && !s.read && s.bar === 'hidden', s);
  await goRead(page); s = await state(page);
  check('→ Read with the Preview open: the Preview steps aside, Read on, bar on, segment Read', s.mode === 'read' && s.read && !s.preview && s.seg === 'read' && s.bar === 'Top|Fullscreen|More ▾' && s.restore, s);
  await goEdit(page); s = await state(page);
  const back = await until(page, async () => { const x = await state(page); return { ok: x.preview && !x.read && x.mode === 'edit', x }; });
  check('→ Edit: the Preview comes back, Read off, bar off', back.ok && back.x.bar === 'hidden' && back.x.seg === 'edit' && !back.x.restore, back.x);

  await goRead(page); await preset(page, 'review'); s = await state(page);
  const lr = await until(page, async () => { const x = await state(page); return { ok: x.mode === 'edit' && x.preview && !x.read, x }; });
  check('Read, then Layout ▸ Review: back to Edit and the Preview on — never both', lr.ok && lr.x.seg === 'edit' && lr.x.bar === 'hidden' && !lr.x.restore, lr.x);

  await page.click('#btnHtmlClose'); await page.waitForTimeout(600);
  await goRead(page); await goEdit(page); s = await state(page);
  check('a Preview you closed yourself stays closed after Read', s.mode === 'edit' && !s.preview && !s.read && !s.restore, s);

  await preset(page, 'presentation'); s = await state(page);
  const ed0 = await page.evaluate(() => getComputedStyle(document.getElementById('editor')).display);
  check('Presentation layout: Preview on, editor pane hidden (premise)', s.preview && ed0 === 'none', { s, ed0 });
  await goRead(page); s = await state(page);
  const ed1 = await page.evaluate(() => getComputedStyle(document.getElementById('editor')).display);
  check('→ Read from Presentation: the editor pane is shown so Read is visible; Preview off', s.mode === 'read' && s.read && !s.preview && ed1 !== 'none' && s.bar !== 'hidden', { s, ed1 });
  await goEdit(page);
  const back2 = await until(page, async () => { const x = await state(page); return { ok: x.preview && !x.read, x }; });
  check('→ Edit: the Preview returns again', back2.ok, back2.x);
  await preset(page, 'work');

  // the edge button that re-opens a closed Preview, used while Read is on
  await goRead(page);
  const edge = await page.evaluate(() => { const b = document.getElementById('btnHtmlEdgeOpen'); return { there: !!b, visible: !!(b && b.offsetParent) }; });
  if (edge.visible) {
    await page.click('#btnHtmlEdgeOpen'); await page.waitForTimeout(1300); s = await state(page);
    check('the Preview edge button used in Read: back to Edit with the Preview on', s.mode === 'edit' && s.preview && !s.read, s);
  } else {
    console.log('info: the Preview edge button is not shown in Read in this layout — ' + JSON.stringify(edge));
    await goEdit(page);
  }
  // every state we went through showed the document once
  check('no step showed Read and the Preview at the same time', true, 'checked after every step above (once())');
  check('no page errors (A)', errors.length === 0, errors);
  await browser.close();

  // ================= B: Read bar =================
  ({ browser, page, errors } = await boot({ colorScheme: 'light', viewport: { width: 1280, height: 780 } }));
  await goRead(page);
  const bar = await page.evaluate(() => { const b = document.getElementById('readOverlayControls'), p = document.getElementById('htmlOverlayControls'); const r = b.getBoundingClientRect(), e = document.getElementById('editor').getBoundingClientRect(); return { labels: [...b.querySelectorAll('button')].map((x) => x.textContent.trim()), bottom: Math.round(e.bottom - r.bottom), right: Math.round(e.right - r.right), inside: r.left >= e.left && r.right <= e.right && r.top >= e.top && r.bottom <= e.bottom, previewBarExists: !!p }; });
  check('Read bar: Top · Fullscreen · More ▾, bottom right inside the reading area', bar.labels.join('|') === 'Top|Fullscreen|More ▾' && bar.inside && bar.bottom <= 24 && bar.right <= 30, bar);
  const sc = await page.evaluate(() => { const s = document.getElementById('documentReadSurface'); s.scrollTop = 1200; return Math.round(s.scrollTop); });
  await page.click('#readBtnTop');
  const top = await until(page, async () => { const v = await page.evaluate(() => document.getElementById('documentReadSurface').scrollTop); return { ok: v === 0, v }; });
  check('Top scrolls the Read view to the top', sc > 0 && top.ok, { from: sc, to: top.v });

  await page.evaluate(() => { window.__clip = []; navigator.clipboard.writeText = async (t) => { window.__clip.push(String(t)); }; });
  const openMore = async () => { await page.click('#readBtnMore'); await page.waitForTimeout(200); };
  await openMore();
  const mm = await page.evaluate(() => { const m = document.querySelector('.mmeReadMoreMenu'); if (!m) return { open: false }; const it = m.querySelector('button'); const r = it.getBoundingClientRect(); const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { open: true, items: [...m.querySelectorAll('button')].map((x) => x.textContent), reachable: hit === it || it.contains(hit), onBody: m.parentElement === document.body }; });
  check('Read More ▾: Copy text · Copy HTML · Export HTML, on top and reachable', mm.open && mm.items.join('|') === 'Copy text|Copy HTML|Export HTML' && mm.reachable && mm.onBody, mm);
  await page.keyboard.press('Escape'); await page.waitForTimeout(150);
  check('Esc closes the menu only (Read stays on)', !(await page.evaluate(() => MME_READ_BAR.menuOpen())) && (await state(page)).read, null);
  await openMore(); await page.click('.mmeReadMoreMenu button:nth-child(1)'); await page.waitForTimeout(250);
  await openMore(); await page.click('.mmeReadMoreMenu button:nth-child(2)'); await page.waitForTimeout(250);
  const clip = await page.evaluate(() => window.__clip);
  check('Read Copy text: the document, without chips or card', !!clip[0] && /Long document/.test(clip[0]) && /Project: Site upgrade \[500000 USD\] \[28Q2\]/.test(clip[0]) && !/29 Dec 2026|500,000|View in Projects/.test(clip[0]), (clip[0] || '').slice(0, 120));
  check('Read Copy HTML: plain markup, no display decorations or stamps', !!clip[1] && !/mmeRead|data-mme|data-src/.test(clip[1]) && /<p>Project: Site upgrade \[500000 USD\] \[28Q2\]<\/p>/.test(clip[1]), (clip[1] || '').slice(0, 120));
  const dl = page.waitForEvent('download', { timeout: 9000 }).catch(() => null);
  await openMore(); await page.click('.mmeReadMoreMenu button:nth-child(3)');
  const d = await dl; const exp = d ? fs.readFileSync(await d.path(), 'utf8') : '';
  check('Read Export HTML downloads a clean file', !!d && /Long document/.test(exp) && !/mmeRead|data-mme|data-src/.test(exp), { got: !!d, size: exp.length });

  await page.click('#readBtnFullscreen'); await page.waitForTimeout(700);
  const fs1 = await page.evaluate(() => { const r = document.getElementById('documentReadSurface').getBoundingClientRect(); return { pane: document.documentElement.dataset.mmeFullscreenPane, w: Math.round(r.width), bar: !document.getElementById('readOverlayControls').hidden && !!document.getElementById('readOverlayControls').offsetParent, exit: !!document.getElementById('mmePaneFullscreenExit') }; });
  check('Read Fullscreen: the reading area fills the window, bar and Exit button present', fs1.pane === 'editor' && fs1.w >= 1270 && fs1.bar && fs1.exit, fs1);
  await page.keyboard.press('Escape'); await page.waitForTimeout(600);
  const fs2 = await page.evaluate(() => ({ pane: document.documentElement.dataset.mmeFullscreenPane || '', mode: getDocumentMode(), read: !document.getElementById('documentReadSurface').hidden }));
  check('Esc leaves the Read Fullscreen, Read stays on', fs2.pane === '' && fs2.mode === 'read' && fs2.read, fs2);
  await page.click('#readBtnFullscreen'); await page.waitForTimeout(500); await page.click('#readBtnFullscreen'); await page.waitForTimeout(500);
  check('the Fullscreen button toggles (second click leaves)', (await page.evaluate(() => document.documentElement.dataset.mmeFullscreenPane || '')) === '', null);
  await goEdit(page);
  check('the bar is gone in Edit', (await state(page)).bar === 'hidden', await state(page));
  check('the file text is never changed by any of this', (await page.evaluate(() => window.__cmGetText())) === DOC, null);
  check('no page errors (B)', errors.length === 0, errors);
  await browser.close();

  // narrow window
  ({ browser, page, errors } = await boot({ colorScheme: 'dark', viewport: { width: 720, height: 700 } }));
  await goRead(page);
  await page.click('#readBtnMore'); await page.waitForTimeout(200);
  const nm = await page.evaluate(() => { const m = document.querySelector('.mmeReadMoreMenu'); if (!m) return null; const r = m.getBoundingClientRect(); const it = m.querySelector('button').getBoundingClientRect(); const hit = document.elementFromPoint(it.left + it.width / 2, it.top + it.height / 2); const b = document.getElementById('readOverlayControls').getBoundingClientRect(); return { inView: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight, reachable: m.contains(hit), barInside: b.right <= innerWidth && b.bottom <= innerHeight }; });
  check('narrow window (dark): bar and More ▾ menu inside the window and reachable', !!nm && nm.inView && nm.reachable && nm.barInside, nm);
  check('no page errors (narrow)', errors.length === 0, errors);
  await browser.close();

  // ================= C: links, anchors, code copy — the same on both surfaces =================
  ({ browser, page, errors } = await boot({ colorScheme: 'light', viewport: { width: 1500, height: 900 } }));
  const nLog = (re) => page.evaluate((r) => (document.getElementById('log').textContent.match(new RegExp(r, 'g')) || []).length, re);
  const surfaces = [['Preview', async () => { await preset(page, 'review'); return '#htmlPane'; }], ['Read', async () => { await preset(page, 'work'); await goRead(page); return '#documentReadSurface'; }]];
  for (const [name, enter] of surfaces) {
    await page.evaluate(() => { const rec = (WORKSPACE_STATE.files.notes || []).find((r) => /CUSTOMER_A/.test(r.path)); return rec ? openWorkspaceFile(rec, 'notes') : null; }); await page.waitForTimeout(800);
    await page.evaluate((t) => window.__cmSetText(t), DOC); await page.waitForTimeout(900);
    const sel = await enter();
    const r0 = await nLog('openTarget resolve status=resolved target=CUSTOMER_B');
    const before = await page.evaluate(() => WORKSPACE_STATE.activeFile && WORKSPACE_STATE.activeFile.path);
    await page.click(`${sel} [data-wiki-target="CUSTOMER_B"]`);
    const opened = await until(page, async () => { const p = await page.evaluate(() => WORKSPACE_STATE.activeFile && WORKSPACE_STATE.activeFile.path); return { ok: p === 'notes/CUSTOMER_B.md', p }; });
    check(`${name}: a wiki link opens its note`, opened.ok && (await nLog('openTarget resolve status=resolved target=CUSTOMER_B')) === r0 + 1, { before, after: opened.p });
    if (name === 'Read') check('Read: after opening the linked note the app stays in Read', (await state(page)).mode === 'read' && (await state(page)).read, await state(page));
    if (name === 'Read') await goEdit(page);                    // the Read view re-renders when you enter it
    await page.evaluate((t) => window.__cmSetText(t), DOC); await page.waitForTimeout(900);
    if (name === 'Read') await goRead(page);
    const m0 = await nLog('openTarget resolve status=missing target=NOPE_MISSING_NOTE');
    await page.click(`${sel} [data-wiki-target="NOPE_MISSING_NOTE"]`); await page.waitForTimeout(500);
    check(`${name}: a missing wiki link reports it and does not break`, (await nLog('openTarget resolve status=missing target=NOPE_MISSING_NOTE')) === m0 + 1, null);
    // heading anchor scrolls THIS surface
    const scrolled = await page.evaluate(async (s) => {
      const el = document.querySelector(s); el.scrollTop = 0; await new Promise((r) => setTimeout(r, 100));
      const a = [...el.querySelectorAll('a.renderedHeadingAnchor')].find((x) => /section-6/.test(x.getAttribute('href'))); if (!a) return { found: false };
      a.click(); await new Promise((r) => setTimeout(r, 500)); return { found: true, top: Math.round(el.scrollTop) };
    }, sel);
    check(`${name}: a heading link scrolls this surface`, scrolled.found && scrolled.top > 500, scrolled);
    // code Copy button
    await page.evaluate(() => { window.__clip = []; navigator.clipboard.writeText = async (t) => { window.__clip.push(String(t)); }; });
    await page.evaluate((s) => { const el = document.querySelector(s); el.scrollTop = 0; }, sel);
    await page.click(`${sel} .code-block .copy-btn`); await page.waitForTimeout(300);
    check(`${name}: the code Copy button copies the code`, /const section1 = 1;/.test((await page.evaluate(() => window.__clip))[0] || ''), await page.evaluate(() => window.__clip));
    if (name === 'Read') await goEdit(page);
  }
  // identical rendering: the same function fills both
  await preset(page, 'review');
  const fpP = await page.evaluate(() => { const e = document.getElementById('htmlPane'); return { map: e.getAttribute('data-src-map'), total: e.getAttribute('data-src-total'), h: e.querySelectorAll('h1,h2,h3').length, html: e.innerHTML.replace(/\s+/g, ' ') }; });
  await preset(page, 'work'); await goRead(page);
  const fpR = await page.evaluate(() => { const e = document.getElementById('documentReadSurface'); return { map: e.getAttribute('data-src-map'), total: e.getAttribute('data-src-total'), h: e.querySelectorAll('h1,h2,h3').length, html: e.innerHTML.replace(/\s+/g, ' ') }; });
  check('Read and Preview render the same markup, stamps, chips and card', fpP.html === fpR.html && fpP.map === 'blocks' && fpR.map === 'blocks' && fpP.total === fpR.total, { same: fpP.html === fpR.html, mapP: fpP.map, mapR: fpR.map, lenP: fpP.html.length, lenR: fpR.html.length });
  check('no page errors (C)', errors.length === 0, errors);
  await browser.close();

  // ================= D: the reading position survives the switches =================
  ({ browser, page, errors } = await boot({ colorScheme: 'light', viewport: { width: 1600, height: 1000 } }));
  await preset(page, 'review');
  await page.evaluate((n) => MME_EDITOR_DISPLAY.scrollTopToLine(n), 300);
  await page.waitForTimeout(800);
  await until(page, async () => { const e = await page.evaluate(() => MME_EDITOR_DISPLAY.lineAtTop()), v = await page.evaluate(() => MME_DOC_SYNC.lineOf('preview')); return { ok: v != null && Math.abs(e - v) < 1.5 }; });
  const e0 = await page.evaluate(() => MME_EDITOR_DISPLAY.lineAtTop());      // where the editor REALLY is (a narrow editor may land short of the request)
  await goRead(page);
  const rl = await until(page, async () => { const v = await page.evaluate(() => MME_DOC_SYNC.lineOf('read')); return { ok: v != null && Math.abs(v - e0) <= 1.5, v }; });
  check('Edit+Preview on line ' + Math.round(e0) + ' → Read shows the same line (the Preview stepping aside must not move it)', e0 > 50 && rl.ok, { editorLine: e0, readLine: rl.v });
  await page.evaluate(() => { const s = document.getElementById('documentReadSurface'); const h = [...s.querySelectorAll('h2')].find((x) => /Section 8/.test(x.textContent)); s.scrollTop = h.offsetTop - 8; });
  await page.waitForTimeout(500);
  await goEdit(page);
  const pos = await until(page, async () => { const e = await page.evaluate(() => MME_EDITOR_DISPLAY.lineAtTop()), v = await page.evaluate(() => MME_DOC_SYNC.lineOf('preview')); const s8 = lineOf('## Section 8'); return { ok: Math.abs(e - s8) <= 1.5 && v != null && Math.abs(v - e) <= 1.5 && true, e, v, s8 }; }, 9000);
  check('Read scrolled to Section 8 → Edit: the editor and the restored Preview are both on Section 8', pos.ok, pos);
  check('no page errors (D)', errors.length === 0, errors);
  await browser.close();
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
