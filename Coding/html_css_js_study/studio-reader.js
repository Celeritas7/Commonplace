/* studio-reader.js: the Python lessons' reading tools, built for Web Studio.
 *   ⚑ Sentence bookmarks  tap a sentence in a lesson part to save it; tap a saved one to remove it.
 *                         Saved lists them for every lesson: jump back, remove one, or copy them all.
 *   Theme                 Auto (follows the device), Light or Dark.
 *   Reader                hides the sidebar and lesson picker and narrows the column for reading.
 *   Parts seen            a part counts as seen once 55% of it has been on screen; the sidebar shows
 *                         how many of the 8 parts you have seen, and ticks them in the contents.
 * Saved sentences and parts seen are lesson records (flags, seen): they save, sync and back up with the
 * rest of your study. Theme and reader mode save like text size.
 * studio.js calls WebStudioReader.mount(ctx) once and WebStudioReader.render() after each part renders. */
(function () {
  'use strict';
  var SEEN_AT = 0.55, MAX_FLAGS = 200, MAX_TEXT = 600;
  var THEMES = ['auto', 'light', 'dark'], THEME_LABEL = { auto: 'Auto', light: 'Light', dark: 'Dark' };
  var ctx = null, root = null, prose = null, pop = null, sheet = null, popFor = null;
  var seenTop = Infinity, seenBottom = -Infinity, seenKey = '', raf = 0;

  function $(sel) { return root.querySelector(sel); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function norm(s) { return String(s).replace(/\s+/g, ' ').trim(); }
  function lesson() { return ctx.state(ctx.language()); }
  function part() { return lesson().part; }

  /* ---------- sentences ---------- */
  // Wrap each sentence of the part's prose in a span. Code, the prediction buttons and task cards stay as
  // they are, so the page's own buttons and the shared highlight layer (which anchors by text) still work.
  function wrapSentences() {
    var blocks = Array.prototype.filter.call(prose.querySelectorAll('p, li'), function (b) {
      return !b.closest('pre, .wb-codeblock, .wb-predict-options, .wb-feedback, .wb-drills, .wb-match, button') && !b.querySelector('p, li') && norm(b.textContent).length > 20;
    });
    blocks.forEach(function (b, bi) {
      var walker = document.createTreeWalker(b, NodeFilter.SHOW_TEXT, null), nodes = [];
      while (walker.nextNode()) if (!walker.currentNode.parentNode.closest('button')) nodes.push(walker.currentNode);
      var si = 0;
      nodes.forEach(function (t) {
        // split after . ! ? (and a closing quote or bracket) followed by a space; inline code and bold inside a
        // sentence stay in that sentence. No look-behind: older iPad Safari cannot parse it.
        var v = t.nodeValue, parts = [], re = /[.!?]+["'’”)\]]*\s+(?=\S)/g, last = 0, m;
        while ((m = re.exec(v))) { var end = m.index + m[0].replace(/\s+$/, '').length; parts.push(v.slice(last, end)); last = m.index + m[0].length; }
        parts.push(v.slice(last));
        var frag = document.createDocumentFragment();
        parts.forEach(function (p, i) {
          if (i > 0) { frag.appendChild(document.createTextNode(' ')); si++; }
          if (!p) return;
          if (!p.trim()) { frag.appendChild(document.createTextNode(p)); return; }
          var s = document.createElement('span'); s.className = 'wb-s'; s.dataset.sid = bi + '-' + si; s.textContent = p;
          frag.appendChild(s);
        });
        t.parentNode.replaceChild(frag, t);
      });
    });
  }
  function sentenceText(sid) { return norm(Array.prototype.map.call(prose.querySelectorAll('.wb-s[data-sid="' + sid + '"]'), function (s) { return s.textContent; }).join('')).slice(0, MAX_TEXT); }
  function flagsHere() { var p = part(); return lesson().flags.filter(function (f) { return f.part === p; }); }
  function sidFor(text) {
    var found = null;
    Array.prototype.some.call(prose.querySelectorAll('.wb-s'), function (s) { if (sentenceText(s.dataset.sid) === text) { found = s.dataset.sid; return true; } return false; });
    return found;
  }
  function paintFlags() {
    var on = {};
    flagsHere().forEach(function (f) { var sid = sidFor(f.text); if (sid) on[sid] = 1; });
    prose.querySelectorAll('.wb-s').forEach(function (s) { s.classList.toggle('wb-flagged', !!on[s.dataset.sid]); });
    var n = 0; ctx.lessons().forEach(function (k) { n += ctx.state(k).flags.length; });
    var count = $('#wb-saved-count'); if (count) count.textContent = n ? String(n) : '';
  }
  function toggleFlag(sid) {
    var text = sentenceText(sid); if (!text) return;
    var s = lesson(), p = part(), at = -1;
    s.flags.forEach(function (f, i) { if (f.part === p && f.text === text) at = i; });
    if (at >= 0) s.flags.splice(at, 1);
    else { if (s.flags.length >= MAX_FLAGS) s.flags.shift(); s.flags.push({ part: p, text: text, at: new Date().toISOString() }); }
    paintFlags(); renderSheet(); ctx.save();
  }

  /* ---------- the tap popover ---------- */
  function hidePop() { if (pop) pop.hidden = true; popFor = null; }
  function showPop(span) {
    var sid = span.dataset.sid, flagged = span.classList.contains('wb-flagged');
    popFor = sid;
    pop.querySelector('button').textContent = flagged ? '✕ Remove bookmark' : '⚑ Bookmark sentence';
    pop.hidden = false;
    var r = span.getBoundingClientRect(), host = root.getBoundingClientRect(), w = pop.offsetWidth;
    var left = Math.max(8, Math.min(r.left - host.left + r.width / 2 - w / 2, host.width - w - 8));
    var top = r.top - host.top - pop.offsetHeight - 8;
    if (r.top < pop.offsetHeight + 70) top = r.bottom - host.top + 8;   // not under the sticky site bar
    pop.style.left = left + 'px'; pop.style.top = top + 'px';
  }
  function onProseClick(e) {
    if (e.target.closest('button, a, input, textarea, code, pre')) return;
    var span = e.target.closest('.wb-s'); if (!span || !prose.contains(span)) return;
    if (window.getSelection && String(getSelection()).trim()) return;           // selecting text: the highlight layer's turn
    if (window.CPAutoScroll && window.CPAutoScroll.state !== 'off') return;     // a tap pauses or resumes auto-scroll
    if (popFor === span.dataset.sid && !pop.hidden) { hidePop(); return; }
    showPop(span);
  }

  /* ---------- Saved ---------- */
  function renderSheet() {
    if (!sheet || sheet.hidden) return;
    var current = ctx.language(), keys = [current].concat(ctx.lessons().filter(function (k) { return k !== current; }));
    var total = 0, h = '';
    keys.forEach(function (k) {
      var flags = ctx.state(k).flags.slice().sort(function (a, b) { return a.part - b.part || a.at.localeCompare(b.at); });
      total += flags.length; if (!flags.length) return;
      h += '<h4>' + esc(ctx.chapterName(k)) + '</h4><ul>' + flags.map(function (f) {
        var i = ctx.state(k).flags.indexOf(f);
        return '<li><button type="button" class="wb-saved-go" data-saved-go="' + k + ':' + i + '"><small>Part ' + (f.part + 1) + ' · ' + esc(ctx.names[f.part]) + '</small><span>' + esc(f.text) + '</span></button>' +
          '<button type="button" class="wb-saved-rm" data-saved-rm="' + k + ':' + i + '" aria-label="Remove saved sentence">✕</button></li>';
      }).join('') + '</ul>';
    });
    $('#wb-saved-list').innerHTML = total ? h : '<p class="wb-small">Nothing saved yet. Tap a sentence in a lesson part, then choose <strong>⚑ Bookmark sentence</strong>.</p>';
    $('#wb-saved-copy').disabled = !total;
  }
  function openSheet(show) {
    sheet.hidden = !show; $('#wb-saved').setAttribute('aria-expanded', String(show));
    if (show) { renderSheet(); $('#wb-saved-title').focus({ preventScroll: true }); }
  }
  function goToSaved(k, i) {
    var f = ctx.state(k).flags[i]; if (!f) return;
    openSheet(false);
    ctx.go(k, f.part);
    var sid = sidFor(f.text);
    var span = sid && prose.querySelector('.wb-s[data-sid="' + sid + '"]');
    if (span) {
      span.scrollIntoView({ block: 'center', behavior: 'auto' });
      prose.querySelectorAll('.wb-s[data-sid="' + sid + '"]').forEach(function (s) { s.classList.add('wb-flash'); setTimeout(function () { s.classList.remove('wb-flash'); }, 2200); });
    }
  }
  function copyAll() {
    var lines = [];
    ctx.lessons().forEach(function (k) { ctx.state(k).flags.forEach(function (f) { lines.push('• ' + ctx.chapterName(k) + ', part ' + (f.part + 1) + ': ' + f.text); }); });
    var done = function () { var b = $('#wb-saved-copy'); b.textContent = 'Copied'; setTimeout(function () { b.textContent = 'Copy all'; }, 1600); };
    if (navigator.clipboard) navigator.clipboard.writeText(lines.join('\n')).then(done, function () {}); else done();
  }

  /* ---------- theme and reader mode ---------- */
  function applyPrefs() {
    var theme = THEMES.indexOf(ctx.pref('theme')) >= 0 ? ctx.pref('theme') : 'auto';
    // Auto follows the device. The 1.9 redesign painted light only; the dark palette lives in studio-redesign.css.
    var dark = theme === 'dark' || (theme === 'auto' && !!(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches));
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
    document.documentElement.dataset.wbTheme = theme;
    document.documentElement.dataset.wbDark = String(dark);
    var t = $('#wb-theme'); if (t) { t.querySelector('span').textContent = THEME_LABEL[theme]; t.setAttribute('aria-label', 'Theme: ' + THEME_LABEL[theme] + '. Change theme'); }
    var reader = !!ctx.pref('readerMode');
    root.dataset.reader = reader ? 'on' : 'off';
    var r = $('#wb-reader'); if (r) r.setAttribute('aria-pressed', String(reader));
  }

  /* ---------- parts seen ---------- */
  function paintSeen() {
    var s = lesson(), n = 0;
    for (var p = 0; p < 8; p++) if (s.seen.has(p)) n++;
    var bar = $('#wb-seen-bar'); if (bar) bar.style.width = (n / 8 * 100) + '%';
    var label = $('#wb-seen-label'); if (label) label.textContent = n + ' of 8 parts read';
    var meter = $('#wb-seen'); if (meter) meter.setAttribute('aria-valuenow', String(n));
    root.querySelectorAll('.wb-toc [data-part]').forEach(function (b) { var p = Number(b.dataset.part); b.classList.toggle('wb-part-seen', p < 8 && s.seen.has(p)); });
  }
  function measureSeen() {
    raf = 0;
    if (!ctx || root.hidden || part() === 8 || !prose.isConnected || !prose.getClientRects().length) return;
    var key = ctx.language() + ':' + part();
    if (key !== seenKey) { seenKey = key; seenTop = Infinity; seenBottom = -Infinity; }
    var s = lesson(); if (s.seen.has(part())) return;
    var r = prose.getBoundingClientRect(), h = Math.max(r.height, 1);
    var top = Math.max(0, -r.top), bottom = Math.min(h, innerHeight - r.top);
    if (bottom <= top) return;
    seenTop = Math.min(seenTop, top); seenBottom = Math.max(seenBottom, bottom);
    if ((seenBottom - seenTop) / h >= SEEN_AT) { s.seen.add(part()); paintSeen(); ctx.save(); }
  }
  function schedule() { if (!raf) raf = requestAnimationFrame(measureSeen); }

  /* ---------- wiring ---------- */
  function mount(context) {
    ctx = context; root = ctx.root; prose = $('#wb-prose');
    pop = document.createElement('div'); pop.className = 'wb-sentence-pop'; pop.hidden = true;
    pop.innerHTML = '<button type="button">⚑ Bookmark sentence</button>';
    root.appendChild(pop);
    sheet = $('#wb-saved-sheet');
    pop.querySelector('button').addEventListener('click', function () { var sid = popFor; hidePop(); if (sid) toggleFlag(sid); });
    prose.addEventListener('click', onProseClick);
    document.addEventListener('click', function (e) { if (pop && !pop.hidden && !e.target.closest('.wb-sentence-pop, .wb-s')) hidePop(); }, true);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { hidePop(); if (sheet && !sheet.hidden) { openSheet(false); $('#wb-saved').focus(); } } });
    $('#wb-saved').addEventListener('click', function () { openSheet(sheet.hidden); });
    $('#wb-saved-close').addEventListener('click', function () { openSheet(false); $('#wb-saved').focus(); });
    $('#wb-saved-copy').addEventListener('click', copyAll);
    sheet.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.savedGo) { var g = b.dataset.savedGo.split(':'); goToSaved(g[0], Number(g[1])); }
      if (b.dataset.savedRm) { var m = b.dataset.savedRm.split(':'); ctx.state(m[0]).flags.splice(Number(m[1]), 1); paintFlags(); renderSheet(); ctx.save(); }
    });
    $('#wb-theme').addEventListener('click', function () {
      var i = THEMES.indexOf(ctx.pref('theme')); ctx.setPref('theme', THEMES[(i + 1) % THEMES.length]); applyPrefs();
    });
    $('#wb-reader').addEventListener('click', function () { ctx.setPref('readerMode', !ctx.pref('readerMode')); applyPrefs(); });
    addEventListener('scroll', schedule, { passive: true });   // the popover sits in the page, so it moves with its sentence
    addEventListener('resize', schedule, { passive: true });
    if (window.matchMedia) { var mq = matchMedia('(prefers-color-scheme: dark)'); if (mq.addEventListener) mq.addEventListener('change', applyPrefs); }
    applyPrefs();
  }
  function render() {
    if (!ctx) return;
    hidePop();
    if (part() < 8) { wrapSentences(); paintFlags(); }
    paintSeen(); renderSheet();
    seenKey = ''; setTimeout(schedule, 60);   // after the browser has laid out the new part
  }
  window.WebStudioReader = { mount: mount, render: render, _test: { measureSeen: measureSeen } };
})();
