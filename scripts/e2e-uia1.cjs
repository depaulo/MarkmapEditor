// e2e UI-A1 — editor display (folded header, headings/marks, automatic-notes chip,
// one tool row). Display only: the file text must never change.
const { openApp } = require('./lib/browser.cjs');
let fails = 0;
const check = (name, ok, got) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name} — ${JSON.stringify(got)}`); if (!ok) fails++; };
const SAMPLE = [
  '---', 'type: meeting', 'date: 2026-12-29', '---',
  '# Weekly', '## Tasks',
  '- [ ] Send quote #p1 <!-- mme-task: status=ongoing; started=2026-12-20 -->',
  '- [x] Call Ana <!-- mme-task: completed=2026-12-28 -->',
  'Project: Alpha [10 USD]',
  '<!-- mme-project: id=alpha; created=2026-12-01; stage=Proposal -->',
  '', 'End line', '',
].join('\n');

(async () => {
  const { browser, page, errors } = await openApp('', { initScript: () => { try { localStorage.removeItem('mme.showAutoNotes'); localStorage.removeItem('mme.foldHeader'); } catch {} } });
  page.on('dialog', (d) => d.accept());
  await page.waitForSelector('.cm-content', { timeout: 15000 }).catch(() => {});
  console.log('editor: ' + (await page.evaluate(() => (document.querySelector('.cm-content') ? 'CodeMirror' : 'textarea fallback'))));
  await page.waitForFunction(() => !!globalThis.MME_EDITOR_DISPLAY && !!globalThis.MME_EDITOR_BAR, null, { timeout: 20000 }).catch(() => {});
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  check('display module installed', await page.evaluate(() => !!globalThis.MME_EDITOR_DISPLAY), true);

  const txt = () => page.evaluate(() => window.__cmGetText());
  const vis = () => page.evaluate(() => document.querySelector('.cm-content').innerText);
  const st = () => page.evaluate(() => MME_EDITOR_DISPLAY.state());
  await page.evaluate((s) => window.__cmSetText(s), SAMPLE);
  await page.waitForTimeout(400);

  let s = await st();
  check('defaults: header folded, automatic notes hidden', s.folded && !s.prefs.showAuto && s.prefs.foldHeader, s);
  check('3 chips (2 task + 1 project), project line hidden', s.chips === 3 && s.hiddenLines === 1, s);
  const chipText = await page.evaluate(() => (document.querySelector('.cm-mme-fm') || {}).textContent || '');
  check('header chip text', chipText.includes('meeting · 2026-12-29'), chipText);
  let v = await vis();
  check('editor shows no raw notes / header', !/mme-task|mme-project|type: meeting/.test(v), v.slice(0, 120));
  check('file text unchanged', (await txt()) === SAMPLE, (await txt()).length);
  check('heading + priority styles', await page.evaluate(() => !!document.querySelector('.cm-line.cm-mme-h1') && !!document.querySelector('.cm-line.cm-mme-h2') && !!document.querySelector('.cm-mme-pri1') && !!document.querySelector('.cm-line.cm-mme-prj')), true);

  // caret never sits on the folded header
  await page.evaluate(() => { window.__cmScrollToLine(0); });
  await page.waitForTimeout(250);
  const off = await page.evaluate(() => MME_EDITOR_DISPLAY.cursor());
  check('caret moved below folded header', off > SAMPLE.indexOf('---\n# Weekly') + 3, off);
  await page.keyboard.type('Z');
  await page.waitForTimeout(150);
  const t1 = await txt();
  check('typing keeps the header intact', t1.startsWith('---\ntype: meeting\ndate: 2026-12-29\n---\n'), t1.slice(0, 50));
  await page.evaluate((s) => window.__cmSetText(s), SAMPLE); await page.waitForTimeout(300);

  // cursor line shows raw
  await page.evaluate(() => MME_EDITOR_DISPLAY.setCursorLine(7)); await page.waitForTimeout(200);
  v = await vis(); s = await st();
  check('cursor on task line shows its raw note', /mme-task: status=ongoing/.test(v) && s.chips === 2, s);
  await page.evaluate(() => MME_EDITOR_DISPLAY.setCursorLine(5)); await page.waitForTimeout(200);

  // chip card
  await page.click('.cm-mme-auto-project'); await page.waitForTimeout(200);
  const cardTxt = await page.evaluate(() => (document.querySelector('.mmeAutoCard') || {}).textContent || '');
  check('chip opens card with fields', /Stage/.test(cardTxt) && /Proposal/.test(cardTxt) && /Show raw/.test(cardTxt), cardTxt);
  await page.click('.mmeAutoCard button:last-child'); await page.waitForTimeout(250);
  v = await vis();
  check('Show raw reveals project note', /mme-project: id=alpha/.test(v) && !(await page.evaluate(() => !!document.querySelector('.mmeAutoCard'))), v.slice(0, 80));
  await page.evaluate(() => MME_EDITOR_DISPLAY.setCursorLine(5)); await page.waitForTimeout(200);

  // header open/close
  await page.click('.cm-mme-fm'); await page.waitForTimeout(200);
  v = await vis();
  check('header chip opens the header', /type: meeting/.test(v) && (await st()).open, v.slice(0, 60));
  await page.click('.cm-mme-fm'); await page.waitForTimeout(200);
  check('header folds again', (await st()).folded, await st());

  // ⋯ menu toggle
  await page.click('#mmeMoreBtn'); await page.click('[data-mme-item=auto-notes]'); await page.waitForTimeout(250);
  s = await st();
  check('⋯ Show automatic notes → raw everywhere, saved', s.prefs.showAuto && s.chips === 0 && (await page.evaluate(() => localStorage.getItem('mme.showAutoNotes'))) === '1', s);
  await page.evaluate(() => MME_EDITOR_DISPLAY.set({ showAuto: false })); await page.keyboard.press('Escape');
  check('file text still unchanged', (await txt()) === SAMPLE, 'ok');

  // one tool row
  const bar = await page.evaluate(() => ({
    labels: [...document.querySelectorAll('#mmeEdBar .mmeEdBarBtn')].map((b) => b.textContent.trim()).filter(Boolean),
    visible: !!document.getElementById('mmeEdBar')?.offsetParent,
    oldHidden: !document.getElementById('editorOverlayControls')?.offsetParent,
  }));
  check('one tool row with words', bar.visible && bar.oldHidden && bar.labels.join('|') === 'Find|B|I|H ▾|☐ Task|• List|Link|Image|More ▾|Copy', bar);
  await page.evaluate(() => window.__cmSetText('hello\n')); await page.waitForTimeout(200);
  await page.evaluate(() => MME_EDITOR_DISPLAY.setCursorLine(1));
  await page.click('#mmeEdBar button[title=Heading]'); await page.click('.mmeEdBarMenu button:nth-child(2)'); await page.waitForTimeout(200);
  check('H ▾ → H2 makes a heading', (await txt()).startsWith('## hello'), (await txt()).slice(0, 20));
  await page.click('#mmeEdBar button[title=Bold]'); await page.waitForTimeout(200);
  check('B wraps bold', /\*\*/.test(await txt()), await txt());

  check('no page errors', errors.length === 0, errors);
  await browser.close();
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
