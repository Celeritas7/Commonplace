/* studio-listen.js: 🔊 Listen reads the open lesson aloud with the device's own voice (speechSynthesis): free, offline,
 * no audio files. The same player as the Python and SQL lessons; the speed and voice you pick are shared with them
 * (lr:audio, on this device). It reads headings and sentences in page order from where you are, highlights the one
 * being read and keeps it on screen. Code examples, Run boxes, drills and questions are skipped.
 * The button is in the toolbar (studio-phone.js). Opening another lesson or leaving the lesson stops it.
 * Load after studio-reader.js, which wraps the sentences (.wb-s), and before studio.js. */
(function () {
  'use strict';
  var synth = window.speechSynthesis, D = document, H = D.documentElement;
  if (!synth || !window.SpeechSynthesisUtterance) return;
  var PREF = 'lr:audio', RATES = [0.8, 0.9, 1, 1.15, 1.3];
  var SKIP = 'pre, .wb-codeblock, .wb-run, .wb-match, .wb-drills, .wb-predict-options, .wb-feedback, button';
  function readPref() { try { return JSON.parse(localStorage.getItem(PREF) || '{}') || {}; } catch (e) { return {}; } }
  function keep(k, v) { var p = readPref(); p[k] = v; try { localStorage.setItem(PREF, JSON.stringify(p)); } catch (e) {} }
  var rate = RATES.indexOf(readPref().rate) >= 0 ? readPref().rate : 1;
  function reading() { return H.classList.contains('wb-reading'); }

  /* ---------- what to read, in page order ---------- */
  function buildQueue() {
    var out = [], byId = {};
    D.querySelectorAll('#wb-title, #wb-objective, #wb-prose h2, #wb-prose h3, #wb-prose .wb-s').forEach(function (el) {
      if (el.closest(SKIP) || !el.getClientRects().length) return;
      var id = el.dataset.sid, u = id && byId[id];
      if (u) { u.els.push(el); u.text += el.textContent; return; }
      u = { els: [el], text: el.textContent }; if (id) byId[id] = u;
      out.push(u);
    });
    return out.filter(function (u) { return u.text.trim(); });
  }
  /* HTML, CSS and JavaScript as a person would say them. No regex lookbehind: older iPhones cannot parse it. */
  function spoken(t) {
    return t.replace(/<!--|-->/g, ' comment ')
      .replace(/<\/([A-Za-z][\w-]*)\s*>/g, ' closing $1 tag ').replace(/<([A-Za-z][\w-]*)\s*\/?>/g, ' $1 tag ').replace(/<([A-Za-z][\w-]*)\s([^<>]*)>/g, ' $1 tag with $2 ')
      .replace(/!==?/g, ' is not equal to ').replace(/===/g, ' strictly equals ').replace(/==/g, ' equals ').replace(/=>|→/g, ' arrow ')
      .replace(/<=|≤/g, ' less than or equal to ').replace(/>=|≥/g, ' greater than or equal to ').replace(/</g, ' less than ').replace(/>/g, ' greater than ').replace(/=/g, ' equals ')
      .replace(/&&/g, ' and ').replace(/\|\|/g, ' or ').replace(/(^|[\s(“"'])--(?=\w)/g, '$1dash dash ')
      .replace(/(^|[\s(“"'])#(?=\w)/g, '$1hash ').replace(/(^|[\s(“"'])\.(?=[A-Za-z])/g, '$1dot ').replace(/([A-Za-z_)])\.(?=[A-Za-z_])/g, '$1 dot ')
      .replace(/\(\)/g, ' ').replace(/[{}[\]`\\]/g, ' ').replace(/\*/g, ' star ').replace(/×/g, ' times ').replace(/_/g, ' ').replace(/\.\.\.|…/g, ' ')
      .replace(/\s*—\s*/g, ', ').replace(/(\d)\s*–\s*(\d)/g, '$1 to $2').replace(/\s*[–·]\s*/g, ', ')
      .replace(/\s+/g, ' ').replace(/\s+([.,;:!?])/g, '$1').trim();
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
  var Q = [], idx = -1, playing = false, ended = false, active = false, gen = 0, startT = null, failed = 0, bar, playB, rateB, sel, countN;
  function build() {
    bar = D.createElement('div'); bar.id = 'wb-listen'; bar.hidden = true;
    bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'Listen to this lesson');
    bar.innerHTML = '<button type="button" data-listen="prev" aria-label="Previous sentence">⏮</button><button type="button" data-listen="play"></button>' +
      '<button type="button" data-listen="next" aria-label="Next sentence">⏭</button><button type="button" data-listen="rate"></button>' +
      '<select aria-label="Voice"></select><span class="wb-listen-n"></span><button type="button" data-listen="close" aria-label="Stop listening">✕</button>';
    D.body.appendChild(bar);
    var get = function (k) { return bar.querySelector('[data-listen="' + k + '"]'); };
    playB = get('play'); rateB = get('rate'); sel = bar.querySelector('select'); countN = bar.querySelector('.wb-listen-n');
    playB.onclick = function () {
      if (!Q.length) return;
      if (playing) { gen++; clearTimeout(startT); playing = false; paintPlay(); synth.cancel(); } else play(ended || idx < 0 ? 0 : idx);
    };
    get('prev').onclick = function () { speakAt(idx - 1); };
    get('next').onclick = function () { speakAt(idx + 1); };
    get('close').onclick = close;
    rateB.onclick = function () { rate = RATES[(RATES.indexOf(rate) + 1) % RATES.length]; keep('rate', rate); paintRate(); if (playing) speakAt(idx); };
    sel.onchange = function () { var v = english()[+sel.value]; if (!v) return; keep('voice', v.name); voice = v; if (playing) speakAt(idx); };
    if (synth.addEventListener) synth.addEventListener('voiceschanged', fillVoices);
    paintPlay(); paintRate();
  }
  function fillVoices() {
    var vs = english(); pickVoice(); sel.textContent = '';
    (vs.length ? vs : [{ name: 'No English voice on this device' }]).forEach(function (v, i) { var o = D.createElement('option'); o.value = i; o.textContent = v.name; sel.appendChild(o); });
    sel.disabled = !vs.length; if (voice) sel.value = String(vs.indexOf(voice));
  }
  function paintRate() { rateB.textContent = rate + '×'; rateB.setAttribute('aria-label', 'Speed ' + rate + '×'); }
  function paintPlay() { playB.textContent = playing ? '⏸' : '▶'; playB.setAttribute('aria-label', playing ? 'Pause' : 'Play'); }
  function mark() {
    D.querySelectorAll('.wb-said').forEach(function (e) { e.classList.remove('wb-said'); });
    var u = Q[idx]; if (!u) { countN.textContent = ''; return; }
    u.els.forEach(function (e) { e.classList.add('wb-said'); });
    countN.textContent = (idx + 1) + '/' + Q.length;
    var r = u.els[0].getBoundingClientRect(), last = u.els[u.els.length - 1].getBoundingClientRect(), top = bar.getBoundingClientRect().top || innerHeight;
    if (r.top < 60 || (last.bottom > top - 12 && r.top > 80)) {
      var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
      scrollTo({ top: Math.max(0, r.top + scrollY - innerHeight / 3), behavior: calm ? 'instant' : 'smooth' });
    }
  }
  function speakAt(i) {
    clearTimeout(startT); var g = ++gen; synth.cancel();
    if (!Q.length || !Q[0].els[0].isConnected || !Q[Q.length - 1].els[0].isConnected) { close(); return; }   // the lesson was drawn again
    if (i >= Q.length) { playing = false; ended = true; paintPlay(); countN.textContent = 'end'; return; }
    ended = false; idx = Math.max(0, i); mark();
    if (!playing) return;
    // Chrome drops a speak() issued in the same tick as cancel(); a short gap avoids it
    startT = setTimeout(function () {
      if (g !== gen) return;
      if (!voice) pickVoice();
      var u = new SpeechSynthesisUtterance(spoken(Q[idx].text));
      u.rate = rate; if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = 'en-US';
      u.onend = function () { failed = 0; if (g === gen && playing) speakAt(idx + 1); };
      u.onerror = function (e) {
        if (g !== gen || !playing || e.error === 'interrupted' || e.error === 'canceled') return;
        if (e.error === 'not-allowed') { playing = false; paintPlay(); return; }   // needs a tap: ▶ resumes
        // a voice that fails three times in a row is not there: stop, rather than race through the lesson in silence
        if (++failed >= 3) { failed = 0; playing = false; paintPlay(); countN.textContent = 'No voice'; return; }
        speakAt(idx + 1);
      };
      synth.resume(); synth.speak(u);
    }, 60);
  }
  function startIndex() {   // the first sentence on screen, so Listen starts where you are reading
    for (var i = 0; i < Q.length; i++) { var r = Q[i].els[0].getBoundingClientRect(); if (r.bottom > 60) return i; }
    return 0;
  }
  function play(i) { playing = true; paintPlay(); speakAt(i); }
  function open() {
    if (!reading()) return;
    if (window.CPAutoScroll && window.CPAutoScroll.state !== 'off') window.CPAutoScroll.stop('quiet');   // both move the page: one at a time
    if (!bar) build();
    Q = buildQueue(); fillVoices(); active = true; bar.hidden = false; H.classList.add('wb-listening');
    if (Q.length) play(startIndex());
  }
  function close() {
    if (!active) return;
    gen++; clearTimeout(startT); playing = active = ended = false; synth.cancel();
    bar.hidden = true; H.classList.remove('wb-listening'); idx = -1; mark(); Q = []; paintPlay();
  }

  D.addEventListener('click', function (e) {
    if (!active || !e.target.closest) return;
    if (e.target.closest('#cpa-pill, [data-bar="scroll"]')) { close(); return; }
    /* while listening, tap a sentence to read on from there */
    if (e.target.closest('a, button, input, textarea, select')) return;
    var s = e.target.closest('.wb-s, h1, h2, h3'), chosen = getSelection(); if (!s || (chosen && !chosen.isCollapsed)) return;
    for (var i = 0; i < Q.length; i++) if (Q[i].els.indexOf(s) >= 0) { play(i); return; }
  }, true);
  new MutationObserver(function () { if (active && !reading()) close(); }).observe(H, { attributes: true, attributeFilter: ['class'] });
  var root = D.getElementById('web-book');
  if (root) new MutationObserver(close).observe(root, { attributes: true, attributeFilter: ['data-lesson'] });
  addEventListener('pagehide', close);
  window.WebStudioListen = { active: function () { return active; }, toggle: function () { if (active) close(); else open(); }, queue: buildQueue, spoken: spoken };
})();
