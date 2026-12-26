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
let tableExists = true, phase2 = false, hang = false;
function db(op) {
  if (hang) return new Promise(() => {});
  if (!tableExists) return { error: { code: 'PGRST205', message: 'no table' } };
  const key = r => r.kind + ':' + r.mark_id;
  if (op.verb === 'select') return { data: [...table.values()] };
  if (op.verb === 'upsert') {
    if (!phase2 && op.rows.some(r => r.kind === 'page' || r.kind === 'flag')) return { error: { code: '23514', message: 'kind check' } };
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
  window.CP_SYNC_LIMIT = 2500;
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

    // ★ saved pages and ⚑ flags: until the table accepts them, highlights still sync and nothing is lost
    const FLAG = 'lr:flags:Py_Lesson_1_2.html';
    const raw = (d, key) => d.page.evaluate(key => JSON.parse(localStorage.getItem(key) || '[]'), key);
    const star = d => d.page.evaluate(() => document.getElementById('cpx-bm').click());
    await phone.page.evaluate(k => {
      localStorage.setItem(k, JSON.stringify([{ id: '0:s1', text: 'old form', at: 1 }, { id: 'b2', text: 'new form', sids: ['1:s2'], at: 2 }]));
      localStorage.setItem('lr:flags:C_Book_Lesson_0_2.html', JSON.stringify([{ id: '0:s1', text: 'same id, other lesson', at: 3 }]));
    }, FLAG);
    await star(phone);
    await phone.edit('cpx.marks', mark('mlate', 'Whole numbers', ''));
    await phone.sync(); await laptop.sync();
    assert.equal(await phone.page.evaluate(() => window.__cpStudySync.status()), 'partial');
    assert.deepEqual((await laptop.store('cpx.marks')).map(m => m.id), ['mlate'], 'highlights sync meanwhile');
    assert.equal((await raw(phone, 'cpx.bookmarks')).length, 1);

    phase2 = true;
    await laptop.page.evaluate(() => localStorage.setItem('cpx.bookmarks', JSON.stringify([{ path: '/Coding/sql/index.html', title: 'SQL', ts: 5 }])));
    await phone.sync(); await laptop.sync(); await phone.sync();
    assert.deepEqual((await raw(laptop, 'cpx.bookmarks')).map(b => b.path), ['/' + PAGE, '/Coding/sql/index.html'], 'newest first, own address');
    assert.deepEqual((await raw(phone, 'cpx.bookmarks')).map(b => b.path), ['/commonplace/' + PAGE, '/commonplace/Coding/sql/index.html']);
    assert.ok(await laptop.page.locator('#cpx-bm.cpx-on').count(), '★ lit on the other device');
    assert.deepEqual(await raw(laptop, FLAG), await raw(phone, FLAG));
    assert.equal((await raw(laptop, FLAG)).length, 2);
    assert.equal((await raw(laptop, 'lr:flags:C_Book_Lesson_0_2.html'))[0].text, 'same id, other lesson');

    // removals: ★ off, and ✕ in the lesson's own ⚑ list, which must have picked up the synced flags
    await star(laptop);
    await laptop.page.evaluate(() => document.querySelector('[data-rm="0:s1"]').click());
    await laptop.sync(); await phone.sync(); await laptop.sync();
    for (const d of [phone, laptop]) {
      assert.deepEqual((await raw(d, 'cpx.bookmarks')).map(b => b.title), ['SQL']);
      assert.deepEqual((await raw(d, FLAG)).map(f => f.id), ['b2']);
      assert.equal((await raw(d, 'lr:flags:C_Book_Lesson_0_2.html')).length, 1, 'the other lesson keeps its flag');
    }
    await star(laptop); await laptop.sync(); await phone.sync();
    assert.equal((await raw(phone, 'cpx.bookmarks')).length, 2, 'starred again after a removal');

    // C/C++ lessons have their own reader: select text and press Bookmark; tap the saved text and press Remove
    const cpp = 'Coding/c_and_cpp_study/lessons/C_Book_Lesson_0_2.html', CFLAG = 'lr:flags:C_Book_Lesson_0_2.html';
    await laptop.page.goto(BASE + '/' + cpp);
    await laptop.page.waitForFunction(() => window.__cpStudySync && document.querySelector('.lr-s'));
    await laptop.sync();
    const popup = t => laptop.page.locator('.lr-pop.open button', { hasText: t }).click();
    await laptop.page.evaluate(() => {
      window.__cpx = 0;   // the reader's own Bookmark shows only without the highlight tool
      const e = document.querySelectorAll('.lr-s')[3], r = document.createRange(), s = getSelection();
      e.scrollIntoView({ block: 'center' }); r.selectNodeContents(e); s.removeAllRanges(); s.addRange(r);
    });
    await popup('Bookmark'); await laptop.sync(); await phone.sync();
    assert.equal((await raw(phone, CFLAG)).length, 2);
    await laptop.page.evaluate(() => { getSelection().removeAllRanges(); document.querySelectorAll('.lr-s')[3].click(); });
    await popup('Remove'); await laptop.sync(); await phone.sync();
    assert.equal((await raw(phone, CFLAG)).length, 1);

    // a request that never answers must not stop later changes from syncing
    hang = true;
    await phone.page.evaluate(() => { window.__cpStudySync.run(); });
    await phone.edit('cpx.marks', mark('mhang', 'unbounded', ''));
    await phone.page.waitForTimeout(3000);
    assert.equal(await phone.page.evaluate(() => window.__cpStudySync.status()), 'error');
    hang = false;
    await phone.sync();
    assert.ok(table.get('mark:mhang'), 'synced after the hang');

    assert.deepEqual(errors, []);
    console.log('two devices ok');
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
