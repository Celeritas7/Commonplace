#!/usr/bin/env node
/* Browser checks for the reading toolbar, Listen and tap-to-save (lib/lesson-reader.js, lib/lesson-audio.js) on the module pages: phones, tablet and desktop, against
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
const PHONE = ['Reader', 'Listen', 'Sections', 'Saved', 'Quiz', 'Scroll', 'More'], TABLET = ['Reader', 'Listen', 'Sections', 'Saved', 'Quiz', 'Scroll', 'Sign in', 'More'];
/* headless Chromium has no voices: a stand-in that records what is spoken and ends each sentence after 40 ms */
const FAKE_SPEECH = () => {
  const said = window.__said = []; let cur = null, timer = null;
  const voices = [{ name: 'Robot', lang: 'en-US' }, { name: 'Ava Online (Natural)', lang: 'en-US' }];
  window.SpeechSynthesisUtterance = function (text) { this.text = text; };
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { getVoices: () => voices.slice(), addEventListener() {}, resume() {},
    speak(u) { cur = u; said.push({ text: u.text, rate: u.rate, voice: u.voice && u.voice.name }); timer = setTimeout(() => { if (cur === u && !window.__hold) { cur = null; u.onend({}); } }, 40); },
    cancel() { clearTimeout(timer); cur = null; } } });
};

async function open(browser, BASE, screen, mod, off, late) {
  const [width, height] = SCREENS[screen], touch = screen !== 'desktop';
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, serviceWorkers: 'block' });
  await context.route(u => !u.href.startsWith(BASE), r => r.abort());
  await context.addInitScript(FAKE_SPEECH);
  if (off) await context.route(/lesson-reader\.js/, r => r.abort());
  if (late) await context.route(late, async r => { await new Promise(done => setTimeout(done, 1200)); await r.continue(); });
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
  const want = screen === 'desktop' ? ['Reader', 'Listen', 'Smaller', 'Larger', 'Auto', 'Saved', 'Quiz', 'Scroll', 'Pace', 'Sign in'].concat(n > 1 ? ['Module ' + (n - 1)] : [], n < 10 ? ['Module ' + (n + 1)] : []) : screen === 'tablet' ? TABLET : PHONE;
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
    assert.deepEqual(await labels(page), (screen === 'tablet' ? TABLET.slice(0, 7) : PHONE.slice(0, 6)).concat(['Less', 'Smaller', 'Larger', 'Auto', 'Pace'], screen === 'tablet' ? [] : ['Sign in']), tag);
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

  if (screen === 'phone') await press(button('More'));
  await press(button('Sign in')); assert.ok(await page.locator('#reading-sync-bar').isVisible(), tag + ': account panel opens');
  assert.deepEqual(await clashes(page).then(c => c.filter(x => /lr-ui/.test(x))), [], tag);
  await press(button('Sign in')); assert.ok(!await page.locator('#reading-sync-bar').isVisible(), tag + ': and closes from the same button');
  if (screen === 'phone') await press(button('Less'));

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

async function listen(browser, BASE, screen) {
  const { context, page, errors, touch } = await open(browser, BASE, screen, '04'), tag = 'listen ' + screen;
  const button = l => page.locator('.lr-ui button', { has: page.locator('.lr-l', { hasText: new RegExp('^' + l + '$') }) }), press = l => (touch ? l.tap() : l.click());
  const said = () => page.evaluate(() => __said.map(s => s.text)), hold = v => page.evaluate(x => { window.__hold = x; }, v), on = () => page.evaluate(() => [...document.querySelectorAll('.la-on')].map(e => e.textContent).join(' '));
  await press(button('Listen')); await page.waitForFunction(() => __said.length > 3); await hold(true);
  assert.equal((await said())[0], 'JOINs', tag + ': starts at the title on screen'); assert.match((await said())[1], /^Pull data from two or more tables/);
  assert.ok((await on()).length > 3, tag + ': the sentence is highlighted'); assert.deepEqual(await clashes(page), [], tag); assert.deepEqual(await fit(page), [], tag);
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, screen + '-listen.png') });
  assert.equal((await page.evaluate(() => __said[0].voice)), 'Ava Online (Natural)', tag + ': best voice first');
  const bar = c => page.locator('.la-bar .la-' + c);
  await press(bar('rate')); await page.waitForTimeout(150); assert.equal(await page.evaluate(() => __said[__said.length - 1].rate), 1.15);
  const at = async () => +(await bar('n').innerText()).split('/')[0], n0 = await at();
  await press(bar('next')); assert.equal(await at(), n0 + 1); await press(bar('prev')); await press(bar('prev')); assert.equal(await at(), n0 - 1);
  await page.waitForTimeout(150); await press(bar('play')); const c0 = (await said()).length; await hold(false); await page.waitForTimeout(250); assert.equal((await said()).length, c0, tag + ': paused');
  await hold(true); await press(bar('play')); await page.waitForTimeout(150); assert.equal((await said()).length, c0 + 1, tag + ': resumes');
  /* a tap reads on from there, and does not offer to save */
  const far = page.locator('.bk-main p .lr-s').nth(12), text = await far.innerText(); await far.scrollIntoViewIfNeeded(); await press(far); await page.waitForTimeout(150);
  assert.ok((await on()).includes(text), tag + ': tap reads from there'); assert.equal(await page.locator('.lr-pop').count(), 0);
  if (touch) { await press(button('More')); assert.deepEqual(await clashes(page), [], tag + ' More'); await press(button('Less')); }
  await press(button('Scroll')); assert.equal(await page.locator('.la-bar.open').count(), 0, tag + ': Scroll stops Listen'); await press(button('Listen')); assert.equal(await page.locator('#cpa-strip.show').count(), 0, tag + ': Listen stops Scroll');
  await press(bar('close')); assert.equal(await on(), ''); assert.deepEqual(errors, [], tag); await context.close();
}

async function whatIsRead(browser, BASE, mod) {
  const { context, page } = await open(browser, BASE, 'desktop', mod), q = await page.evaluate(() => SQLListen.queue()), all = q.join('\n');
  assert.ok(q.length > 60, mod + ': ' + q.length); assert.doesNotMatch(all, /Run query|Reset data|Mark as done|Not tried|To do$|You are here|Start the check|SQLite · dvdrental/m, mod);
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('.lr-s')].filter(s => s.closest('pre,.playground,.funnel-wrap')).length), 0);
  const s = await page.evaluate(() => ['c.first_name >= 5', 'COUNT(*) <> 0', 'see e.g. this', 'Modules 1–3 — done', 'a = b', '\\copy 10 × 14'].map(SQLListen.spoken));
  assert.deepEqual(s, ['c dot first name greater than or equal to 5', 'COUNT( star ) not equal to 0', 'see e.g. this', 'Modules 1 to 3, done', 'a equals b', 'copy 10 times 14']);
  if (process.env.SHOW) console.log(mod, q.length, JSON.stringify(await page.evaluate(() => SQLListen.queue().map(SQLListen.spoken).slice(0, 400)), null, 0));
  await context.close();
}

async function tapToSave(browser, BASE, screen) {
  const { context, page, errors, go, touch } = await open(browser, BASE, screen, '04'), tag = 'tap ' + screen, press = l => (touch ? l.tap() : l.click());
  const marks = () => page.evaluate(() => Object.keys(localStorage).filter(k => /^cpx|^crs|resume/i.test(k)).map(k => localStorage.getItem(k)).join('')), before = await marks();
  const s = page.locator('.bk-main p .lr-s').nth(6), id = await s.getAttribute('data-id'), text = await page.evaluate(i => LR_UI.sentences[i].text, id);
  await s.scrollIntoViewIfNeeded(); await press(s); await page.locator('.lr-pop').waitFor();
  assert.equal(await marks(), before, tag + ': a tap alone saves nothing'); assert.deepEqual(await fit(page), [], tag);
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, screen + '-tap.png') });
  await press(s); await page.waitForTimeout(80); assert.equal(await page.locator('.lr-pop').count(), 0, tag + ': a second tap puts it away');
  await press(s); await press(page.locator('.lr-pop')); await page.locator('#cpx-rsmenu').waitFor();
  assert.ok((await page.locator('#cpx-rsmenu').innerText()).includes(text.slice(0, 60)), tag + ': offers colours for that sentence');
  await page.waitForTimeout(400); if (SHOTS) await page.screenshot({ path: path.join(SHOTS, screen + '-tap-colour.png') });
  await press(page.locator('#cpx-rsmenu [data-add]').first()); await page.locator('.cpx-ribbon:visible').first().waitFor();
  assert.ok((await marks()).includes(JSON.stringify(text.slice(0, 40)).slice(1, -1)), tag + ': saved with the other bookmarks');
  await go(); await page.locator('.cpx-ribbon:visible').first().waitFor();
  const y = await page.evaluate(i => Math.abs(document.querySelector('.cpx-ribbon').getBoundingClientRect().top - LR_UI.sentences[i].els[0].getBoundingClientRect().top), id); assert.ok(y < 20, tag + ': painted at the sentence after a reload, off by ' + y);
  await page.locator(`.lr-s[data-id="${id}"]`).first().scrollIntoViewIfNeeded(); await press(page.locator(`.lr-s[data-id="${id}"]`).first()); await page.waitForTimeout(150);
  assert.ok(await page.locator('#cpx-pop').isVisible() && !await page.locator('.lr-pop').count(), tag + ': tapping a saved sentence opens its bookmark');
  assert.deepEqual(errors, [], tag); await context.close();
}

/* Scroll, Pace and Sign in come from other scripts: whichever loads last, the buttons keep their places */
async function lateScript(browser, BASE, screen, late) {
  const { context, page } = await open(browser, BASE, screen, '04', false, late), more = page.locator('.lr-ui .lr-more');
  if (screen !== 'desktop') await more.tap();
  assert.deepEqual((await labels(page)).slice(-2), screen === 'desktop' ? ['Module 3', 'Module 5'] : screen === 'phone' ? ['Pace', 'Sign in'] : ['Auto', 'Pace'], screen + ' with ' + late + ' late');
  await context.close();
}

/* a bookmark and a highlight made before this file existed are painted at the same words with it */
async function olderMarks(browser, BASE) {
  const { context, page, go } = await open(browser, BASE, 'desktop', '05', true), P = 40;
  const pick = () => page.evaluate(n => { const p = document.querySelectorAll('.bk-main p')[n], r = document.createRange(); p.scrollIntoView({ block: 'center' }); r.selectNodeContents(p); getSelection().removeAllRanges(); getSelection().addRange(r); }, P);
  await pick(); await page.locator('#cpx-tools [data-k="hl"]').click(); await page.waitForTimeout(300); await pick(); await page.locator('#cpx-tools [data-c]').first().click(); await page.waitForTimeout(500);
  const spots = () => page.evaluate(n => { const o = document.querySelectorAll('.bk-main p')[n].getBoundingClientRect(); return [...document.querySelectorAll('#cpx-layer *')].filter(e => e.getClientRects().length).map(e => { const b = e.getBoundingClientRect(); return [Math.round(b.left - o.left), Math.round(b.top - o.top), Math.round(b.width)]; }); }, P);
  const a = await spots(); assert.ok(a.length >= 3, 'older marks painted: ' + a.length);
  await context.unroute(/lesson-reader\.js/); await go(); await page.waitForTimeout(700);
  assert.ok(await page.locator('.lr-s').count() > 50); assert.deepEqual(await spots(), a, 'older marks moved'); await context.close();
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
  for (const s of ['phone', 'desktop']) jobs.push(() => listen(browser, BASE, s), () => tapToSave(browser, BASE, s));
  for (const s of ['phone', 'tablet', 'desktop']) for (const l of [/autoscroll\.js/, /reading-sync\.js/]) jobs.push(() => lateScript(browser, BASE, s, l));
  jobs.push(() => olderMarks(browser, BASE));
  for (const m of mods) jobs.push(() => whatIsRead(browser, BASE, m));
  for (const m of mods) jobs.push(() => marksDoNotMove(browser, BASE, m));
  const failed = [];
  try { await Promise.all([0, 1, 2, 3].map(async () => { let j; while ((j = jobs.shift())) await j().catch(e => failed.push(e)); })); }
  finally { await browser.close(); server.close(); }
  if (failed.length) { failed.forEach(e => console.error(e)); process.exit(1); }
  console.log('SQL lesson toolbar checks passed: 10 modules on 4 screens, every button, Listen, tap to save, saved marks unmoved');
})().catch(e => { console.error(e); process.exit(1); });
