#!/usr/bin/env node
/* Browser checks for the Run boxes in the Python lessons (Coding/Python/lib/lesson-run.js), on a phone (Pixel 7, touch)
   and on desktop, with the real bundled Python, against the repo served on 127.0.0.1.
   Needs Playwright: NODE_PATH=/tmp/login-tests/node_modules. Screenshots go to $QC_SHOTS (default /tmp/qc-shots).
   Covers: a box under every exercise that has code to run, and only those; output, errors with the reader's own line
   numbers, a fresh program each run; input(), also inside a bare "except:" and with random numbers; Stop and endless
   printing; auto-indent, curly quotes, Clear / Undo; the code is kept after a reload; the page's text is exactly as
   without the boxes, so saved highlights keep their place; Python offline once the service worker has it. */
'use strict';
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const ROOT = path.join(__dirname, '..'), SHOTS = process.env.QC_SHOTS || '/tmp/qc-shots';
fs.mkdirSync(SHOTS, { recursive: true });
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, path.normalize(p));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
const L = n => '/Coding/Python/lessons/Py_Lesson_' + n + '.html';

function boxOf(page, i, touch) {
  const b = page.locator('.exercise').nth(i).locator('.lrun'), press = l => (touch ? l.tap() : l.click());
  const o = {
    b, ta: b.locator('textarea'), out: b.locator('.out'), say: b.locator('.say'), form: b.locator('form'), press,
    open: async () => { const x = b.locator('.open'); if (await x.isVisible()) await press(x); },
    idle: () => b.locator('.run').waitFor({ state: 'visible', timeout: 60000 }),
    async run(code) { await o.open(); await o.ta.fill(code); await press(b.locator('.run')); },
    async result(code) { await o.run(code); await o.idle(); return { out: (await o.out.isVisible()) ? await o.out.textContent() : '', say: await o.say.textContent() }; },
    async answer(t) { await o.form.waitFor({ state: 'visible', timeout: 60000 }); await b.locator('form input').fill(t); await press(b.locator('form button')); }
  };
  return o;
}
const rawText = page => page.evaluate(() => { let s = ''; document.querySelectorAll('section.lesson-section').forEach(e => { s += e.textContent; }); return s; });

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port, browser = await chromium.launch({ headless: true });
  const ctx = async (o, block = true) => { const c = await browser.newContext({ ...o, serviceWorkers: block ? 'block' : 'allow' }); await c.route(u => !u.href.startsWith(BASE), r => r.abort()); return c; };
  const desk = { viewport: { width: 1280, height: 900 } };

  async function python(name, opts) {
    const c = await ctx(opts), page = await c.newPage(), errors = [], touch = !!opts.hasTouch;
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(BASE + L('3_1')); await page.locator('.lrun').first().waitFor();
    assert.equal(await page.locator('.lrun').count(), 3);
    const x = boxOf(page, 0, touch);
    let r = await x.result('parts = ["bolt"]\nparts.append("nut")\nprint(len(parts), parts)');
    assert.equal(r.out, "2 ['bolt', 'nut']\n"); assert.match(r.say, /^Done/);
    await page.screenshot({ path: path.join(SHOTS, name + '-run-box.png') });
    r = await x.result('print(parts)'); assert.match(r.out, /File "your_code\.py", line 1, in <module>\n\s+print\(parts\)[\s\S]*NameError: name 'parts' is not defined/); assert.match(r.say, /raised an error/);
    assert.ok(!/pyodide|__cp|exec\(/.test(r.out), 'only the reader\'s own lines in the traceback: ' + r.out);
    r = await x.result('def f(:\n  pass'); assert.match(r.out, /line 1[\s\S]*SyntaxError/); assert.ok(!/__cp/.test(r.out));
    r = await x.result('2 + 2'); assert.equal(r.out, ''); assert.match(r.say, /printed nothing\. Use print\(\)/);
    r = await x.result('print("a", end="")'); assert.equal(r.out, 'a');
    r = await x.result('def f(): return f()\nf()'); assert.match(r.out + r.say, /RecursionError|stopped working/);
    r = await x.result('print("still fine")'); assert.equal(r.out, 'still fine\n');
    console.log('PASS ' + name + ': runs real Python, shows errors with your line numbers, starts fresh each run');

    /* input(): replayed with the answers; random numbers stay the same; a bare except cannot swallow the question */
    await x.run('import random\nn = random.randint(1, 10**9)\nprint(n)\na = int(input("First? "))\nb = int(input("Second? "))\nprint(n, a + b)');
    await x.form.waitFor({ state: 'visible' }); const first = (await x.out.textContent()).split('\n')[0];
    if (touch) await page.screenshot({ path: path.join(SHOTS, name + '-run-input.png') });
    await x.answer('2'); await page.waitForFunction(() => document.querySelector('.lrun').shadowRoot.querySelector('.out').textContent.includes('Second?'));
    await x.answer('3'); await x.idle(); await page.waitForFunction(() => /Done/.test(document.querySelector('.lrun').shadowRoot.querySelector('.say').textContent));
    assert.equal(await x.out.textContent(), first + '\nFirst? 2\nSecond? 3\n' + first + ' 5\n');
    await x.run('while True:\n    try:\n        n = int(input("Number: "))\n        break\n    except:\n        print("try again")\nprint("got", n)');
    await x.answer('abc'); await page.waitForFunction(() => (document.querySelector('.lrun').shadowRoot.querySelector('.out').textContent.match(/Number/g) || []).length === 2);
    await page.waitForTimeout(700); await x.answer('7'); await page.waitForFunction(() => /got 7/.test(document.querySelector('.lrun').shadowRoot.querySelector('.out').textContent), null, { timeout: 60000 });
    assert.equal(await x.out.textContent(), 'Number: abc\ntry again\nNumber: 7\ngot 7\n');
    console.log('PASS ' + name + ': input() asks in the box, also inside a bare except; random numbers do not change');

    /* endless loops */
    await x.run('while True: pass'); await x.press(x.b.locator('.stop')); await x.idle(); assert.equal(await x.say.textContent(), 'Stopped.');
    r = await x.result('while True:\n    try: print("x" * 50)\n    except: pass'); assert.match(r.say, /more than 20,000/); assert.ok(r.out.length <= 20000);
    const y = boxOf(page, 1, touch); await x.run('while True: pass'); await page.waitForTimeout(300);
    r = await y.result('print("second box")'); assert.equal(r.out, 'second box\n'); assert.match(await x.say.textContent(), /another box/);
    console.log('PASS ' + name + ': Stop, endless printing and a second box all end a running program');

    /* editing */
    await y.press(y.b.locator('.clear')); assert.equal(await y.ta.inputValue(), ''); await y.press(y.b.locator('.clear')); assert.equal(await y.ta.inputValue(), 'print("second box")', 'Undo brings the code back');
    await y.ta.fill(''); await y.press(y.ta); await page.keyboard.type('for i in range(2):'); await page.keyboard.press('Enter'); await page.keyboard.type('print(“hi”)');
    assert.equal(await y.ta.inputValue(), 'for i in range(2):\n    print("hi")', 'indents after a colon; curly quotes become straight');
    await page.keyboard.press('Enter'); await page.keyboard.press('Backspace'); await page.keyboard.type('print(i)');
    assert.equal(await y.ta.inputValue(), 'for i in range(2):\n    print("hi")\nprint(i)');
    assert.equal(await y.b.locator('.keys').isVisible(), touch, 'symbol keys on touch screens only');
    if (touch) { const n = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(n <= 1, 'no sideways scroll'); const h = await y.b.locator('button:visible').evaluateAll(a => a.map(b => b.offsetHeight)); assert.ok(Math.min(...h) >= 44, 'buttons are 44px tall'); }
    else { await page.keyboard.press('Control+Enter'); await page.waitForFunction(() => /1\n$/.test(document.querySelectorAll('.lrun')[1].shadowRoot.querySelector('.out').textContent)); }
    await page.reload(); await page.locator('.lrun').first().waitFor();
    assert.equal(await boxOf(page, 1).ta.inputValue(), 'for i in range(2):\n    print("hi")\nprint(i)', 'kept after a reload, box open');
    assert.ok(await boxOf(page, 2).b.locator('.open').isVisible(), 'an unused box stays closed');
    assert.deepEqual(errors, []); await c.close();
    console.log('PASS ' + name + ': indent, curly quotes, Clear / Undo; your code is kept after a reload');
  }

  /* lesson 6.1: programs can write a file and read it back, and the file is still there on the next run */
  async function files() {
    const c = await ctx(desk), page = await c.newPage(); await page.goto(BASE + L('6_1')); await page.locator('.lrun').first().waitFor();
    const [easy, medium, stretch] = [0, 1, 2].map(i => boxOf(page, i, false)), W = ', encoding="utf-8") as f:\n';
    let r = await easy.result('with open("parts.txt", "w"' + W + '    for p in ["bolt", "nut", "washer", "pin"]:\n        f.write(p + "\\n")\nwith open("parts.txt"' + W + '    for i, line in enumerate(f, 1):\n        print(i, line.strip())');
    assert.equal(r.out, '1 bolt\n2 nut\n3 washer\n4 pin\n');
    const log = 'def log_event(text):\n    with open("log.txt", "a"' + W + '        f.write(text + "\\n")\nfor t in ["start", "error: disk", "ok", "error: net"]:\n    log_event(t)\nwith open("log.txt"' + W + '    bad = [line.strip() for line in f if "error" in line]\nprint(len(bad))';
    assert.equal((await medium.result(log)).out, '2\n'); assert.equal((await medium.result(log)).out, '4\n', 'the log keeps growing');
    r = await stretch.result('with open("links.txt", "w"' + W + '    f.write("https://a.jp\\n\\nhttps://b.jp\\nhttps://c.jp\\n")\nwith open("links.txt"' + W + '    links = [line.strip() for line in f if line.strip()]\nwith open("links.bat", "w"' + W + '    f.write("@echo off\\n")\n    for link in links:\n        f.write(f\'start "" "{link}"\\n\')\nwith open("links.bat"' + W + '    print(f.read(), end="")');
    assert.equal(r.out, '@echo off\nstart "" "https://a.jp"\nstart "" "https://b.jp"\nstart "" "https://c.jp"\n');
    r = await stretch.result('open("missing.txt")'); assert.match(r.out, /FileNotFoundError/);
    await c.close(); console.log('PASS 6.1: its three exercises work in the boxes; files stay between runs');
  }

  /* every lesson: boxes where there is code to run, and the same page text as without them */
  async function pages() {
    const files = fs.readdirSync(path.join(ROOT, 'Coding/Python/lessons')).filter(f => /^Py_Lesson_.*html$/.test(f)), c = await ctx(desk), counts = {}; let i = 0;
    await Promise.all([0, 1, 2].map(async () => {
      const page = await c.newPage(); await page.addInitScript(() => { window.__noRun = sessionStorage.getItem('norun'); if (window.__noRun) window.__lessonRun = 1; });
      while (i < files.length) {
        const n = files[i++].slice(10, -5), txt = [];
        for (const off of ['', '1']) {
          await page.goto(BASE + '/Coding/Python/offline.html'); await page.evaluate(v => sessionStorage.setItem('norun', v), off);
          await page.goto(BASE + L(n), { waitUntil: 'load' }); await page.waitForFunction(() => window.__cpx && window.__lessonRun && document.querySelector('.lsd'));
          await page.waitForTimeout(150);
          if (!off) counts[n] = await page.locator('.lrun').count(); txt.push(await rawText(page));
        }
        assert.ok(txt[0].length > 2000 && txt[0] === txt[1], n + ': the page text is the same with and without the boxes');
      }
    }));
    assert.equal(Object.keys(counts).length, 33); assert.equal(Object.values(counts).reduce((a, b) => a + b), 84);
    assert.deepEqual(Object.keys(counts).filter(k => !counts[k]).sort(), ['0_1', '0_2', '5_4']);
    await c.close(); console.log('PASS 84 boxes in 30 of 33 lessons; page text unchanged, so saved highlights keep their place');
  }

  /* with the service worker on: after one run online, Python also runs offline */
  async function offline() {
    const c = await ctx(desk, false), page = await c.newPage(); await page.goto(BASE + L('1_2'));
    await page.evaluate(() => navigator.serviceWorker.ready); await page.reload(); await page.waitForFunction(() => navigator.serviceWorker.controller);
    let x = boxOf(page, 0); assert.equal((await x.result('print(1000 // 7, 1000 % 7)')).out, '142 6\n');
    await c.setOffline(true); await page.reload(); x = boxOf(page, 0); await x.b.waitFor();
    assert.equal((await x.result('import math\nprint(math.isclose(0.1 * 3, 0.3))')).out, 'True\n');
    await c.close(); console.log('PASS offline: Python runs without a connection after the first run');
  }
  try { await Promise.all([python('phone', devices['Pixel 7']), python('desktop', desk)]); await Promise.all([pages(), offline(), files()]); }
  finally { await browser.close(); server.close(); }
  console.log('lesson run box checks passed');
})().catch(e => { console.error(e); process.exit(1); });
