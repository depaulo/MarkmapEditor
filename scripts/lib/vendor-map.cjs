// H1b — one mapping rule from a pinned CDN URL to its file under vendor/.
// Same rule is written literally in index.html, js/main/render-parse.js and js/main/map-render.js
// (mmeVendorUrl); tests/vendor-map.unit.cjs keeps them equal.
//   https://cdn.jsdelivr.net/npm/d3@7.9.2          → vendor/cdn.jsdelivr.net/npm/d3@7.9.2/_entry.js
//   https://cdn.jsdelivr.net/npm/shiki@4.0.2/+esm  → vendor/cdn.jsdelivr.net/npm/shiki@4.0.2/_esm.js
//   https://deno.land/x/codemirror_esm@v6.0.1/esm/state/dist/index.js → vendor/deno.land/x/codemirror_esm@v6.0.1/esm/state/dist/index.js
'use strict';
const path = require('path').posix;
const CODEMIRROR_BASE = 'https://deno.land/x/codemirror_esm@v6.0.1/esm/';
const HOSTS = ['cdn.jsdelivr.net', 'deno.land'];

function localPath(url) {
  const u = new URL(url);
  if (!HOSTS.includes(u.host)) throw new Error('not a vendored host: ' + url);
  let p = u.pathname;
  if (p.endsWith('/+esm')) p = p.slice(0, -5) + '/_esm.js';
  else if (!/\.(m?js|css|woff2?|ttf|json|wasm)$/i.test(p)) p = p.replace(/\/$/, '') + '/_entry.js';
  return 'vendor/' + u.host + p;
}
// Only ES modules are crawled/rewritten (jsDelivr +esm bundles and the deno.land CodeMirror
// files). Classic scripts (d3, markmap, marked, KaTeX, highlight.js) are copied byte-for-byte.
function isJs(url) { return /\/\+esm$/.test(new URL(url).pathname) || new URL(url).host === 'deno.land'; }

// Absolute (CDN) and relative module specifiers in static/dynamic imports and exports.
const SPEC_RE = /(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+|\bexport\s*\*\s*from\s*)(["'])([^"'\s{}(),;]+)\2/g; // fix2: file-name characters only
function rewriteJs(text, fromUrl) {
  const fromLocal = localPath(fromUrl);
  const deps = [], bare = [], dynamic = []; // fix2: dynamic imports are rewritten, not followed
  let out = text.replace(SPEC_RE, (all, pre, q, spec) => {
    let target = null;
    if (spec.startsWith('/npm/') || spec.startsWith('/gh/')) target = 'https://cdn.jsdelivr.net' + spec;
    else if (/^https:\/\/(cdn\.jsdelivr\.net|deno\.land)\//.test(spec)) target = spec;
    else if (spec.startsWith('./') || spec.startsWith('../')) target = new URL(spec, fromUrl).href;
    else if (/^(data:|blob:)/.test(spec)) return all;
    else { bare.push(spec); return all; }
    (/^import\s*\(/.test(pre) ? dynamic : deps).push(target);
    let rel = path.relative(path.dirname(fromLocal), localPath(target));
    if (!rel.startsWith('.')) rel = './' + rel;
    return pre + q + rel + q;
  });
  out = out.replace(/^\/\/# sourceMappingURL=.*$/gm, '');
  return { text: out, deps, bare, dynamic };
}
// What would still reach the network from a vendored module.
function remoteImports(text) {
  const left = [];
  let m; SPEC_RE.lastIndex = 0;
  while ((m = SPEC_RE.exec(text))) if (/^(https?:|\/npm\/|\/gh\/)/.test(m[3])) left.push(m[3]);
  return left;
}
module.exports = { localPath, isJs, rewriteJs, remoteImports, CODEMIRROR_BASE };
