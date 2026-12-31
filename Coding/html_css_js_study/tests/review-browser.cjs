'use strict';
// Review (studio-review.js): the Today card, the Mistake Bank's review list and spaced review sessions.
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
const saved = page => page.evaluate(k => JSON.parse(localStorage.getItem(k) || '{}'), KEY);
const edit = (page, fn) => page.evaluate(([k, src]) => { const s = JSON.parse(localStorage.getItem(k)); new Function('s', 'quiz', src)(s, window.WebStudioLessons.chapters.html.quiz); localStorage.setItem(k, JSON.stringify(s)); }, [KEY, fn]);
const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

async function review() {
  const { context, page, errors } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true });
  try {
    assert.ok(await page.locator('#wb-today').isHidden(), 'no Today card with nothing to review');
    await page.evaluate(() => document.querySelector('.wb-toc [data-part="1"]').click()); await page.evaluate(() => document.querySelector('.wb-toc [data-part="0"]').click());   // creates the saved record
    // Two wrong check answers and a fill-the-blank drill that needed another try
    await edit(page, "const L = s.lessons['html-elements']; L.answers = quiz.map((q, i) => i < 2 ? (q.correct + 1) % q.a.length : q.correct); L.submitted = true; L.drills = { 'element-anatomy': { d1: 0.5, d2: 1, misses: 1 } };");
    await page.reload(); await page.click('.wb-home-tab'); await page.waitForSelector('#wb-today:not([hidden])');
    assert.equal(await page.textContent('#wb-today-summary'), '3 to review');

    await page.click('[data-today=review]');
    await page.waitForSelector('.wb-review-card');
    assert.equal(await page.locator('#web-book [data-screen=mistakes]').isVisible(), true);
    assert.equal(await page.locator('#wb-mistakes-summary').isVisible(), false, 'the exercise list steps aside during a session');
    const quiz = await page.evaluate(() => window.WebStudioLessons.chapters.html.quiz);
    // card 1: right; card 2: wrong, then right on another try (only the first answer counts)
    await page.locator('.wb-review-card .wb-opt').nth(quiz[0].correct).click();
    await page.click('[data-review=next]');
    await page.locator('.wb-review-card .wb-opt').nth((quiz[1].correct + 1) % quiz[1].a.length).click();
    await page.click('.wb-review-card [data-act=retry]');
    await page.locator('.wb-review-card .wb-opt').nth(quiz[1].correct).click();
    await page.click('[data-review=next]');
    // card 3: the drill's fill the blank, answered right
    const blanks = await page.evaluate(() => window.WEB_STUDIO_DRILLS.html.drills[0].d1.blanks.map(b => b.a));
    for (const a of blanks) await page.locator('.wb-review-card .wb-chip:not([disabled])', { hasText: new RegExp('^' + a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$') }).first().click();
    await page.click('.wb-review-card [data-act=check]');
    await page.click('[data-review=next]');
    assert.match(await page.textContent('.wb-review-card h3'), /^2 of 3 right first time/);
    await page.click('[data-review=finish]');
    assert.equal(await page.textContent('#wb-review-summary'), '0 due today · 3 scheduled · 0 learned');
    assert.equal(await page.locator('#web-book [data-screen=mistakes].wb-reviewing').count(), 0, 'the exercise list is back');
    const r = (await saved(page)).review;
    assert.deepEqual([r['check:html:0'].box, r['check:html:0'].due, r['check:html:0'].n], [1, day(1), 1]);
    assert.deepEqual([r['check:html:1'].box, r['check:html:1'].due], [0, day(1)], 'a wrong first answer comes back tomorrow');
    assert.equal(r['drill:html:element-anatomy:d1'].box, 1);

    // Nothing due now: the Today card says when the next review is
    await page.click('#web-book .wb-home-tab');
    assert.match(await page.textContent('#wb-today-summary'), /^Nothing due\. Next review /);
    assert.equal(await page.locator('[data-today=review]').count(), 0);

    // A few days later: one item is one step from learned
    await edit(page, "for (const id in s.review) s.review[id].due = '" + day(-1) + "'; s.review['check:html:0'].box = 4;");
    await page.reload(); await page.click('.wb-home-tab'); await page.waitForSelector('#wb-today:not([hidden])');
    assert.equal(await page.textContent('#wb-today-summary'), '3 to review');
    await page.click('[data-today=bank]'); await page.waitForSelector('.wb-review-list');
    await page.click('[data-review-one="check:html:0"]');
    await page.locator('.wb-review-card .wb-opt').nth(quiz[0].correct).click();
    await page.click('[data-review=next]'); await page.click('[data-review=finish]');
    assert.equal(await page.textContent('#wb-review-summary'), '2 due today · 0 scheduled · 1 learned');
    assert.match(await page.locator('.wb-review-learned').textContent(), /Learned/);
    assert.equal((await saved(page)).review['check:html:0'].box, 5);

    // Stop review mid-way changes nothing
    const before = JSON.stringify((await saved(page)).review);
    await page.click('[data-review=start]'); await page.click('[data-review=stop]');
    assert.equal(JSON.stringify((await saved(page)).review), before);
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    assert.ok(width <= 390, 'no sideways scroll on a phone (' + width + ')');
    assert.deepEqual(errors, []);
    console.log('PASS ' + engine + ': Today card, Mistake Bank review list, spaced review sessions and learned items on a phone-sized touch screen (physical iPad NOT TESTED)');
  } finally { await context.close(); }
}

(async () => {
  await startServer();
  browser = await playwright[engine].launch();
  try { await review(); }
  finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
