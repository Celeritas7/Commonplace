/* The batch pages in a real browser: readable text, thumb-sized buttons, no page errors, working links, DIR /B, the keypad.
   SHOTS=<folder> saves pictures. */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), http = require('http'), assert = require('assert/strict');
const root = path.resolve(__dirname, '../../..'), M = '/Coding/batch_study/The Modules/', MOD = M + 'Module 01 · Foundations - Folders.dc.html';
const PAGES = { home: '/Coding/batch_study/index.html', practice: M + 'Batch Practice.dc.html', sandbox: M + 'Batch Sandbox.dc.html', reference: M + 'Batch Command Reference.dc.html', scripts: M + 'My Scripts.dc.html', files: '/Coding/batch_study/my_scripts/index.html' };
['map', 'open-start', 'open-brief', 'open-step', 'open-card', 'open-prac', 'open-test'].forEach((h) => { PAGES[h] = MOD + '#' + h; PAGES['m02-' + h] = M + 'Module 02 · Variables and Arguments.dc.html#' + h; PAGES['m03-' + h] = M + 'Module 03 · Decision Making.dc.html#' + h; });
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.json': 'application/json' };
const server = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.writeHead(404).end(); r.setHeader('Content-Type', TYPE[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(r); });
function audit() {   // runs in the page; the floating site tools are not part of these pages
  const rgb = (c) => c.match(/[\d.]+/g).map(Number), lum = (c) => { const f = c.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; };
  const back = (e) => { for (; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c.length < 4 || c[3] > 0.5) return c; } return [7, 10, 15]; }, out = [];
  document.querySelectorAll('body *').forEach((e) => {
    if (e.closest('[id^=cp],[class^=cp],.rs-bar,.rs-mark')) return;
    const box = e.getBoundingClientRect(), s = getComputedStyle(e); if (!box.width || !box.height || s.visibility === 'hidden') return;
    const t = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data.trim()).join(' ').trim();
    if (/\w/.test(t)) {
      const a = lum(rgb(s.color)), b = lum(back(e)), k = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      if (parseFloat(s.fontSize) < 12) out.push('small ' + s.fontSize + ' ' + t.slice(0, 30)); if (k < 4.5) out.push('faint ' + k.toFixed(1) + ' ' + t.slice(0, 30));
    }
    if (innerWidth < 500 && e.matches('button,a,summary') && s.display !== 'inline' && box.height < 38) out.push('low ' + Math.round(box.height) + 'px ' + e.textContent.trim().slice(0, 30));
    if (innerWidth < 500 && e.matches('input,textarea') && parseFloat(s.fontSize) < 16) out.push('iPhone zooms: ' + (e.placeholder || e.className));
  });
  if (document.documentElement.scrollWidth > innerWidth) out.push('wider than the screen'); return out;
}
(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port, browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] }), bad = [];
  const open = async (url, w) => { const c = await browser.newContext({ viewport: { width: w, height: w < 500 ? 844 : 900 }, hasTouch: w < 500 }); c.setDefaultTimeout(8000); await c.route(/^https:/, (r) => r.abort()); const p = await c.newPage(); p.errors = []; p.on('pageerror', (e) => p.errors.push(e.message)); await p.goto(base + url); return p; };
  const jobs = Object.keys(PAGES).flatMap((n) => [390, 1100].map((w) => async () => {
    const p = await open(PAGES[n], w); await p.waitForTimeout(700); if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, n + '-' + w + '.png'), fullPage: true });
    (await p.evaluate(audit)).concat(p.errors).forEach((x) => bad.push(n + ' ' + w + ': ' + x));
    for (const h of await p.locator('[data-shell] a[href], .crumb a[href]').evaluateAll((l) => [...new Set(l.map((a) => a.href.split('#')[0]))])) if (h.startsWith(base) && !fs.existsSync(path.join(root, decodeURIComponent(new URL(h).pathname)))) bad.push(n + ': dead link ' + h);
    await p.context().close();
  }));
  jobs.push(async () => {   // DIR /B: names only; plain DIR keeps its header
    const p = await open(PAGES.sandbox, 1100), box = p.locator('[data-prompt] input'), term = p.locator('[data-term]'), type = async (c) => { await box.fill('CLS'); await box.press('Enter'); await box.fill(c); await box.press('Enter'); await p.waitForTimeout(150); return term.innerText(); };
    const bare = await type('DIR /B'); assert.match(bare, /archive\s+data\.csv\s+old\.log\s+report\.txt/); assert.doesNotMatch(bare, /Volume|Directory of|File\(s\)/);
    const deep = await type('DIR /S /B'); assert.match(deep, /C:\\Users\\VaishM\\module01\\old\.log/); assert.doesNotMatch(deep, /Volume/);
    assert.match(await type('DIR /B nothing.txt'), /File Not Found/); assert.match(await type('DIR'), /Volume in drive C[\s\S]*Directory of[\s\S]*3 File\(s\)/); await p.context().close();
  }, async () => {          // Practice: every key in the row shows, and the keypad types into the problem now open
    const p = await open(PAGES.practice, 390); await p.getByTitle('Delete last token').waitFor();
    const y = (t) => p.getByTitle(t).evaluate((e) => Math.round(e.getBoundingClientRect().top)); assert.equal(await y('Delete last token'), await y('Dedent'));
    await p.getByRole('button', { name: /B03/ }).click(); await p.getByRole('button', { name: '@echo off', exact: true }).first().click(); await p.waitForTimeout(200);
    const code = await p.evaluate(() => JSON.parse(localStorage.getItem('commonplace_practice_bat01_code'))); assert.match(code.B03, /^@echo off/); assert.equal(code.B01, undefined); assert.deepEqual(p.errors, []); await p.context().close();
  }, async () => {          // Module 01 on a phone: nothing lies over the Quiz and Scroll buttons
    const p = await open(PAGES.map, 390); await p.locator('#bt-tools').waitFor(); await p.locator('#cpa-pill').waitFor({ state: 'attached' });
    for (const s of ['.cpb-pill', '#cpq-pill', '#cpa-pill', '#reading-sync-bar', '#cpx-fab']) await p.locator(s).waitFor({ state: 'hidden' });   // folded away, nothing over the text
    await p.locator('#bt-tools').click(); await p.locator('.rs-toggle').waitFor();
    await p.waitForFunction(() => ['.cpb-main', '#cpq-pill', '#cpa-pill', '.rs-toggle'].every((s) => {   // the buttons slide into place after they appear
      const e = document.querySelector(s); if (!e) return false; const b = e.getBoundingClientRect(), hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return e === hit || e.contains(hit);
    }));
    await p.context().close();
  });
  try { const run = async () => { for (let j; (j = jobs.shift());) await j(); }; await Promise.all([run(), run(), run(), run()]); assert.deepEqual(bad, []); console.log('PASS batch pages: ' + Object.keys(PAGES).length + ' views on phone and wide, DIR /B, keypad, floating buttons'); }
  finally { await browser.close(); server.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
