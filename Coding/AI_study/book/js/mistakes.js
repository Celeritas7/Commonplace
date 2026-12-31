/* mistakes.js — the Mistakes tab of the home page: the list, and going through it one at a time.
   home.js calls AIMistakes(H) once with its helpers and then uses items(), html(), leave() and click().
   What is kept, and where: bank.js. */
window.AIMistakes = function (H) {
  "use strict";
  var B = window.AIBank, esc = H.esc, KIND = { q: ["question", "Questions"], x: ["exercise", "Exercises"], c: ["card", "Cards"] };
  var run = null;   /* going through: {list, at, picked, shown, fixed, kept} */

  function noteById(id) { var hit = null; H.NOTES.forEach(function (g) { g.items.forEach(function (n) { if (n[0] === id) hit = n; }); }); return hit; }
  function noteName(n) { return n[2].replace(/^\d+ · /, ""); }

  /* oldest first inside each kind; questions and exercises need study-data.js */
  function items() {
    var b = B.load(), out = [];
    if (window.AI_STUDY) {
      H.CH.forEach(function (c) {
        H.qsOf(c).forEach(function (q) {
          var id = c.id + "|" + q.key;
          if (q.st === "wrong" || (!q.st && b.q[id])) out.push({ kind: "q", id: id, t: q.q, from: c.title, c: c, sec: q.sec, key: q.key, r: q.r, at: (b.q[id] || {}).at || 0 });
        });
      });
      Object.keys(b.x).forEach(function (id) {
        var p = id.split("|"), c = H.byId(p[0]), k = (p[1] || "").split("."), s = c && ((window.AI_STUDY[c.id] || {}).sections || {})[k[0]], e = s && [].concat(s.exercise || [])[+k[1]];
        if (e) out.push({ kind: "x", id: id, t: e.title || "Your turn", from: c.title, c: c, sec: +k[0], n: +k[1], e: e, msg: b.x[id].msg, at: b.x[id].at });
      });
    }
    Object.keys(b.c).forEach(function (id) {
      var n = noteById(id.split("|")[0]);
      if (n) out.push({ kind: "c", id: id, t: b.c[id].q, from: noteName(n), n: n, at: b.c[id].at });
    });
    var o = { q: 0, x: 1, c: 2 };
    return out.sort(function (a, z) { return o[a.kind] - o[z.kind] || a.at - z.at; });
  }
  function words(list) {
    var p = ["q", "x", "c"].map(function (k) { var n = list.filter(function (i) { return i.kind === k; }).length; return n ? H.count(n, KIND[k][0]) : ""; }).filter(Boolean);
    return p.length > 1 ? p.slice(0, -1).join(", ") + " and " + p[p.length - 1] : p[0] || "";
  }

  /* ------------------------------------------------------------- the list */
  function html() {
    if (run) return step();
    var l = items(), f = B.load().fixed;
    if (!l.length) return '<section class="sec"><h2>Mistake Bank</h2><div class="card none mb0"><p class="t">Nothing to fix</p><p class="dim">' +
      "A question you miss, an exercise that fails its check or a card you didn’t know waits here until you get it right.</p>" + (f ? '<p class="ok">' + f + " fixed so far</p>" : "") + '<a class="btn" href="#practice">Go to Practice</a></div></section>';
    return '<section class="sec"><h2>Mistake Bank</h2><p class="dim">Each one stays until you get it right.</p>' +
      '<div class="mbtop"><div class="card mbn"><b class="t">' + l.length + "</b><span>to fix</span></div>" + '<div class="card mbn"><b class="t">' + f + "</b><span>fixed so far</span></div></div>" +
      '<button type="button" class="btn go1 mbgo" data-mb="start">' + (l.length === 1 ? "Try it again" : "Go through all " + l.length) + "</button></section>" +
      ["q", "x", "c"].map(function (k) {
        var g = l.filter(function (i) { return i.kind === k; }); if (!g.length) return "";
        return '<section class="sec"><h2>' + KIND[k][1] + '</h2><div class="card"><ul class="list">' + g.map(function (i) {
          return '<li class="row"><button type="button" class="main" data-mb="open" data-id="' + esc(k + ":" + i.id) + '"><span class="w">' + esc(i.t) + '<span class="s">' + esc(i.from) + (i.msg ? ". " + esc(i.msg) : "") + "</span></span>" + H.GO + "</button></li>";
        }).join("") + "</ul></div></section>";
      }).join("");
  }

  /* ------------------------------------------------------- one at a time */
  function step() {
    var it = run.list[run.at], n = run.list.length, last = run.at + 1 >= n;
    if (!it) {
      var left = items().length;
      return '<section class="sec mbx"><div class="card none mb0"><h2 class="t" tabindex="-1">' + (run.fixed ? run.fixed + " fixed" : "That’s all of them") + '</h2><p class="dim">' +
        (left ? H.count(left, "mistake") + " still in the bank. " + (left === 1 ? "It waits" : "They wait") + " here for next time." : "The bank is empty.") + '</p><button type="button" class="btn go1" data-mb="list">' + (left ? "Back to the list" : "Done") + "</button></div></section>";
    }
    var head = '<div class="mbhead"><button type="button" class="btn" data-mb="list">Back to the list</button><span class="mono dim">' + (run.at + 1) + " of " + n + "</span></div>";
    var src = '<p class="mono dim">' + (it.kind === "q" ? "Question" : it.kind === "x" ? "Exercise" : "Card") + ", " + esc(it.from) + "</p>";
    var next = '<button type="button" class="btn go1" data-mb="next">' + (last ? "Finish" : "Next") + "</button>", body = "";
    if (it.kind === "q") {
      var done = run.picked != null, ok = run.picked === it.r.answer;
      body = '<div class="mbopts">' + it.r.options.map(function (o, k) {
        return '<button type="button" class="btn' + (done && k === it.r.answer ? " is-ans" : done && k === run.picked ? " is-pick" : "") + '" data-mb="pick" data-k="' + k + '"' + (done ? " disabled" : "") + '><i class="mono">' + "ABCDEFGH"[k] + "</i><span>" + esc(o) + "</span></button>";
      }).join("") + "</div>" + (done ? '<div class="mbwhy" role="status"><p class="' + (ok ? "ok" : "bad") + '">' + (ok ? "Right. It has left the bank." : "Not yet. It stays in the bank for next time.") + "</p><p>" + esc(it.r.why || "") + "</p></div>" + next : "");
    } else if (it.kind === "x") {
      body = (it.e.prompt ? "<p>" + esc(it.e.prompt) + "</p>" : "") + (it.msg ? '<div class="mbwhy"><p class="bad">Last time</p><p>' + esc(it.msg) + "</p></div>" : "") +
        '<a class="btn go1" href="' + esc(H.url(it.c, it.sec) + "&ex=" + it.n) + '">Open it with your code</a><button type="button" class="btn" data-mb="next">' + (last ? "Skip and finish" : "Skip for now") + "</button>";
    } else {
      body = !run.shown ? '<button type="button" class="btn go1" data-mb="show">Show the answer</button>'
        : '<div class="mbwhy" id="mbans" role="status">' + (run.shown === "wait" ? "<p>Loading the card…</p>" : run.shown === "off" ? "<p>This note isn’t saved for offline use yet. Open it once while online.</p>" : run.shown) + "</div>" +
          (run.shown === "wait" ? "" : run.shown === "off" ? next : '<div class="btns"><button type="button" class="btn" data-mb="no">Didn’t know</button><button type="button" class="btn go1b" data-mb="yes">Knew it</button></div>');
    }
    return '<section class="sec mbx">' + head + '<div class="card mbq">' + src + '<h2 class="t" tabindex="-1">' + esc(it.t) + "</h2>" + body +
      (it.kind === "x" ? "" : '<a class="mblink" href="' + esc(it.kind === "q" ? H.url(it.c, it.sec) : "notes/" + it.n[1]) + '">' + (it.kind === "q" ? "Read the section again" : "Read the note again") + "</a>") + "</div></section>";
  }

  /* the answer is read from the note itself, so it is always the note's current text */
  var pages = {};
  function answer(it) {
    var u = "notes/" + it.n[1];
    pages[u] = pages[u] || fetch(u).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { return new DOMParser().parseFromString(t, "text/html"); });
    pages[u].catch(function () { delete pages[u]; });
    return pages[u].then(function (d) {
      var hit = [].filter.call(d.querySelectorAll(".cards .card"), function (c) { var q = c.querySelector(".face.q"); return q && B.cardId(it.n[0], q.textContent) === it.id; })[0];
      if (!hit) { B.drop("c", it.id); return "<p>This card is no longer in the note, so it has left the bank.</p>"; }
      return "<p>" + hit.querySelector(".face.a").innerHTML + "</p>";
    });
  }
  function maths(el) {
    if (!el || !/\$[^$]+\$/.test(el.textContent)) return;
    if (window.MathJax && MathJax.typesetPromise) return MathJax.typesetPromise([el]);
    window.MathJax = { tex: { inlineMath: [["$", "$"]] }, startup: { typeset: false, pageReady: function () { return MathJax.startup.defaultPageReady().then(function () { var a = document.getElementById("mbans"); if (a) return MathJax.typesetPromise([a]); }); } } };
    var s = document.createElement("script"); s.src = "../../_lib/mathjax/tex-mml-chtml.js"; document.head.appendChild(s);
  }

  function go(at) { run.at = at; run.picked = null; run.shown = ""; H.draw(true); }
  function click(b) {
    var a = b.dataset.mb, it = run && run.list[run.at];
    if (a === "start" || a === "open") {
      var l = items();
      if (a === "open") l = l.filter(function (i) { return i.kind + ":" + i.id === b.dataset.id; });
      run = { list: l, fixed: 0 }; go(0);
    } else if (a === "list") { run = null; H.draw(true); }
    else if (a === "next") { if (run.list.length === 1) { run = null; H.draw(true); } else go(run.at + 1); }
    else if (a === "pick") {
      var k = +b.dataset.k; run.picked = k; H.answer(it.c, it.key, k);
      if (k === it.r.answer) { B.fix("q", it.id, true); run.fixed++; } else B.add("q", it.id);
      H.draw(false, "[data-mb=next]");
    } else if (a === "show") {
      run.shown = "wait"; H.draw();
      var mine = run, at = run.at;
      answer(it).then(function (h) { return h; }, function () { return "off"; }).then(function (h) {
        if (run !== mine || run.at !== at) return;
        run.shown = h; H.draw(false, "[data-mb=yes]"); maths(document.getElementById("mbans"));
      });
    } else if (a === "yes" || a === "no") {
      if (a === "yes" && B.fix("c", it.id)) run.fixed++;
      if (run.list.length === 1) { run = null; H.draw(true); } else go(run.at + 1);
    }
  }
  return { items: items, words: words, html: html, click: click, leave: function () { run = null; }, on: function () { return !!run; } };
};
