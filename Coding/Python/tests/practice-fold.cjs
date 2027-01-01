/* Practice cards: one line per problem, opened by a tap; bookmarks and highlights inside folded problems still work.
   Run: node Coding/Python/tests/practice-fold.cjs   (QC_SHOTS=dir saves screenshots) */
const { chromium, devices } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert/strict');
const ROOT = path.resolve(__dirname, '../../..'), SET = 'self_practice_beginner', URL_ = '/Coding/Python/practice/set.html?s=' + SET, KEY = 'commonplace_practice_set_' + SET;
global.window = {}; require(path.join(ROOT, 'Coding/Python/practice/data', SET + '.js')); const PROBS = window.PRACTICE_SETS[SET].problems;
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : b); }); });

/* the copy of the Beginner set is off the shelf and out of the counts; its page and data stay */
{
  const COPY = 'self_practice_beginner_from_aistudy', DIR = path.join(ROOT, 'Coding/Python'); global.localStorage = { getItem: () => null };
  require(path.join(DIR, 'practice/data/index.js')); require(path.join(DIR, 'js/practice-shelf.js')); const shelf = window.PRACTICE_SHELF, sets = window.PRACTICE_SET_INDEX;
  assert.ok(sets.some(x => x.set === COPY) && fs.existsSync(path.join(DIR, 'practice', COPY + '.html')));
  assert.ok(!JSON.stringify(shelf.items()).includes(COPY)); assert.ok(shelf.items().some(i => i.href.endsWith('=' + SET)));
  assert.equal(shelf.totals().problems, sets.filter(x => x.set !== COPY).reduce((n, x) => n + x.problems.length, 0)); assert.ok(!fs.readFileSync(path.join(DIR, 'js/shelf-data.js'), 'utf8').includes(COPY));
}

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port, browser = await chromium.launch({ headless: true });
  async function run(name, device) {
    const c = await browser.newContext({ ...device, serviceWorkers: 'block' }), phone = !!device.isMobile, press = l => (phone ? l.tap() : l.click());
    await c.route(u => !u.href.startsWith('http://127.0.0.1') || /pyodide/.test(u.href), r => r.abort());
    const errors = [], open_ = async (hash, before) => { const p = await c.newPage(); p.on('pageerror', e => errors.push(e.message)); if (before) await p.addInitScript(before.fn, before.arg); await p.goto(BASE + URL_ + (hash || '')); await p.waitForFunction(() => window.__cpx && document.querySelector('.ps-card') && document.getElementById('cpx-layer')); await p.waitForTimeout(500); return p; };
    const opened = p => p.evaluate(() => [...document.querySelectorAll('.ps-card.open')].map(e => e.id.slice(2)));
    const inView = (p, sel) => p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return r.top > 40 && r.top < innerHeight - 80; }, sel);
    const card = (p, id) => p.locator('#p-' + id);

    /* first visit: short, with the first unsolved problem open and on screen */
    let p = await open_();
    const first = await p.evaluate(() => document.querySelector('.ps-card:not([data-state=solved])').id.slice(2));
    assert.deepEqual(await opened(p), [first]); assert.ok(await inView(p, '#p-' + first), 'the first unsolved problem is on screen');
    const size = () => p.evaluate(() => document.documentElement.scrollHeight / innerHeight), short = await size();
    const folded = await p.evaluate(() => Math.max(...[...document.querySelectorAll('.ps-card:not(.open)')].map(e => e.offsetHeight)));
    if (process.env.QC_SHOTS) await p.screenshot({ path: path.join(process.env.QC_SHOTS, `fold-${name}.png`) });
    await p.locator('#ps-all').evaluate(b => b.click()); assert.equal((await opened(p)).length, PROBS.length); const long = await size();
    assert.ok(short * 3 < long, `${short} screens, was ${long}`); assert.equal(await p.locator('#ps-all').innerText(), 'Fold all'); await p.locator('#ps-all').evaluate(b => b.click()); assert.deepEqual(await opened(p), []);

    /* tap a line: opens, the editor is drawn and keeps what is typed; tap again: folds */
    const a = PROBS[3].id, b = PROBS[PROBS.length - 2].id, tog = card(p, a).locator('.ps-tog');
    await card(p, a).scrollIntoViewIfNeeded(); await press(card(p, a).locator('h3')); assert.deepEqual(await opened(p), [a]); assert.equal(await tog.getAttribute('aria-expanded'), 'true');
    await p.evaluate(id => { const m = document.querySelector('#p-' + id + ' .CodeMirror').CodeMirror; m.setValue('x = 41\nprint(x)'); }, a);
    assert.ok(await p.evaluate(id => document.querySelector('#p-' + id + ' .CodeMirror-line').getBoundingClientRect().height, a) > 10);
    await tog.focus(); await p.keyboard.press('Enter'); assert.deepEqual(await opened(p), [], 'the keyboard folds it'); await press(tog); assert.deepEqual(await opened(p), [a]);
    assert.match(await p.evaluate(id => document.querySelector('#p-' + id + ' .CodeMirror').CodeMirror.getValue(), a), /x = 41/);
    /* the list opens the problem it jumps to; Reload keeps what was open */
    if (phone) await p.locator('#np-sel').selectOption(b); else await p.locator(`#np-ol a[href="#p-${b}"]`).click();
    assert.deepEqual((await opened(p)).sort(), [a, b].sort()); assert.ok(await inView(p, '#p-' + b));
    await p.reload(); await p.waitForFunction(() => document.querySelector('.ps-card.open')); assert.deepEqual((await opened(p)).sort(), [a, b].sort(), 'reload');
    /* marking still works, and a line shows the new state while folded */
    await card(p, a).evaluate(e => { const m = [...e.querySelectorAll('.ps-acts button')].find(x => /Still failing|Save to bank/.test(x.textContent)); m.click(); });
    assert.equal(await card(p, a).getAttribute('data-state'), 'failed'); await p.close();

    /* a link from the Mistakes tab opens its problem, even when a filter hides it */
    p = await open_('#p-' + b, { fn: k => localStorage.setItem(k, 'banked'), arg: KEY + '_filter' });
    assert.deepEqual(await opened(p), [b]); assert.ok(await inView(p, '#p-' + b)); await p.evaluate(k => localStorage.removeItem(k), KEY + '_filter'); await p.close();

    /* a highlight and a bookmark saved on the old, unfolded page: found inside folded problems, and drawn on their text */
    const target = PROBS.slice(20).find(x => /[a-z ,]{40}/.test(x.statement || '')), text = target.statement.match(/[a-z ,]{40}/)[0].trim();
    p = await open_(); await p.evaluate(t => {
      const m = { text: t, occ: 0, ts: 1, title: 'x' }, page = decodeURIComponent(location.pathname);
      localStorage.setItem('cpx.marks', JSON.stringify({ [page]: [{ ...m, id: 'm1', kind: 'highlight', note: '' }] }));
      localStorage.setItem('cpx.resume', JSON.stringify({ [page]: [{ ...m, id: 'r1', color: 'green', label: '' }] }));
    }, text); await p.close();
    p = await open_('#cpx-resume=r1'); await p.waitForTimeout(1500);
    assert.ok((await opened(p)).includes(target.id), 'the bookmark opens its problem');
    const onText = () => p.evaluate(([id, t]) => { const w = document.createTreeWalker(document.getElementById('b-' + id), 4); let n; while ((n = w.nextNode())) { const i = n.nodeValue.indexOf(t.slice(0, 12)); if (i >= 0) { const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + 5); const x = r.getBoundingClientRect(); return [...document.querySelectorAll('[data-cpx-of=m1]')].map(e => Math.round(Math.abs(e.getBoundingClientRect().top - x.top)))[0] + '|' + (x.top > 0 && x.top < innerHeight); } } }, [target.id, text]);
    assert.match(await onText(), /^[0-4]\|true$/, 'drawn on its text, on screen');
    await p.evaluate(() => document.querySelector('.ps-tog').click()); await p.waitForTimeout(600); assert.match(await onText(), /^[0-4]\|/, 'still on its text after a card above opened');
    await card(p, target.id).locator('.ps-tog').evaluate(e => e.click()); await p.waitForTimeout(500); assert.equal(await p.locator('[data-cpx-of=m1]').count(), 0, 'nothing is drawn for a folded problem');
    await p.evaluate(() => document.getElementById('cpx-open').click()); await p.locator('[data-goto=m1]').evaluate(e => e.click()); await p.waitForTimeout(900);
    assert.ok((await opened(p)).includes(target.id), 'the highlight list opens it'); assert.equal(await p.locator('[data-cpx-of=m1]').count() > 0, true);
    assert.equal(await p.evaluate(k => Object.values(JSON.parse(localStorage.getItem(k)))[0].length, 'cpx.marks'), 1); assert.deepEqual(errors.filter(e => !/loadPyodide/.test(e)), []);
    await c.close(); console.log(`PASS ${name}: ${short.toFixed(1)} screens (all open: ${long.toFixed(1)}), folded line up to ${folded}px`);
  }
  await Promise.all([run('phone', devices['Pixel 7']), run('desktop', { viewport: { width: 1200, height: 850 } })]);
  await browser.close(); server.close(); console.log('ALL PASSED');
})().catch(e => { console.error(e); process.exit(1); });
