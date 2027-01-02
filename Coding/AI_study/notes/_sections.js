/* _sections.js — the section list, the progress line and "carry on where you stopped" on the study notes.
 *
 * At the end of the page, after _end.js:
 *   <script src="../_sections.js"></script>
 *
 *   - Once the first section is under your eyes a bar at the top names it and shows how far you are.
 *     It opens the list of sections; the headings inside the current section are listed under it.
 *     On phones and tablets it slides away while you scroll down and comes back when you scroll up,
 *     like the bar of the chapters. The thin line stays.
 *   - The place is saved as aistudy.note.<mark name> = {at, s, h, u, f, p}: when, the section's number and
 *     name, the heading inside it, how far into the section (0 to 1), how far into the note (0 to 100). home.js reads it too.
 *     Reaching the end or marking the note reviewed clears it; so does going back to the top.
 *   - #at-<n>&q=<words>: opened from the home page's search. n counts the h1, h2 and h3 of the note
 *     (book/build_search.py); the words are marked from there on (find.js).
 *   - An address with a # (a demo, a saved highlight) always wins over the saved place.
 *   - Drawn in a shadow root: text added to the page would move saved highlights.
 */
(function () {
  "use strict";
  var wrap = document.querySelector(".wrap");
  if (window.__noteSections || !wrap || !Element.prototype.attachShadow) return;
  window.__noteSections = 1;
  var hs = [].slice.call(wrap.querySelectorAll("h2")), end = document.getElementById("noteEnd");
  if (hs.length < 3) return;

  var root = document.documentElement, path = decodeURIComponent(location.pathname), note = null;
  (window.AI_NOTES || []).forEach(function (g) { g.items.forEach(function (n) { if (path.slice(-("/notes/" + n[1]).length) === "/notes/" + n[1]) note = n; }); });
  var KEY = note && "aistudy.note." + note[0], REV = note && "reviewed-" + note[0];
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); }

  /* a heading's own words: without its link to the book. A formula is read from its source. */
  function words(h) {
    var c = h.cloneNode(true); [].forEach.call(c.querySelectorAll("a.book, mjx-assistive-mml"), function (x) { x.remove(); });
    return c.textContent.replace(/\$([^$]*)\$/g, "$1").replace(/\s+/g, " ").trim();
  }
  var names = hs.map(words), subs = hs.map(function () { return []; });
  [].forEach.call(wrap.querySelectorAll("h3"), function (h) {
    if (h.closest("details, .panel, .card")) return;
    for (var i = hs.length - 1; i >= 0; i--) if (hs[i].compareDocumentPosition(h) & 4) { subs[i].push({ el: h, t: words(h) }); break; }
  });
  function split(t) { var m = /^(\d+)\s*·\s*(.*)$/.exec(t); return m ? [m[1], m[2]] : ["", t]; }

  var CSS = [
    ":host{position:fixed;z-index:9980;top:0;left:0;right:0;pointer-events:none;font-family:'EB Garamond',Georgia,serif;font-size-adjust:.47;color:var(--text)}*{box-sizing:border-box}[hidden]{display:none!important}",
    "button{font:inherit;font-size-adjust:inherit;color:inherit;background:none;border:0;margin:0;padding:0;text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}",
    ":focus-visible{outline:2px solid var(--accent);outline-offset:-3px}",
    ".top{background:var(--surface);border-bottom:1px solid var(--border);padding-top:env(safe-area-inset-top,0px);transition:transform .2s,visibility .2s}",
    ".top,dialog{pointer-events:auto}.top.off{transform:translateY(-100%);visibility:hidden}",
    ".in{display:flex;align-items:center;max-width:820px;margin:0 auto;padding:0 1.15rem}",
    "#open{flex:1;min-width:0;display:flex;align-items:center;gap:10px;min-height:50px;font-size:17px;font-weight:500}",
    "#open .t{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    ".pc{font-size:15px;color:var(--muted);font-variant-numeric:tabular-nums lining-nums;white-space:nowrap}",
    "svg{flex:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}",
    ".line{position:absolute;left:0;right:0;bottom:-3px;height:3px;background:var(--border)}.line i{display:block;height:100%;width:0;background:var(--accent)}",
    /* the bar slid away: the line sits at the edge of the screen */
    ".edge{position:fixed;top:0;bottom:auto;padding-top:env(safe-area-inset-top,0px);height:auto;background:none}.edge i{height:3px}.edge:has(+ .top:not(.off)){display:none}",
    ".back{display:flex;align-items:center;justify-content:space-between;gap:8px;max-width:820px;margin:0 auto;padding:0 1.15rem;border-top:1px solid var(--border);font-size:16px;color:var(--muted)}",
    ".back span{padding:8px 0;line-height:1.3}.back button{min-height:44px;padding:0 4px;color:var(--accent);font-weight:600;white-space:nowrap}",
    "dialog{border:0;padding:0;background:var(--surface);color:var(--text);width:100%;max-width:100%;margin:auto 0 0;border-radius:18px 18px 0 0;max-height:82vh;max-height:82dvh;overflow:hidden}",
    "dialog::backdrop{background:rgba(4,6,12,.6)}",
    ".sh{display:flex;flex-direction:column;max-height:82vh;max-height:82dvh}",
    ".hd{display:flex;align-items:center;justify-content:space-between;padding:8px 8px 8px 20px;border-bottom:1px solid var(--border)}",
    "h2{margin:0;font:700 26px/1.2 'Cormorant Garamond',Georgia,serif;font-size-adjust:none}",
    "#shut{width:44px;height:44px;display:grid;place-items:center;color:var(--muted)}",
    "#list{overflow-y:auto;overscroll-behavior:contain;padding-bottom:max(10px,env(safe-area-inset-bottom,0px))}",
    ".r{display:flex;align-items:center;gap:12px;width:100%;min-height:50px;padding:9px 20px;border-bottom:1px solid var(--border);font-size:18px;line-height:1.3}",
    ".r.sub{min-height:44px;padding-left:54px;font-size:16.5px;color:var(--muted)}.r .n{flex:none;width:22px;color:var(--muted);font-size:15px;font-variant-numeric:tabular-nums lining-nums}",
    ".r .w{flex:1;min-width:0;overflow-wrap:anywhere}.r.cur{background:color-mix(in srgb,var(--accent) 13%,var(--surface))}.r .here{color:var(--accent);font-weight:600;font-size:16px}",
    "@media (hover:hover){.r:not(.cur):hover{background:var(--code-bg)}#open:hover .t{color:var(--accent)}}",
    "@media (min-width:700px){dialog{width:560px;margin:auto;border-radius:16px;max-height:76vh}.sh{max-height:76vh}}",
    "@media (prefers-reduced-motion:reduce){.top{transition:none}}@media print{:host{display:none}}"
  ].join("\n");

  var host = document.createElement("div"); host.id = "noteSections";
  var sh = host.attachShadow({ mode: "open" });
  sh.innerHTML = "<style>" + CSS + '</style><div class="line edge" aria-hidden="true"><i></i></div>' +
    '<div class="top off"><div class="in"><button id="open" type="button" aria-haspopup="dialog"><span class="t"></span><span class="pc"></span><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M5 9l7 7 7-7"/></svg></button></div>' +
    '<div class="back" hidden><span role="status">Back where you stopped</span><button type="button">Start from the top</button></div>' +
    '<div class="line" aria-hidden="true"><i></i></div></div>' +
    '<dialog aria-labelledby="h"><div class="sh"><div class="hd"><h2 id="h">Sections</h2><button id="shut" type="button" aria-label="Close"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><div id="list"></div></div></dialog>';
  document.body.appendChild(host);
  var css = document.createElement("style");   /* links to a # land under the bar, not behind it */
  css.textContent = "html{scroll-padding-top:calc(62px + env(safe-area-inset-top,0px))}"; document.head.appendChild(css);
  function $(s) { return sh.querySelector(s); }
  var bar = $(".top"), dlg = $("dialog"), back = $(".back"), openB = $("#open"), lines = sh.querySelectorAll(".line i");
  var small = matchMedia("(max-width:1099px)"), cur = -2, sub = null, pct = -1, hold = 0, lastY = scrollY, done = false, ready = false;

  function topOf(el) { return el.getBoundingClientRect().top + scrollY; }
  function shown(el) { return el.getClientRects().length > 0; }
  /* the note is over where "Finish the note" comes into view */
  function goal() { return Math.max(1, (end ? topOf(end) : root.scrollHeight) - innerHeight * .8); }
  function here() {
    var c = -1, at = scrollY + 130;
    hs.forEach(function (h, i) { if (shown(h) && topOf(h) <= at) c = i; });
    if (end && (end.getBoundingClientRect().top < innerHeight * .45 || scrollY + innerHeight >= root.scrollHeight - 4)) c = hs.length;
    return c;
  }
  function paint() {
    var c = here(), p = Math.max(0, Math.min(100, Math.round(scrollY / goal() * 100)));
    if (c === hs.length) p = 100;
    if (p !== pct) { pct = p; lines.forEach(function (i) { i.style.width = p + "%"; }); $(".pc").textContent = p + "%"; }
    /* the heading inside the section too: some sections are half the note */
    var u = null; (subs[c] || []).forEach(function (x) { if (shown(x.el) && topOf(x.el) <= scrollY + 130) u = x; });
    if (c !== cur || u !== sub) { cur = c; sub = u; $("#open .t").textContent = c === hs.length ? "Finish the note" : names[Math.max(0, c)] + (u ? ", " + u.t : ""); }
    openB.setAttribute("aria-label", $("#open .t").textContent + ", " + p + "% of the note. Open the section list");
  }
  function show(on) { bar.classList.toggle("off", !on); }

  /* ---- the saved place ---- */
  function next(i) { for (var k = i + 1; k < hs.length; k++) if (shown(hs[k])) return topOf(hs[k]); return end ? topOf(end) : root.scrollHeight; }
  function save() {
    if (!KEY || done || !ready) return;
    if (pct >= 97 || (cur < 1 && scrollY < innerHeight * 1.2)) { if (get(KEY)) set(KEY, null); return; }
    var s = Math.max(0, cur), a = topOf(hs[s]), y = scrollY + 66 + (back.hidden ? 0 : back.offsetHeight);
    set(KEY, JSON.stringify({ at: Date.now(), s: s, h: names[s], u: sub ? sub.t : "", f: +Math.max(0, Math.min(1, (y - a) / Math.max(1, next(s) - a))).toFixed(5), p: pct }));
  }
  var saveT;
  addEventListener("scroll", function () {
    paint();
    var y = scrollY, dy = y - lastY;
    if (Math.abs(dy) >= 8) {
      lastY = y;
      if (cur < 0) show(false);
      else if (Date.now() < hold || !small.matches || !back.hidden) show(true);
      else show(dy < 0);
    }
    clearTimeout(saveT); saveT = setTimeout(function () { saveT = 0; save(); }, 250);
  }, { passive: true });
  addEventListener("pagehide", function () { if (saveT) save(); });   /* only a scroll not saved yet: the page changes height while it closes */
  addEventListener("resize", function () { paint(); });

  function to(el, extra) { hold = Date.now() + 400; scrollTo({ top: Math.max(0, topOf(el) - 66 + (extra || 0)), behavior: "instant" }); paint(); show(cur >= 0); }

  /* ---- the list ---- */
  function list() {
    var box = $("#list"), go = [];
    function row(cls, n, t, el, now) {
      go.push(el);
      return '<button type="button" class="r' + cls + '"' + (now ? ' aria-current="true"' : "") + ' data-i="' + (go.length - 1) + '">' + (cls === " sub" ? "" : '<span class="n">' + n + "</span>") + '<span class="w">' + esc(t) + "</span>" + (now ? '<span class="here">Here</span>' : "") + "</button>";
    }
    var on = Math.max(0, cur);
    box.innerHTML = hs.map(function (h, i) {
      if (!shown(h)) return "";
      var s = split(names[i]);
      return row(i === on ? " cur" : "", s[0], s[1], h, i === on && !sub) + (i === on ? subs[i].filter(function (x) { return shown(x.el); }).map(function (x) { return row(" sub", "", x.t, x.el, x === sub); }).join("") : "");
    }).join("") + (end ? row(on === hs.length ? " cur" : "", "", "Finish the note", end, on === hs.length) : "");
    box.onclick = function (e) { var b = e.target.closest("[data-i]"); if (b) { dlg.close(); back.hidden = true; to(go[+b.dataset.i]); } };
    dlg.showModal();
    var c = box.querySelector("[aria-current]"); if (c) c.scrollIntoView({ block: "center" });
  }
  openB.onclick = list;
  $("#shut").onclick = function () { dlg.close(); };
  dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });
  back.querySelector("button").onclick = function () { back.hidden = true; if (KEY) set(KEY, null); scrollTo({ top: 0, behavior: "instant" }); };

  /* marked reviewed (top button or "Finish the note"): this reading is over; undone: it goes on */
  document.addEventListener("click", function (e) {
    if (e.target.id !== "reviewBtn" && e.target !== end) return;
    setTimeout(function () { done = !!REV && get(REV) === new Date().toISOString().slice(0, 10); if (done && KEY) set(KEY, null); }, 0);
  });

  /* ---- go back to it ---- */
  var rec = null, nav = (performance.getEntriesByType("navigation")[0] || {}).type;
  try { rec = KEY && JSON.parse(get(KEY)); } catch (e) {}
  if (rec && !location.hash && nav !== "reload" && nav !== "back_forward" && scrollY < 5) {
    var i = names.indexOf(rec.h); if (i < 0) i = Math.min(rec.s || 0, hs.length - 1);
    var touched = false, place = function () { if (!touched && shown(hs[i])) to(hs[i], (rec.f || 0) * (next(i) - topOf(hs[i])) - (back.hidden ? 0 : back.offsetHeight)); };
    ["pointerdown", "wheel", "touchstart", "keydown"].forEach(function (t) { addEventListener(t, function () { touched = true; }, { once: true, passive: true, capture: true }); });
    place(); if (cur >= 0) { back.hidden = false; place(); setTimeout(function () { back.hidden = true; }, 9000); }
    /* formulas and drawings change the page's height as they arrive */
    var tick = function (n) { place(); if (n && !touched) setTimeout(tick, 250, n - 1); else ready = true; };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
    addEventListener("load", place);
    setTimeout(tick, 250, 9);
  } else ready = true;

  /* ---- from the search ---- */
  var hit = /^#at-(\d+)(?:&q=(.*))?$/.exec(location.hash);
  if (hit) {
    var heads = [].slice.call(wrap.querySelectorAll("h1, h2, h3")), from = heads[+hit[1]], q = "", r = null;
    try { q = decodeURIComponent(hit[2] || ""); } catch (e) {}
    var find = function () {
      if (!from) return;
      /* what stands between this heading and the next one */
      var till = heads[+hit[1] + 1], range = document.createRange(), parts = [];
      range.setStartBefore(from); if (till) range.setEndBefore(till); else range.setEndAfter(wrap.lastElementChild);
      (function walk(el) {
        if (!range.intersectsNode(el) || el.id === "noteEnd") return;
        var a = range.comparePoint(el, 0), z = range.comparePoint(el, el.childNodes.length);
        if (a === 0 && z === 0) parts.push(el); else [].forEach.call(el.children, walk);
      })(wrap);
      r = q && window.AIFind ? AIFind.show(parts, q) : null;
    }, moved = false, goTo = function () {
      if (moved || !from) return;
      var near = r && r.getBoundingClientRect().height ? r : null;
      if (near) { hold = Date.now() + 400; scrollTo({ top: Math.max(0, near.getBoundingClientRect().top + scrollY - innerHeight * .3), behavior: "instant" }); paint(); show(cur >= 0); } else to(from);
    };
    ["pointerdown", "wheel", "touchstart", "keydown"].forEach(function (t) { addEventListener(t, function () { moved = true; }, { once: true, passive: true, capture: true }); });
    find(); goTo(); [300, 900, 1800].forEach(function (t) { setTimeout(goTo, t); });
    addEventListener("load", function () { find(); goTo(); });
  }
  paint();
  if (cur >= 0 && scrollY > 5) show(true);
})();
