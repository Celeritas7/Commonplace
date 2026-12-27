#!/usr/bin/env node
/* Browser checks for ▶ Try it (lib/lesson-try.js): every example box on every module page is run, and nothing it does
   reaches the exercises, their progress or the saved highlights. Needs Playwright (NODE_PATH). Screenshots: $QC_SHOTS. */
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const ROOT = path.resolve(__dirname, '../../..'), SHOTS = process.env.QC_SHOTS;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
const server = http.createServer((req, res) => {
  const f = path.join(ROOT, path.normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(f).pipe(res);
});

async function open(browser, BASE, mod, { phone = false, without = false } = {}) {
  const context = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1366, height: 850 }, hasTouch: phone, isMobile: phone, serviceWorkers: 'block' });
  await context.route(u => !u.href.startsWith(BASE), r => r.abort());
  if (without) await context.route(/lesson-try\.js/, r => r.abort());
  context.setDefaultTimeout(8000);
  const page = await context.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message));
  const go = async () => { await page.goto(`${BASE}/Coding/sql/The%20Modules/module-${mod}.html`); await page.waitForFunction(() => window.__cpx && window.LR_UI && document.querySelector('.cpa-btn')); await page.waitForTimeout(400); };
  await go(); return { context, page, errors, go };
}
const stored = page => page.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([k]) => /progress|attempt|bank|check|cpx/i.test(k)).sort()));
const shared = page => page.evaluate(async () => { const db = await getDb(); return JSON.stringify(snapshot(db)) + dataChanged; });
const text = page => page.evaluate(() => { const w = document.createTreeWalker(document.querySelector('.bk-main'), NodeFilter.SHOW_TEXT); let s = ''; while (w.nextNode()) if (!w.currentNode.parentElement.closest('script,style,textarea')) s += w.currentNode.nodeValue; return s; });

async function everyExample(browser, BASE, mod, count) {
  const { context, page, errors } = await open(browser, BASE, mod);
  if (!count) { assert.equal(await page.evaluate(() => typeof SQLTry), 'undefined', mod + ': nothing to run here'); await context.close(); return 0; }
  const a = await shared(page), s = await stored(page);
  const got = await page.evaluate(async () => { const o = []; for (const i of SQLTry.wanted) { const q = SQLTry.example(i), r = await SQLTry.run(i, q); o.push({ i, q, on: !!SQLTry.hosts[i], fails: SQLTry.fails.includes(i), ok: r.ok, say: r.say, error: r.error || '', n: r.out.map(x => x.values.length) }); } return o; });
  if (process.env.SHOW) got.forEach(g => console.log(mod, g.i, g.ok ? 'ok ' : 'ERR', JSON.stringify(g.n), g.say, g.error, '|', g.q.replace(/\s+/g, ' ').slice(0, 90)));
  assert.equal(got.length, count, mod + ': number of examples');
  got.forEach(g => { assert.ok(g.on, `${mod}#${g.i} has a box`); assert.equal(g.ok, !g.fails, `${mod}#${g.i} ${g.error}: ${g.q}`); if (g.fails) assert.ok(g.error); });
  assert.equal(await shared(page), a, mod + ': the exercises keep their data'); assert.equal(await stored(page), s, mod + ': nothing is saved');
  assert.deepEqual(errors, [], mod); await context.close(); return count;
}

async function box(browser, BASE, phone) {
  const { context, page, errors } = await open(browser, BASE, '04', { phone }), tag = phone ? 'phone' : 'desktop', press = l => (phone ? l.tap() : l.click());
  const before = await text(page), s = await stored(page), host = page.locator('.sql-try').nth(4), $ = c => host.locator(c);   // SELECT c.first_name, p.amount … ORDER BY p.amount DESC
  await $('.open').scrollIntoViewIfNeeded(); await press($('.open')); await $('.out th').first().waitFor();
  assert.equal(await $('.say').innerText(), '14 rows'); assert.equal(await $('.out tr').count(), 15);
  assert.equal(await page.evaluate(() => document.activeElement.shadowRoot.activeElement.className), 'run', tag + ': the phone keyboard stays down');
  const fit = await host.evaluate(h => { const w = innerWidth; return [...h.shadowRoot.querySelectorAll('button,.box')].filter(b => b.getClientRects().length).map(b => b.getBoundingClientRect()).filter(r => r.height < 44 || r.right > w + 1 || r.left < 0).length + (document.documentElement.scrollWidth > w + 1 ? 100 : 0); });
  assert.equal(fit, 0, tag + ': fits'); assert.ok(await $('textarea').evaluate(x => x.scrollWidth <= x.clientWidth && x.scrollHeight <= x.clientHeight + 1), tag + ': the whole query shows'); if (SHOTS) { await host.evaluate(h => h.scrollIntoView({ block: 'center' })); await page.screenshot({ path: path.join(SHOTS, tag + '-try.png') }); }
  assert.equal(await text(page), before, tag + ": the page's text is unchanged with a box open");
  await $('textarea').fill('SELECT first_name FROM customer WHERE first_name = ‘Nobody’'); await press($('.run')); await page.waitForTimeout(150);
  assert.equal(await $('.say').innerText(), 'It ran. No rows match.', tag + ': curly quotes are straightened');
  await $('textarea').fill('SELEC 1'); await press($('.run')); await $('.err').waitFor(); assert.match(await $('.err').innerText(), /syntax error/); assert.ok(!await $('.out').isVisible());
  await $('textarea').fill('SELECT NULL AS a; DROP TABLE payment'); await $('textarea').press('Control+Enter'); await page.waitForTimeout(150); assert.equal(await $('.say').innerText(), 'It ran.');
  await press($('.reset')); await page.waitForTimeout(150); assert.equal(await $('.say').innerText(), '14 rows', tag + ': Reset brings back the example and the dropped table'); assert.ok(!await $('.err').isVisible());
  await press($('.close')); assert.ok(await $('.open').isVisible() && !await $('.box').isVisible());
  const first = page.locator('.sql-try').first(); await press(first.locator('.open')); await first.locator('.note').waitFor(); assert.match(await first.locator('.note').innerText(), /PostgreSQL gives an error/); assert.match(await first.locator('.more').innerText(), /first 100 of 140 rows/);
  assert.equal(await stored(page), s, tag); assert.deepEqual(errors, [], tag); await context.close();
}

/* a table changed by an example is shown as it is afterwards; the next run starts again from the same data */
async function changes(browser, BASE) {
  const { context, page } = await open(browser, BASE, '06', { phone: true }), r = i => page.evaluate(async i => { const x = await SQLTry.run(i, SQLTry.example(i)); return [x.say, x.out.map(o => o.title || '')]; }, i);
  const ids = await page.evaluate(() => SQLTry.wanted.filter(i => /^DELETE FROM product WHERE price/.test(SQLTry.example(i)))), one = await r(ids[0]);
  assert.match(one[0], /^It ran\. product now has \d+ rows\.$/); assert.deepEqual(one[1], ['product afterwards']); assert.deepEqual(await r(ids[0]), one);
  if (SHOTS) { const h = await page.evaluateHandle(i => SQLTry.hosts[i], ids[0]); await h.evaluate(x => { x.shadowRoot.querySelector('.open').click(); x.scrollIntoView({ block: 'center' }); }); await page.waitForTimeout(300); await page.screenshot({ path: path.join(SHOTS, 'phone-try-change.png') }); }
  await context.close();
}

/* a highlight and a bookmark made before this file existed, below an example: same words with it, also after a box opens above them */
async function olderMarks(browser, BASE) {
  const { context, page, go } = await open(browser, BASE, '04', { without: true }), P = 40;
  const pick = () => page.evaluate(n => { const p = document.querySelectorAll('.bk-main p')[n], r = document.createRange(); p.scrollIntoView({ block: 'center' }); r.selectNodeContents(p); getSelection().removeAllRanges(); getSelection().addRange(r); }, P);
  await pick(); await page.locator('#cpx-tools [data-k="hl"]').click(); await page.waitForTimeout(300); await pick(); await page.locator('#cpx-tools [data-c]').first().click(); await page.waitForTimeout(500);
  const spots = () => page.evaluate(n => { const o = document.querySelectorAll('.bk-main p')[n].getBoundingClientRect(); return [...document.querySelectorAll('#cpx-layer *')].filter(e => e.getClientRects().length).map(e => { const b = e.getBoundingClientRect(); return [Math.round(b.left - o.left), Math.round(b.top - o.top), Math.round(b.width)]; }); }, P);
  const a = await spots(); assert.ok(a.length >= 3);
  await context.unroute(/lesson-try\.js/); await go(); await page.waitForTimeout(700); assert.deepEqual(await spots(), a, 'older marks moved');
  assert.ok(await page.evaluate(n => { const p = document.querySelectorAll('.bk-main p')[n], h = document.querySelector('.sql-try'); return !!(h.compareDocumentPosition(p) & 4); }, P));
  await page.locator('.sql-try .open').first().click(); await page.waitForTimeout(900); assert.deepEqual(await spots(), a, 'marks follow the text when a box opens above them'); await context.close();
}

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port, browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH || undefined });
  const COUNT = { '01': 18, '02': 17, '03': 21, '04': 22, '05': 21, '06': 18, '07': 11, '08': 7, '09': 0, '10': 7 };
  const jobs = Object.keys(COUNT).sort().map(m => () => everyExample(browser, BASE, m, COUNT[m])).concat([() => box(browser, BASE, true), () => box(browser, BASE, false), () => changes(browser, BASE), () => olderMarks(browser, BASE)]), failed = [];
  try { await Promise.all([0, 1, 2, 3].map(async () => { let j; while ((j = jobs.shift())) await j().catch(e => failed.push(e)); })); } finally { await browser.close(); server.close(); }
  if (failed.length) { failed.forEach(e => console.error(e)); process.exit(1); }
  console.log('SQL Try it checks passed: ' + Object.values(COUNT).reduce((a, b) => a + b) + ' examples run, exercises and saved marks untouched');
})().catch(e => { console.error(e); process.exit(1); });
