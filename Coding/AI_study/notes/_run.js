/* _run.js — small Run boxes inside a note, next to the idea they show.
 *
 * In the note, straight after the paragraph's closing tag (no space or line break before it):
 *   <div class="nrun" data-id="normal-eq" data-title="…" data-try="…"><script type="text/x-python">
 *   …code…
 *   </script></div>
 * and once, at the end of the page:  <script src="../_run.js"></script>
 *
 *   - Every run is a fresh program: a box never depends on another box. Only print() and plots show.
 *   - ■ Stop ends the worker (_run-worker.js); the next run starts Python again.
 *   - What you change is kept on this device: localStorage aistudy.run.v1:<note file> = {id: code}.
 *     Reset puts the note's own code back, and Undo brings yours back.
 *   - The box lives in a shadow root on purpose: extras.js finds saved highlights and bookmarks by the
 *     page's text, and any text added here would move them. Do not write text inside div.nrun.
 */
(function () {
  "use strict";
  if (window.__noteRun || !Element.prototype.attachShadow) return;
  window.__noteRun = 1;
  var ME = document.currentScript && document.currentScript.src; if (!ME) return;
  var WORKER = new URL("_run-worker.js", ME).href, BASE = new URL("../../../_lib/pyodide/", ME).href;
  var KEY = "aistudy.run.v1:" + location.pathname.split("/").pop();
  var coarse = !!(window.matchMedia && matchMedia("(pointer:coarse)").matches);

  function read() { try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { return {}; } }
  function keep(id, code) {
    try {
      var d = read(); if (code === null) delete d[id]; else d[id] = code;
      if (Object.keys(d).length) localStorage.setItem(KEY, JSON.stringify(d)); else localStorage.removeItem(KEY);
    } catch (e) {}
  }

  /* ---------- one worker for the page, one run at a time ---------- */
  var w = null, up = null, cur = null, count = 0;
  function kill() { if (w) w.terminate(); w = up = null; }
  function start() {
    if (up) return up;
    var me = w = new Worker(WORKER);
    return (up = new Promise(function (ok, no) {
      var live = false;
      function fail(m) { if (me !== w) return; kill(); no(new Error(m)); }
      me.onmessage = function (e) {
        var m = e.data || {}; if (me !== w) return;
        if (m.t === "ready") { live = true; ok(); }
        else if (m.t === "loadfail") fail(m.message);
        else if (cur && m.id === cur.id) cur.on(m);
      };
      me.onerror = function (ev) {
        if (ev && ev.preventDefault) ev.preventDefault();
        if (!live) return fail("the Python worker did not start");
        if (me === w && cur) cur.on({ t: "crash" });
      };
      me.postMessage({ t: "init", base: BASE });
    }));
  }

  var MONO = "ui-monospace,Menlo,Consolas,monospace";
  var CSS = [
    ":host{display:block;font-size-adjust:none;margin:1rem 0 1.4rem;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:var(--text)}",
    "*{box-sizing:border-box}[hidden]{display:none!important}",
    ".box{border:1px solid var(--border);border-left:4px solid var(--code,var(--accent));border-radius:10px;overflow:hidden;background:var(--code-bg)}",
    ".top{padding:.6rem .9rem .5rem;background:var(--surface);border-bottom:1px solid var(--border);font-size:.95rem;font-weight:600;line-height:1.4}",
    "textarea{display:block;width:100%;margin:0;padding:.7rem .9rem;border:0;resize:none;overflow:auto hidden;white-space:pre;background:transparent;color:var(--text);caret-color:var(--accent);font:400 " + (coarse ? "16px" : "14px") + "/1.55 " + MONO + ";tab-size:4}",
    "textarea:focus{outline:2px solid var(--accent);outline-offset:-2px}",
    "button{flex:0 0 auto;font:600 .88rem/1 inherit;font-family:inherit;min-height:" + (coarse ? 44 : 34) + "px;padding:0 .9rem;border-radius:8px;border:1px solid var(--border);background:var(--surface);color:var(--text);cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}",
    "button:hover{border-color:var(--accent)}button:focus-visible,summary:focus-visible,.out:focus-visible{outline:2px solid var(--accent);outline-offset:2px}",
    ".go{background:var(--accent);border-color:var(--accent);color:var(--on-acc,#fff);min-width:5.4rem}.stop{background:#b3123a;border-color:#b3123a;color:#fff;min-width:5.4rem}",
    ".bar{display:flex;align-items:center;gap:.6rem;padding:.5rem .9rem;border-top:1px solid var(--border)}",
    ".say{flex:1 1 auto;min-width:0;font-size:.85rem;line-height:1.35;color:var(--muted)}",
    ".keys{display:flex;gap:6px;overflow-x:auto;padding:0 .9rem .5rem;scrollbar-width:none}.keys::-webkit-scrollbar{display:none}",
    ".keys button{min-width:44px;padding:0 .6rem;font-family:" + MONO + "}",
    ".try{margin:0;padding:.55rem .9rem .65rem;border-top:1px solid var(--border);background:var(--surface);font-size:.9rem;line-height:1.5}.try b{color:var(--tip,#2e8b57)}",
    ".res{border-top:1px solid var(--border);background:var(--surface)}",
    ".out{margin:0;padding:.7rem .9rem;max-height:340px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;font:400 13.5px/1.55 " + MONO + "}",
    ".out .e{color:var(--muted)}",
    "img{display:block;width:100%;max-width:640px;height:auto;margin:0 auto;padding:.4rem;background:#fff}",
    ".err{padding:.7rem .9rem;border-left:4px solid var(--imp,#d32f4b)}.err b{display:block;color:var(--imp,#d32f4b);font-size:.95rem;line-height:1.45;overflow-wrap:anywhere}",
    ".err code{display:block;margin:.35rem 0 0;font:400 13.5px/1.5 " + MONO + ";overflow-wrap:anywhere}",
    ".err summary{cursor:pointer;font-size:.85rem;color:var(--muted);padding:.4rem 0;min-height:" + (coarse ? "44px;padding-top:.8rem" : "0") + "}",
    ".err pre{margin:0;overflow-x:auto;font:400 12.5px/1.5 " + MONO + "}"
  ].join("\n");
  var KEYS = [["⇥", "    ", "Indent"], [":", ":"], ["( )", "()"], ["[ ]", "[]"], ["=", "="], ["_", "_"], ["' '", "''"], ["#", "# "], [".", "."], [",", ", "]];

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }

  function mount(host) {
    var src = host.querySelector("script[type='text/x-python']"), id = host.dataset.id; if (!src || !id) return;
    var own = src.textContent.replace(/^\n/, "").replace(/\s+$/, ""), title = host.dataset.title || "Try it";
    var root = host.attachShadow({ mode: "open" });
    root.innerHTML = "<style>" + CSS + '</style><div class="box" role="group"><div class="top"></div>' +
      '<textarea wrap="off" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off"></textarea>' +
      '<div class="bar"><button type="button" class="go">▶ Run</button><button type="button" class="stop" hidden>■ Stop</button>' +
      '<span class="say" role="status"></span><button type="button" class="reset" hidden>Reset</button></div>' +
      '<div class="keys" hidden></div>' + /* under the bar: when it goes away, ▶ Run must not move from under the finger */
      '<div class="res" hidden></div><p class="try" hidden><b>Try:</b> <span></span></p></div>';
    var $ = function (s) { return root.querySelector(s); };
    var ta = $("textarea"), go = $(".go"), stop = $(".stop"), say = $(".say"), res = $(".res"), reset = $(".reset"), keys = $(".keys");
    $(".top").textContent = title; $(".box").setAttribute("aria-label", title); ta.setAttribute("aria-label", "Python code: " + title);
    if (host.dataset.try) { $(".try").hidden = false; $(".try span").textContent = host.dataset.try; }
    if (!coarse) go.title = "Ctrl+Enter";
    /* the page's own shortcuts (scroll pacer, quiz) must not fire while typing here */
    ["keydown", "keyup", "keypress"].forEach(function (t) { host.addEventListener(t, function (e) { e.stopPropagation(); }); });

    /* ---- editing ---- */
    var gone = null;
    function button() { reset.hidden = gone === null && ta.value === own; reset.textContent = gone !== null ? "Undo" : "Reset"; }
    function fit() { ta.style.height = "auto"; ta.style.height = ta.scrollHeight + (ta.offsetHeight - ta.clientHeight) + "px"; }
    function changed() {
      if (/[“”‘’]/.test(ta.value)) { /* phones type curly quotes, which Python refuses */
        var a = ta.selectionStart, b = ta.selectionEnd;
        ta.value = ta.value.replace(/[“”]/g, '"').replace(/[‘’]/g, "'"); ta.setSelectionRange(a, b);
      }
      gone = null; keep(id, ta.value === own ? null : ta.value); button(); fit();
    }
    function type(text, back) { /* through execCommand, so the browser's own undo keeps working */
      ta.focus(); var ok = false; try { ok = document.execCommand("insertText", false, text); } catch (e) {}
      if (!ok) { ta.setRangeText(text, ta.selectionStart, ta.selectionEnd, "end"); changed(); }
      if (back) ta.setSelectionRange(ta.selectionStart - back, ta.selectionStart - back);
    }
    function before() { var v = ta.value.slice(0, ta.selectionStart); return v.slice(v.lastIndexOf("\n") + 1); }
    ta.addEventListener("input", changed);
    ta.addEventListener("beforeinput", function (e) {
      if (!e.cancelable || e.isComposing || (e.inputType !== "insertLineBreak" && e.inputType !== "insertParagraph")) return;
      var l = before(); e.preventDefault(); type("\n" + l.match(/^ */)[0] + (/:\s*(#.*)?$/.test(l) ? "    " : ""));
    });
    ta.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run(); }
      else if (e.key === "Escape") ta.blur(); /* then Tab moves on to Run */
      else if (e.key === "Tab" && !e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); type("    "); }
    });
    if (coarse) {
      ta.addEventListener("focus", function () { keys.hidden = false; });
      ta.addEventListener("blur", function () { keys.hidden = true; });
      KEYS.forEach(function (k) {
        var b = el("button", "", k[0]); b.type = "button"; b.tabIndex = -1; b.setAttribute("aria-label", k[2] || "Type " + k[1].trim());
        b.addEventListener("pointerdown", function (e) { e.preventDefault(); }); /* keep the keyboard and the caret */
        b.addEventListener("mousedown", function (e) { e.preventDefault(); });
        b.onclick = function () { type(k[1], /^(\(\)|\[\]|'')$/.test(k[1]) ? 1 : 0); };
        keys.appendChild(b);
      });
    }
    reset.onclick = function () {
      var back = gone; if (back !== null) { ta.value = back; gone = null; } else { gone = ta.value; ta.value = own; }
      keep(id, ta.value === own ? null : ta.value); button(); fit();
    };

    /* ---- running ---- */
    function run() {
      var code = ta.value; if (!code.trim()) { say.textContent = "There is no code to run."; return; }
      if (cur) cur.end("Stopped: another box is running.", true);
      var me, out = el("pre", "out"), t0 = 0, slow = 0, ended = false;
      out.tabIndex = 0; out.setAttribute("aria-label", "Output");
      /* the last result stays, dimmed, until the new one arrives, so the page does not jump */
      var fresh = false;
      function clear() { if (fresh) return; fresh = true; res.style.opacity = ""; res.textContent = ""; res.appendChild(out); out.hidden = true; res.hidden = false; }
      function finish(msg) {
        if (ended) return; ended = true; clearTimeout(slow); if (cur === me) cur = null;
        go.hidden = false; stop.hidden = true; say.textContent = msg; clear();
        if (out.hidden && res.childNodes.length === 1) res.hidden = true;
      }
      me = cur = {
        id: ++count,
        end: function (msg) { kill(); finish(msg); },
        on: function (m) {
          if (m.t === "say") say.textContent = m.s.length > 60 ? m.s.slice(0, 58) + "…" : m.s;
          else if (m.t === "started") {
            t0 = performance.now(); say.textContent = "Running…";
            slow = setTimeout(function () { if (!ended) say.textContent = "Still running. Press Stop if it never ends."; }, 8000);
          }
          else if (m.t === "text") {
            clear(); out.hidden = false;
            var l = out.lastChild, c = m.kind === "err" ? "e" : "";
            if (l && l.className === c) l.textContent += m.s; else out.appendChild(el("span", c, m.s));
            out.scrollTop = out.scrollHeight;
          }
          else if (m.t === "limit") finish("Stopped: it printed more than 20,000 characters. Is there a loop that never ends?");
          else if (m.t === "crash") { kill(); finish("Python stopped working on that. Press Run to try again."); }
          else if (m.t === "done") {
            clear();
            var bad = m.error ? JSON.parse(m.error) : null, s = (performance.now() - t0) / 1000;
            (m.figs || []).forEach(function (f, i) { var g = new Image(); g.alt = "Plot " + (i + 1) + ": " + title; g.src = "data:image/png;base64," + f; res.appendChild(g); });
            if (bad) {
              var d = el("div", "err"); d.appendChild(el("b", "", (bad.line ? "Line " + bad.line + " · " : "") + bad.head));
              if (bad.code) d.appendChild(el("code", "", bad.code));
              var x = el("details"); x.appendChild(el("summary", "", "Full error message")); x.appendChild(el("pre", "", bad.trace)); d.appendChild(x);
              res.appendChild(d);
            }
            finish(bad ? "Stopped by an error" + (bad.line ? " on line " + bad.line + "." : ".") :
              out.hidden && !(m.figs || []).length ? "It ran, but printed nothing. Use print() to see a value." : "Done" + (s >= 1 ? " in " + s.toFixed(1) + " s." : "."));
          }
        }
      };
      go.hidden = true; stop.hidden = false; res.style.opacity = res.hidden ? "" : ".45";
      say.textContent = up ? "Running…" : "Starting Python… the first run takes longest.";
      start().then(function () { if (cur === me) w.postMessage({ t: "run", id: me.id, src: code }); }, function () {
        if (cur === me) finish(navigator.onLine === false ? "Python is not saved on this device yet. Run a box once while online." : "Python did not load. Check the connection, then press Run again.");
      });
      stop.onclick = function () { me.end("Stopped."); go.focus(); };
    }
    go.onclick = run;

    var saved = read()[id]; ta.value = typeof saved === "string" ? saved : own; button(); fit();
    addEventListener("resize", fit);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  }

  document.querySelectorAll(".nrun").forEach(mount);
  addEventListener("pagehide", function () { if (cur) cur.end("Stopped."); });
})();
