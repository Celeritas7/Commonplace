/* _map.js — a revision map as a list you open branch by branch, next to its drawing.
 *
 * After the page's own script, which holds the map as Mermaid text in SRC:
 *   <script src="../_map.js"></script>
 *
 *   - Phones start with the list, wider screens with the drawing. The switch above it is remembered
 *     on the device (aistudy.map.v1: list / drawing).
 *   - Every branch starts closed, to recall what is in it first.
 *   - The list is made from SRC, so a change to the map shows in both.
 *   - It is drawn in a shadow root, and the drawing stays in the page while the list shows: saved
 *     highlights are found by counting matches in the page's text, so that text must not change.
 */
(function () {
  "use strict";
  var box = document.querySelector(".diagram"), src = typeof SRC === "string" ? SRC : "";
  if (!box || !src || !Element.prototype.attachShadow) return;

  /* ---- the tree: lines  A --> B["text"]  ---- */
  var text = {}, kids = {}, root = null;
  src.split("\n").forEach(function (l) {
    var m = /^\s*(?:(\w+)\s*-->\s*)?(\w+)\s*(?:\(\["(.*?)"\]\)|\["(.*?)"\])/.exec(l); if (!m) return;
    text[m[2]] = m[3] || m[4];
    if (m[1]) (kids[m[1]] = kids[m[1]] || []).push(m[2]); else root = root || m[2];
  });
  if (!root || !kids[root]) return;
  function esc(s) { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;"); }
  function count(id) { return (kids[id] || []).reduce(function (n, k) { return n + 1 + count(k); }, 0); }
  function list(id) {
    return "<ul>" + kids[id].map(function (k) {
      var p = text[k].split(" — ");
      return "<li" + (kids[k] ? ' class="sub"' : "") + "><span>" + (p[1] ? "<b>" + esc(p[0]) + "</b> — " + esc(p.slice(1).join(" — ")) : esc(text[k])) + "</span>" + (kids[k] ? list(k) : "") + "</li>";
    }).join("") + "</ul>";
  }
  var ARROW = '<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="m5.5 7.8 4.5 4.5 4.5-4.5"/></svg>';
  var rows = kids[root].map(function (k) {
    var n = count(k);
    return kids[k] ? '<details class="b"><summary><span class="t">' + esc(text[k]) + '</span><span class="n" aria-label="' + n + (n === 1 ? " point" : " points") + '">' + n + "</span>" + ARROW + "</summary>" + list(k) + "</details>"
      : '<div class="b"><p><span class="t">' + esc(text[k]) + "</span></p></div>";
  }).join("");

  var host = document.createElement("div"); host.id = "noteMap";
  var sh = host.attachShadow({ mode: "open" });
  sh.innerHTML = "<style>" + [
    ":host{display:block;margin:0 0 .8rem}*{box-sizing:border-box}[hidden]{display:none!important}",
    ".bar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between}",
    "button{font:inherit;color:inherit;background:none;border:0;min-height:44px;cursor:pointer}",
    ".seg{display:flex;padding:3px;border:1px solid var(--border);border-radius:12px;background:var(--surface)}",
    ".seg button{min-width:84px;padding:0 14px;border-radius:9px;color:var(--muted)}",
    ".seg button[aria-pressed=true]{background:var(--accent);color:var(--on-acc)}",
    ".all{padding:0 10px;color:var(--accent);text-decoration:underline;text-underline-offset:3px;text-decoration-thickness:1px}",
    ".rows{margin-top:.8rem;border:1px solid var(--border);border-radius:12px;background:var(--surface);overflow:hidden}",
    ".b+.b{border-top:1px solid var(--border)}",
    "summary,p{display:flex;align-items:center;gap:10px;min-height:56px;margin:0;padding:8px 14px 8px 16px;list-style:none}",
    "summary{cursor:pointer}summary::-webkit-details-marker{display:none}",
    ".t{flex:1;min-width:0;font-weight:600;font-size:1.12em;line-height:1.25}",
    ".n{color:var(--muted);font-size:.95em}",
    "svg{flex:none;fill:none;stroke:var(--muted);stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}",
    "details[open] summary svg{transform:rotate(180deg)}details[open] .t{color:var(--accent)}",
    "ul{margin:0;padding:0;list-style:none}li{padding:7px 0;line-height:1.35}",
    "details>ul{padding:0 16px 12px}li ul{margin:5px 0 0;padding-left:14px;border-left:2px solid var(--border)}li li{padding:5px 0}",
    ".sub>span,b{font-weight:600}",
    "button:focus-visible,summary:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}",
    "@media (hover:hover){summary:hover .t,.seg button:hover{color:var(--accent)}.seg button[aria-pressed=true]:hover{color:var(--on-acc)}}",
    "@media print{:host{display:none}}"
  ].join("") + "</style>" +
    '<div class="bar"><div class="seg" role="group" aria-label="Show the map as"><button type="button" data-v="list">List</button><button type="button" data-v="drawing">Drawing</button></div>' +
    '<button type="button" class="all"></button></div><div class="rows">' + rows + "</div>";

  /* hidden without display:none: Mermaid measures its boxes while drawing */
  var css = document.createElement("style");
  css.textContent = "@media screen{.diagram.as-list{height:0;min-height:0;padding:0;border:0;margin:0;overflow:hidden;visibility:hidden}}";
  document.head.appendChild(css);
  box.parentNode.insertBefore(host, box);

  var all = sh.querySelector(".all"), ds = [].slice.call(sh.querySelectorAll("details")), view = null;
  try { view = localStorage.getItem("aistudy.map.v1"); } catch (e) {}
  if (view !== "list" && view !== "drawing") view = matchMedia("(max-width:759px)").matches ? "list" : "drawing";

  function label() { all.textContent = ds.every(function (d) { return d.open; }) ? "Close all" : "Open all"; }
  function paint() {
    var l = view === "list";
    [].forEach.call(sh.querySelectorAll("[data-v]"), function (b) { b.setAttribute("aria-pressed", b.dataset.v === view); });
    sh.querySelector(".rows").hidden = all.hidden = !l;
    box.classList.toggle("as-list", l);
    label();
  }
  /* on a phone the drawing is wider than the screen and its left part is only lines: start at the branches */
  function aim() {
    if (view !== "drawing" || box.scrollWidth <= box.clientWidth + 1 || box.scrollLeft) return;
    var n = [].filter.call(box.querySelectorAll(".node"), function (x) { return !x.classList.contains("top"); })[0];
    if (n) box.scrollLeft = n.getBoundingClientRect().left - box.getBoundingClientRect().left - 12;
  }
  new MutationObserver(function () { setTimeout(aim, 60); }).observe(box, { childList: true, subtree: true });
  sh.addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    if (b === all) { var open = !ds.every(function (d) { return d.open; }); ds.forEach(function (d) { d.open = open; }); return label(); }
    view = b.dataset.v; try { localStorage.setItem("aistudy.map.v1", view); } catch (err) {}
    paint(); aim();
  });
  ds.forEach(function (d) { d.addEventListener("toggle", label); });
  paint();
})();
