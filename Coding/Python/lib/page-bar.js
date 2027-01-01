/* page-bar.js — one labelled bar on the Python pages that are not lessons (home, notebooks, practice, My Scripts),
 * in place of the site's floating buttons. Lessons have their own bar (lesson-reader.js); this one looks the same.
 *
 *   <script src="…/lib/page-bar.js" defer></script>
 *
 * · Same idea as AI_study/book/js/bar.js: the shared scripts (extras.js, _lib/quiz, _lib/autoscroll,
 *   _lib/progress-backup) are not replaced. Their own buttons stay in the page, hidden, and the bar presses them.
 *   A button whose script is not on the page is not shown.
 * · Everything is drawn in a shadow root: saved highlights are found again by counting matches in the page's text,
 *   so the bar must not add any text to the page. Colours come from lib/tokens.css.
 * · The host has the class "lr-ui": autoscroll.js looks for it and puts its Scroll and Pace buttons inside.
 *   They are never drawn there (the shadow root has no slot); the bar presses them.
 * · A notebook with sections also gets "Index": the outline (#np-ol) in a sheet, so every section is one tap away
 *   from anywhere in a long page. Wide screens show the outline beside the page instead.
 * · z-index 900: above the page, under the full-screen editors (1000) and every pop-up.
 */
(function () {
  if (window.__pyBar || document.querySelector(".lr-ui")) return; window.__pyBar = 1;
  var root = document.documentElement;
  function $(s) { return document.querySelector(s); }

  var css = document.createElement("style");
  css.textContent =
    "html.py-bar #cpx-fab,html.py-bar .cpb-pill,html.py-bar #cpq-pill,html.py-bar #cpa-pill,html.py-bar #cpa-hbtn{display:none!important}" +
    "#py-bar{display:block;position:fixed;z-index:900;left:0;right:0;bottom:0}" +
    "#py-bar-gap{height:calc(76px + env(safe-area-inset-bottom,0px))}" +
    "html.py-bar #cp-install{bottom:calc(80px + env(safe-area-inset-bottom,0px))!important}" +
    "@media (min-width:820px){#py-bar{left:auto;right:18px;bottom:18px}#py-bar-gap{height:92px}html.py-bar #cpx-rsmenu{right:18px;bottom:86px}html.py-bar #cpx-toast{bottom:86px}html.py-bar #cp-install{bottom:86px!important}}" +
    "@media print{#py-bar,#py-bar-gap{display:none}}";
  document.head.appendChild(css);

  function mount() {
    var host = document.createElement("div"); host.id = "py-bar"; host.className = "lr-ui";
    var sh = host.attachShadow({ mode: "open" });
    function b(k, g, l) { return '<button type="button" data-b="' + k + '" hidden><span class="g" aria-hidden="true">' + g + '</span><span class="l">' + l + '</span><span class="n" hidden></span></button>'; }
    function row(a, l) { return '<button type="button" class="row" data-a="' + a + '" hidden>' + l + "</button>"; }
    sh.innerHTML = "<style>" +
      ":host{font-family:'JetBrains Mono',ui-monospace,monospace}" +
      "*{box-sizing:border-box}[hidden]{display:none!important}" +
      "button{font:inherit;color:var(--ink);background:none;border:0;margin:0;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}" +
      "button:focus-visible{outline:2px solid var(--green);outline-offset:-2px}" +
      ".bar{display:flex;gap:2px;padding:4px 6px calc(6px + env(safe-area-inset-bottom,0px));background:var(--paper-2);border-top:1px solid var(--line);box-shadow:0 -10px 24px -20px rgba(var(--shade-rgb),.5);-webkit-user-select:none;user-select:none}" +
      ".bar button{position:relative;flex:1 1 0;min-width:0;min-height:50px;padding:0;border-radius:10px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px}" +
      ".g{font-size:17px;font-weight:600;line-height:1;height:18px;display:flex;align-items:center}" +
      ".l{font-size:12px;font-weight:600;line-height:1;letter-spacing:.2px;color:var(--ink-soft);white-space:nowrap}" +
      ".bar button[aria-expanded=true],.bar button.on{background:var(--sage-soft)}.bar button[aria-expanded=true] .l,.bar button.on .l{color:var(--green)}" +
      ".n{position:absolute;top:3px;left:calc(50% + 7px);min-width:17px;height:17px;padding:0 4px;border-radius:9px;background:var(--fill-dk);color:var(--on-deep);font-size:11px;font-weight:700;line-height:17px;text-align:center}" +
      ".sheet{position:absolute;left:0;right:0;bottom:100%;background:var(--card);border-top:1px solid var(--line);padding:6px 14px;max-height:70vh;overflow:auto;box-shadow:0 -10px 26px -18px rgba(var(--shade-rgb),.5)}" +
      ".row{display:flex;align-items:center;width:100%;min-height:48px;padding:0 6px;font-size:14px;text-align:left}" +
      ".row+.row{border-top:1px solid var(--line-soft)}" +
      ".ix .row{gap:12px;min-height:46px;font-family:'EB Garamond',Georgia,serif;font-size:18px;line-height:1.25}" +
      ".ix .no{flex:none;width:22px;font:600 12px/1 'JetBrains Mono',monospace;color:var(--ink-mute)}.ix .tx{flex:1;min-width:0}.ix .ok{color:var(--green);font-size:14px}" +
      ".ix .sub{min-height:44px;padding-left:40px;font-size:16px;color:var(--ink-soft);border-top:0}.ix .here{background:var(--sage-soft);color:var(--green-dk);font-weight:600}" +
      ".ix h4{margin:0;padding:14px 6px 4px;font:700 12px/1.3 'JetBrains Mono',monospace;color:var(--ink-mute)}" +
      "@media (hover:hover){button:hover{background:var(--sage-soft)}}" +
      "@media (min-width:820px){.bar{padding:4px;border:1px solid var(--line);border-radius:14px;box-shadow:var(--shadow)}.bar button{flex:none;width:68px}" +
        ".sheet{left:auto;bottom:calc(100% + 8px);width:300px;border:1px solid var(--line);border-radius:14px}.sheet.ix{width:400px;max-width:100%}}" +
      "@media (min-width:1100px){[data-b=index]{display:none!important}}" +
      "</style>" +
      '<div class="sheet" role="group" aria-label="More" hidden>' + row("star", "") + row("all", "All saved pages and marks") + row("pace", "Reading pace") + row("ex", "Export progress") + row("im", "Import progress") + "</div>" +
      '<div class="sheet ix" role="group" aria-label="Index" hidden></div>' +
      '<div class="bar" role="toolbar" aria-label="Study tools">' + b("index", "≡", "Index") + b("theme", "○", "Light") + b("saved", "⚑", "Saved") + b("quiz", "?", "Quiz") + b("scroll", "▶", "Scroll") + b("more", "⋯", "More") + "</div>";
    document.body.appendChild(host);
    /* room under the last line, so the bar never covers the end of the page */
    var gap = document.createElement("div"); gap.id = "py-bar-gap"; gap.setAttribute("aria-hidden", "true"); document.body.appendChild(gap);
    root.classList.add("py-bar");

    var B = {}; sh.querySelectorAll("[data-b]").forEach(function (x) { B[x.dataset.b] = x; });
    var sheet = sh.querySelector(".sheet"), index = sh.querySelector(".ix"), R = {}; sheet.querySelectorAll("[data-a]").forEach(function (x) { R[x.dataset.a] = x; });
    function label(x, g, l) { x.querySelector(".g").textContent = g; x.querySelector(".l").textContent = l; }

    /* the shared scripts' own buttons */
    var T = {
      saved: function () { return $("#cpx-rs"); }, star: function () { return $("#cpx-bm"); }, all: function () { return $("#cpx-open"); },
      quiz: function () { return $("#cpq-pill"); },
      scroll: function () { return host.querySelector(".cpa-btn:not(.cpa-hbtn)") || $("#cpa-pill"); },
      pace: function () { return host.querySelector(".cpa-hbtn") || $("#cpa-hbtn"); },
      ex: function () { return $('.cpb-menu [data-a="ex"]'); }, im: function () { return $('.cpb-menu [data-a="im"]'); }
    };

    /* show what is there, and copy its state (bookmark count, star, scrolling or not) */
    var was = "";
    function sync() {
      var c = $("#cpx-rs .cpx-cnt"), n = c && +c.textContent || 0, st = T.star(), strip = $("#cpa-strip"), CT = window.CPTheme, th = CT ? CT.get() : "";
      var run = !!(strip && strip.classList.contains("show")), starred = !!(st && st.classList.contains("cpx-on"));
      var have = Object.keys(T).map(function (k) { return T[k]() ? 1 : 0; }).join("");
      var have0 = document.querySelectorAll("#np-ol a").length > 1;
      var now = [n, run, starred, have, th, have0].join(); if (now === was) return; was = now;
      ["saved", "quiz", "scroll"].forEach(function (k) { B[k].hidden = !T[k](); });
      var rows = Object.keys(R).filter(function (k) { R[k].hidden = !T[k](); return !R[k].hidden; });
      B.index.hidden = !have0; B.more.hidden = !rows.length; B.theme.hidden = !CT;
      label(B.theme, th === "dark" ? "●" : th === "system" ? "◐" : "○", th === "dark" ? "Dark" : th === "system" ? "Auto" : "Light");
      B.theme.setAttribute("aria-label", "Theme: " + B.theme.querySelector(".l").textContent);
      var badge = B.saved.querySelector(".n"); badge.hidden = !n; badge.textContent = n;
      B.saved.setAttribute("aria-label", n ? "Saved, " + n + " on this page" : "Saved");
      R.star.textContent = starred ? "★ Remove this page from saved" : "☆ Save this page";
      B.scroll.classList.toggle("on", run); label(B.scroll, run ? "■" : "▶", run ? "Stop" : "Scroll");
    }
    B.more.setAttribute("aria-expanded", "false"); B.index.setAttribute("aria-expanded", "false");

    /* the scripts load after this one and at their own pace; class and child changes cover every state above */
    var queued = 0, seen = [];
    function later() { if (!queued) queued = setTimeout(function () { queued = 0; sync(); watchParts(); }, 60); }
    function watchParts() {
      ["#cpx-fab", "#cpa-strip"].forEach(function (s) {
        var el = $(s); if (!el || seen.indexOf(el) >= 0) return; seen.push(el);
        new MutationObserver(later).observe(el, { attributes: true, attributeFilter: ["class"], childList: true, subtree: true });
      });
    }
    new MutationObserver(later).observe(document.body, { childList: true });
    new MutationObserver(later).observe(host, { childList: true });
    new MutationObserver(later).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    sync(); watchParts();

    function shut(s, x, focus) { if (s.hidden) return; s.hidden = true; x.setAttribute("aria-expanded", "false"); if (focus) x.focus(); }
    function close(focus) { shut(sheet, B.more, focus); shut(index, B.index, focus); }
    /* the outline is read each time it opens: ticks and the current section change as you go */
    function fillIndex() {
      index.textContent = "";
      document.querySelectorAll("#np-ol > li").forEach(function (li) {
        var a = li.querySelector("a"), r;
        if (!a) { r = document.createElement("h4"); r.textContent = li.textContent; index.appendChild(r); return; }
        var no = a.querySelector(".n"), t = a.querySelector(".t"), sub = a.classList.contains("sub");
        r = document.createElement("button"); r.type = "button"; r.className = "row" + (sub ? " sub" : "");
        function part(c, s) { var x = document.createElement("span"); x.className = c; x.textContent = s; r.appendChild(x); return x; }
        if (!sub) part("no", no ? no.textContent : "");
        part("tx", t ? t.textContent : a.getAttribute("data-step") || (a.querySelector("[data-nbp]") || a).getAttribute("data-nbp") || a.textContent);
        if (a.classList.contains("done")) { var k = part("ok", "✓"); k.title = "Run on this device"; }
        if (a.classList.contains("on")) { r.classList.add("here"); r.setAttribute("aria-current", "true"); }
        r.onclick = function () { close(); a.click(); };
        index.appendChild(r);
      });
    }

    /* a press must not drop the selected text: Saved bookmarks it */
    host.addEventListener("mousedown", function (e) { e.preventDefault(); });
    /* the same tap closes whatever the shared scripts have open, so press their button afterwards,
       and not at all when the tap was meant to close it */
    var menuWasOpen = false, pressing = false;
    host.addEventListener("click", function () { menuWasOpen = !!$("#cpx-rsmenu"); }, true);
    function press(k) { var el = T[k](); pressing = true; try { if (el) el.click(); } finally { pressing = false; } }

    B.theme.onclick = function () { close(); window.CPTheme.cycle(); sync(); };
    B.saved.onclick = function () { close(); if (!menuWasOpen) setTimeout(press, 0, "saved"); };
    B.quiz.onclick = function () { close(); press("quiz"); };
    B.scroll.onclick = function () { close(); press("scroll"); };
    B.index.onclick = function () {
      if (!index.hidden) return close(); close(); fillIndex(); index.hidden = false; B.index.setAttribute("aria-expanded", "true");
      var h = index.querySelector(".here"); index.scrollTop = h ? Math.max(0, h.offsetTop - index.clientHeight / 3) : 0;
    };
    B.more.onclick = function () { if (!sheet.hidden) return close(); close(); sheet.hidden = false; B.more.setAttribute("aria-expanded", "true"); };
    sheet.addEventListener("click", function (e) {
      var x = e.target.closest("[data-a]"); if (!x) return;
      var a = x.dataset.a; if (a !== "star") close();
      setTimeout(function () { press(a); sync(); }, 0);
    });
    document.addEventListener("click", function (e) { if (!pressing && e.target !== host) close(); }, true);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(!!sh.activeElement); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
})();
