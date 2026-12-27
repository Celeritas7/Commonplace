/* lesson-audio.js — 🔊 Listen: reads a module aloud with the device's own voice (speechSynthesis): free, offline, no
   audio files. Loaded by lesson-reader.js, which wraps the sentences (.lr-s) and passes them in window.LR_UI.
   Same player as Coding/Python/lib/lesson-audio.js without its recorded clips; the speed and voice you pick are shared
   with it (lr:audio). Reads headings and sentences in page order, highlights the one being read and keeps it on screen.
   Run boxes, code examples, diagrams, tables and hints are skipped. */
(function () {
  'use strict';
  var LR = window.LR_UI, synth = window.speechSynthesis, D = document, H = D.documentElement;
  if (!LR || !synth || !window.SpeechSynthesisUtterance || window.SQLListen) return;
  var PREF = 'lr:audio', RATES = [0.8, 0.9, 1, 1.15, 1.3];
  function readPref() { try { return JSON.parse(localStorage.getItem(PREF) || '{}') || {}; } catch (e) { return {}; } }
  function keep(k, v) { var p = readPref(); p[k] = v; try { localStorage.setItem(PREF, JSON.stringify(p)); } catch (e) {} }
  var rate = RATES.indexOf(readPref().rate) >= 0 ? readPref().rate : 1;
  var SKIP = LR.skip;

  var css = D.createElement('style');
  css.textContent = [
    '.la-on{background:var(--accent-wash);box-shadow:0 0 0 2px var(--accent-wash),inset 0 -2px 0 var(--accent);border-radius:2px}',
    '.la-bar{position:fixed;z-index:56;display:none;align-items:center;gap:4px;padding:6px 8px;background:var(--paper-2);color:var(--ink);border:1px solid var(--rule);border-radius:var(--r-3);box-shadow:var(--pop);font:600 13px/1 var(--f-mono);left:8px;right:8px;bottom:calc(var(--lr-h) + 8px + env(safe-area-inset-bottom,0px))}',
    '.la-bar.open{display:flex}',
    '.la-bar :is(button,select){all:unset;box-sizing:border-box;min-width:44px;height:44px;display:flex;align-items:center;justify-content:center;border-radius:var(--r-2);cursor:pointer;font:inherit;color:inherit}',
    '.la-bar :is(button,select):focus-visible{outline:2px solid var(--accent);outline-offset:-2px}.la-bar button:active{background:var(--accent-wash)}',
    '.la-bar .la-play{background:var(--accent);color:var(--accent-ink);font-size:17px}',
    '.la-bar select{flex:1 1 60px;min-width:0;max-width:220px;padding:0 8px;border:1px solid var(--rule);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.la-bar .la-n{padding:0 4px;color:var(--ink-2);font-size:12px;white-space:nowrap}',
    /* the backup and bookmark buttons, shown by More, move up over the player */
    '@media (max-width:1099px){html.la-open body>.cpb-pill{bottom:calc(var(--lr-h) + 78px + env(safe-area-inset-bottom,0px))!important}html.la-open body>#cpx-fab{bottom:calc(var(--lr-h) + 78px + env(safe-area-inset-bottom,0px))!important}}',
    '@media (min-width:721px){.la-bar{left:auto;right:76px;width:480px}}',
    '@media (max-width:359px){.la-bar{gap:1px;padding:6px 4px}.la-bar .la-n{display:none}}'
  ].join('\n');
  D.head.appendChild(css);

  /* ---------- what to read, in page order ---------- */
  function headText(h) { var c = h.cloneNode(true); c.querySelectorAll('button,.ch-badge').forEach(function (x) { x.remove(); }); return c.textContent.trim(); }
  function buildQueue() {
    var out = [], seen = {};
    D.querySelectorAll('.bk-main :is(h1,h2,h3,h4,.lr-s)').forEach(function (el) {
      if (el.closest(SKIP) || !el.getClientRects().length) return;
      if (el.classList.contains('lr-s')) {
        var id = el.dataset.id; if (seen[id]) return; seen[id] = 1;
        out.push(LR.sentences[id]);
      } else { var t = headText(el); if (t) out.push({ els: [el], text: t }); }
    });
    return out;
  }
  /* SQL as a person would say it. No regex lookbehind: older iPhones cannot parse it. */
  function spoken(t) {
    return t.replace(/([A-Za-z_]\w*)\.([A-Za-z_]\w+|\*)/g, '$1 dot $2')
      .replace(/<=|≤/g, ' less than or equal to ').replace(/>=|≥/g, ' greater than or equal to ').replace(/<>|!=/g, ' not equal to ')
      .replace(/</g, ' less than ').replace(/>/g, ' greater than ').replace(/=/g, ' equals ')
      .replace(/\|\|/g, ' double pipe ').replace(/::/g, ' double colon ').replace(/--/g, ' double dash ')
      .replace(/\*/g, ' star ').replace(/×/g, ' times ').replace(/\\/g, ' ').replace(/_/g, ' ').replace(/\.\.\.|…/g, ' ').replace(/→/g, ' gives ')
      .replace(/\s*[—]\s*/g, ', ').replace(/(\d)\s*–\s*(\d)/g, '$1 to $2').replace(/\s*–\s*/g, ', ').replace(/\s*·\s*/g, ', ')
      .replace(/\s+/g, ' ').trim();
  }

  /* ---------- voices ---------- */
  var voice = null;
  function english() { return synth.getVoices().filter(function (v) { return /^en([-_]|$)/i.test(v.lang); }); }
  function score(v) { return (/natural|online|neural/i.test(v.name) ? 4 : 0) + (/google/i.test(v.name) ? 2 : 0) + (/en[-_](US|GB|IN)/i.test(v.lang) ? 1 : 0); }
  function pickVoice() {
    var vs = english(), want = readPref().voice;
    voice = vs.filter(function (v) { return v.name === want; })[0] || vs.slice().sort(function (a, b) { return score(b) - score(a); })[0] || null;
  }

  /* ---------- the player ---------- */
  var Q = [], idx = -1, playing = false, ended = false, active = false, gen = 0, startT = null;
  var bar = D.createElement('div'); bar.className = 'la-bar'; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'Listen to this module');
  bar.innerHTML = '<button type="button" class="la-prev" aria-label="Previous sentence">⏮</button>' +
    '<button type="button" class="la-play"></button>' +
    '<button type="button" class="la-next" aria-label="Next sentence">⏭</button>' +
    '<button type="button" class="la-rate"></button><select class="la-voice" aria-label="Voice"></select><span class="la-n"></span>' +
    '<button type="button" class="la-close" aria-label="Stop listening">✕</button>';
  D.body.appendChild(bar);
  function $(c) { return bar.querySelector(c); }
  var playB = $('.la-play'), rateB = $('.la-rate'), sel = $('.la-voice'), countN = $('.la-n');

  function fillVoices() {
    var vs = english(); pickVoice(); sel.textContent = '';
    (vs.length ? vs : [{ name: 'No English voice on this device' }]).forEach(function (v, i) { var o = D.createElement('option'); o.value = i; o.textContent = v.name; sel.appendChild(o); });
    sel.disabled = !vs.length; if (voice) sel.value = String(vs.indexOf(voice));
  }
  sel.onchange = function () { var v = english()[+sel.value]; if (!v) return; keep('voice', v.name); voice = v; if (playing) speakAt(idx); };
  if (synth.addEventListener) synth.addEventListener('voiceschanged', fillVoices);
  function paintRate() { rateB.textContent = rate + '×'; rateB.setAttribute('aria-label', 'Speed ' + rate + '×'); }
  rateB.onclick = function () { rate = RATES[(RATES.indexOf(rate) + 1) % RATES.length]; keep('rate', rate); paintRate(); if (playing) speakAt(idx); };
  function paintPlay() { playB.textContent = playing ? '⏸' : '▶'; playB.setAttribute('aria-label', playing ? 'Pause' : 'Play'); }

  function mark() {
    D.querySelectorAll('.la-on').forEach(function (e) { e.classList.remove('la-on'); });
    var u = Q[idx]; if (!u) { countN.textContent = ''; return; }
    u.els.forEach(function (e) { e.classList.add('la-on'); });
    countN.textContent = (idx + 1) + '/' + Q.length;
    var r = u.els[0].getBoundingClientRect(), last = u.els[u.els.length - 1].getBoundingClientRect(), top = bar.getBoundingClientRect().top || innerHeight;
    if (r.top < 60 || (last.bottom > top - 12 && r.top > 80)) {
      var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
      scrollTo({ top: Math.max(0, r.top + scrollY - innerHeight / 3), behavior: calm ? 'auto' : 'smooth' });
    }
  }
  function speakAt(i) {
    clearTimeout(startT); var g = ++gen; synth.cancel();
    if (i >= Q.length) { playing = false; ended = true; paintPlay(); countN.textContent = 'end'; return; }
    ended = false; idx = Math.max(0, i); mark();
    if (!playing) return;
    // Chrome drops a speak() issued in the same tick as cancel(); a short gap avoids it
    startT = setTimeout(function () {
      if (g !== gen) return;
      if (!voice) pickVoice();
      var u = new SpeechSynthesisUtterance(spoken(Q[idx].text));
      u.rate = rate; if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = 'en-US';
      u.onend = function () { if (g === gen && playing) speakAt(idx + 1); };
      u.onerror = function (e) {
        if (g !== gen || !playing || e.error === 'interrupted' || e.error === 'canceled') return;
        if (e.error === 'not-allowed') { playing = false; paintPlay(); return; }   // needs a tap: ▶ resumes
        speakAt(idx + 1);
      };
      synth.resume(); synth.speak(u);
    }, 60);
  }
  function startIndex() {   // the first sentence on screen, so Listen starts where you are reading
    for (var i = 0; i < Q.length; i++) { var r = Q[i].els[0].getBoundingClientRect(); if (r.bottom > 60 && r.top < innerHeight - 90) return i; if (r.top >= innerHeight - 90) return Math.max(0, i); }
    return 0;
  }
  function play(i) { playing = true; paintPlay(); speakAt(i); }
  function open() {
    var strip = D.getElementById('cpa-strip'), scroll = LR.ui.querySelector('.cpa-btn:not(.cpa-hbtn)');
    if (scroll && strip && strip.classList.contains('show')) scroll.click();   // auto-scroll and Listen both move the page: one at a time
    Q = buildQueue(); fillVoices(); paintRate();
    active = true; bar.classList.add('open'); H.classList.add('la-open'); LR.face(btn, '🔊', 'Stop'); btn.classList.add('on');
    if (Q.length) play(startIndex());
  }
  function close() {
    gen++; clearTimeout(startT); playing = active = false; synth.cancel();
    bar.classList.remove('open'); H.classList.remove('la-open'); LR.face(btn, '🔊', 'Listen'); btn.classList.remove('on');
    idx = -1; mark();
  }
  playB.onclick = function () {
    if (!Q.length) return;
    if (playing) { gen++; clearTimeout(startT); playing = false; paintPlay(); synth.cancel(); } else play(ended || idx < 0 ? 0 : idx);
  };
  $('.la-prev').onclick = function () { speakAt(idx - 1); };
  $('.la-next').onclick = function () { speakAt(idx + 1); };
  $('.la-close').onclick = close;
  LR.ui.addEventListener('click', function (e) { if (active && e.target.closest('.cpa-btn:not(.cpa-hbtn)')) close(); });
  /* while listening, tap a sentence to read on from there */
  D.addEventListener('click', function (e) {
    if (!active || !e.target.closest || e.target.closest('a,button')) return;
    var s = e.target.closest('.lr-s,h1,h2,h3,h4'), sl = getSelection(); if (!s || (sl && !sl.isCollapsed)) return;
    for (var i = 0; i < Q.length; i++) if (Q[i].els.indexOf(s) >= 0) { play(i); return; }
  });
  addEventListener('pagehide', function () { if (active) close(); });

  var btn = LR.btn('lr-listen', '🔊', 'Listen', function () { if (active) close(); else open(); });
  window.SQLListen = { active: function () { return active; }, queue: function () { return buildQueue().map(function (u) { return u.text; }); }, spoken: spoken };
})();
