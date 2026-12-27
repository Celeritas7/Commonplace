'use strict';
// The book shelf (studio-shelf.js): every planned chapter by part, with planned, not started, started and read states.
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
  await context.route('**/_lib/gate.js', route => route.fulfill({ status: 200, contentType: 'text/javascript', body: '/* synthetic test gate; never used in production */' }));
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(origin + APP);
  await page.waitForSelector('#wb-prose .wb-s');
  return { context, page, errors };
}
const toLibrary = page => page.evaluate(() => document.querySelector('#web-book [data-view=library]').click());
const row = (page, id) => page.locator('#wb-shelf [data-chapter="' + id + '"]');

async function shelf() {
  const { context, page, errors } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true });
  try {
    const total = await page.evaluate(() => window.WEB_STUDIO_BOOK.parts.reduce((n, p) => n + p.chapters.length, 0));
    const written = await page.evaluate(() => Object.keys(window.WebStudioLessons.chapters).length); assert.equal(written, 21);
    await toLibrary(page); await page.waitForSelector('#wb-shelf .wb-shelf-part');
    assert.equal(await page.textContent('#wb-shelf-summary'), written + ' of ' + total + ' chapters written · 0 read');
    assert.equal(await page.locator('#wb-shelf .wb-shelf-ch').count(), total);
    assert.equal(await page.locator('#wb-shelf .wb-shelf-planned').count(), total - written);
    assert.equal(await row(page, 'blog-upgrade').textContent().then(t => /Course section 30/.test(t)), true, 'planned chapters show their course section');
    assert.equal(await row(page, 'html-elements').locator('.wb-shelf-state').textContent(), 'Not started');

    // Open from the shelf, read a part and mark the lesson read
    await row(page, 'css-spacing').locator('button').click();
    await page.waitForFunction(() => document.querySelector('#web-book').dataset.view === 'book' && document.querySelector('#web-book').dataset.language === 'css');
    await page.evaluate(() => document.querySelector('.wb-toc [data-part="1"]').click());
    await toLibrary(page);
    assert.equal(await row(page, 'css-spacing').locator('.wb-shelf-state').textContent(), 'Started');
    assert.equal(await row(page, 'css-spacing').locator('button').textContent(), 'Continue');
    await row(page, 'css-spacing').locator('button').click();
    await page.evaluate(() => document.querySelector('#web-book .wb-toc [data-part="8"]').click());
    await page.click('#wb-mark-read');
    await toLibrary(page);
    assert.equal(await row(page, 'css-spacing').locator('.wb-shelf-state').textContent(), '✓ Read');
    assert.equal(await page.textContent('#wb-shelf-summary'), written + ' of ' + total + ' chapters written · 1 read');

    // Hide planned chapters: only parts with written chapters remain
    await page.click('#wb-shelf-planned');
    assert.equal(await page.locator('#wb-shelf .wb-shelf-planned:visible').count(), 0);
    assert.equal(await page.locator('#wb-shelf .wb-shelf-part:visible').count(), 5);
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    assert.ok(width <= 390, 'no sideways scroll on a phone (' + width + ')');
    assert.deepEqual(errors, []);
    console.log('PASS ' + engine + ': the shelf lists ' + total + ' chapters, opens written lessons, tracks started and read, and hides planned chapters (physical iPad NOT TESTED)');
  } finally { await context.close(); }
}

(async () => {
  await startServer();
  browser = await playwright[engine].launch();
  try { await shelf(); }
  finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
