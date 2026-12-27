/* lesson-try.js — ▶ Try it: run the plain-text SQL examples of a module where they stand. Loaded by lesson-reader.js.
   - Every run starts from a new copy of the module's data (SEED_SQL, plus the tables an example needs), so an example
     can never change the playgrounds, the exercises or their progress. Nothing typed here is saved.
   - The box lives in a shadow root on purpose: extras.js finds saved highlights and bookmarks by the page's text, and
     text added in the middle of a lesson would move them. For the same reason the host element must stay empty.
   - Which examples get a box is listed below by their place among the module's .highlight blocks, from 0. Left out:
     patterns ("SELECT column_name FROM table_name"), fragments, and what only PostgreSQL, psql or Python can run.
     tests/lesson-try.cjs runs every one, so a lesson edit that shifts the numbers fails there. */
(function () {
  'use strict';
  var D = document, MOD = (location.pathname.match(/module-(\d+)\.html/) || [])[1];
  if (!MOD || window.SQLTry || !Element.prototype.attachShadow || typeof getDb !== 'function' || typeof SEED_SQL === 'undefined') return;

  /* run: the examples. fails: the lesson shows them because they fail. lax: the lesson says they fail, but SQLite runs
     them. setup: what must run first: pN = the module's playground N, eN = its example N, anything else = SQL */
  var PRODUCT = 'p5 p6 p8', TIFFIN = 'p0 p1 p2 p3 p4 p5';
  var LESSONS = {
    '01': { run: '1-10 12-19', fails: '3 4 16' },
    '02': { run: '1-17' },
    '03': { run: '0-4 6-14 17-23', fails: '8 9 18', lax: '0 1 6 7 10 17' },
    '04': { run: '2-9 12-18 22-28', fails: '4 22 24', lax: '2 23 28' },
    '05': { run: '3-8 10-13 15-21 24 26-28', fails: '24', lax: '13 15 17' },
    '06': { run: '3-5 9 11-18 21-26', fails: '12 13', setup: {
      9: PRODUCT, 11: PRODUCT + ' p10', 14: PRODUCT, 15: PRODUCT, 16: PRODUCT, 17: PRODUCT, 18: PRODUCT,
      12: ['p2', "INSERT INTO employee (id, email, name, salary) VALUES (5, 'asha@example.com', 'Asha', 50000)"],
      13: ['p5', 'e4', 'PRAGMA foreign_keys = ON'],
      22: 'e21', 23: 'e21 e22', 24: 'e21 e22 e23', 25: 'e21 e22 e23', 26: 'e21 e22' } },
    '07': { run: '7-10 17-20 27-29', setup: { 28: 'e27', 29: 'e27' } },
    '08': { run: '3 4 11-15', setup: { 4: 'p0', 11: 'p0', 12: 'p0', 13: 'p0', 14: 'p0', 15: 'p0 p6 p8 p10' } },
    '10': { run: '1-5 8 9', setup: { 1: TIFFIN, 2: TIFFIN, 3: TIFFIN, 4: TIFFIN, 5: TIFFIN, 8: TIFFIN, 9: TIFFIN + ' e8' } }
  };
  var L = LESSONS[MOD]; if (!L) return;
  function nums(s) { var o = []; (s || '').split(' ').filter(Boolean).forEach(function (r) { var a = r.split('-'); for (var i = +a[0]; i <= +(a[1] || a[0]); i++) o.push(i); }); return o; }
  var LAX = 'SQLite, which runs here, allows this. PostgreSQL gives an error.';
  var NOTES = { '04:2': 'Without ON, SQLite pairs every row with every row. PostgreSQL gives an error.', '05:15': 'SQLite allows this. PostgreSQL before version 16 gives an error.' };
  var blocks = Array.prototype.slice.call(D.querySelectorAll('.bk-main .highlight')), MAX = 100;
  function example(i) { return blocks[i].querySelector('pre').textContent.trim(); }

  /* ---------- running ---------- */
  function fresh(i) {
    return getDb().then(function () {
      var db = new SQLLib.Database(), s = (L.setup || {})[i] || [];
      try {
        db.exec(SEED_SQL);
        (typeof s === 'string' ? s.split(' ') : s).forEach(function (x) {
          var m = x.match(/^([pe])(\d+)$/);
          db.exec(!m ? x : m[1] === 'e' ? example(+m[2]) : D.querySelector('.playground[data-pg-idx="' + m[2] + '"] textarea').defaultValue);
        });
      } catch (e) { db.close(); throw e; }
      return db;
    });
  }
  /* the table or view that the last statement changed, to show it as it is afterwards */
  function changed(sql) {
    var bare = sql.replace(/--[^\n]*|\/\*[\s\S]*?\*\//g, ' ').replace(/'(?:[^']|'')*'/g, "''"), last = bare.split(';').map(function (s) { return s.trim(); }).filter(Boolean).pop() || '';
    if (!changesData(last)) return null;
    var m = last.match(/^(?:INSERT\s+(?:OR\s+\w+\s+)?INTO|REPLACE\s+INTO|UPDATE|DELETE\s+FROM|ALTER\s+TABLE|CREATE\s+(?:TABLE|VIEW)(?:\s+IF\s+NOT\s+EXISTS)?)\s+"?(\w+)/i);
    var to = last.match(/^ALTER\s[\s\S]*\bRENAME\s+TO\s+"?(\w+)/i);
    return { name: to ? to[1] : m && m[1] };
  }
  function rows(n) { return n + (n === 1 ? ' row' : ' rows'); }
  function run(i, sql) {
    return fresh(i).then(function (db) {
      try {
        var out = db.exec(sql).map(function (r) { return { columns: r.columns, values: r.values }; }), ch = changed(sql), say;
        if (!ch) say = out.length ? out.map(function (r) { return rows(r.values.length); }).join(', then ') : 'It ran. No rows match.';
        else {
          say = 'It ran.';
          if (ch.name) {
            var info = db.exec('PRAGMA table_info("' + ch.name + '")'), now = db.exec('SELECT * FROM "' + ch.name + '"');
            if (info.length) out.push({ title: ch.name + ' afterwards', columns: info[0].values.map(function (c) { return c[1]; }), values: now.length ? now[0].values : [] });
            say = 'It ran. ' + ch.name + ' now has ' + rows(now.length ? now[0].values.length : 0) + '.';
          }
        }
        return { ok: true, say: say, out: out };
      } catch (e) { return { ok: false, say: 'SQLite gives an error.', error: e.message || String(e), out: [] }; } finally { db.close(); }
    }, function () { return { ok: false, say: 'The SQL engine did not load. Reload the page to try again.', out: [] }; });
  }

  /* ---------- the box ---------- */
  var CSS = [
    ':host{display:block;margin:-14px 0 24px}',
    '*{box-sizing:border-box}[hidden]{display:none!important}',
    'button{font:600 14px/1 var(--f-mono);min-height:44px;padding:0 16px;border-radius:var(--r-2);border:1px solid var(--rule);background:var(--paper-2);color:var(--accent);cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}',
    'button:focus-visible,textarea:focus-visible,.out:focus-visible{outline:2px solid var(--accent);outline-offset:2px}',
    '.box{border:1px solid var(--term-edge);border-radius:var(--r-2);overflow:hidden;background:var(--term-bg);color:var(--term-text)}',
    'textarea{display:block;width:100%;margin:0;padding:14px 16px;border:0;border-radius:0;resize:none;overflow:hidden;white-space:pre-wrap;overflow-wrap:anywhere;background:transparent;color:var(--term-text);caret-color:var(--term-green);font:400 16px/1.6 var(--f-mono)}',
    '.box :is(textarea,.out):focus-visible{outline-color:var(--term-green);outline-offset:-2px}',
    '.bar{display:flex;align-items:center;gap:8px;padding:8px 10px;border-top:1px solid var(--term-line)}',
    '.bar button{background:transparent;border-color:#454952;color:var(--term-text)}.bar .run{margin-left:auto;background:var(--term-green);border-color:transparent;color:#0b2416}',
    '.say,.note,.err{margin:0;padding:10px 16px;border-top:1px solid var(--term-line);font:500 13px/1.5 var(--f-mono);color:var(--term-dim)}',
    '.say:empty{display:none}.note{color:var(--term-amber)}.err{color:var(--term-rose);overflow-wrap:anywhere}',
    '.out{overflow:auto;max-height:340px;border-top:1px solid var(--term-line)}',
    'table{border-collapse:collapse;min-width:100%;font:400 13px/1.4 var(--f-mono)}caption{text-align:left;padding:10px 16px 4px;color:var(--term-dim)}',
    'th,td{text-align:left;padding:8px 16px;white-space:nowrap;border-bottom:1px solid var(--term-line)}th{color:var(--term-blue);font-weight:500;background:var(--term-bg-2)}.null{color:var(--term-dim);font-style:italic}',
    '.more{margin:0;padding:8px 16px;font:400 13px/1.4 var(--f-mono);color:var(--term-dim)}'
  ].join('\n');
  function el(tag, cls, text) { var x = D.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; }
  function table(r) {
    var t = el('table'), h = el('tr'), f = D.createDocumentFragment();
    if (r.title) t.appendChild(el('caption', '', r.title));
    r.columns.forEach(function (c) { h.appendChild(el('th', '', c)); }); t.appendChild(h);
    r.values.slice(0, MAX).forEach(function (v) { var tr = el('tr'); v.forEach(function (c) { tr.appendChild(c === null ? el('td', 'null', 'NULL') : el('td', '', String(c))); }); t.appendChild(tr); });
    f.appendChild(t); if (r.values.length > MAX) f.appendChild(el('p', 'more', 'The first ' + MAX + ' of ' + r.values.length + ' rows.'));
    return f;
  }
  /* extras.js paints highlights and bookmarks over the page, and paints them again on resize: a box that opens moves the
     text below it, so say so. The first report for each box is only its starting size. */
  var tall = new Map(), grown = window.ResizeObserver && new ResizeObserver(function (es) {
    var moved = false;
    es.forEach(function (e) { var h = e.target.offsetHeight; if (tall.has(e.target) && tall.get(e.target) !== h) moved = true; tall.set(e.target, h); });
    if (moved) dispatchEvent(new Event('resize'));
  });
  var lax = nums(L.lax), hosts = {};
  function mount(i) {
    var host = el('div', 'sql-try'), root = host.attachShadow({ mode: 'open' }), src = example(i), turn = 0;
    root.innerHTML = '<style>' + CSS + '</style><button type="button" class="open" aria-expanded="false">▶ Try it</button><div class="box" hidden>' +
      '<textarea rows="1" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" aria-label="SQL example, you can change it"></textarea>' +
      '<div class="bar"><button type="button" class="close">Close</button><button type="button" class="reset">Reset</button><button type="button" class="run">▶ Run</button></div>' +
      '<p class="say" role="status"></p><p class="err" hidden></p><p class="note" hidden></p><div class="out" tabindex="0" role="region" aria-label="Result" hidden></div></div>';
    function $(s) { return root.querySelector(s); }
    var openB = $('.open'), box = $('.box'), ta = $('textarea'), say = $('.say'), err = $('.err'), note = $('.note'), out = $('.out');
    openB.setAttribute('aria-label', 'Try it: ' + src.replace(/\s+/g, ' ').slice(0, 60));
    ta.value = src;
    ['keydown', 'keyup', 'keypress'].forEach(function (t) { host.addEventListener(t, function (e) { e.stopPropagation(); }); });   // the page's shortcuts stay out of the editor
    function fit() { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; }
    function go() {
      var n = ++turn, sql = ta.value.trim(); if (!sql) { say.textContent = 'Write a query first.'; return; }
      say.textContent = 'Running…';
      run(i, sql).then(function (r) {
        if (n !== turn) return;
        say.textContent = r.say; err.hidden = !r.error; err.textContent = r.error || '';
        note.hidden = !(r.ok && sql === src && lax.indexOf(i) >= 0); note.textContent = note.hidden ? '' : NOTES[MOD + ':' + i] || LAX;
        out.textContent = ''; r.out.forEach(function (x) { out.appendChild(table(x)); }); out.hidden = !r.out.length; out.scrollTop = 0;
      });
    }
    function show(on) { box.hidden = !on; openB.hidden = on; openB.setAttribute('aria-expanded', String(on)); if (on) { fit(); go(); $('.run').focus({ preventScroll: true }); } else { turn++; openB.focus({ preventScroll: true }); } }
    openB.onclick = function () { show(true); };
    $('.close').onclick = function () { show(false); };
    $('.run').onclick = go;
    $('.reset').onclick = function () { ta.value = src; fit(); go(); };
    ta.addEventListener('input', function () {
      if (/[“”‘’]/.test(ta.value)) { var a = ta.selectionStart, b = ta.selectionEnd; ta.value = ta.value.replace(/[“”]/g, '"').replace(/[‘’]/g, "'"); ta.setSelectionRange(a, b); }   // phones curl the quotes
      fit();
    });
    addEventListener('resize', function () { if (!box.hidden) fit(); });   // a turned phone wraps differently
    ta.addEventListener('keydown', function (e) { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); go(); } });
    blocks[i].parentNode.insertBefore(host, blocks[i].nextSibling); hosts[i] = host;
    if (grown) grown.observe(host);
  }
  nums(L.run).forEach(function (i) { if (blocks[i] && blocks[i].querySelector('pre')) mount(i); });
  window.SQLTry = { hosts: hosts, example: example, run: run, fails: nums(L.fails), wanted: nums(L.run) };
})();
