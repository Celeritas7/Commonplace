/* "Problems to solve" under the topic notebooks, in real Python: every shown answer passes its check; a typed-in result, an endless
   loop and an error do not. The page's own text stays the same. Run: node Coding/Python/tests/topic-problems.cjs */
const { chromium, devices } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert/strict');
const ROOT = path.resolve(__dirname, '../../..'), DIR = path.join(ROOT, 'Coding/Python/fundamentals');
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.woff2': 'font/woff2' };
/* ?old serves the page without the problems */
const server = http.createServer((q, r) => { const [u, s] = q.url.split('?'), f = path.join(ROOT, decodeURIComponent(u)); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : s === 'old' ? b.toString().replace(/<script src="[^"]*(problems\/|topic-problems|lesson-run)[^>]*><\/script>/g, '') : b); }); });
const BOOKS = fs.readdirSync(path.join(DIR, 'problems')).map(f => f.replace('.js', ''));
const load = b => { const w = {}; new Function('window', fs.readFileSync(path.join(DIR, 'problems', b + '.js'), 'utf8'))(w); return w.NB_PROBLEMS; };

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const ORIGIN = 'http://127.0.0.1:' + server.address().port, PY = ORIGIN + '/Coding/Python/', browser = await chromium.launch({ headless: true });
  const open = async (url, theme) => {
    const c = await browser.newContext({ ...devices['Pixel 7'], serviceWorkers: 'block', reducedMotion: 'reduce' }); await c.route(u => !u.href.startsWith(ORIGIN), r => r.abort());
    await c.addInitScript(t => localStorage.setItem('cp-py-theme', t), theme || 'light');
    const p = await c.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message)); await p.goto(PY + url); return p;
  };
  /* the page's text, as extras.js reads it */
  const raw = p => p.evaluate(() => { const w = document.createTreeWalker(document.body, 4, { acceptNode: n => n.parentElement.closest('script,style,textarea,[id^=cpx],[id^=cpq],[id^=cpa],.cpb-pill,.np-bar') ? 2 : 1 }); let s = ''; while (w.nextNode()) s += w.currentNode.nodeValue; return s; });
  async function book(b, i) {
    const LIST = load(b), file = 'fundamentals/' + b + '.html', [p, old] = await Promise.all([open(file, i % 2 ? 'dark' : 'light'), open(file + '?old')]);
    await p.locator('#problems .p').first().waitFor(); await old.locator('.np-colophon, .colophon').waitFor();
    assert.equal(await raw(p), await raw(old), b + ': the page text changed'); await old.context().close();
    const card = q => p.locator(`#problems [data-id="${q.id}"]`), write = (q, code) => card(q).locator('textarea').fill(code);
    const check = async q => { await card(q).locator('.check').click(); const v = card(q).locator('.verdict'); await v.waitFor({ timeout: 60000 }); return v.innerText(); };
    await p.locator('.nbp-go').click(); assert.ok(await p.evaluate(() => Math.abs(document.getElementById('problems').getBoundingClientRect().top) < 200), b + ': the button goes to the problems');
    for (const q of LIST) {
      await card(q).locator('summary').first().click(); assert.equal(await card(q).locator('textarea').inputValue(), q.start + '\n\n');
      assert.equal(await card(q).locator('.more pre').isVisible(), false, 'the answer is hidden at first');
      await card(q).locator('.check').click(); assert.match(await card(q).locator('.say').innerText(), /Write your code/);
      await write(q, q.start + '\nprint(' + JSON.stringify((q.tests[0].out || '3 + 5 = 8').trim()) + ')'); const fake = await check(q); assert.match(fake, /Not yet/, b + ' ' + q.id + ': a typed-in result passed');
      assert.match(fake, q.judge ? /should|never came up/ : q.tests[0].add ? /The check ran this[^]*NameError/ : /works with the given values/, b + ' ' + q.id);
      assert.ok(!(await card(q).getAttribute('class')).includes('done'));
      await write(q, q.answer); assert.match(await check(q), /^Correct\./, b + ' ' + q.id);
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'page too wide');
    }
    const q = LIST[0], name = q.start.split(' ')[0];
    if (!i) { await write(q, q.start + '\nwhile True:\n    pass'); assert.match(await check(q), /does not end/); }
    await write(q, q.start + '\nprint(nope)'); assert.match(await check(q), /NameError/);
    if (!q.judge && !q.tests[0].add) { await write(q, 'print(1)\n'); await write(q, q.answer.replace(q.start, '').replace(new RegExp('\\b' + name + '\\b', 'g'), q.start.split('\n')[0].split(' = ')[1])); assert.match(await check(q), /Keep the given line|Not yet/); }
    if (q.tests[0].add) { await write(q, q.answer.replace('return', 'print("x") or')); assert.match(await check(q), /Yours prints:[^]*None/); }
    assert.match(await p.locator('#problems .n').innerText(), new RegExp(`^${LIST.length} of ${LIST.length} solved`));
    if (process.env.QC_SHOTS) { await write(q, q.start + '\nprint("?")'); await check(q); await p.evaluate(() => document.getElementById('problems').scrollIntoView()); await p.screenshot({ path: path.join(process.env.QC_SHOTS, `problems-${b}.png`) }); }
    /* saved on the device, and the link with #problems lands there */
    await write(LIST[1], LIST[1].start + '\n# mine'); await p.goto(PY + 'index.html'); await p.goto(PY + file + '#problems'); await p.locator('#problems .p.done').nth(LIST.length - 1).waitFor(); await p.waitForTimeout(600);
    assert.ok(await p.evaluate(() => Math.abs(document.getElementById('problems').getBoundingClientRect().top) < 200), b + ': #problems');
    await card(LIST[1]).locator('summary').first().click(); assert.match(await card(LIST[1]).locator('textarea').inputValue(), /# mine/);
    if (await p.locator('#np-sel').count()) { await p.locator('#np-sel').selectOption('0'); await p.locator('#np-sel').selectOption('problems'); await p.waitForTimeout(200); assert.ok(await p.evaluate(() => Math.abs(document.getElementById('problems').getBoundingClientRect().top) < 200)); }
    assert.deepEqual(p.errors, []); await p.context().close(); console.log(`PASS ${b}: ${LIST.length} problems, answers pass, wrong code does not`);
  }
  async function lessons() {
    for (const [l, want] of [['2_3', '02_for_loops'], ['2_4', '03_while_loops'], ['2_1', '04_if_else'], ['3_2', '05_lists_tuples_dicts'], ['1_5', '06_strings'], ['4_1', '08_functions'], ['5_2', '07_exceptions'], ['7_1', '01_random_module'], ['0_3', ''], ['1_3', ''], ['7_2', '']]) {
      const p = await open(`lessons/Py_Lesson_${l}.html`), a = p.locator('.lr-solve'); await p.locator('.eol-step').first().waitFor(); await p.waitForTimeout(300);
      if (!want) assert.equal(await a.count(), 0, l); else { assert.ok((await a.getAttribute('href')).endsWith(want + '.html#problems')); assert.equal(await a.textContent(), ''); assert.equal(await a.getAttribute('data-say'), `\u270E Solve ${load(want).length} problems`); assert.ok((await a.boundingBox()).width > 120); }
      await p.context().close();
    }
    console.log('PASS the lessons link to the problems of their notebook');
  }
  await Promise.all([lessons(), ...BOOKS.map(book)]);
  await browser.close(); server.close();
})().catch(e => { console.error(e); process.exit(1); });
