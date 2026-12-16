// One browser helper: Codespaces launches Chromium; Termux connects via CDP.
const os = require('os');
const isTermux = (process.env.PREFIX || '').includes('com.termux');
if (isTermux) Object.defineProperty(process, 'platform', { value: 'linux', configurable: true });
let pw;
try { pw = require('playwright'); } catch {
  try { pw = require('playwright-core'); } catch {
    pw = require(os.homedir() + '/.local/share/playwright-termux-native/node_modules/playwright-core');
  }
}
const CDP = process.env.MME_CDP || (isTermux ? 'http://127.0.0.1:9222' : '');
const APP_URL = process.env.MME_APP_URL || 'http://127.0.0.1:8000/';

async function openApp(query = '?mme-fixture=projects-review', opts = {}) {
  const browser = CDP
    ? await pw.chromium.connectOverCDP(CDP)
    : await pw.chromium.launch({ headless: true });
  const context = await browser.newContext({
    serviceWorkers: opts.serviceWorkers || 'block',
    viewport: opts.viewport || { width: 1280, height: 800 },
    colorScheme: opts.colorScheme,
  });
  if (opts.initScript) await context.addInitScript(opts.initScript);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(APP_URL + query, { timeout: 30000 });
  return { browser, context, page, errors };
}
module.exports = { openApp, APP_URL, isTermux };
