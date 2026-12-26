/* studio-pages.js: My Pages, like My Scripts in the Python book: rebuild a page you made yourself.
 * Pick one of your projects and one of its files, then three steps, each with less to lean on:
 *   order   the lines are shuffled; tap them back into order. A line taken back leaves its place open for the next
 *   gaps    some words are missing; tap each one into place
 *   blank   an empty file; write it again, run it, and compare it with your page line by line
 * The project itself is only read, never changed.
 * Record, saved.pages: { <project id>: { html|css|js: { sig, order, gaps, blank, peeked, draft, at } } }
 *   order, gaps, blank   1 = right first time, 0.5 = after another try or a look at the original
 *   sig                  which version of the file the results belong to; editing the page starts them again
 *   draft                what you have written from blank. It stays when the page changes. */
(function () {
  'use strict';
  var FILES = ['html', 'css', 'js'], STEPS = [['order', '1 · Order'], ['gaps', '2 · Gaps'], ['blank', '3 · From blank']], MAX_PIECES = 12, MAX_GAPS = 8;
  var ctx, root, bench, pid = null, file = 'html', step = 'order', task = null;
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function $(s) { return root.querySelector(s); }
  function names() { return window.WebStudioBench.NAMES; }
  function sig(text) { var a = 2166136261; for (var i = 0; i < text.length; i++) a = Math.imul(a ^ text.charCodeAt(i), 16777619); return (a >>> 0).toString(16).padStart(8, '0') + '-' + text.length; }
  function shuffle(list) { for (var i = list.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = list[i]; list[i] = list[j]; list[j] = t; } return list; }
  function lines(text) { return text.replace(/\r/g, '').split('\n').filter(function (l) { return l.trim(); }); }
  function flat(line) { return line.trim().replace(/\s+/g, ' '); }
  function page(id) { return ctx.projects().find(function (p) { return p.id === id; }); }
  function usable(text) { return lines(text).length >= 3 && text.length <= window.WebStudioBench.MAX; }
  function rec(id, name) {
    var r = ((ctx.pages() || {})[id] || {})[name] || {}, p = page(id);
    return p && r.sig === sig(p.files[name]) ? r : { order: 0, gaps: 0, blank: 0, peeked: false, draft: r.draft };
  }
  function save(change) {
    var next = Object.assign({}, rec(pid, file), change, { sig: sig(page(pid).files[file]), at: new Date().toISOString() });
    if (next.draft === undefined) delete next.draft;
    ctx.setPage(pid, file, next);
  }
  function score(name, value) { save({ [name]: Math.max(rec(pid, file)[name] || 0, value) }); ctx.save(); renderSteps(); }
  function tick(name, v) { return v === 1 ? '✓' : v ? (name === 'blank' ? '✓ with help' : '✓ after a retry') : '–'; }

  /* ---------- the list of pages ---------- */
  function renderList() {
    $('#wb-pages-list').innerHTML = ctx.projects().map(function (p) {
      var rows = FILES.filter(function (f) { return usable(p.files[f]); }).map(function (f) {
        var r = rec(p.id, f), done = STEPS.filter(function (s) { return r[s[0]]; }).length;
        return '<button type="button" class="wb-set-row" data-page-open="' + esc(p.id) + '" data-page-file="' + f + '" data-state="' + (done === 3 ? 'passed' : done || r.draft ? 'started' : 'new') + '"><span class="wb-set-name">' + names()[f] + ' <small>' + lines(p.files[f]).length + ' lines</small></span><span class="wb-set-state">' + (done ? done + ' of 3 steps' : r.draft ? 'Started' : 'Not started') + '</span></button>';
      }).join('');
      return '<section class="wb-page-card"><h3>' + esc(p.name) + '</h3>' + (rows || '<p class="wb-small">Each file needs at least three lines before you can rebuild it.</p>') + '</section>';
    }).join('');
  }
  function renderSteps() {
    var r = rec(pid, file);
    $('#wb-page-steps').innerHTML = STEPS.map(function (s) { return '<button type="button" data-page-step="' + s[0] + '" aria-pressed="' + (s[0] === step) + '">' + s[1] + ' <small>' + tick(s[0], r[s[0]]) + '</small></button>'; }).join('');
  }
  function say(text, state) { $('#wb-page-status').textContent = text; $('#wb-page-status').dataset.state = state || ''; }

  /* ---------- step 1: order ---------- */
  function startOrder() {
    var all = lines(page(pid).files[file]), size = Math.ceil(all.length / MAX_PIECES), pieces = [];
    for (var i = 0; i < all.length; i += size) pieces.push(all.slice(i, i + size).join('\n'));
    var pool = pieces.map(function (_, n) { return n; });
    if (new Set(pieces).size > 1) do { shuffle(pool); } while (pool.every(function (n, at) { return pieces[n] === pieces[at]; }));
    task = { kind: 'order', pieces: pieces, pool: pool, placed: pieces.map(function () { return null; }), tries: 0, wrong: [] };
    renderOrder(); say('Tap the lines in the order they belong. Tap a placed line to take it back.');
  }
  function renderOrder() {
    var t = task, full = !t.pool.length, done = t.done;
    $('#wb-page-task').innerHTML = '<div class="wb-order"><div><h4>' + (done ? 'Your page' : 'Your page so far') + '</h4><ol class="wb-order-list" id="wb-order-placed">' + t.placed.slice(0, t.placed.reduce(function (last, n, at) { return n === null ? last : at + 1; }, 0)).map(function (n, at) {
      if (n === null) return '<li class="wb-order-hole">Next line goes here</li>';
      return '<li><button type="button" data-order-back="' + at + '"' + (done ? ' disabled' : '') + (t.wrong[at] ? ' data-wrong="true" aria-label="Wrong place: ' + esc(t.pieces[n]) + '"' : '') + '><code>' + esc(t.pieces[n]) + '</code></button></li>';
    }).join('') + '</ol></div>' + (full ? '' : '<div><h4>Lines to place · ' + t.pool.length + '</h4><div class="wb-order-list" id="wb-order-pool">' + t.pool.map(function (n) { return '<button type="button" data-order-take="' + n + '"><code>' + esc(t.pieces[n].replace(/^\s+/, '')) + '</code></button>'; }).join('') + '</div></div>') + '</div>' +
      '<div class="wb-drill-acts">' + (done ? '<button type="button" class="wb-primary" data-page-step="gaps">Next: fill the gaps</button>' : '<button type="button" class="wb-primary" data-order-check' + (full ? '' : ' disabled') + '>Check order</button>') + '<button type="button" data-page-again>Shuffle again</button></div>';
  }
  function checkOrder() {
    var t = task; t.tries++;
    t.wrong = t.placed.map(function (n, at) { return t.pieces[n] !== t.pieces[at]; });
    var bad = t.wrong.filter(Boolean).length;
    if (!bad) { t.done = true; score('order', t.tries === 1 ? 1 : 0.5); say('In order. That is your page.', 'right'); }
    else say(bad + (bad === 1 ? ' line is' : ' lines are') + ' in a different place from your page. Tap the marked ones to take them back. Some lines can work in more than one order; this compares with yours.', 'wrong');
    renderOrder();
  }

  /* ---------- step 2: gaps ---------- */
  var GAP = {
    html: [/<([a-z][a-z0-9]*)/g, /\s([a-z-]+)=/g, /="([^"<>\n]{1,24})"/g],
    css: [/^\s*([a-z-]+)\s*:/gm, /:\s*([^;{}\n]{1,24});/g],
    js: [/\b(const|let|function|return|if|for|of|while|else)\b/g, /\.([A-Za-z]\w{2,})/g, /"([^"\n]{1,24})"/g]
  };
  function gapsIn(text, name) {
    var found = [], at = 0, comment = [];
    text.split('\n').forEach(function (l) { if (/^\s*(?:\/\/|\/\*|<!--)/.test(l)) comment.push([at, at + l.length]); at += l.length + 1; });
    GAP[name].forEach(function (re) {
      Array.from(text.matchAll(re)).forEach(function (m) {
        var start = m.index + m[0].indexOf(m[1], name === 'html' && m[0][0] === '=' ? 2 : 0), end = start + m[1].length;
        if (m[1].trim() && !comment.some(function (c) { return start >= c[0] && start < c[1]; })) found.push({ start: start, end: end, text: m[1], line: text.slice(0, start).split('\n').length });
      });
    });
    // An opening tag and its closing tag on the same line are blanked together, or one would give the other away.
    if (name === 'html') found.forEach(function (g) {
      if (text[g.start - 1] !== '<') return;
      var end = text.indexOf('\n', g.end), close = text.indexOf('</' + g.text + '>', g.end);
      if (close >= 0 && (end < 0 || close < end)) g.mate = { start: close + 2, end: close + 2 + g.text.length, text: g.text, line: g.line };
    });
    var add = function (g) { picked.push(g); if (g.mate) picked.push(g.mate); }, room = function (g, max) { return picked.length + (g.mate ? 2 : 1) <= max; };
    var picked = [], free = function (g) { return !picked.some(function (p) { return g.start < p.end && p.start < g.end; }); };
    shuffle(found).forEach(function (g) { if (room(g, MAX_GAPS) && free(g) && !picked.some(function (p) { return p.line === g.line; })) add(g); });
    found.forEach(function (g) { if (picked.length < 5 && room(g, MAX_GAPS) && free(g) && (!g.mate || free(g.mate))) add(g); });
    return picked.sort(function (a, b) { return a.start - b.start; });
  }
  function startGaps() {
    var text = page(pid).files[file].replace(/\r/g, ''), gaps = gapsIn(text, file);
    task = { kind: 'gaps', text: text, gaps: gaps, chips: shuffle(gaps.map(function (g) { return g.text; })), filled: gaps.map(function () { return null; }), active: 0, tries: 0, wrong: [] };
    if (gaps.length < 2) { $('#wb-page-task').innerHTML = ''; say('This file is too short to make gaps in. Try it from blank instead.'); return; }
    renderGaps(); say('Tap a word to put it in the marked gap. Tap a filled gap to empty it.');
  }
  function renderGaps() {
    var t = task, h = '', at = 0, full = t.filled.every(function (f) { return f !== null; });
    t.gaps.forEach(function (g, i) {
      var f = t.filled[i];
      h += esc(t.text.slice(at, g.start)) + '<button type="button" class="wb-blank' + (f !== null ? ' wb-filled' : '') + (i === t.active && !t.done ? ' wb-active' : '') + '" data-gap="' + i + '"' + (t.wrong[i] ? ' data-wrong="true"' : '') + (t.done ? ' disabled' : '') + ' aria-label="Gap ' + (i + 1) + (f !== null ? ': ' + esc(t.chips[f]) : ', empty') + (t.wrong[i] ? ', not right' : '') + '">' + (f !== null ? esc(t.chips[f]) : '&nbsp;') + '</button>';
      at = g.end;
    });
    h += esc(t.text.slice(at));
    $('#wb-page-task').innerHTML = (t.done ? '' : '<div class="wb-chips" role="group" aria-label="Words to place">' + t.chips.map(function (c, i) { var used = t.filled.includes(i); return '<button type="button" class="wb-chip' + (used ? ' wb-used' : '') + '" data-gap-chip="' + i + '"' + (used ? ' disabled' : '') + '>' + esc(c) + '</button>'; }).join('') + '</div>') +
      '<pre class="wb-drill-code">' + h + '</pre><div class="wb-drill-acts">' + (t.done ? '<button type="button" class="wb-primary" data-page-step="blank">Next: write it from blank</button>' : '<button type="button" class="wb-primary" data-gap-check' + (full ? '' : ' disabled') + '>Check gaps</button>') + '<button type="button" data-page-again>New gaps</button></div>';
  }
  function checkGaps() {
    var t = task; t.tries++;
    t.wrong = t.gaps.map(function (g, i) { return t.chips[t.filled[i]] !== g.text; });
    var bad = t.wrong.filter(Boolean).length;
    if (!bad) { t.done = true; score('gaps', t.tries === 1 ? 1 : 0.5); say('Every gap is right.', 'right'); }
    else { t.active = t.wrong.indexOf(true); say(bad + (bad === 1 ? ' gap does' : ' gaps do') + ' not match your page. Tap the marked ones to empty them.', 'wrong'); }
    renderGaps();
  }

  /* ---------- step 3: from blank ---------- */
  function startBlank() {
    var files = Object.assign({}, page(pid).files); files[file] = rec(pid, file).draft || '';
    task = { kind: 'blank' };
    $('#wb-page-task').innerHTML = ''; $('#wb-page-bench').hidden = false; $('#wb-page-original').hidden = false; $('#wb-page-original').open = false;
    $('#wb-page-original pre').textContent = page(pid).files[file];
    bench.open({ files: files, file: file, only: true });
    say('Write ' + names()[file] + ' again from memory. ' + (file === 'html' ? 'Your CSS and JavaScript are used when you run it.' : 'The other two files come from your page.'));
  }
  /* lines in both, in the same order (longest common subsequence) */
  function compare(mine, original) {
    var a = lines(original).map(flat), b = lines(mine).map(flat), t = [], i, j;
    for (i = a.length; i >= 0; i--) { t[i] = []; for (j = b.length; j >= 0; j--) t[i][j] = i === a.length || j === b.length ? 0 : a[i] === b[j] ? 1 + t[i + 1][j + 1] : Math.max(t[i + 1][j], t[i][j + 1]); }
    var missing = [], extra = []; i = j = 0;
    while (i < a.length || j < b.length) {
      if (i < a.length && j < b.length && a[i] === b[j]) { i++; j++; }
      else if (j >= b.length || (i < a.length && t[i + 1][j] >= t[i][j + 1])) missing.push(a[i++]);
      else extra.push(b[j++]);
    }
    return { same: a.length - missing.length, total: a.length, missing: missing, extra: extra };
  }
  function finishBlank(message) { score('blank', rec(pid, file).peeked ? 0.5 : 1); say(message, 'right'); }
  function compareBlank() {
    var mine = bench.files()[file];
    if (!mine.trim()) { bench.result('<p class="wb-small">Write something first, then compare.</p>'); return; }
    var c = compare(mine, page(pid).files[file]), some = function (title, list) { return list.length ? '<h4>' + title + '</h4><pre class="wb-diff">' + esc(list.slice(0, 8).join('\n')) + (list.length > 8 ? '\n… and ' + (list.length - 8) + ' more' : '') + '</pre>' : ''; };
    if (!c.missing.length && !c.extra.length) { bench.result('<p><strong>All ' + c.total + ' lines match your page.</strong></p>'); finishBlank('Rebuilt from blank.'); return; }
    // Showing the lines that differ is a look at the original, so a later finish counts as done with help.
    save({ peeked: true }); ctx.save();
    bench.result('<div class="wb-set-result" data-state="failed"><p role="status"><strong>' + c.same + ' of ' + c.total + ' lines match your page.</strong> Spaces and blank lines are ignored.</p>' + some('In your page, not in this version', c.missing) + some('Only in this version', c.extra) + '<p class="wb-small">Different is not always wrong. If yours runs the same, count it.</p><button type="button" data-page-count>It works the same · count it</button></div>');
  }

  function clearBlank() {
    if (bench.files()[file].trim() && !confirm('Clear what you wrote and start from an empty file? Your project is not changed.')) return;
    save({ draft: '', peeked: false }); ctx.save(); startBlank();
  }

  /* ---------- opening and leaving ---------- */
  function start(name) {
    step = name; bench.stop(); $('#wb-page-bench').hidden = true; $('#wb-page-original').hidden = true; renderSteps();
    ({ order: startOrder, gaps: startGaps, blank: startBlank })[step]();
  }
  function openPage(id, name) {
    var p = page(id); if (!p || !usable(p.files[name])) return;
    pid = id; file = name;
    $('#wb-pages-home').hidden = true; $('#wb-page-work').hidden = false;
    $('#wb-page-title').textContent = p.name; $('#wb-page-file').textContent = names()[file];
    var r = rec(id, name); start(!r.order && !r.draft ? 'order' : !r.gaps && !r.draft ? 'gaps' : 'blank');
    ctx.focus($('#wb-page-title'));
  }
  function home(focus) { pid = null; task = null; bench.stop(); $('#wb-pages-home').hidden = false; $('#wb-page-work').hidden = true; renderList(); if (focus) ctx.focus($('#wb-pages-title')); }

  function click(e) {
    var b = e.target.closest('button'); if (!b || b.disabled) return;
    var d = b.dataset, t = task;
    if (d.pageOpen) { openPage(d.pageOpen, d.pageFile); return; }
    if (b.id === 'wb-page-back') { home(true); return; }
    if (!pid) return;
    if (d.pageStep) start(d.pageStep);
    else if (d.pageAgain !== undefined) start(step);
    else if (d.orderTake) { t.pool.splice(t.pool.indexOf(Number(d.orderTake)), 1); t.placed[t.placed.indexOf(null)] = Number(d.orderTake); renderOrder(); }
    else if (d.orderBack) { t.pool.push(t.placed[d.orderBack]); t.placed[d.orderBack] = null; t.wrong[d.orderBack] = false; renderOrder(); }
    else if (d.orderCheck !== undefined) checkOrder();
    else if (d.gapChip) { if (t.filled[t.active] !== null) t.active = t.filled.indexOf(null); if (t.active < 0) return; t.filled[t.active] = Number(d.gapChip); t.wrong[t.active] = false; t.active = Math.max(0, t.filled.indexOf(null)); renderGaps(); }
    else if (d.gap) { t.active = Number(d.gap); t.filled[t.active] = null; t.wrong[t.active] = false; renderGaps(); }
    else if (d.gapCheck !== undefined) checkGaps();
    else if (d.pageCount !== undefined) { bench.result(''); finishBlank('Counted as rebuilt, in your own version.'); }
  }
  function mount(context) {
    ctx = context; root = ctx.root;
    if (!window.WebStudioBench || !$('#wb-pages-home')) { ctx = null; return false; }
    bench = window.WebStudioBench.create({ host: $('#wb-page-bench'), actions: [['compare', 'Compare with my page', 'wb-bench-check'], ['original', 'Run the original'], ['clear', 'Start blank again', 'wb-quiet']],
      onEdit: function (files) { if (pid) { save({ draft: files[file] }); bench.result(''); } },
      onClick: function (name) { if (name === 'compare') compareBlank(); else if (name === 'original') bench.run(page(pid).files); else if (name === 'clear') clearBlank(); } });
    $('[data-screen="pages"]').addEventListener('click', click);
    $('#wb-page-original').addEventListener('toggle', function () { if ($('#wb-page-original').open && pid && !rec(pid, file).blank && !rec(pid, file).peeked) { save({ peeked: true }); ctx.save(); } });
    return true;
  }
  window.WebStudioPages = { mount: mount, home: function () { if (ctx) home(false); }, leave: function () { if (ctx) bench.stop(); }, _test: { compare: compare, gapsIn: gapsIn } };
})();
