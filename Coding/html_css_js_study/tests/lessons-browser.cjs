'use strict';
// Several lessons per language: the lesson list, each lesson's own practice page, and its checked exercise.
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
    if (!file.startsWith(ROOT + path.sep)) { res.writeHead(403).end(); return; }
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404).end('not found'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  origin = 'http://127.0.0.1:' + server.address().port;
}
async function open(options, record) {
  const context = await browser.newContext(options);
  await context.route('**/_lib/gate.js', route => route.fulfill({ status: 200, contentType: 'text/javascript', body: '/* synthetic test gate; never used in production */ sessionStorage.getItem("web-studio-at-home")||sessionStorage.setItem("web-studio-at-home","0")' }));
  const page = await context.newPage(), errors = []; page.setDefaultTimeout(8000);
  page.on('pageerror', e => errors.push(String(e)));
  if (record) await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(v)); }, [KEY, record]);
  await page.goto(origin + APP); await page.waitForSelector('#wb-prose .wb-s');
  return { context, page, errors };
}
const saved = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY);
const book = page => page.click('.wb-app-tabs [data-view="book"]');
const practice = page => page.click('.wb-app-tabs [data-view="practice"]');
async function lesson(page, key) {
  await page.evaluate(() => document.querySelector('#web-book [data-view=library]').click()); await page.evaluate(k => document.querySelector('#wb-shelf [data-lesson="' + k + '"]').click(), key);
  await page.waitForFunction(k => document.querySelector('#web-book').dataset.lesson === k, key);
}
async function check(page, id, status) {
  const before = (await saved(page)).exercises?.[id]?.totalAttempts || 0;
  await page.click('#wb-check-exercise');
  await page.waitForFunction(([k, id, n]) => (JSON.parse(localStorage.getItem(k)).exercises?.[id]?.totalAttempts || 0) > n, [KEY, id, before], { timeout: 20000 });
  const last = (await saved(page)).exercises[id].attempts.at(-1);
  assert.equal(last.status, status, id + ': ' + JSON.stringify(last.checks.filter(c => !c.passed)) + (last.error || ''));
  return last;
}
async function put(page, files) {
  for (const f of ['html', 'css', 'js']) { await page.click('.wb-file-tabs [data-file="' + f + '"]'); await page.fill('#wb-editor', files[f]); }
}

async function everyLesson() {
  const { context, page, errors } = await open({ viewport: { width: 1180, height: 820 } });
  try {
    const list = await page.evaluate(() => Object.entries(WebStudioLessons.chapters).filter(([k, c]) => c.id === k).map(([k, c]) => ({ key: k, file: c.track || c.file, short: c.short, title: c.title, ex: WebStudioExercises.byLesson(k) })));
    assert.ok(list.length >= 3);
    for (const l of list) {
      await lesson(page, l.key);
      assert.equal(await page.textContent('#wb-title'), l.title);
      assert.equal(await page.getAttribute('.wb-language-tabs [data-language="' + l.file + '"]', 'aria-pressed'), 'true');
      assert.equal(await page.locator('#wb-lesson-list [aria-pressed="true"]').textContent(), l.short);
      assert.equal(await page.evaluate(() => window.CP_QUIZ_SCOPE), 'web-' + l.key);
      for (let p = 0; p < 9; p++) { await page.evaluate(p => document.querySelector('#web-book .wb-toc [data-part="' + p + '"]').click(), p); if (p === 1) assert.equal(await page.locator('.wb-match').count(), 1); if (p === 7) assert.equal(await page.locator('.wb-drill-dots button').count() > 0, true); }
      await practice(page);
      assert.equal((await saved(page)).project.html, l.ex.starter.html, l.key + ' opens its own page');
      await check(page, l.ex.id, 'failed');
      await put(page, l.ex.solution);
      const passed = await check(page, l.ex.id, 'passed');
      assert.equal(passed.checks.length, l.ex.checks.length);
    }
    assert.deepEqual(errors, []);
    console.log('PASS ' + engine + ': ' + list.length + ' later lessons open, and each exercise fails on its starter and passes on its solution');
  } finally { await context.close(); }
}

async function filesKept() {
  const { context, page, errors } = await open({ viewport: { width: 1180, height: 820 } });
  try {
    await practice(page); await page.fill('#wb-editor', (await page.inputValue('#wb-editor')).replace('My study desk', 'Edited card'));
    // A tab reopens the last lesson used in that language; the list moves between lessons of one part
    await book(page); await page.click('#wb-lesson-list [data-lesson="html-intermediate"]');
    await practice(page);
    assert.match(await page.textContent('#wb-starter-note'), /study card is kept/);
    assert.equal(await page.isVisible('#wb-starter-load'), false);
    await page.fill('#wb-editor', (await page.inputValue('#wb-editor')).replace('Reading log', 'My log'));
    await book(page); await page.click('.wb-language-tabs [data-language="css"]'); await practice(page);
    assert.match((await saved(page)).project.html, /Edited card/, 'the edited card comes back');
    await book(page); await page.click('.wb-language-tabs [data-language="html"]');
    assert.equal(await page.getAttribute('#web-book', 'data-lesson'), 'html-intermediate');
    await practice(page); assert.match((await saved(page)).project.html, /My log/, 'the edited log comes back');
    await page.reload(); await page.waitForSelector('#wb-editor');
    assert.equal(await page.getAttribute('#web-book', 'data-lesson'), 'html-intermediate', 'the lesson survives a reload');
    assert.match((await saved(page)).project.html, /My log/);
    assert.equal((await saved(page)).language, 'html', 'older copies of the app can still open the record');
    assert.equal('js-basics' in (await saved(page)).lessons, false, 'an unopened lesson writes nothing');

    // Code that belongs to no lesson is only replaced after a confirm
    await page.click('.wb-file-tabs [data-file="html"]'); await page.fill('#wb-editor', '<h1>My own idea</h1>');
    await lesson(page, 'css-intermediate'); await practice(page);
    assert.equal((await saved(page)).project.html, '<h1>My own idea</h1>');
    page.once('dialog', d => d.dismiss()); await page.click('#wb-starter-load');
    assert.equal((await saved(page)).project.html, '<h1>My own idea</h1>');
    page.once('dialog', d => d.accept()); await page.click('#wb-starter-load');
    await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).project.html.includes('class="reader"'), KEY);
    assert.equal(await page.isVisible('#wb-starter-note'), false);

    // Next lesson follows the book, and a bookmark names its lesson
    await lesson(page, 'html'); await page.evaluate(() => document.querySelector('.wb-toc [data-part="8"]').click());
    assert.equal(await page.textContent('#wb-next-chapter'), 'Next: Tables and forms →');
    await lesson(page, 'js-basics'); await page.click('#wb-bar [data-bar="bookmark"]');
    await page.click('.wb-app-tabs [data-view="notes"]');
    assert.match(await page.textContent('#wb-bookmarks-list'), /JavaScript · Variables and functions/);
    assert.deepEqual(errors, []);
    console.log('PASS ' + engine + ': code is kept per lesson, unowned code needs a confirm, and the lesson survives a reload');
  } finally { await context.close(); }
}

async function layoutAndOldRecord() {
  const old = { version: 1, language: 'css', view: 'book', textSize: 18, lessons: { 'css-spacing': { part: 2, note: 'kept' } } };
  const { context, page, errors } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true }, old);
  try {
    assert.equal(await page.getAttribute('#web-book', 'data-lesson'), 'css', 'a record from before 1.17 opens its lesson');
    assert.match(await page.textContent('#wb-resume-part'), /^Part 3 of 8/);
    for (const width of [320, 390, 820]) for (const key of await page.evaluate(() => Object.entries(WebStudioLessons.chapters).filter(([k, c]) => c.id === k).map(([k]) => k))) {
      await page.setViewportSize({ width, height: 900 }); await lesson(page, key);
      for (let p = 0; p < 9; p++) {
        await page.evaluate(p => document.querySelector('#web-book .wb-toc [data-part="' + p + '"]').click(), p);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), key + ' part ' + (p + 1) + ' scrolls sideways at ' + width);
      }
      const small = await page.$$eval('#wb-lesson-list button', list => list.filter(b => b.getClientRects().length && b.getBoundingClientRect().height < 40).length);
      assert.equal(small, 0, 'lesson buttons are easy to tap');
    }
    assert.deepEqual(errors, []);
    console.log('PASS ' + engine + ': older records open, and new lessons fit 320 to 820 wide (physical iPad NOT TESTED)');
  } finally { await context.close(); }
}

// Lessons about screen size: the Phone/Laptop switch, and answers that are nearly right
async function screenWidths() {
  const { context, page, errors } = await open({ viewport: { width: 1180, height: 820 } });
  try {
    const solution = id => page.evaluate(id => WebStudioExercises.get(id).solution, id);
    const failed = last => last.checks.filter(c => !c.passed).map(c => c.id);
    await lesson(page, 'bootstrap'); await practice(page);
    assert.equal(await page.getAttribute('.wb-file-tabs [data-file="html"]', 'aria-pressed'), 'true', 'a CSS lesson can open index.html');
    const grid = await solution('bootstrap-club-page'); await put(page, grid);
    await page.click('#wb-run');
    const inside = page.frameLocator('#wb-preview-host iframe'), row = () => inside.locator('section').evaluateAll(list => ({ wide: innerWidth, lines: new Set(list.map(s => Math.round(s.getBoundingClientRect().top))).size }));
    await inside.locator('#join').waitFor();
    assert.deepEqual(await row(), { wide: 360, lines: 3 });
    await page.click('[data-preview-width="900"]');
    await page.waitForFunction(() => document.querySelector('#wb-preview-host iframe').style.width === '900px');
    await inside.locator('body').evaluate(() => new Promise(done => { (function wait() { innerWidth === 900 ? done() : setTimeout(wait, 20); })(); }));
    assert.deepEqual(await row(), { wide: 900, lines: 1 });
    const fit = await page.evaluate(() => { const f = document.querySelector('#wb-preview-host iframe').getBoundingClientRect(), h = document.querySelector('#wb-preview-host').getBoundingClientRect(); return { over: f.right - h.right, gap: Math.abs(f.height - h.height) }; });
    assert.ok(fit.over <= 1 && fit.gap <= 2, 'the laptop view is scaled to fit its panel: ' + JSON.stringify(fit));
    await put(page, { ...grid, html: grid.html.replaceAll('col-12 col-md-4', 'col-6') });
    assert.deepEqual(failed(await check(page, 'bootstrap-club-page', 'failed')), ['phone', 'laptop']);
    await put(page, { ...grid, html: grid.html.replaceAll('col-12 col-md-4', 'col-12') });
    assert.deepEqual(failed(await check(page, 'bootstrap-club-page', 'failed')), ['laptop']);

    await lesson(page, 'bootstrap-intermediate'); await practice(page);
    const shelf = await solution('css-bookshelf');
    await put(page, { ...shelf, css: shelf.css.replace('z-index: 2', 'z-index: 0').replace('.pick .card-title', '.shelf .card-title') });
    assert.deepEqual(failed(await check(page, 'css-bookshelf', 'failed')), ['ribbon', 'others']);
    await lesson(page, 'js-intermediate'); await practice(page);
    const goal = await solution('js-weekly-goal');
    assert.equal(await page.isVisible('#wb-preview-widths'), false, 'other lessons keep the plain preview');
    await put(page, { ...goal, js: goal.js.replace('>= 300', '> 300') });
    assert.deepEqual(failed(await check(page, 'js-weekly-goal', 'failed')), ['exact']);
    await page.click('#wb-run'); await inside.locator('#report').waitFor();
    assert.equal(await page.evaluate(() => document.querySelector('#wb-preview-host iframe').style.width), '100%');
    // Real jQuery, keys and contrast
    const jqueryLoads = []; page.on('request', r => { if (r.url().endsWith('/vendor/jquery.min.js')) jqueryLoads.push(r.url()); });
    await lesson(page, 'js-dom-advanced'); await practice(page);
    const night = await solution('js-night-sounds');
    await put(page, { ...night, js: night.js.replace('play(event.key)', 'play("o")') });
    assert.deepEqual(failed(await check(page, 'js-night-sounds', 'failed')), ['other']);
    assert.equal(jqueryLoads.length, 0, 'jQuery is not loaded for plain JavaScript');
    await lesson(page, 'jquery'); await practice(page);
    const bag = await solution('jquery-packing-list');
    await put(page, { ...bag, js: bag.js.replace('$("#list").on("click", "button",', '$("#list button").on("click",') });
    assert.deepEqual(failed(await check(page, 'jquery-packing-list', 'failed')), ['pack']);
    await put(page, { ...bag, js: 'console.log("jQuery " + $.fn.jquery); $("#list").fadeToggle();' }); await page.click('#wb-run');
    await page.waitForFunction(() => /jQuery 3\./.test(document.querySelector('#wb-console').textContent));
    // Browsers pause animation in a frame that is scrolled out of view, so bring it into view first
    await page.locator('#wb-preview-host iframe').scrollIntoViewIfNeeded();
    await inside.locator('#list').waitFor({ state: 'hidden' });
    assert.equal(jqueryLoads.length, 1, 'jQuery is fetched once');
    await lesson(page, 'web-design'); await practice(page);
    const walk = await solution('css-night-walk');
    await put(page, { ...walk, css: walk.css.replace('color: #4a4740', 'color: #8d8778').replace('color: #ffffff', 'color: #2f7d66') });
    assert.deepEqual(failed(await check(page, 'css-night-walk', 'failed')), ['readable', 'words']);

    // The Back end tab, and near misses in the practice terminal, Git and Node
    await book(page); await page.click('.wb-language-tabs [data-language="server"]');
    assert.equal(await page.getAttribute('#web-book', 'data-lesson'), 'command-line', 'a tab opens its first lesson');
    assert.deepEqual(await page.$$eval('#wb-lesson-list button', list => list.map(b => b.dataset.lesson)), ['command-line', 'git', 'node', 'express', 'apis', 'ejs', 'sql', 'mongodb', 'mongoose', 'full-stack', 'deploying', 'rest-api']);
    const near = async (key, id, file, from, to, expected) => {
      await lesson(page, key); await practice(page);
      const files = await solution(id); assert.ok(files[file].includes(from));
      await put(page, { ...files, [file]: files[file].replace(from, to) });
      assert.deepEqual(failed(await check(page, id, 'failed')), expected, id + ': ' + to);
    };
    await near('command-line', 'shell-garden-folder', 'html', 'mv ../', 'cp ../', ['moved']);
    await near('command-line', 'shell-garden-folder', 'html', '\nls\n', '\ncd ..\n', ['where']);
    await near('git', 'git-night-branch', 'html', 'git merge night\n', '', ['merged', 'two']);
    await near('git', 'git-night-branch', 'html', 'echo "passwords.txt" > .gitignore\n', '', ['ignore', 'secret']);
    await near('git', 'git-night-branch', 'html', 'git add style.css\n', '', ['merged', 'two']);
    await near('node', 'node-seed-report', 'js', '      return;\n', '      fs.writeFile("report.txt", "0 packets to plant", () => {}); return;\n', ['nothing']);
    await near('node', 'node-seed-report', 'js', '" packets to plant"', '"packets to plant"', ['report']);
    await near('express', 'express-tea-shop', 'js', 'app.use(express.urlencoded({ extended: true }));\n', '', ['order', 'made']);
    await near('express', 'express-tea-shop', 'js', 'res.status(404)', 'res', ['missing']);
    await near('apis', 'api-weather-desk', 'js', 'encodeURIComponent(city)', 'city', ['signs']);
    await near('apis', 'api-weather-desk', 'js', '!response.ok', 'false', ['unknown']);
    await near('ejs', 'ejs-reading-list', 'html', '<%= book.name', '<%- book.name', ['safe']);
    await near('sql', 'sql-plant-shop', 'html', 'price = 9 WHERE id = 1', 'price = 9', ['others', 'cheap']);
    await near('sql', 'sql-plant-shop', 'html', 'ON orders.plant_id = plants.id', 'ON orders.id = plants.id', ['joined']);
    await near('mongodb', 'mongodb-plant-shop', 'js', '{ $set: { price: 9 } }', '{ price: 9 }', ['changed', 'removed', 'rest', 'list']);
    await near('mongodb', 'mongodb-plant-shop', 'js', '.sort({ price: 1 })', '', ['list']);
    await near('mongoose', 'mongoose-plant-desk', 'js', 'min: [1, "A plant', 'min: [0, "A plant', ['price', 'only', 'gone']);
    await near('mongoose', 'mongoose-plant-desk', 'js', 'findByIdAndDelete(id)', 'findById(id)', ['gone']);
    await near('full-stack', 'full-stack-lists', 'js', 'await Item.create({ text: req.body.text, list: req.params.name });\n  }\n  res.redirect("/lists/" + req.params.name);', 'await Item.create({ text: req.body.text, list: req.params.name });\n  }\n  res.render("list", { title: req.params.name, items: await Item.find({ list: req.params.name }) });', ['once', 'empty', 'gone']);
    await near('full-stack', 'full-stack-lists', 'js', 'Item.find({ list: req.params.name })', 'Item.find()', ['shown', 'once', 'empty', 'gone', 'work']);
    await near('deploying', 'deploy-plant-shop', 'js', 'process.env.PORT || 3000', '3000 || process.env.PORT', ['port', 'open']);
    await near('deploying', 'deploy-plant-shop', 'js', 'node_modules\n.env', 'node_modules', ['secret']);
    await near('rest-api', 'rest-book-api', 'js', 'book.id === Number(req.params.id)', 'book.id === req.params.id', ['one', 'pages', 'kept', 'removed', 'left']);
    await near('rest-api', 'rest-book-api', 'js', 'if (req.body.title !== undefined) { book.title = req.body.title; }', 'book.title = req.body.title;', ['kept']);
    await near('ejs', 'ejs-reading-list', 'html', '<% }) %>', '', ['title', 'books', 'safe', 'footer', 'empty']);
    assert.deepEqual(errors, []);
    console.log('PASS ' + engine + ': Phone and Laptop widths show the right layout, and near-miss answers fail the right check');
  } finally { await context.close(); }
}

(async () => {
  await startServer(); browser = await playwright[engine].launch();
  try { await Promise.all([everyLesson(), filesKept(), layoutAndOldRecord(), screenWidths()]); }
  finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
