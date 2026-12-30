/**
 * Bundled by jsDelivr using Rollup v4.62.2 and esbuild v0.28.1.
 * Original file: /npm/hast-util-whitespace@3.0.0/index.js
 *
 * Do NOT use SRI with dynamically generated files! More information: https://www.jsdelivr.com/using-sri-with-dynamic-files
 */
const r=/[ \t\n\f\r]/g;function c(e){return typeof e=="object"?e.type==="text"?t(e.value):!1:t(e)}function t(e){return e.replace(r,"")===""}export{c as whitespace};
