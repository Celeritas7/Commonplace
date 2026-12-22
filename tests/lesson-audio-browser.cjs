#!/usr/bin/env node
/* Browser checks for ▶ Listen (Coding/Python/lib/lesson-audio.js) on a phone (Pixel 7, touch) and on desktop, against
   the repo served on 127.0.0.1. Needs Playwright: NODE_PATH=/tmp/login-tests/node_modules.
   Headless Chromium has no voices, so speechSynthesis is replaced by a recorder that "speaks" each utterance in 40 ms.
   Covers: the Listen button in the lesson toolbar; it starts at the sentence on screen and reads on in page order;
   the sentence being read is highlighted; code blocks are never read; pause, resume, previous, next; speed changes
   the utterance rate and is remembered; tapping a sentence reads from there; ✕ stops and clears the highlight;
   no page errors. Screenshots go to $QC_SHOTS (default /tmp/qc-shots). */
'use strict';
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const ROOT = path.join(__dirname, '..');
const SHOTS = process.env.QC_SHOTS || '/tmp/qc-shots';
fs.mkdirSync(SHOTS, { recursive: true });
const PAGE = '/Coding/Python/lessons/Py_Lesson_1_2.html';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, path.normalize(p));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(f).pipe(res);
});

/* a stand-in for the browser's speech engine: records what is spoken, ends each utterance after 40 ms */
const FAKE_SPEECH = () => {
  const said = []; let cur = null, timer = null, paused = false;
  const voices = [{ name: 'Robot Voice', lang: 'en-US', localService: true, default: true }, { name: 'Microsoft Ava Online (Natural)', lang: 'en-US', localService: false, default: false }];
  function SpeechSynthesisUtterance(text) { this.text = text; this.rate = 1; this.voice = null; this.lang = ''; }
  const synth = {
    getVoices: () => voices.slice(), speaking: false, pending: false, paused: false,
    speak(u) { cur = u; said.push({ text: u.text, rate: u.rate, voice: u.voice && u.voice.name }); timer = setTimeout(() => { if (cur === u && !paused) { cur = null; u.onend && u.onend({}); } }, 40); },
    cancel() { clearTimeout(timer); const u = cur; cur = null; if (u && u.onerror) u.onerror({ error: 'interrupted' }); },
    pause() { paused = true; }, resume() { paused = false; },
    addEventListener() {}, onvoiceschanged: null
  };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
  window.SpeechSynthesisUtterance = SpeechSynthesisUtterance;
  window.__said = said;
};

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({ headless: true });
  try {
    for (const [name, opts] of [['phone (Pixel 7)', devices['Pixel 7']], ['desktop', { viewport: { width: 1280, height: 860 } }]]) {
      const tag = name.split(' ')[0];
      const context = await browser.newContext({ ...opts, serviceWorkers: 'block' });
      await context.route(u => !u.href.startsWith(BASE), r => r.abort());
      await context.addInitScript(FAKE_SPEECH);
      const errors = [];
      const page = await context.newPage();
      page.on('pageerror', e => errors.push(tag + ' page error: ' + e.message));
      page.on('response', r => { if (r.url().startsWith(BASE) && r.status() >= 400 && !r.url().endsWith('/favicon.ico')) errors.push(tag + ' HTTP ' + r.status() + ' for ' + r.url()); });
      const press = async loc => (opts.hasTouch ? loc.tap() : loc.click());
      const said = () => page.evaluate(() => window.__said.map(s => s.text));
      const codeText = () => page.evaluate(() => [...document.querySelectorAll('.code, pre')].map(e => e.textContent.replace(/\s+/g, ' ').trim()).filter(t => t.length > 12));

      await page.goto(BASE + PAGE);
      const listen = page.locator('.lr-ui button.lr-listen');
      await listen.waitFor({ timeout: 30000 });
      assert.equal(await listen.getAttribute('aria-label'), 'Listen');

      /* ---- 1. starts at the sentence on screen and reads on ---- */
      await page.evaluate(() => { const h = [...document.querySelectorAll('h2')].find(x => x.textContent.trim() === 'The mental model'); window.scrollTo(0, h.getBoundingClientRect().top + scrollY - 80); });
      await page.waitForTimeout(200);
      await press(listen);
      await page.locator('.la-bar.open').waitFor();
      await page.waitForFunction(() => window.__said.length >= 4, null, { timeout: 5000 });
      let s = await said();
      assert.equal(s[0], 'The mental model', 'reading starts at the heading on screen, not at the top: ' + JSON.stringify(s[0]));
      assert.equal(s[1], 'Three numeric types, and you will use two of them.');
      assert.ok(await page.locator('.la-on, .la-on-h').count() > 0, 'the sentence being read is highlighted');
      assert.equal(await listen.getAttribute('aria-label'), 'Stop');
      await page.screenshot({ path: path.join(SHOTS, tag + '-listen.png') });
      console.log('PASS ' + name + ': Listen starts at the sentence on screen, reads on, highlights it');

      /* ---- 2. pause / resume / previous / next ---- */
      await press(page.locator('.la-bar .la-play'));
      const n1 = (await said()).length; await page.waitForTimeout(250);
      assert.equal((await said()).length, n1, 'nothing more is spoken while paused');
      assert.equal(await page.locator('.la-bar .la-play').getAttribute('aria-label'), 'Play');
      const pos = await page.locator('.la-bar .la-n').innerText();
      await press(page.locator('.la-bar .la-next'));
      assert.notEqual(await page.locator('.la-bar .la-n').innerText(), pos, 'next moves on while paused');
      await press(page.locator('.la-bar .la-prev'));
      assert.equal(await page.locator('.la-bar .la-n').innerText(), pos, 'previous moves back');
      await press(page.locator('.la-bar .la-play'));
      await page.waitForFunction(n => window.__said.length > n, n1, { timeout: 3000 });
      console.log('PASS ' + name + ': pause stops speech; previous / next move; play resumes');

      /* ---- 3. speed: applied to the next utterance and remembered ---- */
      await press(page.locator('.la-bar .la-rate'));   // 1 -> 1.15
      await page.waitForFunction(() => window.__said.some(x => x.rate === 1.15), null, { timeout: 3000 });
      assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('lr:audio')).rate), 1.15);
      assert.equal(await page.evaluate(() => window.__said[window.__said.length - 1].voice), 'Microsoft Ava Online (Natural)', 'a "Natural" voice is chosen over a plain one');
      console.log('PASS ' + name + ': speed changes the rate and is remembered; the better voice is picked');

      /* ---- 4. tap a sentence to read from there ---- */
      const target = 'And two divisions, which is the thing to fix in your fingers:';
      await press(page.locator('.lr-s', { hasText: 'And two divisions' }).first());
      await page.waitForFunction(t => window.__said.some(x => x.text === t), target, { timeout: 3000 });
      console.log('PASS ' + name + ': tapping a sentence reads from there');

      /* ---- 5. reads to the end; code is never spoken ---- */
      await page.evaluate(() => { const r = JSON.parse(localStorage.getItem('lr:audio')); r.rate = 1.3; localStorage.setItem('lr:audio', JSON.stringify(r)); });
      await page.waitForFunction(() => document.querySelector('.la-bar .la-n').textContent === 'end', null, { timeout: 30000 });
      s = await said();
      const code = await codeText();
      for (const c of code) assert.ok(!s.some(t => t.length > 12 && c.includes(t.trim()) && t.trim().length > 25 && /[=()]/.test(t)), 'code is not read: ' + c.slice(0, 60));
      assert.ok(!s.some(t => /^\s*(print|def |>>>)/.test(t)), 'no code lines read');
      console.log('PASS ' + name + ': reads to the end of the lesson (' + s.length + ' utterances), skips code blocks');

      /* ---- 6. ✕ stops and clears ---- */
      await press(page.locator('.la-bar .la-close'));
      assert.equal(await page.locator('.la-bar.open').count(), 0);
      assert.equal(await page.locator('.la-on, .la-on-h').count(), 0, 'highlight cleared');
      assert.equal(await listen.getAttribute('aria-label'), 'Listen');
      if (opts.hasTouch) assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scroll on the phone');
      console.log('PASS ' + name + ': ✕ stops and clears the highlight');

      assert.deepEqual(errors, [], 'no page errors');
      console.log('PASS ' + name + ': no page errors');
      await context.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
  console.log('lesson audio browser checks passed');
})().catch(e => { console.error(e); process.exit(1); });
