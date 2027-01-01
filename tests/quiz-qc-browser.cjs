#!/usr/bin/env node
/* Browser checks for the quiz QC portal, on a phone (Pixel 7, touch) and on desktop, against the repo served on
   127.0.0.1 (the login gate is skipped there). Needs Playwright: NODE_PATH=/tmp/login-tests/node_modules.
   Covers: the review page (banks, verdicts, notes, filters, warnings, Export flagged as text), ⚑ Report in a
   module quiz with the stress timer running and in a Python lesson check, the ⇅ export/import round trip
   merging cpq:qc, and no page errors. Screenshots go to $QC_SHOTS (default /tmp/qc-shots). */
'use strict';
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const vm = require('vm');
const ROOT = path.join(__dirname, '..');
const SHOTS = process.env.QC_SHOTS || '/tmp/qc-shots';
fs.mkdirSync(SHOTS, { recursive: true });
const QC = require('../_lib/quiz/qc-core.js');
const INDEX = JSON.parse(fs.readFileSync(path.join(ROOT, '_lib/quiz/banks.json'), 'utf8')).banks;

/* expected numbers, worked out here without a browser */
function loadBank(rel) { const ctx = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), ctx); return ctx.window.CP_QUIZ_BANK; }
let totalQ = 0, withWarn = 0;
const ids = {};
INDEX.forEach(b => {
  const list = loadBank(b.path), issues = QC.lintBank(list);
  totalQ += list.length;
  list.forEach((q, i) => { if (issues.some(x => x.i === i)) withWarn++; });
  ids[b.path] = list.map(q => QC.qid(b.path, q));
});
const PY11 = 'Coding/Python/lessons/quiz/Py_Lesson_1_1.js', SQL1 = 'Coding/sql/The Modules/quiz/module-01.js';

/* a plain static server for the repo */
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

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port + '/';
  const enc = p => p.split('/').map(encodeURIComponent).join('/');
  const QC_URL = BASE + '_lib/quiz/qc.html';
  const browser = await chromium.launch({ headless: true });
  try {
    for (const [name, opts] of [['phone (Pixel 7)', devices['Pixel 7']], ['desktop', { viewport: { width: 1280, height: 860 } }]]) {
      const tag = name.split(' ')[0];
      const context = await browser.newContext({ ...opts, acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write'] });
      await context.route(u => !u.href.startsWith(BASE), r => r.abort());   // nothing leaves localhost
      const errors = [];
      context.on('page', p => watch(p));
      function watch(p) {
        p.on('pageerror', e => errors.push(tag + ' page error on ' + p.url() + ': ' + e.message));
        p.on('response', r => { if (r.url().startsWith(BASE) && r.status() >= 400 && !r.url().endsWith('/favicon.ico')) errors.push(tag + ' HTTP ' + r.status() + ' for ' + r.url()); });
        p.on('dialog', d => d.accept());
      }
      const page = await context.newPage();
      const press = async loc => (opts.hasTouch ? loc.tap() : loc.click());
      const store = () => page.evaluate(() => JSON.parse(localStorage.getItem('cpq:qc') || '{}'));

      /* ---- 1. the review page ---- */
      await page.goto(QC_URL);
      await page.waitForSelector('html[data-qc-ready]', { timeout: 30000 });
      assert.equal(await page.locator('details.bank').count(), INDEX.length, 'every bank in banks.json is listed');
      assert.deepEqual(await page.locator('h2.subject').allInnerTexts(), ['Python', 'SQL', 'Web Studio']);
      assert.equal(await page.locator('#n-all').innerText(), String(totalQ));
      assert.equal(await page.locator('#n-warn').innerText(), String(withWarn));
      assert.equal(await page.locator('#n-flagged').innerText(), '0');
      if (opts.hasTouch) assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scroll on the phone');
      await page.screenshot({ path: path.join(SHOTS, tag + '-qc-list.png') });
      console.log('PASS ' + name + ': review page lists ' + INDEX.length + ' banks, ' + totalQ + ' questions, ' + withWarn + ' with warnings');

      // open Lesson 1.1 from a link the way the quiz links to it, mark question 1 as a wrong answer with a note
      await page.goto('about:blank');
      await page.goto(QC_URL + '#' + encodeURIComponent(PY11));
      await page.waitForSelector('html[data-qc-ready]');
      const bank = page.locator('details.bank[data-path="' + PY11 + '"]');
      assert.equal(await bank.getAttribute('open'), '', 'the #hash opens that bank');
      assert.equal(await bank.locator('section.q').count(), ids[PY11].length);
      const q1 = bank.locator('section.q').first();
      assert.equal(await q1.getAttribute('data-id'), ids[PY11][0], 'page ID matches qc-core');
      await press(q1.locator('.vb[data-v="wrong"]'));
      await q1.locator('textarea.note').fill('The answer should be 5');
      let s = await store();
      assert.equal(s[ids[PY11][0]].v, 'wrong'); assert.equal(s[ids[PY11][0]].note, 'The answer should be 5');
      await press(bank.locator('section.q').nth(1).locator('.vb[data-v="fine"]'));
      assert.equal((await store())[ids[PY11][1]].v, 'fine');
      assert.match(await bank.locator('summary').innerText(), /1 flagged/);
      // a match question shows term → meaning, an mcq marks the answer
      assert.ok(await bank.locator('table.pairs').count() > 0);
      assert.ok(await bank.locator('.opts li.right').count() > 0);
      await page.screenshot({ path: path.join(SHOTS, tag + '-qc-verdicts.png'), fullPage: false });

      // filters
      await press(page.locator('#filters .chip[data-f="flagged"]'));
      assert.equal(await page.locator('#n-flagged').innerText(), '1');
      assert.equal(await page.locator('details.bank:not([hidden])').count(), 1, 'only the bank with a flag shows');
      assert.equal(await bank.locator('section.q:not([hidden])').count(), 1);
      await press(page.locator('#filters .chip[data-f="todo"]'));
      assert.equal(await page.locator('#n-todo').innerText(), String(totalQ - 2));
      assert.equal(await bank.locator('section.q:not([hidden])').count(), ids[PY11].length - 2);
      await press(page.locator('#filters .chip[data-f="warn"]'));
      const warnBank = page.locator('details.bank[data-path="Coding/sql/The Modules/quiz/module-04.js"]');
      await press(warnBank.locator('summary'));
      await warnBank.locator('section.q:not([hidden]) .lint li').first().waitFor();   // the bank fills in when it opens
      assert.ok(await warnBank.locator('section.q:not([hidden]) .lint li').count() > 0, 'warnings show next to the question');
      assert.equal(await warnBank.locator('section.q:not([hidden])').count(), await warnBank.locator('section.q:not([hidden]):has(.lint)').count());
      await page.screenshot({ path: path.join(SHOTS, tag + '-qc-warnings.png') });
      await press(page.locator('#filters .chip[data-f="all"]'));
      console.log('PASS ' + name + ': verdicts and notes save, filters and counts follow them, warnings show');

      // export flagged as text
      await press(page.locator('#export'));
      await page.waitForSelector('#out:not([hidden])');
      const text = await page.locator('#out-text').inputValue();
      assert.match(text, /1 flagged question/);
      assert.ok(text.includes(PY11) && text.includes('[Wrong answer]') && text.includes('Note: The answer should be 5'), text);
      await page.waitForFunction(() => /Copied|copy it/.test(document.getElementById('out-msg').textContent));
      if (!opts.hasTouch) assert.equal(await page.evaluate(() => navigator.clipboard.readText()), text, 'copied to the clipboard');
      await page.screenshot({ path: path.join(SHOTS, tag + '-qc-export.png') });
      await press(page.locator('#out-close'));
      console.log('PASS ' + name + ': Export flagged as text has the bank, verdict and note');

      /* ---- 2. ⚑ Report in a module quiz, with the stress clock running ---- */
      await page.evaluate(() => localStorage.setItem('cpq:prefs', JSON.stringify({ types: ['mcq'], count: 5, stress: true })));
      await page.goto(BASE + enc('Coding/sql/The Modules/module-01.html'));
      await press(page.locator('.lr-ui .lr-quiz'));   // the module toolbar's 🧠 Quiz button
      const link = page.locator('#cpq-card .cpq-qclink');
      assert.ok((await link.getAttribute('href')).endsWith('_lib/quiz/qc.html#' + encodeURIComponent(SQL1)), 'start screen links to this bank');
      await page.screenshot({ path: path.join(SHOTS, tag + '-quiz-start.png') });
      await press(page.locator('#cpq-card [data-a="start"]'));
      const rep = page.locator('#cpq-card .cpq-rep');
      await rep.waitFor();
      const box = await rep.boundingBox();
      if (opts.hasTouch) assert.ok(box.height >= 34, 'report button is finger-sized: ' + box.height);
      const askBefore = await page.locator('#cpq-card .cpq-ask').innerText();
      const w0 = await page.evaluate(() => parseFloat(document.getElementById('cpq-tm').style.width));
      await press(rep);
      await page.locator('#cpq-card .cpq-repbox').waitFor();
      await page.waitForTimeout(700);
      const w1 = await page.evaluate(() => parseFloat(document.getElementById('cpq-tm').style.width));
      assert.ok(w1 < w0, 'the timer keeps running after ⚑ Report (' + w0 + ' → ' + w1 + ')');
      assert.match(await rep.innerText(), /Reported/);
      await page.evaluate(() => {   // a trace of keys and clicks, printed if this step fails
        window.__trace = [];
        const t = e => (e.target && (e.target.className || e.target.tagName)) + '';
        document.addEventListener('keydown', e => __trace.push('key ' + e.key + ' on ' + t(e) + ' active ' + (document.activeElement && document.activeElement.className)), true);
        document.addEventListener('click', e => __trace.push('click on ' + t(e)), true);
        document.addEventListener('focusin', e => __trace.push('focus ' + t(e)), true);
        document.addEventListener('focusout', e => __trace.push('blur ' + t(e) + ' to ' + (e.relatedTarget && e.relatedTarget.className)), true);
        ['pointerdown', 'mousedown', 'touchstart'].forEach(k => document.addEventListener(k, e => __trace.push(k + ' on ' + t(e)), true));
        new MutationObserver(m => __trace.push('card changed: ' + m.length)).observe(document.getElementById('cpq-card'), { childList: true });
      });
      const note = page.locator('#cpq-card .cpq-repnote');
      await press(note);   // tap into the note box the way a person would
      await page.waitForTimeout(300);
      if (await page.evaluate(() => document.activeElement && document.activeElement.className) !== 'cpq-repnote')
        console.log('note lost focus before typing; trace:\n' + (await page.evaluate(() => window.__trace)).join('\n'));
      await page.keyboard.type('2 is not clear');   // real keys: "2" must not pick option 2
      await page.waitForTimeout(300);
      const trace = await page.evaluate(() => window.__trace);
      if (await page.locator('#cpq-card .cpq-ask').innerText() !== askBefore || await page.locator('#cpq-card .cpq-opt.cpq-ok').count()) {
        await page.screenshot({ path: path.join(SHOTS, tag + '-quiz-report-fail.png') });
        console.log('trace:\n' + trace.join('\n'));
      }
      assert.equal(await page.locator('#cpq-card .cpq-ask').innerText(), askBefore, 'same question still showing');
      // typing "2" in the note must not pick option 2 (on a slow runner the 15 s clock may run out meanwhile, which is fine)
      const answered = await page.locator('#cpq-card .cpq-opt.cpq-ok').count() > 0;
      if (answered) assert.match(await page.locator('#cpq-fb').innerText(), /Time's up/, 'answered by a key typed in the note');
      assert.equal(await page.locator('#cpq-card .cpq-opt.cpq-bad').count(), 0, 'typing "2" in the note did not answer');
      assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.className), 'cpq-repnote', 'focus stays in the note');
      s = await store();
      const repId = Object.keys(s).find(k => s[k].from === 'quiz');
      assert.ok(repId && ids[SQL1].includes(repId), 'report saved under the same ID the review page uses: ' + repId);
      assert.equal(s[repId].v, 'unclear'); assert.equal(s[repId].pending, true); assert.equal(s[repId].note, '2 is not clear');
      await page.screenshot({ path: path.join(SHOTS, tag + '-quiz-report.png') });
      await press(page.locator('#cpq-card [data-a="repdone"]'));
      assert.equal(await page.locator('#cpq-card .cpq-repbox').count(), 0);
      if (!answered) await press(page.locator('#cpq-card .cpq-opt').first());   // the question still answers normally
      await page.locator('#cpq-card [data-a="next"]').waitFor();
      console.log('PASS ' + name + ': ⚑ Report saves a pending Unclear with a note, timer and question carry on');
      await page.keyboard.press('Escape');

      /* ---- 3. ⚑ Report in a Python lesson check (no start screen) ---- */
      await page.goto(BASE + 'Coding/Python/lessons/Py_Lesson_1_1.html');
      await page.waitForFunction(() => window.CPQuiz && window.CPQuiz.check);
      await page.evaluate(() => { window.CP_QUIZ_VARY = null; window.CPQuiz.check({ count: 5, pass: 4 }); });   // the fixed questions: the changing ones have no ID to report
      await page.locator('#cpq-card .cpq-rep').waitFor();
      await press(page.locator('#cpq-card .cpq-rep'));
      s = await store();
      const pyRep = Object.keys(s).filter(k => s[k].from === 'quiz' && k.startsWith(PY11));
      assert.equal(pyRep.length, 1); assert.ok(ids[PY11].includes(pyRep[0]));
      await page.keyboard.press('Escape');
      console.log('PASS ' + name + ': ⚑ Report works in a lesson check too');

      // the review page shows both reports as flagged and pending
      await page.goto(QC_URL);
      await page.waitForSelector('html[data-qc-ready]');
      const flaggedNow = pyRep[0] === ids[PY11][0] ? 2 : 3;   // reporting the question already marked wrong replaces that verdict
      assert.equal(await page.locator('#n-flagged').innerText(), String(flaggedNow));
      await press(page.locator('details.bank[data-path="' + SQL1 + '"] summary'));
      assert.match(await page.locator('section.q[data-id="' + repId + '"] .pend').innerText(), /reported in the quiz/);
      assert.equal(await page.locator('section.q[data-id="' + repId + '"] .vb[data-v="unclear"]').getAttribute('aria-pressed'), 'true');
      assert.equal(await page.locator('section.q[data-id="' + repId + '"] textarea.note').inputValue(), '2 is not clear');
      console.log('PASS ' + name + ': reports from the quiz show on the review page');

      /* ---- 4. ⇅ export, then import into a store that has moved on: merged, not wiped ---- */
      await page.evaluate(() => localStorage.setItem('cpq:best:fixture', '{"pct":80}'));
      await press(page.locator('.cpb-main'));
      const [dl] = await Promise.all([page.waitForEvent('download'), press(page.locator('.cpb-menu [data-a="ex"]'))]);
      const file = path.join(SHOTS, tag + '-export.json');
      await dl.saveAs(file);
      const exp = JSON.parse(fs.readFileSync(file, 'utf8'));
      assert.ok(exp.data['cpq:qc'], 'cpq:qc is in the ⇅ export');
      const before = await store();
      // after exporting: review one more question here, and change the SQL report to Fine (newer than the file)
      await page.evaluate(([a, b]) => {
        const s = JSON.parse(localStorage.getItem('cpq:qc'));
        s[a] = { v: 'fine', from: 'qc', at: new Date(Date.now() + 60000).toISOString() };
        s[b] = { v: 'ambiguous', note: 'local only', from: 'qc', at: new Date().toISOString() };
        localStorage.setItem('cpq:qc', JSON.stringify(s));
        localStorage.setItem('cpq:best:fixture', '{"pct":95}');
      }, [repId, ids[PY11][3]]);
      // the file also carries a verdict this device never saw
      const fileQc = JSON.parse(exp.data['cpq:qc']);
      fileQc[ids[PY11][4]] = { v: 'wrong', note: 'from the other phone', from: 'qc', at: new Date().toISOString() };
      exp.data['cpq:qc'] = JSON.stringify(fileQc);
      fs.writeFileSync(file, JSON.stringify(exp));
      await press(page.locator('.cpb-main'));
      const [chooser] = await Promise.all([page.waitForEvent('filechooser'), press(page.locator('.cpb-menu [data-a="im"]'))]);
      await Promise.all([page.waitForEvent('load'), chooser.setFiles(file)]);
      await page.waitForSelector('html[data-qc-ready]');
      const after = await store();
      assert.equal(after[repId].v, 'fine', 'a newer verdict here is not replaced by the older one in the file');
      assert.equal(after[ids[PY11][3]].note, 'local only', 'verdicts only on this device are kept');
      assert.equal(after[ids[PY11][4]].note, 'from the other phone', 'verdicts only in the file are added');
      assert.equal(after[ids[PY11][0]].note, before[ids[PY11][0]].note);
      assert.equal(await page.evaluate(() => localStorage.getItem('cpq:best:fixture')), '{"pct":95}', 'other saved data is untouched');
      console.log('PASS ' + name + ': ⇅ export includes cpq:qc and import merges it per question');

      assert.deepEqual(errors, [], 'no page errors');
      console.log('PASS ' + name + ': no page errors or failed requests');
      await context.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; server.close(); });
