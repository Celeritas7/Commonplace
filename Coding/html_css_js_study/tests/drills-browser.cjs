'use strict';
// Practice inside lessons (studio-drills.js): the matcher, drills saved per lesson, and the soft gate before the next lesson.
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
const lesson = page => page.evaluate(k => JSON.parse(localStorage.getItem(k) || '{}').lessons?.['html-elements'] || {}, KEY);
const toPart = (page, n) => page.evaluate(n => document.querySelector('#web-book .wb-toc [data-part="' + n + '"]').click(), n);

// A long phrase must not squeeze its answers: every Match it, at three widths.
async function matcherFits() {
  const { context, page, errors } = await open({ viewport: { width: 320, height: 640 } });
  try {
    const keys = await page.evaluate(() => Object.keys(window.WebStudioLessons.chapters)), squeezed = [];
    for (const key of keys) {
      await page.evaluate(k => { document.querySelector('#web-book [data-view=library]').click(); document.querySelector('#wb-shelf [data-lesson="' + k + '"]').click(); }, key);
      await page.waitForFunction(k => document.querySelector('#web-book').dataset.lesson === k && document.querySelector('.wb-match'), key);
      for (const width of [320, 390, 768]) {
        await page.setViewportSize({ width, height: 844 });
        squeezed.push(...await page.$$eval('.wb-match-opts button', (list, at) => list.filter(b => b.offsetHeight > 72 || b.scrollWidth > b.clientWidth + 1).map(b => at + ' ' + b.textContent), key + ' ' + width));
      }
    }
    assert.ok(keys.length >= 24); assert.deepEqual(squeezed, []); assert.deepEqual(errors, []);
    console.log('PASS ' + engine + ': the choices of every Match it stay readable at 320, 390 and 768px');
  } finally { await context.close(); }
}

async function matcher() {
  const { context, page, errors } = await open({ viewport: { width: 1280, height: 900 } });
  try {
    await toPart(page, 1); await page.waitForSelector('.wb-match');
    const data = await page.evaluate(() => window.WEB_STUDIO_DRILLS.html.match);
    const rows = page.locator('.wb-match-row');
    assert.equal(await rows.count(), data.rows.length);
    await rows.nth(0).locator('[data-pick="' + ((data.rows[0].answer + 1) % data.choices.length) + '"]').click();
    assert.equal(await rows.nth(0).locator('.wb-wrong').count(), 1, 'a wrong pick is marked');
    for (let i = 0; i < data.rows.length; i++) await rows.nth(i).locator('[data-pick="' + data.rows[i].answer + '"]').click();
    await page.waitForSelector('.wb-match .wb-practice-why');
    assert.equal(await page.locator('.wb-match .wb-right').count(), data.rows.length);
    assert.deepEqual((await lesson(page)).drills || {}, {}, 'the matcher is practice only');
    assert.deepEqual(errors, []);
    console.log('PASS ' + engine + ': the matcher marks right and wrong picks and saves nothing');
  } finally { await context.close(); }
}

async function drills() {
  const { context, page, errors } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true });
  try {
    await toPart(page, 7); await page.waitForSelector('.wb-drills');
    const first = await page.evaluate(() => window.WEB_STUDIO_DRILLS.html.drills[0]);
    assert.ok(await page.locator('.wb-drill').nth(1).evaluate(e => e.classList.contains('wb-drill-locked')), 'drill 2 waits for drill 1');
    // A wrong fill first, then the right one: half credit and one miss.
    const lure = first.d1.blanks[0].lures[0];
    for (const b of first.d1.blanks) await page.locator('.wb-chip:not(.wb-used)', { hasText: new RegExp('^' + (b === first.d1.blanks[0] ? lure : b.a).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$') }).first().click();
    await page.click('[data-act=check]');
    await page.waitForSelector('.wb-verdict.wb-wrong');
    await page.click('[data-act=retry]');
    for (const b of first.d1.blanks) await page.locator('.wb-chip:not(.wb-used)', { hasText: new RegExp('^' + b.a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$') }).first().click();
    await page.click('[data-act=check]');
    await page.waitForSelector('.wb-verdict:not(.wb-wrong)');
    assert.deepEqual((await lesson(page)).drills[first.name], { d1: 0.5, misses: 1 });
    assert.ok(!(await page.locator('.wb-drill').nth(1).evaluate(e => e.classList.contains('wb-drill-locked'))), 'drill 2 opens');
    await page.locator('.wb-drill').nth(1).locator('.wb-opt').nth(first.d2.answer).click();
    assert.deepEqual((await lesson(page)).drills[first.name], { d1: 0.5, d2: 1, misses: 1 });
    assert.ok(await /, done$/.test(await page.locator('.wb-drill-dots button').first().getAttribute('aria-label')));

    await page.reload(); await page.waitForSelector('#wb-prose .wb-s'); await toPart(page, 7); await page.waitForSelector('.wb-drills');
    assert.ok(await /, done$/.test(await page.locator('.wb-drill-dots button').first().getAttribute('aria-label')), 'still cleared after a reload');
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    assert.ok(width <= 390, 'no sideways scroll on a phone (' + width + ')');
    assert.deepEqual(errors, []);
    console.log('PASS ' + engine + ': drills fill and spot, unlock in turn, save and persist on a phone-sized touch screen (physical iPad NOT TESTED)');
  } finally { await context.close(); }
}

async function gate() {
  const { context, page, errors } = await open({ viewport: { width: 1280, height: 900 } });
  try {
    await toPart(page, 8);
    await page.click('#wb-next-chapter');
    await page.waitForSelector('#wb-gate:not([hidden])');
    const htmlTitle = await page.textContent('#wb-title');
    await page.click('#wb-gate button:has-text("Go on anyway")');
    await page.waitForFunction(t => document.getElementById('wb-title').textContent !== t, htmlTitle);

    const answers = await page.evaluate(() => window.WebStudioLessons.chapters.html.quiz.map(q => q.correct));
    await page.evaluate(([k, answers]) => { const s = JSON.parse(localStorage.getItem(k)); Object.assign(s.lessons['html-elements'], { answers, submitted: true }); s.lessons['html-elements'].question = 4; s.language = 'html'; s.lesson = 'html'; localStorage.setItem(k, JSON.stringify(s)); }, [KEY, answers]);
    await page.reload(); await page.waitForFunction(() => window.WebStudioDrills && document.querySelector('#wb-prose'));
    await toPart(page, 8);
    assert.equal(await page.textContent('#wb-title'), htmlTitle, 'back on the HTML lesson');
    await page.click('#wb-next-chapter');
    await page.waitForFunction(t => document.getElementById('wb-title').textContent !== t, htmlTitle);
    assert.equal(await page.locator('#wb-gate:not([hidden])').count(), 0, 'no gate once the check is passed');
    assert.deepEqual(errors, []);
    console.log('PASS ' + engine + ': the gate offers the check before the next lesson, can be skipped, and stays away once passed');
  } finally { await context.close(); }
}

(async () => {
  await startServer();
  browser = await playwright[engine].launch();
  try { await matcher(); await matcherFits(); await drills(); await gate(); }
  finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
