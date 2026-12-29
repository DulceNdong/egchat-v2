const fs = require('fs');
const { JSDOM } = require('jsdom');

const html = fs.readFileSync('/Users/raymonreddintone/Desktop/EGCHAT_NATIVA/kyc-dashboard/dist/index.html', 'utf8');
const ROUTE = process.env.ROUTE || '/company/login';
const TOKEN = process.env.TOKEN;
const dom = new JSDOM(html, {
  url: 'http://localhost:8090' + ROUTE,
  runScripts: 'outside-only',
  pretendToBeVisual: true,
});
const { window } = dom;
if (TOKEN) {
  window.localStorage.setItem('kyc_admin_token', TOKEN);
  window.localStorage.setItem('kyc_admin_user', JSON.stringify({ id: 'x', email: 'a@b.c', entity: 'OUR_COMPANY', role: 'admin' }));
}

// jsdom shims
window.matchMedia = window.matchMedia || ((q) => ({ matches: false, media: q, addEventListener(){}, removeEventListener(){}, addListener(){}, removeListener(){}, onchange: null, dispatchEvent(){ return false; } }));
window.ResizeObserver = window.ResizeObserver || class { observe(){} unobserve(){} disconnect(){} };
window.IntersectionObserver = window.IntersectionObserver || class { observe(){} unobserve(){} disconnect(){} takeRecords(){ return []; } };
window.scrollTo = window.scrollTo || (()=>{});
window.HTMLElement.prototype.scrollIntoView = window.HTMLElement.prototype.scrollIntoView || function(){};

// proxy XHR to real API, log everything
const RealXHR = window.XMLHttpRequest;
window.XMLHttpRequest = class extends RealXHR {
  open(method, url, ...rest) { this.__url = url; console.error('[XHR open]', method, url); return super.open(method, url, ...rest); }
  send(body) { console.error('[XHR send]', this.__url); return super.send(body); }
};

window.fetch = (input, init) => {
  const url = typeof input === 'string' ? input : input.url;
  const u = new URL(url, window.location.href);
  console.error('[fetch]', u.href);
  const body = JSON.stringify({ ok: true });
  return Promise.resolve(new window.Response(body, { status: 200, headers: { 'content-type': 'application/json' } }));
};

// expose browser globals to module scope
for (const k of ['window','document','location','navigator','localStorage','sessionStorage','history','HTMLElement','Element','Node','CustomEvent','Event','MutationObserver','ResizeObserver','IntersectionObserver','getComputedStyle','requestAnimationFrame','cancelAnimationFrame','matchMedia','URL','URLSearchParams','File','Blob','FormData','Headers','Response','Request','AbortController','ReadableStream','performance','crypto','Image','XMLHttpRequest','WebSocket','Worker','self']) {
  try { if (window[k] !== undefined && globalThis[k] === undefined) globalThis[k] = window[k]; } catch (e) {}
}

const bundle = fs.readFileSync('/Users/raymonreddintone/Desktop/EGCHAT_NATIVA/kyc-dashboard/dist/assets/index-A3sbbirz.js', 'utf8');
fs.writeFileSync(__dirname + '/bundle.mjs', bundle);
delete require.cache[require.resolve('./bundle.mjs')];

process.on('unhandledRejection', (e) => console.error('UNHANDLED REJECTION:', e && (e.stack || e.message || e)));

import(__dirname + '/bundle.mjs').then(
  () => console.error('module loaded'),
  (e) => console.error('ASYNC THROW:', e && (e.stack || e.message || String(e)))
);

setTimeout(() => {
  const root = window.document.getElementById('root');
  console.error('--- root innerHTML length:', root.innerHTML.length);
  console.error(root.innerHTML.slice(0, 800));
  process.exit(0);
}, 4000);
