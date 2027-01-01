/* The quiz asks missed and new questions before the ones you had right (localStorage cpq:seen), in a lesson check and in the
   page quiz. Run: node tests/quiz-order.cjs */
const { chromium, devices } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert/strict');
const ROOT = path.resolve(__dirname, '..'), TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : b); }); });
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const ORIGIN = 'http://127.0.0.1:' + server.address().port, browser = await chromium.launch({ headless: true });
  const open = async (url, n) => {
    const c = await browser.newContext({ ...devices['Pixel 7'], serviceWorkers: 'block', reducedMotion: 'reduce' }); await c.route(u => !u.href.startsWith(ORIGIN), r => r.abort());
    await c.addInitScript(n => { window.CP_QUIZ_BANK = Array.from({ length: n }, (_, i) => ({ type: 'mcq', ask: 'Question ' + i + '.', options: ['yes ' + i, 'no a', 'no b', 'no c'], answer: 0, html: false, why: 'x', sec: 1 })); }, n);
    const p = await c.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message)); await p.goto(ORIGIN + url); await p.waitForFunction(() => window.CPQuiz); return p;
  };
  /* answers a whole quiz; returns what was asked, and which were marked as missed before */
  const play = async (p, count, wrong) => {
    const asked = [], again = [];
    for (let i = 0; i < count; i++) {
      const n = +(await p.locator('.cpq-ask').innerText()).match(/\d+/)[0]; asked.push(n); if (await p.locator('.cpq-was').count()) again.push(n);
      await p.locator('#cpq-card').getByText(wrong.includes(n) || wrong === 'all' ? 'no a' : 'yes ' + n, { exact: true }).click(); await p.locator('#cpq-card [data-a=next]').click();
    }
    return { asked, again };
  };
  const has = (a, b) => b.every(x => a.includes(x));

  /* lesson check: 5 of 12 */
  const p = await open('/Coding/Python/lessons/Py_Lesson_4_1.html', 12);
  await p.evaluate(() => CPQuiz.check({ count: 5, pass: 4, onDone: () => {} })); await p.locator('.cpq-ask').waitFor();
  const first = +(await p.locator('.cpq-ask').innerText()).match(/\d+/)[0], one = await play(p, 5, [first]);
  assert.equal(new Set(one.asked).size, 5); assert.deepEqual(one.again, []);
  assert.match(await p.locator('.cpq-known').innerText(), /4 of the 12/); assert.equal(await p.locator('#cpq-card [data-a=again]').innerText(), 'More questions');
  await p.locator('#cpq-card [data-a=again]').click(); const two = await play(p, 5, []);
  assert.deepEqual(two.again, [first], 'the missed one comes back, and says so'); assert.equal(two.asked.filter(n => one.asked.includes(n)).length, 1, 'the other four are new');
  assert.match(await p.locator('.cpq-known').innerText(), /9 of the 12/);
  const all = new Set([...one.asked, ...two.asked]), rest = [...Array(12).keys()].filter(n => !all.has(n));
  /* kept after a reload; the first right answers are asked again before the later ones */
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('cpq:seen')), k = Object.keys(s)[0]; Object.values(s[k]).forEach((v, i) => { v[1] -= 1000 - i; }); localStorage.setItem('cpq:seen', JSON.stringify(s)); });
  await p.goto('about:blank'); await p.goto(ORIGIN + '/Coding/Python/lessons/Py_Lesson_4_1.html'); await p.waitForFunction(() => window.CPQuiz);
  await p.locator('#eol-check').click(); await p.locator('.cpq-ask').waitFor(); const three = await play(p, 5, []);
  assert.ok(has(three.asked, rest), 'all new ones are asked before any right one'); assert.match(await p.locator('.cpq-known').innerText(), /all 12/); assert.equal(await p.locator('#cpq-card [data-a=again]').innerText(), 'Try again');
  /* many misses: at most 3 of the 5, so new ones keep coming */
  await p.evaluate(() => localStorage.removeItem('cpq:seen')); await p.locator('#cpq-card [data-a=again]').click(); await play(p, 5, 'all');
  await p.locator('#cpq-card [data-a=again]').click(); const mix = await play(p, 5, []); assert.equal(mix.again.length, 3);
  /* a question that is gone is forgotten */
  await p.evaluate(() => { CP_QUIZ_BANK.length = 6; }); await p.locator('#cpq-card [data-a=again]').click(); await play(p, 5, []);
  assert.ok(await p.evaluate(() => Object.keys(Object.values(JSON.parse(localStorage.getItem('cpq:seen')))[0]).length <= 6));
  assert.deepEqual(p.errors, []); await p.context().close(); console.log('PASS lesson check: missed and new questions first');

  /* the page quiz, with its start screen */
  const q = await open('/Coding/Python/fundamentals/03_while_loops.html', 10);
  await q.evaluate(() => { localStorage.setItem('cpq:prefs', JSON.stringify({ types: ['mcq'], count: 5, stress: false })); }); await q.reload(); await q.waitForFunction(() => window.CPQuiz);
  await q.evaluate(() => CPQuiz.open()); await q.locator('#cpq-card [data-a=start]').click(); const a = await play(q, 5, []);
  await q.locator('#cpq-card [data-a=again]').click(); const b = await play(q, 5, []); assert.equal(new Set([...a.asked, ...b.asked]).size, 10, 'the second quiz has the other five');
  assert.deepEqual(q.errors, []); await q.context().close(); console.log('PASS page quiz: new questions first');
  await browser.close(); server.close();
})().catch(e => { console.error(e); process.exit(1); });
