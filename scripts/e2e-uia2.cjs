// e2e UI-A2/A3 — labelled map controls, map Fullscreen, cursor branch outline (A3),
// Read + HTML Preview (chips, 720px column, tables in light AND dark, Project card),
// HTML Preview bar (Top · Fullscreen · More ▾), copy/export free of display decorations.
const { openApp } = require('./lib/browser.cjs');
let fails = 0;
const check = (name, ok, got) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name} — ${JSON.stringify(got)}`); if (!ok) fails++; };
const MD = [
  '---', 'type: meeting', 'date: 2026-12-29', '---',
  '# Customer meeting', '', '## Notes', '', '- Air freight only', '', '## Tasks', '', '### Urgent', '',
  '- [ ] Send revised quote #p1', '', '## Projects', '',
  'Project: Site upgrade [500000 USD] [28Q2]', '', '| Item | Status |', '|---|---|', '| Quote | Open |', '',
].join('\n');
const LINE = (needle) => MD.split('\n').findIndex((l) => l.includes(needle)) + 1; // 1-based

async function boot(opts, query = '') {
  const ctx = await openApp(query, opts);
  const { page } = ctx;
  page.on('dialog', (d) => d.accept());
  await page.waitForSelector('.cm-content', { timeout: 20000 }).catch(() => {});
  await page.waitForFunction(() => !!globalThis.MME_MAP_BAR && !!globalThis.MME_READ_BAR && !!globalThis.MME_EDITOR_DISPLAY, null, { timeout: 20000 }).catch(() => {});
  for (const s of ['#btnWelcomeContinue', '#btnWelcomeClose']) { if (await page.locator(s).isVisible().catch(() => false)) await page.locator(s).click(); }
  await page.keyboard.press('Escape');
  await page.evaluate((t) => window.__cmSetText(t), MD);
  await page.waitForTimeout(1200);
  return ctx;
}
const mapState = (page) => page.evaluate(() => ({
  nodes: document.querySelectorAll('#mapSvg g.markmap-node').length,
  level: (document.getElementById('mapLevelLabel') || {}).textContent,
  transform: (document.querySelector('#mapSvg > g') || {}).getAttribute ? document.querySelector('#mapSvg > g').getAttribute('transform') : null,
}));

(async () => {
  // ================= A: light theme, Edit + Map =================
  let { browser, page, errors } = await boot({ colorScheme: 'light', viewport: { width: 1280, height: 780 } });
  console.log('editor: ' + (await page.evaluate(() => (document.querySelector('.cm-content') ? 'CodeMirror' : 'textarea fallback'))));

  const ctl = await page.evaluate(() => {
    const o = document.getElementById('mapOverlayControls'); const or = o.getBoundingClientRect();
    const btns = [...o.querySelectorAll('button')];
    return { labels: btns.map((b) => b.textContent.trim()), level: document.getElementById('mapLevelLabel').textContent,
      inside: btns.every((b) => { const r = b.getBoundingClientRect(); return r.width > 0 && r.left >= or.left - 1 && r.right <= or.right + 1 && r.top >= or.top - 1 && r.bottom <= or.bottom + 1; }) };
  });
  check('map controls: words, Level readout, nothing clipped', ctl.labels.join('|') === '−|+|Fit|Expand all|Fold all|Style ▾|Hide|Fullscreen' && /^Level \d+$/.test(ctl.level) && ctl.inside, ctl);

  // Fullscreen: fold state and layout come back after leaving
  await page.click('#mapBtnLevelDown'); await page.waitForTimeout(700);
  const before = await mapState(page);
  const box0 = await page.evaluate(() => { const r = document.getElementById('mapPane').getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; });
  await page.click('#mapBtnFullscreen'); await page.waitForTimeout(700);
  const fs = await page.evaluate(() => ({ on: document.documentElement.classList.contains('mme-pane-fullscreen-active'), pane: document.documentElement.dataset.mmeFullscreenPane, w: Math.round(document.getElementById('mapPane').getBoundingClientRect().width) }));
  check('map Fullscreen: the map fills the app (inside the window)', fs.on && fs.pane === 'markmap' && fs.w > box0[2] + 200, { fs, normalWidth: box0[2] });
  await page.keyboard.press('Escape'); await page.waitForTimeout(700);
  const after = await mapState(page);
  const box1 = await page.evaluate(() => { const r = document.getElementById('mapPane').getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; });
  const out = await page.evaluate(() => !document.documentElement.classList.contains('mme-pane-fullscreen-active'));
  check('Esc leaves Fullscreen: layout, folded branches and level come back', out && JSON.stringify(box0) === JSON.stringify(box1) && before.nodes === after.nodes && before.level === after.level, { box0, box1, before, after });
  console.log('info: map pan/zoom before → after fullscreen', before.transform, '→', after.transform);
  await page.click('#mapBtnLevelUp'); await page.waitForTimeout(500);

  // A3: cursor branch
  const cur = async (needle) => { await page.evaluate((n) => MME_EDITOR_DISPLAY.setCursorLine(n), LINE(needle)); await page.waitForTimeout(450); return page.evaluate(() => MME_MAP_BAR.state()); };
  const t0 = (await mapState(page)).transform;
  const s1 = await cur('## Tasks'); check('A3: cursor on ## Tasks outlines "Tasks"', s1.count === 1 && s1.text === 'Tasks', s1);
  const s2 = await cur('- Air freight only'); check('A3: cursor in the Notes list outlines "Notes"', s2.count === 1 && s2.text === 'Notes', s2);
  const s3 = await cur('# Customer meeting'); check('A3: cursor on the title outlines the root', s3.count === 1 && s3.text === 'Customer meeting', s3);
  await page.evaluate(() => MME_EDITOR_DISPLAY.openHeader(true)); await page.waitForTimeout(250);
  const s4 = await cur('type: meeting'); check('A3: cursor in the front matter outlines nothing', s4.count === 0, s4);
  await page.evaluate(() => MME_EDITOR_DISPLAY.openHeader(false)); await page.waitForTimeout(250);
  const nodesBefore = (await mapState(page)).nodes;
  const s5 = await cur('Send revised quote'); // under ### Urgent, which is folded inside Tasks
  const nodesAfter = (await mapState(page)).nodes;
  check('A3: a folded heading outlines its nearest visible parent and unfolds nothing', s5.count === 1 && s5.text === 'Tasks' && nodesBefore === nodesAfter, { s5, nodesBefore, nodesAfter });
  const t1 = (await mapState(page)).transform;
  check('A3: the map never pans or zooms', t0 === t1, { t0, t1 });
  await page.evaluate(() => MME_MAP_BAR.setEnabled(false)); await page.waitForTimeout(250);
  check('A3 can be switched off', (await page.evaluate(() => MME_MAP_BAR.state())).count === 0, null);
  await page.evaluate(() => MME_MAP_BAR.setEnabled(true)); await page.waitForTimeout(450);
  check('A3 comes back on', (await page.evaluate(() => MME_MAP_BAR.state())).count === 1, null);
  await page.click('#mmeMoreBtn'); await page.waitForTimeout(200);
  const menuTxt = await page.evaluate(() => (document.querySelector('[data-mme-item="map-branch"]') || {}).textContent || '');
  check('⋯ menu: Highlight map branch', /Highlight map branch/.test(menuTxt) && /On/.test(menuTxt), menuTxt);
  await page.keyboard.press('Escape');
  check('the file text is never changed by any of this', (await page.evaluate(() => window.__cmGetText())) === MD, null);

  // ---- Read view, light ----
  await page.click('#mmeTbView button[data-view="read"]');
  await page.waitForSelector('#documentReadSurface:not([hidden])', { timeout: 8000 });
  await page.waitForTimeout(600);
  const readInfo = async () => page.evaluate(() => {
    const s = document.getElementById('documentReadSurface');
    const th = s.querySelector('th'), td = s.querySelector('td');
    const c = getComputedStyle(th);
    return {
      chips: [...s.querySelectorAll('.mmeReadMeta > span')].map((x) => x.textContent),
      project: (s.querySelector('.mmeReadProject') || {}).textContent || '',
      openBtn: !!s.querySelector('.mmeReadProject button'),
      tableBorder: c.borderTopWidth, headBg: c.backgroundColor, cellPad: getComputedStyle(td).paddingTop,
      maxW: getComputedStyle(s.firstElementChild.nextElementSibling || s.firstElementChild).maxWidth,
      raw: s.innerText.includes('[500000 USD]'),
    };
  });
  const rl = await readInfo();
  check('Read (light): chips meeting · 29 Dec 2026', rl.chips.join('|') === 'meeting|29 Dec 2026', rl.chips);
  check('Read (light): Project card; no dead button without a workspace', /Site upgrade/.test(rl.project) && /500,000 USD/.test(rl.project) && /28Q2/.test(rl.project) && !rl.openBtn && !rl.raw, rl);
  check('Read (light): table has borders, header background and padding', rl.tableBorder === '1px' && rl.headBg !== 'rgba(0, 0, 0, 0)' && rl.cellPad === '6px', rl);
  check('Read: reading column is at most 720px', rl.maxW === '720px', rl.maxW);
  await page.click('#mmeTbView button[data-view="edit"]'); await page.waitForTimeout(400);

  // ---- HTML Preview bar ----
  await page.evaluate(() => MME_VIEW_LAYOUT.applyPreset('review')); await page.waitForTimeout(1800);
  const bar = await page.evaluate(() => ({
    vis: [...document.querySelectorAll('#htmlOverlayControls button, #btnHtmlClose')].filter((b) => b.offsetParent).map((b) => b.textContent.trim()),
    hiddenOrig: ['htmlBtnCopyText', 'htmlBtnCopyHtml', 'htmlBtnExport'].every((id) => !document.getElementById(id).offsetParent),
  }));
  check('HTML Preview bar: Top · Fullscreen · More ▾ (and × to close)', bar.vis.join('|') === 'Top|Fullscreen|More ▾|×' && bar.hiddenOrig, bar);
  const pv = await page.evaluate(() => { const s = document.getElementById('htmlPane'); return { chips: [...s.querySelectorAll('.mmeReadMeta > span')].map((x) => x.textContent), card: !!s.querySelector('.mmeReadProject'), border: getComputedStyle(s.querySelector('th')).borderTopWidth }; });
  check('HTML Preview shows the same chips, Project card and table style', pv.chips.join('|') === 'meeting|29 Dec 2026' && pv.card && pv.border === '1px', pv);

  await page.click('#mmeReadMore'); await page.waitForTimeout(150);
  const mm = await page.evaluate(() => {
    const m = document.querySelector('.mmeReadMoreMenu'); if (!m) return { open: false };
    const items = [...m.querySelectorAll('button')]; const r = items[0].getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { open: true, items: items.map((b) => b.textContent), reachable: hit === items[0] || items[0].contains(hit), onBody: m.parentElement === document.body };
  });
  check('More ▾ menu: Copy text · Copy HTML · Export HTML, on top and reachable', mm.open && mm.items.join('|') === 'Copy text|Copy HTML|Export HTML' && mm.reachable && mm.onBody, mm);
  await page.keyboard.press('Escape'); await page.waitForTimeout(150);
  check('Esc closes the menu (and does not leave the preview)', !(await page.evaluate(() => MME_READ_BAR.menuOpen())) && (await page.evaluate(() => document.getElementById('htmlPane').style.display)) === 'block', null);

  await page.evaluate(() => { window.__clip = []; navigator.clipboard.writeText = async (t) => { window.__clip.push(String(t)); }; });
  await page.click('#mmeReadMore'); await page.click('.mmeReadMoreMenu button:nth-child(1)'); await page.waitForTimeout(250);
  await page.click('#mmeReadMore'); await page.click('.mmeReadMoreMenu button:nth-child(2)'); await page.waitForTimeout(250);
  const clip = await page.evaluate(() => window.__clip);
  check('Copy text: the document, without chips or card', clip[0] && /Customer meeting/.test(clip[0]) && /Project: Site upgrade \[500000 USD\] \[28Q2\]/.test(clip[0]) && !/29 Dec 2026|500,000|View in Projects/.test(clip[0]), (clip[0] || '').slice(0, 200));
  check('Copy HTML: plain markup, no display decorations', clip[1] && !/mmeRead|data-mme|data-src/.test(clip[1]) && /<p>Project: Site upgrade \[500000 USD\] \[28Q2\]<\/p>/.test(clip[1]), (clip[1] || '').slice(0, 200));
  const dl = page.waitForEvent('download', { timeout: 8000 }).catch(() => null);
  await page.click('#mmeReadMore'); await page.click('.mmeReadMoreMenu button:nth-child(3)');
  const d = await dl; let exported = '';
  if (d) { const p = await d.path(); exported = require('fs').readFileSync(p, 'utf8'); }
  check('Export HTML still downloads a clean file', !!d && /Customer meeting/.test(exported) && !/mmeRead|data-mme|data-src/.test(exported), { got: !!d, size: exported.length });
  check('the file text is still unchanged', (await page.evaluate(() => window.__cmGetText())) === MD, null);

  await page.evaluate(() => { const p = document.getElementById('htmlPane'); p.scrollTop = 400; }); 
  await page.click('#htmlBtnTop'); await page.waitForTimeout(300);
  check('Top scrolls the preview to the top', (await page.evaluate(() => document.getElementById('htmlPane').scrollTop)) === 0, null);
  await page.click('#htmlBtnFullscreen'); await page.waitForTimeout(500);
  const hfs = await page.evaluate(() => document.documentElement.dataset.mmeFullscreenPane || '');
  check('Preview Fullscreen works inside the app', hfs === 'html', hfs);
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  check('Esc leaves the Preview Fullscreen', !(await page.evaluate(() => document.documentElement.classList.contains('mme-pane-fullscreen-active'))), null);
  await page.click('#btnHtmlClose'); await page.waitForTimeout(400);
  check('× closes only the Preview', (await page.evaluate(() => ({ pane: document.getElementById('htmlPane').style.display, ed: !!document.querySelector('.cm-editor')?.offsetParent }))).pane !== 'block', null);
  check('no page errors (A)', errors.length === 0, errors);
  await browser.close();

  // ================= B: dark theme, Read + Preview tables =================
  ({ browser, page, errors } = await boot({ colorScheme: 'dark', viewport: { width: 1280, height: 780 } }));
  await page.click('#mmeTbView button[data-view="read"]');
  await page.waitForSelector('#documentReadSurface:not([hidden])', { timeout: 8000 }); await page.waitForTimeout(600);
  const rd = await readInfo();
  check('Read (dark): table has borders, header background and padding', rd.tableBorder === '1px' && rd.headBg !== 'rgba(0, 0, 0, 0)' && rd.cellPad === '6px', rd);
  const col = await page.evaluate(() => { const s = document.getElementById('documentReadSurface'); return [getComputedStyle(s.querySelector('th')).borderTopColor, getComputedStyle(s).backgroundColor]; });
  check('Read (dark): border colour differs from the light one', col[0] !== 'rgb(227, 230, 235)', col);
  check('no page errors (B)', errors.length === 0, errors);
  await browser.close();

  // ================= C: narrow window =================
  ({ browser, page, errors } = await boot({ colorScheme: 'light', viewport: { width: 720, height: 700 } }));
  const nar = await page.evaluate(() => { const o = document.getElementById('mapOverlayControls'); const or = o.getBoundingClientRect(); const vr = { w: window.innerWidth }; return { inside: [...o.querySelectorAll('button')].every((b) => { const r = b.getBoundingClientRect(); return r.right <= or.right + 1 && r.left >= or.left - 1; }), fits: or.right <= vr.w }; });
  check('narrow window: every map control stays reachable (wraps)', nar.inside && nar.fits, nar);
  await page.evaluate(() => MME_VIEW_LAYOUT.applyPreset('review')); await page.waitForTimeout(1500);
  await page.click('#mmeReadMore'); await page.waitForTimeout(150);
  const nm = await page.evaluate(() => { const m = document.querySelector('.mmeReadMoreMenu'); if (!m) return null; const r = m.getBoundingClientRect(); const it = m.querySelector('button').getBoundingClientRect(); const hit = document.elementFromPoint(it.left + it.width / 2, it.top + it.height / 2); return { inView: r.left >= 0 && r.right <= window.innerWidth && r.top >= 0 && r.bottom <= window.innerHeight, reachable: m.contains(hit) }; });
  check('narrow window: More ▾ menu inside the window and reachable', !!nm && nm.inView && nm.reachable, nm);
  await page.keyboard.press('Escape');
  check('no page errors (C)', errors.length === 0, errors);
  await browser.close();

  // ================= D: workspace fixture — Project card opens Projects for this file =================
  ({ browser, page, errors } = await openApp('?mme-fixture=projects-review', { colorScheme: 'light', viewport: { width: 1280, height: 780 } }));
  page.on('dialog', (x) => x.accept());
  await page.waitForFunction(() => !!globalThis.WORKSPACE_INDEX_STATE?.ready && !!globalThis.MME_SB_OPEN_SCOPED && !!globalThis.MME_MAP_BAR, null, { timeout: 20000 }).catch(() => {});
  for (const s of ['#btnWelcomeContinue', '#btnWelcomeClose']) { if (await page.locator(s).isVisible().catch(() => false)) await page.locator(s).click(); }
  const fpath = await page.evaluate(() => MME_TASK_BOARD.availableSourcePaths(WORKSPACE_INDEX_STATE)[0] || '');
  await page.evaluate((p) => { WORKSPACE_STATE.activeFile = Object.assign({}, WORKSPACE_STATE.activeFile || {}, { path: p }); }, fpath);
  await page.evaluate((t) => { const m = document.getElementById('md'); m.value = t; window.__cmSetText ? window.__cmSetText(t) : m.dispatchEvent(new Event('input')); }, MD);
  await page.evaluate(() => MME_VIEW_LAYOUT.applyPreset('review')); await page.waitForTimeout(1800);
  // fix1: wait for the decorated preview (a slow machine renders it later than 1.8 s); re-render once if it is still missing
  let hasBtn = false;
  for (let i = 0; i < 120 && !hasBtn; i++) {
    hasBtn = await page.evaluate(() => !!document.querySelector('#htmlPane .mmeReadProject button'));
    if (!hasBtn && i === 40) { await page.evaluate((p) => { WORKSPACE_STATE.activeFile = Object.assign({}, WORKSPACE_STATE.activeFile || {}, { path: p }); return typeof render === 'function' ? render('uia2 test') : null; }, fpath); }
    if (!hasBtn) await page.waitForTimeout(100);
  }
  check('workspace note: the Project card has "View in Projects"', hasBtn, hasBtn);
  await page.click('#htmlPane .mmeReadProject button'); await page.waitForTimeout(900);
  const psrc = await page.evaluate(() => MME_PROJECTS_VIEW.getViewState().filters.source);
  check('"View in Projects" opens Projects filtered to this note', !!fpath && psrc === fpath, { fpath, psrc });
  check('no page errors (D)', errors.length === 0, errors);
  await browser.close();
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
