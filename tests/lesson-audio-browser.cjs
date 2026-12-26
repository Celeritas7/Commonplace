#!/usr/bin/env node
/* Browser checks for ▶ Listen (Coding/Python/lib/lesson-audio.js) on a phone (Pixel 7, touch) and on desktop, against
   the repo served on 127.0.0.1. Needs Playwright: NODE_PATH=/tmp/login-tests/node_modules.
   Headless Chromium has no voices, so speechSynthesis is replaced by a recorder that "speaks" each utterance in 40 ms.
   Covers: the Listen button in the lesson toolbar; it starts at the sentence on screen and reads on in page order;
   the sentence being read is highlighted; code blocks are never read; pause, resume, previous, next; speed changes
   the utterance rate and is remembered; tapping a sentence reads from there; ✕ stops and clears the highlight;
   no page errors. Screenshots go to $QC_SHOTS (default /tmp/qc-shots).
   Recorded voice (phase 2): in every lesson, with quiz answers shown, the browser reads exactly the sentences and
   hashes that Coding/Python/tools/lesson_sentences.py gives (the clips gen_lesson_audio.py makes). With a stand-in
   clips.json: a listed lesson plays clips, falls back to the built-in voice for a sentence with no clip or a clip that
   fails, keeps speed changes on the clip, and switches to a device voice when one is picked; an unlisted lesson
   uses the built-in voice. Words in neighbouring styled pieces stay apart, and "M. A. Ganesh" is one sentence, without
   changing the sentence numbers that saved flags use. Media playback is replaced by a recorder too. */
'use strict';
const { chromium, devices } = require('playwright');
const { execFileSync } = require('child_process');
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
  /* media: record each clip played, "end" it after 40 ms; a clip listed in __badClips fails to load */
  window.__played = []; window.__badClips = window.__badClips || [];
  HTMLMediaElement.prototype.play = function () {
    clearTimeout(this.__t); const src = this.src;
    if (window.__badClips.some(h => src.endsWith('/' + h + '.mp3'))) {
      this.__t = setTimeout(() => this.dispatchEvent(new Event('error')), 5);
      return Promise.reject(new DOMException('no clip', 'NotSupportedError'));
    }
    window.__played.push({ src, rate: this.playbackRate });
    this.__t = setTimeout(() => { if (this.src === src) this.dispatchEvent(new Event('ended')); }, 40);
    return Promise.resolve();
  };
  HTMLMediaElement.prototype.pause = function () { clearTimeout(this.__t); };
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

    /* ---- recorded voice: the browser and lesson_sentences.py agree on every lesson ---- */
    const py = JSON.parse(execFileSync('python3', [path.join(ROOT, 'Coding/Python/tools/lesson_sentences.py'), '--json'], { encoding: 'utf8', maxBuffer: 1 << 26 }));
    {
      const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
      await context.route(u => !u.href.startsWith(BASE), r => r.abort());
      await context.addInitScript(FAKE_SPEECH);
      let n = 0;
      for (const f of Object.keys(py)) {
        const page = await context.newPage();
        await page.goto(BASE + '/Coding/Python/lessons/' + f);
        await page.waitForFunction(() => window.CPLessonAudio, null, { timeout: 30000 });
        const got = await page.evaluate(async () => {
          document.querySelectorAll('.reveal').forEach(e => e.classList.add('show'));   // quiz answers can be read once shown
          window.CPLessonAudio.open();   // the first open can wait for clips.json (blocked here, so it fails at once)
          for (let i = 0; i < 100 && !document.querySelector('.la-bar.open'); i++) await new Promise(r => setTimeout(r, 50));
          const h = window.CPLessonAudio.hashes(); window.CPLessonAudio.close(); return h;
        });
        assert.deepEqual(got, py[f].map(r => r[0]), f + ': the browser reads the sentences lesson_sentences.py lists');
        n += got.length; await page.close();
      }
      await context.close();
      console.log('PASS recorded voice: browser and lesson_sentences.py agree on all ' + Object.keys(py).length + ' lessons (' + n + ' sentences)');
    }

    /* ---- words stay apart; initials do not end a sentence; sentence numbers (saved flags) are as before ---- */
    {
      const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
      await context.route(u => !u.href.startsWith(BASE), r => r.abort());
      await context.addInitScript(FAKE_SPEECH);
      const page = await context.newPage();
      const open = async n => {
        await page.goto(BASE + '/Coding/Python/lessons/Py_Lesson_' + n + '.html');
        await page.waitForFunction(() => window.CPLessonAudio, null, { timeout: 30000 });
        await page.click('.lr-ui button.lr-listen');
        await page.locator('.la-bar.open').waitFor();
        await page.click('.la-bar .la-play');   // pause
        return page.evaluate(() => window.CPLessonAudio.queue().map(t => t.replace(/\s+/g, ' ').trim()));
      };
      let q = await open('1_1');
      assert.ok(q.some(t => t.startsWith('b = a never copies')), 'a space between two styled pieces is kept');
      assert.ok(!q.some(t => /anever|appendmutates|names\.x/.test(t)), 'no words run together');
      await page.locator('.lr-s', { hasText: 're-ties a name;' }).first().click();
      await page.waitForFunction(() => window.__said.some(x => x.text === '= re-ties a name; mutating methods like dot append change the object everyone can see.'), null, { timeout: 3000 });
      q = await open('1_4');
      const name = q.filter(t => t.includes('Ganesh" and returns'));
      assert.equal(name.length, 1);
      assert.match(name[0], /returns "M\. A\. Ganesh" — first letters of all but the last part, then the last part in full\.$/);
      assert.ok(!q.includes('A.'));
      const spans = page.locator('.lr-s', { hasText: /^\s*A\.\s*$/ });
      assert.equal(await spans.count(), 1, 'lesson-reader.js still wraps the initial on its own, so saved flags keep their numbers');
      await spans.click();
      await page.waitForFunction(() => window.__said.some(x => x.text.includes('"M. A. Ganesh"')), null, { timeout: 3000 });
      await context.close();
      console.log('PASS words in styled pieces stay apart; "M. A. Ganesh" is read as one sentence and can be tapped anywhere; .append() is read "dot append"');
    }

    /* ---- recorded voice: playback with a stand-in clips.json ---- */
    {
      const rows = py['Py_Lesson_1_2.html'], H = t => rows.find(r => r[1] === t)[0];
      const noClip = rows.find(r => /^Divides and rounds down/.test(r[1]))[0];
      const badClip = rows[rows.findIndex(r => r[1] === 'Three numeric types, and you will use two of them.') + 1][0];
      const clips = { name: 'Ava (recorded)', voice: 'en-US-AvaMultilingualNeural', dir: 'ava', lessons: { '1_2': '2026-12-22T00:00:00+00:00' },
        clips: rows.map(r => r[0]).filter(h => h !== noClip) };
      const context = await browser.newContext({ viewport: { width: 1280, height: 860 }, serviceWorkers: 'block' });
      await context.route(u => !u.href.startsWith(BASE), r => r.abort());
      await context.route(BASE + '/__clips/clips.json', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(clips) }));
      await context.addInitScript(b => { window.LA_CLIPS_BASE = b; window.__badClips = []; }, BASE + '/__clips/');
      await context.addInitScript(FAKE_SPEECH);
      await context.addInitScript(h => { window.__badClips.push(h); }, badClip);
      const errors = [];
      const page = await context.newPage();
      page.on('pageerror', e => errors.push('page error: ' + e.message));
      await page.goto(BASE + PAGE);
      await page.waitForFunction(() => window.CPLessonAudio && window.CPLessonAudio.recorded() === 'Ava (recorded)', null, { timeout: 10000 });
      await page.evaluate(() => { const h = [...document.querySelectorAll('h2')].find(x => x.textContent.trim() === 'The mental model'); window.scrollTo(0, h.getBoundingClientRect().top + scrollY - 80); });
      await page.waitForTimeout(200);
      await page.click('.lr-ui button.lr-listen');
      await page.waitForFunction(() => window.__played.length >= 1, null, { timeout: 5000 });
      assert.equal(await page.locator('.la-bar .la-voice').inputValue(), 'rec', 'the recorded voice is selected');
      let played = await page.evaluate(() => window.__played.map(p => p.src));
      assert.equal(played[0], BASE + '/__clips/ava/' + H('The mental model') + '.mp3', 'the heading plays its clip');
      await page.waitForFunction(() => window.__played.length >= 3, null, { timeout: 5000 });
      let said = await page.evaluate(() => window.__said.map(s => s.text));
      assert.ok(said.includes(rows.find(r => r[0] === badClip)[1]), 'a clip that fails to load is read by the built-in voice');
      assert.ok(!(await page.evaluate(() => window.__played.map(p => p.src))).some(s => s.endsWith(badClip + '.mp3')));
      console.log('PASS recorded voice: a listed lesson plays its clips; a failing clip falls back to the built-in voice');

      await page.click('.la-bar .la-rate');   // 1 -> 1.15, applied to the clip that is playing
      await page.waitForFunction(() => window.__played.some(p => p.rate === 1.15), null, { timeout: 5000 });
      await page.waitForFunction(h => window.__said.some(s => s.text === h), rows.find(r => r[0] === noClip)[1], { timeout: 20000 });
      assert.ok(!(await page.evaluate(() => window.__played.map(p => p.src))).some(s => s.endsWith(noClip + '.mp3')));
      console.log('PASS recorded voice: speed applies to clips; a sentence with no clip uses the built-in voice');

      const before = await page.evaluate(() => window.__played.length);
      await page.selectOption('.la-bar .la-voice', { label: 'Robot Voice' });
      const saidN = await page.evaluate(() => window.__said.length);
      await page.waitForFunction(n => window.__said.length > n + 1, saidN, { timeout: 5000 });
      assert.ok(await page.evaluate(n => window.__played.length <= n + 1, before), 'no more clips once a device voice is picked');
      assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('lr:audio')).device), true);
      await page.selectOption('.la-bar .la-voice', 'rec');
      const p2 = await page.evaluate(() => window.__played.length);
      await page.waitForFunction(n => window.__played.length > n, p2, { timeout: 5000 });
      console.log('PASS recorded voice: picking a device voice switches off the clips; picking it again switches them back');
      await page.click('.la-bar .la-close');

      await page.goto(BASE + '/Coding/Python/lessons/Py_Lesson_1_3.html');
      await page.waitForFunction(() => window.CPLessonAudio, null, { timeout: 30000 });
      await page.waitForTimeout(500);
      await page.click('.lr-ui button.lr-listen');
      await page.waitForFunction(() => window.__said.length >= 2, null, { timeout: 8000 });
      assert.equal(await page.evaluate(() => window.CPLessonAudio.recorded()), null);
      assert.equal(await page.evaluate(() => window.__played.length), 0, 'a lesson not in clips.json uses the built-in voice');
      assert.ok(!(await page.locator('.la-bar .la-voice option[value="rec"]').count()));
      console.log('PASS recorded voice: a lesson not in clips.json keeps the built-in voice');
      assert.deepEqual(errors, [], 'no page errors');
      await context.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
  console.log('lesson audio browser checks passed');
})().catch(e => { console.error(e); process.exit(1); });
