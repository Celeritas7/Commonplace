/* studio-review.js: one place to review what went wrong, on a spaced schedule (Phase 4).
 *   Review items  every 5-question check answer that was wrong, and every drill that needed another try
 *                 (drills: d1 or d2 = 0.5). Exercises that failed their last check stay in the exercise list
 *                 (studio-practice.js), shown on the same Mistake Bank screen.
 *   Schedule      Leitner boxes kept in the study record: review: { <id>: { box, due, at, n } }. A right answer
 *                 moves the item up a box (next review in 1, 3, 7, 14, then 30 days); box 5 means learned.
 *                 A wrong answer sends it back to box 0, due tomorrow. Only the first answer to a card counts.
 *   Today card    under Continue learning: how many items are due, exercises to retry, and Review now.
 * Ids: check:<lang>:<question index>, drill:<lang>:<idea name>:d1|d2. studio.js calls mount(ctx) once,
 * render() whenever the book redraws, and renderBank() when the Mistake Bank opens. */
(function () {
  'use strict';
  var LANGS = ['html', 'css', 'js'], NAMES = { html: 'HTML', css: 'CSS', js: 'JavaScript' };
  var GAPS = [1, 3, 7, 14, 30], LEARNED = 5;
  var ctx = null, root = null, session = null;

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function day(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function today() { return day(ctx.now()); }
  function plus(days) { var d = ctx.now(); d.setDate(d.getDate() + days); return day(d); }
  function shortDate(s) { var p = s.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); }
  function record() { return ctx.review() || {}; }

  /* ---------- items ---------- */
  function items() {
    var list = [], have = {}, rec = record(), drills = window.WEB_STUDIO_DRILLS || {};
    function add(item) { if (have[item.id]) return; have[item.id] = 1; item.rec = rec[item.id] || null; list.push(item); }
    LANGS.forEach(function (lang) {
      var s = ctx.state(lang), quiz = ctx.chapters[lang].quiz, ideas = (drills[lang] && drills[lang].drills) || [];
      function check(i) { var q = quiz[i]; return { id: 'check:' + lang + ':' + i, lang: lang, kind: 'Check question', title: q.q, card: { ask: q.q, options: q.a, answer: q.correct, why: esc(q.why) } }; }
      function drill(f, slot) { return { id: 'drill:' + lang + ':' + f.name + ':' + slot, lang: lang, kind: slot === 'd1' ? 'Fill the blank' : 'Spot the bug', title: f.title, card: f[slot], fill: slot === 'd1' }; }
      if (s.submitted) quiz.forEach(function (q, i) { if (s.answers[i] !== null && s.answers[i] !== undefined && s.answers[i] !== q.correct) add(check(i)); });
      ideas.forEach(function (f) { var r = (s.drills || {})[f.name] || {}; ['d1', 'd2'].forEach(function (slot) { if (r[slot] === 0.5) add(drill(f, slot)); }); });
      // items already on the schedule stay until learned, even if the check was retaken since
      Object.keys(rec).forEach(function (id) {
        var m = id.split(':'); if (m[1] !== lang) return;
        if (m[0] === 'check' && quiz[Number(m[2])]) add(check(Number(m[2])));
        if (m[0] === 'drill') { var f = ideas.find(function (x) { return x.name === m[2]; }); if (f && f[m[3]]) add(drill(f, m[3])); }
      });
    });
    return list;
  }
  function state(item) {
    if (item.rec && item.rec.box >= LEARNED) return 'learned';
    return !item.rec || item.rec.due <= today() ? 'due' : 'later';
  }
  function due() { return items().filter(function (i) { return state(i) === 'due'; }).sort(function (a, b) { return ((a.rec && a.rec.due) || '').localeCompare((b.rec && b.rec.due) || '') || a.id.localeCompare(b.id); }); }
  function answer(item, ok) {
    var old = record()[item.id] || { box: 0, n: 0 }, box = ok ? Math.min(LEARNED, old.box + 1) : 0;
    ctx.setReview(item.id, { box: box, due: plus(ok ? GAPS[Math.min(box, GAPS.length) - 1] : 1), at: ctx.now().toISOString(), n: (old.n || 0) + 1 });
  }

  /* ---------- Today card ---------- */
  function render() {
    if (!ctx) return;
    var card = root.querySelector('#wb-today'); if (!card) return;
    var list = items(), n = list.filter(function (i) { return state(i) === 'due'; }).length, retry = ctx.exercisesToRetry();
    var later = list.filter(function (i) { return state(i) === 'later'; }).map(function (i) { return i.rec.due; }).sort()[0];
    if (!n && !retry && !later) { card.hidden = true; return; }
    var bits = [];
    if (n) bits.push(n + ' to review');
    if (retry) bits.push(retry + ' exercise' + (retry === 1 ? '' : 's') + ' to retry');
    if (!bits.length) bits.push('Nothing due. Next review ' + shortDate(later));
    card.hidden = false; card.dataset.due = String(n + retry);
    var html = '<div class="wb-today-copy"><span class="wb-eyebrow">TODAY</span><strong id="wb-today-summary">' + esc(bits.join(' · ')) + '</strong></div>' +
      '<div class="wb-today-acts">' + (n ? '<button type="button" class="wb-primary" data-today="review">Review now</button>' : '') + '<button type="button" class="wb-quiet" data-today="bank">Mistake Bank</button></div>';
    if (card.innerHTML !== html) card.innerHTML = html;   // a save on every click redraws this: keep the same buttons
  }

  /* ---------- My learning: the Mistake Bank card ---------- */
  function renderCard() {
    var out = ctx && root.querySelector('#wb-bank-state'); if (!out) return;
    var n = due().length, retry = ctx.exercisesToRetry(), bits = [];
    if (n) bits.push(n + ' to review today');
    if (retry) bits.push(retry + ' exercise' + (retry === 1 ? '' : 's') + ' to retry');
    out.textContent = bits.length ? bits.join(' · ') : items().length ? 'Nothing due today.' : 'Empty for now. Questions, drills and exercises you get wrong appear here.';
  }

  /* ---------- Mistake Bank: review section ---------- */
  function renderBank() {
    if (!ctx) return;
    var box = root.querySelector('#wb-review'); if (!box) return;
    if (session) { drawCard(box); return; }
    var list = items(), n = list.filter(function (i) { return state(i) === 'due'; }).length;
    var learned = list.filter(function (i) { return state(i) === 'learned'; }).length, later = list.length - n - learned;
    var h = '<div class="wb-review-head"><p id="wb-review-summary" role="status">' + (list.length ? n + ' due today · ' + later + ' scheduled · ' + learned + ' learned' : 'Nothing to review yet. Check questions you answer wrong and drills that need another try will appear here.') + '</p>' +
      (n ? '<button type="button" class="wb-primary" data-review="start">Start review (' + n + ')</button>' : '') + '</div>';
    [['Check questions you missed', 'check'], ['Drills that needed another try', 'drill']].forEach(function (g) {
      var group = list.filter(function (i) { return i.id.indexOf(g[1] + ':') === 0; });
      if (!group.length) return;
      h += '<h3>' + g[0] + '</h3><ul class="wb-review-list">' + group.map(function (i) {
        var st = state(i), label = st === 'learned' ? '✓ Learned' : st === 'due' ? 'Due today' : 'Next ' + shortDate(i.rec.due);
        return '<li class="wb-review-item wb-review-' + st + '"><div><p class="wb-eyebrow">' + NAMES[i.lang] + ' · ' + esc(i.kind) + '</p><p class="wb-review-title">' + esc(i.title) + '</p></div>' +
          '<span class="wb-review-when">' + label + '</span><button type="button" class="wb-quiet" data-review-one="' + esc(i.id) + '">Practise</button></li>';
      }).join('') + '</ul>';
    });
    h += '<h3>Exercises to retry</h3>';
    box.innerHTML = h;
  }
  function start(list) {
    if (!list.length) return;
    session = { list: list, at: 0, right: 0, answered: false };
    renderBank();
    var b = root.querySelector('#wb-review'); if (b) b.scrollIntoView({ block: 'start', behavior: 'auto' });
  }
  function drawCard(box) {
    var s = session, finished = s.at >= s.list.length;
    root.querySelector('[data-screen="mistakes"]').classList.toggle('wb-reviewing', !finished);
    if (finished) {
      box.innerHTML = '<div class="wb-review-card"><p class="wb-eyebrow">REVIEW DONE</p><h3>' + s.right + ' of ' + s.list.length + ' right first time.</h3>' +
        '<p class="wb-small">Right answers come back later and later. Wrong ones come back tomorrow.</p><div class="wb-drill-acts"><button type="button" class="wb-primary" data-review="finish">Back to Mistake Bank</button></div></div>';
      box.querySelector('[data-review="finish"]').focus({ preventScroll: true });
      return;
    }
    var item = s.list[s.at];
    box.innerHTML = '<div class="wb-review-card"><div class="wb-practice-head"><span>' + NAMES[item.lang] + ' · ' + esc(item.kind) + '</span><small>' + (s.at + 1) + ' of ' + s.list.length + '</small></div>' +
      '<div data-host="card"></div><div class="wb-drill-nav"><button type="button" class="wb-quiet" data-review="stop">Stop review</button>' +
      '<button type="button" class="wb-primary" data-review="next" hidden>' + (s.at + 1 < s.list.length ? 'Next →' : 'Finish') + '</button></div></div>';
    var host = box.querySelector('[data-host="card"]'), first = true;
    function done(ok) {
      if (first) { first = false; answer(item, ok); if (ok) s.right++; }
      var next = box.querySelector('[data-review="next"]'); next.hidden = false;
      if (ok) next.focus({ preventScroll: true });
    }
    var D = window.WebStudioDrills;
    if (item.fill) D.cloze(host, item.card, item.id, done, false); else D.mcq(host, item.card, done, false);
    var f = host.querySelector('button:not([disabled])'); if (f) f.focus({ preventScroll: true });
  }
  function click(e) {
    var t = e.target.closest('button'); if (!t || t.disabled) return;
    if (t.dataset.today === 'review') { ctx.openBank(); start(due()); return; }
    if (t.dataset.today === 'bank') { ctx.openBank(); return; }
    if (t.dataset.review === 'start') { start(due()); return; }
    if (t.dataset.reviewOne) { var it = items().find(function (i) { return i.id === t.dataset.reviewOne; }); if (it) start([it]); return; }
    if (t.dataset.review === 'next') { session.at++; renderBank(); return; }
    if (t.dataset.review === 'stop' || t.dataset.review === 'finish') { session = null; root.querySelector('[data-screen="mistakes"]').classList.remove('wb-reviewing'); renderBank(); render(); ctx.refreshBank(); }
  }

  function mount(context) {
    ctx = context; root = ctx.root;
    if (!ctx.now) ctx.now = function () { return new Date(); };
    root.addEventListener('click', function (e) { var t = e.target.closest && e.target.closest('[data-today], [data-review], [data-review-one]'); if (t) click(e); });
  }
  function leave() { if (session) { session = null; var m = root.querySelector('[data-screen="mistakes"]'); if (m) m.classList.remove('wb-reviewing'); } }
  window.WebStudioReview = { mount: mount, render: render, renderBank: renderBank, renderCard: renderCard, leave: leave, items: function () { return items(); }, due: function () { return due().length; } };
})();
