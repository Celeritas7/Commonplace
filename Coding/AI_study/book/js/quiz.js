/* quiz.js — gives the shared quiz (_lib/quiz) clean questions for this section.
 *
 * Left alone, the shared quiz makes its questions from whatever the page shows: in a chapter that is one section, with its
 * links, headings and printed results. Here the page hands it a list instead, made from
 *   - chapters: all recall questions of the chapter (data/study-data.js) and the names used in all of its code
 *   - notes:    the "Test yourself" cards and the names used in the note's code
 *   - maps:     which idea belongs to which part of the map
 * Meanings of names are in data/quiz-names.js. The list is always the same for the same page: the shared quiz remembers
 * each answer by the question's text, and asks missed and new questions first.
 *
 * Load after the page's own content and before _lib/progress-backup.js. Chapters call AIQuiz.chapter(…) themselves.
 */
(function () {
  "use strict";
  if (window.AIQuiz) return;
  var ENOUGH = 5;   /* with fewer questions than this, the page is used as well */
  window.CP_QUIZ_BANK = window.CP_QUIZ_BANK || [];   /* set early: no search for a quiz file that is not there */

  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  function num(s) { var h = 0x811c9dc5; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h; }
  /* a fixed order that looks random; `salt` gives another one */
  function mix(list, salt, key) { return list.slice().sort(function (a, b) { return num(salt + key(a)) - num(salt + key(b)) || (key(a) < key(b) ? -1 : 1); }); }

  var NAMES = null;
  function names() {
    if (!NAMES) NAMES = String(window.AI_QUIZ_NAMES || "").trim().split("\n").map(function (l) {
      var m = /^([fpn]) (\S+) (.+)$/.exec(l); return m && { k: m[1] === "f" ? "f" : "p", num: m[1] === "n", n: m[2], d: m[3] };
    }).filter(Boolean);
    return NAMES;
  }
  /* the same length, with text in quotes and comments blanked out */
  function bare(code) { return code.replace(/"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|#[^\n]*/g, function (m) { return m.replace(/[^\n]/g, " "); }); }
  function at(x, text) { var m = new RegExp("(^|[^\\w])(" + x.n + ")" + (x.k === "p" ? "\\s*=(?!=)" : "\\s*\\("), "m").exec(text); return m ? m.index + m[1].length : -1; }

  function inCall(text, p) { for (var d = 0, i = p - 1; i >= 0 && p - i < 1500; i--) { if (text[i] === ")") d++; else if (text[i] === "(" && --d < 0) return true; } return false; }

  /* questions about the names in these pieces of code */
  function fromCode(codes) {
    var found = [];
    names().forEach(function (x) {
      for (var i = 0; i < codes.length; i++) {
        var b = bare(codes[i]), p = at(x, b); if (p < 0) continue;
        if (x.k === "p" && !inCall(b, p)) continue;   /* a setting, not a variable */
        if (x.num && /^\s*=\s*['"]/.test(codes[i].slice(p + x.n.length))) continue;
        /* the line with the name, and a line before and after when they do not give it away */
        var L = codes[i].split("\n"), n = codes[i].slice(0, p).split("\n").length - 1, start = codes[i].lastIndexOf("\n", p - 1) + 1;
        var line = L[n], word = new RegExp("(^|[^\\w])" + x.n + "($|[^\\w])"), rest = line.slice(0, p - start) + " " + line.slice(p - start + x.n.length);
        if (line.length > 150 || word.test(rest)) continue;
        function near(k) { var s = L[k]; return s && s.trim() && s.length <= 110 && !word.test(s) ? s : ""; }
        found.push({ x: x, code: [near(n - 1), line.slice(0, p - start) + "{{1}}" + line.slice(p - start + x.n.length), near(n + 1)].filter(Boolean).join("\n") });
        break;
      }
    });
    found = mix(found, "", function (f) { return f.x.n; });
    /* match gets its own names, so that one question does not answer another */
    var m = Math.min(16, Math.floor(found.length / 3)); m -= m % 4;
    var out = [], forMatch = found.slice(0, m), rest = found.slice(m);
    for (var i = 0; i < m; i += 4) out.push({ type: "match", ask: "Match each name to what it does", pairs: forMatch.slice(i, i + 4).map(function (f) { return [f.x.n, f.x.d]; }), codeLeft: true });
    rest.forEach(function (f, i) {
      var x = f.x, near = found.map(function (o) { return o.x; }), why = "<b>" + esc(x.n) + "</b>: " + esc(x.d);
      var others = mix(near.filter(function (o) { return o.k === x.k && o !== x; }), x.n, function (o) { return o.n; });
      if (others.length < 3) others = others.concat(mix(names().filter(function (o) { return o.k === x.k && o !== x && others.indexOf(o) < 0; }), x.n, function (o) { return o.n; }));
      others = others.slice(0, 3);
      if (i % 2) out.push({ type: "mcq", ask: (x.k === "p" ? "Which setting does this?" : "Which one does this?"), quote: x.d.charAt(0).toUpperCase() + x.d.slice(1), options: [x.n].concat(others.map(function (o) { return o.n; })), answer: 0, html: false, why: why });
      else out.push({ type: "mcq", ask: "What does <code>" + esc(x.n) + "</code> do?", options: [x.d].concat(others.map(function (o) { return o.d; })), answer: 0, html: false, why: why });
      out.push({ type: "fill", ask: "Type the missing name: " + esc(x.d) + ".", code: f.code, blanks: [x.n], why: why });
    });
    return out;
  }

  /* the "Test yourself" cards: the right answer among the answers to other cards */
  function fromCards() {
    var all = [].map.call(document.querySelectorAll(".cards .card"), function (c) {
      var q = c.querySelector(".face.q"), a = c.querySelector(".face.a"); if (!q || !a) return null;
      function t(e) { return e.textContent.replace(/\s+/g, " ").trim(); }
      if (c.querySelector("mjx-container,.MathJax") || /\$|\\\(/.test(t(q) + t(a))) return null;   /* formulas do not survive as plain text */
      return { q: t(q), a: t(a) };
    }).filter(function (c) { return c && c.q && c.a; });
    if (all.length < 3) return [];
    return all.map(function (c) {
      var o = mix(all.filter(function (x) { return x !== c; }), c.q, function (x) { return x.q; }).slice(0, 3);
      return { type: "mcq", ask: esc(c.q), options: [c.a].concat(o.map(function (x) { return x.a; })), answer: 0, html: false };
    });
  }

  /* a map: ideas at the ends, and the part (first level) each one hangs from */
  function fromMap(src) {
    var name = {}, up = {}, kids = {}, top = null, m, re = /(\w+)\s*(?:-->\s*(\w+)\s*)?(?:\(\[|\[)"([^"]+)"/g;
    while ((m = re.exec(src))) { if (m[2]) { name[m[2]] = m[3]; up[m[2]] = m[1]; (kids[m[1]] = kids[m[1]] || []).push(m[2]); } else { name[m[1]] = m[3]; if (!top) top = m[1]; } }
    function plain(s) { return s.replace(/<br\s*\/?>/gi, " ").replace(/^\d+\s*·\s*/, "").trim(); }
    var parts = (kids[top] || []).filter(function (k) { return kids[k]; }), ends = [];
    Object.keys(up).forEach(function (k) { if (kids[k]) return; var p = k; while (up[p] && up[p] !== top) p = up[p]; if (p !== k) ends.push({ t: plain(name[k]), p: p }); });
    var out = [];
    if (parts.length < 4) return out;
    ends.forEach(function (e) {
      var o = mix(parts.filter(function (p) { return p !== e.p; }), e.t, String).slice(0, 3);
      out.push({ type: "mcq", ask: "Which part of the map does this belong to?", quote: e.t, options: [plain(name[e.p])].concat(o.map(function (p) { return plain(name[p]); })), answer: 0, html: false });
    });
    /* one idea from each of four parts */
    var left = mix(ends, "m", function (e) { return e.t; });
    for (;;) {
      var used = {}, take = left.filter(function (e) { if (used[e.p] || Object.keys(used).length >= 4) return false; used[e.p] = 1; return true; });
      if (take.length < 4) break;
      left = left.filter(function (e) { return take.indexOf(e) < 0; });
      out.push({ type: "match", ask: "Match each idea to its part of the map", pairs: take.map(function (e) { return [e.t, plain(name[e.p])]; }) });
    }
    return out;
  }

  function set(list) { window.CP_QUIZ_BANK = list; }

  /* The shared quiz adds questions of its own from the visible page when a kind runs short. It leaves out what is marked
     aria-hidden, so mark the page for the moment the quiz is being put together (it is one click, start to end). */
  function quiet(run) {
    var list = window.CP_QUIZ_BANK.length >= ENOUGH ? [].filter.call(document.body.children, function (e) { return e.id !== "cpq-root" && !e.hasAttribute("aria-hidden"); }) : [];
    list.forEach(function (e) { e.setAttribute("aria-hidden", "true"); });
    function undo() { list.forEach(function (e) { e.removeAttribute("aria-hidden"); }); list = []; }
    if (!run) return undo;
    try { return run(); } finally { undo(); }
  }
  var undo = null;
  addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("#cpq-root button"); if (!b || !/^(start|again)$/.test(b.dataset.a || "")) return;
    undo = quiet(); setTimeout(function () { if (undo) undo(); undo = null; }, 0);
  }, true);
  addEventListener("click", function () { if (undo) undo(); undo = null; });

  window.AIQuiz = {
    quiet: quiet,
    /* a chapter: every section, open or not. codes = the source of its code cells */
    chapter: function (ch, codes, study) {
      var list = [];
      Object.keys(study || {}).forEach(function (i) {
        [].concat(study[i].recall || []).forEach(function (r) { list.push({ type: "mcq", ask: esc(r.q), options: r.options, answer: r.answer, html: false, why: esc(r.why || "") }); });
      });
      window.CP_QUIZ_SCOPE = ch.id; window.CP_QUIZ_TITLE = ch.title;
      window.CP_QUIZ_BANK_PATH = "Coding/AI_study/book/quiz/" + ch.id + ".js";   /* each chapter keeps its own answers */
      set(list.concat(fromCode(codes)));
    }
  };

  if (typeof SRC === "string" && document.querySelector(".diagram")) set(fromMap(SRC));
  else if (document.querySelector(".cards .card, .nrun")) {
    set(fromCards().concat(fromCode([].map.call(document.querySelectorAll('script[type="text/x-python"]'), function (s) { return s.textContent; }))));
  }
})();
