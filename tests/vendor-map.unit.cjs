// H1b — vendor mapping + import rewriting (no network).
const M = require('../scripts/lib/vendor-map.cjs');
const fs = require('fs'), path = require('path');
let fails = 0; const check = (n, ok, got) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (ok ? '' : ' — ' + JSON.stringify(got))); if (!ok) fails++; };
check('map: bare package → _entry.js', M.localPath('https://cdn.jsdelivr.net/npm/d3@7.9.2') === 'vendor/cdn.jsdelivr.net/npm/d3@7.9.2/_entry.js', M.localPath('https://cdn.jsdelivr.net/npm/d3@7.9.2'));
check('map: +esm → _esm.js', M.localPath('https://cdn.jsdelivr.net/npm/@shikijs/langs@4.0.2/javascript/+esm') === 'vendor/cdn.jsdelivr.net/npm/@shikijs/langs@4.0.2/javascript/_esm.js', 0);
check('map: file kept', M.localPath('https://cdn.jsdelivr.net/npm/katex@0.16.18/dist/fonts/KaTeX_AMS-Regular.woff2') === 'vendor/cdn.jsdelivr.net/npm/katex@0.16.18/dist/fonts/KaTeX_AMS-Regular.woff2', 0);
check('map: deno file kept', M.localPath(M.CODEMIRROR_BASE + 'state/dist/index.js') === 'vendor/deno.land/x/codemirror_esm@v6.0.1/esm/state/dist/index.js', 0);
const src = 'import{a as b}from"/npm/@shikijs/core@4.0.2/+esm";export*from"/npm/@shikijs/types@4.0.2/+esm";const w=()=>import("/npm/shiki@4.0.2/wasm/+esm");const x=Array.from("ab");\n//# sourceMappingURL=/sm/x.map';
const r = M.rewriteJs(src, 'https://cdn.jsdelivr.net/npm/shiki@4.0.2/+esm');
check('rewrite: static import → relative', r.text.includes('from"../@shikijs/core@4.0.2/_esm.js"'), r.text);
check('rewrite: export * → relative', r.text.includes('export*from"../@shikijs/types@4.0.2/_esm.js"'), r.text);
check('rewrite: dynamic import → relative', r.text.includes('import("./wasm/_esm.js")'), r.text);
check('rewrite: Array.from untouched, sourcemap removed', r.text.includes('Array.from("ab")') && !r.text.includes('sourceMappingURL'), r.text);
check('rewrite: static deps followed, dynamic import only rewritten (fix2)', r.deps.length === 2 && r.dynamic.length === 1 && r.dynamic[0] === 'https://cdn.jsdelivr.net/npm/shiki@4.0.2/wasm/+esm', r);
const d = M.rewriteJs("import { Text } from '../../state/dist/index.js';import 'x-bare';", M.CODEMIRROR_BASE + 'view/dist/index.js');
check('rewrite: relative kept relative, dep resolved', d.text.includes("from '../../state/dist/index.js'") && d.deps[0] === M.CODEMIRROR_BASE + 'state/dist/index.js', d);
check('rewrite: bare import reported', d.bare.join() === 'x-bare', d.bare);
check('remoteImports: none after rewrite', M.remoteImports(r.text).length === 0 && M.remoteImports(src).length === 3, M.remoteImports(src));
// the literal local paths in the app use the same rule
const root = path.join(__dirname, '..');
const idx = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const want = ['https://cdn.jsdelivr.net/npm/d3@7.9.2', 'https://cdn.jsdelivr.net/npm/markmap-lib@0.18.13', 'https://cdn.jsdelivr.net/npm/markmap-view@0.18.13', 'https://cdn.jsdelivr.net/npm/marked@15.0.12/marked.min.js'].map((u) => './' + M.localPath(u));
check('index.html: 4 library tags use vendor paths', want.every((p) => idx.includes('src="' + p + '"')), want);
check('index.html: import map → vendored CodeMirror', idx.includes('"codemirror/": "./' + M.localPath(M.CODEMIRROR_BASE + 'x.js').replace(/x\.js$/, '') + '"'), 0);
check('index.html: no CDN left', !/https:\/\/(cdn\.jsdelivr\.net|deno\.land)/.test(idx), 0);
const rp = fs.readFileSync(path.join(root, 'js/main/render-parse.js'), 'utf8');
check('render-parse: Shiki from vendor', rp.includes(M.localPath('https://cdn.jsdelivr.net/npm/shiki@4.0.2/+esm')) && !/https:\/\/cdn\.jsdelivr/.test(rp), 0);
// map-render.js mmeVendorUrl gives the same file for every seed in sw.js
const vm = require('vm');
const mr = fs.readFileSync(path.join(root, 'js/main/map-render.js'), 'utf8');
const fn = mr.slice(mr.indexOf('function mmeVendorUrl'), mr.indexOf('function mmeVendorAsset'));
const ctx = { document: { baseURI: 'http://x/app/' }, URL };
vm.runInNewContext(fn + ';this.f = mmeVendorUrl;', ctx);
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const seeds = [...new Set(sw.match(/https:\/\/(cdn\.jsdelivr\.net|deno\.land)\/[^'"\s]+/g))];
const diff = seeds.filter((u) => ctx.f(u) !== 'http://x/app/' + M.localPath(u));
check('map-render.js mmeVendorUrl = vendor-map rule for all ' + seeds.length + ' sw.js seeds', seeds.length > 80 && diff.length === 0, diff.slice(0, 3));
process.exit(fails ? 1 : 0);
