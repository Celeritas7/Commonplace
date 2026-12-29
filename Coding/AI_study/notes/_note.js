/* _note.js — behaviour shared by the study notes that use _note.css.
 *   <body data-note="math-vectors">            the name saved marks are stored under; never change it
 *   Note.canvas(el)      -> {x, W, H}          a sharp 2D context, cleared, in CSS pixels
 *   Note.draw(fn)                              runs fn now, on resize and when the theme changes
 *   Note.css('--accent')                       a colour of the current theme
 *   Note.rng(seed), Note.gauss(r)              repeatable random numbers
 */
var Note = (function () {
  var root = document.documentElement, ID = document.body.dataset.note, draws = [];
  function $(s) { return document.querySelector(s); }
  function all(s) { return Array.prototype.slice.call(document.querySelectorAll(s)); }
  var ls = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };
  function redraw() { draws.forEach(function (f) { f(); }); }

  if ((ls.get("theme-" + ID) || ls.get("gr-theme")) === "dark") root.setAttribute("data-theme", "dark");
  $("#themeBtn").onclick = function () {
    var to = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", to); ls.set("theme-" + ID, to); redraw();
  };
  var rb = $("#reviewBtn");
  function review() { var t = ls.get("reviewed-" + ID); rb.textContent = t ? "Reviewed " + t : "Mark reviewed"; }
  rb.onclick = function () { ls.set("reviewed-" + ID, new Date().toISOString().slice(0, 10)); review(); }; review();

  all(".card").forEach(function (c) {
    c.tabIndex = 0; c.setAttribute("role", "button");
    c.onclick = function () { c.classList.toggle("flip"); };
    c.onkeydown = function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); c.click(); } };
  });
  all("#checklist input").forEach(function (c, i) {
    var k = "chk-" + ID + "-" + i; c.checked = ls.get(k) === "1";
    c.onchange = function () { ls.set(k, c.checked ? "1" : "0"); };
  });
  var hs = $("#hideSkip");
  if (hs) {
    hs.checked = ls.get("hideskip-" + ID) === "1"; document.body.classList.toggle("hide-skip", hs.checked);
    hs.onchange = function () { document.body.classList.toggle("hide-skip", hs.checked); ls.set("hideskip-" + ID, hs.checked ? "1" : "0"); };
  }
  var t; window.addEventListener("resize", function () { clearTimeout(t); t = setTimeout(redraw, 120); });

  return {
    $: $, all: all,
    css: function (v) { return getComputedStyle(root).getPropertyValue(v).trim() || "#888"; },
    canvas: function (cv) {
      var r = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
      cv.width = Math.round(W * r); cv.height = Math.round(H * r);
      var x = cv.getContext("2d"); x.setTransform(r, 0, 0, r, 0, 0); return { x: x, W: W, H: H };
    },
    draw: function (fn) { draws.push(fn); fn(); },
    rng: function (a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; },
    gauss: function (r) { var u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); },
    /* arrow from (a,b) to (c,d) in pixels */
    arrow: function (x, a, b, c, d, col, w) {
      var g = Math.atan2(d - b, c - a), L = Math.hypot(c - a, d - b); if (L < 2) return;
      x.strokeStyle = x.fillStyle = col; x.lineWidth = w || 3; x.beginPath(); x.moveTo(a, b); x.lineTo(c - 8 * Math.cos(g), d - 8 * Math.sin(g)); x.stroke();
      x.beginPath(); x.moveTo(c, d); x.lineTo(c - 12 * Math.cos(g - .45), d - 12 * Math.sin(g - .45)); x.lineTo(c - 12 * Math.cos(g + .45), d - 12 * Math.sin(g + .45)); x.fill();
    }
  };
})();
