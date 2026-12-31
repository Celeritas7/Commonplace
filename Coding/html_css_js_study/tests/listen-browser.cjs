'use strict';
// Listen (studio-listen.js) and coloured bookmarks from selected text in Saved (studio-reader.js, extras.js).
// The voice is a stand-in: no real speech is heard here.
// Real Chromium/WebKit; the login gate is stubbed only in this test context. Not a physical iPad test.
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const assert = require('node:assert/strict');
let playwright;
try { playwright = require('playwright'); }
catch (_) { playwright = require(path.join(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES || '/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules', 'playwright')); }
const ROOT = path.resolve(__dirname, '../../..');
const engine = process.env.BROWSER || 'chromium';
const APP = '/Commonplace/Coding/html_css_js_study/index.html';
const KEY = 'commonplace_web_studio_v1';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png' };
let server, origin, browser;

async function startServer() {
  server = http.createServer((req, res) => {
    let file;
    try { file = path.resolve(ROOT, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname.replace(/^\/Commonplace(?=\/)/, ''))); }
    catch (_) { res.writeHead(400).end(); return; }
    if (!file.startsWith(ROOT + path.sep) && file !== ROOT) { res.writeHead(403).end(); return; }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404).end('not found'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  origin = 'http://127.0.0.1:' + server.address().port;
}
const FAKE_SPEECH = () => {
  const said = window.__said = []; let cur = null, timer = null;
  const voices = [{ name: 'Robot', lang: 'en-US' }, { name: 'Ava Online (Natural)', lang: 'en-US' }, { name: 'Klara', lang: 'de-DE' }];
  Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, value: function (text) { this.text = text; } });
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { getVoices: () => voices.slice(), addEventListener() {}, resume() {},
    speak(u) { cur = u; said.push({ text: u.text, rate: u.rate, voice: u.voice && u.voice.name }); timer = setTimeout(() => { if (cur === u && !window.__hold) { cur = null; u.onend({}); } }, 40); },
    cancel() { clearTimeout(timer); cur = null; } } });
};
async function open(options, voice = true) {
  const context = await browser.newContext(options);
  await context.route('**/_lib/gate.js', route => route.fulfill({ status: 200, contentType: 'text/javascript', body: '/* synthetic test gate; never used in production */ sessionStorage.getItem("web-studio-at-home")||sessionStorage.setItem("web-studio-at-home","0")' }));
  await context.addInitScript(voice ? FAKE_SPEECH : () => { Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: undefined }); });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(origin + APP);
  await page.waitForSelector('#wb-prose .wb-s');
  await page.waitForFunction(() => document.getElementById('cpa-pill') && document.getElementById('cpx-rs'), null, { timeout: 15000 });
  return { context, page, errors };
}
const lesson = page => page.evaluate(k => JSON.parse(localStorage.getItem(k) || '{}').lessons?.['html-elements'] || {}, KEY);
const saved = page => page.evaluate(k => JSON.parse(localStorage.getItem(k) || '{}'), KEY);

const listenBtn = '#wb-bar [data-bar="listen"]';
const said = page => page.evaluate(() => window.__said.map(s => s.text));
const now = page => page.evaluate(() => [...document.querySelectorAll('.wb-said')].map(e => e.textContent).join(''));

async function listen(width, height) {
  const { context, page, errors } = await open({ viewport: { width, height }, hasTouch: width < 820 });
  try {
    // Starts where the reader is, moves on by itself and highlights what it says
    await page.evaluate(() => { window.__hold = true; document.querySelector('.wb-toc [data-part="1"]').click(); });
    await page.waitForFunction(() => document.getElementById('wb-place-text').textContent === '2 / 8');
    await page.click(listenBtn); await page.waitForFunction(() => window.__said.length === 1);
    assert.equal((await said(page))[0], 'The mental model', 'starts at the part on screen');
    assert.equal(await now(page), 'The mental model');
    assert.equal(await page.evaluate(() => window.__said[0].voice), 'Ava Online (Natural)', 'the best English voice is chosen');
    assert.deepEqual(await page.locator('#wb-listen option').allTextContents(), ['Robot', 'Ava Online (Natural)'], 'only English voices are offered');
    await page.evaluate(() => { window.__hold = false; }); await page.click('#wb-listen [data-listen="next"]');
    await page.waitForFunction(() => window.__said.length >= 4);

    // a voice that keeps failing stops, instead of racing through the lesson
    await page.evaluate(() => { window.__speak = speechSynthesis.speak; speechSynthesis.speak = u => { window.__said.push({ text: u.text }); setTimeout(() => u.onerror({ error: 'synthesis-failed' }), 5); }; });
    await page.waitForFunction(() => document.querySelector('.wb-listen-n').textContent === 'No voice');
    assert.equal(await page.getAttribute('#wb-listen [data-listen="play"]', 'aria-label'), 'Play');
    await page.evaluate(() => { speechSynthesis.speak = window.__speak; }); await page.click('#wb-listen [data-listen="play"]');
    await page.waitForFunction(() => window.__said.at(-1).voice);

    // the player fits the screen, over nothing
    await page.click('#wb-listen [data-listen="play"]');
    const clash = await page.evaluate(() => {
      const box = e => e.getBoundingClientRect(), p = box(document.getElementById('wb-listen')), hits = [];
      if (p.left < 0 || p.right > innerWidth) hits.push('off screen');
      for (const id of ['wb-bar', 'cpx-fab', 'web-site-nav']) { const e = document.getElementById(id); if (!e.getClientRects().length) continue; const r = box(e); if (p.left < r.right - 1 && r.left < p.right - 1 && p.top < r.bottom - 1 && r.top < p.bottom - 1) hits.push(id); }
      document.querySelectorAll('#wb-listen button').forEach(b => { if (box(b).width < 44 || box(b).height < 44) hits.push('small button'); });
      document.querySelectorAll('#wb-bar button').forEach(b => { const l = b.querySelector('.wb-bar-label'); if (b.getClientRects().length && l.scrollWidth > l.clientWidth + 1) hits.push('cut label ' + l.textContent); });
      if (document.documentElement.scrollWidth > innerWidth + 1) hits.push('sideways scroll');
      return hits;
    });
    assert.deepEqual(clash, []);

    // Pause holds the place; speed is kept and shared with the Python lessons
    const count = (await said(page)).length; await page.waitForTimeout(250);
    assert.equal((await said(page)).length, count, 'paused');
    await page.click('#wb-listen [data-listen="rate"]');
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('lr:audio')).rate), 1.15);

    // Tapping a sentence reads on from it, and offers no bookmark
    await page.evaluate(() => { window.__hold = true; });
    const target = page.locator('[data-read-part="1"] .wb-s').nth(2); await target.evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await target.click({ position: { x: 5, y: 5 } });
    await page.waitForFunction(n => window.__said.length === n + 1, count);
    assert.ok((await now(page)).includes(await target.textContent())); assert.equal(await page.evaluate(() => window.__said.at(-1).rate), 1.15);
    assert.ok(await page.locator('.wb-sentence-pop').evaluate(e => e.hidden));

    // Listen and Scroll take turns; opening another lesson or leaving stops it
    await page.click('#wb-bar [data-bar="scroll"]');
    assert.equal(await page.evaluate(() => WebStudioListen.active()), false); assert.equal(await page.isVisible('#wb-listen'), false);
    assert.equal(await page.locator('.wb-said').count(), 0);
    await page.click(listenBtn); assert.equal(await page.evaluate(() => window.CPAutoScroll.state), 'off', 'Listen stops Scroll');
    assert.equal(await page.textContent(listenBtn + ' .wb-bar-label'), 'Stop');
    await page.evaluate(() => document.querySelector('#web-book [data-language="css"]').click());
    await page.waitForFunction(() => !WebStudioListen.active());
    await page.click(listenBtn); await page.evaluate(() => document.querySelector('.wb-app-tabs [data-view="practice"]').click());
    await page.waitForFunction(() => !WebStudioListen.active() && document.getElementById('wb-listen').hidden);
    assert.deepEqual(errors, []);
    console.log('PASS ' + engine + ': Listen reads on from the part on screen, pauses, follows a tap and takes turns with Scroll at ' + width + 'px');
  } finally { await context.close(); }
}

async function words() {
  const { context, page, errors } = await open({ viewport: { width: 1180, height: 820 } });
  try {
    const cases = { 'Use <h1> once.': 'Use h1 tag once.', 'End with </p>.': 'End with closing p tag.', 'The .card rule and #counter': 'The dot card rule and hash counter',
      'a === b && c !== d': 'a strictly equals b and c is not equal to d', 'Call res.send() now.': 'Call res dot send now.', 'Run git log --oneline': 'Run git log dash dash oneline', 'It works. Then stop.': 'It works. Then stop.' };
    for (const [from, to] of Object.entries(cases)) assert.equal(await page.evaluate(t => WebStudioListen.spoken(t), from), to);
    // every lesson has a whole queue in page order, with no code blocks, and nothing left that a voice would spell out
    const keys = await page.evaluate(() => Object.entries(WebStudioLessons.chapters).filter(([k, c]) => c.id === k).map(([k]) => k).concat('html', 'css', 'js'));
    for (const key of new Set(keys)) {
      const q = await page.evaluate(k => { document.querySelector('#web-book [data-view=library]').click(); document.querySelector('#wb-shelf [data-lesson="' + k + '"]').click();
        const units = WebStudioListen.queue(); return { heads: units.filter(u => u.els[0].tagName === 'H2').map(u => u.text), n: units.length, code: units.filter(u => u.els[0].closest('pre, .wb-run, .wb-drills, .wb-match')).length, odd: units.map(u => WebStudioListen.spoken(u.text)).filter(t => !t || /[<>{}=_`]/.test(t)) }; }, key);
      assert.deepEqual(q.heads, ['Why this matters', 'The mental model', 'Walk-through', 'Try it', 'Predict the output', 'Common mistakes', 'Your turn', 'Quick recap'], key);
      assert.ok(q.n > 25, key + ' reads ' + q.n); assert.equal(q.code, 0); assert.deepEqual(q.odd, [], key);
    }
    assert.deepEqual(errors, []);
    console.log('PASS ' + engine + ': all ' + new Set(keys).size + ' lessons read in order, with tags and code words spoken as words');
  } finally { await context.close(); }
  const mute = await open({ viewport: { width: 390, height: 844 }, hasTouch: true }, false);
  try { assert.equal(await mute.page.isVisible(listenBtn), false, 'no Listen button without a voice'); assert.ok(await mute.page.isVisible('#wb-bar [data-bar="saved"]')); assert.deepEqual(mute.errors, []); }
  finally { await mute.context.close(); }
}

async function selected() {
  const { context, page, errors } = await open({ viewport: { width: 1180, height: 820 } });
  try {
    // Select part of a sentence, pick a colour: it is in Saved, with its lesson and part
    const text = await page.evaluate(() => {
      const s = [...document.querySelectorAll('[data-read-part="3"] .wb-s')].find(e => e.textContent.length > 30), r = document.createRange(); s.scrollIntoView({ block: 'center', behavior: 'instant' });
      r.setStart(s.firstChild, 0); r.setEnd(s.firstChild, 24); getSelection().removeAllRanges(); getSelection().addRange(r); return r.toString().trim();
    });
    await page.click('#cpx-tools [data-c="blue"]');
    await page.waitForFunction(() => document.getElementById('wb-saved-count').textContent === '1');
    const study = await page.evaluate(k => localStorage.getItem(k), KEY);
    // Tapping a sentence offers the same colours for all of it
    const tap = page.locator('[data-read-part="0"] .wb-s').first(); await tap.click(); await page.click('.wb-sentence-pop [data-colour]');
    await page.click('#cpx-tools [data-c="amber"]');
    await page.waitForFunction(() => document.getElementById('wb-saved-count').textContent === '2');
    // tapping its coloured line opens that bookmark, not a second popover
    await page.waitForTimeout(400);
    const both = await tap.evaluate(async e => { const r = e.getClientRects()[0]; e.dispatchEvent(new MouseEvent('click', { view: window, bubbles: true, cancelable: true, clientX: r.left + 20, clientY: r.top + r.height / 2 })); await null;
      return { colours: !!document.getElementById('cpx-pop'), sentence: !document.querySelector('.wb-sentence-pop').hidden }; });
    assert.deepEqual(both, { colours: true, sentence: false }, 'only the colour editor opens, at once');
    await page.keyboard.press('Escape'); await page.evaluate(() => document.getElementById('cpx-pop')?.remove());

    // From another lesson, Saved opens the right lesson and part
    await page.evaluate(() => { scrollTo({ top: 0, behavior: 'instant' }); document.querySelector('#web-book [data-language="css"]').click(); });
    await page.click('#wb-bar [data-bar="saved"]');
    const row = page.locator('[data-colour-go]').filter({ hasText: text }); assert.match(await row.textContent(), /part 4/i);
    await row.click();
    await page.waitForFunction(() => document.getElementById('web-book').dataset.lesson === 'html' && document.getElementById('wb-place-text').textContent === '4 / 8');
    assert.ok(await page.evaluate(t => { const s = [...document.querySelectorAll('[data-read-part="3"] .wb-s')].find(e => e.textContent.includes(t)).getBoundingClientRect(); return s.top > 44 && s.bottom < innerHeight; }, text), 'the words are on screen');
    assert.deepEqual(JSON.parse(study || '{}').lessons?.['html-elements']?.flags || [], [], 'colours stay in the shared layer');
    // removing it there takes it out of Saved
    await page.evaluate(() => { document.getElementById('cpx-rs').click(); }); await page.locator('#cpx-rsmenu [data-rm]').first().click();
    await page.waitForFunction(() => document.getElementById('wb-saved-count').textContent === '1');
    assert.deepEqual(errors, []);
    console.log('PASS ' + engine + ': bookmarks made by selecting text are listed in Saved and open their lesson and part (physical iPad NOT TESTED)');
  } finally { await context.close(); }
}

(async () => {
  await startServer();
  browser = await playwright[engine].launch();
  try { await listen(320, 640); await listen(390, 844); await listen(1180, 820); await words(); await selected(); }
  finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
