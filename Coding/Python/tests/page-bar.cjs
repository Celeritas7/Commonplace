/* The bar on the Python pages outside the lessons: no loose floating buttons, and every button still does its job.
   Run: node Coding/Python/tests/page-bar.cjs   (QC_SHOTS=dir saves screenshots) */
const { chromium, devices } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert/strict');
const ROOT = path.resolve(__dirname, '../../..'), DIR = path.join(ROOT, 'Coding/Python');
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : b); }); });
const OLD = '#cpx-fab,.cpb-pill,#cpq-pill,#cpa-pill,#cpa-hbtn';

/* every page that loads the theme and the shared study scripts has the bar */
const PAGES = ['', 'fundamentals', 'libraries', 'practice', 'my_scripts'].flatMap(d => fs.readdirSync(path.join(DIR, d)).filter(f => f.endsWith('.html')).map(f => path.posix.join(d, f)))
  .filter(f => { const s = fs.readFileSync(path.join(DIR, f), 'utf8'); return s.includes('theme.js') && /(progress-backup|extras)\.js"/.test(s); });
for (const f of PAGES) assert.match(fs.readFileSync(path.join(DIR, f), 'utf8'), /lib\/page-bar\.js" defer/, f + ' has no page-bar.js');

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port + '/Coding/Python/', browser = await chromium.launch({ headless: true });
  async function run(name, device, url, quiz) {
    const phone = !!device.isMobile, c = await browser.newContext({ ...device, serviceWorkers: 'block', acceptDownloads: true });
    await c.route(u => !u.href.startsWith('http://127.0.0.1'), r => r.abort());
    const p = await c.newPage(), errors = [], tag = name + ' ' + url; p.on('pageerror', e => errors.push(e.message));
    await p.goto(BASE + url); await p.waitForFunction(() => window.__cpx && document.getElementById('cpx-fab') && document.getElementById('cpa-strip') && (document.querySelector('.cpb-pill') || /my_scripts/.test(location.href)), null, { timeout: 20000 }).catch(e => { if (!/my_scripts/.test(url)) throw e; });
    const bar = p.locator('#py-bar'), btn = k => bar.locator(`[data-b=${k}]`), row = k => bar.locator(`[data-a=${k}]`), press = l => (phone ? l.tap() : l.click());
    await btn('saved').waitFor(); await p.waitForTimeout(300);
    assert.equal(await p.evaluate(s => [...document.querySelectorAll(s)].filter(e => e.getClientRects().length).length, OLD), 0, tag + ': a loose button is showing');
    assert.equal(await btn('quiz').isVisible(), quiz, tag + ': quiz button');
    const small = await p.evaluate(() => [...document.getElementById('py-bar').shadowRoot.querySelectorAll('.bar button')].filter(b => b.getClientRects().length).map(b => { const r = b.getBoundingClientRect(), l = b.querySelector('.l'); return r.height >= 44 && r.width >= 44 && l.scrollWidth <= r.width && r.left >= 0 && r.right <= innerWidth ? 0 : b.textContent; }).filter(Boolean));
    assert.deepEqual(small, [], tag + ': button too small or cut off');
    assert.ok(!(await p.evaluate(() => document.body.innerText)).includes('All saved pages and marks'), tag + ': the bar adds text to the page');

    /* theme */
    const theme = () => p.evaluate(() => document.documentElement.dataset.theme + '/' + localStorage.getItem('cp-py-theme'));
    await press(btn('theme')); assert.equal(await theme(), 'dark/dark'); assert.match(await btn('theme').innerText(), /Dark/);
    if (process.env.QC_SHOTS) await p.screenshot({ path: path.join(process.env.QC_SHOTS, `bar-${name}-${url.replace(/\W+/g, '_')}.png`) });
    if (/index.html/.test(url)) { await p.waitForTimeout(700); assert.ok(await p.evaluate(() => [...document.querySelectorAll('button,.today *')].filter(e => e.getClientRects().length).every(e => { const m = getComputedStyle(e).backgroundColor.match(/[\d.]+/g).map(Number); return m[3] === 0 || m[0] + m[1] + m[2] < 640; })), tag + ': still light after switching to dark'); }
    /* the bookmark list opens, clear of the bar, and the same button closes it */
    const menu = p.locator('#cpx-rsmenu'); await press(btn('saved')); await menu.waitFor();
    const [m, b] = [await menu.boundingBox(), await bar.boundingBox()]; assert.ok(m.y + m.height <= b.y, tag + ': the list is under the bar');
    await press(btn('saved')); await p.waitForTimeout(80); assert.equal(await menu.count(), 0, tag + ': second press closes the list');
    /* More: star, the saved panel, and a real export */
    await press(btn('more')); await press(row('star')); await p.waitForFunction(() => document.querySelector('#cpx-bm').classList.contains('cpx-on')); await p.waitForFunction(() => /Remove/.test(document.getElementById('py-bar').shadowRoot.querySelector('[data-a=star]').textContent));
    await press(row('all')); await p.locator('#cpx-panel').waitFor(); assert.equal(await row('all').isVisible(), false); await p.evaluate(() => document.querySelector('#cpx-open').click());
    if (await p.locator('.cpb-pill').count()) { await press(btn('more')); const [d] = await Promise.all([p.waitForEvent('download'), press(row('ex'))]); assert.match(d.suggestedFilename(), /json$/); }
    if (await btn('scroll').isVisible()) {
      await press(btn('scroll')); const strip = p.locator('#cpa-strip.show'); await strip.waitFor(); await p.waitForTimeout(100); assert.match(await btn('scroll').innerText(), /Stop/);
      const s = await strip.boundingBox(), h = await bar.boundingBox(); assert.ok(s.y + s.height <= h.y + 1, tag + ': the speed strip is under the bar'); await press(btn('scroll')); await p.waitForTimeout(100); assert.match(await btn('scroll').innerText(), /Scroll/);
      await p.evaluate(() => { const x = document.getElementById('cpa-card'); if (x) x.remove(); });
    }
    if (quiz) { await press(btn('quiz')); await p.locator('#cpq-card').waitFor(); await p.evaluate(() => CPQuiz.close()); }
    /* the last line of the page can be read above the bar */
    const last = await p.evaluate(() => { scrollTo({ top: 1e7, behavior: 'instant' }); const g = document.getElementById('py-bar-gap').getBoundingClientRect(), h = document.getElementById('py-bar').getBoundingClientRect(); return h.top - g.top; });
    assert.ok(last >= -1, `${tag}: the end of the page is covered (${last})`);
    if (process.env.QC_SHOTS) await p.screenshot({ path: path.join(process.env.QC_SHOTS, `bar-${name}-${url.replace(/\W+/g, '_')}-end.png`) });
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, tag + ': sideways scroll'); assert.deepEqual(errors, [], tag);
    await c.close(); console.log('PASS ' + tag);
  }
  const phone = devices['Pixel 7'], desk = { viewport: { width: 1200, height: 850 } }, small = { ...phone, viewport: { width: 360, height: 640 } };
  const jobs = [['phone', phone, 'index.html', false], ['phone', phone, 'practice/set.html?s=self_practice_beginner', true], ['small', small, 'fundamentals/02_for_loops.html', true], ['phone', phone, 'my_scripts/index.html', false],
    ['desktop', desk, 'index.html', false], ['desktop', desk, 'practice/set.html?s=self_practice_beginner', true], ['desktop', desk, 'libraries/pandas.html', true]];
  await Promise.all([0, 1, 2].map(async () => { while (jobs.length) await run(...jobs.shift()); }));
  await browser.close(); server.close(); console.log(`ALL PASSED (${PAGES.length} pages have the bar)`);
})().catch(e => { console.error(e); process.exit(1); });
