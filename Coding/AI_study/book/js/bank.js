/* bank.js — what the Mistake Bank keeps. Loaded by the chapters, the notes and the home page.
 *
 * localStorage "aistudy.bank.v1" = { q: {}, x: {}, c: {}, fixed: n }
 *   q  chapter questions   "<chapter>|<question key>": {at}               (key as in reader.js: "2" or "2.1")
 *   x  exercises           "<chapter>|<section>.<number>": {at, msg, src} (what the check said, your code)
 *   c  cards in the notes  "<note's mark name>|<question>": {at, q}
 * Something stays until it is answered right, whatever is tried in between. The questions' picked
 * answers stay in the chapter's own record; an old wrong answer there counts even without a line here.
 */
(function () {
  "use strict";
  var KEY = "aistudy.bank.v1";
  function load() {
    var b = null; try { b = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    b = b && typeof b === "object" ? b : {};
    ["q", "x", "c"].forEach(function (k) { if (!b[k] || typeof b[k] !== "object") b[k] = {}; });
    b.fixed = +b.fixed || 0; return b;
  }
  function save(b) { try { localStorage.setItem(KEY, JSON.stringify(b)); } catch (e) {} }
  window.AIBank = {
    load: load,
    has: function (kind, id) { return !!load()[kind][id]; },
    add: function (kind, id, o) { var b = load(), was = b[kind][id]; o = o || {}; o.at = was ? was.at : Date.now(); b[kind][id] = o; save(b); },
    /* answered right. missed: it counted as a mistake even if it has no line here */
    fix: function (kind, id, missed) { var b = load(); if (!b[kind][id] && !missed) return false; delete b[kind][id]; b.fixed++; save(b); return true; },
    drop: function (kind, id) { var b = load(); if (b[kind][id]) { delete b[kind][id]; save(b); } },
    cardId: function (note, q) { return note + "|" + String(q).replace(/\s+/g, " ").trim().slice(0, 90); }
  };
})();
