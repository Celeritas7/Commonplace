/* listen.js: reads the open note or chapter step aloud, with recorded clips where there are some and the device's own voice
 * (speechSynthesis: free, offline) everywhere else.
 * Loaded by bar.js, which has the Listen button; the player is a strip above the bar, in the bar's shadow root.
 *
 * · The same player as in the Python, SQL and web lessons. Speed and voice are shared with them (lr:audio, on this device).
 * · Those wrap every sentence in a span. Here the page is left as it is, because saved highlights are found by counting its text:
 *   sentences are Ranges, and the one being read is coloured with the CSS Custom Highlight API (an older browser shades its paragraph).
 * · It skips code, results, tables, controls, questions and cards. A formula is skipped too, but a short one inside a sentence
 *   (w, x₁, θ, n²) is spoken, otherwise "a weight w and a bias b" makes no sense.
 * · Recorded voice, as in the Python lessons: tools/gen_audio.py (run on the PC) makes one MP3 per sentence, named
 *   <fnv1a8(sentence)>.mp3, and lists the page in clips.json. A page that is not listed, a sentence with no clip (the text
 *   changed since) and a clip that fails to load all use the device's voice.
 * · Going to another step, leaving the page or starting Scroll stops it. */
(function () {
  "use strict";
  var synth = window.speechSynthesis, D = document, root = D.documentElement;
  if (window.AIListen || !synth || !window.SpeechSynthesisUtterance || !D.createTreeWalker) return;
  var PREF = "lr:audio", RATES = [0.8, 0.9, 1, 1.15, 1.3];
  var SKIP = "pre,script,style,svg,canvas,table,button,select,textarea,label,nav,footer,template,dialog,figure.diagram,.diagram,.CodeMirror,.plate-code,.code,.out,.kcode," +
    ".topbar,.legend,.toc,.controls,.ctl,.stats,.hint,.seg,.cards,.pg,.book,.pill,.pair,.checklist,.acts,.sechead,.rcheck,.recall,.margin,.focusnav,.finish,.labhost,.nrun,[hidden],[aria-hidden=true]";
  var BLOCK = "h1,h2,h3,h4,h5,h6,p,li,dt,dd,blockquote,figcaption,summary,div,section,article,ul,ol";
  function readPref() { try { return JSON.parse(localStorage.getItem(PREF) || "{}") || {}; } catch (e) { return {}; } }
  function keep(k, v) { var p = readPref(); p[k] = v; try { localStorage.setItem(PREF, JSON.stringify(p)); } catch (e) {} }
  var rate = RATES.indexOf(readPref().rate) >= 0 ? readPref().rate : 1;

  /* ---------- what to read, in page order ---------- */
  function areas() {
    var app = D.getElementById("app");
    if (!app) return [].slice.call(D.querySelectorAll(".wrap"));
    return [].slice.call(D.querySelectorAll("#head h1,#head p,#app .ckh,#app .plate-md"));
  }
  /* MathJax draws letters with CSS; the words are in its hidden MathML copy */
  function say(n) {
    if (n.nodeType === 3) return n.data.trim();
    var k = [].slice.call(n.childNodes).map(say).filter(Boolean), t = n.localName;
    if (t === "msup" || t === "mover") return t === "mover" ? k[0] + " " : k[0] + power(k[1]);
    if (t === "mfrac") return " " + k[0] + " over " + k[1] + " ";
    if (t === "msqrt") return " the square root of " + k.join(" ") + " ";
    if (t === "mi" || t === "mn") return k.join("");
    if (t === "mo") return /^[(),|[\]]$/.test(k[0]) ? k[0] : " " + (k[0] || "") + " ";
    return k.join(" ");
  }
  function power(x) { x = String(x || "").trim(); return x === "2" ? " squared " : x === "3" ? " cubed " : /^[⊤T]$/.test(x) ? " transpose " : /^[′']$/.test(x) ? " prime " : /^\(/.test(x) ? " " + x + " " : " to the " + x + " "; }
  function symbol(el) {
    var m = el.querySelector("mjx-assistive-mml math"), t = m ? m.textContent.replace(/\s+/g, "") : "";
    return el.getAttribute("display") !== "true" && t && t.length <= 24 && !/[∑∏∫∂∇{}]/.test(t) ? say(m) : "";
  }
  function buildQueue() {
    var out = [], cur = null;   /* cur: one paragraph {el, text, parts:[{n, at}]} */
    function flush() { if (cur) split(cur, out); cur = null; }
    function add(el, t, n) {
      var b = el.closest(BLOCK); if (!cur || cur.el !== b) { flush(); cur = { el: b, text: "", parts: [] }; }
      if (n) cur.parts.push({ n: n, at: cur.text.length }); cur.text += t;
    }
    areas().forEach(function (a) {
      flush();
      if (!a.getClientRects().length || a.closest("[hidden]")) return;
      if (a.classList.contains("ckh")) { out.push({ el: a, text: a.getAttribute("aria-label") || "" }); return; }
      var w = D.createTreeWalker(a, 5, { acceptNode: function (n) {
        if (n.nodeType === 3) return 1;
        if (n.localName === "mjx-container") return 1;
        return n.matches(SKIP) ? 2 : 3;
      } }), n, inMath = null;
      while ((n = w.nextNode())) {
        if (inMath && inMath.contains(n)) continue;
        if (n.nodeType === 1) { inMath = n; if (n.getClientRects().length) add(n.parentElement, " " + symbol(n) + " "); continue; }
        if (n.data.trim() && !n.parentElement.getClientRects().length) continue;
        var h = n.parentElement.closest("h1,h2,h3,h4"), nx = h && h.nextElementSibling;
        if (nx && nx.matches(".toc,.cards,.checklist")) continue;   /* the title of something that is skipped */
        if (n.parentElement.localName === "sup") add(n.parentElement, "^");
        add(n.parentElement, n.data, n);
      }
    });
    flush();
    return out.filter(function (u, i) { return /[A-Za-z0-9]/.test(spoken(u.text)) && !(i && u.el !== out[i - 1].el && u.text.trim().length > 12 && u.text.trim() === out[i - 1].text.trim()); });
  }
  /* a paragraph into sentences. "e.g. ", "Fig. 2" and "M. Ganesh" do not end one */
  function split(p, out) {
    var re = /[.!?]["'”’)]*\s+(?=["'“‘(]?[A-Z0-9])/g, from = 0, m, cuts = [];
    while ((m = re.exec(p.text))) {
      if (/(^|[\s(])(e\.g|i\.e|etc|vs|fig|eq|ch|no|pp?|dr|mr|ms|[A-Z])\.$/i.test(p.text.slice(from, m.index + 1))) continue;
      if (/^\s*\d+\.$/.test(p.text.slice(from, m.index + 1))) continue;   /* "2. Hyperparameter Tuning" */
      cuts.push(m.index + m[0].length);
    }
    /* a voice can stop halfway in a very long sentence: cut it at a comma */
    var all = [], at = 0;
    cuts.concat(p.text.length).forEach(function (to) {
      while (to - at > 320) { var c = p.text.slice(at + 180, to - 20).search(/[,;:]\s/); if (c < 0) break; at += 180 + c + 2; all.push(at); }
      all.push(to); at = to;
    });
    all.forEach(function (to) {
      var t = p.text.slice(from, to); if (t.trim()) out.push({ el: p.el, text: t, p: p, a: from + t.search(/\S/), b: from + t.replace(/\s+$/, "").length }); from = to;
    });
  }
  function rangeOf(u) {
    if (!u.p || !u.p.parts.length) return null;
    var r = D.createRange(), on = false;
    u.p.parts.forEach(function (q) {
      var s = Math.max(0, u.a - q.at), e = Math.min(q.n.length, u.b - q.at); if (s >= e) return;
      if (!on) { r.setStart(q.n, s); on = true; } r.setEnd(q.n, e);
    });
    return on ? r : null;
  }
  /* signs as a person would say them. No regex lookbehind: older iPhones cannot parse it */
  var GREEK = { "α": "alpha", "β": "beta", "γ": "gamma", "δ": "delta", "ε": "epsilon", "ϵ": "epsilon", "η": "eta", "θ": "theta", "λ": "lambda", "μ": "mu", "ν": "nu", "π": "pi", "ρ": "rho", "σ": "sigma", "τ": "tau", "φ": "phi", "ϕ": "phi", "χ": "chi", "ω": "omega", "Σ": "sigma", "Δ": "delta", "∇": "gradient" };
  function spoken(t) {
    return t.replace(/\$\$[^$]+\$\$/g, " ").replace(/\$([^$\n]{1,60})\$/g, function (_, x) { return x.length <= 7 && !/[=<>\\]/.test(x) ? " " + x + " " : " "; })
      .replace(/\^\s*(2|3)\b(?!\.)/g, function (_, x) { return power(x); }).replace(/\^\s*([\d.]+|[A-Za-z])/g, " to the $1 ")
      .replace(/https?:\/\/\S+/g, " link ")
      .replace(/[α-ωϵϕΣΔ∇]/g, function (c) { return GREEK[c] ? " " + GREEK[c] + " " : c; })
      .replace(/!=|≠/g, " is not equal to ").replace(/<=|≤/g, " at most ").replace(/>=|≥/g, " at least ").replace(/==?/g, " equals ").replace(/≈/g, " about ")
      .replace(/=>|->|→|⟶/g, ", ").replace(/↔/g, " and ").replace(/[×⋅]/g, " times ").replace(/−/g, " minus ").replace(/±/g, " plus or minus ").replace(/\+/g, " plus ").replace(/≪/g, " much smaller than ").replace(/≫/g, " much larger than ").replace(/∂/g, " d ").replace(/∑/g, " the sum of ").replace(/⊤/g, " transpose ").replace(/[⋯…]\s*\)/g, ")").replace(/[⋯…]/g, " to ").replace(/ℓ/g, "l ").replace(/′/g, " prime ").replace(/∣/g, " given ")
      .replace(/[⁰¹²³⁴-⁹]+/g, function (x) { return power(x.normalize("NFKC")); }).replace(/§\s*/g, "section ").replace(/⁄/g, " over ").replace(/</g, " less than ").replace(/>/g, " greater than ")
      .replace(/(^|[\s(“"'])\.(?=[A-Za-z])/g, "$1dot ").replace(/\(\)/g, " ").replace(/[{}[\]`\\|*#^↗›‹✓★⁂▶‖✕\u2061]/g, " ").replace(/_/g, " ")
      .replace(/(\d)\s*[–-]\s*(\d)/g, "$1 to $2").replace(/\s*[—–·]\s*/g, ", ").replace(/\.\.\.?/g, ". ")
      .replace(/\s+/g, " ").replace(/\s+([.,;:!?)])/g, "$1").replace(/\(\s+/g, "(").replace(/([,;:])(?:\s*,)+/g, "$1").trim();
  }

  /* ---------- recorded clips (clips.json), fetched once per page ---------- */
  var CLIPS = window.AI_CLIPS_BASE || "https://ulgrfumbwjovbjzjiems.supabase.co/storage/v1/object/public/vocabulary-assets/commonplace/ai_study/";
  var PAGE = D.getElementById("app") ? "nb=" + (new URLSearchParams(location.search).get("nb") || "") : decodeURIComponent(location.pathname.split("/AI_study/")[1] || "");
  var VOICE = "aivoice-v1", saved = {}, blobs = {};   /* saved: the clips on this device; blobs: the last few, ready to play */
  var rec = null, recDone = false, recP = null;   /* rec = { name, dir, set: {hash: 1}, bad: {hash: 1} } when this page is recorded */
  function loadClips() {
    if (recP) return recP;
    /* the copy saved by the Study offline page (book/js/offline.js): used without internet, and when the network is slow */
    var kept = !window.caches ? Promise.resolve(null) : caches.open(VOICE).then(function (c) {
      return c.match(CLIPS + "clips.json").then(function (r) { return r ? Promise.all([r.json(), c.keys()]) : null; });
    }).then(function (r) { if (!r) return null; r[1].forEach(function (q) { saved[q.url] = 1; }); return r[0]; }).catch(function () { return null; });
    var net = !window.fetch || !window.Audio ? Promise.resolve(null) : fetch(CLIPS + "clips.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    var get = kept.then(function (k) { return k ? Promise.race([net, new Promise(function (r) { setTimeout(r, 1500, null); })]).then(function (n) { return n || k; }) : net; }).then(function (m) {
      if (!m || !m.pages || !m.pages[PAGE] || !m.dir) return null;
      var set = {}; (m.clips || []).forEach(function (h) { set[h] = 1; });
      return (rec = { name: String(m.name || "Recorded voice"), dir: String(m.dir), set: set, bad: {} });
    }).catch(function () { return null; });
    return (recP = Promise.race([get, new Promise(function (r) { setTimeout(r, 4000, null); })]).then(function () { recDone = true; }));
  }
  /* FNV-1a 32-bit over the UTF-8 of the NFC, whitespace-collapsed text, as in tools/gen_audio.py */
  function fnv1a8(t) {
    var b = unescape(encodeURIComponent((t.normalize ? t.normalize("NFC") : t).split(/\s+/).filter(Boolean).join(" "))), h = 0x811c9dc5;
    for (var i = 0; i < b.length; i++) { h ^= b.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return ("0000000" + h.toString(16)).slice(-8);
  }
  function hashOf(u) { return u.hash || (u.hash = fnv1a8(spoken(u.text))); }
  function useRec(u) { var h = rec && !readPref().device && hashOf(u); return !!(h && rec.set[h] && !rec.bad[h]); }
  var audio = window.Audio ? new Audio() : null, ahead = window.Audio ? new Audio() : null, onClip = false;
  if (audio) { audio.preload = ahead.preload = "auto"; }
  function clipUrl(h) { return CLIPS + encodeURIComponent(rec.dir) + "/" + h + ".mp3"; }
  /* a saved clip, as a blob: an <audio> cannot read the cache itself (the clips are on another site) */
  function fromSaved(h) {
    if (blobs[h]) return Promise.resolve(blobs[h]);
    return caches.open(VOICE).then(function (c) { return c.match(clipUrl(h)); }).then(function (r) { return r.blob(); }).then(function (b) {
      var k = Object.keys(blobs); if (k.length > 5) k.slice(0, 3).forEach(function (x) { if (blobs[x] !== audio.src) { URL.revokeObjectURL(blobs[x]); delete blobs[x]; } });
      return (blobs[h] = blobs[h] || URL.createObjectURL(b));
    });
  }
  function hush() { synth.cancel(); if (audio) audio.pause(); onClip = false; }

  /* ---------- voices ---------- */
  var voice = null;
  function english() { return synth.getVoices().filter(function (v) { return /^en([-_]|$)/i.test(v.lang); }); }
  function score(v) { return (/natural|online|neural/i.test(v.name) ? 4 : 0) + (/google/i.test(v.name) ? 2 : 0) + (/en[-_](US|GB|IN)/i.test(v.lang) ? 1 : 0); }
  function pickVoice() {
    var vs = english(), want = readPref().voice;
    voice = vs.filter(function (v) { return v.name === want; })[0] || vs.slice().sort(function (a, b) { return score(b) - score(a); })[0] || null;
  }

  /* ---------- the player ---------- */
  var Q = [], idx = -1, playing = false, ended = false, active = false, gen = 0, startT = null, failed = 0, changed = null, bar, playB, rateB, sel, countN;
  var HL = window.Highlight && window.CSS && CSS.highlights ? new Highlight() : null;
  var IC = { prev: '<path d="M18 6v12l-9-6zM6.5 6v12"/>', next: '<path d="M6 6v12l9-6zM17.5 6v12"/>', play: '<path d="M8 5.5v13l10.5-6.5z"/>', pause: '<path d="M8.5 6v12M15.5 6v12" stroke-width="2.6"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>' };
  function svg(n) { return '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">' + IC[n] + "</svg>"; }
  function mount(sh, onchange) {
    changed = onchange;
    var css = D.createElement("style");
    css.textContent = "::highlight(ai-said){background:#cdd7fa;color:#1c2130}html[data-theme=dark]::highlight(ai-said),html[data-theme=dark] ::highlight(ai-said){background:#33457f;color:#f2f5fd}" +
      ".ai-said{background:rgba(90,120,235,.22)!important;border-radius:4px}" +
      "@media (max-width:1099px){html.ai-listening body{padding-bottom:calc(158px + env(safe-area-inset-bottom,0px))!important}html.ai-listening #cpx-toast{bottom:calc(146px + env(safe-area-inset-bottom,0px))!important}}";
    D.head.appendChild(css);
    var st = D.createElement("style");
    st.textContent = ".ls{position:absolute;left:0;right:0;bottom:100%;display:flex;align-items:center;gap:4px;padding:6px 8px;background:var(--bg);border-top:1px solid var(--line);color:var(--ink)}" +
      ".ls button{flex:none;width:44px;height:44px;border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:600}.ls .p,.ls .p:hover{background:var(--acc)!important;color:var(--bg)}" +
      ".ls select{flex:1 1 0;min-width:0;height:44px;padding:0 8px;font:inherit;font-size:16px;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:10px;text-overflow:ellipsis}" +
      ".ls select:focus-visible{outline:2px solid var(--acc);outline-offset:-2px}.ls .c{flex:none;padding:0 4px;font-size:13px;color:var(--mute);font-variant-numeric:tabular-nums}.sheet{z-index:1}" +
      "@media (max-width:359px){.ls .c{display:none}}" +
      "@media (min-width:640px) and (max-width:1099px){.ls{left:50%;right:auto;width:520px;margin-left:-260px;bottom:calc(100% + 8px);border:1px solid var(--line);border-radius:14px}}" +
      "@media (min-width:1100px){.ls{left:auto;right:calc(100% + 10px);bottom:0;width:480px;border:1px solid var(--line);border-radius:14px}}";
    sh.appendChild(st);
    bar = D.createElement("div"); bar.className = "ls"; bar.hidden = true; bar.setAttribute("role", "region"); bar.setAttribute("aria-label", "Listen");
    bar.innerHTML = '<button type="button" data-l="prev" aria-label="Previous sentence">' + svg("prev") + '</button><button type="button" class="p" data-l="play"></button>' +
      '<button type="button" data-l="next" aria-label="Next sentence">' + svg("next") + '</button><button type="button" data-l="rate"></button><select aria-label="Voice"></select><span class="c"></span>' +
      '<button type="button" data-l="close" aria-label="Stop listening">' + svg("close") + "</button>";
    sh.appendChild(bar);
    var get = function (k) { return bar.querySelector('[data-l="' + k + '"]'); };
    playB = get("play"); rateB = get("rate"); sel = bar.querySelector("select"); countN = bar.querySelector(".c");
    playB.onclick = function () {
      if (!Q.length) return;
      if (playing) { gen++; clearTimeout(startT); playing = false; paint(); hush(); } else play(ended || idx < 0 ? 0 : idx);
    };
    get("prev").onclick = function () { speakAt(idx - 1); };
    get("next").onclick = function () { speakAt(idx + 1); };
    get("close").onclick = close;
    rateB.onclick = function () { rate = RATES[(RATES.indexOf(rate) + 1) % RATES.length]; keep("rate", rate); paint(); if (onClip) audio.playbackRate = audio.defaultPlaybackRate = rate; else if (playing) speakAt(idx); };
    sel.onchange = function () {
      if (sel.value === "rec") keep("device", false);
      else { var v = english()[+sel.value]; if (!v) return; keep("voice", v.name); voice = v; if (rec) keep("device", true); }
      if (playing) speakAt(idx);
    };
    if (synth.addEventListener) synth.addEventListener("voiceschanged", fillVoices);
    paint(); loadClips();
    /* another step is opened, or the page is drawn again: what was being read is gone */
    var app = D.getElementById("app");
    if (app) new MutationObserver(function (r) { if (active && r.some(function (x) { return x.target === app || (x.type === "attributes" && x.target.classList.contains("section")); })) close(); })
      .observe(app, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
  }
  function fillVoices() {
    var vs = english(); pickVoice(); sel.textContent = "";
    function option(value, name) { var o = D.createElement("option"); o.value = value; o.textContent = name; sel.appendChild(o); }
    if (rec) option("rec", "★ " + rec.name);
    vs.forEach(function (v, i) { option(i, v.name); });
    if (!sel.options.length) option("", "No English voice");
    sel.disabled = !rec && !vs.length; if (voice) sel.value = String(vs.map(function (v) { return v.name; }).indexOf(voice.name));   /* by name: getVoices() may give new objects each time */
    if (rec && !readPref().device) sel.value = "rec";
  }
  function paint() {
    playB.innerHTML = svg(playing ? "pause" : "play"); playB.setAttribute("aria-label", playing ? "Pause" : "Play");
    rateB.textContent = rate + "×"; rateB.setAttribute("aria-label", "Speed " + rate);
  }
  function mark() {
    D.querySelectorAll(".ai-said").forEach(function (e) { e.classList.remove("ai-said"); if (!e.className) e.removeAttribute("class"); });
    if (HL) HL.clear();
    var u = Q[idx]; if (!u) { countN.textContent = ""; return; }
    countN.textContent = (idx + 1) + "/" + Q.length;
    var g = rangeOf(u), r = (g || u.el).getBoundingClientRect();
    if (HL && g) { HL.add(g); CSS.highlights.set("ai-said", HL); } else u.el.classList.add("ai-said");
    var narrow = innerWidth < 1100, top = narrow ? bar.getBoundingClientRect().top : innerHeight;
    if (r.top < 130 || r.bottom > top - 12) {
      var y = Math.max(0, r.top + scrollY - innerHeight / 3);
      if (Math.abs(y - scrollY) > 8 && !(y === 0 && r.top >= 0 && scrollY === 0)) scrollTo({ top: y, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    }
  }
  function speakAt(i) {
    clearTimeout(startT); var g = ++gen; hush();
    if (!Q.length || !Q[0].el.isConnected) { close(); return; }
    if (i >= Q.length) { playing = false; ended = true; paint(); countN.textContent = "end"; return; }
    ended = false; idx = Math.max(0, i); mark();
    if (!playing) return;
    if (useRec(Q[idx])) { playClip(g, hashOf(Q[idx])); return; }
    /* Chrome drops a speak() made in the same tick as cancel(); a short gap avoids it */
    startT = setTimeout(function () {
      if (g !== gen) return;
      if (!voice) pickVoice();
      var u = new SpeechSynthesisUtterance(spoken(Q[idx].text));
      u.rate = rate; if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = "en-US";
      u.onend = function () { failed = 0; if (g === gen && playing) speakAt(idx + 1); };
      u.onerror = function (e) {
        if (g !== gen || !playing || e.error === "interrupted" || e.error === "canceled") return;
        if (e.error === "not-allowed") { playing = false; paint(); return; }   /* needs a tap: play goes on from here */
        /* a voice that fails three times in a row is not there: stop, rather than race through the page in silence */
        if (++failed >= 3) { failed = 0; playing = false; paint(); countN.textContent = "No voice"; return; }
        speakAt(idx + 1);
      };
      synth.resume(); synth.speak(u);
    }, 60);
  }
  function playClip(g, h) {
    onClip = true;
    if (!saved[clipUrl(h)] || blobs[h]) { startClip(g, h, blobs[h] || clipUrl(h)); return; }
    fromSaved(h).catch(function () { return clipUrl(h); }).then(function (u) { if (g === gen && playing) startClip(g, h, u); });
  }
  function startClip(g, h, url) {
    audio.src = url;
    audio.playbackRate = audio.defaultPlaybackRate = rate;
    audio.onended = function () { if (g === gen && playing) speakAt(idx + 1); };
    audio.onerror = function () { if (g !== gen) return; rec.bad[h] = 1; speakAt(idx); };   /* this sentence in the device's voice */
    var p = audio.play();
    if (p && p.catch) p.catch(function (e) {
      if (g !== gen) return;
      if (e && e.name === "NotAllowedError") { playing = false; onClip = false; paint(); return; }   /* needs a tap: play goes on */
      if (!e || e.name !== "AbortError") { rec.bad[h] = 1; speakAt(idx); }
    });
    if (Q[idx + 1] && useRec(Q[idx + 1])) { var n = hashOf(Q[idx + 1]); if (saved[clipUrl(n)]) fromSaved(n).catch(function () {}); else ahead.src = clipUrl(n); }
  }
  function play(i) { playing = true; failed = 0; paint(); speakAt(i); }
  function startIndex() {   /* the first sentence on screen, so it starts where you are reading */
    for (var i = 0; i < Q.length; i++) { var g = rangeOf(Q[i]), r = (g || Q[i].el).getBoundingClientRect(); if (r.height && r.top >= (scrollY < 40 ? 0 : 60)) return i; }
    return 0;
  }
  function open() {
    if (active || !bar) return;
    var S = window.CPAutoScroll; if (S && S.state !== "off") S.stop("quiet");   /* both move the page: one at a time */
    Q = buildQueue(); fillVoices(); active = true; bar.hidden = false; root.classList.add("ai-listening"); if (changed) changed(true);
    if (!Q.length) { countN.textContent = "No text here"; return; }
    if (recDone) { play(startIndex()); return; }
    /* clips.json normally arrived with the page; if not, wait for it (at most 4 s) */
    var mine = ++gen; countN.textContent = "…";
    loadClips().then(function () { if (active && mine === gen) { fillVoices(); play(startIndex()); } });
  }
  function close() {
    if (!active) return;
    gen++; clearTimeout(startT); playing = active = ended = false; hush();
    bar.hidden = true; root.classList.remove("ai-listening"); idx = -1; mark(); Q = []; paint(); if (changed) changed(false);
  }
  /* while listening, tap a sentence to read on from there */
  D.addEventListener("click", function (e) {
    if (!active || !e.target.closest || e.target.closest("a,button,input,textarea,select,label,summary,#ai-bar,.CodeMirror")) return;
    var s = getSelection(); if (s && !s.isCollapsed) return;
    for (var i = 0; i < Q.length; i++) {
      if (!Q[i].el.contains(e.target)) continue;
      var g = rangeOf(Q[i]), rs = g ? g.getClientRects() : Q[i].el.getClientRects();
      for (var k = 0; k < rs.length; k++) if (e.clientX >= rs[k].left - 3 && e.clientX <= rs[k].right + 3 && e.clientY >= rs[k].top - 3 && e.clientY <= rs[k].bottom + 3) { play(i); return; }
    }
  });
  addEventListener("pagehide", close);
  window.AIListen = { mount: mount, toggle: function () { if (active) close(); else open(); }, close: close, active: function () { return active; },
    queue: function () { return buildQueue().map(function (u) { return spoken(u.text); }); }, recorded: function () { return rec ? rec.name : null; } };
})();
