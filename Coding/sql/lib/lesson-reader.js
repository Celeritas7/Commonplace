/* lesson-reader.js — the reading toolbar on every SQL module page.
   <script src="../lib/lesson-reader.js" defer></script>, placed before progress-backup.js: _lib/autoscroll.js looks for a
   script of this name and then puts ▶ Scroll and Pace inside .lr-ui instead of floating them over the text.
   Same bar as Coding/Python/lib/lesson-reader.js, in this book's colours (tokens.css, so dark follows):
   - under 1100px: a labelled bar along the bottom — Reader, Listen, Sections, Saved, Quiz, Scroll, Sign in, More. More opens
     a second row (text size, theme, pace; on phones also Sign in) and shows the backup ⇅ and 🔖 ★ ☰ buttons. Previous / next module are the
     arrows in the top bar.
   - from 1100px: a labelled pill bottom-right that also holds previous / next.
   Sentences are wrapped in spans (.lr-s) for 🔊 Listen (lesson-audio.js) and for tapping: a tap on a sentence offers
   "Save this sentence", which opens the study layer's own 🔖 colours for it. A tap alone never saves anything.
   It replaces .bk-dock, .bk-pager and the bar's Aa button, which stay in the page, hidden (html.lr-on), and come back if
   this file does not load.
   Saved highlights are found by counting through the page's text (extras.js), so nothing here may add text before or
   inside the lesson, and the sentence spans split it without changing it: the toolbar goes last in <body>, and the top bar's arrows are drawn with CSS, not text. */
(function () {
  'use strict';
  var D = document, H = D.documentElement, B = window.SQLBook;
  if (!B || !D.querySelector('.bk-dock') || D.querySelector('.lr-ui')) return;
  var ME = D.currentScript && D.currentScript.src, READER = 'cp_sql_reader', SIZES = ['s', 'm', 'l', 'xl'], THEMES = ['light', 'dark', 'auto'];
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} return null; }

  var css = D.createElement('style');
  css.textContent = [
    'html.lr-on :is(.bk-dock,.bk-pager,#cpq-pill,.bk-bar [data-sheet="bk-reading"]){display:none!important}',
    '.lr-ui{position:fixed;z-index:55;display:flex;gap:2px;background:var(--paper-2);border:0 solid var(--rule)}',
    '.lr-ui :is(button,a){all:unset;box-sizing:border-box;cursor:pointer;min-width:0;min-height:50px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;border-radius:var(--r-2);color:var(--ink);text-align:center;-webkit-tap-highlight-color:transparent;touch-action:manipulation}',
    '.lr-ui .lr-g{font:600 17px/1 var(--f-mono);height:18px;display:flex;align-items:center}',
    '.lr-ui .lr-l{font:600 12px/1 var(--f-mono);letter-spacing:.2px;color:var(--ink-2);white-space:nowrap}',
    '.lr-ui :is(button,a):active,.lr-ui .on{background:var(--accent-wash)}',
    '@media (hover:hover){.lr-ui :is(button,a):hover{background:var(--paper-3)}.lr-ui .on:hover{background:var(--accent-wash)}}',
    '.lr-ui .on .lr-l,.lr-ui .lr-next :is(.lr-g,.lr-l){color:var(--accent)}',
    '.lr-ui :is(button,a):focus-visible{outline:2px solid var(--accent);outline-offset:-2px}',
    '.lr-ui button[aria-disabled="true"]{opacity:.45;cursor:default}',
    '.lr-ui .lr-authchip .lr-g{box-sizing:border-box;width:20px;height:20px;margin:-1px 0;border-radius:50%;background:var(--accent);color:var(--accent-ink);font-size:12px;justify-content:center}',
    '.lr-ui .lr-authchip.off .lr-g{background:transparent;color:var(--ink-2);border:1.5px solid var(--ink-2)}',
    /* a fixed order: Scroll, Quiz and Sign in arrive whenever their own scripts load */
    '.lr-ui .lr-read{order:1}.lr-ui .lr-listen{order:2}.lr-ui .lr-sections{order:3}.lr-ui .lr-saved{order:5}.lr-ui .lr-quiz{order:6}.lr-ui .cpa-btn{order:7}.lr-ui .lr-authchip{order:9}.lr-ui .lr-more{order:30}.lr-ui .lr-break{order:40}',
    /* the account panel (reading-sync.js) waits behind its button */
    'html.lr-on body .rs-bar.rs-float.lr-auth-dock{top:auto!important;bottom:calc(var(--lr-h) + 10px + env(safe-area-inset-bottom,0px))!important;left:auto!important;right:10px!important;visibility:hidden}',
    'html.lr-on.lr-auth-open body .rs-bar.rs-float.lr-auth-dock{visibility:visible}',
    '.lr-auth-dock .rs-toggle{display:none!important}',
    /* ---- phones and tablets ---- */
    '@media (max-width:1099px){',
    ' html.lr-on{--lr-h:62px;--dock-h:62px}html.lr-on.lr-more-open{--lr-h:114px;--dock-h:114px}',
    ' .lr-ui{left:0;right:0;bottom:0;flex-wrap:wrap;padding:5px 6px calc(6px + env(safe-area-inset-bottom,0px));border-top-width:1px;box-shadow:0 -10px 24px -20px rgba(33,27,19,.5)}',
    ' .lr-ui :is(button,a){flex:1 1 12%}.lr-ui :is(.lr-sec,.cpa-hbtn){flex:1 1 22%;order:50}',
    ' .lr-ui .lr-break{flex-basis:100%;height:0}',
    ' .lr-ui .lr-wide,html:not(.lr-more-open) .lr-ui :is(.lr-sec,.lr-break,.cpa-hbtn){display:none}',
    ' html.lr-on:not(.lr-more-open) :is(.cpb-pill,#cpx-fab){display:none!important}',
    ' html.lr-on body>.cpb-pill{bottom:calc(var(--lr-h) + 10px + env(safe-area-inset-bottom,0px))!important}',
    ' html.lr-on body>#cpx-fab{bottom:calc(var(--lr-h) + 14px + env(safe-area-inset-bottom,0px))!important}',
    ' html.lr-on body>:is(#cpa-strip,#cpx-toast){bottom:calc(var(--lr-h) + 14px + env(safe-area-inset-bottom,0px))!important}',
    ' .lr-step{display:flex!important}',
    '}',
    /* phones: eight buttons do not fit one row, so Sign in moves behind More */
    '@media (max-width:599px){.lr-ui :is(.lr-sec,.cpa-hbtn,.lr-authchip){flex:1 1 17%;order:50}.lr-ui .lr-authchip{order:51}html:not(.lr-more-open) .lr-ui .lr-authchip{display:none}}',
    '@media (max-width:600px){html.lr-on body .rs-bar.rs-float.lr-auth-dock{left:8px!important;right:8px!important}}',
    '@media (max-width:389px){.lr-ui{gap:0;padding-left:2px;padding-right:2px}.lr-ui .lr-l{font-size:11px;letter-spacing:-.3px}}',
    /* ---- wide screens ---- */
    '@media (min-width:1100px){',
    ' html.lr-on{--lr-h:78px}',
    ' .lr-ui{right:18px;bottom:18px;padding:4px;border-width:1px;border-radius:var(--r-3);box-shadow:var(--pop)}',
    ' .lr-ui :is(button,a){min-width:62px;padding:0 6px}',
    ' .lr-ui :is(.lr-sections,.lr-more,.lr-break){display:none}',
    ' .lr-ui .lr-sec{order:4}.lr-ui .lr-prev{order:60;margin-left:4px}.lr-ui .lr-next{order:61}',
    ' html.lr-on body{padding-bottom:96px}',
    ' html.lr-on body>#cpx-fab{bottom:94px!important}',
    ' html.lr-on body>.bk-toast{bottom:96px}',
    ' html.lr-on body>#cpa-strip.cpa-tb{right:76px;bottom:94px}',   // beside 🔖 ★ ☰, not over them
    '}',
    /* the study layer's 🔖 list opens beside its button; on the wide layouts that is where the toolbar is now */
    '@media (min-width:820px){html.lr-on body>#cpx-rsmenu{bottom:calc(var(--lr-h) + 14px)!important}}',
    /* ---- previous / next in the top bar ---- */
    '.lr-step{display:none;align-items:center;justify-content:center;width:44px;height:44px;border-radius:var(--r-1);font:600 17px/1 var(--f-mono);color:var(--ink)}',
    '.lr-step::before{content:"\\2190"}.lr-step.lr-n{color:var(--accent)}.lr-step.lr-n::before{content:"\\2192"}',
    '.lr-step:hover{background:var(--paper-3)}',
    '@media (max-width:359px){.lr-step{width:38px}}',
    /* ---- tap a sentence ---- */
    '.lr-s.lr-pick{background:var(--accent-wash);box-shadow:0 0 0 2px var(--accent-wash);border-radius:2px}',
    '.lr-pop::before{content:attr(data-l)}.lr-pop{position:absolute;z-index:54;min-height:44px;padding:0 16px;border:0;border-radius:var(--r-pill);background:var(--accent);color:var(--accent-ink);box-shadow:var(--pop);font:600 14px/1 var(--f-mono);white-space:nowrap;cursor:pointer;-webkit-user-select:none;user-select:none}',
    /* ---- Reader: only the lesson, one centred column, slightly larger ---- */
    'html.lr-reader :is(#sql-study-offline,.bk-tabs,.bk-side,.bk-mhead__meta){display:none!important}',
    'html.lr-reader .bk-layout{display:block;max-width:calc(720px + 2*var(--gut))}',
    'html.lr-reader .bk-main :is(p,li):not([class],.playground *,.bk-check *){font-size:calc(var(--fs-body) + 1px);line-height:1.75}'
  ].join('\n');
  D.head.appendChild(css);

  /* ---------- buttons: glyph + label ---------- */
  function make(tag, cls, g, l) {
    var b = D.createElement(tag), gs = D.createElement('span'), ls = D.createElement('span');
    if (tag === 'button') b.type = 'button';
    b.className = cls; gs.className = 'lr-g'; gs.setAttribute('aria-hidden', 'true'); ls.className = 'lr-l';
    b.appendChild(gs); b.appendChild(ls); face(b, g, l); return b;
  }
  function face(b, g, l) { b.firstChild.textContent = g; b.lastChild.textContent = l; }
  function btn(cls, g, l, fn) { var b = make('button', cls, g, l); b.onclick = fn; ui.appendChild(b); return b; }

  var ui = D.createElement('div');
  ui.className = 'lr-ui'; ui.setAttribute('role', 'toolbar'); ui.setAttribute('aria-label', 'Reading tools');
  /* keep a text selection alive, so select → Saved bookmarks it, as the study layer's own button does */
  ui.addEventListener('mousedown', function (e) { e.preventDefault(); });

  var readBtn = btn('lr-read', 'Aa', 'Reader', function () { reader(!H.classList.contains('lr-reader')); });
  function reader(on) { H.classList.toggle('lr-reader', on); readBtn.classList.toggle('on', on); readBtn.setAttribute('aria-pressed', String(on)); store(READER, on ? '1' : '0'); }

  var secBtn = btn('lr-sections', '☰', 'Sections', null);   // book-ui.js opens [data-sheet]
  secBtn.dataset.sheet = 'bk-sections'; secBtn.setAttribute('aria-haspopup', 'dialog'); secBtn.setAttribute('aria-expanded', 'false');

  var minus = btn('lr-sec', 'A−', 'Smaller', function () { step(-1); }), plus = btn('lr-sec', 'A+', 'Larger', function () { step(1); });
  function at() { return Math.max(0, SIZES.indexOf(B.textSize.get())); }
  function step(d) { var i = at() + d; if (SIZES[i]) B.textSize.set(SIZES[i]); paintSize(); }
  function paintSize() { minus.setAttribute('aria-disabled', String(at() === 0)); plus.setAttribute('aria-disabled', String(at() === SIZES.length - 1)); }

  var themeBtn = btn('lr-sec', '', '', function () { B.theme.set(THEMES[(THEMES.indexOf(B.theme.get()) + 1) % 3]); });
  function paintTheme() {
    var t = B.theme.get(), l = t === 'dark' ? 'Dark' : t === 'light' ? 'Light' : 'Auto';
    face(themeBtn, t === 'dark' ? '●' : t === 'light' ? '○' : '◐', l); themeBtn.setAttribute('aria-label', 'Theme: ' + l);
  }
  D.addEventListener('sqlbook:theme', paintTheme);

  /* the study layer's 🔖 list. After this tap, whose outside-click close would shut it again */
  function bookmarks() { setTimeout(function () { var b = D.getElementById('cpx-rs'); if (b) b.click(); }, 0); }
  btn('lr-saved', '⚑', 'Saved', function () { if (!D.getElementById('cpx-rsmenu')) bookmarks(); });   // if open, that outside-click close is all this tap should do

  var moreBtn = btn('lr-more', '⋯', 'More', function () {
    var on = H.classList.toggle('lr-more-open');
    moreBtn.classList.toggle('on', on); moreBtn.setAttribute('aria-expanded', String(on)); face(moreBtn, '⋯', on ? 'Less' : 'More');
  });
  moreBtn.setAttribute('aria-expanded', 'false');
  var brk = D.createElement('span'); brk.className = 'lr-break'; brk.setAttribute('aria-hidden', 'true'); ui.appendChild(brk);

  /* ---------- previous / next module, from the dock's own links; data-gate keeps "check this module first" ---------- */
  var tools = D.querySelector('.bk-bar__tools');
  ['prev', 'next'].forEach(function (k) {
    var a = D.querySelector('.bk-dock a.' + k), href = a && a.getAttribute('href'); if (!href) return;
    var n = parseInt((href.match(/module-(\d+)/) || [])[1], 10), label = (k === 'prev' ? 'Previous' : 'Next') + ' · Module ' + n;
    var w = make('a', 'lr-wide lr-' + k, k === 'prev' ? '←' : '→', 'Module ' + n), t = D.createElement('a');
    t.className = 'lr-step' + (k === 'next' ? ' lr-n' : '');
    [w, t].forEach(function (x) { x.href = href; x.setAttribute('aria-label', label); if (a.hasAttribute('data-gate')) x.setAttribute('data-gate', ''); });
    ui.appendChild(w); if (tools) tools.appendChild(t);
  });

  /* ---------- the quiz pill and the account panel arrive later, from other scripts ---------- */
  var quizBtn = null, chip = null, panel = null;
  function account(on) {
    if (on) panel.classList.add('rs-open');   // reading-sync.js folds its panel to a chip on any outside tap on phones
    H.classList.toggle('lr-auth-open', on); if (chip) { chip.classList.toggle('on', on); chip.setAttribute('aria-expanded', String(on)); }
  }
  function paintAuth() {
    var inn = /sign\s?out/i.test(panel.textContent || '');
    face(chip, inn ? '✓' : '○', inn ? 'Account' : 'Sign in'); chip.classList.toggle('off', !inn);
  }
  function collect() {
    var pill = D.getElementById('cpq-pill'), bar = D.getElementById('reading-sync-bar');
    if (pill && !quizBtn) quizBtn = btn('lr-quiz', '🧠', 'Quiz', function () { D.getElementById('cpq-pill').click(); });
    if (bar && !panel) {
      panel = bar; bar.classList.add('lr-auth-dock');
      chip = btn('lr-authchip off', '○', 'Sign in', function () { account(!H.classList.contains('lr-auth-open')); });
      chip.title = 'Account and cloud sync'; chip.setAttribute('aria-expanded', 'false');
      paintAuth(); new MutationObserver(paintAuth).observe(bar, { childList: true, subtree: true });
    }
    if (quizBtn && panel) seen.disconnect();
  }
  D.addEventListener('click', function (e) {
    if (chip && H.classList.contains('lr-auth-open') && !panel.contains(e.target) && !chip.contains(e.target)) account(false);
  }, true);
  D.addEventListener('keydown', function (e) { if (e.key === 'Escape' && chip) account(false); });

  /* ---------- sentences ---------- */
  var SKIP = 'pre,nav,button,.playground,.highlight,.funnel-wrap,.ch-hints,.ch-guard,.ch-verdict,.ch-text,.bk-check,.mcheck', S = [];
  function wrap(b) {
    var w = D.createTreeWalker(b, NodeFilter.SHOW_TEXT), nodes = [], full = '', m, from = 0, cuts = [], END = /[.!?…]["”’)]*(?=\s+(\S))/g;
    while (w.nextNode()) { nodes.push({ n: w.currentNode, at: full.length, code: !!w.currentNode.parentElement.closest('code') }); full += w.currentNode.nodeValue; }
    function code(i) { return nodes.some(function (x) { return x.code && i >= x.at && i < x.at + x.n.nodeValue.length; }); }
    while ((m = END.exec(full))) {
      var e = m.index + m[0].length, next = e + full.slice(e).search(/\S/);
      if (code(m.index) || (/[a-z]/.test(m[1]) && !code(next))) continue;   // a dot in code, or "e.g. this"
      cuts.push([from, e]); from = next;
    }
    cuts.push([from, full.length]);
    cuts = cuts.map(function (c) { var t = full.slice(c[0], c[1]), lead = t.search(/\S/); return lead < 0 ? null : { a: c[0] + lead, z: c[0] + t.replace(/\s+$/, '').length, id: S.push({ els: [], text: t.trim() }) - 1 }; }).filter(Boolean);
    nodes.forEach(function (x) {
      var v = x.n.nodeValue, frag = D.createDocumentFragment(), at = 0;
      cuts.forEach(function (c) {
        var a = Math.max(0, c.a - x.at), z = Math.min(v.length, c.z - x.at); if (a >= z) return;
        if (a > at) frag.appendChild(D.createTextNode(v.slice(at, a)));
        var s = D.createElement('span'); s.className = 'lr-s'; s.dataset.id = c.id; s.textContent = v.slice(a, z);
        S[c.id].els.push(s); frag.appendChild(s); at = z;
      });
      if (!at) return;
      if (at < v.length) frag.appendChild(D.createTextNode(v.slice(at)));
      x.n.parentNode.replaceChild(frag, x.n);
    });
  }
  D.querySelectorAll('.bk-main :is(p,li)').forEach(function (b) { if (!b.closest(SKIP) && !b.querySelector('p,li,pre')) wrap(b); });

  /* ---------- tap a sentence → "Save this sentence" → the 🔖 colours, for exactly that sentence ---------- */
  var pop = null, pick = null;
  function unpick() { if (pop) pop.remove(); if (pick) pick.els.forEach(function (s) { s.classList.remove('lr-pick'); }); pop = pick = null; }
  function offer(u) {
    unpick(); pick = u; u.els.forEach(function (s) { s.classList.add('lr-pick'); });
    pop = D.createElement('button'); pop.type = 'button'; pop.className = 'lr-pop'; pop.setAttribute('aria-label', 'Save this sentence');
    pop.dataset.l = '🔖 Save this sentence'; D.body.appendChild(pop);
    var a = u.els[0].getBoundingClientRect(), z = u.els[u.els.length - 1].getBoundingClientRect(), bar = ui.getBoundingClientRect().top, h = pop.offsetHeight;
    var y = z.bottom + 8; if (y + h > bar - 8) y = Math.max(56, a.top - h - 8);
    pop.style.top = (y + scrollY) + 'px'; pop.style.left = Math.max(8, Math.min(innerWidth - pop.offsetWidth - 8, (z.left + z.right - pop.offsetWidth) / 2)) + 'px';
    pop.onclick = function () {
      var r = D.createRange(), sel = getSelection(), els = u.els; unpick();
      r.setStart(els[0].firstChild, 0); var l = els[els.length - 1].firstChild; r.setEnd(l, l.nodeValue.length);
      sel.removeAllRanges(); sel.addRange(r); bookmarks();
    };
  }
  D.addEventListener('click', function (e) {
    if (pop && pop.contains(e.target)) return;
    var s = e.target.closest && e.target.closest('.lr-s'), was = pick, strip = D.getElementById('cpa-strip'), busy = D.getElementById('cpx-pop') || D.getElementById('cpx-rsmenu');
    unpick();
    if (!s || busy || e.target.closest('a,button') || !D.getElementById('cpx-rs') || S[s.dataset.id] === was) return;
    if ((window.SQLListen && window.SQLListen.active()) || (strip && strip.classList.contains('show'))) return;   // there a tap means "read from here" or "pause"
    setTimeout(function () {   // after extras.js: a tap on a saved mark opens that mark, a double-click selects a word
      var sel = getSelection(); if (!D.getElementById('cpx-pop') && (!sel || sel.isCollapsed)) offer(S[s.dataset.id]);
    }, 0);
  });
  D.addEventListener('selectionchange', function () { var sel = getSelection(); if (pop && sel && !sel.isCollapsed) unpick(); });
  D.addEventListener('keydown', function (e) { if (e.key === 'Escape') unpick(); });

  D.body.appendChild(ui); H.classList.add('lr-on');
  paintSize(); paintTheme(); if (store(READER) === '1') reader(true); else readBtn.setAttribute('aria-pressed', 'false');
  var seen = new MutationObserver(collect); seen.observe(D.body, { childList: true }); collect();

  window.LR_UI = { ui: ui, btn: btn, face: face, sentences: S, skip: SKIP };
  function load(f) { if (ME) { var s = D.createElement('script'); s.src = new URL(f, ME).href; D.body.appendChild(s); } }
  if (window.speechSynthesis) load('lesson-audio.js');
  load('lesson-try.js');   // ▶ Try it, under the plain-text examples
})();
