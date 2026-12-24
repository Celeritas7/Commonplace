/* mistake-bank.js — Commonplace · Python. Wires the Mistake Bank tab on index.html:
   list = js/mistake-store.js, drawing = js/mistake-bank-tab.js.
   Lesson drills and Practice tab problems are re-solved inside the tab; practice-set
   and account mistakes open on the page that already drills them. */
(function () {
  "use strict";
  var Store = window.MistakeStore, Tab = window.MistakeBankTab;
  var list = document.getElementById("mb-list"), solve = document.getElementById("mb-solve");
  if (!Store || !Tab || !list || !solve) return;

  var sb = window.sb && !window.sb.__offline ? window.sb : null;
  var user = null, rows = null, state = sb ? "ok" : "off", items = [], queue = [], engine = null, asked = 0;

  function snapshot() {
    var loc = Store.local();
    items = Store.merge(loc, rows);
    window.__mistakes = items;                          // js/today.js counts these
    return { items: items, resolved: loc.resolved, signedIn: !!user, email: user && user.email, cloud: state };
  }
  function refresh() {
    Tab.update(snapshot());
    window.dispatchEvent(new Event("mistakes:change"));
  }
  function loadCloud() {
    var n = ++asked;
    if (!sb || !user) { rows = null; state = sb ? "ok" : "off"; refresh(); return; }
    state = "loading"; refresh();
    Store.cloud(sb).then(function (r) { if (n === asked) { rows = r; state = "ok"; refresh(); } },
      function () { if (n === asked) { rows = null; state = navigator.onLine === false ? "off" : "error"; refresh(); } });
  }

  /* ---------- re-solving inside the tab ---------- */
  function back() {
    queue = []; solve.hidden = true; solve.innerHTML = ""; list.hidden = false; refresh();
  }
  function nextInQueue() { var it = queue.shift(); if (!it || !open(it)) back(); }

  function open(it) {
    if (it.src === "panel") return openPanel(it);
    if (it.src === "drill") { openDrill(it); return true; }
    return false;
  }
  function openPanel(it) {
    var CP = window.CommonplacePractice;
    if (!CP || !CP.mountBank) return false;
    if (!engine) {
      var box = document.createElement("div");
      engine = { box: box, api: CP.mountBank({ root: box, onExit: function () {
        /* solved -> carry on down the queue; quit -> back to the list */
        var still = Store.local().items.some(function (x) { return x.id === engine.id; });
        if (still) back(); else nextInQueue();
      } }) };
    }
    engine.id = it.id;
    solve.innerHTML = ""; solve.appendChild(engine.box);
    if (!engine.api.drill(it.ref.prefix, it.ref.key)) return false;
    list.hidden = true; solve.hidden = false; window.scrollTo(0, 0);
    return true;
  }

  function script(src) {
    return new Promise(function (ok, no) {
      var s = document.createElement("script"); s.src = src; s.onload = ok;
      s.onerror = function () { s.remove(); no(); }; document.head.appendChild(s);
    });
  }
  var fdReady = null;
  function loadFD() {
    if (window.FD) return Promise.resolve();
    if (!document.getElementById("mb-drill-css")) {
      var l = document.createElement("link"); l.id = "mb-drill-css"; l.rel = "stylesheet"; l.href = "lib/lesson-drills.css"; document.head.appendChild(l);
    }
    return fdReady || (fdReady = script("lib/random/fd.js").catch(function (e) { fdReady = null; throw e; }));
  }
  /* each lib/drills/<lesson>.js sets the same global, so load them one at a time */
  var sets = {}, chain = Promise.resolve();
  function drillData(lesson) {
    var p = chain.then(function () {
      if (sets[lesson]) return sets[lesson];
      window.LESSON_DRILL_DATA = null;
      return script("lib/drills/" + lesson + ".js").then(function () { return (sets[lesson] = window.LESSON_DRILL_DATA); });
    });
    chain = p.catch(function () {});
    return p;
  }

  function openDrill(it) {
    list.hidden = true; solve.hidden = false;
    solve.innerHTML = '<p class="sec-desc">Loading the drill…</p>';
    window.scrollTo(0, 0);
    var part = it.ref.id.split(":"), slot = part[part.length - 1], name = part.slice(1, -1).join(":");
    Promise.all([loadFD(), drillData(it.ref.lesson)]).then(function (r) {
      var f = (r[1] || []).filter(function (x) { return x.name === name; })[0], d = f && f[slot];
      if (!d) throw new Error("gone");
      if (solve.hidden) return;
      solve.innerHTML = '<div class="lsd" style="background:var(--lsd-card);border-radius:12px;padding:14px">'
        + '<span class="lsd-name"></span><h3 class="lsd-title"></h3><p class="lsd-concept"></p>'
        + '<div class="drill"><div id="mb-q"></div></div>'
        + '<div class="lsd-nav" style="display:flex;gap:8px;margin-top:12px"><button type="button" class="fd-btn" data-a="back">&larr; Back to the bank</button></div></div>';
      solve.querySelector(".lsd-name").textContent = it.source;
      solve.querySelector(".lsd-title").innerHTML = f.title;          // our own drill files, not saved data
      solve.querySelector(".lsd-concept").innerHTML = f.concept || "";
      var spec = {}, k; for (k in d) spec[k] = d[k];
      spec.id = it.ref.id;
      spec.onDone = function (ok) {
        if (!ok) return;
        Store.resolveDrill(it.ref.id);
        var b = document.createElement("button"); b.type = "button"; b.className = "fd-btn pri";
        b.textContent = queue.length ? "Next mistake →" : "Finish ✓"; b.onclick = nextInQueue;
        solve.querySelector(".lsd-nav").appendChild(b);
      };
      (d.blanks ? window.FD.cloze : window.FD.mcq)(solve.querySelector("#mb-q"), spec);
      /* "Bank it" is meaningless here: it is already in the bank */
      var st = document.createElement("style"); st.textContent = "#mb-q .fd-btn.bank{display:none}"; solve.querySelector(".lsd").appendChild(st);
      solve.querySelector('[data-a="back"]').onclick = back;
    }).catch(function () {
      queue = [];
      if (solve.hidden) return;
      solve.innerHTML = '<p class="sec-desc">This drill couldn’t be loaded here. <a href="' + encodeURI(it.href) + '">Open it in the lesson</a>.</p>'
        + '<button type="button" class="pmb-btn pmb-btn-ghost">Back to the bank</button>';
      solve.querySelector("button").onclick = back;
    });
  }

  var data = snapshot();
  data.onResolve = function (it) { queue = []; return open(it); };
  data.onDrillAll = function () {
    queue = items.filter(function (x) { return x.src === "drill" || x.src === "panel"; });
    nextInQueue();
  };
  data.onSignIn = function (email) {
    if (!sb) return Promise.resolve("you're offline");
    return sb.auth.signInWithOtp({ email: email, options: { emailRedirectTo: location.href.split("#")[0] } })
      .then(function (r) { return r.error ? r.error.message : ""; }, function (e) { return e.message; });
  };
  Tab.mount(list, data);
  window.__bank = { render: function () { if (solve.hidden) loadCloud(); } };   // index.html calls this on opening the tab

  if (sb) {
    sb.auth.onAuthStateChange(function (_e, session) {
      var u = session ? session.user : null, changed = (u && u.id) !== (user && user.id);
      user = u;
      if (changed) setTimeout(loadCloud, 0);          // never query from inside the auth callback
    });
  }
  window.addEventListener("storage", function () { if (solve.hidden) refresh(); });
  document.addEventListener("visibilitychange", function () { if (!document.hidden && solve.hidden) loadCloud(); });
  window.addEventListener("pageshow", function (e) { if (e.persisted) { back(); loadCloud(); } });
  if (location.hash === "#bank") loadCloud(); else refresh();
})();
