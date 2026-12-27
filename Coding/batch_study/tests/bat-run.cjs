/* The Run box in the eight Module 01 walkthrough steps, in a real browser, wide and phone size. SHOTS=<folder> saves pictures. */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), http = require('http'), assert = require('assert/strict');
const root = path.resolve(__dirname, '../../..'), PAGE = '/Coding/batch_study/The Modules/Module 01 · Foundations - Folders.dc.html';
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.json': 'application/json' };
const server = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.writeHead(404).end(); r.setHeader('Content-Type', TYPE[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(r); });
const want = {   // what the window ends up showing when everything asked is answered with the first button
  1: [], 2: ['', 'C:\\>ECHO HELLO WORLD!! ', 'HELLO WORLD!!', '', 'C:\\>REM This is a comment - totally ignored '],
  4: ['', 'C:\\>COPY "path\\*.txt" destination ', 'path\\notes.txt', 'path\\todo.txt', '        2 file(s) copied.'],
  6: ['', 'C:\\Users\\VaishM\\Desktop>MOVE B CDE ', '        1 dir(s) moved.']
};
async function check(browser, name, opt) {
  const c = await browser.newContext(opt), p = await c.newPage(), errors = [];
  await c.route(/^https:/, (r) => r.abort()); p.on('pageerror', (e) => errors.push(e.message));
  const at = (n) => p.evaluate((n) => localStorage.setItem('commonplace_bat_m01_mark', JSON.stringify({ view: 'step', step: n })), n).then(() => p.reload());
  const B = (s) => p.locator('[data-open=step] ' + s), win = () => B('.win pre').evaluate((e) => e.textContent), lit = () => B('> div > pre').evaluate((e) => e.style.backgroundImage ? Math.round((parseFloat(e.style.backgroundPosition.split(' ')[1]) - parseFloat(getComputedStyle(e).paddingTop)) / parseFloat(getComputedStyle(e).lineHeight)) + 1 : 0);
  const files = () => B('.files li').allInnerTexts().then((l) => l.map((t) => t.replace(/\s+/g, ' ').trim()));
  const shot = (n) => process.env.SHOTS && p.locator('[data-explorer]').screenshot({ path: path.join(process.env.SHOTS, name + '-' + n + '.png') });
  await p.goto('http://127.0.0.1:' + server.address().port + encodeURI(PAGE)); await p.evaluate((k) => localStorage.setItem(k, '{"step1":"done"}'), 'commonplace_bat_m01');
  for (let n = 1; n <= 8; n++) {
    await at(n); await B('.run').waitFor();
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'step ' + n + ' is wider than the screen');
    for (const b of await B('.bar button').all()) assert.ok((await b.boundingBox()).height >= 44);
    if (n === 1) await shot('1-start');
    await B('.run').click(); let asked = 0;
    while ((await B('.run').innerText()) !== '▶ Again') { const a = B('.ask button').first(); if (await a.isVisible()) { if (!asked++) await shot(n + '-asks'); await a.click(); } await p.waitForTimeout(60); }
    if (want[n]) assert.deepEqual(await win(), want[n].length ? want[n].join('\n') : 'It printed nothing.');
    assert.equal(asked, { 3: 1, 5: 2 }[n] || 0); assert.equal(await lit(), 0); await shot(n + '-end');
    assert.match(await B('.say').innerText(), /last line/); assert.equal(await B('.run').evaluate((e) => e.scrollWidth > e.clientWidth), false);
    if (n === 4) assert.deepEqual(await B('.files .new').allInnerTexts().then((l) => l.map((t) => t.split(' ')[0])), ['notes.txt', 'todo.txt']);
    if (n === 5) assert.deepEqual(await files(), ['path\\', 'photo.jpg', 'sub\\', 'todo.txt gone']);
    if (n === 6) assert.deepEqual((await files()).slice(3), ['B\\ gone', 'notes.txt gone', 'CDE\\ new', 'notes.txt new']);
    if (n === 7) assert.deepEqual(await files(), ['filepath read-only']);
    if (n === 8) { assert.match(await win(), /MAYANK SHARMA/); assert.ok((await files()).includes('newname.txt new')); }
  }
  /* one command at a time, the lit line, and Back */
  await at(3); await B('.step').click(); assert.equal(await lit(), 1); await B('.step').click(); assert.equal(await lit(), 2); assert.match(await win(), /\nC:\\Users\\VaishM\\Desktop\\ac$/); await shot('3-step2');
  await B('.step').click(); assert.equal(await lit(), 3); assert.doesNotMatch(await win(), /VaishM/); await B('.back').click(); assert.equal(await lit(), 2); assert.match(await win(), /Desktop\\ac$/);
  await B('.reset').click(); assert.equal(await lit(), 0); assert.ok(await B('.back').isDisabled());
  /* Stop holds it, and NEXT gives a fresh box with no line lit */
  await B('.run').click(); await B('.run').click(); assert.equal(await B('.run').innerText(), '▶ Run'); await p.getByText('NEXT >').click(); assert.equal(await lit(), 0); assert.match(await B('.say').innerText(), /Run plays/); assert.equal((await files())[0], 'destination\\');
  /* nothing added to the page's own text, progress kept, MARK DONE still works */
  assert.equal(await p.evaluate(() => document.body.textContent.includes('Run plays the script')), false);
  await p.getByText('[ ] MARK DONE').click(); assert.deepEqual(await p.evaluate((k) => JSON.parse(localStorage.getItem(k)), 'commonplace_bat_m01'), { step1: 'done', step4: 'done' });
  assert.deepEqual(errors, []); await c.close(); console.log('PASS Run box, ' + name);
}
(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  try { await Promise.all([check(browser, 'wide', { viewport: { width: 1366, height: 900 } }), check(browser, 'phone', { viewport: { width: 390, height: 844 }, hasTouch: true })]); }
  finally { await browser.close(); server.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
