/* mistake-store.js — Commonplace · Python. One view over every mistake list.

   Reads, and never rewrites or deletes, what each surface already saves:
     drill  lsd:bank                                  lesson drills ("Bank it")
     panel  commonplace_practice_<x>_bank,
            commonplace_pypractice_bank               Practice tab ("Save to bank")
     set    commonplace_practice_set_<set>_bank       practice/set.html
     cloud  Supabase commonplace_mistakes             the signed-in account
   The only key written here is mb:resolved  { drillEntryId: resolvedAtMs }, because
   lsd:bank entries have no resolved flag of their own. A miss banked again after
   that time opens again. */
window.MistakeStore = (function () {
  "use strict";
  var DONE = "mb:resolved";

  function json(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) || d : d; } catch (e) { return d; } }
  function text(html) {
    if (!html) return "";
    return new DOMParser().parseFromString(String(html), "text/html").body.textContent;
  }
  function cap(s) { s = String(s || ""); return s.charAt(0).toUpperCase() + s.slice(1); }
  function values(o) { return Object.keys(o || {}).map(function (k) { return o[k]; }).filter(Boolean); }

  function drills(out) {
    var latest = {}, done = json(DONE, {}), list = json("lsd:bank", []);
    (Array.isArray(list) ? list : []).forEach(function (e) {
      if (e && e.id && (!latest[e.id] || (e.at || 0) > (latest[e.id].at || 0))) latest[e.id] = e;
    });
    values(latest).forEach(function (e) {
      if (done[e.id] >= (e.at || 0)) { out.resolved++; return; }
      var lesson = String(e.lesson || "");
      out.items.push({
        id: "drill|" + e.id, src: "drill", kind: "wrong", t: e.at || 0,
        title: text(e.name) || "Lesson drill", source: lesson.replace("_", ".") + " drill",
        snippet: String(e.code || "").replace(/\{\{\d+\}\}/g, "___"), fix: text(e.why),
        href: "lessons/Py_Lesson_" + lesson + ".html#sdrills",
        ref: { id: String(e.id), lesson: lesson, at: e.at || 0 }
      });
    });
  }

  var LABEL = { commonplace_practice_fund: "Fundamentals", commonplace_practice_rand: "Random Module",
    commonplace_practice_lib: "Data Libraries", commonplace_practice_days: "100 Days", commonplace_pypractice: "Warm-ups" };

  function practice(out) {
    var keys = [], i, k;
    for (i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i));
    keys.forEach(function (key) {
      var m = /^(commonplace_(?:practice_[a-z0-9_-]+|pypractice))_bank$/i.exec(key || "");
      if (!m) return;
      var prefix = m[1], set = (/^commonplace_practice_set_(.+)$/.exec(prefix) || [])[1];
      var att = json(prefix + "_attempts", {});
      values(json(key, {})).forEach(function (b) {
        if (b.resolved) { out.resolved++; if (b.mid) out.mids[b.mid] = 1; return; }
        var code = b.q || "";
        if (!code) (att[b.exId] || []).forEach(function (a) { if (a.t === b.t) code = a.q || ""; });
        out.items.push({
          id: prefix + "|" + b.key, src: set ? "set" : "panel", kind: "wrong", t: b.t || 0,
          title: b.title || b.exId || "Practice problem",
          source: set ? set.replace(/_/g, " ") : (LABEL[prefix] || "Practice"),
          snippet: code, fix: b.reason ? cap(b.reason) : "",
          href: set ? "practice/set.html?s=" + encodeURIComponent(set) + "#p-" + encodeURIComponent(b.exId) : "#practice",
          mid: b.mid || null,
          ref: { prefix: prefix, key: b.key, exId: b.exId }
        });
      });
    });
  }

  /* everything saved on this device: { items, resolved, mids } */
  function local() {
    var out = { items: [], resolved: 0, mids: {} };
    try { drills(out); } catch (e) {}
    try { practice(out); } catch (e) {}
    return out;
  }

  /* unresolved rows from the account; rejects when they can't be read */
  function cloud(sb) {
    return sb.from("commonplace_mistakes")
      .select("id, reason, created_at, exercise_id, commonplace_exercises(title), commonplace_attempts(code)")
      .eq("subject", "python").eq("resolved", false).order("created_at", { ascending: false })
      .then(function (r) { if (r.error) throw r.error; return r.data || []; });
  }

  /* rows = null when the account list isn't available (signed out, offline, error) */
  function merge(loc, rows) {
    var open = {}, mine = {}, items = [];
    (rows || []).forEach(function (r) { open[r.id] = 1; });
    loc.items.forEach(function (it) {
      /* saved here and already sent up, but no longer open there: it was fixed on the drill page or another device */
      if (rows && it.mid && !open[it.mid]) return;
      if (it.mid) mine[it.mid] = 1;
      items.push(it);
    });
    (rows || []).forEach(function (r) {
      if (mine[r.id] || loc.mids[r.id]) return;       // same mistake as a device entry
      var ex = r.commonplace_exercises || {}, at = r.commonplace_attempts || {};
      items.push({
        id: "cloud|" + r.id, src: "cloud", kind: "wrong", t: Date.parse(r.created_at) || 0,
        title: ex.title || "Untitled exercise", source: "Your account",
        snippet: String(at.code || "").replace(/\r\n/g, "\n"), fix: r.reason || "",
        href: "fundamentals/mistake-drill.html#m=" + encodeURIComponent(r.id)
      });
    });
    items.sort(function (a, b) { return a.t - b.t; });    // oldest first
    return items;
  }

  function resolveDrill(id) {
    var done = json(DONE, {});
    done[id] = Date.now();
    try { localStorage.setItem(DONE, JSON.stringify(done)); } catch (e) {}
  }

  return { local: local, cloud: cloud, merge: merge, resolveDrill: resolveDrill, text: text };
})();
