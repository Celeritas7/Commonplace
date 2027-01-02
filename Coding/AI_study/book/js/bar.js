/* bar.js — one labelled bar (Text, Saved, Quiz, Listen, Scroll, More) instead of the site's floating buttons.
 *
 *   <script src="…/book/js/bar.js" data-text></script>   in <head>
 *
 * · Up to 1099px wide: a bar along the bottom. Wider: a column in the bottom-right corner.
 * · It does not replace the shared scripts (_lib/quiz, _lib/autoscroll, _lib/progress-backup, extras.js).
 *   Their own buttons stay in the page, hidden, and the bar presses them. A button whose script is
 *   not on the page (the quiz on a hub page) is not shown.
 * · data-text adds the Text button. Its sheet has the colours (book/js/theme.js) and the text size: it sets --ts on <html>, and the page's CSS multiplies its reading
 *   sizes by it. Kept in localStorage under "aistudy.text.v1", shared by chapters and notes.
 * · In a note or a chapter it loads listen.js, which reads the page aloud, and shows its Listen button.
 * · Everything is drawn in a shadow root. Saved highlights are found again by counting matches in the
 *   page's text, so the bar must not add any text to the page.
 * · The host has the class "lr-ui": autoscroll.js looks for it and puts its Scroll and Pace buttons
 *   inside. They are never drawn there (the shadow root has no slot); the bar presses them.
 */
(function () {
  if (window.__aiBar) return; window.__aiBar = 1;
  var root = document.documentElement, KEY = "aistudy.text.v1";
  var SIZES = [0.9, 1, 1.1, 1.2, 1.35, 1.5], size = 1;
  var LISTEN = document.currentScript && document.currentScript.src.replace(/bar\.js/, "listen.js");
  var HAS_TEXT = !!(document.currentScript && document.currentScript.hasAttribute("data-text"));

  /* text size first, before anything is drawn */
  function applySize() {
    if (size === 1) root.style.removeProperty("--ts"); else root.style.setProperty("--ts", size);
  }
  if (HAS_TEXT) {
    try { var s = parseFloat(localStorage.getItem(KEY)); if (SIZES.indexOf(s) >= 0) size = s; } catch (e) {}
    applySize();
  }

  var css = document.createElement("style");
  css.textContent =
    "html.ai-bar #cpx-fab,html.ai-bar .cpb-pill,html.ai-bar #cpq-pill,html.ai-bar #cpa-pill,html.ai-bar #cpa-hbtn{display:none!important}" +
    "#ai-bar{display:block;position:fixed;z-index:9990;left:0;right:0;bottom:0}" +
    "@media (max-width:1099px){" +
      "html.ai-bar body{padding-bottom:calc(96px + env(safe-area-inset-bottom,0px))}" +
      "html.ai-bar #cpx-toast{bottom:calc(84px + env(safe-area-inset-bottom,0px))}" +
      "html.ai-bar #cpa-strip.cpa-tb{left:50%;right:auto;transform:translateX(-50%);bottom:calc(76px + env(safe-area-inset-bottom,0px))}}" +
    "@media (min-width:820px) and (max-width:1099px){html.ai-bar #cpx-rsmenu{right:12px;bottom:calc(76px + env(safe-area-inset-bottom,0px))}}" +
    "@media (min-width:1100px){#ai-bar{left:auto;right:14px;bottom:14px}html.ai-bar #cpx-rsmenu{right:92px}" +
      "html.ai-bar #cpa-strip.cpa-tb{left:auto;right:92px;transform:none;bottom:14px}}" +
    "@media print{#ai-bar{display:none}}";
  document.head.appendChild(css);

  var IC = {
    text: '<path d="M3 18 8.5 5 14 18M5 13.5h7"/><path d="M15.5 18l3-7.5 3 7.5M16.6 15.5h3.8"/>',
    saved: '<path d="M6.5 4h11v16L12 16l-5.5 4z"/>',
    quiz: '<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.6a2.4 2.4 0 1 1 3.5 2.1c-.8.4-1.1.9-1.1 1.8"/><path d="M12 16.4v.1"/>',
    scroll: '<path d="M8 5.5v13l10.5-6.5z"/>',
    listen: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.2 9.2a4 4 0 0 1 0 5.6M17.8 6.6a7.6 7.6 0 0 1 0 10.8"/>',
    stop: '<rect x="7" y="7" width="10" height="10" rx="1.5"/>',
    more: '<path d="M5.5 12h.01M12 12h.01M18.5 12h.01" stroke-width="3"/>'
  };
  function svg(n) { return '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">' + IC[n] + "</svg>"; }
  function $(s) { return document.querySelector(s); }

  function mount() {
    var host = document.createElement("div"); host.id = "ai-bar"; host.className = "lr-ui";
    var sh = host.attachShadow({ mode: "open" });
    sh.innerHTML = "<style>" +
      ":host{--bg:#fcfcfd;--ink:#1c2130;--mute:#4b5367;--line:#c6cad4;--acc:#3b56c4;--tint:#dde3f6;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif}" +
      ":host([data-dark]){--bg:#111726;--ink:#e9edf6;--mute:#aeb8cc;--line:#2a344a;--acc:#9db4f6;--tint:#1d2740}" +
      "*{box-sizing:border-box}[hidden]{display:none!important}" +
      "svg{fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;display:block}" +
      "button{font:inherit;color:var(--ink);background:none;border:0;margin:0;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}" +
      "button:focus-visible{outline:2px solid var(--acc);outline-offset:-2px}" +
      ".bar{display:flex;justify-content:center;gap:4px;padding:4px 6px calc(4px + env(safe-area-inset-bottom,0px));background:var(--bg);border-top:1px solid var(--line);-webkit-user-select:none;user-select:none}" +
      ".bar button{position:relative;flex:1 1 0;max-width:130px;min-width:0;height:54px;padding:0;border-radius:10px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;font-size:12px;font-weight:600;line-height:1}" +
      ".bar button[aria-expanded=true],.bar button.on{background:var(--tint);color:var(--acc)}" +
      ".n{position:absolute;top:4px;left:calc(50% + 6px);min-width:17px;height:17px;padding:0 4px;border-radius:9px;background:var(--acc);color:var(--bg);font-size:11px;font-weight:700;line-height:17px;text-align:center}" +
      ".sheet{position:absolute;left:0;right:0;bottom:100%;background:var(--bg);border-top:1px solid var(--line);padding:8px 14px;color:var(--ink);max-height:70vh;overflow:auto}" +
      ".row{display:flex;align-items:center;width:100%;min-height:48px;padding:0 6px;font-size:16px;text-align:left;border-radius:8px}" +
      ".row+.row{border-top:1px solid var(--line);border-radius:0}" +
      ".size{display:flex;align-items:center;justify-content:center;gap:12px;padding:6px 0}" +
      ".size button{width:72px;height:48px;border:1px solid var(--line);border-radius:10px;font-weight:600}" +
      ".size button:disabled{opacity:.4;cursor:default}.size .pct{min-width:64px;text-align:center;font-size:16px;font-variant-numeric:tabular-nums}" +
      ".look{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;margin:6px 0 0;padding:4px;border:1px solid var(--line);border-radius:12px}" +
      ".look button{height:44px;border-radius:8px;font-size:15px;font-weight:600}.look button[aria-pressed=true]{background:var(--acc);color:var(--bg)}" +
      ".tip{margin:8px 2px 4px;font-size:13px;line-height:1.4;color:var(--mute)}" +
      "@media (hover:hover){button:not(:disabled):not([aria-pressed=true]):hover{background:var(--tint)}}" +
      "@media (min-width:640px) and (max-width:1099px){.sheet{left:auto;right:12px;bottom:calc(100% + 8px);width:340px;border:1px solid var(--line);border-radius:14px}}" +
      "@media (min-width:1100px){.bar{flex-direction:column;gap:2px;padding:4px;border:1px solid var(--line);border-radius:14px}" +
        ".bar button{flex:none;width:58px;height:52px}" +
        ".sheet{left:auto;right:calc(100% + 10px);bottom:0;width:320px;border:1px solid var(--line);border-radius:14px}}" +
      "</style>" +
      '<div class="sheet" id="tSheet" role="group" aria-label="Text size and colours" hidden><div class="size"><button type="button" data-d="-1" aria-label="Smaller text" style="font-size:14px">A</button><span class="pct" aria-live="polite"></span><button type="button" data-d="1" aria-label="Larger text" style="font-size:21px">A</button></div>' +
        '<div class="look" role="group" aria-label="Colours"><button type="button" data-look="light">Light</button><button type="button" data-look="dark">Dark</button><button type="button" data-look="auto">Auto</button></div>' +
        '<p class="tip">Auto follows your device. It applies to every Machine Learning page.</p></div>' +
      '<div class="sheet" id="mSheet" role="group" aria-label="More" hidden>' +
        '<button type="button" class="row" data-a="star"></button>' +
        '<button type="button" class="row" data-a="all">All saved pages and marks</button>' +
        '<button type="button" class="row" data-a="pace">Reading pace</button>' +
        '<button type="button" class="row" data-a="ex">Export progress</button>' +
        '<button type="button" class="row" data-a="im">Import progress</button></div>' +
      '<div class="bar" role="toolbar" aria-label="Study tools">' +
        '<button type="button" data-b="text" aria-expanded="false" hidden>' + svg("text") + "<span>Text</span></button>" +
        '<button type="button" data-b="saved" hidden>' + svg("saved") + '<span>Saved</span><span class="n" hidden></span></button>' +
        '<button type="button" data-b="quiz" hidden>' + svg("quiz") + "<span>Quiz</span></button>" +
        '<button type="button" data-b="listen" hidden><span class="i">' + svg("listen") + '</span><span class="l">Listen</span></button>' +
        '<button type="button" data-b="scroll" hidden><span class="i">' + svg("scroll") + '</span><span class="l">Scroll</span></button>' +
        '<button type="button" data-b="more" aria-expanded="false">' + svg("more") + "<span>More</span></button></div>";
    document.body.appendChild(host);
    root.classList.add("ai-bar");

    var B = {}; sh.querySelectorAll("[data-b]").forEach(function (b) { B[b.dataset.b] = b; });
    var tSheet = sh.getElementById("tSheet"), mSheet = sh.getElementById("mSheet");
    function row(a) { return mSheet.querySelector('[data-a="' + a + '"]'); }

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
      var c = $("#cpx-rs .cpx-cnt"), n = c && +c.textContent || 0, st = T.star(), strip = document.getElementById("cpa-strip");
      var run = !!(strip && strip.classList.contains("show")), starred = !!(st && st.classList.contains("cpx-on"));
      var have = Object.keys(T).map(function (k) { return T[k]() ? 1 : 0; }).join("");
      var now = [n, run, starred, have].join(); if (now === was) return; was = now;
      B.text.hidden = !HAS_TEXT; B.saved.hidden = !T.saved(); B.quiz.hidden = !T.quiz(); B.scroll.hidden = !T.scroll();
      ["star", "all", "pace", "ex", "im"].forEach(function (k) { row(k).hidden = !T[k](); });
      var badge = B.saved.querySelector(".n"); badge.hidden = !n; badge.textContent = n;
      B.saved.setAttribute("aria-label", n ? "Saved, " + n + " on this page" : "Saved");
      row("star").textContent = starred ? "Remove this page from saved" : "Save this page";
      B.scroll.classList.toggle("on", run);
      B.scroll.querySelector(".i").innerHTML = svg(run ? "stop" : "scroll");
      B.scroll.querySelector(".l").textContent = run ? "Stop" : "Scroll";
    }
    /* the scripts load after this one and at their own pace; class and child changes cover every state above */
    var queued = 0;
    function later() { if (!queued) queued = setTimeout(function () { queued = 0; sync(); watchParts(); }, 60); }
    new MutationObserver(later).observe(document.body, { childList: true });
    new MutationObserver(later).observe(host, { childList: true });
    var seen = [];
    function watchParts() {
      ["cpx-fab", "cpa-strip"].forEach(function (id) {
        var el = document.getElementById(id); if (!el || seen.indexOf(el) >= 0) return; seen.push(el);
        new MutationObserver(later).observe(el, { attributes: true, attributeFilter: ["class"], childList: true, subtree: true });
      });
    }
    sync(); watchParts();

    /* light or dark: read from the page, so every page's own theme button works */
    function tone() {
      var m = null;
      [document.body, root].some(function (el) {
        var v = (getComputedStyle(el).backgroundColor.match(/[\d.]+/g) || []).map(Number);
        if (v.length < 3 || v[3] === 0) return false; m = v; return true;
      });
      host.toggleAttribute("data-dark", !!m && (0.299 * m[0] + 0.587 * m[1] + 0.114 * m[2]) < 110);
    }
    tone();
    /* the chapter page fades between its two looks, so the colour is only final a moment later */
    var toneT;
    new MutationObserver(function () { tone(); clearTimeout(toneT); toneT = setTimeout(tone, 700); }).observe(root, { attributes: true, attributeFilter: ["data-theme", "class"] });
    window.addEventListener("load", tone);

    function closeSheets(focus) {
      [[tSheet, B.text], [mSheet, B.more]].forEach(function (p) {
        if (p[0].hidden) return;
        p[0].hidden = true; p[1].setAttribute("aria-expanded", "false"); if (focus) p[1].focus();
      });
    }
    function toggle(sheet, btn) {
      var open = sheet.hidden; closeSheets();
      if (open) { sheet.hidden = false; btn.setAttribute("aria-expanded", "true"); }
    }

    /* a press must not drop the selected sentence: Saved bookmarks it */
    host.addEventListener("mousedown", function (e) { var t = e.composedPath()[0]; if (!/^(SELECT|OPTION)$/.test(t.tagName)) e.preventDefault(); });
    /* this tap also closes whatever the shared scripts have open, so press their button afterwards,
       and not at all when the tap was meant to close it */
    var wasOpen = {};
    host.addEventListener("pointerdown", function () {
      wasOpen = { saved: !!$("#cpx-rsmenu"), pace: !!$("#cpa-hist") };
    });
    var pressing = false;
    function press(k) { var el = T[k](); pressing = true; try { if (el) el.click(); } finally { pressing = false; } }

    B.text.onclick = function () { toggle(tSheet, B.text); };
    B.more.onclick = function () { toggle(mSheet, B.more); };
    B.saved.onclick = function () { closeSheets(); var o = wasOpen.saved; wasOpen = {}; if (!o) setTimeout(press, 0, "saved"); };
    B.quiz.onclick = function () { closeSheets(); press("quiz"); };
    B.scroll.onclick = function () { closeSheets(); if (window.AIListen) window.AIListen.close(); press("scroll"); };
    /* Listen: only where there is something to read, and only on a device that can speak */
    if (LISTEN && window.speechSynthesis && (document.getElementById("app") || document.getElementById("reviewBtn"))) {
      var sc = document.createElement("script"); sc.src = LISTEN;
      sc.onload = function () {
        if (!window.AIListen) return;
        window.AIListen.mount(sh, function (on) {
          B.listen.classList.toggle("on", on); B.listen.querySelector(".i").innerHTML = svg(on ? "stop" : "listen"); B.listen.querySelector(".l").textContent = on ? "Stop" : "Listen";
        });
        B.listen.hidden = false; B.listen.onclick = function () { closeSheets(); window.AIListen.toggle(); };
      };
      document.head.appendChild(sc);
    }
    mSheet.addEventListener("click", function (e) {
      var b = e.target.closest("[data-a]"); if (!b) return;
      var a = b.dataset.a; press(a); sync();
      if (a !== "star") closeSheets();
    });

    var pct = tSheet.querySelector(".pct"), steps = tSheet.querySelectorAll("[data-d]");
    function paintSize() {
      var i = SIZES.indexOf(size); pct.textContent = Math.round(size * 100) + "%";
      steps[0].disabled = i === 0; steps[1].disabled = i === SIZES.length - 1;
    }
    paintSize();
    var looks = tSheet.querySelectorAll("[data-look]"), T0 = window.AITheme;
    function paintLook() { looks.forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.look === T0.get()); }); }
    if (T0) { paintLook(); T0.on(paintLook); B.text.addEventListener("click", paintLook); }
    else { tSheet.querySelector(".look").hidden = tSheet.querySelector(".tip").hidden = true; }
    tSheet.addEventListener("click", function (e) {
      var l = e.target.closest("[data-look]"); if (l) { T0.set(l.dataset.look); paintLook(); return; }
      var b = e.target.closest("[data-d]"); if (!b) return;
      var i = SIZES.indexOf(size) + +b.dataset.d; if (i < 0 || i >= SIZES.length) return;
      /* keep the line being read where it is */
      var x = innerWidth / 2, el = null;
      for (var y = 120; y < innerHeight / 2 && !el; y += 30) {
        var hit = document.elementFromPoint(x, y); el = hit && hit.closest("p,li,h1,h2,h3,pre,td");
      }
      var top = el && el.getBoundingClientRect().top;
      size = SIZES[i]; applySize(); paintSize();
      if (el) window.scrollBy({ top: el.getBoundingClientRect().top - top, behavior: "instant" });
      try { localStorage.setItem(KEY, size); } catch (err) {}
      window.dispatchEvent(new Event("resize"));   // charts and drawn highlights measure the page again
    });

    document.addEventListener("click", function (e) { if (!pressing && e.target !== host) closeSheets(); }, true);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeSheets(sh.activeElement); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
})();
