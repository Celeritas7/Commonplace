'use strict';
// Reading tools (studio-reader.js): sentence bookmarks and Saved, parts read, theme and reader mode.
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
const lesson = page => page.evaluate(k => JSON.parse(localStorage.getItem(k) || '{}').lessons?.['html-elements'] || {}, KEY);
const saved = page => page.evaluate(k => JSON.parse(localStorage.getItem(k) || '{}'), KEY);

async function sentences() {
  const { context, page, errors } = await open({ viewport: { width: 1280, height: 900 } });
  try {
    const target = page.locator('#wb-prose .wb-s').nth(1);
    const text = (await target.textContent()).trim();
    await target.click();
    await page.waitForSelector('.wb-sentence-pop:not([hidden])');
    assert.equal(await page.textContent('.wb-sentence-pop button'), '⚑ Bookmark sentence');
    await page.click('.wb-sentence-pop button');
    assert.ok(await target.evaluate(e => e.classList.contains('wb-flagged')), 'the sentence is marked');
    assert.equal(await page.textContent('#wb-saved-count'), '1');
    assert.deepEqual((await lesson(page)).flags.map(f => [f.part, f.text]), [[0, text]], 'saved in the lesson record');

    await page.reload(); await page.waitForSelector('#wb-prose .wb-s');
    assert.ok(await page.locator('#wb-prose .wb-s.wb-flagged').count() > 0, 'still marked after a reload');

    // Saved jumps back from another part, and removes
    await page.click('#wb-next'); await page.click('#wb-next');
    assert.equal(await page.locator('#wb-prose .wb-s.wb-flagged').count(), 0, 'not marked on other parts');
    await page.click('#wb-saved');
    await page.waitForSelector('#wb-saved-sheet:not([hidden]) .wb-saved-go');
    assert.match(await page.textContent('#wb-saved-list'), /Part 1 · Why this matters/);
    await page.click('.wb-saved-go');
    assert.equal(await page.textContent('#wb-page-count'), 'Part 1 of 8', 'Saved opens the part it came from');
    assert.ok(await page.locator('#wb-prose .wb-s.wb-flagged').count() > 0);
    await page.click('#wb-saved'); await page.click('.wb-saved-rm');
    assert.equal(await page.textContent('#wb-saved-count'), '');
    assert.deepEqual((await lesson(page)).flags, []);
    assert.match(await page.textContent('#wb-saved-list'), /Nothing saved yet/);
    await page.click('#wb-saved-close');

    // tapping a flagged sentence offers removal; a tap during auto-scroll does not open the popover
    await target.click(); await page.click('.wb-sentence-pop button');
    await target.click();
    assert.equal(await page.textContent('.wb-sentence-pop button'), '✕ Remove bookmark');
    await page.keyboard.press('Escape');
    await page.evaluate(() => window.CPAutoScroll && window.CPAutoScroll.start());
    if (await page.evaluate(() => !!window.CPAutoScroll)) {
      await page.evaluate(() => document.querySelectorAll('#wb-prose .wb-s')[2].click());
      assert.ok(await page.locator('.wb-sentence-pop').evaluate(e => e.hidden), 'no popover while auto-scrolling');
      await page.evaluate(() => window.CPAutoScroll.stop('quiet'));
    }
    assert.deepEqual(errors, []);
    console.log('PASS ' + engine + ': sentence bookmarks save to the lesson, survive reload, jump back from Saved and remove');
  } finally { await context.close(); }
}

async function progressThemeReader() {
  const { context, page, errors } = await open({ viewport: { width: 390, height: 700 }, colorScheme: 'dark' });
  try {
    // Auto follows the device
    assert.equal(await page.evaluate(() => document.documentElement.dataset.wbDark), 'true', 'Auto is dark on a dark device');

    // a part counts as read once most of it has been on screen
    await page.click('#wb-next');   // part 2 starts unread
    await page.evaluate(() => { const p = document.getElementById('wb-prose').getBoundingClientRect(); window.scrollTo(0, scrollY + p.top - 40); });
    await page.waitForTimeout(150);
    await page.evaluate(() => { const p = document.getElementById('wb-prose').getBoundingClientRect(); window.scrollTo(0, scrollY + p.bottom - innerHeight + 10); });
    await page.waitForFunction(() => /parts read/.test(document.getElementById('wb-seen-label').textContent) && JSON.parse(localStorage.getItem('commonplace_web_studio_v1')).lessons['html-elements'].seen.includes(1), null, { timeout: 4000 });
    assert.ok(await page.locator('.wb-toc [data-part="1"].wb-part-seen').count() === 1, 'the contents tick the part');

    // Theme: Auto → Light → Dark, saved with the study
    await page.click('[data-bar="more"]');   // phone width: these tools are in the bottom toolbar
    await page.click('[data-bar="theme"]');
    assert.equal(await page.textContent('#wb-theme'), 'Light');
    assert.equal(await page.evaluate(() => document.documentElement.dataset.wbDark), 'false');
    await page.click('[data-bar="theme"]');
    assert.equal(await page.textContent('#wb-theme'), 'Dark');
    const paper = await page.evaluate(() => getComputedStyle(document.getElementById('web-book')).getPropertyValue('--wb-paper').trim());
    assert.equal(paper, '#1d272f', 'the dark palette applies');

    // Reader hides the sidebar and lesson picker
    await page.click('[data-bar="reader"]');
    assert.equal(await page.locator('#web-book .wb-sidebar').isVisible(), false);
    assert.equal(await page.locator('#web-book .wb-chapter-picker').isVisible(), false);
    const s = await saved(page);
    assert.equal(s.theme, 'dark'); assert.equal(s.readerMode, true);

    await page.reload(); await page.waitForSelector('#wb-prose .wb-s');
    assert.equal(await page.textContent('#wb-theme'), 'Dark');
    assert.equal(await page.getAttribute('#wb-reader', 'aria-pressed'), 'true');
    assert.equal(await page.locator('#web-book .wb-sidebar').isVisible(), false);
    assert.deepEqual(errors, []);
    console.log('PASS ' + engine + ': parts read are counted and saved, theme and reader mode apply and persist (physical iPad NOT TESTED)');
  } finally { await context.close(); }
}

(async () => {
  await startServer();
  browser = await playwright[engine].launch();
  try { await sentences(); await progressThemeReader(); }
  finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
