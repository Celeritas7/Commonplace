/* offline.js — the Study offline page (book/offline.html): saves the whole section on this device.
 *
 *   pages, python   the files in book/data/offline-files.js, into the cache study-sw.js serves from
 *   voice           the recorded sentences (clips.json + one mp3 each), into "aivoice-v1", which listen.js plays from
 *
 * "Saved" is always read from the cache itself, never from a remembered flag, so a stopped download goes on
 * where it was. "aivoice-v1" does not start with "aistudy-": study-sw.js deletes its own older caches by that name.
 */
(function () {
  "use strict";
  var PAGES = "aistudy-v4", VOICE = "aivoice-v1";   /* PAGES: VERSION in study-sw.js */
  var CLIPS = window.AI_CLIPS_BASE || "https://ulgrfumbwjovbjzjiems.supabase.co/storage/v1/object/public/vocabulary-assets/commonplace/ai_study/";
  var ROOT = new URL("../../", document.currentScript.src).href, LIST = window.AI_OFFLINE || { pages: [], python: [] };
  var P = [
    { id: "pages", name: "Chapters and notes", sub: "All 18 chapters, the study notes, questions, search and the data files.", at: 6 },
    { id: "python", name: "Python", sub: "Runs the code: NumPy, pandas, scikit-learn, Matplotlib and more.", at: 2 },
    { id: "voice", name: "Recorded voice", sub: "Ava reading every chapter and note, for Listen.", at: 8 }
  ];
  function $(id) { return document.getElementById(id); }
  function mb(n) { return n >= 1e7 ? Math.round(n / 1e6) + " MB" : (n / 1e6).toFixed(1) + " MB"; }
  var busy = false, all = $("all"), msg = $("msg");

  $("packs").innerHTML = P.map(function (p) {
    return '<section class="card"><h2>' + p.name + '</h2><p class="dim">' + p.sub + '</p><p class="st mono" id="s-' + p.id + '"><span>Checking…</span><span></span></p>' +
      '<progress id="g-' + p.id + '" value="0" max="1" aria-label="' + p.name + '"></progress><p class="err" id="e-' + p.id + '" role="alert" hidden></p><button type="button" class="b" id="b-' + p.id + '" disabled>Download</button></section>';
  }).join("");

  /* ---------- what there is, and what is saved ---------- */
  function clipsJson(fresh) {
    var url = CLIPS + "clips.json";
    return caches.open(VOICE).then(function (c) {
      var net = fetch(url, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error("The list of recordings did not load (" + r.status + ")."); return r; });
      return net.then(function (r) { return r.clone().json().then(function (m) { return { m: m, res: r }; }); })
        .catch(function (e) { if (fresh) throw e; return c.match(url).then(function (r) { return r ? r.json().then(function (m) { return { m: m }; }) : null; }); });
    });
  }
  function keys(name) { return caches.open(name).then(function (c) { return c.keys(); }).then(function (k) { var o = {}; k.forEach(function (r) { o[r.url] = 1; }); return o; }); }
  function look(p) {
    if (p.id !== "voice") return keys(PAGES).then(function (have) {
      p.files = LIST[p.id].map(function (f) { return { url: new URL(f[0], ROOT).href, n: f[1] }; });
      p.total = p.files.reduce(function (a, f) { return a + f.n; }, 0);
      p.todo = p.files.filter(function (f) { return !have[f.url]; });
    });
    return Promise.all([clipsJson(), keys(VOICE)]).then(function (r) {
      p.files = null; if (!r[0] || !r[0].m.dir) return;
      p.files = (r[0].m.clips || []).map(function (h) { return { url: CLIPS + encodeURIComponent(r[0].m.dir) + "/" + h + ".mp3", n: 1 }; });
      p.total = p.files.length; p.todo = p.files.filter(function (f) { return !r[1][f.url]; });
      /* the list is saved last, so without it Listen would not know the clips are here */
      p.list = !r[1][CLIPS + "clips.json"];
    });
  }
  function ready(p) { return !!(p.files && p.files.length && !p.todo.length && !p.list); }
  function size(p) { return p.id === "voice" ? p.total + " sentences, about " + Math.round(p.total * .026) + " MB" : mb(p.total); }
  function show(p) {
    var s = $("s-" + p.id), b = $("b-" + p.id), ok = ready(p), none = !p.files || !p.files.length;
    var left = none ? 0 : p.todo.reduce(function (a, f) { return a + f.n; }, 0);
    s.className = "st mono" + (ok ? " ok" : "");
    s.firstChild.textContent = none ? "Needs internet" : ok ? "✓ Saved" : left < p.total ? "Partly saved" : "Not saved yet";
    s.lastChild.textContent = none ? "" : size(p);
    $("g-" + p.id).value = none ? 0 : ok ? 1 : 1 - left / p.total;
    b.textContent = ok ? "Check for updates" : left < p.total ? "Go on" : "Download";
    b.hidden = ok && p.id === "python"; b.disabled = busy || (none && p.id !== "voice");
  }
  function check() {
    return Promise.all(P.map(function (p) { return look(p).then(function () { show(p); }); })).then(function () {
      var ok = P.every(ready); all.disabled = busy || ok; all.textContent = ok ? "✓ Everything is saved" : P.some(function (p) { return p.files && p.todo.length < p.files.length; }) ? "Download the rest" : "Download everything";
      if (ok && !busy) msg.textContent = "Ready. You can turn Wi-Fi off and open any chapter or note.";
      return ok;
    });
  }

  /* ---------- download ---------- */
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function get(url, tries) {
    return fetch(url, { cache: url.indexOf(CLIPS) === 0 ? "reload" : "no-cache" }).then(function (r) {
      if (!r.ok) throw new Error(url.split("/").pop() + " did not load (" + r.status + ").");
      /* a hotel's or café's sign-in page answers 200 for everything */
      if (/text\/html/.test(r.headers.get("content-type") || "") && !/\.html$/.test(url)) throw new Error("The network sent a sign-in page instead of the file.");
      return r.arrayBuffer().then(function (b) { return new Response(b, { headers: { "Content-Type": r.headers.get("content-type") || "application/octet-stream" } }); });
    }).catch(function (e) { if (tries > 1 && navigator.onLine !== false) return wait(1500).then(function () { return get(url, tries - 1); }); throw e; });
  }
  function run(p) {
    var err = $("e-" + p.id), refresh = ready(p), list = null; err.hidden = true;
    return (p.id === "voice" ? clipsJson(true).then(function (r) { list = r; return look(p); }) : look(p)).then(function () {
      if (p.id === "voice" && !p.files) throw new Error("No recordings were found.");
      return caches.open(p.id === "voice" ? VOICE : PAGES);
    }).then(function (c) {
      var todo = (refresh && p.id === "pages" ? p.files : p.todo).slice(), sum = todo.reduce(function (a, f) { return a + f.n; }, 0), done = refresh ? 0 : p.total - sum, end = refresh ? sum : p.total, stop = null;
      function tell() {
        $("s-" + p.id).className = "st mono"; $("s-" + p.id).firstChild.textContent = "Saving…";
        $("s-" + p.id).lastChild.textContent = p.id === "voice" ? done + " of " + end : mb(done) + " of " + mb(end); $("g-" + p.id).value = end ? done / end : 1;
      }
      function next() {
        var f = todo.shift(); if (!f || stop) return Promise.resolve();
        return get(f.url, 3).then(function (r) { return c.put(f.url, r); }).then(function () { done += f.n; tell(); return next(); }, function (e) { stop = stop || e; });
      }
      tell();
      var lanes = []; for (var i = 0; i < p.at; i++) lanes.push(next());
      return Promise.all(lanes).then(function () {
        if (stop) throw stop;
        if (!list) return;
        /* now the list itself; and clips of sentences that changed are no longer needed */
        var keep = {}; p.files.forEach(function (f) { keep[f.url] = 1; }); keep[CLIPS + "clips.json"] = 1;
        return c.put(CLIPS + "clips.json", list.res).then(function () { return c.keys(); }).then(function (k) { return Promise.all(k.map(function (r) { return keep[r.url] ? null : c.delete(r); })); });
      });
    }).catch(function (e) {
      err.textContent = e && e.name === "QuotaExceededError" ? "This device is out of space for websites. Free some space, then go on." :
        navigator.onLine === false || e instanceof TypeError ? "The connection dropped. What is saved stays: press the button to go on." : String(e && e.message || e);
      err.hidden = false; throw e;
    });
  }
  function start(packs) {
    if (busy) return; busy = true;
    document.querySelectorAll(".b").forEach(function (b) { b.disabled = true; });
    msg.textContent = "Saving. Keep this page open.";
    var lock = null, bad = false;
    if (navigator.wakeLock) navigator.wakeLock.request("screen").then(function (l) { lock = l; if (!busy) l.release(); }, function () {});
    var keep = navigator.storage && navigator.storage.persist ? navigator.storage.persist().catch(function () {}) : Promise.resolve();
    keep.then(function () { return packs.reduce(function (a, p) { return a.then(function () { return run(p).catch(function () { bad = true; }); }); }, Promise.resolve()); })
      .then(function () { busy = false; if (lock) lock.release(); return check(); })
      .then(function (ok) { msg.textContent = bad ? "Not everything is saved yet. Press the button to go on." : ok ? "Done. Turn Wi-Fi off and open any chapter or note to try it." : "Saved."; })
      .catch(fail);
  }
  function fail(e) { busy = false; msg.textContent = "Saving is not possible here: " + (e && e.message || e); }

  if (!window.caches || !navigator.serviceWorker) { fail("open the site in Safari, Chrome or Edge, not in a private window."); return; }
  P.forEach(function (p) { $("b-" + p.id).onclick = function () { start([p]); }; });
  all.onclick = function () { start(P.filter(function (p) { return !ready(p); })); };
  addEventListener("online", function () { if (!busy) check().catch(fail); });
  check().catch(fail);
})();
