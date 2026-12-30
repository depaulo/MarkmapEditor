/**
 * Bundled by jsDelivr using Rollup v4.62.2 and esbuild v0.28.1.
 * Original file: /npm/regex@6.0.1/src/internals.js
 *
 * Do NOT use SRI with dynamically generated files! More information: https://www.jsdelivr.com/using-sri-with-dynamic-files
 */
import{replaceUnescaped as T,Context as D}from"../../regex-utilities@2.3.0/_esm.js";const _=String.raw`\(\?(?:[:=!>A-Za-z\-]|<[=!]|\(DEFINE\))`;function b(e,n){for(let t=0;t<e.length;t++)e[t]>=n&&e[t]++}function q(e,n,t,a){return e.slice(0,n)+a+e.slice(n+t.length)}const G=new RegExp(String.raw`(?<noncapturingStart>${_})|(?<capturingStart>\((?:\?<[^>]+>)?)|\\?.`,"gsu");function z(e,n){const t=n?.hiddenCaptures??[];let a=n?.captureTransfers??new Map;if(!/\(\?>/.test(e))return{pattern:e,captureTransfers:a,hiddenCaptures:t};const r="(?>",i="(?:(?=(",h=[0],l=[];let s=0,u=0,p=NaN,o;do{o=!1;let d=0,c=0,f=!1,g;for(G.lastIndex=Number.isNaN(p)?0:p+i.length;g=G.exec(e);){const{0:w,index:$,groups:{capturingStart:S,noncapturingStart:k}}=g;if(w==="[")d++;else if(d)w==="]"&&d--;else if(w===r&&!f)p=$,f=!0;else if(f&&k)c++;else if(S)f?c++:(s++,h.push(s+u));else if(w===")"&&f){if(!c){u++;const m=s+u;if(e=`${e.slice(0,p)}${i}${e.slice(p+r.length,$)}))<$$${m}>)${e.slice($+1)}`,o=!0,l.push(m),b(t,m),a.size){const A=new Map;a.forEach((v,C)=>{A.set(C>=m?C+1:C,v.map(M=>M>=m?M+1:M))}),a=A}break}c--}}}while(o);return t.push(...l),e=T(e,String.raw`\\(?<backrefNum>[1-9]\d*)|<\$\$(?<wrappedBackrefNum>\d+)>`,({0:d,groups:{backrefNum:c,wrappedBackrefNum:f}})=>{if(c){const g=+c;if(g>h.length-1)throw new Error(`Backref "${d}" greater than number of captures`);return`\\${h[g]}`}return`\\${f}`},D.DEFAULT),{pattern:e,captureTransfers:a,hiddenCaptures:t}}const N=String.raw`(?:[?*+]|\{\d+(?:,\d*)?\})`,E=new RegExp(String.raw`
\\(?: \d+
  | c[A-Za-z]
  | [gk]<[^>]+>
  | [pPu]\{[^\}]+\}
  | u[A-Fa-f\d]{4}
  | x[A-Fa-f\d]{2}
  )
| \((?: \? (?: [:=!>]
  | <(?:[=!]|[^>]+>)
  | [A-Za-z\-]+:
  | \(DEFINE\)
  ))?
| (?<qBase>${N})(?<qMod>[?+]?)(?<invalidQ>[?*+\{]?)
| \\?.
`.replace(/\s+/g,""),"gsu");function B(e){if(!new RegExp(`${N}\\+`).test(e))return{pattern:e};const n=[];let t=null,a=null,r="",i=0,h;for(E.lastIndex=0;h=E.exec(e);){const{0:l,index:s,groups:{qBase:u,qMod:p,invalidQ:o}}=h;if(l==="[")i||(a=s),i++;else if(l==="]")i?i--:a=null;else if(!i)if(p==="+"&&r&&!r.startsWith("(")){if(o)throw new Error(`Invalid quantifier "${l}"`);let d=-1;if(/^\{\d+\}$/.test(u))e=q(e,s+u.length,p,"");else{if(r===")"||r==="]"){const c=r===")"?t:a;if(c===null)throw new Error(`Invalid unmatched "${r}"`);e=`${e.slice(0,c)}(?>${e.slice(c,s)}${u})${e.slice(s+l.length)}`}else e=`${e.slice(0,s-r.length)}(?>${r}${u})${e.slice(s+l.length)}`;d+=4}E.lastIndex+=d}else l[0]==="("?n.push(s):l===")"&&(t=n.length?n.pop():null);r=l}return{pattern:e}}class I extends RegExp{_captureMap;constructor(n,t,a){if(n instanceof RegExp){if(a)throw new Error("Cannot provide options when copying a regexp");super(n,t),n instanceof I?this._captureMap=n._captureMap:this._captureMap=new Map}else{super(n,t);const r=a?.hiddenCaptures??[];this._captureMap=F(r)}}exec(n){const t=super.exec(n);if(!t||!this._captureMap.size)return t;const a=[...t];t.length=1;let r;this.hasIndices&&(r=[...t.indices],t.indices.length=1);for(let i=1;i<a.length;i++)this._captureMap.get(i)?.hidden||(t.push(a[i]),this.hasIndices&&t.indices.push(r[i]));return t}}function F(e){const n=new Map;for(const t of e)n.set(t,{hidden:!0});return n}export{I as RegExpSubclass,z as atomic,B as possessive};
