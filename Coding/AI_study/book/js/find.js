/* find.js — searching, shared by the home page, the chapters and the notes.
 *   AIFind.norm(s)          same length as s, so places in it fit the original
 *   AIFind.places(text, q)  [[from, to], …] in text: the whole phrase where it is there, else each word
 *   AIFind.show(el, q)      marks the words inside el and returns the first place as a Range, or null
 * The marks use the CSS Custom Highlight API: nothing is added to the page, so saved highlights are safe.
 * Older browsers show no marks but still go to the place.
 */
window.AIFind = (function () {
  "use strict";
  /* capitals, hyphens and -ise / -ize make no difference */
  function norm(s) { return String(s).replace(/[A-Z]/g, function (c) { return c.toLowerCase(); }).replace(/s/g, "z").replace(/[\u2010-\u2014\-\u00a0\s_]/g, " ").replace(/[\u2018\u2019]/g, "'"); }
  function words(q) { return norm(q).trim().split(/ +/).filter(Boolean); }
  /* a word of one or two letters ("k", "pi") only counts when it stands alone;
     start: it must begin a word, so that "learning rate" does not find "generate" */
  function all(t, w, start) {
    var out = [], i = -1, short = w.length < 3;
    while ((i = t.indexOf(w, i + 1)) >= 0) {
      if ((start || short) && /[a-z0-9]/.test(t[i - 1] || " ")) continue;
      if (short && /[a-z0-9]/.test(t[i + w.length] || " ")) continue;
      out.push([i, i + w.length]);
    }
    return out;
  }
  function has(t, w, start) { return all(t, w, start).length > 0; }   /* t: from norm() */
  function places(text, q) {
    var t = norm(text), w = words(q); if (!w.length) return [];
    var out = all(t, w.join(" ")); if (out.length) return out;
    w.forEach(function (x) { out = out.concat(all(t, x, w.length > 1)); });
    return out.sort(function (a, b) { return a[0] - b[0]; });
  }
  function show(els, q) {
    /* one text from all the pieces, with single spaces, and where each character came from */
    var s = "", from = [];
    [].concat(els).forEach(function (el) {
      var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: function (n) {
        var p = n.parentElement; return p && !p.closest("script,style,button,mjx-container,.CodeMirror-gutters,.CodeMirror-measure") && p.getClientRects().length ? 1 : 2; } }), n;
      while ((n = w.nextNode())) for (var i = 0; i < n.data.length; i++) {
        var c = n.data[i]; if (/\s/.test(c)) { if (!s || s[s.length - 1] === " ") continue; c = " "; }
        s += c; from.push([n, i]);
      }
      if (s && s[s.length - 1] !== " ") { s += " "; from.push(from[from.length - 1]); }
    });
    var rs = places(s, q).slice(0, 300).map(function (p) {
      var r = document.createRange(), a = from[p[0]], b = from[p[1] - 1]; r.setStart(a[0], a[1]); r.setEnd(b[0], Math.min(b[0].data.length, b[1] + 1)); return r;
    });
    if (!rs.length) return null;
    if (window.Highlight && window.CSS && CSS.highlights) {
      if (!document.getElementById("ai-find-css")) {
        var c = document.createElement("style"); c.id = "ai-find-css";
        c.textContent = "::highlight(ai-find){background-color:#ffd54a;color:#1c1500}"; document.head.appendChild(c);
      }
      var h = new Highlight(); rs.forEach(function (r) { h.add(r); }); CSS.highlights.set("ai-find", h);
    }
    /* a wide table or code line: bring the first place in from the side */
    for (var e = rs[0].startContainer.parentElement; e && e !== document.body; e = e.parentElement) {
      if (e.scrollWidth <= e.clientWidth + 1 || !/auto|scroll/.test(getComputedStyle(e).overflowX)) continue;
      var a = rs[0].getBoundingClientRect(), z = e.getBoundingClientRect();
      if (a.right > z.right - 8 || a.left < z.left) e.scrollLeft += a.left - z.left - e.clientWidth / 3;
    }
    return rs[0];
  }
  return { has: has, norm: norm, words: words, places: places, show: show };
})();
