#!/usr/bin/env node
/* Browser checks for the C/C++ lesson toolbar (lib/lesson-reader.js), on a phone (Pixel 7, touch) and on desktop, against
   the repo served on 127.0.0.1. Needs Playwright (NODE_PATH); CHROMIUM_PATH picks another Chromium.
   Covers: the same labelled toolbar as the Python lessons; no floating tool covers another; ⚑ flags saved by older versions
   ('block:sentence') load untouched, show, list and can be removed; a tap never adds or removes one; selecting text
   bookmarks it (the study layer does this when it is on the page); More, text size, comfort and reader; rotating a phone
   leaves the tools in place; the "Level up!" toast shows only when it is due; no sideways scroll, no page errors.
   Headless Chromium, not Safari. Screenshots go to $QC_SHOTS when it is set. */
'use strict';
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'), assert = require('node:assert/strict');
const ROOT = path.resolve(__dirname, '../../..'), DIR = '/Coding/c_and_cpp_study/lessons/', SHOTS = process.env.QC_SHOTS;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

/* Saved flags point at sentence numbers, so the wrapping code may not change. If this fails, put the code back:
   do not update the hash unless saved flags are migrated too. */
const src = fs.readFileSync(path.join(ROOT, 'Coding/c_and_cpp_study/lib/lesson-reader.js'), 'utf8').replace(/\r\n/g, '\n');
const from = src.indexOf('  var blocks = '), wrap = src.slice(from, src.indexOf('\n  });\n', from) + 7);
assert.equal(crypto.createHash('sha256').update(wrap).digest('hex'), '9211667b95232dd1ab1570d348a6b7a2839bb64186c5c4c982b8fed953d030e3', 'the sentence numbering in lesson-reader.js changed');
console.log('PASS sentence numbering code is unchanged');

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const f = path.join(ROOT, path.normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(f).pipe(res);
});

async function check(browser, BASE, device, opts, file) {
  const tag = device + ' ' + file.replace(/_Book_Lesson_|\.html/g, ' ').trim(), phone = !!opts.hasTouch, KEY = 'lr:flags:' + file;
  const old = JSON.stringify([{ id: '1:0', text: 'an older flag', at: 1700000000000 }, { id: '3:1', text: 'another', at: 1700000000001 }]);
  const context = await browser.newContext({ ...opts, serviceWorkers: 'block' });
  await context.route(u => !u.href.startsWith(BASE), r => r.abort());
  await context.addInitScript(([k, v]) => { if (!localStorage.getItem('seeded')) { localStorage.setItem(k, v); localStorage.setItem('seeded', '1'); } }, [KEY, old]);
  const page = await context.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const press = l => (phone ? l.tap() : l.click());
  const button = l => page.locator('.lr-ui button', { has: page.locator('.lr-l', { hasText: new RegExp('^' + l) }) });
  const labels = () => page.locator('.lr-ui button:visible .lr-l').allInnerTexts();
  const stored = () => page.evaluate(k => localStorage.getItem(k), KEY);
  const ready = async () => { await page.goto(BASE + DIR + file); await button('Scroll').waitFor(); await button('Sign in').waitFor(); await page.waitForFunction(() => window.__cpx && document.querySelector('#cpq-pill')); await page.waitForTimeout(300); };
  await ready();

  /* the toolbar, and nothing on top of anything */
  assert.deepEqual((await labels()).map(t => t.replace(/ · \d+/, '')).sort(), (phone ? ['Reader', 'Saved', 'Quiz', 'Scroll', 'Sign in', 'More'] : ['Reader', 'Smaller', 'Larger', 'Comfort', 'Saved', 'Scroll', 'Pace', 'Sign in']).sort(), tag);
  const clashes = () => page.evaluate(() => {
    const els = [...document.querySelectorAll('.lr-ui,#cpx-fab,.cpb-pill,#cpq-pill,.hud,.pixel-companion,.bit-companion')].filter(e => e.getClientRects().length && getComputedStyle(e).position === 'fixed');
    const r = els.map(e => [e.id || e.className, e.getBoundingClientRect()]), bad = [];
    r.forEach(([n, a], i) => r.slice(i + 1).forEach(([m, b]) => { if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) bad.push(n + ' / ' + m); }));
    return bad;
  });
  assert.deepEqual(await clashes(), [], tag + ': floating tools overlap');
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.reading-sync-bar,#reading-sync-bar')).opacity), '0', tag + ': the account panel waits behind its button');
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, tag.replace(/ /g, '-') + '.png') });

  /* older flags */
  assert.equal(await stored(), old, tag + ': older flags are not rewritten on load');
  assert.equal(await button('Saved').locator('.lr-l').innerText(), 'Saved · 2');
  assert.ok(await page.locator('.lr-s.on[data-id="1:0"]').count() && await page.locator('.lr-s.on[data-id="3:1"]').count(), tag + ': older flags are highlighted');
  await press(page.locator('.lr-s:not(.on)').nth(12));
  assert.equal(await stored(), old, tag + ': a tap does not add a flag');
  await press(page.locator('.lr-s.on[data-id="1:0"]').first());
  assert.equal(await stored(), old, tag + ': a tap does not remove a flag');
  await press(page.locator('.lr-pop.open button', { hasText: 'Remove' }));
  assert.deepEqual(JSON.parse(await stored()).map(f => f.id), ['3:1'], tag + ': Remove removes only that one');
  await press(button('Saved'));
  assert.equal(await page.locator('.lr-sheet.open li').count(), 1);
  await press(page.locator('.lr-sheet [data-act=close]'));

  /* text size, comfort, reader */
  if (phone) { await press(button('More')); assert.deepEqual((await labels()).slice().sort().filter(l => /Smaller|Larger|Comfort|Pace/.test(l)), ['Comfort', 'Larger', 'Pace', 'Smaller']); assert.deepEqual(await clashes(), [], tag + ': overlap with More open'); }
  const size = () => page.evaluate(() => JSON.parse(localStorage.getItem('lr:pref')).size), s0 = await size();
  await press(button('Larger')); assert.equal(await size(), s0 + 1);
  for (const [b, c] of [['Comfort', 'lr-comfy'], ['Reader', 'lr-reader']]) {
    const has = () => page.evaluate(k => document.documentElement.classList.contains(k), c), h0 = await has();
    await press(button(b)); assert.equal(await has(), !h0, tag + ': ' + b); await press(button(b)); assert.equal(await has(), h0);
  }
  if (phone) {
    await press(button('Less'));
    await page.setViewportSize({ width: 780, height: 412 }); await page.waitForTimeout(400);
    await page.setViewportSize({ width: 412, height: 839 }); await page.waitForTimeout(400);
    assert.equal(await page.evaluate(() => ['.lr-ui', '.cpb-pill', '#cpq-pill', '#cpx-fab', '#reading-sync-bar', '.toast'].filter(s => getComputedStyle(document.querySelector(s)).position !== 'fixed').join()), '', tag + ': rotating moved a tool into the page');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), tag + ': sideways scroll');
  }
  const toast = () => page.evaluate(() => getComputedStyle(document.querySelector('.toast')).visibility);
  assert.equal(await toast(), 'hidden', tag + ': the toast waits out of sight');
  await page.evaluate(() => document.querySelector('.toast').classList.add('show')); await page.waitForTimeout(700);
  assert.equal(await toast(), 'visible'); assert.ok(await page.evaluate(() => document.querySelector('.toast').getBoundingClientRect().top >= 0));

  /* selecting: with the study layer its own bookmarks open; without it ⚑ Bookmark does */
  const select = () => page.evaluate(() => { const e = document.querySelector('.lr-s[data-id="2:0"]'), r = document.createRange(); e.scrollIntoView({ block: 'center' }); r.selectNodeContents(e); const s = getSelection(); s.removeAllRanges(); s.addRange(r); return s.toString().trim(); });
  await select(); await page.waitForTimeout(400);
  assert.equal(await page.locator('.lr-pop.open').count(), 0, tag + ': one bookmark tool at a time');
  await page.evaluate(() => { getSelection().removeAllRanges(); window.__cpx = 0; }); await page.waitForTimeout(250);
  const text = await select();
  await press(page.locator('.lr-pop.open button', { hasText: 'Bookmark' }));
  const now = JSON.parse(await stored());
  assert.equal(now.length, 2); assert.equal(now[0].id, '3:1'); assert.equal(now[1].text, text.replace(/\s+/g, ' ')); assert.deepEqual(now[1].sids, ['2:0']);
  await ready();
  assert.ok(await page.locator('.lr-s.on[data-id="2:0"]').count(), tag + ': the bookmark is still there after a reload');
  assert.deepEqual(errors, [], tag + ': page errors');
  await context.close();
  console.log('PASS ' + tag + ': toolbar, older flags, select to bookmark, More, comfort, reader, toast');
}

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH || undefined });
  try {
    const jobs = [];
    for (const [d, o] of [['phone', devices['Pixel 7']], ['desktop', { viewport: { width: 1280, height: 860 } }], ['tablet', { viewport: { width: 820, height: 1180 } }]])
      for (const f of ['C_Book_Lesson_6_1.html', 'Cpp_Book_Lesson_2_9.html']) jobs.push(check(browser, BASE, d, o, f));
    await Promise.all(jobs);
  } finally { await browser.close(); server.close(); }
  console.log('C/C++ lesson toolbar checks passed');
})().catch(e => { console.error(e); process.exit(1); });
