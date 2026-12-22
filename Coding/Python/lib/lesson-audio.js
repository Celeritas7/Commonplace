/* lesson-audio.js — ▶ Listen: reads the lesson aloud. Loaded by lesson-reader.js (no change to the lesson HTML).
   Phase 1: the device's built-in voice (speechSynthesis): free, offline, no audio files.
   It reads headings and the sentences lesson-reader.js wraps in .lr-s, one sentence at a time, highlights the one
   being read and keeps it on screen. Code blocks, the quiz panel and hidden answers are skipped.
   Later phases swap in recorded (Azure) clips per lesson: a sentence with a clip plays the clip, the rest keep using
   the built-in voice, so a lesson can be upgraded without touching this player's controls.
   Needs window.LR_UI from lesson-reader.js: { ui, btn, setLabel, setGlyph, after }. */
(function () {
  'use strict';
  var LR = window.LR_UI, synth = window.speechSynthesis;
  if (!LR || !synth || !window.SpeechSynthesisUtterance || window.__lessonAudio) return;
  window.__lessonAudio = 1;
  var PREF = 'lr:audio';
  var pref = {}; try { pref = JSON.parse(localStorage.getItem(PREF) || '{}'); } catch (e) {}
  function savePref() { try { localStorage.setItem(PREF, JSON.stringify(pref)); } catch (e) {} }
  var RATES = [0.8, 0.9, 1, 1.15, 1.3];
  var rate = RATES.indexOf(pref.rate) >= 0 ? pref.rate : 1;
  var SKIP = '.lr-ui,.lr-sheet,.lsd,.la-bar,nav,header,footer,.topbar,.crumb,.code,pre,.toast,.eol,.opts,.quiz-opts,#cpq-root,#cpx-panel,#cpx-rsmenu,[hidden],[aria-hidden="true"]';

  var css = document.createElement('style');
  css.textContent = [
    '.lr-s.la-on,.la-on-h{background:var(--sage-soft,rgba(16,185,129,.16));box-shadow:0 0 0 2px var(--sage-soft,rgba(16,185,129,.16)),inset 0 -2px 0 var(--green,#1f7a4d);border-radius:2px}',
    '.la-bar{position:fixed;z-index:99998;display:none;align-items:center;gap:4px;padding:6px 8px;background:var(--card,#fff);color:var(--ink,#17201a);border:1px solid var(--line,#d9ded6);border-radius:14px;box-shadow:0 10px 26px -14px rgba(var(--shade-rgb,0,0,0),.55);font:600 13px/1 "JetBrains Mono",ui-monospace,monospace}',
    '.la-bar.open{display:flex}',
    '.la-bar button,.la-bar select{all:unset;box-sizing:border-box;min-width:44px;height:44px;display:flex;align-items:center;justify-content:center;border-radius:10px;cursor:pointer;font:inherit;color:inherit}',
    '.la-bar button:active,.la-bar button:focus-visible,.la-bar select:focus-visible{background:var(--sage-soft,rgba(16,185,129,.16))}',
    '.la-bar .la-play{background:var(--green,#1f7a4d);color:var(--on-deep,#fff);font-size:17px}',
    '.la-bar select{flex:1 1 auto;min-width:0;max-width:220px;padding:0 8px;border:1px solid var(--line,#d9ded6);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.la-bar .la-n{padding:0 4px;color:var(--ink-mute,#56635a);font-size:12px;white-space:nowrap}',
    '.la-bar .la-msg{flex:1 1 auto;padding:0 6px;font:500 13px/1.3 system-ui,sans-serif;color:var(--ink-mute,#56635a)}',
    /* phones: a strip just above the toolbar; wide screens: beside the toolbar pill */
    '@media (max-width:819px){.la-bar{left:8px;right:8px;bottom:calc(72px + env(safe-area-inset-bottom,0px))}html.lr-more-open .la-bar{bottom:calc(130px + env(safe-area-inset-bottom,0px))}}',
    '@media (min-width:820px){.la-bar{right:18px;bottom:84px;max-width:560px}}',
    '@media (prefers-reduced-motion:reduce){.la-bar{transition:none}}'
  ].join('\n');
  document.head.appendChild(css);

  /* ---------- what to read: headings and wrapped sentences, in page order ---------- */
  function visible(el) { return el.getClientRects().length > 0; }
  function buildQueue() {
    var out = [], seen = {};
    document.querySelectorAll('h1, h2, h3, .lr-s').forEach(function (el) {
      if (el.closest(SKIP) || !visible(el)) return;
      if (el.classList.contains('lr-s')) {
        var id = el.dataset.id; if (seen[id]) return; seen[id] = 1;
        var parts = Array.prototype.filter.call(document.querySelectorAll('.lr-s[data-id="' + id + '"]'), function (s) { return !s.closest(SKIP); });
        var t = parts.map(function (s) { return s.textContent; }).join('');
        if (t.trim()) out.push({ els: parts, text: t });
      } else if (!el.querySelector('.lr-s')) {
        var h = el.textContent.trim(); if (h) out.push({ els: [el], text: h, head: true });
      }
    });
    return out;
  }
  /* a few symbols the built-in voices read badly or not at all */
  function spoken(t) {
    return t.replace(/→/g, ' gives ').replace(/[—–]/g, ', ').replace(/\s*·\s*/g, ', ').replace(/\s+/g, ' ').trim();
  }

  /* ---------- voices ---------- */
  var voice = null;
  function english() { return synth.getVoices().filter(function (v) { return /^en([-_]|$)/i.test(v.lang); }); }
  function score(v) { // the better-sounding voices first: Edge's free "Natural" ones, then Google's, then local
    var n = v.name; return (/natural|online|neural/i.test(n) ? 4 : 0) + (/google/i.test(n) ? 2 : 0) + (/en[-_](US|GB|IN)/i.test(v.lang) ? 1 : 0);
  }
  function pickVoice() {
    var vs = english(); if (!vs.length) { voice = null; return; }
    voice = vs.filter(function (v) { return v.name === pref.voice; })[0] || vs.slice().sort(function (a, b) { return score(b) - score(a); })[0];
  }

  /* ---------- player ---------- */
  var Q = [], idx = -1, playing = false, ended = false, gen = 0, active = false, startT = null;
  var bar = document.createElement('div'); bar.className = 'la-bar'; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'Listen to this lesson');
  bar.innerHTML = '<button type="button" class="la-prev" aria-label="Previous sentence">⏮</button>' +
    '<button type="button" class="la-play" aria-label="Pause">⏸</button>' +
    '<button type="button" class="la-next" aria-label="Next sentence">⏭</button>' +
    '<button type="button" class="la-rate" aria-label="Speed"></button>' +
    '<select class="la-voice" aria-label="Voice"></select>' +
    '<span class="la-n" aria-live="off"></span>' +
    '<button type="button" class="la-close" aria-label="Stop listening">✕</button>';
  document.body.appendChild(bar);
  var $ = function (c) { return bar.querySelector(c); };
  var playB = $('.la-play'), rateB = $('.la-rate'), sel = $('.la-voice'), countN = $('.la-n');

  function fillVoices() {
    var vs = english(); pickVoice();
    sel.innerHTML = vs.length ? vs.map(function (v, i) {
      return '<option value="' + i + '">' + v.name.replace(/[<>&"]/g, '') + '</option>';
    }).join('') : '<option>No English voice on this device</option>';
    sel.disabled = !vs.length;
    if (voice) sel.value = String(vs.indexOf(voice));
  }
  sel.onchange = function () { var v = english()[+sel.value]; if (!v) return; voice = v; pref.voice = v.name; savePref(); if (playing) speakAt(idx); };
  if ('onvoiceschanged' in synth) synth.addEventListener('voiceschanged', fillVoices);
  function paintRate() { rateB.textContent = (rate === 1 ? '1' : String(rate)) + '×'; rateB.setAttribute('aria-label', 'Speed ' + rate + '×'); }
  rateB.onclick = function () { rate = RATES[(RATES.indexOf(rate) + 1) % RATES.length]; pref.rate = rate; savePref(); paintRate(); if (playing) speakAt(idx); };

  function mark() {
    document.querySelectorAll('.la-on,.la-on-h').forEach(function (e) { e.classList.remove('la-on', 'la-on-h'); });
    var u = Q[idx]; if (!u) { countN.textContent = ''; return; }
    u.els.forEach(function (e) { e.classList.add(u.head ? 'la-on-h' : 'la-on'); });
    countN.textContent = (idx + 1) + '/' + Q.length;
    var r = u.els[0].getBoundingClientRect(), barTop = bar.getBoundingClientRect().top || window.innerHeight;
    if (r.top < 70 || r.bottom > barTop - 16) {
      var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: Math.max(0, r.top + window.scrollY - window.innerHeight / 3), behavior: reduce ? 'auto' : 'smooth' });
    }
  }
  function paintPlay() { playB.textContent = playing ? '⏸' : '▶'; playB.setAttribute('aria-label', playing ? 'Pause' : 'Play'); }
  function speakAt(i) {
    clearTimeout(startT);
    if (i < 0) i = 0;
    if (i >= Q.length) { playing = false; ended = true; paintPlay(); idx = Q.length - 1; mark(); countN.textContent = 'end'; return; }
    ended = false; idx = i; mark();
    var g = ++gen;
    synth.cancel();
    if (!playing) return;
    if (!voice) pickVoice(); // voices can arrive late; with none in English the browser's default voice is used
    // Chrome drops a speak() issued in the same tick as cancel(); a short gap avoids it
    startT = setTimeout(function () {
      if (g !== gen) return;
      var u = new SpeechSynthesisUtterance(spoken(Q[idx].text));
      u.rate = rate; if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = 'en-US';
      u.onend = function () { if (g === gen && playing) speakAt(idx + 1); };
      u.onerror = function (e) { if (g !== gen || e.error === 'interrupted' || e.error === 'canceled') return; if (playing) speakAt(idx + 1); };
      try { synth.resume(); } catch (e) {}
      synth.speak(u);
    }, 60);
  }
  function startIndex() { // the first sentence on screen, so Listen starts where you are reading
    var top = 70, bottom = window.innerHeight - 90;
    for (var i = 0; i < Q.length; i++) { var r = Q[i].els[0].getBoundingClientRect(); if (r.bottom > top && r.top < bottom) return i; }
    return 0;
  }
  function open() {
    Q = buildQueue(); fillVoices(); paintRate();
    active = true; bar.classList.add('open'); LR.setLabel(btn, 'Stop'); btn.classList.add('on');
    if (!Q.length) { countN.textContent = ''; return; }
    playing = true; paintPlay(); speakAt(startIndex());
  }
  function close() {
    gen++; clearTimeout(startT); playing = false; active = false;
    try { synth.cancel(); } catch (e) {}
    bar.classList.remove('open'); LR.setLabel(btn, 'Listen'); btn.classList.remove('on');
    idx = -1; mark();
  }
  playB.onclick = function () {
    if (!Q.length) return;
    if (playing) { playing = false; paintPlay(); gen++; clearTimeout(startT); synth.cancel(); return; }
    playing = true; paintPlay(); speakAt(ended || idx < 0 ? 0 : idx);
  };
  $('.la-prev').onclick = function () { speakAt(idx - 1); };
  $('.la-next').onclick = function () { speakAt(idx + 1); };
  $('.la-close').onclick = close;
  /* while listening, tap any sentence to read from there */
  document.addEventListener('click', function (e) {
    if (!active) return;
    var s = e.target.closest && e.target.closest('.lr-s, h1, h2, h3'); if (!s || s.closest(SKIP)) return;
    var sl = window.getSelection(); if (sl && !sl.isCollapsed) return;
    for (var i = 0; i < Q.length; i++) if (Q[i].els.indexOf(s) >= 0) { playing = true; paintPlay(); speakAt(i); return; }
  });
  window.addEventListener('pagehide', function () { try { synth.cancel(); } catch (e) {} });

  var btn = LR.btn('🔊', 'Listen', function () { if (active) close(); else open(); });
  btn.classList.add('lr-listen');
  LR.ui.insertBefore(btn, LR.after ? LR.after.nextSibling : LR.ui.firstChild);
  window.CPLessonAudio = { open: open, close: close, queue: function () { return Q.map(function (u) { return u.text; }); } };
})();
