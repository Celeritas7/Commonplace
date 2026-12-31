'use strict';
// Every screen at iPad sizes: nothing scrolls sideways, controls are big enough to tap, and fields are 16px so Safari does not zoom.
// Real Chromium/WebKit; the login gate is stubbed only in this test context. Not a physical iPad test.
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const assert = require('node:assert/strict');
let playwright;
try { playwright = require('playwright'); }
catch (_) { playwright = require(path.join(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES || '/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules', 'playwright')); }
const ROOT = path.resolve(__dirname, '../../..');
const engine = process.env.BROWSER || 'chromium';
const APP = '/Commonplace/Coding/html_css_js_study/index.html';
const KEY = 'commonplace_web_studio_v1';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png' };
let server, origin, browser;

async function startServer() {
  server = http.createServer((req, res) => {
    let file;
    try { file = path.resolve(ROOT, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname.replace(/^\/Commonplace(?=\/)/, ''))); }
    catch (_) { res.writeHead(400).end(); return; }
    if (!file.startsWith(ROOT + path.sep) && file !== ROOT) { res.writeHead(403).end(); return; }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404).end('not found'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  origin = 'http://127.0.0.1:' + server.address().port;
}
async function open(options) {
  const context = await browser.newContext(options);
  await context.route('**/_lib/gate.js', route => route.fulfill({ status: 200, contentType: 'text/javascript', body: '/* synthetic test gate; never used in production */ sessionStorage.getItem("web-studio-at-home")||sessionStorage.setItem("web-studio-at-home","0")' }));
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(origin + APP);
  await page.waitForSelector('#wb-prose .wb-s');
  return { context, page, errors };
}
const SIZES = [['portrait', 820, 1180], ['landscape', 1180, 820], ['split view', 507, 1180], ['slide over', 375, 1180]];
const MIN = 40; // 44 is the aim; 40 leaves room for rounding and borders

async function audit(page, where) {
  await page.waitForTimeout(150);
  const found = await page.evaluate(min => {
    const name = e => (e.id ? '#' + e.id : String(e.className) || e.tagName) + ' "' + (e.textContent || e.placeholder || '').trim().slice(0, 30) + '"';
    const small = [], font = [];
    document.querySelectorAll('button,summary,select,input,textarea,a[href]').forEach(e => {
      const r = e.getBoundingClientRect(), style = getComputedStyle(e);
      if (r.width <= 1 || r.height <= 1 || !e.checkVisibility({ visibilityProperty: true }) || (e.tagName === 'A' && style.display === 'inline')) return;
      if (!/^(checkbox|radio|file|range)$/.test(e.type || '') && (r.height < min || r.width < 32)) small.push(name(e) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
      if (e.matches('textarea,select,input:not([type=checkbox],[type=radio],[type=file],[type=range])') && parseFloat(style.fontSize) < 16) font.push(name(e) + ' ' + style.fontSize);
    });
    return { wide: document.documentElement.scrollWidth - innerWidth, small, font };
  }, MIN);
  assert.ok(found.wide <= 1, where + ' scrolls sideways by ' + found.wide);
  assert.deepEqual(found.small, [], where + ': too small to tap');
  assert.deepEqual(found.font, [], where + ': fields under 16px');
}

async function screens(label, width, height) {
  const { context, page, errors } = await open({ viewport: { width, height }, hasTouch: true, isMobile: true });
  const at = name => label + ' / ' + name;
  const go = view => page.evaluate(v => document.querySelector('#web-book [data-view="' + v + '"]').click(), view);
  const tap = selector => page.evaluate(s => document.querySelector(s).click(), selector);
  try {
    const coarse = await page.evaluate(() => matchMedia('(any-pointer: coarse)').matches);
    for (const part of [1, 2, 6, 8]) { await tap('.wb-toc [data-part="' + part + '"]'); await audit(page, at('lesson part ' + part)); }
    await go('practice'); await audit(page, at('practice'));
    await go('sets'); await audit(page, at('practice sets'));
    await tap('[data-set-open="html-headings"]'); await tap('#wb-set-bench [data-bench="check"]');
    await page.waitForSelector('#wb-set-bench .wb-set-result'); await audit(page, at('checked exercise'));
    await go('pages'); await audit(page, at('My Pages'));
    await tap('[data-page-file="html"]'); await audit(page, at('order'));
    await tap('[data-page-step="gaps"]'); await audit(page, at('gaps'));
    await tap('[data-page-step="blank"]'); await audit(page, at('from blank'));
    for (const view of ['projects', 'notes', 'mistakes', 'library']) { await go(view); await audit(page, at(view)); }
    await go('course');
    if (coarse || width <= 600) await audit(page, at('course list')); // its larger controls are for touch screens
    assert.deepEqual(errors, []);
    return coarse;
  } finally { await context.close(); }
}

(async () => {
  await startServer();
  browser = await playwright[engine].launch();
  try {
    const coarse = await Promise.all(SIZES.map(size => screens(...size)));
    console.log('PASS ' + engine + ': every screen fits and is tappable in portrait, landscape, Split View and Slide Over sizes' + (coarse.every(Boolean) ? '' : ' (wide course list not measured: this browser reports no touch screen)') + ' (physical iPad NOT TESTED)');
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
