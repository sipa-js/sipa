(function(e,t){typeof exports==`object`&&typeof module<`u`?t(exports):typeof define==`function`&&define.amd?define([`exports`],t):(e=typeof globalThis<`u`?globalThis:e||self,t(e.eta={}))})(this,function(e){var t=class extends Error{constructor(e){super(e),this.name=`Eta Error`}},n=class extends t{constructor(e){super(e),this.name=`EtaParser Error`}},r=class extends t{constructor(e){super(e),this.name=`EtaRuntime Error`}},i=class extends t{constructor(e){super(e),this.name=`EtaFileResolution Error`}},a=class extends t{constructor(e){super(e),this.name=`EtaNameResolution Error`}};function o(e,t,r){let i=t.slice(0,r).split(/\n/),a=i.length,o=i[a-1].length+1;throw e+=` at line `+a+` col `+o+`:

  `+t.split(/\n/)[a-1]+`
  `+Array(o).join(` `)+`^`,new n(e)}function s(e,t,n,i){let a=t.split(`
`),o=Math.max(n-3,0),s=Math.min(a.length,n+3),c=i,l=a.slice(o,s).map((e,t)=>{let r=t+o+1;return(r===n?` >> `:`    `)+r+`| `+e}).join(`
`),u=new r((c?c+`:`+n+`
`:`line `+n+`
`)+l+`

`+e.message);throw u.name=e.name,u.cause=e,u}let c=(async()=>{}).constructor;function l(e,t){let r=this.config,i=t?.async?c:Function;try{return new i(r.varName,`options`,this.compileToString.call(this,e,t))}catch(r){throw r instanceof SyntaxError?new n(`Bad template syntax

`+r.message+`
`+Array(r.message.length+1).join(`=`)+`
`+this.compileToString.call(this,e,t)+`
`):r}}function u(e,t){let n=this.config,r=t?.async,i=this.compileBody,a=this.parse.call(this,e),o=`${n.functionHeader}
let include = (__eta_t, __eta_d) => this.render(__eta_t, {...${n.varName}, ...(__eta_d ?? {})}, options);
let includeAsync = (__eta_t, __eta_d) => this.renderAsync(__eta_t, {...${n.varName}, ...(__eta_d ?? {})}, options);

let __eta = {res: "", e: this.config.escapeFunction, f: this.config.filterFunction${n.debug?`, line: 1, templateStr: "`+e.replace(/\\|"/g,`\\$&`).replace(/\r\n|\n|\r/g,`\\n`)+`"`:``}};

function layout(path, data) {
  __eta.layout = path;
  __eta.layoutData = data;
}${n.debug?`try {`:``}${n.useWith?`with(`+n.varName+`||{}){`:``}

function ${n.outputFunctionName}(s){__eta.res+=s;}

${i.call(this,a)}
if (__eta.layout) {
  __eta.res = ${r?`await includeAsync`:`include`} (__eta.layout, {...${n.varName}, body: __eta.res, ...__eta.layoutData});
}
${n.useWith?`}`:``}${n.debug?`} catch (e) { this.RuntimeErr(e, __eta.templateStr, __eta.line, options.filepath) }`:``}
return __eta.res;
`;if(n.plugins)for(let e=0;e<n.plugins.length;e++){let t=n.plugins[e];t.processFnString&&(o=t.processFnString(o,n))}return o}function d(e){let t=this.config,n=0,r=e.length,i=``;for(;n<r;n++){let r=e[n];if(typeof r==`string`)i+=`__eta.res+='`+r+`'
`;else{let e=r.t,n=r.val||``;t.debug&&(i+=`__eta.line=`+r.lineNo+`
`),e===`r`?(t.autoFilter&&(n=`__eta.f(`+n+`)`),i+=`__eta.res+=`+n+`
`):e===`i`?(t.autoFilter&&(n=`__eta.f(`+n+`)`),t.autoEscape&&(n=`__eta.e(`+n+`)`),i+=`__eta.res+=`+n+`
`):e===`e`&&(i+=n+`
`)}}return i}function f(e,t,n,r){let i,a;return Array.isArray(t.autoTrim)?(i=t.autoTrim[1],a=t.autoTrim[0]):i=a=t.autoTrim,(n||n===!1)&&(i=n),(r||r===!1)&&(a=r),!a&&!i?e:i===`slurp`&&a===`slurp`?e.trim():(i===`_`||i===`slurp`?e=e.trimStart():(i===`-`||i===`nl`)&&(e=e.replace(/^(?:\r\n|\n|\r)/,``)),a===`_`||a===`slurp`?e=e.trimEnd():(a===`-`||a===`nl`)&&(e=e.replace(/(?:\r\n|\n|\r)$/,``)),e)}let p={"&":`&amp;`,"<":`&lt;`,">":`&gt;`,'"':`&quot;`,"'":`&#39;`};function m(e){return p[e]}function h(e){let t=String(e);return/[&<>"']/.test(t)?t.replace(/[&<>"']/g,m):t}let g={autoEscape:!0,autoFilter:!1,autoTrim:[!1,`nl`],cache:!1,cacheFilepaths:!0,debug:!1,escapeFunction:h,filterFunction:e=>String(e),outputFunctionName:`output`,functionHeader:``,parse:{exec:``,interpolate:`=`,raw:`~`},plugins:[],rmWhitespace:!1,tags:[`<%`,`%>`],useWith:!1,varName:`it`,defaultExtension:`.eta`},_=/`(?:\\[\s\S]|\${(?:[^{}]|{(?:[^{}]|{[^}]*})*})*}|(?!\${)[^\\`])*`/g,v=/'(?:\\[\s\w"'\\`]|[^\n\r'\\])*?'/g,y=/"(?:\\[\s\w"'\\`]|[^\n\r"\\])*?"/g;function b(e){return e.replace(/[.*+\-?^${}()|[\]\\]/g,`\\$&`)}function x(e,t){return e.slice(0,t).split(`
`).length}function S(e){let t=this.config,n=[],r=!1,i=0,a=t.parse;if(t.plugins)for(let n=0;n<t.plugins.length;n++){let r=t.plugins[n];r.processTemplate&&(e=r.processTemplate(e,t))}t.rmWhitespace&&(e=e.replace(/[\r\n]+/g,`
`).replace(/^\s+|\s+$/gm,``)),_.lastIndex=0,v.lastIndex=0,y.lastIndex=0;function s(e,i){e&&(e=f(e,t,r,i),e&&(e=e.replace(/\\|'/g,`\\$&`).replace(/\r\n|\n|\r/g,`\\n`),n.push(e)))}let c=[a.exec,a.interpolate,a.raw].reduce((e,t)=>e&&t?e+`|`+b(t):t?b(t):e,``),l=RegExp(b(t.tags[0])+`(-|_)?\\s*(`+c+`)?\\s*`,`g`),u=RegExp(`'|"|\`|\\/\\*|(\\s*(-|_)?`+b(t.tags[1])+`)`,`g`),d;for(;d=l.exec(e);){let c=e.slice(i,d.index);i=d[0].length+d.index;let f=d[1],p=d[2]||``;s(c,f),u.lastIndex=i;let m,h=!1;for(;m=u.exec(e);)if(m[1]){let t=e.slice(i,m.index);l.lastIndex=i=u.lastIndex,r=m[2],h={t:p===a.exec?`e`:p===a.raw?`r`:p===a.interpolate?`i`:``,val:t};break}else{let t=m[0];if(t===`/*`){let t=e.indexOf(`*/`,u.lastIndex);t===-1&&o(`unclosed comment`,e,m.index),u.lastIndex=t}else t===`'`?(v.lastIndex=m.index,v.exec(e)?u.lastIndex=v.lastIndex:o(`unclosed string`,e,m.index)):t===`"`?(y.lastIndex=m.index,y.exec(e)?u.lastIndex=y.lastIndex:o(`unclosed string`,e,m.index)):t==="`"&&(_.lastIndex=m.index,_.exec(e)?u.lastIndex=_.lastIndex:o(`unclosed string`,e,m.index))}h?(t.debug&&(h.lineNo=x(e,d.index)),n.push(h)):o(`unclosed tag`,e,d.index)}if(s(e.slice(i,e.length),!1),t.plugins)for(let e=0;e<t.plugins.length;e++){let r=t.plugins[e];r.processAST&&(n=r.processAST(n,t))}return n}function C(e,t){let n=t?.async?this.templatesAsync:this.templatesSync;if(this.resolvePath&&this.readFile&&!e.startsWith(`@`)){let e=t.filepath,r=n.get(e);if(this.config.cache&&r)return r;{let r=this.readFile(e),i=this.compile(r,t);return this.config.cache&&n.define(e,i),i}}else{let t=n.get(e);if(t)return t;throw new a(`Failed to get template '${e}'`)}}function w(e,t,n){let r,i={...n,async:!1};return typeof e==`string`?(this.resolvePath&&this.readFile&&!e.startsWith(`@`)&&(i.filepath=this.resolvePath(e,i)),r=C.call(this,e,i)):r=e,r.call(this,t,i)}function T(e,t,n){let r,i={...n,async:!0};typeof e==`string`?(this.resolvePath&&this.readFile&&!e.startsWith(`@`)&&(i.filepath=this.resolvePath(e,i)),r=C.call(this,e,i)):r=e;let a=r.call(this,t,i);return Promise.resolve(a)}function E(e,t){let n=this.compile(e,{async:!1});return w.call(this,n,t)}function D(e,t){let n=this.compile(e,{async:!0});return T.call(this,n,t)}var O=class{constructor(e){this.cache=e}define(e,t){this.cache[e]=t}get(e){return this.cache[e]}remove(e){delete this.cache[e]}reset(){this.cache={}}load(e){this.cache={...this.cache,...e}}},k=class{constructor(e){e?this.config={...g,...e}:this.config={...g}}config;RuntimeErr=s;compile=l;compileToString=u;compileBody=d;parse=S;render=w;renderAsync=T;renderString=E;renderStringAsync=D;filepathCache={};templatesSync=new O({});templatesAsync=new O({});resolvePath=null;readFile=null;configure(e){this.config={...this.config,...e}}withConfig(e){return{...this,config:{...this.config,...e}}}loadTemplate(e,t,n){if(typeof t==`string`)(n?.async?this.templatesAsync:this.templatesSync).define(e,this.compile(t,n));else{let r=this.templatesSync;(t.constructor.name===`AsyncFunction`||n?.async)&&(r=this.templatesAsync),r.define(e,t)}}};e.Eta=class extends k{},e.EtaError=t,e.EtaFileResolutionError=i,e.EtaNameResolutionError=a,e.EtaParseError=n,e.EtaRuntimeError=r});
//# sourceMappingURL=core.umd.js.map