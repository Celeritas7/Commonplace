/* Commonplace · account sync for the study layer (extras.js): highlights, "unclear" marks, notes (cpx.marks)
   and reading bookmarks (cpx.resume). Phase 1: ★ saved pages and lesson ⚑ flags stay on the device.
   Table: commonplace_study_marks (supabase/commonplace_study_marks.sql), same project and sign-in as the gate.
   Until that table exists, or while signed out or offline, marks simply stay on this device as before.

   localStorage stays the working copy. cpx.sync keeps, beside it:
     base  what each mark looked like at the last sync (tells "changed here" from "changed elsewhere")
     del   marks you removed yourself (written by extras.js). Nothing else is ever treated as a deletion,
           so cleared or replaced browser data is filled back in from the account. */
(function (root) {
  'use strict';
  var STORES = { mark: 'cpx.marks', resume: 'cpx.resume' };
  var SYNC = 'cpx.sync', TABLE = 'commonplace_study_marks';

  /* ---------- merge (pure) ---------- */
  function canon(v) {
    if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(function (k) { return JSON.stringify(k) + ':' + canon(v[k]); }).join(',') + '}';
    return JSON.stringify(v === undefined ? null : v);
  }
  function snap(r) { return canon({ page: r.page, data: r.data }); }
  function joinText(a, b, sep) {
    a = a || ''; b = b || '';
    if (a.indexOf(b) >= 0) return a;
    if (b.indexOf(a) >= 0) return b;
    return a + sep + b;
  }
  var JOIN = { note: '\n—\n', label: ' / ' }; // typed by hand: keep both when two devices changed them
  function mergeData(mine, theirs, base) {
    var out = {};
    Object.keys(Object.assign({}, theirs, mine)).forEach(function (f) {
      var a = mine[f], b = theirs[f];
      if (canon(a) === canon(b)) out[f] = a;
      else if (base && canon(a) === canon(base[f])) out[f] = b;
      else if (base && canon(b) === canon(base[f])) out[f] = a;
      else if (JOIN[f]) out[f] = joinText(a, b, JOIN[f]);
      else out[f] = a === undefined ? b : a;
      if (out[f] === undefined) delete out[f];
    });
    return out;
  }
  /* local: {key: {page,data}}  remote: {key: {page,data,deleted,rev}}  base: {key: snap string}  del: {key: time}
     -> { set: {key: {page,data}}, remove: [key], push: [{key,page,data,deleted,rev}], base, del }
     rev null = not in the account yet. base/del are the new values, before any push has succeeded. */
  function plan(local, remote, base, del) {
    var out = { set: {}, remove: [], push: [], base: Object.assign({}, base), del: Object.assign({}, del) };
    function push(k, rec, deleted, rev) { out.push.push({ key: k, page: rec.page, data: rec.data, deleted: deleted, rev: rev }); }
    Object.keys(Object.assign({}, local, remote, base, del)).forEach(function (k) {
      var l = local[k], r = remote[k], b = base[k];
      if (l) delete out.del[k]; // it is here (again): not a deletion
      if (l && !r) push(k, l, false, null);
      else if (l && !r.deleted) {
        var ls = snap(l), rs = snap(r);
        if (ls === rs) out.base[k] = rs;
        else if (b === ls) { out.set[k] = { page: r.page, data: r.data }; out.base[k] = rs; }
        else if (b === rs) push(k, l, false, r.rev);
        else {
          var m = { page: l.page, data: mergeData(l.data, r.data, b ? JSON.parse(b).data : null) }, ms = snap(m);
          if (ms !== ls) out.set[k] = m;
          if (ms === rs) out.base[k] = rs; else push(k, m, false, r.rev);
        }
      } else if (l) { // removed on another device
        if (b === snap(l)) { out.remove.push(k); delete out.base[k]; }
        else push(k, l, false, r.rev); // edited here since, or never synced here: keep it
      } else if (r && !r.deleted) {
        if (del[k] && (!b || b === snap(r))) push(k, r, true, r.rev);
        else { out.set[k] = { page: r.page, data: r.data }; out.base[k] = snap(r); delete out.del[k]; }
      } else { delete out.base[k]; delete out.del[k]; }
    });
    return out;
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { plan: plan, mergeData: mergeData, snap: snap }; return; }
  if (root.__cpStudySync || location.protocol === 'file:') return;

  /* ---------- this browser ---------- */
  var SUPABASE_URL = 'https://wylxvmkcrexwfpjpbhyy.supabase.co';
  var SUPABASE_KEY = 'sb_publishable_e3pDOuxIdstaC7s0a680kQ_R10TrAyv';
  var SKEY = 'sb-wylxvmkcrexwfpjpbhyy-auth-token';
  var ME = document.currentScript.src;
  /* "/commonplace/Coding/…" on GitHub Pages and "/Coding/…" on serve.py are the same page */
  var SITE = decodeURIComponent(new URL('../', ME).pathname);
  function toPage(path) { return path.indexOf(SITE) === 0 ? path.slice(SITE.length) : path.replace(/^\//, ''); }

  function read(k) { var t = localStorage.getItem(k); return t ? JSON.parse(t) : {}; } // bad JSON throws: sync stops, nothing is overwritten
  function write(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
  function listAt(store, path) { // one page's marks, accepting the old one-bookmark-per-page form
    var v = store[path];
    if (!v) return [];
    return Array.isArray(v) ? v : [Object.assign({ id: 'r' + v.ts, color: 'green', label: '' }, v)];
  }
  function readLocal() {
    var stores = {}, recs = {}, where = {}, paths = {};
    Object.keys(STORES).forEach(function (kind) {
      stores[kind] = read(STORES[kind]);
      Object.keys(stores[kind]).forEach(function (path) {
        var page = toPage(path);
        paths[kind + ':' + page] = path;
        listAt(stores[kind], path).forEach(function (item) {
          if (!item || !item.id) return;
          var k = kind + ':' + item.id;
          recs[k] = { page: page, data: item }; where[k] = path;
        });
      });
    });
    return { stores: stores, recs: recs, where: where, paths: paths };
  }
  function apply(here, p) { // change only the marks the plan names
    var touched = {};
    function edit(k, rec) { // replace the mark in place, or add it at the end
      var kind = k.split(':')[0], id = k.slice(kind.length + 1);
      var path = here.where[k] || here.paths[kind + ':' + rec.page] || SITE + rec.page;
      var store = here.stores[kind], list = listAt(store, path).slice(), i = 0;
      while (i < list.length && !(list[i] && list[i].id === id)) i++;
      list[i] = rec.data;
      store[path] = list;
      touched[kind] = 1;
    }
    Object.keys(p.set).forEach(function (k) { edit(k, p.set[k]); });
    p.remove.forEach(function (k) {
      var kind = k.split(':')[0], path = here.where[k], store = here.stores[kind];
      var list = listAt(store, path).filter(function (x) { return !(x && kind + ':' + x.id === k); });
      if (list.length) store[path] = list; else delete store[path];
      touched[kind] = 1;
    });
    Object.keys(touched).forEach(function (kind) { write(STORES[kind], here.stores[kind]); });
    return Object.keys(touched).length > 0;
  }

  /* ---------- the account ---------- */
  var status = 'off';
  function setStatus(s) { status = s; document.dispatchEvent(new CustomEvent('cpx-sync-status')); }
  function client() { // the page's own Supabase client if there is one; none is made while signed out
    var have = root.__cpSupabase || (root.ReadingSync && root.ReadingSync.client);
    if (have) return Promise.resolve(have);
    if (!localStorage.getItem(SKEY)) return Promise.resolve(null);
    return new Promise(function (resolve) {
      function make() {
        try {
          resolve(root.__cpSupabase || (root.__cpSupabase = root.supabase.createClient(SUPABASE_URL, SUPABASE_KEY,
            { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })));
        } catch (e) { resolve(null); }
      }
      if (root.supabase && root.supabase.createClient) return make();
      var s = document.createElement('script'); s.src = new URL('supabase.js', ME).href;
      s.onload = make; s.onerror = function () { resolve(null); };
      document.head.appendChild(s);
    });
  }
  function fail(error) { var e = new Error(error.message || 'sync failed'); e.code = error.code; throw e; }
  function fetchAll(sb) {
    var all = [], N = 1000;
    function next(from) {
      return sb.from(TABLE).select('kind,mark_id,page,data,deleted,rev').order('kind').order('mark_id').range(from, from + N - 1)
        .then(function (res) {
          if (res.error) fail(res.error);
          all = all.concat(res.data);
          return res.data.length < N ? all : next(from + N);
        });
    }
    return next(0);
  }
  function row(uid, c) {
    var kind = c.key.split(':')[0];
    return { user_id: uid, kind: kind, mark_id: c.key.slice(kind.length + 1), page: c.page, data: c.data, deleted: c.deleted, rev: (c.rev || 0) + 1, updated_at: new Date().toISOString() };
  }
  function pushAll(sb, uid, changes) { // -> {done: [change], missed: n}; a row changed under us is left for the next run
    var fresh = changes.filter(function (c) { return c.rev === null; }), old = changes.filter(function (c) { return c.rev !== null; });
    var done = [], missed = 0, chain = Promise.resolve();
    for (var i = 0; i < fresh.length; i += 200) (function (batch) {
      chain = chain.then(function () {
        return sb.from(TABLE).upsert(batch.map(function (c) { return row(uid, c); }), { onConflict: 'user_id,kind,mark_id', ignoreDuplicates: true }).select('kind,mark_id')
          .then(function (res) {
            if (res.error) fail(res.error);
            var ok = {}; res.data.forEach(function (r) { ok[r.kind + ':' + r.mark_id] = 1; });
            batch.forEach(function (c) { if (ok[c.key]) done.push(c); else missed++; });
          });
      });
    })(fresh.slice(i, i + 200));
    old.forEach(function (c) {
      chain = chain.then(function () {
        var r = row(uid, c);
        return sb.from(TABLE).update(r).eq('kind', r.kind).eq('mark_id', r.mark_id).eq('rev', c.rev).select('rev')
          .then(function (res) { if (res.error) fail(res.error); if (res.data.length) done.push(c); else missed++; });
      });
    });
    function result() { return { done: done, missed: missed }; }
    return chain.then(result, function (e) { e.partial = result(); throw e; });
  }
  function remember(uid, done) {
    var s = read(SYNC);
    if (s.user !== uid) return;
    done.forEach(function (c) {
      if (c.deleted) { delete s.base[c.key]; if (s.del) delete s.del[c.key]; }
      else s.base[c.key] = snap(c);
    });
    write(SYNC, s);
  }
  function once() {
    var sb, uid;
    return client().then(function (c) {
      sb = c;
      return sb ? sb.auth.getSession() : null;
    }).then(function (res) {
      var session = res && res.data && res.data.session;
      if (!session) { setStatus('off'); return; }
      uid = session.user.id;
      setStatus('syncing');
      return fetchAll(sb).then(function (rows) {
        // an open note editor would save its old text over a newer one: wait for it to close
        if (document.getElementById('cpx-pop')) { poke(4000); setStatus('ok'); return; }
        var remote = {};
        rows.forEach(function (r) { remote[r.kind + ':' + r.mark_id] = r; });
        var s = read(SYNC);
        if (s.user !== uid) s = { user: uid, base: {}, del: s.del || {} };
        var here = readLocal();
        var p = plan(here.recs, remote, s.base || {}, s.del || {});
        var changed = apply(here, p);
        write(SYNC, { user: uid, base: p.base, del: p.del });
        if (changed && root.__cpxReload) root.__cpxReload();
        return pushAll(sb, uid, p.push).then(function (out) {
          remember(uid, out.done);
          setStatus('ok');
          if (out.missed) poke(3000);
        }, function (e) { if (e.partial) remember(uid, e.partial.done); throw e; });
      });
    }).catch(function (e) {
      setStatus(e && (e.code === '42P01' || e.code === 'PGRST205') ? 'setup' : 'error');
    });
  }

  var running = false, again = false, timer = null, last = 0;
  function run() {
    if (running) { again = true; return Promise.resolve(); }
    running = true; last = Date.now(); clearTimeout(timer);
    var job = function () { return once(); };
    var p = navigator.locks ? navigator.locks.request('cpx-study-sync', job) : job(); // one tab at a time
    return p.then(done, done);
    function done() { running = false; if (again) { again = false; poke(500); } }
  }
  function poke(ms) { clearTimeout(timer); timer = setTimeout(run, ms === undefined ? 1500 : ms); }

  root.__cpStudySync = { run: run, poke: poke, status: function () { return status; } };
  root.addEventListener('online', function () { poke(500); });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden' || Date.now() - last > 30000) poke(200); });
  poke(800);
})(typeof window !== 'undefined' ? window : this);
