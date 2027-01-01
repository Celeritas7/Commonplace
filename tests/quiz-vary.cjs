/* Lesson checks with questions that change (window.CP_QUIZ_VARY, lessons/quiz/vary/*.js): three of five change, a version does not
   come back while there are others, every kind of question can be answered. Run: node tests/quiz-vary.cjs (all), or with PART=1/3 a third of the lessons */
const { chromium, devices } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert/strict');
const ROOT = path.resolve(__dirname, '..'), DIR = path.join(ROOT, 'Coding/Python/lessons/quiz/vary'), TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2' };
const [PART, PARTS] = (process.env.PART || '1/1').split('/').map(Number);
const LESSONS = fs.readdirSync(DIR).map(f => f.replace('.js', '')).filter((l, i) => i % PARTS === PART - 1);
/* the files themselves */
for (const l of LESSONS) {
  const w = {}; new Function('window', fs.readFileSync(path.join(DIR, l + '.js'), 'utf8'))(w);
  for (const p of w.CP_QUIZ_VARY) {
    assert.ok(p.v.length >= 10 && p.sec >= 1 && p.sec <= 8, l + ' ' + p.id);
    for (const v of p.v) {
      const q = { ...p, ...v }; assert.ok(q.ask && q.why, l + ' ' + p.id);
      if (q.type === 'mcq') assert.ok(new Set(q.options).size === q.options.length && q.options[q.answer] !== undefined, l + ' ' + p.id);
      else if (q.type === 'fill') assert.ok(q.text.includes('{{1}}') && q.blanks.length === 1, l + ' ' + p.id);
      else assert.ok(q.type === 'order' && new Set(q.lines).size === q.lines.length, l + ' ' + p.id);
    }
  }
}
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : b); }); });
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const ORIGIN = 'http://127.0.0.1:' + server.address().port, browser = await chromium.launch({ headless: true }), kinds = {};
  async function lesson(l, n) {
    const c = await browser.newContext({ ...devices['Pixel 7'], deviceScaleFactor: 1, serviceWorkers: 'block', reducedMotion: 'reduce' }); await c.route(u => !u.href.startsWith(ORIGIN), r => r.abort());
    await c.addInitScript(t => localStorage.setItem('cp-py-theme', t), n % 2 ? 'dark' : 'light');
    const p = await c.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message)); await p.goto(ORIGIN + '/Coding/Python/lessons/' + l + '.html'); await p.waitForFunction(() => window.CPQuiz && window.CP_QUIZ_VARY);
    const card = p.locator('#cpq-card'), had = new Set();
    const answer = async (right) => {
      const q = await p.evaluate(() => { const q = CPQuiz._debug.now(); return { type: q.type, options: q.options, vary: q._vary, v: q._v, answer: q.answer, blanks: q.blanks, pairs: q.pairs, lines: q.lines, code: q.codeText }; });
      kinds[q.type] = 1;
      if (q.type === 'mcq') assert.equal((await card.locator('.cpq-hint').innerText()).trim(), 'Keys 1–' + await card.locator('.cpq-opt').count(), l);
      if (q.type === 'mcq') await card.locator(`[data-o="${right ? q.answer : (q.answer + 1) % 4}"]`).click();
      else if (q.type === 'fill') { const b = card.locator('.cpq-in'); for (let i = 0; i < q.blanks.length; i++) await b.nth(i).fill(right ? (q.vary ? String(q.blanks[i].a || q.blanks[i]).replace(/'/g, '\u201d') : q.blanks[i].a) : 'zzz'); await card.locator('[data-a=check]').click(); }
      else if (q.type === 'order') {
        if (right) { await card.locator('[data-ln="1"]').click(); await card.locator('[data-ln="1"]').click(); await card.locator('[data-ln="0"]').click(); await card.locator('[data-a=check]').click(); assert.match(await card.locator('.cpq-hint').innerText(), /Tap every line/); for (let i = 1; i < q.lines.length; i++) await card.locator(`[data-ln="${i}"]`).click(); }
        else for (let i = q.lines.length; i--;) await card.locator(`[data-ln="${i}"]`).click();
        await card.locator('[data-a=check]').click();
      } else for (let i = 0; i < q.pairs.length; i++) { if (!right) { await card.locator('[data-a=skip]').click(); break; } await card.locator(`[data-l="${i}"]`).click(); await card.locator(`[data-r="${i}"]`).click(); }
      assert.equal(await card.locator('.cpq-why.cpq-ok').count(), right ? 1 : 0, l + ' ' + JSON.stringify(q));
      if (q.type === 'mcq' && q.vary && !right) assert.ok((await card.locator('.cpq-why').innerText()).replace(/\s+/g, '').includes(q.options[q.answer].replace(/\s+/g, '')), l + ' ' + q.vary + ': the right answer is shown');
      assert.ok(await p.evaluate(() => { const c = document.getElementById('cpq-card'); return c.scrollWidth <= c.clientWidth + 1; }), l + ' ' + q.vary + ': too wide');
      await card.locator('[data-a=next]').click(); return q;
    };
    await p.locator('#eol-check').click(); await card.locator('.cpq-ask').waitFor();
    for (let round = 0; round < 5; round++) {
      let moving = 0;
      for (let i = 0; i < 5; i++) { const q = await answer(true); if (q.vary) { moving++; const k = q.vary + '/' + q.v; assert.ok(!had.has(k), l + ': the same version twice: ' + k); had.add(k); } }
      assert.equal(moving, 3, l); if (round < 4) await card.locator('[data-a=again]').click();
    }
    assert.match(await card.locator('.cpq-known').innerText(), /of them change every time/);
    /* a miss: another version of it comes back, and the results show its code */
    await card.locator('[data-a=again]').click(); const bad = []; for (let i = 0; i < 5; i++) bad.push(await answer(false));
    const withCode = bad.filter(q => q.vary && q.code).length; assert.equal(await card.locator('.cpq-miss .cpq-code').count(), withCode, l + ': code in the results');
    if (process.env.QC_SHOTS && n < 2) await p.screenshot({ path: path.join(process.env.QC_SHOTS, `vary-miss-${n}.png`) });
    await card.locator('[data-a=again]').click(); const back = []; for (let i = 0; i < 5; i++) back.push(await answer(true));
    for (const q of back.filter(q => q.vary && bad.some(b => b.vary === q.vary))) assert.notEqual(q.v, bad.find(b => b.vary === q.vary).v, 'another version after a miss');
    assert.ok(back.some(q => q.vary && bad.some(b => b.vary === q.vary)), l + ': a missed pattern comes back');
    assert.deepEqual(errors, []); await c.close();
  }
  const queue = LESSONS.map((l, n) => [l, n]); await Promise.all(Array.from({ length: 6 }, async () => { for (let x; (x = queue.shift());) await lesson(...x); }));
  assert.deepEqual(Object.keys(kinds).sort(), ['fill', 'match', 'mcq', 'order']);
  await browser.close(); server.close(); console.log(`PASS ${LESSONS.length} lessons: questions change, and every kind works`);
})().catch(e => { console.error(e); process.exit(1); });
