/* _cards.js — "Knew it" and "Didn't know" under the Test yourself cards.
 *
 *   <script src="../../book/js/bank.js"></script>
 *   <script src="../_cards.js"></script>          after home-data.js
 *
 * Turn a card and the two buttons appear under it. "Didn't know" keeps the card in the Mistake Bank (the
 * Mistakes tab on the home page) until it is known, here or there. Everything is drawn in shadow roots:
 * saved highlights are found by counting matches in the page's text.
 */
(function () {
  "use strict";
  var B = window.AIBank, cards = [].slice.call(document.querySelectorAll(".cards .card"));
  if (window.__noteCards || !B || !cards.length || !Element.prototype.attachShadow) return;
  window.__noteCards = 1;
  var path = decodeURIComponent(location.pathname), note = null;
  (window.AI_NOTES || []).forEach(function (g) { g.items.forEach(function (n) { if (path.slice(-("/notes/" + n[1]).length) === "/notes/" + n[1]) note = n; }); });
  if (!note) return;

  var css = document.createElement("style");
  css.textContent = ".cardbox{display:grid;grid-template-rows:1fr auto;min-width:0}.cards .face mjx-container{flex:none}.card:focus-visible{outline:2px solid var(--accent);outline-offset:2px;border-radius:12px}";
  document.head.appendChild(css);
  var CSS = "*{box-sizing:border-box}[hidden]{display:none!important}" +
    ".two{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding-top:8px}" +
    "button{min-height:44px;padding:6px 8px;border:1px solid var(--border);border-radius:10px;background:var(--surface);color:var(--text);font:inherit;font-size:1rem;line-height:1.2;cursor:pointer;-webkit-tap-highlight-color:transparent}" +
    "button:focus-visible,a:focus-visible{outline:2px solid var(--accent);outline-offset:2px}" +
    "@media (hover:hover){button:hover{border-color:var(--text)}}" +
    ".y[aria-pressed=true]{border-color:var(--tip);color:var(--tip);font-weight:600}.n[aria-pressed=true]{border-color:var(--imp);color:var(--imp);font-weight:600}" +
    "p{margin:0;padding-top:6px;font-size:1rem;line-height:1.35;color:var(--imp);text-align:center}" +
    "a{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:52px;margin:0 0 1rem;padding:8px 16px;border:1px solid var(--accent);border-radius:12px;color:var(--accent);font-size:1.05rem;font-weight:600;line-height:1.3;text-decoration:none}" +
    "svg{flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}";
  function shadow(html) { var h = document.createElement("div"), s = h.attachShadow({ mode: "open" }); s.innerHTML = "<style>" + CSS + "</style>" + html; return h; }

  var ids = [], paints = [];
  cards.forEach(function (c) {
    var q = c.querySelector(".face.q"); if (!q) return;
    var text = q.textContent.replace(/\s+/g, " ").trim(), id = B.cardId(note[0], text), knew = false;
    ids.push(id);
    var box = document.createElement("div"); box.className = "cardbox";
    c.parentNode.insertBefore(box, c); box.appendChild(c);
    var h = shadow('<div class="two" role="group" aria-label="Did you know it?" hidden><button type="button" class="n">Didn’t know</button><button type="button" class="y">Knew it</button></div><p hidden>In your Mistake Bank</p>');
    box.appendChild(h);
    var s = h.shadowRoot, two = s.querySelector(".two"), y = s.querySelector(".y"), n = s.querySelector(".n");
    function paint() {
      var on = B.has("c", id), up = c.classList.contains("flip");
      two.hidden = !up; s.querySelector("p").hidden = up || !on;
      n.setAttribute("aria-pressed", on); y.setAttribute("aria-pressed", knew && !on);
    }
    paints.push(paint);
    n.onclick = function () { knew = false; if (B.has("c", id)) B.drop("c", id); else B.add("c", id, { q: text }); all(); };
    y.onclick = function () { knew = B.fix("c", id) || !knew; all(); };
    /* the older notes' cards could only be turned with a finger or a mouse */
    if (!c.hasAttribute("tabindex")) {
      c.tabIndex = 0; c.setAttribute("role", "button");
      c.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); c.click(); } });
    }
    new MutationObserver(paint).observe(c, { attributes: true, attributeFilter: ["class"] });
  });

  var grid = cards[0].closest(".cards");
  var link = shadow('<a href="../../index.html#mistakes" hidden><span></span><svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M7.5 4.5 13 10l-5.5 5.5"/></svg></a>');
  link.id = "noteBank"; grid.parentNode.insertBefore(link, grid.nextSibling);
  function all() {
    paints.forEach(function (f) { f(); });
    var bank = B.load().c, k = ids.filter(function (i) { return bank[i]; }).length, a = link.shadowRoot.querySelector("a");
    a.hidden = !k; a.querySelector("span").textContent = k === 1 ? "Practise the card you didn’t know" : "Practise the " + k + " cards you didn’t know";
  }
  all();
  addEventListener("pageshow", function (e) { if (e.persisted) all(); });
  addEventListener("storage", all);
})();
