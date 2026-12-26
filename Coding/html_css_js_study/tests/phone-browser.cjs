'use strict';
// Phone layout (studio-phone.js): the bottom toolbar, the lesson near the top, Check beside Run, and the
// Mistake Bank in My learning. Real Chromium/WebKit; the login gate is stubbed only in this test context. Not a physical iPad test.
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
  await page.waitForFunction(() => document.getElementById('cpq-pill') && document.getElementById('cpa-pill') && document.getElementById('cpx-fab'), null, { timeout: 15000 });
  return { context, page, errors };
}
const shown = (page, sel) => page.locator(sel).first().isVisible();
const top = (page, sel) => page.evaluate(s => document.querySelector(s).getBoundingClientRect().top + scrollY, sel);
const bar = (page, key) => page.click('#wb-bar [data-bar="' + key + '"]');
// the page scrolls smoothly, so a plain scrollTo is still moving when the next line measures
const jump = (page, y) => page.evaluate(top => scrollTo({ top, behavior: 'instant' }), y);
const FLOATING = ['#cpq-pill', '#cpa-pill', '#cpa-hbtn', '#cpx-fab'];

async function reading(width, height) {
  const { context, page, errors } = await open({ viewport: { width, height }, hasTouch: true });
  try {
    assert.ok(await top(page, '#wb-prose') < 620, 'lesson text starts on the first screen at ' + width + ' (' + await top(page, '#wb-prose') + 'px)');
    for (const s of FLOATING) assert.equal(await shown(page, s), false, s + ' does not float over the text');
    assert.ok(await shown(page, '#wb-bar'));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scroll at ' + width);
    // every button is a comfortable target with a whole label
    const buttons = await page.locator('#wb-bar .wb-bar-main button').evaluateAll(bs => bs.map(b => { const r = b.getBoundingClientRect(), l = b.querySelector('.wb-bar-label'); return { w: r.width, h: r.height, cut: l.scrollWidth > l.clientWidth + 1, text: l.textContent }; }));
    assert.deepEqual(buttons.map(b => b.text), ['Bookmark', 'Saved', 'Quiz', 'Scroll', 'More']);
    for (const b of buttons) assert.ok(b.w >= 44 && b.h >= 44 && !b.cut, b.text + ' fits at ' + width);
    // the bar never hides the end of the page
    await jump(page, 1e6);
    const gap = await page.evaluate(() => document.getElementById('wb-bar').getBoundingClientRect().top - document.querySelector('#web-book footer').getBoundingClientRect().bottom);
    assert.ok(gap >= -1, 'the page can scroll clear of the bar at ' + width + ' (gap ' + gap + 'px)');
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
}

async function sideways() {
  const { context, page, errors } = await open({ viewport: { width: 844, height: 390 }, hasTouch: true, ...(engine === 'chromium' ? { isMobile: true } : {}) });
  try {
    assert.equal(await page.evaluate(() => document.getElementById('wb-contents').open), false, 'the contents list starts closed when it sits above the lesson');
    if (await page.evaluate(() => matchMedia('(pointer: coarse)').matches)) {
      assert.ok(await shown(page, '#wb-bar'), 'a phone held sideways keeps the toolbar');
      for (const s of FLOATING) assert.equal(await shown(page, s), false, s + ' does not float when sideways');
    }
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
}

async function toolbar() {
  const { context, page, errors } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true });
  try {
    await bar(page, 'bookmark');
    assert.equal(await page.getAttribute('#wb-bookmark', 'aria-pressed'), 'true', 'Bookmark marks the part');
    await page.waitForFunction(() => document.querySelector('[data-bar="bookmark"]').getAttribute('aria-pressed') === 'true');

    // Saved opens where you are reading and closing keeps the place
    await page.locator('#wb-prose .wb-s').first().click(); await page.click('.wb-sentence-pop button');
    await page.waitForFunction(() => document.querySelector('[data-bar="saved"]').textContent.includes('Saved 1'));
    await jump(page, 400);
    const at = await page.evaluate(() => scrollY);
    await bar(page, 'saved');
    const box = await page.locator('#wb-saved-sheet').boundingBox(), barBox = await page.locator('#wb-bar').boundingBox();
    assert.ok(box.y >= 44 && box.y + box.height <= barBox.y, 'Saved is fully on screen above the bar');
    await page.click('#wb-saved-close');
    assert.equal(await page.evaluate(() => scrollY), at, 'closing Saved keeps the reading place');

    // Scroll starts and stops from the bar
    await bar(page, 'scroll'); assert.equal(await page.evaluate(() => window.CPAutoScroll.state), 'run');
    await page.waitForFunction(() => document.querySelector('[data-bar="scroll"]').textContent.includes('Stop'));
    await bar(page, 'scroll'); assert.equal(await page.evaluate(() => window.CPAutoScroll.state), 'off');
    await page.evaluate(() => { const c = document.getElementById('cpa-card'); if (c) c.remove(); });

    // More: second row and the study layer's buttons, above the bar
    await bar(page, 'more');
    const fab = await page.locator('#cpx-fab').boundingBox(), open2 = await page.locator('#wb-bar').boundingBox();
    assert.ok(fab && fab.y + fab.height <= open2.y, 'study buttons sit above the bar');
    const size = () => page.evaluate(() => parseFloat(getComputedStyle(document.getElementById('wb-prose')).fontSize));
    const before = await size(); await bar(page, 'larger'); assert.ok(await size() > before, 'A+ enlarges the text');
    await bar(page, 'pace'); assert.ok(await page.waitForSelector('#cpa-hist'), 'Pace opens'); await page.keyboard.press('Escape');

    // other screens have no bar; wide screens keep the floating buttons and the tools under the title
    await page.click('.wb-app-tabs [data-view="projects"]');
    assert.equal(await shown(page, '#wb-bar'), false);
    await page.click('.wb-app-tabs [data-view="book"]');
    assert.equal(await page.getAttribute('[data-bar="more"]', 'aria-expanded'), 'false', 'leaving the lesson closes More');
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.waitForFunction(() => !document.documentElement.classList.contains('wb-phone'));
    assert.equal(await shown(page, '#wb-bar'), false); assert.ok(await shown(page, '#wb-theme')); assert.ok(await shown(page, '#cpq-pill'));
    await page.click('#wb-saved');
    assert.ok(await page.evaluate(() => !!document.querySelector('.wb-book-head > #wb-saved-sheet:not([hidden])')), 'Saved returns to its place on wide screens');
    assert.deepEqual(errors, []);
    console.log('PASS ' + engine + ': phone toolbar drives bookmarks, Saved, Quiz, Scroll and More (physical iPhone NOT TESTED)');
  } finally { await context.close(); }
}

async function practiceAndBank() {
  const { context, page, errors } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true });
  try {
    await page.click('.wb-app-tabs [data-view="notes"]');
    assert.match(await page.textContent('#wb-bank-state'), /Empty for now/);
    await page.click('.wb-app-tabs [data-view="practice"]');
    const run = await page.locator('#wb-run').boundingBox(), check = await page.locator('#wb-check-exercise').boundingBox();
    assert.ok(Math.abs(run.y - check.y) < 4 && check.x > run.x, 'Check exercise is beside Run preview');
    assert.ok(await top(page, '#wb-check-exercise') < 700, 'both are on the first screen');
    assert.equal(await shown(page, '#wb-exercise-feedback'), false, 'no empty result box before the first check');
    await page.click('#wb-check-exercise');
    await page.waitForFunction(() => !document.querySelector('#wb-check-exercise').disabled && document.querySelectorAll('#wb-exercise-results li').length, null, { timeout: 15000 });
    assert.ok(await top(page, '#wb-exercise-message') < await top(page, '#wb-work-grid'), 'the result is above the editor');
    await page.click('.wb-app-tabs [data-view="notes"]');
    assert.match(await page.textContent('#wb-bank-state'), /1 exercise to retry/);
    const card = await page.locator('#wb-bank-card').boundingBox();
    assert.ok(card.y >= 44, 'the card is in view when My learning opens');
    await page.click('#wb-bank-card button');
    assert.ok(await shown(page, '#wb-review'));
    assert.deepEqual(errors, []);
    console.log('PASS ' + engine + ': Check exercise beside Run with its result above the editor; Mistake Bank opens from My learning');
  } finally { await context.close(); }
}

(async () => {
  await startServer();
  browser = await playwright[engine].launch();
  try {
    for (const [w, h] of [[320, 640], [360, 740], [390, 844], [768, 1024], [810, 1080]]) await reading(w, h);
    console.log('PASS ' + engine + ': the lesson starts on the first screen and nothing floats over it, 320 to 810px');
    await sideways(); await toolbar(); await practiceAndBank();
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
