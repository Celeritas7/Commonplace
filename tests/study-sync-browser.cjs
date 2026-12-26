#!/usr/bin/env node
/* Account sync for the study layer (_lib/study-sync.js): the merge rules, then two "devices" on Python
   Lesson 1.2 against a fake account kept in this process. One opens the repo at /commonplace/ (GitHub Pages),
   the other at / (serve.py). Nothing leaves localhost. Needs Playwright, like study-layer-browser.cjs. */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const { plan, snap } = require('../_lib/study-sync.js');

/* ---------- merge rules ---------- */
const rec = (note, extra) => ({ page: 'a.html', data: { id: 'm1', kind: 'hl', text: 't', note, ...extra } });
const remote = (note, o) => ({ 'mark:m1': { ...rec(note), rev: 1, deleted: false, ...o } });
const k = 'mark:m1';
let p = plan({ [k]: rec('') }, {}, {}, {});
assert.equal(p.push[0].rev, null, 'a new mark is uploaded');
p = plan({}, remote(''), {}, {});
assert.ok(p.set[k] && !p.push.length, 'a new remote mark is downloaded');
p = plan({}, remote(''), { [k]: snap(rec('')) }, {});
assert.ok(p.set[k] && !p.push.length, 'missing here without a removal by the reader: restored, never deleted');
p = plan({}, remote(''), { [k]: snap(rec('')) }, { [k]: 1 });
assert.equal(p.push[0].deleted, true, 'removed by the reader: removed in the account');
p = plan({}, remote('new words'), { [k]: snap(rec('')) }, { [k]: 1 });
assert.ok(p.set[k] && !p.push.length, 'removed here but edited elsewhere: the edit is kept');
p = plan({ [k]: rec('') }, remote('', { deleted: true }), { [k]: snap(rec('')) }, {});
assert.deepEqual(p.remove, [k], 'removed elsewhere and unchanged here: removed');
p = plan({ [k]: rec('mine') }, remote('', { deleted: true }), { [k]: snap(rec('')) }, {});
assert.ok(!p.remove.length && p.push[0].deleted === false, 'removed elsewhere but edited here: kept');
p = plan({ [k]: rec('') }, remote('', { deleted: true }), {}, {});
assert.ok(!p.remove.length && p.push.length, 'first sync never removes');
p = plan({ [k]: rec('phone') }, remote('laptop'), { [k]: snap(rec('')) }, {});
assert.equal(p.set[k].data.note, 'phone\n—\nlaptop', 'both notes kept');
p = plan({ [k]: rec('', { kind: 'unclear' }) }, remote('added'), { [k]: snap(rec('')) }, {});
assert.deepEqual([p.set[k].data.kind, p.set[k].data.note], ['unclear', 'added'], 'different fields changed: both applied');
console.log('merge rules ok');

/* ---------- two devices ---------- */
const { chromium, devices } = require('playwright');
const ROOT = path.join(__dirname, '..');
const PAGE = 'Coding/Python/lessons/Py_Lesson_1_2.html';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const f = path.join(ROOT, path.normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/commonplace\//, '/')));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(f).pipe(res);
});

const table = new Map();   // the fake commonplace_study_marks
let tableExists = true;
function db(op) {
  if (!tableExists) return { error: { code: 'PGRST205', message: 'no table' } };
  const key = r => r.kind + ':' + r.mark_id;
  if (op.verb === 'select') return { data: [...table.values()] };
  if (op.verb === 'upsert') {
    const added = op.rows.filter(r => !table.has(key(r)));
    added.forEach(r => table.set(key(r), r));
    return { data: added };
  }
  const hit = [...table.values()].filter(r => Object.entries(op.where).every(([c, v]) => r[c] === v));
  hit.forEach(r => table.set(key(r), op.row));
  return { data: hit.map(() => ({ rev: op.row.rev })) };
}
/* just enough of supabase-js for study-sync.js */
function fakeClient() {
  const q = op => {
    const b = { then: (a, c) => window.__db(op).then(a, c), order: () => b, range: () => b, select: () => b, eq: (c, v) => { op.where[c] = v; return b; } };
    return b;
  };
  window.__cpSupabase = {
    auth: { getSession: async () => ({ data: { session: { user: { id: 'u1' } } } }), onAuthStateChange: () => ({}) },
    from: () => ({
      select: () => q({ verb: 'select', where: {} }),
      upsert: rows => q({ verb: 'upsert', rows, where: {} }),
      update: row => q({ verb: 'update', row, where: {} })
    })
  };
}

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({ headless: true });
  const errors = [];
  async function device(name, prefix, opts) {
    const context = await browser.newContext({ ...opts, serviceWorkers: 'block' });
    await context.route(u => !u.href.startsWith(BASE), r => r.abort());
    await context.exposeFunction('__db', db);
    await context.addInitScript(fakeClient);
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(name + ': ' + e.message));
    const d = {
      page, path: prefix + PAGE,
      open: async () => { await page.goto(BASE + prefix + PAGE); await page.waitForFunction(() => window.__cpStudySync); await d.sync(); },
      sync: async () => {
        await page.waitForTimeout(150);
        await page.evaluate(() => window.__cpStudySync.run());
        await page.waitForFunction(() => window.__cpStudySync.status() !== 'syncing');
        await page.waitForTimeout(150);
      },
      store: key => page.evaluate(([key, p]) => (JSON.parse(localStorage.getItem(key) || '{}')[p] || []), [key, prefix + PAGE]),
      edit: (key, fn) => page.evaluate(([key, p, fn]) => {
        const all = JSON.parse(localStorage.getItem(key) || '{}'); all[p] = new Function('list', fn)(all[p] || []);
        localStorage.setItem(key, JSON.stringify(all)); window.__cpxReload();
      }, [key, prefix + PAGE, fn]),
      painted: id => page.locator('#cpx-layer [data-cpx-of="' + id + '"]').count()
    };
    return d;
  }
  try {
    const phone = await device('phone', '/commonplace/', devices['Pixel 7']);
    const laptop = await device('laptop', '/', { viewport: { width: 1280, height: 860 } });
    const mark = (id, text, note) => `return list.concat({ id: '${id}', kind: 'hl', text: '${text}', occ: 0, note: '${note}', ts: 1, title: 'Lesson 1.2' })`;

    // the table is not there yet: nothing changes on the device
    tableExists = false;
    await phone.open();
    await phone.edit('cpx.marks', mark('mphone', 'Whole numbers, unbounded', ''));
    await phone.sync();
    assert.equal(await phone.page.evaluate(() => window.__cpStudySync.status()), 'setup');
    assert.equal((await phone.store('cpx.marks')).length, 1);
    tableExists = true;

    // first sync combines both devices
    await laptop.open();
    await laptop.edit('cpx.resume', `return list.concat({ id: 'rlap', text: 'Whole numbers', occ: 0, color: 'blue', label: '', title: 'Lesson 1.2', ts: 2 })`);
    await laptop.sync(); await phone.sync(); await laptop.sync();
    for (const d of [phone, laptop]) {
      assert.deepEqual((await d.store('cpx.marks')).map(m => m.id), ['mphone']);
      assert.deepEqual((await d.store('cpx.resume')).map(m => m.id), ['rlap']);
      assert.ok(await d.painted('mphone'), 'highlight painted');
    }
    assert.deepEqual([...table.values()].map(r => r.page), [PAGE, PAGE], 'one page name from both addresses');

    // notes written on both before either syncs: both kept
    await phone.edit('cpx.marks', `list[0].note = 'from phone'; return list`);
    await laptop.edit('cpx.marks', `list[0].note = 'from laptop'; return list`);
    await phone.sync(); await laptop.sync(); await phone.sync();
    const note = (await phone.store('cpx.marks'))[0].note;
    assert.ok(note.includes('from phone') && note.includes('from laptop'), note);
    assert.equal((await laptop.store('cpx.marks'))[0].note, note);

    // cleared or replaced browser data is filled back in, not deleted from the account
    await laptop.edit('cpx.marks', 'return []');
    await laptop.sync();
    assert.equal((await laptop.store('cpx.marks')).length, 1);

    // removing with the panel's ✕ removes it on the other device too
    await laptop.page.locator('#cpx-open').click();
    assert.match(await laptop.page.locator('#cpx-panel .cpx-sync').innerText(), /synced/);
    await laptop.page.locator('#cpx-panel [data-rm="mphone"]').click();
    await laptop.sync(); await phone.sync();
    assert.equal((await phone.store('cpx.marks')).length, 0);
    assert.equal(await phone.painted('mphone'), 0, 'paint removed');
    assert.equal((await phone.store('cpx.resume')).length, 1);
    assert.equal(table.get('mark:mphone').deleted, true);
    await phone.sync(); await laptop.sync();
    assert.equal((await laptop.store('cpx.marks')).length, 0, 'stays removed');

    assert.deepEqual(errors, []);
    console.log('two devices ok');
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
