'use strict';
// The Run boxes under the worked examples (studio-run.js): every box runs its example as written.
// Real Chromium/WebKit; the login gate is stubbed only in this test context. Not a physical iPad test.
const fs = require('node:fs'), path = require('node:path'), http = require('node:http'), assert = require('node:assert/strict');
let playwright;
try { playwright = require('playwright'); }
catch (_) { playwright = require(path.join(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES || '/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules', 'playwright')); }
const ROOT = path.resolve(__dirname, '../../..'), engine = process.env.BROWSER || 'chromium';
const APP = '/Commonplace/Coding/html_css_js_study/index.html', KEY = 'commonplace_web_studio_v1', STORE = 'commonplace_web_studio_runs';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2' };
let server, origin, browser;

/* lesson:block -> what the learner sees. A string or list is looked for in the console box or on the page;
 * [button, text] pairs under `press` are pressed in the result, in order. */
const SEE = {
  'html:0': 'My study desk', 'css:1': 'My study desk', 'js:0': { press: [['Clicks: 0', 'Clicks: 1']] },
  'html-intermediate:0': 'Books this month', 'html-intermediate:1': 'Your email',
  'css-intermediate:0': 'Mina reads', 'css-intermediate:2': 'New',
  'js-basics:0': 'Hello, Mina', 'js-basics:1': ['12.5\n10\n4\nM\nMINA'],
  'bootstrap:1': ['Pick', 'Meet'], 'bootstrap-intermediate:0': 'Tide Tables', 'bootstrap-intermediate:1': 'books',
  'js-intermediate:0': '125', 'js-intermediate:1': '4', 'js-intermediate:2': 'A short read',
  'web-design:0': 'Night Walk', 'web-design:1': 'Night Walk',
  'js-dom-advanced:0': { press: [['Rain (r)', 'Rain: patter']] }, 'js-dom-advanced:1': { key: ['t', 'Train: clack'] }, 'js-dom-advanced:2': 'Owl',
  'jquery:1': ['Good evening', '#top\nMina'], 'jquery:2': 'Toothbrush', 'jquery:3': 'Socks',
  'command-line:0': ['bread.txt', 'dinner.txt', 'You are now in ~'], 'git:0': ['[main c1] Add the first page', 'passwords.txt'], 'git:2': ['Fast-forward', 'c2 Add a menu'],
  'node:0': 'Water the beans', 'node:1': ['Saved', 'copy.txt'],
  'express:0': { press: [['GET /teas/mint', 'You asked for mint']] },
  'express:1': { press: [['GET /teas/mint', 'Mint tea'], ['GET /teas/coffee', 'No such tea']] },
  'express:2': { press: [['POST /order (tea=mint)', 'Ordered: mint']] },
  'apis:0': { press: [['Show the weather', 'Kyoto: 21 degrees']] },
  'apis:1': { press: [['Show the weather', 'Kyoto: 21 degrees'], ['Cut the connection', ''], ['Show the weather', 'No answer at all']] },
  'ejs:0': { press: [['A visitor', 'Join us'], ['A member', 'Welcome back!']] }, 'ejs:1': { see: 'Salt & Lemon', press: [['No teas', '']] }, 'ejs:2': ['The Tea Shop', 'Our teas', 'Made at night'],
  'sql:0': ['Mint', '1 row changed', '1 row deleted'], 'sql:1': 'Table orders made', 'sql:2': ['Mina', 'Rose'],
  'mongodb:0': ['Fern\nRose\nCactus\nMint', 'price: 9'],
  'mongoose:0': { press: [['Save plant', 'Saved Fern']], see: '' }, 'mongoose:2': ['2 plants. The first is Fern', 'price: 9'],
  'full-stack:0': { press: [['Open /lists/work', 'Call Omar'], ['Open /lists/home', 'Buy soap']] },
  'full-stack:2': { press: [['Open /lists/home', 'Water the plants'], ['Add', '302']] },
  'deploying:0': { press: [['Run on my computer', 'The plant shop is open'], ['Deploy to the host', 'port: ok']] },
  'deploying:1': { press: [['Deploy to the host', 'database: ok']] },
  'rest-api:0': { press: [['GET /books/2', 'Tea at Sea'], ['GET /books/99', 'No such book']] },
  'rest-api:1': { press: [['POST /books {"title":"Rain","pages":90}', '201']] }
};

async function startServer() {
  server = http.createServer((req, res) => {
    const file = path.resolve(ROOT, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname.replace(/^\/Commonplace(?=\/)/, '')));
    if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404).end('not found'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  origin = 'http://127.0.0.1:' + server.address().port;
}
async function open(options) {
  const context = await browser.newContext(options);
  await context.route('**/_lib/gate.js', route => route.fulfill({ status: 200, contentType: 'text/javascript', body: '/* synthetic test gate; never used in production */ sessionStorage.getItem("web-studio-at-home")||sessionStorage.setItem("web-studio-at-home","0")' }));
  const page = await context.newPage(), errors = []; page.setDefaultTimeout(8000);
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(origin + APP); await page.waitForSelector('#wb-prose .wb-s');
  return { context, page, errors };
}
async function go(page, key, part = 2) {
  await page.evaluate(() => document.querySelector('#web-book [data-view=library]').click());
  await page.evaluate(k => document.querySelector('#wb-shelf [data-lesson="' + k + '"]').click(), key);
  await page.waitForFunction(k => document.querySelector('#web-book').dataset.lesson === k, key);
  await page.evaluate(p => document.querySelector('.wb-toc [data-part="' + p + '"]').click(), part);
}
const list = v => v === undefined ? [] : Array.isArray(v) ? v : [v];
async function sees(page, box, text, id) {
  const end = Date.now() + 8000; let shown = '';
  while (Date.now() < end) {
    shown = await box.locator('.wb-run-log').textContent() + '\n@@\n';
    if (await box.locator('iframe').count()) shown += await box.frameLocator('iframe').locator('body').innerText().catch(() => '');
    if (shown.includes(text)) return;
    await page.waitForTimeout(40);
  }
  assert.fail(id + ': did not show ' + JSON.stringify(text) + ', but: ' + shown.slice(0, 600) + ' / ' + await box.locator('.wb-run-say').textContent());
}
async function start(box) {
  if (await box.locator('.wb-run-open').isVisible()) await box.locator('.wb-run-open').click();
  await box.locator('.wb-run-go').click();
  await box.locator('.wb-run-say').filter({ hasNotText: 'Running…' }).first().waitFor();
}

async function everyBox(lessons) {
  const { context, page, errors } = await open({ viewport: { width: 1180, height: 820 } }), seen = [];
  for (const lesson of lessons) {
    await go(page, lesson);
    const ids = await page.locator('.wb-run').evaluateAll(all => all.map(b => b.dataset.run));
    assert.deepEqual(ids, Object.keys(SEE).filter(id => id.split(':')[0] === lesson), lesson + ': a box for each listed example');
    for (const id of ids) {
      const box = page.locator('[data-run="' + id + '"]'), want = typeof SEE[id] === 'string' || Array.isArray(SEE[id]) ? { see: SEE[id] } : SEE[id];
      await start(box);
      assert.notEqual(await box.locator('.wb-run-say').getAttribute('data-error'), 'true', id + ': ' + await box.locator('.wb-run-say').textContent());
      for (const text of list(want.see)) await sees(page, box, text, id);
      const frame = box.frameLocator('iframe');
      for (const [button, text] of want.press || []) { await frame.getByRole('button', { name: button, exact: true }).click(); await sees(page, box, text, id); }
      if (want.key) { await frame.locator('h1').click(); await page.keyboard.press(want.key[0]); await sees(page, box, want.key[1], id); }
      assert.notEqual(await box.locator('.wb-run-say').getAttribute('data-error'), 'true', id + ' stays free of errors');
      assert.doesNotMatch(await box.locator('.wb-run-log').textContent(), /undefined|Error/, id);
      seen.push(id);
    }
  }
  const written = await page.evaluate(() => Object.keys(window.WebStudioLessons.chapters).sort());
  assert.deepEqual([...new Set(Object.keys(SEE).map(id => id.split(':')[0]))].sort(), written, 'every lesson has a Run box');
  assert.deepEqual(errors, []); await context.close();
  return seen;
}

async function change() {
  const { context, page, errors } = await open({ viewport: { width: 1180, height: 820 } });
  const before = await page.evaluate(k => localStorage.getItem(k), KEY);
  await go(page, 'js-intermediate');
  const box = page.locator('[data-run="js-intermediate:0"]'), other = page.locator('[data-run="js-intermediate:2"]'), area = box.locator('textarea'), say = box.locator('.wb-run-say');
  await box.locator('.wb-run-open').click();
  assert.equal(await box.locator('[data-run-do=reset]').isVisible(), false, 'nothing to reset yet');
  const example = await area.inputValue();
  await area.fill('console.log(6 * 7);'); await area.press('Control+Enter');
  await sees(page, box, '42', 'changed code'); await say.filter({ hasText: 'Done.' }).waitFor();
  await area.fill('let a = 1;'); await start(box); await say.filter({ hasText: 'showed nothing' }).waitFor();
  await area.fill('let = ;'); await start(box); assert.equal(await say.getAttribute('data-error'), 'true', 'a typing mistake is said in the box');
  await area.fill('while (true) {}'); await start(box); await page.waitForFunction(() => /loop|too long|stopped/i.test(document.querySelector('[data-run="js-intermediate:0"] .wb-run-say').textContent), null, { timeout: 9000 });
  await area.fill('   '); await box.locator('.wb-run-go').click(); assert.match(await say.textContent(), /Write some code first/);
  // Kept on this device, and nowhere in the study record.
  await area.fill('console.log("mine");');
  await page.reload(); await page.waitForSelector('#wb-prose'); await go(page, 'js-intermediate');
  assert.equal(await area.inputValue(), 'console.log("mine");'); assert.equal(await box.locator('.wb-run-open').isVisible(), false, 'a changed box opens by itself');
  assert.ok(!(await page.evaluate(k => localStorage.getItem(k) || '', KEY)).includes('mine'), 'the study record does not hold it');
  assert.ok(!(before || '').includes('mine'));
  await box.locator('[data-run-do=reset]').click(); assert.equal(await area.inputValue(), example);
  assert.equal(await page.evaluate(k => localStorage.getItem(k), STORE), '{}', 'Reset forgets the kept code');
  await box.locator('[data-run-do=reset]').click(); assert.equal(await area.inputValue(), 'console.log("mine");', 'and can be undone');
  // Damaged stored data must not break a lesson.
  await page.evaluate(k => localStorage.setItem(k, '[broken'), STORE); await go(page, 'js-intermediate'); assert.equal(await other.count(), 1);
  // One result at a time, and none once the lesson part is left.
  await go(page, 'express');
  const a = page.locator('[data-run="express:0"]'), b = page.locator('[data-run="express:1"]');
  await start(a); assert.equal(await page.locator('.wb-run iframe').count(), 1); await start(b);
  assert.equal(await page.locator('.wb-run iframe').count(), 1, 'the first box stopped'); assert.equal(await a.locator('.wb-run-page').isVisible(), false);
  await b.locator('[data-run-do=stop]').click(); assert.equal(await page.locator('.wb-run iframe').count(), 0); assert.match(await b.locator('.wb-run-say').textContent(), /Stopped/);
  await start(b); await page.click('.wb-app-tabs [data-view="practice"]'); assert.equal(await page.locator('.wb-run iframe').count(), 0, 'leaving the lesson stops it');
  await go(page, 'express', 1); assert.equal(await page.locator('[data-read-part]:not([data-read-part="2"]) .wb-run').count(), 0, 'boxes belong to the worked example');
  assert.deepEqual(errors, []); await context.close();
  console.log('PASS ' + engine + ': changed code runs, is kept on the device only, and Reset brings the example back');
}

async function small() {
  for (const width of [320, 390, 820]) {
    const { context, page, errors } = await open({ viewport: { width, height: 844 }, hasTouch: true, colorScheme: width === 390 ? 'dark' : 'light' });
    for (const [lesson, id] of [['bootstrap', 'bootstrap:1'], ['js-basics', 'js-basics:0'], ['mongoose', 'mongoose:0']]) {
      await go(page, lesson); const box = page.locator('[data-run="' + id + '"]');
      await start(box);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), id + ' fits ' + width);
      const low = await box.locator('button:visible').evaluateAll(all => all.filter(b => b.getBoundingClientRect().height < 43.5).map(b => b.textContent));
      assert.deepEqual(low, [], id + ': 44px buttons at ' + width);
      assert.ok(await box.locator('textarea').evaluate(t => parseFloat(getComputedStyle(t).fontSize) >= 16), '16px, so an iPhone does not zoom in');
      if (lesson === 'bootstrap') {
        const top = () => box.frameLocator('iframe').locator('section').evaluateAll(all => new Set(all.map(s => Math.round(s.getBoundingClientRect().top))).size);
        assert.equal(await top(), 3, 'stacked as on a phone'); await box.getByRole('button', { name: 'Laptop' }).click(); await page.waitForTimeout(150); assert.equal(await top(), 1, 'side by side as on a laptop');
      }
    }
    assert.deepEqual(errors, []); await context.close();
  }
  console.log('PASS ' + engine + ': boxes fit 320 to 820 wide with full-size buttons (physical iPad NOT TESTED)');
}

(async () => {
  await startServer(); browser = await playwright[engine].launch();
  try {
    const lessons = [...new Set(Object.keys(SEE).map(id => id.split(':')[0]))], half = Math.ceil(lessons.length / 2);
    const [one, two] = await Promise.all([everyBox(lessons.slice(0, half)), everyBox(lessons.slice(half))]);
    assert.equal(one.length + two.length, Object.keys(SEE).length);
    console.log('PASS ' + engine + ': all ' + Object.keys(SEE).length + ' Run boxes in ' + lessons.length + ' lessons run their example without an error');
    await change(); await small();
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); process.exit(1); });
