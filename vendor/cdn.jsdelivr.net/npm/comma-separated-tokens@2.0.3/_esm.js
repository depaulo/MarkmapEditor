/**
 * Bundled by jsDelivr using Rollup v4.62.2 and esbuild v0.28.1.
 * Original file: /npm/comma-separated-tokens@2.0.3/index.js
 *
 * Do NOT use SRI with dynamically generated files! More information: https://www.jsdelivr.com/using-sri-with-dynamic-files
 */
function f(n){const e=[],t=String(n||"");let i=t.indexOf(","),r=0,s=!1;for(;!s;){i===-1&&(i=t.length,s=!0);const o=t.slice(r,i).trim();(o||!s)&&e.push(o),r=i+1,i=t.indexOf(",",r)}return e}function c(n,e){const t=e||{};return(n[n.length-1]===""?[...n,""]:n).join((t.padRight?" ":"")+","+(t.padLeft===!1?"":" ")).trim()}export{f as parse,c as stringify};
