/* lesson-reader.js — drop-in for every C and C++ lesson page.
   <script src="../lib/lesson-reader.js" defer></script>
   Same toolbar and gestures as Coding/Python/lib/lesson-reader.js, in this book's own colour.
   (1) Toolbar — a labelled bar at the bottom of the screen on phones, a labelled pill bottom-right on wide
       screens. Quiz, Scroll, Pace and the cloud-sync account sit in it instead of floating over the text.
   (2) Comfort (on by default) keeps the page's own colours and fixes only reading; Reader is the paper look.
   (3) Select text to bookmark it. A tap never adds or removes a bookmark by itself. Bookmarks made by tapping, in
       older versions, are { id: 'block:sentence' }; they are still shown, listed and removable, so the sentence
       numbering below must not change.
   (4) Loads lib/lesson-run.js: a Run box under the exercises. */
(function () {
  var ME = document.currentScript && document.currentScript.src;
  var FILE = location.pathname.split('/').pop();
  var KEY = 'lr:flags:' + FILE;
  var PREF = 'lr:pref';
  var pref = {}; try { pref = JSON.parse(localStorage.getItem(PREF) || '{}'); } catch (e) {}
  var flags = []; try { flags = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) {}
  if (pref.v !== 2) { pref.reader = false; pref.v = 2; localStorage.setItem(PREF, JSON.stringify(pref)); } // clear the paper look forced by the old build
  var size = pref.size || (window.innerWidth < 520 ? 17 : 19);  // narrower screen -> smaller start, still fully adjustable
  var SH = '0 1px 0 rgba(255,255,255,.7) inset,0 10px 26px -18px rgba(40,30,15,.55)';
  var MONO = '"JetBrains Mono",ui-monospace,SFMono-Regular,monospace';
  /* tools that float over the lesson on purpose; the phone layout below must not move them into the page */
  var TOOLS = '.lr-ui,.lr-sheet,.lr-pop,.la-bar,.toast,.cpb-pill,.rs-bar,#cp-gate,[id^="cpq-"],[id^="cpx-"],[id^="cpa-"]';
  /* the C book is orange, the C++ book purple */
  var TONE = /^Cpp_/.test(FILE) ? ['#6d28d9', '#ede9fe', '#5b21b6', '#ddd6fe', '#faf7ff', '76,29,149'] : ['#c2410c', '#ffedd5', '#9a3412', '#fed7aa', '#fffaf5', '124,45,18'];

  var css = document.createElement('style');
  css.textContent = [
    'html{--lr-accent:' + TONE[0] + ';--lr-soft:' + TONE[1] + ';--lr-deep:' + TONE[2] + ';--lr-line:' + TONE[3] + ';--lr-tray:' + TONE[4] + ';--lr-shade:' + TONE[5] +
      ';--lr-on-deep:#fff;--lr-card:#fff;--lr-ink:#1a202c;--lr-mute:#566073;--lr-shadow:0 12px 30px -16px rgba(' + TONE[5] + ',.6)}',
    '.lr-s{border-radius:2px}',
    '.lr-s.on{background:#f3d9a4;box-shadow:0 0 0 2px #f3d9a4;color:#211b13!important;cursor:pointer}',
    '.lr-pop{position:fixed;z-index:2147483000;display:none;gap:4px;padding:4px;background:var(--lr-deep);border-radius:999px;box-shadow:var(--lr-shadow);font:700 13px/1 "JetBrains Mono",ui-monospace,monospace;letter-spacing:.6px;-webkit-user-select:none;user-select:none;touch-action:manipulation}',
    '.lr-pop.open{display:flex}',
    '.lr-pop button{all:unset;cursor:pointer;min-height:40px;padding:0 16px;border-radius:999px;color:var(--lr-on-deep);line-height:40px;white-space:nowrap}',
    '.lr-pop button:active{background:rgba(255,255,255,.16)}',
    /* ---- toolbar: bottom bar on phones (every button labelled, 50px tall) ---- */
    '.lr-ui{position:fixed;left:0;right:0;bottom:0;z-index:99999;display:flex;gap:2px;padding:4px 6px calc(6px + env(safe-area-inset-bottom,0px));background:var(--lr-tray);border-top:1px solid var(--lr-line);box-shadow:0 -10px 24px -20px rgba(var(--lr-shade),.5)}',
    '.lr-ui button{all:unset;cursor:pointer;flex:1 1 0;min-width:0;min-height:50px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;border-radius:10px;color:var(--lr-ink);text-align:center;-webkit-tap-highlight-color:transparent}',
    '.lr-ui button .lr-g{font:600 17px/1 "JetBrains Mono",ui-monospace,monospace;letter-spacing:0;height:18px;display:flex;align-items:center}',
    '.lr-ui button .lr-l{font:600 12px/1 "JetBrains Mono",ui-monospace,monospace;letter-spacing:.2px;color:var(--lr-mute);white-space:nowrap}',
    '.lr-ui button.on{background:var(--lr-soft)}',
    '.lr-ui button.on .lr-l{color:var(--lr-accent)}',
    '.lr-ui button:active{background:var(--lr-soft)}',
    '.lr-ui button.lr-authchip .lr-g{width:22px;height:22px;border-radius:50%;background:var(--lr-deep);color:var(--lr-on-deep);font-size:12px;justify-content:center}',
    '.lr-ui button.lr-authchip.off .lr-g{background:transparent;color:var(--lr-mute);border:1.5px solid var(--lr-mute);box-sizing:border-box}',
    /* wide screens: a labelled pill in the bottom-right corner, clear of the top bar */
    '@media (min-width:820px){',
    ' .lr-ui{left:auto;right:18px;bottom:18px;padding:4px;border:1px solid var(--lr-line);border-radius:14px;box-shadow:var(--lr-shadow)}',
    ' .lr-ui button{flex:0 0 auto;min-width:62px;padding:0 6px}',
    '}',
    '.lr-sheet{position:fixed;left:0;right:0;bottom:calc(66px + env(safe-area-inset-bottom,0px));z-index:99998;max-height:60vh;overflow:auto;background:var(--lr-card);border-top:1px solid var(--lr-line);box-shadow:0 -10px 26px -18px rgba(var(--lr-shade),.5);padding:14px 16px 20px;font-family:"EB Garamond",Georgia,serif;color:var(--lr-ink);display:none}',
    '.lr-sheet.open{display:block}',
    '.lr-sheet h3{margin:0 0 10px;font:700 12px/1 "JetBrains Mono",monospace;letter-spacing:1.5px;text-transform:uppercase;color:var(--lr-accent);display:flex;justify-content:space-between;align-items:center;gap:12px}',
    '.lr-sheet h3>span{white-space:nowrap}',
    '.lr-sheet h3 button{all:unset;cursor:pointer;color:var(--lr-mute);font-size:12px;letter-spacing:.5px;min-height:44px;line-height:44px;padding:0 6px}',
    '.lr-sheet li{list-style:none;display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-top:1px solid var(--lr-line);font-size:16px;line-height:1.45}',
    '.lr-sheet li a{flex:1;color:var(--lr-ink);text-decoration:none;cursor:pointer}',
    '.lr-sheet li b{all:unset;cursor:pointer;color:var(--lr-mute);font:700 13px "JetBrains Mono",monospace;min-width:44px;min-height:32px;text-align:center}',
    '.lr-sheet p.empty{color:var(--lr-mute);font-style:italic;margin:4px 0}',
    /* the account panel is hidden until its chip is tapped */
    '.lr-auth-dock{opacity:0!important;pointer-events:none!important;transform:translateY(14px)!important;transition:opacity .16s ease,transform .16s ease}',
    'html.lr-auth-open .lr-auth-dock{opacity:1!important;pointer-events:auto!important;transform:none!important}',
    /* docked, it sits just above the toolbar */
    '.lr-auth-dock{top:auto!important;bottom:calc(74px + env(safe-area-inset-bottom,0px))!important;right:10px!important;left:auto!important}',
    '@media (max-width:600px){.lr-auth-dock{left:8px!important;right:8px!important}}',
    '.lr-safe{margin-bottom:env(safe-area-inset-bottom,0px)!important}',
    /* phones: the bottom toolbar is ~66px tall — floaters (backup ⇅, 🧠 Quiz, toasts) sit above it */
    '@media (max-width:819px){.lr-safe:not(.toast){margin-bottom:calc(66px + env(safe-area-inset-bottom,0px))!important}}',
    /* wide screens: the toolbar is a pill in the bottom-right corner, so only right-hand floaters
       (the study layer's 🔖 ★ ☰ buttons) need to sit above it */
    '@media (min-width:820px){.lr-safe.lr-right:not(.toast){margin-bottom:76px!important}}',   /* the toast already clears the bar and hides by sliding down */
    /* phones: one tidy bar instead of a ring of floating buttons over the text.
       The bar shows Reader, Saved, Quiz, Scroll, Account and More; More opens a second
       row (text size, comfort, pace) and brings back the backup ⇅ and 🔖 ★ ☰ buttons. */
    '.lr-ui .lr-phone,.lr-ui .lr-break{display:none}',
    '@media (max-width:819px){',
    ' .lr-ui{flex-wrap:wrap;row-gap:2px}',
    ' .lr-ui button{flex:1 1 14%}',
    ' .lr-ui .lr-sec,.lr-ui .cpa-hbtn{flex:1 1 22%}',
    ' .lr-ui .lr-phone{display:flex}',
    ' .lr-ui .lr-more{order:30}',
    ' .lr-ui .lr-break{order:40;flex-basis:100%;height:0}',
    ' .lr-ui .lr-sec,.lr-ui .cpa-hbtn{order:50}',
    ' html:not(.lr-more-open) .lr-ui .lr-sec,html:not(.lr-more-open) .lr-ui .cpa-hbtn{display:none!important}',
    ' html.lr-more-open .lr-ui .lr-break{display:block}',
    ' #cpq-pill{display:none!important}',
    ' html:not(.lr-more-open) .cpb-pill,html:not(.lr-more-open) #cpx-fab{display:none!important}',
    ' html.lr-more-open .lr-safe:not(.toast){margin-bottom:calc(124px + env(safe-area-inset-bottom,0px))!important}',
    ' html.lr-more-open .lr-sheet{bottom:calc(124px + env(safe-area-inset-bottom,0px))}',
    '}',
    '.lr-ui button:focus-visible,.lr-sheet button:focus-visible{outline:2px solid var(--lr-accent);outline-offset:-2px}',
    /* phones, comfort on or off: wide tables and code scroll inside themselves. If they widened the page, this bar would leave the screen */
    '@media (max-width:819px){html,body{overflow-x:hidden}section.lesson-section table{display:block;overflow-x:auto;max-width:100%}section.lesson-section pre{overflow-x:auto;max-width:100%}section.lesson-section :not(pre)>code{white-space:normal;overflow-wrap:anywhere}.calc-row>input{min-width:0}}',
    '@media (max-width:819px){.opt:has(>em,>code){display:block!important}.opt:has(>em,>code)::before{margin-right:10px}}',   /* a quiz answer with code in it reads as a sentence, not as columns */
    /* the lesson's "Level up!" toast waits just above the screen; its lower edge used to show all the time */
    '.toast:not(.show){visibility:hidden;transition:transform .5s,visibility 0s .5s}',
    /* the mascot stands above the toolbar and the Quiz button, not on them */
    '@media (min-width:820px){.pixel-companion,.bit-companion{bottom:92px!important}}',

    /* ---- comfort mode: keeps the page's own colours, fixes only reading ---- */
    'html.lr-comfy p,html.lr-comfy li,html.lr-comfy blockquote{font-size:var(--lr-size,19px)!important;line-height:1.58!important;letter-spacing:0!important;text-wrap:pretty;overflow-wrap:break-word}',
    '@media (min-width:520px){html.lr-comfy p,html.lr-comfy li,html.lr-comfy blockquote{line-height:1.62!important;max-width:36em}}',
    /* nothing may push the page sideways on mobile */
    'html.lr-comfy,html.lr-comfy body{overflow-x:hidden!important;max-width:100%!important}',
    'html.lr-comfy table{display:block;overflow-x:auto;max-width:100%}',
    'html.lr-comfy h1{font-size:clamp(26px,7.2vw,42px)!important;line-height:1.12!important;letter-spacing:-.4px!important}',
    'html.lr-comfy h2{font-size:clamp(21px,5.4vw,32px)!important;line-height:1.16!important}',
    'html.lr-comfy h3{font-size:clamp(18px,4.4vw,24px)!important;line-height:1.2!important}',
    'html.lr-comfy pre,html.lr-comfy code{font-size:calc(var(--lr-size,19px) - 4px)!important}',
    'html.lr-comfy pre{overflow-x:auto}',
    'html.lr-comfy img,html.lr-comfy svg{max-width:100%!important;height:auto}',
    '@media (min-width:820px){html.lr-comfy p,html.lr-comfy li,html.lr-comfy blockquote{max-width:38em}}',

    /* ---- reader mode (opt-in paper look) ---- */
    'html.lr-reader,html.lr-reader body{background:#efe7d6!important;color:#211b13!important}',
    'html.lr-reader body{padding:18px 14px 96px!important;box-sizing:border-box}',
    'html.lr-reader .lr-flat{background:#f6f0e2!important;background-image:none!important;color:#211b13!important;box-shadow:' + SH + '!important;border:1px solid #cdbfa3!important;border-radius:5px!important;backdrop-filter:none!important;padding:16px 18px!important;margin-left:0!important;margin-right:0!important}',
    'html.lr-reader .lr-flat *{color:inherit}',
    'html.lr-reader p,html.lr-reader li,html.lr-reader blockquote{font-family:"EB Garamond",Georgia,serif!important;font-size:var(--lr-size,19px)!important;line-height:1.5!important;color:#211b13!important;letter-spacing:0!important;margin:0 0 .7em!important;text-wrap:pretty}',
    'html.lr-reader h1,html.lr-reader h2,html.lr-reader h3{font-family:"Cormorant Garamond",Georgia,serif!important;font-weight:600!important;line-height:1.04!important;letter-spacing:-.4px!important;color:#211b13!important;background:none!important;-webkit-text-fill-color:#211b13!important;margin:0 0 .45em!important;text-transform:none!important}',
    'html.lr-reader h1{font-size:calc(var(--lr-size,19px)*1.95)!important}',
    'html.lr-reader h2{font-size:calc(var(--lr-size,19px)*1.5)!important}',
    'html.lr-reader h3{font-size:calc(var(--lr-size,19px)*1.18)!important}',
    'html.lr-reader strong{color:#8a2f22!important;font-weight:600!important}',
    'html.lr-reader em{font-style:italic!important}',
    'html.lr-reader pre,html.lr-reader code{font-family:' + MONO + '!important;font-size:calc(var(--lr-size,19px) - 4px)!important}',
    'html.lr-reader pre{background:#f1ebdb!important;border:1px solid #cdbfa3!important;border-radius:3px!important;padding:12px!important;overflow-x:auto}',
    'html.lr-reader *{animation:none!important;transition:none!important;text-shadow:none!important}',
    'html.lr-reader img,html.lr-reader svg{max-width:100%!important;height:auto}',

    /* wide screens: PC + iPad — one centred column, never a full-bleed stretch */
    '@media (min-width:820px){',
    ' html.lr-reader body{max-width:800px!important;margin:0 auto!important;padding:44px 36px 110px!important}',
    ' html.lr-reader p,html.lr-reader li,html.lr-reader blockquote{font-size:calc(var(--lr-size,19px) + 1px)!important;max-width:38em}',
    ' html.lr-reader .lr-flat{padding:24px 28px!important}',
    ' .lr-sheet{left:auto;right:18px;bottom:84px;width:420px;max-height:66vh;border:1px solid var(--lr-line);border-radius:10px}',
    '}',
    '@media (min-width:1280px){ html.lr-reader body{max-width:860px!important} }'
  ].join('\n');
  document.head.appendChild(css);

  // --- sentence wrapping ---
  var blocks = Array.prototype.slice.call(document.querySelectorAll('p, li, blockquote'))
    .filter(function (b) { return !b.closest('pre, code, .lr-fab, .lr-panel, .lr-sheet, nav, header, footer') && b.textContent.trim().length > 30 && !b.querySelector('p, li'); });
  var END = /([.!?…]["”’)]?)(\s+)/g;
  blocks.forEach(function (b, bi) {
    var sid = 0, walker = document.createTreeWalker(b, NodeFilter.SHOW_TEXT), nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (t) {
      if (!t.nodeValue.trim()) return;
      var parts = [], last = 0, m, txt = t.nodeValue;
      while ((m = END.exec(txt))) { parts.push([txt.slice(last, m.index + m[1].length), true]); parts.push([m[2], false]); last = m.index + m[0].length; }
      if (last < txt.length) parts.push([txt.slice(last), false]);
      var frag = document.createDocumentFragment();
      parts.forEach(function (p) {
        if (!p[0].trim()) { frag.appendChild(document.createTextNode(p[0])); return; }
        var s = document.createElement('span'); s.className = 'lr-s'; s.dataset.id = bi + ':' + sid; s.textContent = p[0];
        frag.appendChild(s); if (p[1]) sid++;
      });
      t.parentNode.replaceChild(frag, t);
    });
  });

  function paint() {
    var on = {};
    flags.forEach(function (f) { (f.sids || [f.id]).forEach(function (s) { on[s] = 1; }); });
    document.querySelectorAll('.lr-s').forEach(function (s) { s.classList.toggle('on', !!on[s.dataset.id]); });
    setGlyph(flagBtn, '⚑'); setLabel(flagBtn, flags.length ? 'Saved · ' + flags.length : 'Saved');
    renderSheet();
  }
  function save() { localStorage.setItem(KEY, JSON.stringify(flags)); if (window.__cpStudySync) window.__cpStudySync.poke(); paint(); }
  function forget(id) { // a removal the reader asked for; _lib/study-sync.js removes it on other devices too
    try { var s = JSON.parse(localStorage.getItem('cpx.sync') || '{}'); (s.del = s.del || {})['flag:' + KEY.slice(9) + '#' + id] = Date.now(); localStorage.setItem('cpx.sync', JSON.stringify(s)); } catch (e) {}
  }
  document.addEventListener('cpx-marks-changed', function () { try { flags = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) {} paint(); });
  function textOf(id) { return Array.prototype.map.call(document.querySelectorAll('.lr-s[data-id="' + id + '"]'), function (s) { return s.textContent; }).join(''); }

  /* ---- bookmarking is selection-driven: nothing is saved by a stray tap ---- */
  var pop = document.createElement('div'); pop.className = 'lr-pop';
  var popBtn = document.createElement('button'); popBtn.type = 'button';
  pop.appendChild(popBtn); document.body.appendChild(pop);
  var popAction = null, curRange = null, popBelow = false;

  function vv() { return window.visualViewport || { width: window.innerWidth, height: window.innerHeight, offsetLeft: 0, offsetTop: 0 }; }
  function place(rect) {
    var v = vv(), w = pop.offsetWidth, h = pop.offsetHeight;
    var x = rect.left + rect.width / 2 - w / 2;
    x = Math.min(Math.max(v.offsetLeft + 8, x), v.offsetLeft + v.width - w - 8);
    var below = rect.bottom + 12, above = rect.top - h - 12;
    var y = popBelow ? below : above;
    if (y < v.offsetTop + 8) y = below;
    if (y + h > v.offsetTop + v.height - 8) y = above;
    y = Math.min(Math.max(v.offsetTop + 8, y), v.offsetTop + v.height - h - 8);
    pop.style.left = Math.round(x) + 'px'; pop.style.top = Math.round(y) + 'px';
  }
  function showPop(rect, label, fn) {
    popBtn.textContent = label; popAction = fn;
    pop.classList.add('open');
    place(rect);
  }
  function hidePop() { pop.classList.remove('open'); popAction = null; curRange = null; }
  function reposition() {
    if (!pop.classList.contains('open')) return;
    if (!curRange) return;
    var r = curRange.getBoundingClientRect();
    if (!r.width && !r.height) return hidePop();
    place(r);
  }
  popBtn.addEventListener('click', function (e) {
    e.preventDefault(); e.stopPropagation();
    if (popAction) popAction();
    hidePop();
  });
  popBtn.addEventListener('touchend', function (e) { e.preventDefault(); popBtn.click(); }, { passive: false });

  function liveRange() {
    var s = window.getSelection();
    if (!s || s.isCollapsed || !s.rangeCount) return null;
    if (!s.toString().replace(/\s+/g, ' ').trim()) return null;
    var r = s.getRangeAt(0);
    var host = r.commonAncestorContainer;
    if (host.nodeType === 3) host = host.parentNode;
    if (!host || !host.closest || host.closest('.lr-ui,.lr-sheet,.lr-pop,pre,code,input,textarea')) return null;
    return r;
  }
  function sidsIn(range) {
    var out = [];
    document.querySelectorAll('.lr-s').forEach(function (s) {
      try { if (range.intersectsNode(s)) out.push(s.dataset.id); } catch (e) {}
    });
    return out;
  }

  var selT;
  function onSelect() {
    clearTimeout(selT);
    selT = setTimeout(function () {
      var r = liveRange();
      if (!r) { if (popBtn.textContent.charAt(0) === '⚑') hidePop(); return; }
      /* the study layer (extras.js: 🔖 coloured bookmarks) handles selections when it is on the page —
         one bookmark tool, and nothing sitting on the phone's selection handles */
      if (window.__cpx) return;
      var text = window.getSelection().toString().replace(/\s+/g, ' ').trim();
      var rect = r.getBoundingClientRect();
      if (!rect.width && !rect.height) return;
      /* touch devices put their own copy/paste menu above the selection, and the
         page nudges itself as the handles appear — sit below, and follow it */
      popBelow = matchMedia('(pointer:coarse)').matches;
      curRange = r;
      showPop(rect, '⚑ Bookmark', function () {
        var sids = sidsIn(r);
        flags.push({ id: 'b' + Date.now().toString(36), text: text, sids: sids, at: Date.now() });
        var sel = window.getSelection(); if (sel.removeAllRanges) sel.removeAllRanges();
        save();
      });
    }, 160);
  }
  document.addEventListener('selectionchange', onSelect);
  document.addEventListener('mouseup', onSelect);
  document.addEventListener('touchend', onSelect);
  window.addEventListener('scroll', reposition, { passive: true });
  window.addEventListener('resize', reposition);
  if (window.visualViewport) {
    visualViewport.addEventListener('scroll', reposition);
    visualViewport.addEventListener('resize', reposition);
  }

  /* tapping an existing highlight offers to remove it */
  document.addEventListener('click', function (e) {
    if (e.target.closest('.lr-pop')) return;
    var s = e.target.closest('.lr-s.on');
    if (!s || e.target.closest('a')) { if (!liveRange()) hidePop(); return; }
    if (liveRange()) return;
    var sid = s.dataset.id;
    popBelow = matchMedia('(pointer:coarse)').matches;
    curRange = null;
    showPop(s.getBoundingClientRect(), '✕ Remove', function () {
      flags = flags.filter(function (f) { var keep = (f.sids || [f.id]).indexOf(sid) < 0; if (!keep) forget(f.id); return keep; });
      save();
    });
  });

  // --- UI ---
  var ui = document.createElement('div'); ui.className = 'lr-ui'; ui.setAttribute('role', 'toolbar'); ui.setAttribute('aria-label', 'Reading tools');
  var readBtn = btn('Aa', 'Reader', function () { toggleReader(); }),
      minus = btn('A−', 'Smaller', function () { setSize(size - 1); }),
      plus = btn('A+', 'Larger', function () { setSize(size + 1); }),
      comfyBtn = btn('¶', 'Comfort', function () { toggleComfy(); }),
      flagBtn = btn('⚑', 'Saved', function () {
        /* with the study layer on the page, bookmarks live in its 🔖 list — open that instead,
           unless there are older ⚑ bookmarks to show */
        var fab = window.__cpx && document.querySelector('#cpx-fab button');
        if (fab && !flags.length) { sheet.classList.remove('open'); setTimeout(function () { fab.click(); }, 0); return; }   // after this tap's outside-click close
        sheet.classList.toggle('open');
      });
  ui.appendChild(readBtn); ui.appendChild(minus); ui.appendChild(plus); ui.appendChild(comfyBtn); ui.appendChild(flagBtn); document.body.appendChild(ui);
  /* phones only (see CSS): text size and comfort move behind More */
  minus.classList.add('lr-sec'); plus.classList.add('lr-sec'); comfyBtn.classList.add('lr-sec');
  var moreBtn = btn('⋯', 'More', function () {
    var on = !document.documentElement.classList.contains('lr-more-open');
    document.documentElement.classList.toggle('lr-more-open', on);
    moreBtn.classList.toggle('on', on); moreBtn.setAttribute('aria-expanded', String(on));
    setLabel(moreBtn, on ? 'Less' : 'More');
  });
  moreBtn.classList.add('lr-phone', 'lr-more'); moreBtn.setAttribute('aria-expanded', 'false');
  var brk = document.createElement('span'); brk.className = 'lr-break'; brk.setAttribute('aria-hidden', 'true');
  ui.appendChild(moreBtn); ui.appendChild(brk);
  /* the quiz's floating pill becomes a toolbar button on phones */
  var quizBtn = null;
  function dockQuiz() {
    var pill = document.getElementById('cpq-pill');
    if (!pill || quizBtn) return;
    quizBtn = btn('🧠', 'Quiz', function () { pill.click(); });
    quizBtn.classList.add('lr-phone');
    ui.insertBefore(quizBtn, flagBtn.nextSibling);
  }
  var sheet = document.createElement('div'); sheet.className = 'lr-sheet'; document.body.appendChild(sheet);
  /* every button is glyph + 12px label; setLabel() changes the label, setGlyph() the glyph */
  function btn(g, l, fn) {
    var b = document.createElement('button'); b.type = 'button';
    var gs = document.createElement('span'); gs.className = 'lr-g'; gs.textContent = g;
    var ls = document.createElement('span'); ls.className = 'lr-l'; ls.textContent = l;
    b.appendChild(gs); b.appendChild(ls); b.setAttribute('aria-label', l); b.onclick = fn; return b;
  }
  function setLabel(b, l) { b.querySelector('.lr-l').textContent = l; b.setAttribute('aria-label', l); }
  function setGlyph(b, g) { b.querySelector('.lr-g').textContent = g; }

  function renderSheet() {
    var h = '<h3><span>Bookmarks · ' + flags.length + '</span><span><button data-act="copy">copy</button> · <button data-act="close">close</button></span></h3>';
    if (!flags.length) h += '<p class="empty">Select any text, then tap <b>⚑ Bookmark</b>.</p>';
    else h += '<ul style="margin:0;padding:0">' + flags.map(function (f) { return '<li><a data-go="' + esc((f.sids || [f.id])[0] || '') + '">' + esc(f.text) + '</a><b data-rm="' + esc(f.id) + '">✕</b></li>'; }).join('') + '</ul>';
    sheet.innerHTML = h;
  }
  sheet.addEventListener('click', function (e) {
    var t = e.target;
    if (t.dataset.act === 'close') sheet.classList.remove('open');
    if (t.dataset.act === 'copy') navigator.clipboard && navigator.clipboard.writeText(flags.map(function (f) { return '• ' + f.text; }).join('\n'));
    if (t.dataset.rm) { forget(t.dataset.rm); flags = flags.filter(function (f) { return f.id !== t.dataset.rm; }); save(); }
    if (t.dataset.go) { var el = document.querySelector('.lr-s[data-id="' + t.dataset.go + '"]'); if (el) { sheet.classList.remove('open'); window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 90, behavior: 'smooth' }); } }
  });
  function esc(s) { return s.replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; }); }

  function setSize(n) { size = Math.max(15, Math.min(28, n)); document.documentElement.style.setProperty('--lr-size', size + 'px'); pref.size = size; localStorage.setItem(PREF, JSON.stringify(pref)); }
  function flatten() {
    document.querySelectorAll('body *').forEach(function (el) {
      if (el.closest('.lr-ui, .lr-sheet, .lr-pop, pre, code, svg')) return;
      var cs = getComputedStyle(el);
      if (cs.backgroundImage !== 'none' || (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent' && el.children.length)) el.classList.add('lr-flat');
    });
  }
  function toggleComfy(force) {
    var on = typeof force === 'boolean' ? force : !document.documentElement.classList.contains('lr-comfy');
    document.documentElement.classList.toggle('lr-comfy', on); comfyBtn.classList.toggle('on', on);
    if (on) fitMobile(); else unfit();
    pref.comfy = on; localStorage.setItem(PREF, JSON.stringify(pref));
  }
  var touched = [];
  var homes = [];
  function snap(el) {
    if (el.dataset.lrStyle0 === undefined) {
      el.dataset.lrStyle0 = el.getAttribute('style') || '';
      homes.push([el, el.parentElement, el.nextSibling]);
      touched.push(el);
    }
  }
  function unfit() {
    touched.forEach(function (el) {
      var s0 = el.dataset.lrStyle0;
      if (s0 === undefined) return;
      if (s0) el.setAttribute('style', s0); else el.removeAttribute('style');
      delete el.dataset.lrStyle0;
    });
    touched = [];
    homes.forEach(function (h) { if (h[1] && h[0].parentElement !== h[1]) h[1].insertBefore(h[0], h[2] && h[2].parentElement === h[1] ? h[2] : null); });
    homes = [];
    if (strip) { strip.remove(); strip = null; }
  }
  var strip = null;
  function unfloat(vw) {
    var movers = [];
    Array.prototype.slice.call(document.querySelectorAll('body *')).forEach(function (el) {
      if (el.closest(TOOLS)) return;
      var cs = getComputedStyle(el);
      var floats = cs.position === 'fixed' || ((cs.position === 'absolute' || cs.position === 'sticky') && el.offsetParent === document.body);
      if (!floats) return;                                   // in-card absolutes (progress fills, rings) stay untouched
      if (cs.display === 'none' || cs.visibility === 'hidden') return;
      var r = el.getBoundingClientRect();
      if (r.width < 8 || r.height < 8) return;
      var cbW, cbH;                                          // containing block: a near-full fill is never a badge
      if (cs.position === 'fixed') { cbW = document.documentElement.clientWidth; cbH = document.documentElement.clientHeight; }
      else { var op = el.offsetParent ? el.offsetParent.getBoundingClientRect() : null; cbW = op ? op.width : vw; cbH = op ? op.height : window.innerHeight; }
      if (r.width >= cbW * 0.9 && r.height >= cbH * 0.9) return;
      if (r.width > vw * 0.92 && r.height > window.innerHeight * 0.8) return;   // full-page wrapper, leave alone
      var docked = r.width > vw * 0.6 && (window.innerHeight - r.bottom) < 60;  // bottom status bar
      snap(el);
      el.style.setProperty('position', 'static', 'important');
      el.style.setProperty('transform', 'none', 'important');
      el.style.setProperty('max-width', '100%', 'important');
      el.style.setProperty('margin', '0', 'important');
      el.style.setProperty('box-sizing', 'border-box', 'important');
      void docked;
      if (el.parentElement === document.body) movers.push(el);   // badges and status bars both dock up top
    });
    if (movers.length) {
      strip = document.createElement('div');
      strip.setAttribute('data-lr-strip', '');
      strip.style.cssText = 'display:flex;flex-direction:column;gap:8px;margin:0 0 14px;max-width:100%';
      var anchor = document.querySelector('body > *');
      var h = document.querySelector('h1, h2, header');
      var host = h && h.closest('body > *');
      document.body.insertBefore(strip, host ? host.nextSibling : anchor);
      movers.forEach(function (el) { strip.appendChild(el); });
    }
  }
  function fitMobile() {
    unfit();
    if (window.innerWidth >= 820 || !document.documentElement.classList.contains('lr-comfy')) return;
    var vw = document.documentElement.clientWidth;
    document.querySelectorAll('body *').forEach(function (el) {
      if (el.closest(TOOLS)) return;
      var cs = getComputedStyle(el), tag = el.tagName;
      if (cs.position === 'fixed' || cs.position === 'sticky') return;
      var hit = false;
      var willPad = (tag !== 'PRE' && tag !== 'CODE' && parseFloat(cs.paddingLeft) > 16) || parseFloat(cs.paddingTop) > 24 || el.scrollWidth > vw + 2;
      if (willPad) snap(el);
      if (tag !== 'PRE' && tag !== 'CODE' && parseFloat(cs.paddingLeft) > 16) {
        el.style.setProperty('padding-left', '13px', 'important');
        el.style.setProperty('padding-right', '13px', 'important');
        hit = true;
      }
      if (parseFloat(cs.paddingTop) > 24) {
        el.style.setProperty('padding-top', '16px', 'important');
        el.style.setProperty('padding-bottom', '16px', 'important');
        hit = true;
      }
      if (el.scrollWidth > vw + 2) {
        if (tag === 'PRE' || tag === 'TABLE') { el.style.setProperty('overflow-x', 'auto', 'important'); el.style.setProperty('max-width', '100%', 'important'); }
        else { el.style.setProperty('max-width', '100%', 'important'); el.style.setProperty('box-sizing', 'border-box', 'important'); el.style.setProperty('overflow-wrap', 'break-word', 'important'); }
        hit = true;
      }
      void hit;
    });
    unfloat(vw);
  }
  var flattened = false;
  function toggleReader(force) {
    var on = typeof force === 'boolean' ? force : !document.documentElement.classList.contains('lr-reader');
    if (on && !flattened) { flatten(); flattened = true; }
    document.documentElement.classList.toggle('lr-reader', on); readBtn.classList.toggle('on', on);
    pref.reader = on; localStorage.setItem(PREF, JSON.stringify(pref));
  }
  /* ===== account panel becomes a chip; floaters clear the home bar ===== */
  var authPanel = null, authChip = null;
  function findAuth() {
    /* reading-sync.js owns this bar; match it by id first and fall back to a
       shape match so a rename cannot silently break the fix. */
    var known = document.getElementById('reading-sync-bar');
    if (known && getComputedStyle(known).position === 'fixed') return known;
    var els = document.body.querySelectorAll('div,section,aside,footer,form');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.closest('.lr-ui,.lr-sheet')) continue;
      var t = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (!t || t.length > 170) continue;
      if (!/sign\s?out|sign\s?in/i.test(t)) continue;
      if (getComputedStyle(el).position !== 'fixed') continue;
      return el; // document order gives the outermost fixed wrapper first
    }
    return null;
  }
  function setAuthOpen(on) {
    document.documentElement.classList.toggle('lr-auth-open', on);
    if (authChip) authChip.classList.toggle('on', on);
  }
  function dockAuth() {
    var p = findAuth();
    if (!p) return;
    if (p !== authPanel) {
      authPanel = p;
      p.classList.add('lr-auth-dock', 'lr-safe');
      /* patched reading-sync collapses itself to a chip on phones; the pill's ✓
         already is that chip, so ask the bar for its expanded form */
      p.classList.add('rs-open');
    }
    if (!authChip) {
      authChip = btn('✓', 'Account', function () { setAuthOpen(!document.documentElement.classList.contains('lr-auth-open')); });
      authChip.className = 'lr-authchip';
      authChip.title = 'Account & cloud sync';
      ui.appendChild(authChip);
    }
    var signedIn = /sign\s?out/i.test(authPanel.textContent || '');
    setGlyph(authChip, signedIn ? '✓' : '○'); setLabel(authChip, signedIn ? 'Account' : 'Sign in');
    authChip.classList.toggle('off', !signedIn);
  }
  document.addEventListener('click', function (e) {
    if (!authPanel || !document.documentElement.classList.contains('lr-auth-open')) return;
    if (e.target.closest('.lr-auth-dock') || e.target === authChip) return;
    setAuthOpen(false);
  }, true);
  /* reading-sync's own collapse chip is redundant once the panel is docked */
  var hideRsToggle = document.createElement('style');
  hideRsToggle.textContent = '.lr-auth-dock .rs-toggle{display:none!important}';
  document.head.appendChild(hideRsToggle);

  /* lift fixed bottom-anchored floaters (★ bookmark, pin, toasts) above the home bar */
  function liftFloaters() {
    Array.prototype.forEach.call(document.body.children, function (el) {
      if (el.classList.contains('lr-safe') || el.classList.contains('lr-ui') || el.classList.contains('lr-sheet')) return;
      if (el.tagName === 'SCRIPT' || el.tagName === 'STYLE') return;
      var cs = getComputedStyle(el);
      if (cs.position !== 'fixed' || cs.bottom === 'auto') return;
      if (cs.top !== 'auto' && parseFloat(cs.top) < 60) return;   // full-screen overlays (the quiz) are not floaters
      if (parseFloat(cs.bottom) > 160) return;
      el.classList.add('lr-safe');
      var r = el.getBoundingClientRect();
      if (r.left + r.width / 2 > window.innerWidth / 2) el.classList.add('lr-right');
    });
  }

  var pending = 0;
  function sweep() {
    if (pending) return;
    pending = setTimeout(function () { pending = 0; try { dockAuth(); dockQuiz(); liftFloaters(); } catch (e) { console.warn('lesson-reader sweep', e); } }, 0);
  }
  try {
    var mo = new MutationObserver(sweep);
    mo.observe(document.body, { childList: true, subtree: true, characterData: true });
    setTimeout(function () { mo.disconnect(); }, 25000);
  } catch (e) {}
  sweep(); setTimeout(sweep, 800); setTimeout(sweep, 2500);

  setSize(size);
  toggleComfy(pref.comfy !== false);   // comfort ON by default — page keeps its own colours
  toggleReader(pref.reader === true);  // paper look strictly opt-in
  paint();
  var rt; function reflow() { clearTimeout(rt); rt = setTimeout(fitMobile, 200); }
  addEventListener('resize', reflow); addEventListener('orientationchange', reflow);
  /* after the sentences are numbered, so the boxes cannot change a number */
  if (ME) { var run = document.createElement('script'); run.src = new URL('lesson-run.js', ME).href; document.body.appendChild(run); }
})();
