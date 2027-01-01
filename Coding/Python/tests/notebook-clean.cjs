/* Notebooks with the quiet look (cfg.clean): no emoji on screen, example outputs folded, and the text underneath
   exactly as before, so old highlights still land on their words. Run: node Coding/Python/tests/notebook-clean.cjs */
const { chromium, devices } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert/strict');
const ROOT = path.resolve(__dirname, '../../..'), DIR = path.join(ROOT, 'Coding/Python/fundamentals');
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
/* ?old serves the same page with the quiet look switched off */
const server = http.createServer((q, r) => { const [u, s] = q.url.split('?'), f = path.join(ROOT, decodeURIComponent(u)); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : s === 'old' ? b.toString().replace(' "clean": true,\n', '').replace(/ "steps": .*\n/, '') : b); }); });
const PAGES = fs.readdirSync(DIR).filter(f => f.endsWith('.html') && /"clean": true/.test(fs.readFileSync(path.join(DIR, f), 'utf8')));
const BOOKS = ['numpy.html', 'pandas.html', 'matplotlib.html'];   // the library books: notes folded, small headings, Index
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{20E3}]/u;

(async () => {
  assert.equal(PAGES.length, 7, 'the seven topic notebooks have the quiet look');
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const ORIGIN = 'http://127.0.0.1:' + server.address().port, browser = await chromium.launch({ headless: true });
  const open = async (device, f, old, marks) => {
    const c = await browser.newContext({ ...device, serviceWorkers: 'block', reducedMotion: 'reduce' }); await c.route(u => !u.href.startsWith(ORIGIN), r => r.abort());
    const url = '/Coding/Python/' + (f.includes('/') ? f : (BOOKS.includes(f) ? 'libraries/' : 'fundamentals/') + f);
    if (marks) await c.addInitScript(([k, m]) => { if (!localStorage.getItem('cpx.marks')) localStorage.setItem('cpx.marks', JSON.stringify({ [k]: m })); }, [url, marks]);
    const p = await c.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
    await p.goto(ORIGIN + url + (old ? '?old' : '')); await p.waitForFunction(() => window.__cpx && document.querySelector('.np-cell') && document.getElementById('cpx-layer')); return p;
  };
  const raw = p => p.evaluate(() => document.getElementById('np-cells').textContent);
  async function check(name, device, f) {
    const old = await open(device, f, true), was = await raw(old); assert.match(was, EMOJI);
    const bold = await old.evaluate(() => { const full = document.getElementById('np-cells').textContent; return ['Use cases', 'Output (example)'].map(t => full.split(t).length - 1); });
    /* highlights made on the old page: across an emoji and its label, inside an example output, and in a later section */
    const marks = await old.evaluate(() => {
      const w = document.createTreeWalker(document.body, 4, { acceptNode: n => n.parentElement.closest('script,style,textarea,#cpx-panel,#cpx-tools,#cpx-pop,#cpx-fab,#cpx-rsmenu,#cpx-toast,#cpx-layer,.cpx-ribbon') ? 2 : 1 });
      const nodes = []; while (w.nextNode()) nodes.push(w.currentNode); const full = nodes.map(n => n.nodeValue).join('');
      const unit = [...document.querySelectorAll('.np-unit')], pre = [...document.querySelectorAll('.np-md > pre')][0];
      return [unit[0].querySelector('p'), pre, unit[4].querySelector('li')].map((el, i) => {
        const at = nodes.findIndex(n => el.contains(n)), start = nodes.slice(0, at).reduce((a, n) => a + n.nodeValue.length, 0), text = el.textContent.trim().slice(0, 90).trim();
        let occ = 0, k = -1; while ((k = full.indexOf(text, k + 1)) >= 0 && k < start) occ++;
        return { id: 'm' + i, kind: 'highlight', text, occ, note: '', ts: 1, title: 'x' };
      });
    });
    assert.match(marks[0].text, /^📘 Concept\n/u);
    const p = await open(device, f, false, marks), tag = name + ' ' + f, outs = was.split('Output (example)').length - 1;
    assert.equal(await raw(p), was, tag + ': the text underneath changed'); assert.ok(bold[0] > 3 && bold[1] > 3);
    const seen = await p.evaluate(() => document.getElementById('np-cells').innerText + document.getElementById('py-bar').shadowRoot.querySelector('.bar').textContent.replace('⚑', ''));
    assert.doesNotMatch(seen, EMOJI, tag + ': emoji on screen');
    assert.equal(await p.locator('.np-exp').count(), outs); assert.equal(await p.locator('.np-exp[open]').count(), 0);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), tag + ': page is too wide');
    assert.ok(await p.evaluate(() => [...document.querySelectorAll('.np-exp summary')].every(s => s.getBoundingClientRect().height >= 44)), tag + ': fold too small to tap');
    /* the quiz reads what is on screen: it must find the same questions */
    const facts = q => q.evaluate(() => JSON.stringify([CPQuiz._debug.harvestPairs().map(x => [x.term, x.def]), CPQuiz._debug.harvestCode().length]));
    await Promise.all([old, p].map(q => q.waitForFunction(() => window.CPQuiz))); assert.equal(await facts(p), await facts(old), tag + ': quiz questions');
    /* the drawn highlight sits on its words */
    const on = (id, sel, n) => p.waitForFunction(([id, sel, n]) => { const r = document.querySelector(`[data-cpx-of=${id}]`), e = document.querySelectorAll(sel)[n]; if (!r || !e) return false; const a = r.getBoundingClientRect(), b = e.getBoundingClientRect(); return a.width > 4 && a.top >= b.top - 6 && a.bottom <= b.bottom + 6; }, [id, sel, n], { timeout: 8000 });
    const at = await p.evaluate(() => [...document.querySelectorAll('.np-unit li')].indexOf(document.querySelectorAll('.np-unit')[4].querySelector('li')));
    await on('m0', '.np-lab', 0); await on('m2', '.np-unit li', at);
    /* the list of highlights opens the folded output it is in, and the highlight below moves along */
    assert.equal(await p.locator('[data-cpx-of=m1]').count(), 0);
    await p.evaluate(() => document.getElementById('cpx-open').click()); assert.match(await p.locator('#cpx-panel [data-goto=m1]').innerText(), /folded, tap to open/i); await p.locator('#cpx-panel [data-goto=m1]').evaluate(e => e.click());
    await p.locator('.np-exp[open]').waitFor(); await on('m1', '.np-exp pre', 0); await on('m2', '.np-unit li', at);
    assert.equal(await p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('cpx.marks')))[0].length), 3);
    assert.deepEqual(p.errors.filter(e => !/loadPyodide|pyodide/i.test(e)), []);
    if (process.env.QC_SHOTS) await p.screenshot({ path: path.join(process.env.QC_SHOTS, `clean-${name}-${f}.png`) });
    console.log(`PASS ${tag}: no emoji, ${outs} outputs folded, same text, highlights in place`); await old.context().close(); await p.context().close();
  }
  async function book(name, device, f) {
    const tag = name + ' ' + f, old = await open(device, f, true), was = await raw(old);
    /* highlights made on the old page: a section title, and a line inside a "Detail" note */
    const marks = await old.evaluate(() => {
      const w = document.createTreeWalker(document.body, 4, { acceptNode: n => n.parentElement.closest('script,style,textarea,#cpx-panel,#cpx-tools,#cpx-pop,#cpx-fab,#cpx-rsmenu,#cpx-toast,#cpx-layer,.cpx-ribbon') ? 2 : 1 });
      const nodes = []; while (w.nextNode()) nodes.push(w.currentNode); const full = nodes.map(n => n.nodeValue).join('');
      return [document.querySelectorAll('.np-unit h2')[2], document.querySelectorAll('.np-md details')[4].querySelector('li:last-child')].map((el, i) => {
        const text = el.textContent.replace(/^[^A-Za-z]+/, '').trim(), at = nodes.findIndex(n => el.contains(n)), start = nodes.slice(0, at).reduce((a, n) => a + n.nodeValue.length, 0);
        let occ = 0, k = -1; while ((k = full.indexOf(text, k + 1)) >= 0 && k < start) occ++;
        return { id: 'b' + i, kind: 'highlight', text, occ, note: '', ts: 1, title: 'x' };
      });
    });
    const p = await open(device, f, false, marks);
    assert.equal(await raw(p), was, tag + ': the text underneath changed');
    assert.equal(await p.evaluate(() => document.querySelector('.np-rail').textContent), await old.evaluate(() => document.querySelector('.np-rail').textContent), tag + ': new text in the outline');
    assert.doesNotMatch(await p.evaluate(() => document.getElementById('np-cells').innerText), EMOJI, tag + ': emoji on screen');
    assert.equal(await p.locator('.np-det[open]').count(), 0); assert.ok(await p.evaluate(() => [...document.querySelectorAll('.np-det summary')].every(s => s.getBoundingClientRect().height >= 44)), tag + ': fold too small to tap');
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), tag + ': page is too wide');
    const on = (id, sel, n) => p.waitForFunction(([id, sel, n]) => { const r = document.querySelector(`[data-cpx-of=${id}]`), e = document.querySelectorAll(sel)[n]; if (!r || !e) return false; const a = r.getBoundingClientRect(), b = e.getBoundingClientRect(); return a.width > 4 && a.top >= b.top - 6 && a.bottom <= b.bottom + 6; }, [id, sel, n], { timeout: 8000 });
    await on('b0', '.np-unit h2', 2); assert.equal(await p.locator('[data-cpx-of=b1]').count(), 0, tag + ': a highlight in a folded note is drawn');
    await p.evaluate(() => document.getElementById('cpx-open').click()); await p.locator('#cpx-panel [data-goto=b1]').evaluate(e => e.click()); await p.locator('.np-det[open]').waitFor();
    assert.equal(await p.locator('.np-det[open]').evaluate(d => [...document.querySelectorAll('.np-det')].indexOf(d)), 4, tag + ': the wrong note opened'); await on('b1', '.np-det[open] li:last-child', 0); await on('b0', '.np-unit h2', 2);
    await p.evaluate(() => document.getElementById('cpx-open').click());
    /* the small headings sit on the cells they name, and every line of the Index lands on its place */
    const steps = await p.evaluate(() => [...document.querySelectorAll('.np-step')].map(h => [h.id, h.nextElementSibling.id])); assert.ok(steps.length >= 3); steps.forEach(([a, b]) => assert.equal(a.replace('np-s', 'np-c'), b));
    const index = p.locator('#py-bar [data-b=index]'), rail = name === 'desktop'; assert.equal(await index.isVisible(), !rail, tag + ': Index button'); assert.equal(await p.locator('.np-rail').isVisible(), rail);
    const places = await p.evaluate(() => [...document.querySelectorAll('#np-ol a')].map(a => a.getAttribute('href')));
    for (const [i, to] of places.entries()) {
      if (rail) await p.locator('#np-ol a').nth(i).click(); else { await index.tap(); await p.locator('#py-bar .ix .row').nth(i).tap(); assert.equal(await p.locator('#py-bar .ix').isVisible(), false); }
      await p.waitForFunction(to => { const t = document.querySelector(to).getBoundingClientRect().top, h = document.getElementById('np-bar').getBoundingClientRect().bottom; return (t >= h - 1 && t < h + 40) || innerHeight + scrollY >= document.documentElement.scrollHeight - 2; }, to, { timeout: 5000 }).catch(async () => assert.fail(`${tag}: ${to} is not at the top: ` + JSON.stringify(await p.evaluate(to => [document.querySelector(to).getBoundingClientRect().top, document.getElementById('np-bar').getBoundingClientRect().bottom, scrollY], to))));
    }
    if (!rail) { await p.evaluate(() => document.querySelectorAll('#np-ol a')[0].click()); await index.tap(); assert.match(await p.locator('#py-bar .ix .here').innerText(), /^01/); assert.ok(await p.evaluate(() => [...document.getElementById('py-bar').shadowRoot.querySelectorAll('.ix .row')].every(r => r.getBoundingClientRect().height >= 44))); await p.locator('#py-bar [data-b=more]').tap(); assert.equal(await p.locator('#py-bar .ix').isVisible(), false); await p.keyboard.press('Escape'); assert.equal(await p.locator('#py-bar .sheet:visible').count(), 0); }
    /* a link straight to a small heading */
    const q = await p.context().newPage(); await q.goto(p.url().split('#')[0] + '#' + steps[1][0]); await q.waitForFunction(id => { const e = document.getElementById(id); return e && scrollY > 200 && e.getBoundingClientRect().top < 260 && e.getBoundingClientRect().top > 0; }, steps[1][0], { timeout: 8000 });
    assert.deepEqual(p.errors.filter(e => !/loadPyodide|pyodide/i.test(e)), []);
    console.log(`PASS ${tag}: no emoji, same text, highlights in place, ${places.length} places reached`); await old.context().close(); await p.context().close();
  }
  /* the practice notebooks: no emoji, same text, same quiz questions */
  const LOGS = [...fs.readdirSync(path.join(ROOT, 'Coding/Python/practice')).filter(f => f.endsWith('.html') && f !== 'set.html').map(f => 'practice/' + f), 'libraries/pandas_practice.html']; assert.equal(LOGS.length, 9);
  async function log(f) {
    const [old, p] = await Promise.all([open(devices['Pixel 7'], f, true), open(devices['Pixel 7'], f)]); assert.ok(await p.evaluate(() => document.body.classList.contains('np-clean')), f + ': not in the quiet look');
    assert.equal(await raw(p), await raw(old), f + ': the text underneath changed');
    assert.doesNotMatch(await p.evaluate(() => { document.getElementById('np-cells').querySelectorAll('.np-cell').forEach(e => e.remove()); return document.getElementById('np-cells').innerText; }), EMOJI, f + ': emoji on screen');   // emojis inside his own code stay
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), f + ': page is too wide'); assert.deepEqual(p.errors.filter(e => !/loadPyodide|pyodide/i.test(e)), []);
    console.log('PASS ' + f + ': no emoji, same text'); await old.context().close(); await p.context().close();
  }
  for (let i = 0; i < LOGS.length; i += 3) await Promise.all(LOGS.slice(i, i + 3).map(log));
  /* the lessons, and the quiz window over one: emojis hidden, the words in the page as written */
  const LESSONS = fs.readdirSync(path.join(ROOT, 'Coding/Python/lessons')).filter(f => /^Py_Lesson_.*html$/.test(f)), PIC = /[\u{1F000}-\u{1FAFF}\u2728]/u; assert.equal(LESSONS.length, 48);
  await Promise.all([0, 1, 2, 3].map(async w => {
    const c = await browser.newContext({ ...devices['Pixel 7'], serviceWorkers: 'block', reducedMotion: 'reduce' }); await c.route(u => !u.href.startsWith(ORIGIN), r => r.abort()); const p = await c.newPage();
    for (const f of LESSONS.filter((_, i) => i % 4 === w)) {
      await p.goto(ORIGIN + '/Coding/Python/lessons/' + f); await p.waitForSelector('.lr-ui .lr-g');
      const r = await p.evaluate(async () => {
        const d = new DOMParser().parseFromString(await (await fetch(location.href)).text(), 'text/html'), get = (x, s) => [...x.querySelectorAll(s)].map(e => e.textContent.replace(/\s+/g, ' '));
        const S = '.src-tag,.mistake,#eol-check'; return { same: JSON.stringify(get(d, S)) === JSON.stringify(get(document, S)), marks: [...document.querySelectorAll('.mistake-icon')].every(e => getComputedStyle(e).fontSize === '0px' && /!/.test(getComputedStyle(e, '::before').content)),
          seen: (document.querySelectorAll('.mistake-icon').forEach(e => { e.style.display = 'none'; }), document.body.innerText) };   // the mark itself is checked above
      });
      assert.ok(r.same, f + ': the text changed'); assert.ok(r.marks, f + ': mistake marks'); assert.doesNotMatch(r.seen, PIC, f + ': emoji on screen');
    }
    if (w === 0) { await p.waitForFunction(() => window.CPQuiz); await p.evaluate(() => CPQuiz.open()); await p.locator('#cpq-card').waitFor(); assert.doesNotMatch(await p.locator('#cpq-card').innerText(), PIC, 'quiz window');
      await p.evaluate(() => { CPQuiz.close(); const b = document.getElementById('eol-check'); b.textContent = '🧠 Take it again'; }); await p.waitForTimeout(50); assert.equal(await p.locator('#eol-check').innerText(), 'Take it again'); }
    await c.close();
  }));
  console.log('PASS 48 lessons and the quiz window: no emoji, same text');
  for (const f of BOOKS) await Promise.all([book('phone', devices['Pixel 7'], f), book('desktop', { viewport: { width: 1280, height: 900 } }, f)]);
  for (const f of PAGES) await Promise.all([check('phone', devices['Pixel 7'], f), check('desktop', { viewport: { width: 1280, height: 900 } }, f)]);
  await browser.close(); server.close();
})().catch(e => { console.error(e); process.exit(1); });
