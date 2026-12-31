#!/usr/bin/env node
/* Browser checks for the SQL home page (lib/home-tabs.js) and touch sizes on the home and practice pages.
   Needs Playwright (NODE_PATH). */
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const ROOT = path.resolve(__dirname, '../../..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
const server = http.createServer((req, res) => {
  const f = path.join(ROOT, path.normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(f).pipe(res);
});
const HOME = '/Coding/sql/index.html';
const BANK = [{ id: 'm4 a', src: 'module', srcLabel: 'Module 4', title: 'Films with no category', reason: 'wrong rows', sql_wrong: 'SELECT 1', prompt: 'p', solution: 'SELECT 1', added: 1, updated: 1, due: '2020-01-01', step: 0, state: 'due' },
  { id: 'z', src: 'sqlzoo', srcLabel: 'SQLZoo W3', title: 'Later one', reason: 'x', added: 1, updated: 1, due: '2099-01-01', step: 1, state: 'fixed' }];

async function open(browser, BASE, url, { phone, store = {} } = {}) {
  const context = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1366, height: 850 }, hasTouch: !!phone, isMobile: !!phone, serviceWorkers: 'block' });
  await context.route(u => !u.href.startsWith(BASE), r => r.abort());
  await context.addInitScript(s => { if (!sessionStorage.seeded) { sessionStorage.seeded = 1; for (const k in s) localStorage.setItem(k, s[k]); } }, store);
  context.setDefaultTimeout(8000);
  const page = await context.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(BASE + url); await page.waitForFunction(() => window.SQLBook); await page.waitForTimeout(900);
  return { context, page, press: s => (phone ? page.locator(s).tap() : page.locator(s).click()), done: async () => { assert.deepEqual(errors, [], url); await context.close(); } };
}
const tab = page => page.evaluate(() => { const t = document.querySelector('[role=tab][aria-selected=true]').dataset.tab;
  document.querySelectorAll('[data-pane]').forEach(p => { if (p.hidden !== (p.dataset.pane !== t)) throw Error(p.id + ' does not follow the tab'); }); return t; });
const small = page => page.evaluate(() => [...document.querySelectorAll('button,a[href],summary,select,input')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height && Math.round(r.height) < 44; }).map(e => (e.id || e.className) + ' ' + e.textContent.trim().slice(0, 20) + ' ' + Math.round(e.getBoundingClientRect().height)));

async function tabs(browser, BASE, phone) {
  const w = await open(browser, BASE, HOME, { phone, store: { cp_sql_bank: JSON.stringify(BANK) } }), { page, press } = w;
  assert.equal(await tab(page), 'learn'); assert.equal(await page.evaluate(() => location.hash), '', 'the address is left alone on load: a sign-in link needs it');
  assert.ok(await page.locator('#today .bk-btn').isVisible());
  for (const t of ['learn', 'practice', 'mistakes']) {
    if (t !== 'learn') await press('#tab-' + t); assert.equal(await tab(page), t); await page.waitForTimeout(150);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), t + ': no sideways scroll');
    if (phone) assert.deepEqual(await small(page), [], t + ': 44px');
    const over = await page.evaluate(() => [...document.querySelectorAll('body>*')].filter(e => getComputedStyle(e).position === 'fixed' && e.getBoundingClientRect().height && !e.matches('#cpx-layer')).map(e => e.id || e.className));
    assert.deepEqual(over, [], t + ': nothing floats over the page');
  }
  assert.equal(await page.locator('#tab-mistakes').getAttribute('aria-label'), 'Mistakes, 1 due');
  await page.goBack(); await page.waitForTimeout(200); assert.equal(await tab(page), 'practice', 'Back');
  assert.ok(await page.evaluate(() => editor.clientHeight >= editor.scrollHeight - 2), 'the editor fits its text');
  await page.locator('#tab-practice').press('ArrowLeft'); assert.equal(await tab(page), 'learn'); assert.equal(await page.evaluate(() => document.activeElement.id), 'tab-learn');
  await press('#tab-mistakes'); await page.reload(); await page.waitForTimeout(500); assert.equal(await tab(page), 'mistakes');
  await press('#bank [data-resolve="m4 a"]'); await page.waitForURL(/mistake-drill/); await page.locator('#drill').getByText('Films with no category').waitFor();
  await w.done();

  for (const [h, t] of [['lab', 'practice'], ['funnel-top', 'practice'], ['modules-top', 'learn'], ['practice', 'practice'], ['mistakes', 'mistakes']]) {
    const o = await open(browser, BASE, HOME + '#' + h, { phone }); assert.equal(await tab(o.page), t, '#' + h);
    if (/lab|top/.test(h)) { const y = await o.page.evaluate(i => document.getElementById(i).getBoundingClientRect().top, h); assert.ok(y >= 40 && y < 844 * .8, h + ' in view, at ' + y); }
    await o.done();
  }
  const e = await open(browser, BASE, HOME + '#mistakes', { phone });
  assert.deepEqual(await e.page.evaluate(() => [...document.querySelectorAll('#bank .bank-empty a')].map(a => a.getAttribute('href'))), ['Practice/sqlzoo.html', '#modules-top']);
  await e.page.locator('#bank .bank-empty a').nth(1).click(); await e.page.waitForFunction(() => document.getElementById('tab-learn').getAttribute('aria-selected') === 'true'); assert.equal(await tab(e.page), 'learn'); await e.done();
}

/* a highlight and a bookmark in the Funnel (Practice tab) are found from the Learn tab */
async function marks(browser, BASE, phone) {
  const line = 'Every query is written in the same fixed order', r = { id: 'r1', text: line, occ: 0, color: 'green', label: '', title: 'SQL', ts: 1 };
  const store = { 'cpx.resume': JSON.stringify({ [HOME]: [r] }) };
  const seen = p => p.waitForFunction(l => { const n = [...document.querySelectorAll('.hm-lede')].find(e => e.textContent.includes(l)), b = n.getBoundingClientRect(); return b.height && b.top > 0 && b.top < innerHeight; }, line);
  let w = await open(browser, BASE, HOME + '#cpx-resume=r1', { phone, store }); await seen(w.page); assert.equal(await tab(w.page), 'practice'); await w.done();
  w = await open(browser, BASE, HOME, { phone, store }); assert.equal(await tab(w.page), 'learn');
  await w.press('#cpx-rs'); assert.ok(await w.page.locator('#cpx-rsmenu').evaluate(m => { const b = m.getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight; }), 'the bookmark list is on screen');
  await w.press('#cpx-rsmenu [data-go]'); await seen(w.page);
  await w.page.evaluate(() => { const g = document.createRange(); g.selectNodeContents(document.querySelector('.hm-lede')); getSelection().removeAllRanges(); getSelection().addRange(g); });
  await w.page.waitForFunction(() => getComputedStyle(document.getElementById('cpx-fab')).position === 'fixed'); await w.done();
}

async function practice(browser, BASE, phone) {
  for (const f of ['sqlzoo', 'mistake-drill']) {
    const w = await open(browser, BASE, `/Coding/sql/Practice/${f}.html`, { phone, store: { cp_sql_bank: JSON.stringify(BANK) } });
    assert.equal(await w.page.evaluate(() => scrollY), 0, f + ' opens at the top');
    if (phone) assert.deepEqual(await small(w.page), [], f + ': 44px');
    if (f === 'sqlzoo') {
      const y = await w.page.evaluate(() => { const t = document.querySelectorAll('.pp-tab'), b = t[t.length - 1]; b.scrollIntoView({ block: 'center' }); const y = scrollY; b.click(); return y; });
      assert.ok(await w.page.evaluate(() => { const a = document.querySelector('.pp-tab.active').getBoundingClientRect(), k = document.querySelector('.pp-tabs-track').getBoundingClientRect(); return a.left >= k.left - 1 && a.right <= k.right + 1; }), 'the chosen exercise shows in the strip');
      assert.ok(Math.abs(await w.page.evaluate(() => scrollY) - y) < 2, 'choosing an exercise keeps the page still');
    }
    await w.done();
  }
}

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port, browser = await chromium.launch();
  try { await Promise.all([true, false].flatMap(p => [tabs, marks, practice].map(f => f(browser, BASE, p)))); console.log('SQL home and practice pages passed (phone and desktop).'); }
  finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
