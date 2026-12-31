/* Notebooks with the quiet look (cfg.clean): no emoji on screen, example outputs folded, and the text underneath
   exactly as before, so old highlights still land on their words. Run: node Coding/Python/tests/notebook-clean.cjs */
const { chromium, devices } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert/strict');
const ROOT = path.resolve(__dirname, '../../..'), DIR = path.join(ROOT, 'Coding/Python/fundamentals');
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
/* ?old serves the same page with the quiet look switched off */
const server = http.createServer((q, r) => { const [u, s] = q.url.split('?'), f = path.join(ROOT, decodeURIComponent(u)); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : s === 'old' ? b.toString().replace(' "clean": true,\n', '') : b); }); });
const PAGES = fs.readdirSync(DIR).filter(f => f.endsWith('.html') && /"clean": true/.test(fs.readFileSync(path.join(DIR, f), 'utf8')));
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{20E3}]/u;

(async () => {
  assert.equal(PAGES.length, 7, 'the seven topic notebooks have the quiet look');
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const ORIGIN = 'http://127.0.0.1:' + server.address().port, browser = await chromium.launch({ headless: true });
  const open = async (device, f, old, marks) => {
    const c = await browser.newContext({ ...device, serviceWorkers: 'block', reducedMotion: 'reduce' }); await c.route(u => !u.href.startsWith(ORIGIN), r => r.abort());
    const url = '/Coding/Python/fundamentals/' + f;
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
  for (const f of PAGES) await Promise.all([check('phone', devices['Pixel 7'], f), check('desktop', { viewport: { width: 1280, height: 900 } }, f)]);
  await browser.close(); server.close();
})().catch(e => { console.error(e); process.exit(1); });
