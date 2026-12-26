#!/usr/bin/env node
/* Browser checks for the study layer (extras.js: 🔖 reading bookmarks, highlights, "unclear" marks) on a phone
   (Pixel 7, touch) and on desktop, against the repo served on 127.0.0.1 (the login gate is skipped there).
   Needs Playwright: NODE_PATH=/tmp/login-tests/node_modules. On Python Lesson 1.2 it covers: a bookmark made
   from a selection across the table.cmp header (th is text-transform:uppercase) is painted; ✎ adds a label that
   shows in the ☰ panel; the same selection bookmarked twice is saved once; bookmarks and marks saved by the old
   code (uppercase text, tabs/newlines between cells) paint again and are not rewritten; a bookmark that is not on
   the page is listed as "not found" and ✎ still edits it; "? Unclear" works from a touch selection; no page
   errors. Screenshots go to $QC_SHOTS (default /tmp/qc-shots). */
'use strict';
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const ROOT = path.join(__dirname, '..');
const SHOTS = process.env.QC_SHOTS || '/tmp/qc-shots';
fs.mkdirSync(SHOTS, { recursive: true });
const PAGE = '/Coding/Python/lessons/Py_Lesson_1_2.html';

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

/* what the old code saved for a selection across the header row: Selection.toString(), uppercased by CSS, tabs between cells */
const OLD_RS = { id: 'rold', text: 'TYPE\tWHAT IT IS\tEDGE TO KNOW\nint\tWhole numbers, unbounded', occ: 0, color: 'purple', label: 'old one', title: 'Lesson 1.2', ts: 1760000000000 };
const OLD_MARK = { id: 'mold', kind: 'hl', text: 'TYPE\tWHAT IT IS\tEDGE TO KNOW\nint\tWhole numbers, unbounded\t', occ: 0, note: '', ts: 1760000000000, title: 'Lesson 1.2' };
const GONE_RS = { id: 'rgone', text: 'A sentence that is not anywhere in this lesson', occ: 0, color: 'red', label: '', title: 'Lesson 1.2', ts: 1760000000001 };

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({ headless: true });
  try {
    for (const [name, opts] of [['phone (Pixel 7)', devices['Pixel 7']], ['desktop', { viewport: { width: 1280, height: 860 } }]]) {
      const tag = name.split(' ')[0];
      const context = await browser.newContext({ ...opts, serviceWorkers: 'block' });
      await context.route(u => !u.href.startsWith(BASE), r => r.abort());   // nothing leaves localhost
      const errors = [];
      const page = await context.newPage();
      page.on('pageerror', e => errors.push(tag + ' page error: ' + e.message));
      page.on('response', r => { if (r.url().startsWith(BASE) && r.status() >= 400 && !r.url().endsWith('/favicon.ico')) errors.push(tag + ' HTTP ' + r.status() + ' for ' + r.url()); });
      page.on('dialog', d => { errors.push(tag + ' unexpected dialog: ' + d.message()); d.accept(); });
      const press = async loc => (opts.hasTouch ? loc.tap() : loc.click());
      /* on phones the lesson toolbar keeps the study buttons (🔖 ★ ☰) behind ⋯ More */
      const fabBtn = async sel => {
        if (!(await page.locator(sel).isVisible())) await press(page.locator('.lr-ui .lr-more'));
        return page.locator(sel);
      };
      const resume = () => page.evaluate(p => (JSON.parse(localStorage.getItem('cpx.resume') || '{}')[p] || []), PAGE);
      const marks = () => page.evaluate(p => (JSON.parse(localStorage.getItem('cpx.marks') || '{}')[p] || []), PAGE);
      const ready = async () => {
        await page.waitForFunction(() => window.__cpx && document.getElementById('cpx-fab') && document.getElementById('cpx-layer'), null, { timeout: 30000 });
        await page.waitForTimeout(400);   // boot repaint
      };
      /* select like a finger or mouse would leave it: a range in the page, then the events a long-press or drag ends with */
      const select = async (which) => {
        await page.evaluate(which => {
          const t = document.querySelector('table.cmp');
          let r = document.createRange();
          if (which === 'header') {   // "Type" … "Whole numbers, unbounded": across th (uppercase) into the first row
            const ths = t.querySelectorAll('th'), tds = t.querySelectorAll('tr:nth-child(2) td');
            t.scrollIntoView({ block: 'center' });
            r.setStart(ths[0].firstChild, 0); r.setEnd(tds[1].firstChild, tds[1].firstChild.nodeValue.length);
          } else {                     // a plain sentence just after the table
            const p = [...document.querySelectorAll('p')].find(x => x.textContent.startsWith('And two divisions'));
            p.scrollIntoView({ block: 'center' });
            r.selectNodeContents(p.firstChild);
          }
          const s = getSelection(); s.removeAllRanges(); s.addRange(r);
        }, which);
        if (opts.hasTouch) await page.evaluate(() => document.dispatchEvent(new Event('touchend', { bubbles: true })));
        else await page.mouse.up();
        await page.locator('#cpx-tools').waitFor({ state: 'visible', timeout: 5000 });
      };

      await page.goto(BASE + PAGE);
      await ready();

      /* ---- 1. bookmark a selection across the uppercase table header: saved from the page's own text, painted ---- */
      await select('header');
      if (opts.hasTouch) {   // below the selection, clear of the OS menu and the drag handles
        const gap = await page.evaluate(() => document.getElementById('cpx-tools').getBoundingClientRect().top - getSelection().getRangeAt(0).getBoundingClientRect().bottom);
        assert.ok(gap >= 24, 'on a phone the toolbar sits below the selection handles (gap ' + gap + 'px)');
        assert.ok(await page.evaluate(() => { const b = document.getElementById('cpx-tools').getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth; }), 'toolbar fits the phone screen');
      }
      await page.screenshot({ path: path.join(SHOTS, tag + '-study-toolbar.png') });
      await press(page.locator('#cpx-tools [data-c="blue"]'));
      let list = await resume();
      assert.equal(list.length, 1, 'one bookmark saved');
      assert.ok(list[0].text.startsWith('TypeWhat it isEdge to know'), 'stored text is the page text, not the uppercased selection: ' + JSON.stringify(list[0].text));
      const id = list[0].id;
      await page.waitForFunction(id => { const r = document.querySelector('.cpx-ribbon[data-cpx-rs="' + id + '"]'); return r && r.style.display !== 'none' && document.querySelectorAll('.cpx-r[data-cpx-of="' + id + '"]').length > 0; }, id, { timeout: 5000 });
      console.log('PASS ' + name + ': a bookmark across the uppercase table header is saved and painted');

      /* ---- 2. the same selection again: no second entry, the existing one is pointed at ---- */
      await select('header');
      await press(page.locator('#cpx-tools [data-c="green"]'));
      await page.locator('#cpx-toast', { hasText: 'Already bookmarked' }).waitFor({ timeout: 3000 });
      assert.equal((await resume()).length, 1, 'still one bookmark after bookmarking the same selection twice');
      console.log('PASS ' + name + ': bookmarking the same selection twice keeps one entry');

      /* ---- 3. ✎ in the ☰ panel adds a label ---- */
      await press(await fabBtn('#cpx-open'));
      await press(page.locator('#cpx-panel [data-rsed="' + id + '"]'));
      await page.locator('#cpx-pop input').fill('Stopped at the types table');
      assert.deepEqual(await page.locator('#cpx-pop .cpx-save').evaluate(b => [getComputedStyle(b).backgroundColor, getComputedStyle(b).color]), ['rgb(79, 70, 229)', 'rgb(255, 255, 255)'], 'Save is white on blue, not white on white');
      await press(page.locator('#cpx-pop .cpx-save'));
      await page.locator('#cpx-panel', { hasText: 'Stopped at the types table' }).waitFor({ timeout: 3000 });
      assert.equal((await resume())[0].label, 'Stopped at the types table');
      await page.screenshot({ path: path.join(SHOTS, tag + '-study-panel.png') });
      await press(page.locator('#cpx-panel #cpx-close'));
      console.log('PASS ' + name + ': ✎ in the ☰ panel adds a label that shows in the panel');

      /* ---- 4. "? Unclear" from a touch (or mouse) selection ---- */
      await select('para');
      await press(page.locator('#cpx-tools [data-k="unclear"]'));
      const ms = await marks();
      assert.equal(ms.length, 1); assert.equal(ms[0].kind, 'unclear');
      await page.waitForFunction(id => document.querySelectorAll('.cpx-r.cpx-unclear[data-cpx-of="' + id + '"]').length > 0, ms[0].id, { timeout: 3000 });
      console.log('PASS ' + name + ': "? Unclear" works from a ' + (opts.hasTouch ? 'touch' : 'mouse') + ' selection');

      /* ---- 5. data saved by the old code paints again, and is left exactly as it was ---- */
      const seeded = await page.evaluate(([p, rs, mk, gone]) => {
        const R = JSON.parse(localStorage.getItem('cpx.resume') || '{}'), M = JSON.parse(localStorage.getItem('cpx.marks') || '{}');
        R[p] = (R[p] || []).concat([rs, gone]); M[p] = (M[p] || []).concat([mk]);
        localStorage.setItem('cpx.resume', JSON.stringify(R)); localStorage.setItem('cpx.marks', JSON.stringify(M));
        return { r: localStorage.getItem('cpx.resume'), m: localStorage.getItem('cpx.marks') };
      }, [PAGE, OLD_RS, OLD_MARK, GONE_RS]);
      await page.reload();
      await ready();
      await page.waitForFunction(() => { const r = document.querySelector('.cpx-ribbon[data-cpx-rs="rold"]'); return r && r.style.display !== 'none' && document.querySelectorAll('.cpx-r[data-cpx-of="mold"]').length > 0; }, null, { timeout: 5000 });
      const same = await page.evaluate(() => ({ r: localStorage.getItem('cpx.resume'), m: localStorage.getItem('cpx.marks') }));
      assert.equal(same.r, seeded.r, 'saved bookmarks are not rewritten');
      assert.equal(same.m, seeded.m, 'saved marks are not rewritten');
      console.log('PASS ' + name + ': an old uppercase/tab bookmark and mark paint again, stored data unchanged');

      /* ---- 6. a bookmark that is not on the page: listed as not found, ✎ in 🔖 still edits it ---- */
      await page.evaluate(() => { const t = document.getElementById('cpx-toast'); if (t) t.remove(); });
      await press(await fabBtn('#cpx-rs'));
      const gone = page.locator('#cpx-rsmenu [data-go="rgone"]');
      assert.match(await gone.innerText(), /not found on this page/);
      await press(page.locator('#cpx-rsmenu [data-rsed="rgone"]'));
      await page.locator('#cpx-pop', { hasText: 'Not found on this page' }).waitFor({ timeout: 3000 });
      await page.locator('#cpx-pop input').fill('Check where this went');
      await press(page.locator('#cpx-pop .cpx-save'));
      assert.equal((await resume()).find(r => r.id === 'rgone').label, 'Check where this went');
      console.log('PASS ' + name + ': an unpainted bookmark is shown as not found and ✎ adds a label to it');

      assert.deepEqual(errors, [], 'no page errors');
      console.log('PASS ' + name + ': no page errors');
      await context.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
  console.log('study layer browser checks passed');
})().catch(e => { console.error(e); process.exit(1); });
