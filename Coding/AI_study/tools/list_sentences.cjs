#!/usr/bin/env node
/* Writes tools/audio-sentences.json: what ▶ Listen reads in every note and chapter, taken from the player itself
   (window.AIListen.queue in a headless browser), so the recordings match it exactly. gen_audio.py records this list.
   Run after a note or chapter changes. With --check it only says whether the file is up to date.
   Needs Playwright (on this cloud machine it is installed; the PC does not need to run this). */
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..', '..'), OUT = path.join(__dirname, 'audio-sentences.json');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.ipynb': 'application/json', '.woff2': 'font/woff2', '.woff': 'font/woff' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, path.normalize(p));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const A = 'http://127.0.0.1:' + server.address().port + '/Coding/AI_study/';
  const browser = await chromium.launch();
  const open = async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => (r.request().url().startsWith(A.split('/Coding')[0]) ? r.continue() : r.abort()));
    await ctx.addInitScript(() => { Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => [], cancel() {}, addEventListener() {} }, configurable: true }); window.SpeechSynthesisUtterance = function () {}; });
    return ctx;
  };
  const first = await (await open()).newPage();
  await first.goto(A + 'index.html'); await first.waitForFunction(() => window.AI_NOTES && window.AI_CHAPTERS);
  const keys = await first.evaluate(() => AI_NOTES.flatMap((g) => g.items.map((n) => 'notes/' + n[1])).concat(AI_CHAPTERS.map((c) => 'nb=' + c.file)));
  const found = {}; let next = 0;
  await Promise.all([0, 1, 2, 3].map(async () => {
    const page = await (await open()).newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
    while (next < keys.length) {
      const key = keys[next++], nb = key.startsWith('nb=');
      await page.goto('about:blank');
      await page.goto(A + (nb ? 'book/reader.html?nb=' + encodeURIComponent(key.slice(3)) : key));
      await page.waitForFunction(() => window.AIListen && (!document.getElementById('app') || document.querySelector('#app .section')));
      if (nb) await page.evaluate(() => document.querySelector('[data-pref="view"][data-val="page"]').click());
      await page.evaluate(async () => { await document.fonts.ready; if (window.MathJax && MathJax.startup) await MathJax.startup.promise; });
      await page.waitForTimeout(nb ? 500 : 1500);
      found[key] = await page.evaluate(() => AIListen.queue());
      if (errors.length) throw new Error(key + ': ' + errors[0]);
    }
  }));
  await browser.close(); server.close();
  const text = '{\n' + keys.map((k) => JSON.stringify(k) + ': [\n' + found[k].map((s) => ' ' + JSON.stringify(s)).join(',\n') + '\n]').join(',\n') + '\n}\n';
  const all = keys.flatMap((k) => found[k]);
  console.log(keys.length + ' pages, ' + all.length + ' sentences, ' + all.join('').length.toLocaleString('en') + ' characters');
  if (process.argv.includes('--check')) {
    const same = fs.existsSync(OUT) && fs.readFileSync(OUT, 'utf8') === text;
    console.log(same ? 'audio-sentences.json is up to date' : 'audio-sentences.json is OUT OF DATE: run node Coding/AI_study/tools/list_sentences.cjs');
    process.exit(same ? 0 : 1);
  }
  fs.writeFileSync(OUT, text);
})().catch((e) => { console.error(e.message); process.exit(1); });
