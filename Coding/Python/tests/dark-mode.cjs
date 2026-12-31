/* Dark mode: the Drills box and the practice cards must follow the theme.
   Fails on text under 4:1 contrast, and on pale panels, in dark. Run: node Coding/Python/tests/dark-mode.cjs */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert/strict');
const ROOT = path.resolve(__dirname, '../../..');
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const server = http.createServer((q, r) => fs.readFile(path.join(ROOT, decodeURIComponent(q.url.split('?')[0])), (e, b) => {
  r.writeHead(e ? 404 : 200, { 'content-type': TYPE[path.extname(q.url.split('?')[0])] || 'application/octet-stream' }); r.end(e ? '' : b);
}));

/* runs in the page: problems inside the elements that match `sel` */
function scan(sel) {
  const rgb = c => { const m = c.match(/[\d.]+/g).map(Number); return [m[0], m[1], m[2], m[3] === undefined ? 1 : m[3]]; };
  const lum = c => { const f = c.slice(0, 3).map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; };
  const over = (a, b) => [0, 1, 2].map(i => a[i] * a[3] + b[i] * (1 - a[3]));
  const back = e => { const s = []; for (; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c[3]) s.push(c); if (c[3] === 1) break; } return s.reverse().reduce((b, c) => over(c, b), [255, 255, 255]); };
  const bad = [];
  document.querySelectorAll(sel).forEach(box => [box, ...box.querySelectorAll('*')].forEach(e => {
    if (!e.getClientRects().length || e.closest('.CodeMirror,.np-run,:disabled,.is-lock,.lock,.used,.dim')) return;
    const s = getComputedStyle(e), b = back(e), own = rgb(s.backgroundColor), name = e.tagName + '.' + e.className;
    if (own[3] > .6 && lum(own) > .6 && e.offsetWidth > 40) bad.push('pale ' + name);
    if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) return;
    const x = lum(over(rgb(s.color), b)), y = lum(b), r = (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
    if (r < 4) bad.push('contrast ' + r.toFixed(1) + ' ' + name);
  }));
  return [...new Set(bad)];
}

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port + '/Coding/Python/', browser = await chromium.launch({ headless: true });
  const open = async (theme, url) => {
    const c = await browser.newContext({ serviceWorkers: 'block', colorScheme: theme === 'system' ? 'dark' : 'light', reducedMotion: 'reduce' });
    await c.route(u => !u.href.startsWith('http://127.0.0.1'), r => r.abort());
    await c.addInitScript(t => localStorage.setItem('cp-py-theme', t), theme);
    const p = await c.newPage(); await p.goto(BASE + url); return p;
  };
  const clean = async (p, sel, what) => { await p.addStyleTag({ content: '*{transition:none!important}' }); assert.deepEqual(await p.evaluate(scan, sel), [], what); };
  async function drills(theme) {
    const p = await open(theme, 'lessons/Py_Lesson_2_1.html'), box = '.lsd';
    await p.locator('.lsd .fd-chip').first().waitFor(); await clean(p, box, theme + ': drills, new');
    await p.locator('[data-a=skip]').click();
    await p.locator('#lsd-h2 .fd-opt').first().hover(); await clean(p, box, theme + ': option under the mouse');
    /* answered drills, right and wrong, drawn with the real engine */
    await p.evaluate(() => {
      const add = (f, spec, act) => { const h = document.createElement('div'); h.className = 'drill'; document.querySelector('.lsd').append(h); f(h, spec); act(h); };
      const m = { id: 't:m', ask: 'q', code: 'x = 1', options: ['<code>a</code> one', 'two', 'three'], answer: 0, why: 'see <code>x</code>' }, c = { id: 't:c', ask: 'q', code: 'x = {{1}}', blanks: [{ a: '1', lures: ['2'] }], why: 'see <code>x</code>' };
      for (const n of [0, 1]) { add(FD.mcq, m, h => h.querySelectorAll('.fd-opt')[n].click()); add(FD.cloze, c, h => { h.querySelector(`[data-t="${n + 1}"]`).click(); h.querySelector('[data-a=check]').click(); }); }
    });
    assert.equal(await p.locator('.lsd .fd-v.ok').count(), 2); assert.equal(await p.locator('.lsd .fd-v.no').count(), 2);
    await clean(p, box, theme + ': answered');
    if (process.env.QC_SHOTS) await p.locator(box).screenshot({ path: path.join(process.env.QC_SHOTS, 'dark-drills-' + theme + '.png') });
    console.log(`PASS ${theme}: Drills box follows the theme, right and wrong answers too`);
  }
  async function cards(theme) {
    const p = await open(theme, 'practice/set.html?s=self_practice_beginner'), k = p.locator('.ps-card'); await k.first().waitFor();
    await k.nth(1).getByRole('button', { name: /still failing|mark solved/i }).first().click().catch(() => {});
    await clean(p, '.ps-card,.ps-filters,.np-bar', theme + ': practice cards'); console.log(`PASS ${theme}: practice cards follow the theme`);
  }
  /* home page folders (icon and arrow, in light too) and the page behind them */
  async function shelves(theme) {
    let p = await open(theme, 'index.html'); await p.locator('.folder .f-mark svg').first().waitFor(); assert.ok(await p.locator('.folder').count() >= 4);
    const low = await p.evaluate(() => {
      const lum = c => { const f = c.match(/[\d.]+/g).slice(0, 3).map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; };
      return [...document.querySelectorAll('.folder .f-mark,.folder .f-go')].map(e => { const a = lum(getComputedStyle(e).color), b = lum(getComputedStyle(e.closest('.folder')).backgroundColor); return [(Math.max(a, b) + .05) / (Math.min(a, b) + .05), e.className]; }).filter(x => x[0] < 3).map(x => x[0].toFixed(1) + ' ' + x[1]);
    });
    assert.deepEqual(low, [], theme + ': home folders'); const shot = n => process.env.QC_SHOTS && p.screenshot({ path: path.join(process.env.QC_SHOTS, `shelf-${theme}-${n}.png`), fullPage: true }); await shot('home');
    const hrefs = await p.evaluate(() => [...document.querySelectorAll('.folder')].map(a => a.getAttribute('href')).filter(h => /shelf\.html/.test(h))); assert.ok(hrefs.length >= 3);
    for (const h of hrefs) { p = await open(theme, h); await p.locator('.fh-mark svg').waitFor(); if (theme !== 'light') await clean(p, 'body', `${theme}: ${h}`); await shot(h.replace(/\W+/g, '_')); }
    console.log(`PASS ${theme}: home folders and the ${hrefs.length} pages behind them`);
  }
  /* the Random Module page: fresh, and with a drill answered wrong and right */
  async function random(theme) {
    const p = await open(theme, 'fundamentals/01_random_module.html'), q = () => p.locator('#stage'); await q().locator('.cell-run').first().waitFor();
    assert.ok(await p.evaluate(() => getComputedStyle(document.body).backgroundColor.match(/\d+/g).slice(0, 3).every(v => v < 60)), theme + ': random module is dark');
    await clean(p, '.wrap', theme + ': random module, new');
    await p.evaluate(() => document.querySelectorAll('.block.shut').forEach(b => b.classList.remove('shut'))); await clean(p, '.wrap', theme + ': random module, all open');
    await p.evaluate(() => { const FD = window.FD, st = document.getElementById('stage'); if (!FD) throw new Error('no FD'); for (const n of [0, 1]) { const h = document.createElement('div'); h.className = 'drill'; st.appendChild(h); FD.mcq(h, { id: 't:m', ask: 'q', code: 'x = 1', options: ['<code>a</code> one', 'two'], answer: 0, why: 'see <code>x</code>' }); h.querySelectorAll('.fd-opt')[n].click(); } });
    assert.equal(await p.locator('.fd-v.ok').count(), 1); assert.equal(await p.locator('.fd-v.no').count(), 1); await clean(p, '.wrap', theme + ': random module, answered');
    if (process.env.QC_SHOTS) await p.screenshot({ path: path.join(process.env.QC_SHOTS, 'random-' + theme + '.png') });
    console.log(`PASS ${theme}: Random Module page follows the theme`);
  }
  await Promise.all([drills('dark'), drills('system'), cards('dark'), cards('system'), shelves('dark'), shelves('system'), shelves('light'), random('dark'), random('system')]);
  await browser.close(); server.close();
})().catch(e => { console.error(e); process.exit(1); });
