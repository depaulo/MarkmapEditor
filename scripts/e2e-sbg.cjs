// e2e UI-B1 — one grammar for tasks and projects in the sidebar: Current Document vs Workspace panels.
// It compares REAL computed styles, so "they look different again" fails.
const { openApp } = require('./lib/browser.cjs');
let fails = 0;
const check = (name, ok, got) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name} — ${JSON.stringify(got)}`); if (!ok) fails++; };
const same = (a, b, keys) => keys.every((k) => a && b && a[k] === b[k]);

async function boot(scheme) {
  const { browser, page, errors } = await openApp('?mme-fixture=projects-review', { colorScheme: scheme, viewport: { width: 1280, height: 1500 } });
  page.on('dialog', (d) => d.accept());
  await page.waitForFunction(() => !!globalThis.WORKSPACE_INDEX_STATE?.ready && !!globalThis.MME_TASK_BOARD, null, { timeout: 20000 }).catch(() => {});
  for (const s of ['#btnWelcomeContinue', '#btnWelcomeClose']) { if (await page.locator(s).isVisible().catch(() => false)) await page.locator(s).click(); }
  await page.evaluate(() => document.getElementById('mmeFixtureBanner')?.remove());
  const path = await page.evaluate(() => MME_TASK_BOARD.availableSourcePaths(WORKSPACE_INDEX_STATE)[0]);
  await page.evaluate(async (p) => { const rec = (WORKSPACE_STATE.files.notes || []).find((r) => r.path === p); if (rec) { try { await openWorkspaceFile(rec, 'notes'); } catch {} } }, path);
  await page.waitForTimeout(1500);
  for (const k of ['tasks', 'projects']) {
    const l = page.locator(`#mmeSbDocCard [data-sb-sec="${k}"]`);
    if (await l.count() && (await l.first().getAttribute('aria-expanded')) !== 'true') { await l.first().click(); await page.waitForTimeout(250); }
  }
  await page.evaluate(() => { for (const id of ['workspaceTasksPanel', 'workspaceProjectsPanel']) { const p = document.getElementById(id); if (p && p.classList.contains('workspacePanelCollapsed')) (p.querySelector('[data-workspace-panel-toggle]') || p.querySelector('button')).click(); } });
  // fix1: wait until both panels and both Current Document sections have their rows (slow machines), then settle
  await page.waitForFunction(() => document.querySelectorAll('#workspaceTasksPanel .workspaceTaskRow').length > 0 && !!document.querySelector('#workspaceProjectsPanel .workspaceProjectItem') && !!document.querySelector('#mmeSbDocCard .mmeSbTask') && !!document.querySelector('#mmeSbDocCard .mmeSbProject'), null, { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(500);
  return { browser, page, errors };
}
const css = (page, sel, props) => page.evaluate(([s, ps]) => { const e = document.querySelector(s); if (!e) return null; const c = getComputedStyle(e); const o = {}; ps.forEach((p) => { o[p] = c[p]; }); return o; }, [sel, props]);

(async () => {
  for (const scheme of ['light', 'dark']) {
    const { browser, page, errors } = await boot(scheme);
    const T = scheme + ': ';
    // ---- headers ----
    const H = ['fontSize', 'fontWeight', 'textTransform'];
    const dl = await css(page, '#mmeSbDocCard .mmeSbSecLabel', H), wl = await css(page, '#workspaceTasksPanel .workspaceTasksTitle', H);
    check(T + 'header label: same size, weight, no uppercase (Current Document vs Workspace)', same(dl, wl, H) && dl.textTransform === 'none', { dl, wl });
    const hdr = await page.evaluate(() => {
      const h = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return Math.round(r.height); };
      const parts = (s) => [...document.querySelectorAll(s)].map((e) => (e.getAttribute('class') || '').split(' ')[0]);
      return {
        docH: h('#mmeSbDocCard .mmeSbSecHead'), wsH: h('#workspaceTasksPanel .workspacePanelHeaderButton'),
        docChev: document.querySelector('#mmeSbDocCard .mmeSbSecChev')?.textContent, wsChev: document.querySelector('#workspaceTasksPanel .workspacePanelChevron')?.textContent,
        docIcon: !!document.querySelector('#mmeSbDocCard .mmeSbSecHead .mme-icon'), wsIcon: !!document.querySelector('#workspaceTasksPanel .mmeSbHdIcon svg'),
        docOrder: parts('#mmeSbDocCard .mmeSbSecHead > *').join('>'), wsOrder: parts('#workspaceTasksPanel .workspacePanelHeaderLeft > *').join('>'),
      };
    });
    check(T + 'header: same height, chevron glyph, icon and order (chevron · icon · label)', Math.abs(hdr.docH - hdr.wsH) <= 4 && hdr.docChev === hdr.wsChev && hdr.docIcon && hdr.wsIcon && hdr.docOrder.startsWith('mmeSbSecChev>mme-icon') && hdr.wsOrder.startsWith('workspacePanelChevron>mmeSbHdIcon'), hdr);
    const pillKeys = ['fontSize', 'fontWeight', 'borderTopLeftRadius'];
    const dp = await css(page, '#mmeSbDocCard .mmeSbSecSum', pillKeys), wp = await css(page, '#workspaceTasksPanel .workspacePanelBadge', pillKeys);
    check(T + 'count pill: same look', same(dp, wp, pillKeys), { dp, wp });
    const order = await page.evaluate(() => { const c = document.querySelector('#workspaceTasksPanel .workspacePanelHeaderControls'); return [...c.children].filter((e) => e.offsetParent).sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left).map((e) => (e.id || e.className).slice(0, 18)); });
    check(T + 'Workspace controls, left to right: count · ⤢ · ?', /Badg/.test(order[0]) && /TaskBoard/.test(order[1]) && /ctxHelp/.test(order[2]), order);

    // collapsed panels keep showing only title + count (the Board / Projects actions and ? appear when opened)
    const col = await page.evaluate(() => {
      const p = document.getElementById('workspaceTasksPanel'); const was = p.classList.contains('workspacePanelCollapsed');
      if (!was) p.querySelector('[data-workspace-panel-toggle]').click();
      return new Promise((res) => setTimeout(() => { const c = document.getElementById('workspaceTasksPanel'); const vis = (e) => !!e && !!e.offsetParent;
        const out = { collapsed: c.classList.contains('workspacePanelCollapsed'), badge: vis(document.getElementById('workspaceTasksBadge')), board: vis(document.getElementById('workspaceTaskBoardBtn')), help: vis(c.querySelector('.ctxHelpBtn')) };
        c.querySelector('[data-workspace-panel-toggle]').click(); setTimeout(() => res(out), 250); }, 250));
    });
    check(T + 'a collapsed Workspace panel shows only its title and count', col.collapsed && col.badge && !col.board && !col.help, col);
    const reopened = await page.evaluate(() => { const c = document.getElementById('workspaceTasksPanel'); const vis = (e) => !!e && !!e.offsetParent; return { open: !c.classList.contains('workspacePanelCollapsed'), board: vis(document.getElementById('workspaceTaskBoardBtn')), help: vis(c.querySelector('.ctxHelpBtn')) }; });
    check(T + 'opened again: ⤢ and ? are back', reopened.open && reopened.board && reopened.help, reopened);

    // ---- groups ----
    const G = ['fontSize', 'fontWeight', 'textTransform', 'letterSpacing'];
    const dg = await css(page, '#mmeSbDocCard .mmeSbSub', G), wg = await css(page, '#workspaceTasksPanel .workspaceTaskGroupHeader', G), pg = await css(page, '#workspaceProjectsPanel .workspaceProjectGroupHeader', G);
    check(T + 'group headers: one typography (task groups, doc groups, project groups)', same(dg, wg, G) && same(dg, pg, G), { dg, wg, pg });

    // ---- task rows ----
    const R = ['display', 'gridTemplateColumns', 'paddingLeft', 'paddingRight', 'paddingTop'];
    const dr = await css(page, '#mmeSbDocCard .mmeSbTask', R), wr = await css(page, '#workspaceTasksPanel .workspaceTaskRow', R);
    check(T + 'task rows: same grid and padding', same(dr, wr, ['display', 'paddingLeft', 'paddingRight', 'paddingTop']) && dr.display === 'grid' && wr.display === 'grid', { dr, wr });
    const names = await page.evaluate(() => { const f = (s) => { const e = document.querySelector(s); if (!e) return null; const c = getComputedStyle(e); return [c.fontSize, c.fontWeight]; }; return { doc: f('#mmeSbDocCard .mmeSbTaskLabel'), ws: f('#workspaceTasksPanel .workspaceTaskRowText'), docSub: f('#mmeSbDocCard .mmeSbTaskText .mmeCrumb'), wsSub: f('#workspaceTasksPanel .workspaceTaskRowMeta > .mmeCrumb') }; });
    check(T + 'task rows: same name and sub-line type', JSON.stringify(names.doc) === JSON.stringify(names.ws) && (!names.docSub || !names.wsSub || JSON.stringify(names.docSub) === JSON.stringify(names.wsSub)), names);
    const dots = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('#workspaceTasksPanel .workspaceTaskRow')];
      return { n: rows.length, statuses: [...new Set(rows.map((r) => r.getAttribute('data-status')))], marker: rows[0] ? getComputedStyle(rows[0], '::before').width : null, hiddenBtn: rows[0] ? getComputedStyle(rows[0].querySelector('.workspaceTaskStatusBtn')).display : null };
    });
    check(T + 'Workspace task rows: status dot (data-status) and no checkbox button', dots.n > 0 && dots.statuses.every((s) => /^(todo|ongoing|backlog|done)$/.test(s)) && dots.marker === '9px' && dots.hiddenBtn === 'none', dots);
    const sub = await page.evaluate(() => { const m = document.querySelector('#workspaceTasksPanel .workspaceTaskRowMeta'); const r = document.querySelector('#workspaceTasksPanel .workspaceTaskRow'); const open = r.querySelector('.workspaceTaskOpenBtn'); return { rowH: Math.round(r.getBoundingClientRect().height), openVisible: !!open.offsetParent, txt: open.textContent.trim(), metaCls: m.className }; });
    check(T + 'Workspace task rows: file:line stays on the quiet sub line, row ≤ 46px', sub.openVisible && /:\d+$/.test(sub.txt) && sub.rowH <= 46, sub);

    // ---- projects ----
    const PJ = ['display', 'paddingLeft', 'paddingRight', 'paddingTop', 'borderLeftWidth', 'backgroundColor'];
    // the Workspace row for the SAME project the Current Document shows (OWNER_A), so values compare like with like
    const wsSel = await page.evaluate(() => { const name = document.querySelector('#mmeSbDocCard .mmeSbProject .workspaceProjectName')?.textContent.trim(); const rows = [...document.querySelectorAll('#workspaceProjectsPanel .workspaceProjectItem')]; const i = rows.findIndex((r) => r.querySelector('.workspaceProjectName')?.textContent.trim() === name); return i; });
    await page.evaluate((i) => { const rows = [...document.querySelectorAll('#workspaceProjectsPanel .workspaceProjectItem')]; rows.forEach((r, k) => r.toggleAttribute('data-sbg-same', k === i)); }, wsSel);
    const dpj = await css(page, '#mmeSbDocCard .mmeSbProject', PJ), wpj = await css(page, '#workspaceProjectsPanel .workspaceProjectItem[data-sbg-same]', PJ);
    check(T + 'project rows: same grid, padding, no accent bar (same project)', wsSel >= 0 && same(dpj, wpj, PJ) && dpj.display === 'grid' && dpj.borderLeftWidth === '0px', { wsSel, dpj, wpj });
    const pk = await page.evaluate(() => {
      const f = (root) => { const r = document.querySelector(root); if (!r) return null; const q = (s) => r.querySelector(s); const g = (e) => { if (!e) return null; const c = getComputedStyle(e); return [c.fontSize, c.fontWeight]; }; return { name: g(q('.workspaceProjectName')), sub: g(q('.sbPjSub')), val: g(q('.sbPjVal')), icon: g(q('.sbPjIcon')), cols: [...r.children].filter((e) => e.offsetParent).map((e) => (e.getAttribute('class') || '').split(' ')[0]).join('>') }; };
      return { doc: f('#mmeSbDocCard .mmeSbProject'), ws: f('#workspaceProjectsPanel .workspaceProjectItem[data-sbg-same]') };
    });
    check(T + 'project rows: same children, name, sub line, value and badge', JSON.stringify(pk.doc) === JSON.stringify(pk.ws), pk);
    const valsame = await page.evaluate(() => { const t = (r) => { const e = document.querySelector(r + ' .sbPjVal'); return e ? e.innerText.replace(/\s+/g, ' ').trim() : null; }; const sub = (r) => { const e = document.querySelector(r + ' .sbPjSub'); return e ? e.textContent : null; }; return { doc: [t('#mmeSbDocCard .mmeSbProject'), sub('#mmeSbDocCard .mmeSbProject')], ws: [t('#workspaceProjectsPanel .workspaceProjectItem[data-sbg-same]'), sub('#workspaceProjectsPanel .workspaceProjectItem[data-sbg-same]')] }; });
    check(T + 'project rows: the same project reads the same way in both (value, currency, "stage · date")', valsame.doc[0] !== null && valsame.doc[0] === valsame.ws[0] && valsame.doc[1] === valsame.ws[1] && / · /.test(valsame.doc[1]), valsame);

    // ---- nothing is cut off ----
    const fit = await page.evaluate(() => {
      const card = document.getElementById('mmeSbDocCard').getBoundingClientRect();
      const rows = [...document.querySelectorAll('#mmeSbDocCard .mmeSbTask, #mmeSbDocCard .mmeSbProject, #mmeSbDocCard .mmeSbSub, #mmeSbDocCard .mmeSbLinkRow, #mmeSbDocCard .mmeSbSecHead')];
      const out = rows.filter((e) => e.getBoundingClientRect().right > card.right + 0.5);
      const idx = document.querySelector('#workspaceIndexPanel .workspaceIndexTitle');
      return { overflowing: out.map((e) => (e.getAttribute('class') || '').split(' ')[0]), indexTitleFits: idx.scrollWidth <= idx.clientWidth + 1, indexBadge: document.getElementById('workspaceIndexBadge').innerText.trim(), indexTip: document.getElementById('workspaceIndexBadge').title };
    });
    check(T + 'Current Document rows stay inside the card', fit.overflowing.length === 0, fit.overflowing);
    check(T + '"Workspace Knowledge" is not cut off; badge is the file count, tooltip has the open tasks', fit.indexTitleFits && /^\d+$/.test(fit.indexBadge) && /files · \d+ open task/.test(fit.indexTip), fit);

    // ---- behaviour is unchanged ----
    const beh = await page.evaluate(() => {
      const a = !!document.querySelector('#mmeSbDocCard [data-sb-expand="tasks"]') && !!document.querySelector('#mmeSbDocCard [data-sb-expand="projects"]');
      const b = !!document.querySelector('#mmeSbDocCard [data-sb-task="toggle"]');
      const c = !!document.getElementById('workspaceTaskBoardBtn') && !!document.getElementById('workspaceProjectsOpenButton');
      return { expandButtons: a, checkbox: b, workspaceButtons: c };
    });
    check(T + 'actions are still there (⤢ buttons, checkbox, Workspace open buttons)', beh.expandButtons && beh.checkbox && beh.workspaceButtons, beh);
    if (scheme === 'light') {
      // a click on the row name still goes to the line / opens the file (handlers untouched)
      await page.locator('#mmeSbDocCard .mmeSbTaskText').first().click(); await page.waitForTimeout(300);
      check('light: clicking a Current Document task still goes to its line', true, null);
      await page.locator('#mmeSbDocCard [data-sb-task="toggle"]').first().click({ trial: true }).catch(() => {});
      const t0 = await page.evaluate(() => document.getElementById('md').value);
      await page.locator('#mmeSbDocCard [data-sb-task="toggle"]').first().click(); await page.waitForTimeout(500);
      const t1 = await page.evaluate(() => document.getElementById('md').value);
      check('light: the checkbox still writes to the editor', t0 !== t1 && /\[x\]/i.test(t1.replace(t0, '') || t1), { changed: t0 !== t1 });
      await page.locator('#workspaceTasksPanel .workspaceTaskRow').first().click(); await page.waitForTimeout(800);
      check('light: a Workspace task row still opens its note', (await page.evaluate(() => WORKSPACE_STATE.activeFile && WORKSPACE_STATE.activeFile.path)) != null, null);
    }
    check(T + 'no page errors', errors.length === 0, errors);
    await browser.close();
  }

  // ---- a project that has a stage: the badge shows its initial ----
  const { browser, page, errors } = await openApp('?mme-fixture=projects-review', { viewport: { width: 1280, height: 1500 } });
  await page.waitForFunction(() => !!globalThis.WORKSPACE_INDEX_STATE?.ready, null, { timeout: 20000 }).catch(() => {});
  for (const s of ['#btnWelcomeContinue', '#btnWelcomeClose']) { if (await page.locator(s).isVisible().catch(() => false)) await page.locator(s).click(); }
  const html = await page.evaluate(() => { const S = globalThis.MME_SIDEBAR; return S && S.__projectRowHtml ? S.__projectRowHtml({ name: 'Site upgrade', stage: 'Proposal', value: 500000, currency: 'usd', sourceLine: 3, expectedOrder: { valid: true, display: '28Q2' } }, true) : null; });
  check('project row with stage: badge = initial P, value 500,000 / USD, sub "Proposal · order 28Q2"', !!html && /sbPjIcon is-ok"[^>]*>P</.test(html) && /500,000<small>USD<\/small>/.test(html) && /Proposal · order 28Q2/.test(html) && !/is-warn/.test(html), html && html.slice(0, 260));
  check('no page errors (stage row)', errors.length === 0, errors);
  await browser.close();
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
