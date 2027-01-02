/* home.js — the section's home page (index.html).
 *
 *   #learn     Today card, search, the 18 chapters in three folders, the book
 *   #notes     the study notes in folders, the book
 *   #mistakes  the Mistake Bank (mistakes.js): questions missed, exercises failed, cards not known
 *   #practice  chapters marked "read again", questions by chapter, demos, Python tools
 *   #/chapter/<id>   about one chapter: what it covers, notes to read with it, Done / Read again
 *
 * Everything shown is read from what the pages already save on this device; nothing is made up,
 * and a row with no data behind it is left out. Read here:
 *   aistudy.progress.v1          {chapter id: "done" | "revisit"}   (written here too)
 *   aistudy.reader.<notebook>    {sec, n, name, at, ran, recall}    (book/js/reader.js)
 *   reviewed-<note>              date                               (each study note)
 *   aistudy.note.<note>          {at, s, h, u, f, p}                   (where you stopped in a note, _sections.js)
 *   geron-reader (IndexedDB)     pos:<book> -> PDF page             (notes/geron/reader.html)
 * Written only here: aistudy.home.open.v1, which folders are open.
 */
(function () {
  "use strict";
  var CH = window.AI_CHAPTERS, GROUPS = window.AI_GROUPS, ACC = window.AI_ACCENTS || {}, FOR = window.AI_NOTES_FOR || {};
  var NOTES = window.AI_NOTES, DEMOS = window.AI_DEMOS;
  var PROG = "aistudy.progress.v1", OPEN = "aistudy.home.open.v1";
  var LOOK = {   /* folder names as shown; the group names themselves are data */
    "Foundations": { id: "g1", name: "Foundations", sub: "NumPy, pandas and plotting", c: "var(--cyan)" },
    "Core models & workflow": { id: "g2", name: "Core models", sub: "Regression, trees and evaluation", c: "var(--violet)" },
    "Advanced topics": { id: "g3", name: "Advanced topics", sub: "Clustering, SVMs and ensembles", c: "var(--magenta)" }
  };
  var NCOL = { maths: "var(--cyan)", ml: "var(--blue)", nn: "var(--magenta)", maps: "var(--warm)" };
  var root = document.getElementById("root"), wide = window.matchMedia("(min-width:1000px)");

  /* ---------------------------------------------------------------- saved */
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function json(k) { try { var v = JSON.parse(get(k)); return v && typeof v === "object" ? v : {}; } catch (e) { return {}; } }
  function put(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function url(c, sec) { return "./book/reader.html?nb=" + encodeURIComponent(c.file) + (sec == null ? "" : "&sec=" + sec); }
  function reviewed(id) { return get("reviewed-" + id); }
  function count(n, one, many) { return n + " " + (n === 1 ? one : many || one + "s"); }
  function byId(id) { return CH.filter(function (c) { return c.id === id; })[0]; }
  function place(id) { var r = json("aistudy.note." + id); return r.at && r.p < 97 ? r : null; }
  /* the unfinished note opened last */
  function noteOn() {
    var hit = null;
    NOTES.forEach(function (g) { g.items.forEach(function (n) { var r = place(n[0]); if (r && (!hit || r.at > hit.r.at)) hit = { n: n, r: r }; }); });
    return hit;
  }

  /* the note behind a path such as notes/math/vectors.html, for its "reviewed" date */
  function noteOf(path) {
    var hit = null;
    NOTES.forEach(function (g) { g.items.forEach(function (n) { if ("notes/" + n[1] === path) hit = n; }); });
    return hit;
  }

  var prog, reads;   /* chapter marks; chapter id -> the reader's record */
  function load() {
    prog = json(PROG); reads = {};
    CH.forEach(function (c) { reads[c.id] = json("aistudy.reader." + c.file); });
  }
  function started(c) { var r = reads[c.id]; return !!(r.at || r.sec > 0 || (r.ran || []).length || Object.keys(r.recall || {}).length); }
  function doneIn(list) { return list.filter(function (c) { return prog[c.id] === "done"; }).length; }

  /* the chapter to go on with: the one opened last; else the first one started; else the first not done */
  function current() {
    var left = CH.filter(function (c) { return prog[c.id] !== "done"; });
    var open = left.filter(started).sort(function (a, b) { return (reads[b.id].at || 0) - (reads[a.id].at || 0); });
    return open[0] ? { c: open[0], on: true } : left[0] ? { c: left[0], on: false } : null;
  }
  /* "Section 5 of 8" once the reader has saved how many there are; "Section 5" for older records */
  function where(r) {
    if (r.n > 1 && r.sec >= r.n) return "Finish the chapter";
    if (r.n === 1) return "";
    return "Section " + ((r.sec || 0) + 1) + (r.n ? " of " + r.n : "");
  }

  /* questions live in study-data.js (86 KB): loaded only when something needs them */
  var qWait = null;
  function questions(fn) {
    if (window.AI_STUDY) return fn();
    if (qWait) return qWait.push(fn);
    qWait = [fn];
    var s = document.createElement("script"); s.src = "book/data/study-data.js";
    s.onload = function () { var q = qWait; qWait = null; q.forEach(function (f) { f(); }); };
    s.onerror = function () { qWait = null; };
    document.head.appendChild(s);
  }
  function qsOf(c) {   /* same keys as reader.js: "<section>", then "<section>.1", … */
    var out = [], S = ((window.AI_STUDY || {})[c.id] || {}).sections || {}, ans = reads[c.id].recall || {};
    Object.keys(S).forEach(function (i) {
      [].concat(S[i].recall || []).forEach(function (r, k) {
        var a = ans[k ? i + "." + k : String(i)];
        out.push({ sec: +i, key: k ? i + "." + k : String(i), r: r, q: r.q, st: a === undefined ? "" : a === r.answer ? "right" : "wrong" });
      });
    });
    return out;
  }
  function anyAnswer() {
    var b = window.AIBank.load();
    return Object.keys(b.q).length + Object.keys(b.x).length > 0 || CH.some(function (c) { return Object.keys(reads[c.id].recall || {}).length; });
  }
  /* an answer given here is the chapter's answer too: same record, same key */
  function answer(c, key, opt) {
    var k = "aistudy.reader." + c.file, r = json(k); r.recall = r.recall || {}; r.recall[key] = opt; put(k, r); load();
  }

  /* the book reader's last page. Never create its database here: its stores would be missing. */
  var bookPage = 0;
  function readBook(fn) {
    try {
      var r = indexedDB.open("geron-reader");
      r.onupgradeneeded = function (e) { e.target.transaction.abort(); };
      r.onerror = function (e) { e.preventDefault(); };
      r.onsuccess = function () {
        var d = r.result;
        if (!d.objectStoreNames.contains("kv")) return d.close();
        d.transaction("kv").objectStore("kv").openCursor().onsuccess = function (e) {
          var c = e.target.result;
          if (!c) return d.close();
          if (String(c.key).indexOf("pos:") === 0 && +c.value > 0) { d.close(); if (bookPage !== +c.value) { bookPage = +c.value; fn(); } return; }
          c.continue();
        };
      };
    } catch (e) {}
  }

  /* --------------------------------------------------------------- pieces */
  var GO = '<svg class="go" viewBox="0 0 20 20" aria-hidden="true"><path d="M7.5 4.5 13 10l-5.5 5.5"/></svg>';
  var INFO = '<svg class="go" viewBox="0 0 20 20" aria-hidden="true" style="stroke:currentColor"><circle cx="10" cy="10" r="7.5"/><path d="M10 9.2v4.3M10 6.4v.1"/></svg>';
  function bar(v, ok) { return '<span class="bar' + (ok ? " ok" : "") + '" aria-hidden="true"><i style="width:' + Math.round(v * 100) + '%"></i></span>'; }

  function tRow(o) {
    return '<a href="' + esc(o.href) + '"' + (o.lead ? ' class="lead"' : "") + '><span class="x"><span class="k mono">' + o.k + '</span><span class="t">' + esc(o.t) + "</span>" +
      (o.m ? '<span class="m">' + esc(o.m) + "</span>" : "") + (o.v != null ? bar(o.v) : "") + "</span>" + GO + "</a>";
  }
  function today() {
    var rows = [], cur = current(), nt = noteOn(), noteRowT = nt && {
      href: "notes/" + nt.n[1], k: "Continue the note", t: nt.n[2].replace(/^\d+ · /, ""), m: String(nt.r.h || "").replace(/^\d+\s*·\s*/, "") + (nt.r.u ? ", " + nt.r.u : ""), v: Math.min(1, nt.r.p / 100)
    }, noteFirst = nt && !(cur && cur.on && (reads[cur.c.id].at || 0) > nt.r.at);
    if (noteFirst) { noteRowT.lead = 1; rows.push(tRow(noteRowT)); }
    if (cur) {
      var c = cur.c, r = reads[c.id], w = cur.on ? where(r) : "";
      rows.push(tRow({
        lead: noteFirst ? 0 : 1, href: url(c), k: cur.on ? (nt ? "Continue the chapter" : "Continue") : doneIn(CH) ? "Next chapter" : "Start here", t: c.title,
        m: cur.on ? (w ? w + (r.name && r.sec < r.n ? ", " + r.name : "") : c.tag) : c.tag + ", about " + c.time + " minutes",
        v: cur.on && r.n > 1 ? Math.min(1, ((r.sec || 0) + (r.sec >= r.n ? 0 : 1)) / r.n) : null
      }));
      if (nt && !noteFirst) rows.push(tRow(noteRowT));
      var list = FOR[c.id] || [], pick = null;
      list.forEach(function (l) { var n = noteOf(l[0]); if (!pick && !(n && reviewed(n[0]))) pick = l; });
      if (pick && !(nt && pick[0] === "notes/" + nt.n[1])) rows.push(tRow({ href: pick[0], k: "Read alongside", t: pick[1].replace(/^Géron ch \d+ — /, ""), m: (/^Géron ch (\d+)/.test(pick[1]) ? "Géron chapter " + RegExp.$1 + ": " : "") + pick[2].replace(/ \(§.*\)$/, "").replace(/^[a-z]/, function (x) { return /^Géron/.test(pick[1]) ? x : x.toUpperCase(); }) }));
    }
    var miss = bank.items();
    if (miss.length) rows.push(tRow({ href: "#mistakes", k: "Mistake Bank", t: miss.length + " to fix", m: bank.words(miss) }));
    var re = CH.filter(function (c) { return prog[c.id] === "revisit" && !(cur && cur.c === c); });
    if (re.length) rows.push(tRow({ href: re.length === 1 ? url(re[0]) : "#practice", k: "Read again", t: re.length === 1 ? re[0].title : count(re.length, "chapter") + " to read again", m: re.length === 1 ? "You marked this chapter to read again" : re.map(function (c) { return c.title; }).join(", ") }));
    if (bookPage) rows.push(tRow({ href: "notes/geron/reader.html#p=" + bookPage, k: "The book", t: "Géron, Hands-On Machine Learning", m: "PDF page " + bookPage }));
    if (!rows.length) return "";
    return '<section class="sec"><h2>Today</h2><div class="card today' + (rows.length === 1 ? " solo" : "") + '">' + rows.join("") + "</div></section>";
  }

  function chRow(c, cur) {
    var p = prog[c.id], st = c.time + " min", k = "", on = started(c);
    if (p === "done") { st = "Done"; k = " ok"; }
    else if (p === "revisit") { st = "Read again"; k = " re"; }
    else if (on) { st = reads[c.id].n > 1 && reads[c.id].sec < reads[c.id].n ? ((reads[c.id].sec || 0) + 1) + " of " + reads[c.id].n : "Started"; k = " on"; }
    return '<li class="row' + (cur && cur.on && cur.c === c ? " cur" : "") + '"><a class="main" href="' + url(c) + '"><span class="n mono">' + c.id + '</span><span class="w">' + esc(c.title) + '</span><span class="st mono' + k + '">' + st + "</span></a>" +
      '<a class="info" href="#/chapter/' + c.id + '" aria-label="About ' + esc(c.title) + '" title="About this chapter">' + INFO + "</a></li>";
  }
  function noteRow(n) {
    var d = reviewed(n[0]), r = place(n[0]);
    return '<li class="row"><a class="main" href="notes/' + n[1] + '"><span class="w">' + esc(n[2]) + '<span class="s">' + esc(n[3]) + "</span>" + (d ? '<span class="s rev">✓ Reviewed ' + esc(window.AIAgo ? window.AIAgo(d) : d) + "</span>" : "") + "</span>" + (r ? '<span class="st mono on">' + r.p + "%</span>" : "") + "</a></li>";
  }
  function folder(o) {
    var open = isOpen(o.id, o.def);
    return '<section class="folder card" style="--c:' + o.c + '"><h3><button type="button" data-f="' + o.id + '" aria-expanded="' + open + '" aria-controls="f-' + o.id + '"><span class="nm"><span class="t">' + esc(o.name) + '</span><span class="s">' + esc(o.sub) + "</span></span>" +
      (o.ct ? '<span class="mono ' + (o.all ? "ok" : "dim") + '">' + o.ct + "</span>" : "") + GO + '</button></h3><ul class="list" id="f-' + o.id + '"' + (open ? "" : " hidden") + ">" + o.rows + "</ul></section>";
  }
  function isOpen(id, def) { var o = json(OPEN); return id in o ? !!o[id] : !!def; }

  function book() { return '<a class="card link" href="notes/geron/index.html"><span class="x"><span class="t">Géron, Hands-On Machine Learning</span><span class="m">The book: chapter list, and a reader that keeps your highlights</span></span>' + GO + "</a>"; }

  /* ----------------------------------------------------------------- tabs */
  var query = ""; try { query = sessionStorage.getItem("aistudy.find") || ""; } catch (e) {}   /* kept for the way back from a result */
  function chapters() {
    var cur = current();
    return '<div class="folders">' + GROUPS.map(function (g) {
      var l = LOOK[g] || { id: g, name: g, sub: "", c: "var(--blue)" }, list = CH.filter(function (c) { return c.group === g; }), d = doneIn(list);
      return folder({ id: l.id, name: l.name, sub: l.sub, c: l.c, ct: d + "/" + list.length, all: d === list.length, def: wide.matches || (cur && cur.c.group === g), rows: list.map(function (c) { return chRow(c, cur); }).join("") });
    }).join("") + "</div>";
  }
  function results() {
    var q = query.trim().toLowerCase(), cs, ns = [];
    function has(s) { return s.toLowerCase().indexOf(q) >= 0; }
    cs = CH.filter(function (c) { return has(c.title) || has(c.tag) || has(c.concepts.join(" ")); });
    NOTES.forEach(function (g) { g.items.forEach(function (n) { if (has(n[2]) || has(n[3])) ns.push(n); }); });
    var inside = q.length > 1 && window.AI_SEARCH ? within(q) : [];
    if (!cs.length && !ns.length && !inside.length) return '<p class="card none">' + (q.length > 1 && !window.AI_SEARCH && !noText ? "Searching…" : "Nothing matches “" + esc(query.trim()) + "”. Try a shorter word.") + "</p>";
    return (cs.length + ns.length ? '<div class="card"><ul class="list">' + cs.map(function (c) { return chRow(c, null); }).join("") + ns.map(noteRow).join("") + "</ul></div>" : "") +
      (inside.length ? '<h3 class="fh">Inside the chapters and notes <span class="dim">' + inside.length + '</span></h3><div class="card"><ul class="list">' + inside.slice(0, more).map(hitRow).join("") + "</ul></div>" +
        (inside.length > more ? '<button type="button" class="btn fmore" data-more>Show ' + Math.min(20, inside.length - more) + " more</button>" : "") : "");
  }

  /* the text of every section: 0.2 MB, loaded when something is typed (book/build_search.py writes it) */
  var noText = false, more = 12, asked = false;
  function loadText() {
    if (asked || window.AI_SEARCH) return; asked = true;
    var s = document.createElement("script"); s.src = "book/data/search-data.js";
    s.onload = function () { shelf(); }; s.onerror = function () { asked = false; noText = true; shelf(); };
    document.head.appendChild(s);
  }
  function shelf() { var el = document.getElementById("shelf"); if (el) el.innerHTML = query.trim() ? results() : chapters(); }
  /* sections that have every word; the phrase in the heading first, then all words there, then the phrase in the text */
  function within(q) {
    var F = window.AIFind, w = F.words(q), ph = w.join(" "), many = w.length > 1;
    return AI_SEARCH.map(function (r, i) {
      var c = byId(r[0]), n = c ? null : noteById(r[0]); if (!c && !n) return null;
      r.h = r.h || F.norm(r[2]); r.t = r.t || F.norm(r[3]);
      if (!w.every(function (x) { return F.has(r.h, x, many) || F.has(r.t, x, many); })) return null;
      var inH = r.h.indexOf(ph) >= 0, at = r.t.split(ph).length - 1;
      return { c: c, n: n, r: r, i: i, s: (inH ? 100 : w.every(function (x) { return F.has(r.h, x, many); }) ? 60 : 0) + (at ? 30 + Math.min(at, 10) : 0) };
    }).filter(Boolean).sort(function (a, b) { return b.s - a.s || a.i - b.i; });
  }
  function noteById(id) { var hit = null; NOTES.forEach(function (g) { g.items.forEach(function (n) { if (n[0] === id) hit = n; }); }); return hit; }
  function marked(t, q) {
    var out = "", last = 0;
    AIFind.places(t, q).forEach(function (p) { if (p[0] < last) return; out += esc(t.slice(last, p[0])) + "<mark>" + esc(t.slice(p[0], p[1])) + "</mark>"; last = p[1]; });
    return out + esc(t.slice(last));
  }
  function hitRow(x) {
    var q = query.trim(), t = x.r[3], p = AIFind.places(t, q)[0], a = p ? Math.max(0, p[0] - 45) : 0;
    if (a) a = t.indexOf(" ", a) + 1; if (p && a > p[0]) a = p[0];
    var b = Math.min(t.length, a + 130); if (b < t.length) b = Math.max(t.lastIndexOf(" ", b), p ? p[1] : 0);
    var href = x.c ? url(x.c, x.r[1]) + "&q=" + encodeURIComponent(q) : "notes/" + x.n[1] + "#at-" + x.r[1] + "&q=" + encodeURIComponent(q);
    return '<li class="row"><a class="main hit" href="' + esc(href) + '"><span class="w">' + marked(x.r[2], q) + '<span class="s">' + (x.c ? "Chapter: " + esc(x.c.title) : "Note: " + esc(x.n[2].replace(/^\d+ · /, ""))) +
      '</span><span class="q">' + (a ? "… " : "") + marked(t.slice(a, b), q) + (b < t.length ? " …" : "") + "</span></span>" + GO + "</a></li>";
  }
  function learn() {
    var all = 0, rev = 0;
    NOTES.forEach(function (g) { g.items.forEach(function (n) { all++; if (reviewed(n[0])) rev++; }); });
    return today() +
      '<section class="sec"><h2>Chapters</h2><div class="find"><svg class="go" viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.7" cy="8.7" r="5.2"/><path d="m12.7 12.7 4 4"/></svg>' +
      '<input type="search" id="find" placeholder="Search everything" aria-label="Search the chapters and notes" autocomplete="off" value="' + esc(query) + '"></div><div id="shelf" aria-live="polite">' + (query.trim() ? results() : chapters()) + "</div></section>" +
      '<section class="sec"><h2>Book and notes</h2><div class="pair">' + book() +
      '<a class="card link" href="#notes"><span class="x"><span class="t">Study notes</span><span class="m">Maths, machine learning and neural networks. ' + (rev ? rev + " of " + all + " reviewed" : all + " notes") + "</span></span>" + GO + "</a></div></section>";
  }
  function notes() {
    return '<section class="sec"><h2>Study notes</h2><p class="dim">Short explanations with drawings you can move and code you can run.</p><div class="folders two">' + NOTES.map(function (g, i) {
      var d = g.items.filter(function (n) { return reviewed(n[0]); }).length;
      return folder({ id: "n-" + g.id, name: g.name, sub: g.sub, c: NCOL[g.id] || "var(--blue)", ct: d ? d + "/" + g.items.length : String(g.items.length), all: d === g.items.length, def: wide.matches || i === 0, rows: g.items.map(noteRow).join("") });
    }).join("") + '</div></section><section class="sec"><h2>The book</h2>' + book() + "</section>";
  }
  function practice() {
    var out = "", re = CH.filter(function (c) { return prog[c.id] === "revisit"; });
    if (re.length) out += '<section class="sec"><h2>Read again</h2><div class="card"><ul class="list">' + re.map(function (c) { return chRow(c, null); }).join("") + "</ul></div></section>";
    var fold = "";
    if (window.AI_STUDY) {
      var tot = 0, right = 0, rows = CH.map(function (c) {
        var q = qsOf(c), ok = q.filter(function (x) { return x.st === "right"; }).length;
        if (!q.length) return "";
        tot += q.length; right += ok;
        var first = q.filter(function (x) { return x.st !== "right"; })[0];
        return '<li class="row"><a class="main" href="' + url(c, "q" + (first || q[0]).sec) + '"><span class="n mono">' + c.id + '</span><span class="w">' + esc(c.title) + '</span><span class="st mono' + (ok === q.length ? " ok" : "") + '">' + ok + " of " + q.length + "</span></a></li>";
      }).join("");
      fold = folder({ id: "p-q", name: "Questions by chapter", sub: "Opens at the first one you haven’t got right", c: "var(--cyan)", ct: right + "/" + tot, all: right === tot, def: false, rows: rows });
    }
    var n = 0, d = DEMOS.map(function (g) {
      n += g[1].length;
      return g[1].map(function (x) { return '<li class="row"><a class="main" href="notes/' + x[0] + '"><span class="w">' + esc(x[1]) + '<span class="s">' + esc(g[0] + ", " + x[2]) + "</span></span></a></li>"; }).join("");
    }).join("");
    out += '<section class="sec"><h2>Questions and demos</h2><div class="folders two">' + fold +
      folder({ id: "p-d", name: "Things to play with", sub: "Drag, step and change the numbers", c: "var(--magenta)", ct: String(n), def: false, rows: d }) + "</div></section>";
    out += '<section class="sec"><h2>Write your own Python</h2><div class="card"><ul class="list">' + [
      ["repl/index.html?kernel=python", "Python prompt", "Type a line, see the answer"],
      ["lab/index.html", "JupyterLab", "All 18 notebooks, with files and tabs"],
      ["tree/index.html", "Files", "The notebooks and the data they use"]
    ].map(function (x) { return '<li class="row"><a class="main" href="' + x[0] + '"><span class="w">' + x[1] + '<span class="s">' + x[2] + "</span></span>" + GO + "</a></li>"; }).join("") + "</ul></div></section>";
    return out;
  }

  /* -------------------------------------------------------- about a chapter */
  function about(c) {
    var i = CH.indexOf(c), p = CH[i - 1], n = CH[i + 1], m = prog[c.id], also = FOR[c.id] || [];
    var kind = c.kind === "reference" ? ", reference" : c.kind === "extra" ? ", extra" : "";
    return '<div class="wrap about" style="--acc:' + (ACC[c.id] || "var(--blue)") + '"><nav class="crumb mono" aria-label="Breadcrumb"><a href="../index.html">Coding</a><span class="sep">/</span><a href="#learn">Machine Learning</a><span class="sep">/</span><span aria-current="page">' + c.id + "</span></nav>" +
      '<div class="hero"><canvas aria-hidden="true"></canvas><div><p class="mono dim">Chapter ' + c.id + ", about " + c.time + " minutes" + kind + '</p><h1 tabindex="-1">' + esc(c.title) + "</h1><p>" + esc(c.lead) + "</p></div></div>" +
      '<div class="cols"><div><div class="btns"><a class="btn go1" href="' + url(c) + '">' + (started(c) ? "Continue the chapter" : "Open the chapter") + "</a>" +
      '<button type="button" class="btn" data-m="done" aria-pressed="' + (m === "done") + '">Done</button><button type="button" class="btn re" data-m="revisit" aria-pressed="' + (m === "revisit") + '">Read again</button></div>' +
      '<section class="card"><h2>What you’ll learn</h2><ul>' + c.learn.map(function (l) { return "<li>" + esc(l) + "</li>"; }).join("") + "</ul></section></div><div>" +
      (also.length ? '<section class="card"><h2>Read alongside</h2>' + also.map(function (l) { return '<a class="also" href="' + l[0] + '"><b>' + esc(l[1]) + "</b><span>" + esc(l[2]) + "</span></a>"; }).join("") + "</section>" : "") +
      '<section class="card"><h2>You’ll meet</h2><p class="mono dim">' + c.concepts.map(esc).join(", ") + "</p></section></div></div>" +
      '<nav class="pager" aria-label="Chapters">' + (p ? '<a href="#/chapter/' + p.id + '"><span class="mono">Previous</span>' + esc(p.title) + "</a>" : "") + (n ? '<a class="next" href="#/chapter/' + n.id + '"><span class="mono">Next</span>' + esc(n.title) + "</a>" : "") + "</nav></div>";
  }

  /* ---------------------------------------------------------------- draw */
  var TABS = { learn: ["Learn", learn], notes: ["Notes", notes], practice: ["Practice", practice], mistakes: ["Mistakes", function () { return bank.html(); }] };
  var bank = window.AIMistakes({ CH: CH, NOTES: NOTES, GO: GO, esc: esc, url: url, count: count, byId: byId, qsOf: qsOf, answer: answer,
    draw: function (moved, focus) { if (moved) { draw(); toTabs(); } else redraw(); var f = root.querySelector(focus || (moved ? ".mbx h2" : "none")); if (f) f.focus({ preventScroll: true }); } });
  /* a new screen in the same tab starts at its top */
  function toTabs() { var top = root.querySelector(".tabs").getBoundingClientRect().top; if (top < 0 || bank.on()) window.scrollBy(0, top - 8); }
  var stopCanvas = null, still = window.matchMedia("(prefers-reduced-motion:reduce)");
  function picture(o) {
    if (stopCanvas) stopCanvas(); stopCanvas = null;
    var cv = root.querySelector("canvas");
    if (!cv || !window.Motifs || cv.getBoundingClientRect().width < 2) return;
    stopCanvas = window.Motifs.mount(cv, o);
    if (still.matches) { stopCanvas(); stopCanvas = null; }   /* mount has already drawn one still frame */
  }
  function route() {
    var h = location.hash, m = /^#\/chapter\/(\w+)/.exec(h), c = m && byId(m[1]);
    return c ? { c: c } : { tab: TABS[h.slice(1)] ? h.slice(1) : "learn" };
  }
  var shown = null;   /* "tab" or a chapter id: what the page is showing */
  function draw(moved) {
    load();
    var r = route();
    if (r.c) {
      root.innerHTML = about(r.c); document.title = r.c.title + " · Machine Learning";
      picture({ type: r.c.motif, seed: r.c.seed, hero: true, accent: ACC[r.c.id] });
      if (moved) { window.scrollTo(0, 0); root.querySelector("h1").focus({ preventScroll: true }); }
      shown = r.c.id; return;
    }
    var done = doneIn(CH);
    if (shown !== "tab") {
      root.innerHTML = '<header class="head"><canvas aria-hidden="true"></canvas><div class="wrap"><nav class="crumb mono" aria-label="Breadcrumb"><a href="../../index.html">Commonplace</a><span class="sep">/</span><a href="../index.html">Coding</a></nav><button type="button" id="themeBtn" aria-label="Switch light / dark theme" title="Light or dark"><svg viewBox="0 0 16 16" width="20" height="20" aria-hidden="true"><circle cx="8" cy="8" r="6.3" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M8 1.7a6.3 6.3 0 0 1 0 12.6z" fill="currentColor"/></svg></button><h1>Machine Learning</h1><div class="under"><div class="meter" id="meter"></div><a class="off" href="book/offline.html"><svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M10 3v9.5M6 9l4 4 4-4M4 16.5h12"/></svg>Study offline</a></div></div></header>' +
        '<main class="wrap"><nav class="tabs" aria-label="Sections">' + Object.keys(TABS).map(function (t) { return '<a href="#' + t + '" data-t="' + t + '">' + TABS[t][0] + (t === "mistakes" ? '<span class="c" hidden></span>' : "") + "</a>"; }).join("") + '</nav><div id="tab"></div><p class="foot">Read a little, then run it.</p></main>';
      picture({ type: "scatter", seed: 4, hero: true });
      if (moved) window.scrollTo(0, 0);
    }
    shown = "tab"; document.title = "Machine Learning · Commonplace";
    document.getElementById("meter").innerHTML = '<span class="mono">' + done + " of " + CH.length + " chapters done</span>" + bar(done / CH.length, 1);
    root.querySelectorAll(".tabs a").forEach(function (a) { if (a.dataset.t === r.tab) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    if (r.tab !== "mistakes") bank.leave();
    var nb = bank.items().length, chip = root.querySelector(".tabs .c"); chip.hidden = !nb; chip.textContent = nb;
    document.getElementById("tab").innerHTML = TABS[r.tab][1]();
    if (moved) toTabs();
    if (!window.AI_STUDY && (r.tab === "practice" || anyAnswer())) questions(function () { redraw(); });
  }
  /* after late data arrives: keep the place, and leave the search box alone while it is in use */
  function redraw() {
    var y = window.scrollY, f = document.activeElement;
    if (f && f.id === "find") return;
    draw(); window.scrollTo(0, y);
  }

  root.addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    if (b.dataset.mb) return bank.click(b);
    if ("more" in b.dataset) { more += 20; return shelf(); }
    if (b.dataset.f) {
      var o = json(OPEN), on = b.getAttribute("aria-expanded") !== "true";
      o[b.dataset.f] = on ? 1 : 0; put(OPEN, o);
      b.setAttribute("aria-expanded", on); document.getElementById("f-" + b.dataset.f).hidden = !on;
    } else if (b.dataset.m) {
      var c = route().c, k = b.dataset.m; prog = json(PROG);
      if (prog[c.id] === k) delete prog[c.id]; else prog[c.id] = k;
      put(PROG, prog);
      root.querySelectorAll("[data-m]").forEach(function (x) { x.setAttribute("aria-pressed", prog[c.id] === x.dataset.m); });
    }
  });
  root.addEventListener("input", function (e) {
    if (e.target.id !== "find") return;
    query = e.target.value; more = 12; try { sessionStorage.setItem("aistudy.find", query); } catch (err) {}
    if (query.trim().length > 1) loadText();
    shelf();
  });
  window.addEventListener("hashchange", function () { draw(true); });
  window.addEventListener("pageshow", function (e) { if (e.persisted) { redraw(); readBook(redraw); } });   /* back from a chapter */

  draw();
  if (query.trim().length > 1) loadText();
  readBook(redraw);
})();
