# ACT H1b — Offline libraries (vendor/)
Target version: 0.9.12 · Status: DONE (awaiting owner)

## Goal
Every outside library loads from `vendor/` in the app folder: the app starts and works with no internet
(and on networks that block CDNs). Same pinned versions; no visible change.

## How
- `scripts/vendor-fetch.cjs` (`npm run vendor:fetch`) downloads the pinned list already in `sw.js`
  (DETERMINISTIC_* = 89 URLs) plus the CodeMirror entry modules, crawls every ES-module import,
  rewrites CDN imports to relative local paths, and writes `vendor/` + `vendor/manifest.json` (sha256)
  + `vendor/vendor-files.js` (precache list). Classic scripts are copied byte-for-byte.
- Mapping rule (one rule, `scripts/lib/vendor-map.cjs`): `…/+esm` → `…/_esm.js`; a bare package URL → `…/_entry.js`.
- `index.html` (4 scripts + CodeMirror import map), `js/main/render-parse.js` (Shiki) and
  `js/main/map-render.js` (`mmeVendorUrl` for markmap's KaTeX/highlight.js/webfontloader assets) use `vendor/`.
- `sw.js` precaches `vendor/vendor-files.js` entries; install no longer downloads from the CDN.
- Checks: `tests/vendor-map.unit.cjs`, `npm run vendor:verify` (hashes, no remote imports left),
  `e2e:h1b` (every non-localhost request blocked: real CodeMirror, map, KaTeX, Shiki, zero outside requests).
- Updating a library later = change the pinned URL in sw.js + index.html, run `npm run vendor:fetch`, commit.

## Steps
- [ ] 1. `node apply-h1b.cjs --check` → `node apply-h1b.cjs`
- [ ] 2. `npm run vendor:fetch` (internet needed once) → `VENDOR OK — N files …`
- [ ] 3. `npm run check` (includes vendor:verify, vendor-map unit, e2e:h1b)
- [ ] 4. commit (including `vendor/`) → push → STATE.md

## Owner check (by hand)
1. Turn Wi-Fi off (or DevTools → Network → Offline), hard-reload: editor, map, math `$x^2$` and Read view code colours all work.
2. ⋯ → Logs: no "asset load failed"; version 0.9.12.
