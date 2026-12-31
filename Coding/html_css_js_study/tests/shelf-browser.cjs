'use strict';
// Home (studio-home.js) and the lesson list (studio-shelf.js).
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
async function open(options, planted) {
  const context = await browser.newContext(options);
  if (planted) await context.addInitScript(plant, planted);
  await context.route('**/_lib/gate.js', route => route.fulfill({ status: 200, contentType: 'text/javascript', body: '/* synthetic test gate; never used in production */' }));
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(origin + APP);
  await page.waitForSelector('#wb-home-progress dl');
  return { context, page, errors };
}
const app = page => page.evaluate(() => document.querySelector('#web-book').dataset.view);
const toLibrary = page => page.evaluate(() => document.querySelector('#web-book [data-view=library]').click());
const row = (page, id) => page.locator('#wb-shelf [data-chapter="' + id + '"]');
const saved = page => page.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
const lesson = o => ({ part: 0, note: '', answers: [null, null, null, null, null], question: 0, submitted: false, practised: false, read: false, prediction: null, bookmarks: [], flags: [], seen: [], drills: {}, ...o });
const ALL = [0, 1, 2, 3, 4, 5, 6, 7];
const seed = record => ({ record: JSON.stringify(record), key: KEY });
const plant = ({ record, key }) => { if (window === top && location.protocol !== 'about:' && !sessionStorage.planted) { sessionStorage.planted = 1; localStorage.setItem(key, record); } };
const fits = async (page, what) => { const w = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); assert.ok(w[0] <= w[1] + 1, 'no sideways scroll on ' + what + ' (' + w + ')'); };

// Home is the first screen of a visit, with one tap to the first lesson. Tab names never touch.
async function firstVisit(width) {
  const { context, page, errors } = await open({ viewport: { width, height: 700 }, hasTouch: true });
  try {
    assert.equal(await app(page), 'home');
    assert.equal(await page.textContent('#wb-resume-label'), 'START HERE'); assert.match(await page.textContent('#wb-resume-chapter'), /Give your page meaning/);
    assert.equal(await saved(page), null, 'opening Home writes nothing');
    const button = await page.locator('#wb-resume-action').boundingBox();
    assert.ok(button.y + button.height < 700, 'Start reading is on the first screen at ' + width);
    const gaps = await page.evaluate(() => { const range = document.createRange(), boxes = [...document.querySelectorAll('.wb-app-tabs>button:not(.wb-home-tab),.wb-more-menu>summary')].map(b => { range.selectNodeContents(b); const r = range.getBoundingClientRect(); return [r.left, r.right]; }); return boxes.slice(1).map((b, i) => Math.round(b[0] - boxes[i][1])); });
    assert.ok(Math.min(...gaps) >= 4, 'tab names stay apart at ' + width + ': ' + gaps);
    assert.ok((await page.locator('.wb-home-tab').boundingBox()).height >= 44); assert.equal(await page.getAttribute('.wb-home-tab', 'aria-label'), 'Home');
    await fits(page, 'Home at ' + width);
    await toLibrary(page); await fits(page, 'the list at ' + width); await page.click('.wb-home-tab');
    await page.click('#wb-resume-action'); assert.equal(await app(page), 'book');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'wb-part-title-0');
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
}

// A returning reader: Continue opens the saved place, progress is theirs, and a reload stays on the same screen.
async function returning() {
  const record = { version: 1, language: 'css', lesson: 'css-intermediate', view: 'practice', textSize: 18, lessons: {
    'html-elements': lesson({ read: true, seen: ALL, note: 'keep me', bookmarks: [2] }), 'html-intermediate': lesson({ read: true, seen: ALL }), 'css-intermediate': lesson({ part: 3, seen: [0, 1, 2] }) } };
  const { context, page, errors } = await open({ viewport: { width: 1180, height: 820 } }, seed(record));
  try {
    assert.equal(await app(page), 'home');
    assert.match(await page.textContent('#wb-resume-part'), /^Part 4 of 8 · Try it/);
    assert.deepEqual(await page.locator('.wb-home-stats dd').allTextContents(), ['2 of 24', '19 of 192', '0 of 24']);
    assert.equal(await page.locator('[data-home-part]').count(), 5, 'only parts with lessons to read');
    assert.match(await page.textContent('[data-home-part=structure]'), /2 of 2/);
    assert.ok(await page.isVisible('#wb-home-practice'), 'the last screen was Practice, so Home offers the way back');

    // Home is never written into the study record, so an older copy of the app still understands it
    await page.click('.wb-home-tab'); let now = await saved(page);
    assert.equal(now.view, 'practice'); assert.equal(now.lessons['html-elements'].note, 'keep me'); assert.deepEqual(now.lessons['html-elements'].bookmarks, [2]); assert.equal(now.lessons['css-intermediate'].part, 3);
    await page.reload(); await page.waitForSelector('#wb-home-progress dl'); assert.equal(await app(page), 'home', 'a reload on Home stays on Home');
    await page.click('#wb-home-practice'); await page.waitForSelector('#wb-editor:visible');
    await page.reload(); await page.waitForSelector('#wb-editor:visible'); assert.equal(await app(page), 'practice', 'a reload in Practice stays in Practice');
    await page.click('.wb-home-tab'); await page.click('#wb-resume-action');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'wb-part-title-3', 'Continue goes to the saved place');
    await page.reload(); await page.waitForSelector('#wb-prose .wb-s'); assert.equal(await app(page), 'book');

    // A finished lesson makes the next unread one Up next, and opening it leaves the finished one alone
    await page.evaluate(() => document.querySelector('.wb-toc [data-part="8"]').click()); await page.click('#wb-mark-read');
    await page.click('.wb-home-tab');
    assert.equal(await page.textContent('#wb-resume-label'), 'UP NEXT'); assert.match(await page.textContent('#wb-resume-chapter'), /Borrow a layout/);
    await page.click('#wb-resume-action'); assert.equal(await page.getAttribute('#web-book', 'data-lesson'), 'bootstrap');
    now = await saved(page); assert.equal(now.lessons['css-intermediate'].read, true);

    // A part on Home opens the list at that part
    await page.click('.wb-home-tab'); await page.click('[data-home-part=tools]'); assert.equal(await app(page), 'library');
    assert.deepEqual(await page.locator('.wb-shelf-part[open]').evaluateAll(l => l.map(d => d.dataset.shelfPart)), ['tools']);

    // Leaving for another folder and coming back is a new visit; a course link still opens the course
    await page.click('.wb-app-tabs [data-view=book]'); await page.click('.web-crumbs a[href="../index.html"]'); await page.waitForURL(/Coding\/index\.html/);
    await page.goBack(); await page.waitForSelector('#wb-prose .wb-s'); assert.equal(await app(page), 'book', 'Back returns to the screen that was open');
    await page.click('.web-crumbs a[href="../index.html"]'); await page.waitForURL(/Coding\/index\.html/);
    await page.goto(origin + APP); await page.waitForSelector('#wb-home-progress dl'); assert.equal(await app(page), 'home');
    await page.goto('about:blank'); await page.goto(origin + APP + '#l12'); await page.waitForFunction(() => document.body.dataset.webView === 'course');
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
}

async function finished() {
  const keys = { html: 'html-elements', css: 'css-spacing', js: 'js-events' };
  const { context, page } = await open({ viewport: { width: 390, height: 844 } });
  try {
    const ids = await page.evaluate(() => Object.values(window.WebStudioLessons.chapters).map(c => c.id));
    assert.ok(ids.includes(keys.html));
    await page.evaluate(([k, r]) => localStorage.setItem(k, r), [KEY, JSON.stringify({ version: 1, language: 'html', view: 'book', textSize: 18, lessons: Object.fromEntries(ids.map(id => [id, lesson({ read: true, seen: ALL })])) })]);
    await page.reload(); await page.waitForSelector('#wb-home-progress dl');
    assert.equal(await page.textContent('#wb-resume-label'), 'ALL LESSONS READ');
    await page.click('#wb-resume-action'); assert.equal(await app(page), 'library');
  } finally { await context.close(); }
}

async function shelf() {
  const { context, page, errors } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true });
  try {
    const total = await page.evaluate(() => window.WEB_STUDIO_BOOK.parts.reduce((n, p) => n + p.chapters.length, 0));
    const written = await page.evaluate(() => Object.keys(window.WebStudioLessons.chapters).length); assert.equal(written, 24);
    await toLibrary(page); await page.waitForSelector('#wb-shelf .wb-shelf-part');
    assert.equal(await page.textContent('#wb-shelf-summary'), '0 of ' + written + ' lessons read', 'the bar counts what the reader has read');
    assert.equal(await page.locator('#wb-shelf .wb-shelf-bar span').evaluate(e => e.getBoundingClientRect().width), 0);
    assert.equal(await page.locator('#wb-shelf .wb-shelf-ch').count(), written); assert.equal(await page.locator('#wb-shelf .wb-shelf-planned').count(), 0);
    assert.deepEqual(await page.locator('.wb-shelf-part[open]').evaluateAll(l => l.map(d => d.dataset.shelfPart)), ['structure'], 'only the part you are in is open');
    const tall = await page.evaluate(() => document.documentElement.scrollHeight / innerHeight);
    assert.ok(tall < 2.2, 'the list is short on a phone (' + tall.toFixed(1) + ' screens)');
    assert.match(await row(page, 'html-elements').locator('.wb-shelf-state').textContent(), /Not started/);

    // Open from the shelf: the whole row is the button
    await page.click('[data-shelf-part=presentation] summary');
    assert.ok((await row(page, 'css-spacing').locator('button').boundingBox()).height >= 44);
    await row(page, 'css-spacing').locator('.wb-shelf-title').click();
    await page.waitForFunction(() => document.querySelector('#web-book').dataset.view === 'book' && document.querySelector('#web-book').dataset.language === 'css');
    await page.evaluate(() => document.querySelector('.wb-toc [data-part="1"]').click());
    await toLibrary(page);
    assert.ok(await row(page, 'css-spacing').isVisible(), 'a part the reader opened stays open');
    assert.match(await row(page, 'css-spacing').textContent(), /Started/); assert.match(await row(page, 'css-spacing').textContent(), /Saved place: The mental model/);
    await row(page, 'css-spacing').locator('button').click();
    await page.evaluate(() => document.querySelector('#web-book .wb-toc [data-part="8"]').click());
    await page.click('#wb-mark-read'); await toLibrary(page);
    assert.match(await row(page, 'css-spacing').locator('.wb-shelf-state').textContent(), /✓ Read/);
    assert.equal(await page.textContent('#wb-shelf-summary'), '1 of ' + written + ' lessons read');

    // Search: names, words inside a lesson, several words, nothing found, and back to the reader's own folds
    const found = async text => { await page.fill('#wb-shelf-search', text); return page.locator('#wb-shelf .wb-shelf-ch:visible').evaluateAll(l => l.map(e => e.dataset.chapter)); };
    assert.deepEqual(await found('JQUERY'), await found('jquery')); assert.ok((await found('jquery')).includes('jquery'));
    assert.ok((await found('padding')).includes('css-spacing')); assert.match(await page.textContent('#wb-shelf-found'), /lessons? found/);
    assert.ok(await page.locator('.wb-shelf-bits', { hasText: 'Mentioned in' }).count() > 0, 'a word inside the text says where it is');
    assert.ok((await found('forms tables')).includes('html-intermediate'), 'words in any order');
    assert.deepEqual(await found('zzqx <b>'), []); assert.match(await page.textContent('#wb-shelf-found'), /No lesson mentions “zzqx <b>”/);
    await found(''); assert.deepEqual(await page.locator('.wb-shelf-part[open]').evaluateAll(l => l.map(d => d.dataset.shelfPart)), ['presentation'].concat([]), 'folds come back');

    // Planned lessons are hidden until asked for
    await page.click('#wb-shelf-planned');
    assert.equal(await page.locator('#wb-shelf .wb-shelf-planned').count(), total - written); assert.equal(await page.locator('#wb-shelf .wb-shelf-part').count(), 7);
    assert.match(await row(page, 'blog-upgrade').textContent(), /Course section 30/);
    await fits(page, 'the list with planned lessons');
    assert.deepEqual(errors, []);
    console.log('PASS ' + engine + ': the lesson list is short, folds by part, searches names and text, and tracks started and read (physical iPad NOT TESTED)');
  } finally { await context.close(); }
}

(async () => {
  await startServer();
  browser = await playwright[engine].launch();
  try {
    for (const width of [320, 360, 390]) await firstVisit(width);
    console.log('PASS ' + engine + ': a first visit opens Home with one tap to the first lesson, 320 to 390px');
    await returning(); await finished();
    console.log('PASS ' + engine + ': Home continues at the saved place, offers the next lesson, survives reload and never changes the record');
    await shelf();
  }
  finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
