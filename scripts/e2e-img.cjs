// e2e IMG — Add image: local + online pictures, type tests, names, assets/ next to the note, display, no base64.
const { openApp } = require('./lib/browser.cjs');
const path = require('path'), fs = require('fs'), os = require('os');
let fails = 0;
const check = (name, ok, got) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name} — ${JSON.stringify(got)}`); if (!ok) fails++; };
// 1×1 PNG and a text file for the pickers
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mmeimg-'));
const png = path.join(tmp, 'Rack_front-view.png');
fs.writeFileSync(png, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkqPhfDwAFgwJ/l8YQ9QAAAABJRU5ErkJggg==', 'base64'));
const txt = path.join(tmp, 'notes.txt'); fs.writeFileSync(txt, 'hello');

(async () => {
  const { browser, page, errors } = await openApp('?mme-fixture=projects-review');
  await page.waitForSelector('#workspaceReportPanel', { state: 'attached', timeout: 20000 });
  await page.waitForFunction(() => !!globalThis.MME_IMG, null, { timeout: 20000 });
  await page.waitForTimeout(2500);
  for (const s of ['#btnWelcomeContinue', '#btnWelcomeClose']) { if (await page.locator(s).isVisible()) await page.locator(s).click(); }
  await page.evaluate(() => {
    document.getElementById('mmeFixtureBanner')?.remove();
    globalThis.__edText = () => (document.querySelector('.cm-content') ? document.querySelector('.cm-content').innerText : document.getElementById('md').value);
    globalThis.__edTarget = () => document.querySelector('.cm-content') || document.getElementById('md');
  });
  console.log('editor: ' + (await page.evaluate(() => (document.querySelector('.cm-content') ? 'CodeMirror' : 'textarea fallback'))));

  // --- type tests (old add-image.js rule) ---
  const t = await page.evaluate(() => {
    const c = (u) => MME_IMG.checkOnlineUrl(u);
    const good = ['https://x.com/a.png', 'http://x.com/a.JPG', 'https://x.com/p/a.jpeg?w=2', 'https://x.com/a.gif', 'https://x.com/a.webp', 'https://x.com/a.svg', 'https://x.com/a.avif'].map((u) => c(u).ok);
    const bad = ['', 'ftp://x.com/a.png', 'https://x.com/page.html', 'https://x.com/a.png/view', 'x.com/a.png', 'data:image/png;base64,AA', 'https://'].map((u) => c(u).why);
    const local = ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/svg+xml', 'image/avif', 'image/bmp', 'text/plain', 'application/pdf', ''].map(MME_IMG.isLocalImageType);
    return { good, bad, local };
  });
  check('type test: online links accepted (png jpg jpeg gif webp svg avif)', t.good.every(Boolean), t.good);
  check('type test: online links refused (empty, ftp, page, no ext, no scheme, data:, bad)', JSON.stringify(t.bad) === '["empty","scheme","type","type","scheme","data","invalid"]', t.bad);
  check('type test: local picture types', JSON.stringify(t.local) === '[true,true,true,true,true,true,true,false,false,false]', t.local);
  const n = await page.evaluate(() => { const I = MME_IMG, d = new Date(2026, 11, 29, 14, 30);
    return { a: I.fileNameFor('ACME Rack Photo', 'image/png', '', d), b: I.fileNameFor('Ação Ótima!', 'image/jpeg', '', d), c: I.fileNameFor('', 'image/png', '', d),
      f: I.nameFromFile('Rack_front-view.png'), u: I.nameFromFile('https://x.com/img/Team%20photo.jpg?w=1'), j: I.joinPath('notes', '../assets/images/a.png'), m: I.markdownFor('a [b]', './assets/f.png') }; });
  check('names: automatic file name + name from file/link', n.a === '2026-12-29-1430-acme-rack-photo.png' && n.b === '2026-12-29-1430-acao-otima.jpg' && n.c === '2026-12-29-1430.png' && n.f === 'Rack front view' && n.u === 'Team photo' && n.j === 'assets/images/a.png' && n.m === '![a b](./assets/f.png)', n);

  // --- test workspace in the browser private file system ---
  await page.evaluate(async () => {
    const root = await navigator.storage.getDirectory();
    try { await root.removeEntry('mmeimg', { recursive: true }); } catch {}
    const ws = await root.getDirectoryHandle('mmeimg', { create: true });
    const notes = await ws.getDirectoryHandle('notes', { create: true });
    MME_IMG.__testContext = { kind: 'workspace', root: ws, noteDirPath: 'notes', dir: notes, noteName: '2026-12-29-acme-meeting.md' };
    const el = document.getElementById('md'); if (el) { el.selectionStart = el.selectionEnd = el.value.length; }
  });
  const assetFiles = () => page.evaluate(async () => { const out = []; try { for await (const k of (await MME_IMG.__testContext.dir.getDirectoryHandle('assets')).keys()) out.push(k); } catch {} return out.sort(); });

  // --- toolbar button → window, two sources ---
  await page.evaluate(() => globalThis.__showImageMenu());
  await page.waitForSelector('.mmeImgDlg');
  const w = await page.evaluate(() => ({ tabs: [...document.querySelectorAll('.mmeImgTab')].map((b) => b.textContent), insertDisabled: document.querySelector('[data-act="insert"]').disabled }));
  check('window: Local picture + Online picture; Insert disabled until a picture', w.tabs.join('|') === 'Local picture|Online picture' && w.insertDisabled, w);

  // local: wrong file type refused
  await page.setInputFiles('.mmeImgPick', txt);
  const refused = await page.evaluate(() => ({ hint: document.querySelector('.mmeImgHint').textContent, dis: document.querySelector('[data-act="insert"]').disabled }));
  check('local: non-picture file refused', /not a picture/.test(refused.hint) && refused.dis, refused);
  // local: choose a file
  await page.setInputFiles('.mmeImgPick', png);
  const loc = await page.evaluate(() => ({ name: document.getElementById('mmeImgName').value, file: document.querySelector('.mmeImgFile').textContent, thumb: !document.querySelector('.mmeImgPane[data-pane="file"] .mmeImgThumb').hidden, dis: document.querySelector('[data-act="insert"]').disabled }));
  check('local: name from the file name, automatic file name shown', loc.name === 'Rack front view' && /^Saved as assets\/\d{4}-\d{2}-\d{2}-\d{4}-rack-front-view\.png$/.test(loc.file) && loc.thumb && !loc.dis, loc);
  await page.click('[data-act="insert"]'); await page.waitForTimeout(600);
  const t1 = await page.evaluate(() => __edText());
  const f1 = await assetFiles();
  check('local: inserted ![Rack front view](./assets/…) and saved next to the note', /!\[Rack front view\]\(\.\/assets\/\d{4}-\d{2}-\d{2}-\d{4}-rack-front-view\.png\)/.test(t1) && f1.length === 1, { f1 });

  // same name again → -2 before the extension
  await page.evaluate(() => globalThis.__showImageMenu()); await page.waitForSelector('.mmeImgDlg');
  await page.setInputFiles('.mmeImgPick', png); await page.click('[data-act="insert"]'); await page.waitForTimeout(600);
  const f2 = await assetFiles();
  check('local: same name twice → -2 before the extension', f2.length === 2 && f2.some((x) => /-rack-front-view-2\.png$/.test(x)), f2);

  // paste into the editor → window preloaded; pasted file has no real name → note title
  await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 8; c.height = 6; c.getContext('2d').fillRect(0, 0, 8, 6);
    const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
    const dt = new DataTransfer(); dt.items.add(new File([blob], 'image.png', { type: 'image/png' }));
    __edTarget().dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  });
  await page.waitForSelector('.mmeImgDlg');
  const ps = await page.evaluate(() => ({ name: document.getElementById('mmeImgName').value, tab: document.querySelector('.mmeImgTab.is-on').dataset.tab }));
  check('paste: window opens on Local with the note title as name', ps.tab === 'file' && ps.name === 'acme meeting', ps);
  await page.fill('#mmeImgName', 'Rack photo'); await page.keyboard.press('Enter'); await page.waitForTimeout(600);
  const t2 = await page.evaluate(() => __edText());
  check('paste: inserted ![Rack photo](./assets/…-rack-photo.png)', /!\[Rack photo\]\(\.\/assets\/\d{4}-\d{2}-\d{2}-\d{4}-rack-photo\.png\)/.test(t2), null);

  // --- online ---
  await page.evaluate(() => globalThis.__showImageMenu()); await page.waitForSelector('.mmeImgDlg');
  await page.click('.mmeImgTab[data-tab="url"]');
  await page.fill('#mmeImgUrl', 'https://example.com/page.html');
  const ob = await page.evaluate(() => ({ hint: document.querySelector('.mmeImgHint').textContent, err: document.querySelector('.mmeImgHint').classList.contains('is-error'), dis: document.querySelector('[data-act="insert"]').disabled }));
  check('online: page link refused with the reason', ob.err && ob.dis && /direct link to the image file/.test(ob.hint), ob);
  await page.fill('#mmeImgUrl', 'data:image/png;base64,iVBORw0KGgo=');
  const od = await page.evaluate(() => ({ hint: document.querySelector('.mmeImgHint').textContent, dis: document.querySelector('[data-act="insert"]').disabled }));
  check('online: data: link refused (no base64 in notes)', od.dis && /Paste or drop the image instead/.test(od.hint), od);
  await page.fill('#mmeImgUrl', 'https://example.invalid/img/Team_photo.jpg');
  const og = await page.evaluate(() => ({ name: document.getElementById('mmeImgName').value, dis: document.querySelector('[data-act="insert"]').disabled }));
  check('online: good link enables Insert, name from the link', !og.dis && og.name === 'Team photo', og);
  await page.click('[data-act="insert"]'); await page.waitForTimeout(400);
  const t3 = await page.evaluate(() => __edText());
  const f3 = await assetFiles();
  check('online: inserted ![Team photo](https://…/Team_photo.jpg), nothing saved', t3.includes('![Team photo](https://example.invalid/img/Team_photo.jpg)') && f3.length === 3, { files: f3.length });
  check('no base64 in the note', !/data:image/.test(t3), null);

  // Esc cancels
  await page.evaluate(() => globalThis.__showImageMenu()); await page.waitForSelector('.mmeImgDlg');
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  check('Esc closes the window', await page.evaluate(() => !document.querySelector('.mmeImgDlg')), null);

  // --- display ---
  const shown = await page.evaluate(async (file) => {
    const ctx = MME_IMG.__testContext; const src = await (await (await ctx.dir.getDirectoryHandle('assets')).getFileHandle(file)).getFile();
    const ai = await (await ctx.root.getDirectoryHandle('assets', { create: true })).getDirectoryHandle('images', { create: true });
    const w = await (await ai.getFileHandle('old.png', { create: true })).createWritable(); await w.write(src); await w.close();
    const box = document.createElement('div');
    box.innerHTML = `<img id="a" src="./assets/${file}"><img id="b" src="../assets/images/old.png"><img id="c" src="./assets/missing.png"><img id="d" src="https://example.invalid/x.png">`;
    document.body.appendChild(box); await new Promise((r) => setTimeout(r, 600));
    const g = (id) => box.querySelector('#' + id);
    await g('a').decode().catch(() => {});
    const html = MME_IMG.cleanHtml(box); box.remove();
    return { a: g('a').src.slice(0, 5), w: g('a').naturalWidth, b: g('b').src.slice(0, 5), c: g('c').classList.contains('mmeImgMissing'), d: g('d').src.slice(0, 8), blob: /blob:/.test(html), keeps: html.includes(`./assets/${file}`) };
  }, f3[0]);
  check('display: local picture shown (note folder) and old ../assets/images path', shown.a === 'blob:' && shown.w === 1 && shown.b === 'blob:', shown);
  check('display: missing picture marked; online picture untouched', shown.c && shown.d === 'https://', shown);
  check('Copy HTML keeps ./assets paths (no blob:)', !shown.blob && shown.keeps, shown);

  // unsaved note (no context) → asks to save first
  await page.evaluate(() => { MME_IMG.__testContext = undefined; globalThis.__showImageMenu(); });
  await page.waitForSelector('.mmeImgDlg'); await page.setInputFiles('.mmeImgPick', png);
  await page.click('[data-act="insert"]'); await page.waitForTimeout(300);
  const us = await page.evaluate(() => ({ open: !!document.querySelector('.mmeImgDlg'), hint: document.querySelector('.mmeImgHint')?.textContent }));
  check('unsaved note: "Save the note first", window stays open', us.open && /Save the note first/.test(us.hint), us);
  await page.keyboard.press('Escape');

  check('no page errors', errors.length === 0, errors);
  await browser.close();
  fs.rmSync(tmp, { recursive: true, force: true });
  process.exit(fails ? 1 : 0);
})();
