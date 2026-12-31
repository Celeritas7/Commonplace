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
  await context.route('**/_lib/gate.js', route => route.fulfill({ status: 200, contentType: 'text/javascript', body: '/* synthetic test gate; never used in production */ sessionStorage.getItem("web-studio-at-home")||sessionStorage.setItem("web-studio-at-home","0")' }));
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
    assert.equal(await page.locator('[data-read-part]:not([data-read-part="0"]) .wb-s.wb-flagged').count(), 0, 'not marked in other parts');
    await page.click('.wb-toc [data-part="5"]');
    await page.waitForFunction(() => document.getElementById('wb-place-text').textContent === '6 / 8');
    await page.click('[data-bar="saved"]');
    await page.waitForSelector('#wb-saved-sheet:not([hidden]) .wb-saved-go');
    assert.match(await page.textContent('#wb-saved-list'), /Part 1 · Why this matters/);
    await page.click('.wb-saved-go');
    await page.waitForFunction(() => document.getElementById('wb-place-text').textContent === '1 / 8');   // Saved opens the part it came from
    assert.ok(await page.locator('#wb-prose .wb-s.wb-flagged').first().evaluate(e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), 'the sentence is on screen');
    assert.ok(await page.locator('#wb-prose .wb-s.wb-flagged').count() > 0);
    await page.click('[data-bar="saved"]'); await page.click('.wb-saved-rm');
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
    await page.click('#wb-contents > summary'); await page.click('.wb-toc [data-part="1"]');   // part 2 starts unread
    assert.ok(!((await lesson(page)).seen || []).includes(1));
    // read down the part a little at a time, as a reader does
    for (let i = 0; i < 12 && !((await lesson(page)).seen || []).includes(1); i++) { await page.evaluate(() => scrollBy({ top: 150, behavior: 'instant' })); await page.waitForTimeout(260); }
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

// The whole lesson is one page: numbered sections, a place that follows the reader, and nothing lost on the way.
// Safari's engine can hold a timer back while the page scrolls. Reading must count all the same.
async function lateTimers() {
  const { context, page, errors } = await open({ viewport: { width: 390, height: 700 } });
  try {
    await page.evaluate(() => { const real = window.setTimeout; window.setTimeout = (run, ms, ...rest) => real(run, ms === 200 ? 1700 : ms, ...rest); });
    await page.click('#wb-contents > summary'); await page.click('.wb-toc [data-part="1"]');
    const height = await page.evaluate(() => document.querySelector('[data-read-part="1"]').getBoundingClientRect().height);
    assert.ok(height > 1200, 'a part taller than the screen');
    for (let y = 0; y < height; y += 150) { await page.evaluate(() => scrollBy({ top: 150, behavior: 'instant' })); await page.waitForTimeout(2600 / (height / 150)); }
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('commonplace_web_studio_v1')).lessons['html-elements'].seen.includes(1), null, { timeout: 4000 });
    assert.deepEqual(errors, []);
    console.log('PASS ' + engine + ': a part counts as read even when timers come late');
  } finally { await context.close(); }
}

async function onePage() {
  const record = { version: 1, language: 'html', view: 'book', textSize: 18, lessons: { 'html-elements': { part: 5, bookmarks: [2], seen: [0, 1], prediction: null, note: 'kept' } } };
  const { context, page, errors } = await open({ viewport: { width: 1180, height: 820 } });
  const place = text => page.waitForFunction(t => document.getElementById('wb-place-text').textContent === t, text);
  try {
    await page.goto('about:blank'); await context.addInitScript(([k, r]) => { if (!sessionStorage.seeded && location.protocol !== 'about:') { sessionStorage.seeded = 1; localStorage.setItem(k, r); } }, [KEY, JSON.stringify(record)]);
    await page.goto(origin + APP); await page.waitForSelector('#wb-prose .wb-s');
    assert.deepEqual(await page.locator('[data-read-part] .wb-part-num').allTextContents(), ['1', '2', '3', '4', '5', '6', '7', '8']);
    assert.ok(await page.isVisible('#wb-finish'), 'the final check is on the same page');
    assert.equal(await page.locator('[data-read-part="1"] .wb-match').count(), 1); assert.equal(await page.locator('[data-read-part="7"] .wb-drills').count(), 1);
    assert.equal(await page.locator('[data-read-part="4"] [data-prediction]').count(), 3);
    assert.ok(await page.locator('[data-read-part="2"] .wb-run').count() > 0, 'Run boxes stay with the worked example');

    // An older record keeps its place: opening at the top does not overwrite it, and Continue goes there
    await place('1 / 8');
    await page.evaluate(() => scrollTo({ top: 700, behavior: 'instant' })); await page.waitForTimeout(1500);
    assert.equal((await lesson(page)).part, 5, 'looking at the top keeps the saved place');
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await page.click('.wb-home-tab'); await page.click('#wb-resume-action'); await place('6 / 8');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'wb-part-title-5');
    assert.ok(!(await lesson(page)).seen.includes(3), 'jumping past a part does not count it as read');

    // From there the place follows the scrolling, and is saved without a tap
    await page.evaluate(() => scrollTo({ top: scrollY + document.getElementById('wb-part-title-6').getBoundingClientRect().top - 100, behavior: 'instant' })); await place('7 / 8');
    await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).lessons['html-elements'].part === 6, KEY, { timeout: 4000 });
    assert.equal(await page.getAttribute('.wb-toc [data-part="6"]', 'aria-current'), 'step');

    // Passing through, the tabs at the top and the sources at the end do not move it
    const y = await page.evaluate(() => scrollY);
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await page.waitForTimeout(1500);
    assert.equal((await lesson(page)).part, 6, 'going up to the tabs keeps the place');
    await page.click('#wb-sources > summary'); await page.waitForTimeout(1500);
    assert.equal((await lesson(page)).part, 6, 'reading the sources keeps the place');
    await page.click('#wb-sources > summary');
    await page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y); await place('7 / 8');

    // Bookmark belongs to the part on screen
    assert.equal(await page.getAttribute('[data-bar="bookmark"]', 'aria-pressed'), 'false');
    await page.click('[data-bar="bookmark"]');
    assert.deepEqual((await lesson(page)).bookmarks, [2, 6], 'older bookmarks are kept');

    // Practice and back returns to the same spot, with typed Run box lines still there
    await page.locator('[data-read-part="6"] [data-open-practice]').first().click(); await page.waitForSelector('#wb-editor');
    await page.click('#wb-return'); await place('7 / 8');
    assert.equal((await lesson(page)).part, 6);
    assert.equal((await lesson(page)).note, 'kept');

    // Scrolling on in the same moment as a jump still counts
    await page.evaluate(() => { document.querySelector('.wb-toc [data-part="2"]').click(); scrollTo({ top: scrollY + document.getElementById('wb-part-title-6').getBoundingClientRect().top - 100, behavior: 'instant' }); });
    await place('7 / 8'); await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).lessons['html-elements'].part === 6, KEY, { timeout: 4000 });

    // The place in the top bar opens the contents
    await page.click('#wb-place');
    assert.ok(await page.evaluate(() => { const r = document.getElementById('wb-contents').getBoundingClientRect(); return document.getElementById('wb-contents').open && r.top < innerHeight && r.bottom > 0; }));
    await page.waitForTimeout(1500); assert.equal((await lesson(page)).part, 6, 'visiting the contents keeps the saved place');

    // Labelled tools at the bottom right, clear of the study buttons
    assert.deepEqual(await page.locator('#wb-bar button:visible .wb-bar-label').allTextContents(), ['Marked', 'Listen', 'Saved', 'Quiz', 'Scroll', 'Smaller', 'Larger', 'Auto', 'Reader', 'Pace']);
    const bar = await page.locator('#wb-bar').boundingBox();
    assert.ok(bar.x > 400 && bar.x + bar.width <= 1180 && bar.y + bar.height <= 820);
    assert.deepEqual(errors, []);
    console.log('PASS ' + engine + ': one numbered page keeps older places and bookmarks, follows the reader and saves it (physical iPad NOT TESTED)');
  } finally { await context.close(); }
}

(async () => {
  await startServer();
  browser = await playwright[engine].launch();
  try { await sentences(); await progressThemeReader(); await lateTimers(); await onePage(); }
  finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
