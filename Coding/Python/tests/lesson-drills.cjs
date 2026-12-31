/* Lesson drills: the explanation stays after an answer, "Bank it" reaches the Mistake Bank, and the
   counter, the lock on drill 2 and Next still follow. Run: node Coding/Python/tests/lesson-drills.cjs */
const { chromium, devices } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert/strict');
const ROOT = path.resolve(__dirname, '../../..'), LESSON = '8_2';
global.window = {}; require(path.join(ROOT, 'Coding/Python/lib/drills', LESSON + '.js')); const DATA = window.LESSON_DRILL_DATA;
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const server = http.createServer((q, r) => fs.readFile(path.join(ROOT, decodeURIComponent(q.url.split('?')[0])), (e, b) => {
  r.writeHead(e ? 404 : 200, { 'content-type': TYPE[path.extname(q.url.split('?')[0])] || 'application/octet-stream' }); r.end(e ? '' : b);
}));

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port + '/Coding/Python/', browser = await chromium.launch({ headless: true });
  async function run(name, device) {
    const c = await browser.newContext({ ...device, serviceWorkers: 'block' }); await c.route(u => !u.href.startsWith('http://127.0.0.1'), r => r.abort());
    const p = await c.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
    await p.goto(BASE + `lessons/Py_Lesson_${LESSON}.html`);
    const h1 = p.locator('#lsd-h1'), h2 = p.locator('#lsd-h2'), next = p.locator('.lsd [data-a=next]');
    await h1.locator('.fd-chip').first().waitFor();
    const pick = async t => { await h1.locator('.fd-chip').filter({ hasText: t }).filter({ visible: true }).evaluateAll((b, t) => b.find(x => x.dataset.t === t).click(), t); await h1.locator('[data-a=check]').click(); };
    const intro = n => p.locator('.lsd-intro', { hasText: `${n} of ${DATA.length} done` }).waitFor({ timeout: 3000 });
    const text = html => p.evaluate(h => { const d = document.createElement('div'); d.innerHTML = h; return d.textContent; }, html);

    assert.equal(await h2.locator('.fd-opt').count(), 0, 'drill 2 starts locked'); assert.ok(await next.isDisabled());
    const d = DATA[0];
    await pick(d.d1.blanks[0].lures[0]);
    assert.ok((await h1.locator('.fd-v.no').innerText()).includes(await text(d.d1.why)), 'wrong answer: explanation stays');
    await h1.locator('[data-a=bank]').click(); assert.match(await h1.innerText(), /Banked/i);
    assert.equal(await h2.locator('.fd-opt').count(), d.d2.options.length, 'drill 2 opens');
    await h1.locator('[data-a=retry]').click(); await pick(d.d1.blanks[0].a);
    assert.equal(await h1.locator('.fd-v.ok').count(), 1, 'right answer: explanation stays');

    const y = await p.evaluate(() => (document.querySelector('#lsd-h2').scrollIntoView({ block: 'center', behavior: 'instant' }), scrollY));
    await h2.locator('.fd-opt').nth(d.d2.answer ? 0 : 1).click();
    assert.ok((await h2.locator('.fd-v.no').innerText()).includes(await text(d.d2.why)));
    assert.equal(await h1.locator('.fd-v.ok').count(), 1, 'drill 1 keeps its explanation too'); assert.ok(Math.abs(await p.evaluate(() => scrollY) - y) < 60, 'the page does not jump');
    await h2.locator('[data-a=bank]').click(); await h2.locator('[data-a=retry]').click(); await h2.locator('.fd-opt').nth(d.d2.answer).click();
    assert.equal(await h2.locator('.fd-v.ok').count(), 1); await intro(1); assert.ok(await next.isEnabled());
    const bank = await p.evaluate(() => JSON.parse(localStorage.getItem('lsd:bank'))); assert.deepEqual(bank.map(b => b.why), [d.d1.why, d.d2.why]);

    await next.click(); assert.equal(await p.locator('.lsd .fd-v').count(), 0, 'the next idea starts clean');
    await pick(DATA[1].d1.blanks[0].a); await p.locator('.lsd [data-a=skip]').click();
    assert.equal(await h1.locator('.fd-v.ok').count(), 1, 'Skip ahead keeps the explanation'); assert.equal(await p.locator('.lsd [data-a=skip]').count(), 0);
    for (let n = 1; n < DATA.length; n++) {
      await p.locator(`.lsd [data-go="${n}"]`).click(); await pick(DATA[n].d1.blanks[0].a); await h2.locator('.fd-opt').nth(DATA[n].d2.answer).click(); await intro(n + 1);
    }
    assert.equal(await p.locator('.lsd-done').count(), 1); assert.equal(await h2.locator('.fd-v.ok').count(), 1);
    if (process.env.QC_SHOTS) await p.locator('.lsd').screenshot({ path: path.join(process.env.QC_SHOTS, 'drills-' + name + '.png') });

    await p.reload(); await h1.locator('.fd-chip').first().waitFor(); await intro(DATA.length); assert.deepEqual(errors, []);
    await c.close(); console.log(`PASS ${name}: explanations stay, Bank it saves, progress and locks follow`);
  }
  await Promise.all([run('phone', devices['Pixel 7']), run('desktop', { viewport: { width: 1200, height: 900 } })]);
  await browser.close(); server.close();
})().catch(e => { console.error(e); process.exit(1); });
