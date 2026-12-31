'use strict';
// More practice (Phase 6): graded sets (studio-sets.js), the key palette (studio-keys.js) and My Pages (studio-pages.js).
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
const setView = (page, view) => page.evaluate(v => [...document.querySelectorAll('#web-book [data-view="' + v + '"]')].find(b => b.offsetWidth || v === 'mistakes').click(), view);
const stored = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY);
const SHOTS = process.env.SHOTS;
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name + '.png') }); };
const fits = async (page, what) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scroll: ' + what);

// Every solution passes, every starter does not, and each check can fail.
async function rubrics() {
  const { context, page, errors } = await open({ viewport: { width: 1024, height: 768 } });
  try {
    const out = await page.evaluate(async () => {
      const box = document.createElement('div'); box.style.width = '600px'; document.body.appendChild(box);
      const preview = WebStudioPreview.create({ container: box }), rows = [];
      for (const ex of WebStudioSetData.list) {
        const good = await preview.check(ex.solution, ex.id), start = await preview.check(ex.starter, ex.id), empty = await preview.check({ html: '', css: '', js: '' }, ex.id);
        rows.push({ id: ex.id, n: ex.checks.length, ids: new Set(ex.checks.map(c => c.id)).size, hints: ex.hints.length, good, start: start.status, empty });
      }
      return { rows, per: ['html', 'css', 'js'].map(l => [1, 2, 3].map(v => WebStudioSetData.byLanguage(l).filter(e => e.level === v).length)) };
    });
    assert.deepEqual(out.per, [[2, 2, 2], [2, 2, 2], [2, 2, 2]], 'six graded exercises per section');
    for (const r of out.rows) {
      assert.equal(r.good.status, 'passed', r.id + ' solution: ' + JSON.stringify(r.good));
      assert.equal(r.start, 'failed', r.id + ' starter is not already right');
      assert.ok(r.empty.status === 'failed' && r.empty.checks.every(c => !c.passed || c.expected === '0 found'), r.id + ' fails on an empty page: ' + JSON.stringify(r.empty));
      assert.ok(r.n >= 1 && r.n <= 10 && r.ids === r.n && r.hints >= 2, r.id);
    }
    // a different correct answer passes too
    const other = await page.evaluate(async () => {
      const p = WebStudioPreview.create({ container: document.body.lastElementChild }), d = WebStudioSetData;
      const a = await p.check({ ...d.get('css-featured').starter, css: d.get('css-featured').starter.css.replace('.featured', '.cards .featured') }, 'css-featured');
      const b = await p.check({ ...d.get('js-toggle').starter, js: 'document.querySelector("#toggle").onclick = () => document.querySelector("#details").toggleAttribute("hidden");' }, 'js-toggle');
      const c = await p.check({ ...d.get('css-variable').starter }, 'css-variable');
      return [a.status, b.status, c.checks.map(x => x.passed)];
    });
    assert.deepEqual(other, ['passed', 'passed', [true, true, false, false]]);
    assert.deepEqual(errors, []);
    console.log('PASS ' + engine + ': 18 graded exercises: solutions pass, starters and empty pages fail, other correct answers pass');
  } finally { await context.close(); }
}

async function sets(width, height) {
  const { context, page, errors } = await open({ viewport: { width, height }, hasTouch: true });
  page.on('dialog', d => d.accept());
  try {
    await setView(page, 'practice');
    const project = await page.inputValue('#wb-editor-html');
    await setView(page, 'sets');
    assert.equal(await page.locator('.wb-set-row:visible').count(), 6);
    await fits(page, 'sets list'); await shot(page, 'sets-list-' + width);
    // a failed check: feedback, and the Mistake Bank
    await page.click('[data-set-language="css"]');
    await page.click('[data-set-open="css-heading"]');
    const area = page.locator('#wb-set-bench textarea');
    assert.match(await area.inputValue(), /^h1 \{/, 'opens on the file to edit');
    await page.click('#wb-set-bench [data-bench="check"]');
    await page.waitForSelector('#wb-set-bench .wb-set-result[data-state="failed"]');
    assert.match(await page.textContent('#wb-set-bench .wb-set-result'), /2 of 2 checks need another try/);
    await fits(page, 'set exercise'); await shot(page, 'set-failed-' + width);
    await setView(page, 'mistakes');
    assert.equal(await page.locator('#wb-mistakes-sets [data-set-retry]').count(), 1);
    await page.click('[data-set-retry="css-heading"]');
    // fixed without help
    await area.fill('h1 { color: #1d4f7a; text-align: center; }');
    await page.click('#wb-set-bench [data-bench="check"]');
    await page.waitForSelector('#wb-set-bench .wb-set-result[data-state="passed"]');
    assert.match(await page.textContent('#wb-set-mark'), /^✓ Passed · 2 checks$/);
    // a later miss never takes the pass away
    await area.fill('h1 { }'); await page.click('#wb-set-bench [data-bench="check"]');
    await page.waitForSelector('#wb-set-bench .wb-set-result[data-state="failed"]');
    assert.match(await page.textContent('#wb-set-mark'), /^✓ Passed/);
    // with a hint, a pass says so
    await page.click('#wb-set-next');
    assert.match(await page.textContent('#wb-set-title'), /Inside and outside/);
    await page.click('#wb-set-hint');
    await area.fill('.note { padding: 16px; margin-top: 24px; }');
    await page.click('#wb-set-bench [data-bench="check"]');
    await page.waitForSelector('#wb-set-bench .wb-set-result[data-state="passed"]');
    assert.match(await page.textContent('#wb-set-mark'), /Passed with help/);
    // saved, and kept apart from the study project
    const record = await stored(page);
    assert.equal(record.sets['css-heading'].passed, 1); assert.equal(record.sets['css-heading'].tries, 3);
    assert.equal(record.sets['css-inside-outside'].passed, 0.5);
    assert.equal(record.project.html, project, 'the study project is untouched');
    await page.reload(); await page.waitForSelector('#wb-sets-list .wb-set-row');
    assert.match(await page.textContent('[data-set-language="css"]'), /2\/6/);
    await page.click('[data-set-language="css"]'); await page.click('[data-set-open="css-inside-outside"]');
    assert.equal(await area.inputValue(), '.note { padding: 16px; margin-top: 24px; }', 'your code comes back');
    await setView(page, 'mistakes');
    assert.equal(await page.locator('#wb-mistakes-sets [data-set-retry]').count(), 0, 'passed exercises leave the Mistake Bank');
    assert.deepEqual(errors, []);
    console.log('PASS ' + engine + ' ' + width + 'px: practice sets check, record, retry and keep the project apart');
  } finally { await context.close(); }
}

async function keys() {
  const { context, page, errors } = await open({ viewport: { width: 1024, height: 768 }, hasTouch: true });
  try {
    await setView(page, 'practice');
    const area = page.locator('#wb-editor'), key = name => page.locator('#wb-practice-keys .wb-keys-row button', { hasText: name }).first();
    const press = async label => page.evaluate(l => [...document.querySelectorAll('#wb-practice-keys .wb-keys-row button')].find(b => b.textContent === l).click(), label);
    // shown by default on a touch screen or by pressing Keys
    if (!await page.isVisible('#wb-practice-keys .wb-keys-rows')) await page.click('#wb-practice-keys [data-key-toggle]');
    await shot(page, 'keys-1024');
    await area.fill(''); await key('<p>').click();
    assert.equal(await area.inputValue(), '<p></p>');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'wb-editor', 'a key keeps the editor focused');
    await page.keyboard.type('Hi');
    assert.equal(await area.inputValue(), '<p>Hi</p>', 'the caret lands inside the element');
    // close tag closes the innermost open element; void elements are skipped
    await area.fill('<main>\n  <img src="x">\n  <p>Text <b>bold</b>'); await press('close tag');
    assert.ok((await area.inputValue()).endsWith('</b></p>'));
    await press('close tag'); assert.ok((await area.inputValue()).endsWith('</p></main>'));
    // a selection is wrapped
    await area.fill('word'); await area.evaluate(a => a.setSelectionRange(0, 4)); await press('<li>');
    assert.equal(await area.inputValue(), '<li>word</li>');
    // without focus the keyboard is not called up
    await area.evaluate(a => a.blur()); await press('/');
    assert.notEqual(await page.evaluate(() => document.activeElement.id), 'wb-editor');
    assert.equal((await stored(page)).project.html, await area.inputValue(), 'key presses are saved');
    // each language has its own keys
    await page.click('#wb-work-grid [data-file="css"]'); await area.fill('.a'); await press('{ }'); await page.evaluate(() => document.getElementById('wb-editor').focus());
    assert.equal(await area.inputValue(), '.a {\n  \n}'); await press('padding');
    assert.equal(await area.inputValue(), '.a {\n  padding: ;\n}');
    await page.click('#wb-work-grid [data-file="js"]'); await area.fill('button'); await press('on click');
    assert.equal(await area.inputValue(), 'button.addEventListener("click", () => {\n  \n});');
    // off is remembered
    await page.click('#wb-practice-keys [data-key-toggle]'); await page.reload(); await page.waitForSelector('#wb-editor:visible');
    assert.equal(await page.isVisible('#wb-practice-keys .wb-keys-rows'), false);
    assert.deepEqual(errors, []);
    console.log('PASS ' + engine + ': the key palette types, wraps, closes tags, keeps focus and remembers being off');
  } finally { await context.close(); }
}

async function pages(width, height) {
  const { context, page, errors } = await open({ viewport: { width, height }, hasTouch: true });
  page.on('dialog', d => d.accept());
  try {
    await setView(page, 'practice');
    const html = '<main>\n  <h1>My garden</h1>\n  <p class="intro">Tomatoes and beans.</p>\n  <ul id="jobs">\n    <li>Water</li>\n    <li>Weed</li>\n  </ul>\n</main>';
    await page.fill('#wb-editor', html);
    await setView(page, 'pages'); await fits(page, 'My Pages'); await shot(page, 'pages-list-' + width);
    await page.click('[data-page-file="html"]');
    // 1. order: place in the right order, but swap two first
    const lines = html.split('\n').map(l => l.trim());
    const take = async i => page.evaluate(t => [...document.querySelectorAll('#wb-order-pool button')].find(b => b.textContent === t).click(), lines[i]);
    for (const i of [0, 2, 1, 3]) await take(i);
    await shot(page, 'order-' + width); await fits(page, 'order');
    for (const i of [4, 5, 6, 7]) await take(i);
    await page.click('[data-order-check]');
    assert.equal(await page.locator('#wb-order-placed [data-wrong="true"]').count(), 2);
    await page.locator('#wb-order-placed [data-wrong="true"]').first().click();
    assert.equal(await page.locator('.wb-order-hole').count(), 1, 'a line taken back leaves its place open');
    await page.locator('#wb-order-placed [data-wrong="true"]').first().click();
    await take(1); await take(2); await page.click('[data-order-check]');
    assert.match(await page.textContent('#wb-page-status'), /In order/);
    // 2. gaps, right first time
    await page.click('#wb-page-task [data-page-step="gaps"]');
    const gaps = await page.locator('#wb-page-task [data-gap]').count(); assert.ok(gaps >= 5 && gaps <= 8, 'gaps: ' + gaps);
    await shot(page, 'gaps-' + width); await fits(page, 'gaps');
    await page.evaluate(source => {
      // read each answer off the original, using the text between the gaps
      const pre = document.querySelector('#wb-page-task pre'), parts = [...pre.childNodes].reduce((out, n) => { if (n.nodeType === 3) out.push(n.data); else if (out.length < 1) out.push(''); return out; }, []);
      let at = 0; const answers = [];
      parts.forEach((text, i) => { const found = i ? source.indexOf(text, at + 1) : 0; if (i) answers.push(source.slice(at, i === parts.length - 1 && !text ? undefined : found)); at = found + text.length; });
      answers.forEach(a => { const chip = [...document.querySelectorAll('[data-gap-chip]:not([disabled])')].find(b => b.textContent === a); if (!chip) throw new Error('No chip for ' + JSON.stringify(a)); chip.click(); });
    }, html);
    await page.click('[data-gap-check]');
    assert.match(await page.textContent('#wb-page-status'), /Every gap is right/);
    // 3. from blank
    await page.click('#wb-page-task [data-page-step="blank"]');
    const area = page.locator('#wb-page-bench textarea');
    assert.equal(await area.inputValue(), ''); assert.equal(await page.locator('#wb-page-bench [data-bench-file]:visible').count(), 0);
    await area.fill(html.replace('  <h1>', '<h1>') + '\n\n'); await fits(page, 'blank'); await shot(page, 'blank-' + width);
    await page.click('#wb-page-bench [data-bench="compare"]');
    assert.match(await page.textContent('#wb-page-status'), /Rebuilt from blank/, 'spaces and blank lines are ignored');
    let r = Object.values((await stored(page)).pages)[0].html;
    assert.deepEqual([r.order, r.gaps, r.blank], [0.5, 1, 1]);
    // a clean start, a difference, and counting your own version
    await page.click('#wb-page-bench [data-bench="clear"]'); assert.equal(await area.inputValue(), '');
    await area.fill(html.replace('Weed', 'Prune')); await page.click('#wb-page-bench [data-bench="compare"]');
    assert.match(await page.textContent('#wb-page-bench .wb-set-result'), /7 of 8 lines match/);
    await page.click('[data-page-count]');
    await page.click('#wb-page-back'); assert.match(await page.textContent('[data-page-file="html"]'), /3 of 3 steps/);
    assert.equal((await stored(page)).project.html, html, 'the project is only read');
    // editing the page starts its steps again and keeps the draft
    await setView(page, 'practice'); await page.fill('#wb-editor', html.replace('beans', 'peas')); await setView(page, 'pages');
    assert.match(await page.textContent('[data-page-file="html"]'), /Started/);
    await page.click('[data-page-file="html"]'); await page.click('#wb-page-steps [data-page-step="order"]');
    await page.evaluate(() => WebStudioStore.validate(JSON.parse(localStorage.getItem('commonplace_web_studio_v1')))).then(e => assert.equal(e, null));
    assert.deepEqual(errors, []);
    console.log('PASS ' + engine + ' ' + width + 'px: My Pages order, gaps and blank steps, results per version of the page');
  } finally { await context.close(); }
}

(async () => {
  await startServer();
  browser = await playwright[engine].launch();
  try { await Promise.all([rubrics(), keys()]); await Promise.all([sets(1024, 768), sets(390, 844)]); await Promise.all([pages(1024, 768), pages(320, 640)]); }
  finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
