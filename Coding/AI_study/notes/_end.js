/* _end.js — "Finish the note": the same ending on every study note, like the chapters' last step.
 *
 * At the end of the page:
 *   <script src="../../book/data/data.js"></script>
 *   <script src="../../book/data/home-data.js"></script>
 *   <script src="../_end.js"></script>
 *
 *   - Practise it: the chapters this page links to under "Practise it in the notebooks"; without such
 *     a line, the chapters that list this note in AI_NOTES_FOR (data.js).
 *   - Mark it reviewed: the same date as the button at the top of the page (reviewed-<mark name>).
 *   - Previous and next: the order of AI_NOTES (home-data.js). The revision maps are their own row.
 *   - It is drawn in a shadow root before the footer: saved highlights are found by counting matches in
 *     the page's text, and any text added here would move them.
 */
(function () {
  "use strict";
  var wrap = document.querySelector(".wrap"), foot = document.querySelector(".wrap > footer");
  if (window.__noteEnd || !wrap || !Element.prototype.attachShadow) return;
  window.__noteEnd = 1;

  var CH = window.AI_CHAPTERS || [], groups = window.AI_NOTES || [], FOR = window.AI_NOTES_FOR || {};
  var path = decodeURIComponent(location.pathname), note = null, row = [], map = false;
  groups.forEach(function (g) {
    g.items.forEach(function (n) { if (path.slice(-("/notes/" + n[1]).length) === "/notes/" + n[1]) { note = n; map = g.id === "maps"; } });
  });
  groups.forEach(function (g) { if ((g.id === "maps") === map) row = row.concat(g.items); });
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); }

  /* ---- the chapters to practise in ---- */
  function chapters() {
    var files = [];
    [].forEach.call(wrap.querySelectorAll("li"), function (li) {
      if (/^\s*Practise it/.test(li.textContent)) [].forEach.call(li.querySelectorAll("a[href*='nb=']"), function (a) {
        files.push(new URL(a.href).searchParams.get("nb"));
      });
    });
    var list = files.map(function (f) { return CH.filter(function (c) { return c.file === f; })[0]; }).filter(Boolean);
    if (!list.length && note) list = CH.filter(function (c) { return (FOR[c.id] || []).some(function (x) { return x[0] === "notes/" + note[1]; }); });
    return list;
  }
  var chs = chapters();
  function done(c) { try { return (JSON.parse(get("aistudy.progress.v1")) || {})[c.id] === "done"; } catch (e) { return false; } }

  /* ---- reviewed: one date, shared with the button at the top ---- */
  var top = document.getElementById("reviewBtn"), key = note && "reviewed-" + note[0], before = null;
  /* the page's own script writes "Reviewed 2026-12-28" on the button: say how long ago instead, and keep the date as its title */
  if (top && window.AIAgo) {
    var say = function () {
      var m = /^Reviewed (\d{4}-\d\d-\d\d)$/.exec(top.textContent);
      if (m) { top.textContent = (matchMedia("(max-width: 359px)").matches ? "✓ " : "Reviewed ") + window.AIAgo(m[1]);   /* no room for the word on the narrowest phones */ top.title = "Reviewed on " + m[1]; } else if (top.textContent === "Mark reviewed") top.removeAttribute("title");
    };
    new MutationObserver(say).observe(top, { childList: true }); say();
  }
  function today() { return new Date().toISOString().slice(0, 10); }   /* as the button at the top writes it */
  function nice(d) { var x = new Date(d + "T12:00:00"); return isNaN(x) ? d : x.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }); }
  function mark() {
    var d = get(key);
    if (d === today()) { set(key, before); before = null; } else { before = d; set(key, today()); }
    d = get(key);
    if (top) top.textContent = d ? "Reviewed " + d : "Mark reviewed";
    paint();
  }

  var CSS = [
    ":host{display:block;margin:3.2rem 0 0}*{box-sizing:border-box}",
    "h2{margin:0 0 1rem;font:700 1.8rem/1.15 'Cormorant Garamond',Georgia,serif;font-size-adjust:none}",
    "ol{list-style:none;margin:0;padding:0;border:1px solid var(--border);border-radius:12px;background:var(--surface)}",
    "li{display:flex;gap:14px;padding:16px}li+li{border-top:1px solid var(--border)}li>div{flex:1;min-width:0}",
    "h3{margin:2px 0 0;font:700 1.4rem/1.2 'Cormorant Garamond',Georgia,serif;font-size-adjust:none}",
    "p{margin:4px 0 0;font-size:1rem;line-height:1.45;color:var(--muted)}",
    ".n{flex:none;width:32px;height:32px;border:1.5px solid var(--accent);border-radius:50%;color:var(--accent);display:grid;place-items:center;font-weight:600;font-size:.95rem;line-height:1}",
    ".n.ok{border-color:var(--tip);color:var(--tip)}",
    ".b{display:flex;align-items:center;gap:10px;width:100%;min-height:48px;margin-top:12px;padding:9px 14px;border:1px solid var(--accent);border-radius:10px;background:none;color:var(--accent);font:inherit;font-size:1.05rem;line-height:1.3;text-align:left;text-decoration:none;cursor:pointer}",
    ".b span{flex:1;min-width:0}.b i{font-style:normal;color:var(--tip);font-size:.95rem}",
    "button.b{justify-content:center;text-align:center;font-weight:600;background:var(--accent);color:var(--on-acc)}",
    "button.b.ok{background:none;border-color:var(--tip);color:var(--tip)}",
    ".b:hover,.go a:hover{filter:brightness(1.06)}:focus-visible{outline:2px solid var(--accent);outline-offset:2px}",
    ".go{display:flex;gap:10px;margin-top:14px}",
    ".go a{flex:1 1 0;min-width:0;display:flex;flex-direction:column;gap:2px;min-height:64px;padding:11px 14px;border:1px solid var(--border);border-radius:12px;background:var(--surface);color:var(--text);text-decoration:none}",
    ".go span{font-size:.95rem;color:var(--muted)}.go b{font:700 1.3rem/1.2 'Cormorant Garamond',Georgia,serif;font-size-adjust:none;overflow-wrap:break-word}",
    ".go .next{text-align:right;border-color:var(--accent);background:color-mix(in srgb,var(--accent) 12%,var(--surface))}",
    ".all{display:flex;align-items:center;min-height:44px;margin-top:8px;width:max-content;color:var(--accent);font-size:1.05rem}"
  ].join("\n");

  var host = document.createElement("div"); host.id = "noteEnd";
  var root = host.attachShadow({ mode: "open" });
  root.innerHTML = "<style>" + CSS + '</style><section aria-labelledby="h"></section>';
  var box = root.querySelector("section");

  function paint() {
    var steps = [], d = key && get(key), now = d === today(), at = note ? row.indexOf(note) : -1;
    if (map) {
      var full = wrap.querySelector("a[href*='classical-ml/geron-ch']");
      if (full) steps.push(["Read the full notes", "Where a box on the map is not clear, the notes explain it.", '<a class="b" href="' + esc(full.getAttribute("href")) + '"><span>Full chapter notes</span></a>', false]);
    } else if (chs.length) {
      var n = chs.filter(done).length;
      steps.push([chs.length > 1 ? "Practise in these chapters" : "Practise in this chapter", "Real code you can run and change.",
        chs.map(function (c) { return '<a class="b" href="../../book/reader.html?nb=' + encodeURIComponent(c.file) + '"><span>' + esc(c.title) + "</span>" + (done(c) ? "<i>✓ Done</i>" : "") + "</a>"; }).join(""), n === chs.length]);
    }
    if (key) steps.push([d && !now ? "Mark it reviewed again" : "Mark it reviewed",
      now ? "Counted on the home page." : d ? "Last reviewed on " + esc(nice(d)) + "." : "This counts it on the home page.",
      '<button type="button" class="b' + (now ? " ok" : "") + '" aria-pressed="' + now + '">' + (now ? "✓ Reviewed today, tap to undo" : d ? "Reviewed again today" : "Mark reviewed") + "</button>", now]);
    var p = row[at - 1], x = at >= 0 && row[at + 1];
    function link(m, c, t) { return '<a class="' + c + '" href="../' + esc(m[1]) + '"><span>' + t + "</span><b>" + esc(m[2]) + "</b></a>"; }
    box.innerHTML = '<h2 id="h">Finish the note</h2><ol>' + steps.map(function (s, k) {
      return "<li>" + (steps.length > 1 || s[3] ? '<span class="n' + (s[3] ? " ok" : "") + '" aria-hidden="true">' + (s[3] ? "✓" : k + 1) + "</span>" : "") + "<div><h3>" + s[0] + "</h3><p>" + s[1] + "</p>" + s[2] + "</div></li>";
    }).join("") + "</ol>" + (p || x ? '<div class="go">' + (p ? link(p, "", "Previous") : "") + (x ? link(x, "next", "Next") : "") + "</div>" : "") +
      '<a class="all" href="../../index.html#notes">All notes</a>';
    var b = box.querySelector("button.b");
    if (b) b.onclick = function () { mark(); var y = box.querySelector("button.b"); if (y) y.focus({ preventScroll: true }); };
  }
  paint();
  wrap.insertBefore(host, foot);
  if (map && foot) foot.style.display = "none";   /* its links are the ones above; kept in the page for saved highlights */
  if (top) top.addEventListener("click", function () { paint(); });
  addEventListener("pageshow", function (e) { if (e.persisted) paint(); });   /* back from a chapter that was marked done */
  addEventListener("storage", paint);
})();
