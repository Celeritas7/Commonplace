#!/usr/bin/env node
/* Browser checks for the reading toolbar (lib/lesson-reader.js) on the module pages: phones, tablet and desktop, against
   the repo served on 127.0.0.1. Needs Playwright (NODE_PATH); CHROMIUM_PATH picks another Chromium.
   Headless Chromium, not Safari. Screenshots go to $QC_SHOTS when it is set. */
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
const SCREENS = { phone: [390, 844], small: [320, 640], tablet: [834, 1112], desktop: [1366, 850] };
const PHONE = ['Reader', 'Sections', 'Saved', 'Quiz', 'Scroll', 'Sign in', 'More'];

async function open(browser, BASE, screen, mod, off) {
  const [width, height] = SCREENS[screen], touch = screen !== 'desktop';
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, serviceWorkers: 'block' });
  await context.route(u => !u.href.startsWith(BASE), r => r.abort());
  if (off) await context.route(/lesson-reader\.js/, r => r.abort());
  context.setDefaultTimeout(8000);
  const page = await context.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const go = async () => {
    await page.goto(`${BASE}/Coding/sql/The%20Modules/module-${mod}.html`);
    await page.waitForFunction(() => window.__cpx && document.querySelector('#cpq-pill') && document.querySelector('#reading-sync-bar') && document.querySelector('.cpa-btn,#cpa-pill') && document.querySelector('.cpb-pill'));
    await page.waitForTimeout(250);
  };
  await go();
  return { context, page, errors, go, touch };
}
const labels = page => page.evaluate(() => [...document.querySelectorAll('.lr-ui button,.lr-ui a')].filter(b => b.getClientRects().length).sort((a, b) => { const p = a.getBoundingClientRect(), q = b.getBoundingClientRect(); return p.top - q.top || p.left - q.left; }).map(b => b.lastElementChild.textContent));
const clashes = page => page.evaluate(() => {
  const r = [...document.querySelectorAll('.lr-ui,#cpx-fab,.cpb-pill,#cpq-pill,#cpa-pill,#cpa-hbtn,.bk-dock,.bk-pager,#reading-sync-bar,#cpa-strip')].filter(e => e.getClientRects().length && getComputedStyle(e).visibility === 'visible').map(e => [e.id || e.className, e.getBoundingClientRect()]), bad = [];
  r.forEach(([n, a], i) => r.slice(i + 1).forEach(([m, b]) => { if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) bad.push(n + ' / ' + m); }));
  return bad;
});
/* labels cut off or running into each other, buttons under 44px tall, sideways scroll */
const fit = page => page.evaluate(() => {
  const bad = [], b = [...document.querySelectorAll('.lr-ui button,.lr-ui a')].filter(x => x.getClientRects().length);
  b.forEach(x => { const o = x.getBoundingClientRect(), l = x.lastElementChild.getBoundingClientRect(); if (l.left < o.left - 1 || l.right > o.right + 1) bad.push('label wider than button: ' + x.textContent); if (o.height < 44) bad.push('short: ' + x.textContent); });
  if (document.documentElement.scrollWidth > innerWidth + 1) bad.push('sideways scroll');
  const p = document.querySelector('.bk-bar__in'); if (p.scrollWidth > p.clientWidth + 1) bad.push('top bar overflows');
  const k = document.querySelector('.bk-picker').getBoundingClientRect(), t = document.querySelector('.bk-bar__tools').getBoundingClientRect(); if (k.right > t.left + 1) bad.push('picker under the arrows');
  return bad;
});

async function everyModule(browser, BASE, screen, mod) {
  const { context, page, errors } = await open(browser, BASE, screen, mod), tag = `module ${mod} ${screen}`, n = +mod;
  const want = screen === 'desktop' ? ['Reader', 'Smaller', 'Larger', 'Auto', 'Saved', 'Quiz', 'Scroll', 'Pace', 'Sign in'].concat(n > 1 ? ['Module ' + (n - 1)] : [], n < 10 ? ['Module ' + (n + 1)] : []) : PHONE;
  assert.deepEqual(await labels(page), want, tag);
  assert.deepEqual(await fit(page), [], tag); assert.deepEqual(await clashes(page), [], tag);
  if (screen !== 'desktop') assert.equal(await page.locator('.lr-step:visible').count(), (n > 1) + (n < 10), tag + ': top-bar arrows');
  if (SHOTS && mod === '04') await page.screenshot({ path: path.join(SHOTS, screen + '.png') });
  assert.deepEqual(errors, [], tag); await context.close();
}

async function behaviour(browser, BASE, screen) {
  const { context, page, errors, go, touch } = await open(browser, BASE, screen, '04'), tag = 'behaviour ' + screen;
  const button = l => page.locator('.lr-ui :is(button,a)', { has: page.locator('.lr-l', { hasText: new RegExp('^' + l + '$') }) });
  const press = l => (touch ? l.tap() : l.click()), has = c => page.evaluate(k => document.documentElement.classList.contains(k), c);
  const get = k => page.evaluate(x => localStorage.getItem(x), k);

  if (touch) {
    await press(button('Sections')); assert.ok(await page.locator('#bk-sections').isVisible()); assert.ok(await page.locator('#bk-sections a').count() > 2, tag + ': sections listed');
    await page.keyboard.press('Escape');
    await press(button('More'));
    assert.deepEqual(await labels(page), PHONE.slice(0, 6).concat(['Less', 'Smaller', 'Larger', 'Auto', 'Pace']), tag);
    assert.deepEqual(await fit(page), [], tag + ' More'); assert.deepEqual(await clashes(page), [], tag + ' More');
    assert.ok(await page.locator('#cpx-fab').isVisible() && await page.locator('.cpb-pill').isVisible(), tag + ': More shows backup and marks');
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, screen + '-more.png') });
  }
  for (const s of ['l', 'xl']) { await press(button('Larger')); assert.equal(await get('cp_text_size'), s); }
  assert.equal(await button('Larger').getAttribute('aria-disabled'), 'true');
  for (const s of ['l', 'm', 's']) { await press(button('Smaller')); assert.equal(await get('cp_text_size'), s); }
  assert.equal(await button('Smaller').getAttribute('aria-disabled'), 'true');
  for (const [now, next] of [['Auto', 'light'], ['Light', 'dark'], ['Dark', 'auto']]) { await press(button(now)); assert.equal(await get('cp_theme'), next); if (SHOTS && next === 'dark') await page.screenshot({ path: path.join(SHOTS, screen + '-dark.png') }); }
  if (touch) await press(button('Less'));

  await press(button('Saved')); await page.locator('#cpx-rsmenu').waitFor(); await page.waitForTimeout(300);
  assert.ok(await page.locator('#cpx-rsmenu').isVisible(), tag + ': and it stays open');
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, screen + '-saved.png') });
  assert.ok(await page.evaluate(() => { const a = document.querySelector('#cpx-rsmenu').getBoundingClientRect(), b = document.querySelector('.lr-ui').getBoundingClientRect(); return a.bottom <= b.top + 1 && a.top >= 0; }), tag + ': list clear of the toolbar');
  await press(button('Saved')); await page.waitForTimeout(100); assert.equal(await page.locator('#cpx-rsmenu').count(), 0, tag + ': Saved again closes it');

  await press(button('Sign in')); assert.ok(await page.locator('#reading-sync-bar').isVisible(), tag + ': account panel opens');
  assert.deepEqual(await clashes(page).then(c => c.filter(x => /lr-ui/.test(x))), [], tag);
  await press(button('Sign in')); assert.ok(!await page.locator('#reading-sync-bar').isVisible(), tag + ': and closes from the same button');

  await press(button('Quiz')); await page.locator('#cpq-root').waitFor(); await page.evaluate(() => window.CPQuiz.close());
  await press(button('Scroll')); assert.ok(await page.locator('#cpa-strip').isVisible(), tag); assert.deepEqual(await clashes(page), [], tag + ' scroll strip'); await press(page.locator('.lr-ui .cpa-btn').first());

  await press(button('Reader')); assert.ok(await has('lr-reader')); assert.equal(await page.locator('.bk-tabs:visible,.bk-side:visible,#sql-study-offline:visible').count(), 0);
  assert.deepEqual(await fit(page), [], tag + ' reader');
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, screen + '-reader.png') });
  await go(); assert.ok(await has('lr-reader'), tag + ': Reader is remembered'); await press(button('Reader')); assert.ok(!await has('lr-reader'));

  /* the module check is still offered before moving on */
  await press(touch ? page.locator('.lr-step.lr-n') : button('Module 5')); assert.ok(await page.locator('#bk-gate').isVisible(), tag + ': next asks for the check');
  await press(page.locator('[data-gate-go]')); await page.waitForURL(/module-05/);
  assert.deepEqual(errors, [], tag); await context.close();
}

/* The text extras.js counts through must be the same, up to the end of the lesson, with and without the toolbar. */
async function marksDoNotMove(browser, BASE, mod) {
  const read = async off => { const { context, page } = await open(browser, BASE, 'phone', mod, off); const t = await page.evaluate(() => { const end = document.querySelector('.bk-dock'), w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let s = ''; while (w.nextNode()) { const n = w.currentNode; if (n.parentElement.closest('script,style,textarea')) continue; s += n.nodeValue; if (end.contains(n) && end.lastElementChild.contains(n)) break; } return s; }); const dock = await page.locator('.bk-dock').isVisible(); await context.close(); return [t, dock]; };
  const [a, d1] = await read(false), [b, d2] = await read(true);
  assert.ok(a.length > 5000); assert.equal(a, b, `module ${mod}: the toolbar changed the page's text`);
  assert.ok(!d1 && d2, 'without the toolbar the old bar comes back');
}

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH || undefined });
  const mods = Array.from({ length: 10 }, (_, i) => String(i + 1).padStart(2, '0')), jobs = [];
  for (const s of Object.keys(SCREENS)) for (const m of mods) jobs.push(() => everyModule(browser, BASE, s, m));
  for (const s of ['phone', 'tablet', 'desktop']) jobs.push(() => behaviour(browser, BASE, s));
  for (const m of ['01', '04', '10']) jobs.push(() => marksDoNotMove(browser, BASE, m));
  const failed = [];
  try { await Promise.all([0, 1, 2, 3].map(async () => { let j; while ((j = jobs.shift())) await j().catch(e => failed.push(e)); })); }
  finally { await browser.close(); server.close(); }
  if (failed.length) { failed.forEach(e => console.error(e)); process.exit(1); }
  console.log('SQL lesson toolbar checks passed: 10 modules on 4 screens, every button, saved marks unmoved');
})().catch(e => { console.error(e); process.exit(1); });
