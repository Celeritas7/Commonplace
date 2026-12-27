/* studio-drills.js: practice inside each lesson, ported from the Python lessons (lib/lesson-drills.js, lib/random/fd.js).
 *   Match it   under part 2 (The mental model): pick what each piece is. A wrong pick greys out; practice only.
 *   Drills     under part 8 (Quick recap): per idea, tap-to-fill a blank, then spot the bug. Soft lock: the next
 *              drill opens once this one is answered, and Skip ahead opens them all. Results save in the lesson
 *              record (drills: { <name>: { d1, d2, misses } }, 1 = right first time, 0.5 = needed another try) and sync.
 *   Soft gate  "Next lesson" on Before you go asks first if this lesson's 5-question check is not passed yet.
 * Content: studio-drills-data.js. studio.js calls mount(ctx) once, render() before the reader wraps sentences,
 * and gate(go) from the Next lesson button. */
(function () {
  'use strict';
  var ctx = null, root = null, prose = null, DATA = window.WEB_STUDIO_DRILLS || {};
  var at = {}, allOpen = {};   // which idea is open per lesson, and whether Skip ahead was used, this visit

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function lang() { return ctx.lesson(); }
  function lesson() { return ctx.state(lang()); }
  function body(part) { return prose.querySelector('[data-read-part="' + part + '"] .wb-part-body'); }
  function seeded(a, seed) {   // the same chip order every time for one drill, as in fd.js
    var h = 0, i; for (i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) & 0x7fffffff;
    a = a.slice(); for (i = a.length - 1; i > 0; i--) { h = (h * 1103515245 + 12345) & 0x7fffffff; var j = h % (i + 1), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  /* ---------- Match it ---------- */
  function renderMatch(spec) {
    var box = document.createElement('section'); box.className = 'wb-match'; box.setAttribute('aria-label', 'Match it');
    var h = '<div class="wb-practice-head"><span>Match it</span><small>Practice · not scored</small></div><p class="wb-practice-ask">' + esc(spec.ask) + '</p>';
    spec.rows.forEach(function (row, r) {
      h += '<div class="wb-match-row" data-row="' + r + '"><code>' + esc(row.term) + '</code><div class="wb-match-opts">' +
        spec.choices.map(function (c, i) { return '<button type="button" class="wb-opt" data-pick="' + i + '">' + esc(c) + '</button>'; }).join('') + '</div></div>';
    });
    h += '<p class="wb-practice-why" hidden>✓ ' + esc(spec.why) + '</p>';
    box.innerHTML = h;
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-pick]'); if (!b || b.disabled) return;
      var row = b.closest('.wb-match-row'), want = spec.rows[Number(row.dataset.row)].answer;
      if (Number(b.dataset.pick) === want) {
        b.classList.add('wb-right'); row.classList.add('wb-done');
        row.querySelectorAll('button').forEach(function (o) { o.disabled = true; });
        if (box.querySelectorAll('.wb-match-row:not(.wb-done)').length === 0) box.querySelector('.wb-practice-why').hidden = false;
      } else { b.classList.add('wb-wrong'); b.disabled = true; }
    });
    body(1).appendChild(box);
  }

  /* ---------- Drills ---------- */
  function records() { var s = lesson(); if (!s.drills || typeof s.drills !== 'object') s.drills = {}; return s.drills; }
  function resolved(f) { var r = records()[f.name] || {}; return !!(r.d1 && r.d2); }
  function isOpen(list, i) { return allOpen[lang()] || i === 0 || resolved(list[i - 1]); }

  function cloze(host, d, id, onDone, solved) {
    var fills = d.blanks.map(function (b) { return solved ? b.a : null; }), active = 0, checked = !!solved, res = d.blanks.map(function () { return !!solved; }), seen = {}, pool = [];
    d.blanks.forEach(function (b) { pool.push(b.a); (b.lures || []).forEach(function (l) { pool.push(l); }); });
    var chips = seeded(pool.filter(function (t) { if (seen[t]) return false; seen[t] = 1; return true; }), id);
    function usedUp(t) { var need = d.blanks.filter(function (b) { return b.a === t; }).length || 1; return fills.filter(function (f) { return f === t; }).length >= need; }
    function draw() {
      var code = '';
      d.code.split(/\{\{(\d+)\}\}/).forEach(function (p, i) {
        if (i % 2 === 0) { code += esc(p); return; }
        var n = Number(p) - 1, cls = 'wb-blank';
        if (checked) cls += res[n] ? ' wb-right' : ' wb-wrong'; else if (fills[n] !== null) cls += ' wb-filled';
        if (!checked && n === active) cls += ' wb-active';
        code += '<button type="button" class="' + cls + '" data-blank="' + n + '" aria-label="Blank ' + (n + 1) + (fills[n] !== null ? ': ' + esc(fills[n]) : '') + '"' + (checked ? ' disabled' : '') + '>' + (fills[n] !== null ? esc(fills[n]) : '▁▁▁') + '</button>';
      });
      var filled = fills.filter(function (f) { return f !== null; }).length, all = checked && res.every(Boolean);
      var h = '<p class="wb-practice-ask">' + esc(d.ask) + '</p><pre class="wb-drill-code">' + code + '</pre>';
      if (!checked) {
        h += '<div class="wb-chips" aria-label="Choices">' + chips.map(function (t) { return '<button type="button" class="wb-chip' + (usedUp(t) ? ' wb-used' : '') + '" data-chip="' + esc(t) + '"' + (usedUp(t) ? ' disabled' : '') + '>' + esc(t) + '</button>'; }).join('') + '</div>' +
          '<div class="wb-drill-acts"><button type="button" class="wb-primary" data-act="check"' + (filled < d.blanks.length ? ' disabled' : '') + '>Check</button><button type="button" class="wb-quiet" data-act="clear"' + (filled ? '' : ' disabled') + '>Clear</button></div>';
      } else {
        h += verdict(all, d.why);
        if (!all) h += '<div class="wb-drill-acts"><button type="button" class="wb-quiet" data-act="retry">Try again</button></div>';
      }
      host.innerHTML = h;
    }
    host.addEventListener('click', function (e) {
      var t = e.target.closest('button'); if (!t || t.disabled) return;
      if (t.dataset.blank != null && !checked) { var n = Number(t.dataset.blank); if (fills[n] !== null) fills[n] = null; active = n; draw(); return; }
      if (t.dataset.chip != null && !checked) { fills[active] = t.dataset.chip; var next = fills.indexOf(null); active = next < 0 ? active : next; draw(); return; }
      if (t.dataset.act === 'check') { res = d.blanks.map(function (b, i) { return fills[i] === b.a; }); checked = true; draw(); onDone(res.every(Boolean)); }
      else if (t.dataset.act === 'clear') { fills = fills.map(function () { return null; }); active = 0; draw(); }
      else if (t.dataset.act === 'retry') { fills = fills.map(function () { return null; }); active = 0; checked = false; res = []; draw(); }
    });
    draw();
  }
  function mcq(host, d, onDone, solved) {
    var picked = solved ? d.answer : null;
    function draw() {
      var h = '<p class="wb-practice-ask">' + esc(d.ask) + '</p>' + (d.code ? '<pre class="wb-drill-code">' + esc(d.code) + '</pre>' : '') + '<div class="wb-drill-opts">';
      d.options.forEach(function (o, i) {
        var cls = 'wb-opt'; if (picked !== null) cls += i === d.answer ? ' wb-right' : i === picked ? ' wb-wrong' : ' wb-dim';
        h += '<button type="button" class="' + cls + '" data-option="' + i + '"' + (picked !== null ? ' disabled' : '') + '>' + esc(o) + '</button>';
      });
      h += '</div>';
      if (picked !== null) {
        h += verdict(picked === d.answer, d.why);
        if (picked !== d.answer) h += '<div class="wb-drill-acts"><button type="button" class="wb-quiet" data-act="retry">Try again</button></div>';
      }
      host.innerHTML = h;
    }
    host.addEventListener('click', function (e) {
      var t = e.target.closest('button'); if (!t || t.disabled) return;
      if (t.dataset.option != null && picked === null) { picked = Number(t.dataset.option); draw(); onDone(picked === d.answer); return; }
      if (t.dataset.act === 'retry') { picked = null; draw(); }
    });
    draw();
  }
  function verdict(ok, why) { return '<p class="wb-verdict ' + (ok ? 'wb-right' : 'wb-wrong') + '" role="status"><b>' + (ok ? '✓ Right.' : '× Not yet.') + '</b> ' + why + '</p>'; }

  function renderDrills(list) {
    var box = document.createElement('section'); box.className = 'wb-drills'; box.id = 'wb-drills'; box.setAttribute('aria-labelledby', 'wb-drills-title');
    body(7).appendChild(box);
    var key = lang();
    if (at[key] == null) { at[key] = 0; for (var i = 0; i < list.length; i++) if (!resolved(list[i])) { at[key] = i; break; } }
    function draw() {
      var i = at[key], f = list[i], r = records()[f.name] || {}, done = 0;
      list.forEach(function (x) { if (resolved(x)) done++; });
      var dots = list.map(function (x, n) {
        var cls = n === i ? 'wb-here' : resolved(x) ? 'wb-cleared' : isOpen(list, n) ? '' : 'wb-locked';
        return '<button type="button" class="' + cls + '" data-go="' + n + '" aria-label="Idea ' + (n + 1) + (resolved(x) ? ', done' : '') + '"' + (isOpen(list, n) ? '' : ' disabled') + '>' + (n + 1) + '</button>';
      }).join('');
      var canD2 = allOpen[key] || !!r.d1;
      box.innerHTML = '<h3 id="wb-drills-title">Drills</h3><p class="wb-small">Two per idea: fill the blank, then spot the bug. Optional, and where reading turns into recall. <span id="wb-drills-count">' + done + ' of ' + list.length + ' done.</span></p>' +
        '<div class="wb-drill-rail"><div class="wb-drill-dots">' + dots + '</div><span>' + (i + 1) + ' / ' + list.length + '</span></div>' +
        '<h4 class="wb-drill-title">' + esc(f.title) + '</h4><p class="wb-drill-concept">' + f.concept + '</p>' +
        '<div class="wb-drill"><div class="wb-practice-head"><span>' + esc(f.d1.kind) + '</span><small>Drill 1 of 2</small></div><div data-host="d1"></div></div>' +
        '<div class="wb-drill' + (canD2 ? '' : ' wb-drill-locked') + '" data-slot="d2"><div class="wb-practice-head"><span>' + esc(f.d2.kind) + '</span><small>Drill 2 of 2</small></div>' + (canD2 ? '<div data-host="d2"></div>' : '<p class="wb-small">Answer drill 1 to open this one.</p>') + '</div>' +
        '<div class="wb-drill-nav"><button type="button" class="wb-quiet" data-nav="prev"' + (i ? '' : ' disabled') + '>← Previous idea</button>' +
        (allOpen[key] ? '' : '<button type="button" class="wb-quiet" data-nav="skip">Skip ahead</button>') +
        '<button type="button" class="wb-quiet" data-nav="next"' + (i < list.length - 1 && isOpen(list, i + 1) ? '' : ' disabled') + '>Next idea →</button></div>' +
        '<p class="wb-drills-done"' + (done === list.length ? '' : ' hidden') + '>✓ All ' + list.length + ' ideas cleared</p>';
      cloze(box.querySelector('[data-host="d1"]'), f.d1, key + ':' + f.name + ':d1', result('d1', f), r.d1 === 1);
      if (canD2) mcq(box.querySelector('[data-host="d2"]'), f.d2, result('d2', f), r.d2 === 1);
    }
    // after an answer: keep the verdict on screen; refresh progress, unlock drill 2 and the next idea
    function chrome() {
      var i = at[key], f = list[i], r = records()[f.name] || {}, done = 0;
      list.forEach(function (x) { if (resolved(x)) done++; });
      box.querySelector('#wb-drills-count').textContent = done + ' of ' + list.length + ' done.';
      box.querySelectorAll('.wb-drill-dots [data-go]').forEach(function (b) {
        var n = Number(b.dataset.go), x = list[n], open = isOpen(list, n);
        b.className = n === i ? 'wb-here' : resolved(x) ? 'wb-cleared' : open ? '' : 'wb-locked'; b.disabled = !open;
        b.setAttribute('aria-label', 'Idea ' + (n + 1) + (resolved(x) ? ', done' : ''));
      });
      var next = box.querySelector('[data-nav="next"]'); next.disabled = !(i < list.length - 1 && isOpen(list, i + 1));
      box.querySelector('.wb-drills-done').hidden = done !== list.length;
      var slot = box.querySelector('[data-slot="d2"]');
      if (r.d1 && slot.classList.contains('wb-drill-locked')) {
        slot.classList.remove('wb-drill-locked'); slot.querySelector('.wb-small').remove();
        var host = document.createElement('div'); host.dataset.host = 'd2'; slot.appendChild(host);
        mcq(host, f.d2, result('d2', f), false);
      }
    }
    function result(slot, f) {
      return function (ok) {
        var recs = records(), r = recs[f.name] || (recs[f.name] = {});
        r[slot] = r[slot] === 0.5 || !ok ? 0.5 : 1; // the first attempt counts: 1 only when right first time
        if (!ok) r.misses = (r.misses || 0) + 1;
        ctx.save();
        chrome();
      };
    }
    box.addEventListener('click', function (e) {
      var t = e.target.closest('button'); if (!t || t.disabled || t.closest('[data-host]')) return;
      if (t.dataset.go != null) { var n = Number(t.dataset.go); if (isOpen(list, n)) { at[key] = n; draw(); } return; }
      if (t.dataset.nav === 'prev' && at[key] > 0) { at[key]--; draw(); }
      else if (t.dataset.nav === 'next' && at[key] < list.length - 1 && isOpen(list, at[key] + 1)) { at[key]++; draw(); }
      else if (t.dataset.nav === 'skip') { allOpen[key] = true; draw(); }
    });
    draw();
  }

  /* ---------- soft gate before the next lesson ---------- */
  function gate(go) {
    var q = ctx.check(lang());
    if (q.passed) return false;
    var panel = root.querySelector('#wb-gate');
    if (!panel) {
      panel = document.createElement('div'); panel.id = 'wb-gate'; panel.className = 'wb-gate'; panel.setAttribute('role', 'alertdialog'); panel.setAttribute('aria-labelledby', 'wb-gate-text');
      var actions = root.querySelector('.wb-finish-actions');
      actions.parentNode.insertBefore(panel, actions.nextSibling);
    }
    panel.innerHTML = '<p id="wb-gate-text"><strong>' + (q.taken ? 'This lesson’s check is not passed yet (' + q.score + ' / 5).' : 'You have not taken this lesson’s check yet.') + '</strong> Aim for 4 / 5 before moving on. You can still go on.</p>' +
      '<div class="wb-gate-acts"><button type="button" class="wb-primary" data-gate="check">' + (q.taken ? 'Review the check' : 'Take the check') + '</button><button type="button" class="wb-quiet" data-gate="go">Go on anyway</button></div>';
    panel.hidden = false;
    panel.onclick = function (e) {
      var b = e.target.closest('[data-gate]'); if (!b) return;
      panel.hidden = true;
      if (b.dataset.gate === 'go') go();
      else { var c = root.querySelector('#wb-finish .wb-check-step'); if (c) c.scrollIntoView({ block: 'start', behavior: 'auto' }); var f = root.querySelector('#wb-quiz-question button, #wb-quiz-result button'); if (f) f.focus({ preventScroll: true }); }
    };
    panel.querySelector('[data-gate="check"]').focus({ preventScroll: true });
    return true;
  }

  function mount(context) { ctx = context; root = ctx.root; prose = root.querySelector('#wb-prose'); }
  function render() {
    if (!ctx) return;
    var g = root.querySelector('#wb-gate'); if (g) g.hidden = true;
    var data = DATA[lang()];
    if (!data) return;
    if (data.match) renderMatch(data.match);
    if (data.drills && data.drills.length) renderDrills(data.drills);
  }
  window.WebStudioDrills = { mount: mount, render: render, gate: gate, cloze: cloze, mcq: mcq };   // cloze and mcq are reused by studio-review.js
})();
