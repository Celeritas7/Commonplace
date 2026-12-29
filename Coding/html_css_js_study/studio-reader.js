/* studio-reader.js: the Python lessons' reading tools, built for Web Studio.
 *   ⚑ Sentence bookmarks  tap a sentence in a lesson part to save it; tap a saved one to remove it.
 *                         Saved lists them for every lesson: jump back, remove one, or copy them all.
 *   🔖 Coloured bookmarks select text (or tap a sentence and choose 🔖) and pick a colour, as in the Python lessons. The
 *                         shared study layer (extras.js) keeps them; Saved lists them too, for every lesson.
 *   Theme                 Auto (follows the device), Light or Dark.
 *   Reader                hides the sidebar and lesson picker and narrows the column for reading.
 *   Parts seen            a part counts as seen once 55% of it, and two seconds, have been on screen; the sidebar and the
 *                         top bar show how many of the 8 parts you have seen, and ticks them in the contents.
 * Saved sentences and parts seen are lesson records (flags, seen): they save, sync and back up with the
 * rest of your study. Theme and reader mode save like text size.
 * studio.js calls WebStudioReader.mount(ctx) once and WebStudioReader.render() after a lesson renders. */
(function () {
  'use strict';
  var SEEN_AT = 0.55, SEEN_MS = 2000, MAX_FLAGS = 200, MAX_TEXT = 600;
  var THEMES = ['auto', 'light', 'dark'], THEME_LABEL = { auto: 'Auto', light: 'Light', dark: 'Dark' };
  var ctx = null, root = null, prose = null, pop = null, sheet = null, popFor = null;
  var spans = {}, timer = 0, lastY = null, lastAt = 0;   // how much of each part has been on screen, for the open lesson

  function $(sel) { return root.querySelector(sel); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function norm(s) { return String(s).replace(/\s+/g, ' ').trim(); }
  function lesson() { return ctx.state(ctx.lesson()); }
  function body(p) { return prose.querySelector('[data-read-part="' + p + '"] .wb-part-body'); }
  function partOf(sid) { var s = prose.querySelector('.wb-s[data-sid="' + sid + '"]'); return s ? Number(s.closest('[data-read-part]').dataset.readPart) : 0; }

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
  function sidFor(text, p) {
    var found = null;
    if (body(p)) Array.prototype.some.call(body(p).querySelectorAll('.wb-s'), function (s) { if (sentenceText(s.dataset.sid) === text) { found = s.dataset.sid; return true; } return false; });
    return found;
  }
  function paintFlags() {
    var on = {};
    lesson().flags.forEach(function (f) { var sid = sidFor(f.text, f.part); if (sid) on[sid] = 1; });
    prose.querySelectorAll('.wb-s').forEach(function (s) { s.classList.toggle('wb-flagged', !!on[s.dataset.sid]); });
    paintCount();
  }
  function paintCount() {
    var n = coloured().length; ctx.lessons().forEach(function (k) { n += ctx.state(k).flags.length; });
    var count = $('#wb-saved-count'), text = n ? String(n) : ''; if (count && count.textContent !== text) count.textContent = text;
  }

  /* ---------- coloured bookmarks: read from the shared layer's record, never written here ---------- */
  var COLOUR = { green: '#10b981', blue: '#3b82f6', red: '#ef4444', purple: '#8b5cf6', amber: '#f59e0b' }, plain = {};
  function squash(s) { return String(s).replace(/\s+/g, ''); }
  function coloured() {
    try { var all = JSON.parse(localStorage.getItem('cpx.resume') || '{}'), list = all[decodeURIComponent(location.pathname)]; return Array.isArray(list) ? list.filter(function (r) { return r && r.text; }) : []; }
    catch (e) { return []; }
  }
  // Every lesson has the same address, so the shared layer cannot say which one a bookmark is in: look for its words.
  function placeOf(text) {
    var want = squash(text), current = ctx.lesson(), found = null;
    [current].concat(ctx.lessons().filter(function (k) { return k !== current; })).some(function (k) {
      var parts = plain[k] || (plain[k] = ctx.parts(k).map(function (h) { return squash(new DOMParser().parseFromString(h, 'text/html').body.textContent); }));
      return parts.some(function (t, p) { if (t.indexOf(want) < 0) return false; found = { key: k, part: p }; return true; });
    });
    return found;
  }
  function goToColoured(id) {
    var r = coloured().filter(function (x) { return x.id === id; })[0], at = r && placeOf(r.text); if (!at) return;
    openSheet(false); ctx.go(at.key, at.part);
    var walker = document.createTreeWalker(body(at.part), NodeFilter.SHOW_TEXT), full = '', map = [], want = squash(r.text);
    while (walker.nextNode()) { map.push([full.length, walker.currentNode]); full += squash(walker.currentNode.nodeValue); }
    var i = full.indexOf(want), el = null;
    if (i >= 0) map.forEach(function (m) { if (m[0] <= i && squash(m[1].nodeValue)) el = m[1].parentElement; });
    if (el) reveal(el);
  }
  /* The jump put the part's heading at the top: move on only for a line further down than that. */
  function reveal(el) {
    var r = el.getBoundingClientRect();
    if (r.top < 60 || r.bottom > innerHeight - 100) el.scrollIntoView({ block: 'center', behavior: 'instant' });
  }
  function toggleFlag(sid) {
    var text = sentenceText(sid); if (!text) return;
    var s = lesson(), p = partOf(sid), at = -1;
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
    if (window.WebStudioListen && window.WebStudioListen.active()) return;      // a tap reads on from there
    if (window.CPAutoScroll && window.CPAutoScroll.state !== 'off') return;     // a tap pauses or resumes auto-scroll
    if (popFor === span.dataset.sid && !pop.hidden) { hidePop(); return; }
    showPop(span);
  }

  /* ---------- Saved ---------- */
  function renderSheet() {
    if (!sheet || sheet.hidden) return;
    var current = ctx.lesson(), keys = [current].concat(ctx.lessons().filter(function (k) { return k !== current; }));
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
    var marks = coloured().sort(function (a, b) { return b.ts - a.ts; });
    if (marks.length) h += '<h4>🔖 Coloured bookmarks</h4><ul>' + marks.map(function (r) {
      var at = placeOf(r.text);
      return '<li><button type="button" class="wb-saved-go" data-colour-go="' + esc(r.id) + '"' + (at ? '' : ' disabled') + '><small><i style="background:' + (COLOUR[r.color] || COLOUR.green) + '"></i>' +
        (at ? esc(ctx.chapterName(at.key)) + ' · part ' + (at.part + 1) : 'Not in a lesson') + (r.label ? ' · ' + esc(r.label) : '') + '</small><span>' + esc(r.text) + '</span></button></li>';
    }).join('') + '</ul><p class="wb-small">To recolour or remove one, tap its coloured line in the lesson.</p>';
    total += marks.length;
    $('#wb-saved-list').innerHTML = total ? h : '<p class="wb-small">Nothing saved yet. Tap a sentence in a lesson part, then choose <strong>⚑ Bookmark sentence</strong>, or select any text and pick a 🔖 colour.</p>';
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
    var sid = sidFor(f.text, f.part);
    var span = sid && prose.querySelector('.wb-s[data-sid="' + sid + '"]');
    if (span) {
      reveal(span);
      prose.querySelectorAll('.wb-s[data-sid="' + sid + '"]').forEach(function (s) { s.classList.add('wb-flash'); setTimeout(function () { s.classList.remove('wb-flash'); }, 2200); });
    }
  }
  function copyAll() {
    var lines = [];
    ctx.lessons().forEach(function (k) { ctx.state(k).flags.forEach(function (f) { lines.push('• ' + ctx.chapterName(k) + ', part ' + (f.part + 1) + ': ' + f.text); }); });
    coloured().forEach(function (r) { var at = placeOf(r.text); lines.push('• ' + (at ? ctx.chapterName(at.key) + ', part ' + (at.part + 1) + ': ' : '') + r.text); });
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
    [$('#wb-seen-bar'), document.getElementById('wb-place-bar')].forEach(function (bar) { if (bar) bar.style.width = (n / 8 * 100) + '%'; });
    var label = $('#wb-seen-label'); if (label) label.textContent = n + ' of 8 parts read';
    var meter = $('#wb-seen'); if (meter) meter.setAttribute('aria-valuenow', String(n));
    root.querySelectorAll('.wb-toc [data-part]').forEach(function (b) { var p = Number(b.dataset.part); b.classList.toggle('wb-part-seen', p < 8 && s.seen.has(p)); });
  }
  /* What is on screen is noted as the page scrolls, and again 200 ms later. The timer alone is not enough: Safari's
     engine can hold it back for a second or more, and the top of a part has scrolled away by then. */
  function moved() {
    // Passing by is not reading: nothing counts while the page is moving fast, as it does on a jump to a later part.
    var y = window.scrollY, now = Date.now(), since = Math.min(200, Math.max(50, now - lastAt));
    var fast = lastY !== null && Math.abs(y - lastY) > innerHeight * .4 * since / 200;
    lastY = y; lastAt = now;
    if (!fast) measureSeen();
    schedule();
  }
  /* A jump to a part: it is on screen from this moment, however late the scroll event comes. */
  function landed() { if (!ctx) return; lastY = window.scrollY; lastAt = Date.now(); measureSeen(); schedule(); }
  function measureSeen() {
    if (!ctx || root.hidden || !prose.isConnected || !prose.getClientRects().length) return;
    var s = lesson(), added = false, wait = false, now = Date.now();
    for (var p = 0; p < 8; p++) {
      if (s.seen.has(p) || !body(p)) continue;
      var r = body(p).getBoundingClientRect(), h = Math.max(r.height, 1);
      var top = Math.max(0, -r.top), bottom = Math.min(h, innerHeight - r.top);
      if (bottom <= top) continue;
      var span = spans[p] = spans[p] ? [Math.min(spans[p][0], top), Math.max(spans[p][1], bottom), spans[p][2]] : [top, bottom, now];
      if ((span[1] - span[0]) / h < SEEN_AT) continue;
      if (now - span[2] >= SEEN_MS) { s.seen.add(p); added = true; } else wait = true;
    }
    if (added) { paintSeen(); ctx.save(); }
    if (wait) schedule();
  }
  function schedule() { if (!timer) timer = setTimeout(function () { timer = 0; if (Math.abs(window.scrollY - lastY) > 1) moved(); else measureSeen(); }, 200); }

  /* ---------- wiring ---------- */
  function mount(context) {
    ctx = context; root = ctx.root; prose = $('#wb-prose');
    pop = document.createElement('div'); pop.className = 'wb-sentence-pop'; pop.hidden = true;
    pop.innerHTML = '<button type="button">⚑ Bookmark sentence</button><button type="button" data-colour aria-label="Pick a bookmark colour for this sentence">🔖 Colour</button>';
    root.appendChild(pop);
    sheet = $('#wb-saved-sheet');
    pop.querySelector('button').addEventListener('click', function () { var sid = popFor; hidePop(); if (sid) toggleFlag(sid); });
    /* select the sentence, and the shared layer opens its colours for it, as for any selected text */
    pop.querySelector('[data-colour]').addEventListener('click', function () {
      var spans = prose.querySelectorAll('.wb-s[data-sid="' + popFor + '"]'), range = document.createRange(), sel = getSelection(); hidePop();
      if (!spans.length) return;
      range.setStart(spans[0].firstChild, 0); var last = spans[spans.length - 1].firstChild; range.setEnd(last, last.nodeValue.length);
      sel.removeAllRanges(); sel.addRange(range);
    });
    /* its count changes when a bookmark is added, removed or synced: keep Saved in step */
    var seenCount = null;
    var hook = function () { if (document.getElementById('cpx-pop')) hidePop();   // the tap was on a coloured bookmark: the shared layer opened that one
      var c = document.getElementById('cpx-rs'); if (!c || c === seenCount) return; seenCount = c; new MutationObserver(function () { paintCount(); renderSheet(); }).observe(c, { childList: true, characterData: true, subtree: true }); paintCount(); };
    new MutationObserver(hook).observe(document.body, { childList: true }); hook();
    prose.addEventListener('click', onProseClick);
    document.addEventListener('click', function (e) { if (pop && !pop.hidden && !e.target.closest('.wb-sentence-pop, .wb-s')) hidePop(); }, true);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { hidePop(); if (sheet && !sheet.hidden) { openSheet(false); $('#wb-saved').focus(); } } });
    $('#wb-saved').addEventListener('click', function () { openSheet(sheet.hidden); });
    $('#wb-saved-close').addEventListener('click', function () { openSheet(false); $('#wb-saved').focus(); });
    $('#wb-saved-copy').addEventListener('click', copyAll);
    sheet.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.colourGo) goToColoured(b.dataset.colourGo);
      if (b.dataset.savedGo) { var g = b.dataset.savedGo.split(':'); goToSaved(g[0], Number(g[1])); }
      if (b.dataset.savedRm) { var m = b.dataset.savedRm.split(':'); ctx.state(m[0]).flags.splice(Number(m[1]), 1); paintFlags(); renderSheet(); ctx.save(); }
    });
    $('#wb-theme').addEventListener('click', function () {
      var i = THEMES.indexOf(ctx.pref('theme')); ctx.setPref('theme', THEMES[(i + 1) % THEMES.length]); applyPrefs();
    });
    $('#wb-reader').addEventListener('click', function () { ctx.setPref('readerMode', !ctx.pref('readerMode')); applyPrefs(); });
    addEventListener('scroll', moved, { passive: true });   // the popover sits in the page, so it moves with its sentence
    addEventListener('resize', schedule, { passive: true });
    if (window.matchMedia) { var mq = matchMedia('(prefers-color-scheme: dark)'); if (mq.addEventListener) mq.addEventListener('change', applyPrefs); }
    applyPrefs();
  }
  function render() {
    if (!ctx) return;
    hidePop();
    wrapSentences(); paintFlags();
    paintSeen(); renderSheet();
    spans = {}; lastY = null; setTimeout(schedule, 60);   // after the browser has laid out the lesson
  }
  window.WebStudioReader = { mount: mount, render: render, landed: landed, _test: { measureSeen: measureSeen } };
})();
