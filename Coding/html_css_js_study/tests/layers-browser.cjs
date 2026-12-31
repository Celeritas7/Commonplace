'use strict';
// Shared reading layers in Web Studio (studio-layers.js): 🧠 Quiz, ▶ Scroll and the study layer's
// highlights. Real Chromium/WebKit; the login gate is stubbed only in this test context.
// Not a physical iPad test.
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
const PAGE = '/Commonplace/Coding/html_css_js_study/index.html';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png' };
const MARK_TEXT = 'HTML gives content those roles.';
let server, origin, browser;
const requests = [];

async function startServer() {
  server = http.createServer((req, res) => {
    const pathname = new URL(req.url, 'http://localhost').pathname; requests.push(pathname);
    let file;
    try { file = path.resolve(ROOT, '.' + decodeURIComponent(pathname.replace(/^\/Commonplace(?=\/)/, ''))); }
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

async function open(viewport) {
  const context = await browser.newContext({ viewport });
  await context.route('**/_lib/gate.js', route => route.fulfill({ status: 200, contentType: 'text/javascript', body: '/* synthetic test gate; never used in production */ sessionStorage.getItem("web-studio-at-home")||sessionStorage.setItem("web-studio-at-home","0")' }));
  await context.addInitScript(({ page, text }) => {
    if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1');
    localStorage.setItem('cpx.marks', JSON.stringify({ [page]: [{ id: 'mtest', kind: 'hl', text, occ: 0, note: '', ts: 1, title: 'Web Studio' }] }));
  }, { page: PAGE, text: MARK_TEXT });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(origin + APP);
  await page.waitForFunction(() => window.CPQuiz && window.CPAutoScroll && document.getElementById('cpq-pill') && document.getElementById('cpa-pill') && document.getElementById('cpx-fab'), null, { timeout: 15000 });
  return { context, page, errors };
}
const shown = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); return !!(e && e.getClientRects().length && getComputedStyle(e).display !== 'none'); }, sel);
const painted = page => page.evaluate(() => document.querySelectorAll('#cpx-layer .cpx-r[data-cpx-of="mtest"]').length);

async function readingView() {
  const { context, page, errors } = await open({ width: 1280, height: 900 });
  try {
    assert.ok(await shown(page, '#wb-bar [data-bar="quiz"]'), 'Quiz shows while reading');
    assert.ok(await shown(page, '#wb-bar [data-bar="scroll"]'), 'Scroll shows while reading');
    assert.ok(await shown(page, '#cpx-fab'), 'study layer shows while reading');
    assert.ok(!requests.some(p => /html_css_js_study\/quiz\/index\.js$/.test(p)), 'the quiz never looks for quiz/index.js');

    // the open lesson's authored bank comes first, with its own best-score scope
    const html = await page.evaluate(() => ({ same: window.CP_QUIZ_BANK === window.WEB_STUDIO_QUIZ.html, scope: window.CP_QUIZ_SCOPE, first: window.CPQuiz._debug.buildDeck(['mcq'], 3).deck.map(q => q.ask) }));
    assert.ok(html.same && html.scope === 'web-html', 'HTML lesson uses the HTML bank');
    const htmlAsks = await page.evaluate(() => window.WEB_STUDIO_QUIZ.html.map(q => q.ask));
    assert.ok(html.first.every(a => htmlAsks.includes(a)), 'authored HTML questions are asked first');
    await page.locator('#web-book [data-language="css"]').first().click();
    const css = await page.evaluate(() => ({ same: window.CP_QUIZ_BANK === window.WEB_STUDIO_QUIZ.css, scope: window.CP_QUIZ_SCOPE, path: window.CP_QUIZ_BANK_PATH }));
    assert.ok(css.same && css.scope === 'web-css' && /quiz\/web-css\.js$/.test(css.path), 'switching lesson swaps the bank');
    await page.click('#wb-bar [data-bar="quiz"]');
    await page.waitForSelector('#cpq-root');
    assert.match(await page.textContent('#cpq-root'), /Web Studio · CSS/, 'quiz names the open lesson');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.getElementById('cpq-root'));

    // the saved highlight paints on the HTML lesson and clears when another lesson is open
    await page.locator('#web-book [data-language="html"]').first().click();
    await page.evaluate(() => { const b = [...document.querySelectorAll('#web-book [data-part="0"]')][0]; if (b) b.click(); });
    await page.waitForFunction(() => document.querySelectorAll('#cpx-layer .cpx-r[data-cpx-of="mtest"]').length > 0, null, { timeout: 5000 });
    await page.locator('#web-book [data-language="css"]').first().click();
    await page.waitForFunction(() => !document.querySelectorAll('#cpx-layer .cpx-r[data-cpx-of="mtest"]').length, null, { timeout: 5000 });
    await page.locator('#web-book [data-language="html"]').first().click();
    await page.waitForFunction(() => document.querySelectorAll('#cpx-layer .cpx-r[data-cpx-of="mtest"]').length > 0, null, { timeout: 5000 });

    // auto-scroll runs on from part to part, stops at the final check, and another lesson ends a run
    const stop = await page.evaluate(() => document.querySelector('[data-autoscroll-stop]').id);
    assert.equal(stop, 'wb-finish');
    await page.evaluate(() => window.CPAutoScroll.start());
    assert.notEqual(await page.evaluate(() => window.CPAutoScroll.state), 'off');
    await page.evaluate(() => scrollTo({ top: document.getElementById('wb-part-title-2').getBoundingClientRect().top + scrollY - 100, behavior: 'instant' }));
    await page.waitForFunction(() => document.getElementById('wb-place-text').textContent === '3 / 8');
    assert.notEqual(await page.evaluate(() => window.CPAutoScroll.state), 'off', 'the next part does not end the run');
    await page.evaluate(() => document.querySelector('#web-book [data-language="js"]').click());
    await page.waitForFunction(() => window.CPAutoScroll.state === 'off', null, { timeout: 3000 });

    // hidden outside reading; the course index keeps its marks but has no quiz or scroll
    await page.evaluate(() => document.querySelector('#web-book .wb-app-tabs [data-view="practice"]').click());
    await page.waitForFunction(() => document.documentElement.classList.contains('wb-studio-other'));
    for (const sel of ['#cpq-pill', '#cpa-pill', '#cpx-fab']) assert.ok(!(await shown(page, sel)), sel + ' hidden in Practice');
    await page.evaluate(() => document.querySelector('#web-book .wb-app-tabs [data-view="book"]').click());
    await page.waitForFunction(() => document.documentElement.classList.contains('wb-reading'));
    assert.ok(await shown(page, '#wb-bar [data-bar="quiz"]'), 'Quiz returns with the lesson');
    assert.deepEqual(errors, []);
    console.log('PASS ' + engine + ': quiz bank per lesson, highlights repaint per lesson, auto-scroll runs through the lesson, layers hidden outside reading');
  } finally { await context.close(); }
}

async function quizIsSeparate() {
  const { context, page, errors } = await open({ width: 390, height: 844 });
  try {
    const before = await page.evaluate(() => localStorage.getItem('commonplace_web_studio_v1'));
    await page.click('#wb-bar [data-bar="quiz"]');   // on a phone the toolbar stands in for the pill
    await page.waitForSelector('#cpq-root');
    await page.keyboard.press('Escape');
    await page.evaluate(() => localStorage.setItem('cpq:best:' + location.pathname + '#web-html', JSON.stringify({ score: 9, pct: 90 })));
    assert.equal(await page.evaluate(() => localStorage.getItem('commonplace_web_studio_v1')), before, 'the quiz writes no Web Studio record');
    assert.ok(!(await shown(page, '#cpq-pill')) && await shown(page, '#wb-bar [data-bar="quiz"]'), 'Quiz is in the phone toolbar, not floating');
    assert.deepEqual(errors, []);
    console.log('PASS ' + engine + ': the quiz layer keeps its own keys and leaves study records alone (physical iPad NOT TESTED)');
  } finally { await context.close(); }
}

(async () => {
  await startServer();
  browser = await playwright[engine].launch();
  try { await readingView(); await quizIsSeparate(); }
  finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
