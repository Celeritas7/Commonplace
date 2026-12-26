/* studio-sets.js: Practice sets. Six graded exercises per section (studio-sets-data.js), each with its own
 * code, so nothing here changes the shared study project. The browser checks the real page.
 * Record, saved.sets: { <exercise id>: { at, tries, last, passed, help, files } }
 *   passed  1 = passed without help, 0.5 = passed after a hint or the solution. It only ever improves.
 *   last    passed, failed or error: the latest check. Not passed yet + a failed check = in the Mistake Bank.
 *   files   your code, once you change it.
 * studio.js calls mount(ctx) once, then open(language) and leave() as the screen changes. */
(function () {
  'use strict';
  var NAMES = { html: 'HTML', css: 'CSS', js: 'JavaScript' }, ctx, root, bench, data, language = 'html', openId = null, hints = 0, busy = 0;
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function $(s) { return root.querySelector(s); }
  function rec(id) { return (ctx.sets() || {})[id] || {}; }
  function save(id, change) { var next = Object.assign({}, rec(id), change, { at: new Date().toISOString() }); ctx.setSet(id, next); return next; }
  function mark(r) { return r.passed === 1 ? '✓ Passed' : r.passed ? '✓ Passed with help' : r.last ? '↺ Try again' : r.files ? 'Started' : 'Not started'; }
  function key(r) { return r.passed ? 'passed' : r.last ? 'retry' : r.files ? 'started' : 'new'; }
  function progress(lang) { var list = data ? data.byLanguage(lang) : []; return { done: list.filter(function (ex) { return rec(ex.id).passed; }).length, total: list.length }; }
  function toRetry() { return data ? data.list.filter(function (ex) { var r = rec(ex.id); return r.last && !r.passed; }) : []; }

  function renderList() {
    $('#wb-sets-tabs').innerHTML = Object.keys(NAMES).map(function (lang) { var p = progress(lang); return '<button type="button" data-set-language="' + lang + '" aria-pressed="' + (lang === language) + '">' + NAMES[lang] + ' <small>' + p.done + '/' + p.total + '</small></button>'; }).join('');
    var list = data.byLanguage(language), h = '';
    [1, 2, 3].forEach(function (level) {
      var rows = list.filter(function (ex) { return ex.level === level; }); if (!rows.length) return;
      h += '<h3>' + data.levels[level] + '</h3><ol class="wb-set-list">' + rows.map(function (ex) {
        var r = rec(ex.id);
        return '<li><button type="button" class="wb-set-row" data-set-open="' + ex.id + '" data-state="' + key(r) + '"><span class="wb-set-name">' + esc(ex.title) + '</span><span class="wb-set-state">' + mark(r) + '</span></button></li>';
      }).join('') + '</ol>';
    });
    $('#wb-sets-list').innerHTML = h;
  }
  function renderHints(ex) {
    $('#wb-set-hints').innerHTML = ex.hints.slice(0, hints).map(function (hint, i) { return '<p><strong>Hint ' + (i + 1) + ':</strong> ' + esc(hint) + '</p>'; }).join('');
    $('#wb-set-hint').disabled = hints >= ex.hints.length;
    $('#wb-set-hint').textContent = hints >= ex.hints.length ? 'All hints shown' : 'Show hint ' + (hints + 1);
  }
  function neighbours(ex) { var list = data.byLanguage(ex.language); return list[list.indexOf(ex) + 1] || null; }
  function renderHead(ex) {
    var r = rec(ex.id), list = data.byLanguage(ex.language), next = neighbours(ex);
    $('#wb-set-level').textContent = NAMES[ex.language] + ' · ' + data.levels[ex.level] + ' · ' + (list.indexOf(ex) + 1) + ' of ' + list.length;
    $('#wb-set-title').textContent = ex.title;
    $('#wb-set-goal').textContent = ex.goal;
    $('#wb-set-mark').textContent = mark(r) + (r.tries ? ' · ' + r.tries + (r.tries === 1 ? ' check' : ' checks') : '');
    $('#wb-set-mark').dataset.state = key(r);
    $('#wb-set-next').textContent = next ? 'Next: ' + next.title + ' →' : 'Back to the sets →';
  }
  function openExercise(id) {
    var ex = data.get(id); if (!ex) return;
    busy++; openId = id; language = ex.language; hints = 0;
    $('#wb-sets-home').hidden = true; $('#wb-set-work').hidden = false;
    renderHead(ex); renderHints(ex);
    $('#wb-set-criteria').innerHTML = ex.checks.map(function (c) { return '<li>' + esc(c.label) + '</li>'; }).join('');
    $('#wb-set-solution').open = false;
    $('#wb-set-solution pre').textContent = ex.solution[ex.language];
    bench.open({ files: rec(id).files || ex.starter, file: ex.language });
    bench.button('check').disabled = false;
    ctx.focus($('#wb-set-title'));
  }
  function home(focus) {
    busy++; openId = null; bench.stop();
    $('#wb-sets-home').hidden = false; $('#wb-set-work').hidden = true;
    renderList(); if (focus) ctx.focus($('#wb-sets-title'));
  }
  function results(ex, r) {
    var ok = r.status === 'passed', failed = r.checks.filter(function (c) { return !c.passed; }).length;
    var head = ok ? 'Passed. Every check is right.' : r.status === 'failed' ? failed + ' of ' + r.checks.length + ' checks need another try.' : 'The check could not finish. ' + (r.error || '');
    return '<div class="wb-set-result" data-state="' + r.status + '"><p role="status"><strong>' + esc(head) + '</strong></p><ul class="wb-check-results">' + r.checks.map(function (row) {
      var c = ex.checks.find(function (x) { return x.id === row.id; });
      return '<li class="wb-check-row" data-passed="' + row.passed + '"><strong>' + (row.passed ? 'Passed: ' : 'Try again: ') + esc(c.label) + '</strong>' + (row.passed ? '' : '<p>Expected: ' + esc(row.expected) + '<br>Observed: ' + esc(row.actual) + '</p><p>' + esc(c.why) + '</p>') + '</li>';
    }).join('') + '</ul></div>';
  }
  function check() {
    var ex = data.get(openId), own = ++busy, code = JSON.stringify(bench.files()); if (!ex) return;
    bench.button('check').disabled = true; bench.result('');
    bench.check(ex.id).then(function (r) {
      if (own !== busy) return;
      bench.button('check').disabled = false;
      if (r.status === 'cancelled') { bench.status('Check stopped. Nothing was recorded.'); return; }
      if (JSON.stringify(bench.files()) !== code) { bench.status('The code changed during the check. Check again.'); return; }
      var old = rec(ex.id), change = { last: r.status, tries: (old.tries || 0) + 1 };
      if (r.status === 'passed') change.passed = Math.max(old.passed || 0, old.help ? 0.5 : 1);
      save(ex.id, change); ctx.save();
      bench.status(''); bench.result(results(ex, r)); renderHead(ex); ctx.changed();
    });
  }
  function edited(files) { if (!openId) return; busy++; bench.button('check').disabled = false; bench.result(''); save(openId, { files: files }); }
  function helped() { if (!rec(openId).passed && !rec(openId).help) { save(openId, { help: true }); ctx.save(); } }

  function renderBank() {
    var box = $('#wb-mistakes-sets'), list = toRetry(); if (!box) return;
    box.innerHTML = list.length ? '<h3>Practice sets to retry</h3>' + list.map(function (ex) {
      return '<article class="wb-mistake"><div><p class="wb-eyebrow">' + NAMES[ex.language].toUpperCase() + ' · ' + data.levels[ex.level].toUpperCase() + '</p><h3>' + esc(ex.title) + '</h3><p class="wb-small">' + rec(ex.id).tries + (rec(ex.id).tries === 1 ? ' check' : ' checks') + ' so far. It leaves this list when it passes.</p></div><button type="button" data-set-retry="' + ex.id + '">Try again</button></article>';
    }).join('') : '';
  }

  function mount(context) {
    ctx = context; root = ctx.root; data = window.WebStudioSetData;
    if (!data || !window.WebStudioBench || !$('#wb-sets-home')) { data = null; return false; }
    bench = window.WebStudioBench.create({ host: $('#wb-set-bench'), actions: [['check', 'Check', 'wb-bench-check']], onEdit: edited, onClick: function (name) { if (name === 'check') check(); } });
    root.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b || b.disabled) return;
      if (b.dataset.setLanguage) { language = b.dataset.setLanguage; renderList(); }
      else if (b.dataset.setOpen) openExercise(b.dataset.setOpen);
      else if (b.dataset.setRetry) { ctx.show(); openExercise(b.dataset.setRetry); }
      else if (b.dataset.setsFor !== undefined) { language = b.dataset.setsFor || ctx.language(); ctx.show(); home(true); }
    });
    $('#wb-set-back').onclick = function () { home(true); };
    $('#wb-set-next').onclick = function () { var next = neighbours(data.get(openId)); if (next) openExercise(next.id); else home(true); };
    $('#wb-set-hint').onclick = function () { hints++; helped(); renderHints(data.get(openId)); };
    $('#wb-set-solution').addEventListener('toggle', function () { if ($('#wb-set-solution').open && openId) helped(); });
    $('#wb-set-restart').onclick = function () {
      var ex = data.get(openId);
      if (rec(openId).files && !confirm('Put the starting code back? Your code for this exercise will be replaced. Its result stays.')) return;
      busy++; save(openId, { files: Object.assign({}, ex.starter) }); bench.open({ files: ex.starter, file: ex.language }); bench.button('check').disabled = false;
    };
    return true;
  }
  window.WebStudioSets = {
    mount: mount, home: function () { if (data) home(false); }, leave: function () { if (data) { busy++; bench.stop(); bench.button('check').disabled = false; } },
    progress: progress, renderBank: function () { if (data) renderBank(); }, retryCount: function () { return toRetry().length; }
  };
})();
