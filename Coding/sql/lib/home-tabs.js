/* home-tabs.js — Learn / Practice / Mistakes on the SQL home page, as on the Python home page.
   - The open tab is remembered on this device (cp_sql_home) and shown in the address, so Back and links work.
     The address is only changed by a tap: a sign-in link returns with its key in the hash, which Supabase reads later.
   - Links to a section (#lab, #modules-top …) and saved bookmarks open the tab they are in.
   - Mistakes lists the bank (lib/sql-bank.js); Re-solve opens that one on the Mistake Bank page. */
(function () {
  'use strict';
  var D = document, KEY = 'cp_sql_home', bar = D.getElementById('hm-tabs'), bookReady = false;
  var tabs = [].slice.call(bar.querySelectorAll('[role="tab"]')), panes = [].slice.call(D.querySelectorAll('[data-pane]'));
  function isTab(n) { return tabs.some(function (t) { return t.dataset.tab === n; }); }

  function show(name) {
    tabs.forEach(function (t) { var on = t.dataset.tab === name; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
    panes.forEach(function (p) { p.hidden = p.dataset.pane !== name; });
    try { localStorage.setItem(KEY, name); } catch (e) {}
    if (name === 'practice') sizeEditor();
    dispatchEvent(new Event('resize'));   // the saved-mark paint and the edge fades measure the page
  }
  /* book-ui.js sizes the editor to its text, which reads 0 while the tab is closed. No input event: that would save a draft. */
  function sizeEditor() { var e = D.getElementById('editor'); e.style.height = 'auto'; if (e.scrollHeight) e.style.height = e.scrollHeight + 2 + 'px'; }
  function pick(t) { show(t.dataset.tab); try { if (location.hash !== '#' + t.dataset.tab) history.pushState(null, '', '#' + t.dataset.tab); } catch (e) {} }
  function paneOf(el) { var p = el && el.closest('[data-pane]'); return p && p.dataset.pane; }

  bar.addEventListener('click', function (e) { var t = e.target.closest('[role="tab"]'); if (t) pick(t); });
  bar.addEventListener('keydown', function (e) {
    var i = tabs.indexOf(D.activeElement), n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key]; if (i < 0 || n == null) return;
    e.preventDefault(); n = (n + tabs.length) % tabs.length; tabs[n].focus(); pick(tabs[n]);
  });

  function fromHash(first) {
    var h = location.hash.slice(1), el;
    if (isTab(h)) { show(h); return true; }
    el = /^[\w-]+$/.test(h) && D.getElementById(h);
    if (el && paneOf(el)) {
      show(paneOf(el)); el.scrollIntoView();
      if (first) addEventListener('load', function () { el.scrollIntoView(); });
      return true;
    }
    if (!h && !first) { show('learn'); return true; }   // Back to the plain address
    var m = h.match(/^cpx-resume(?:=(.+))?$/); return !!m && reveal('cpx.resume', m[1]);
  }
  /* A saved bookmark or highlight in a closed tab: open that tab before extras.js looks for the line.
     Found the way extras.js finds it: the nth copy (occ) of its text down the page. */
  function reveal(key, id) {
    var all = {}, at = -1, full = '', w, n, k; try { all = JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch (e) {}
    var list = (all[location.pathname] || []).slice().sort(function (a, b) { return b.ts - a.ts; }), r = id ? list.filter(function (x) { return x.id === id; })[0] : list[0];
    if (!r || !r.text) return false;
    var nodes = [], skip = 'script,style,textarea,[id^="cpx-"],.cpx-ribbon';
    for (w = D.createTreeWalker(D.body, NodeFilter.SHOW_TEXT); (n = w.nextNode());) if (!n.parentElement.closest(skip)) { nodes.push([full.length, n]); full += n.nodeValue; }
    for (k = r.occ > 0 ? r.occ : 0; k >= 0; k--) if ((at = full.indexOf(r.text, at + 1)) < 0) return false;
    n = nodes.filter(function (x) { return x[0] <= at; }).pop()[1];
    var p = n.parentElement.closest('[data-pane]'); if (!p) return false;
    show(p.dataset.pane); return true;
  }
  addEventListener('hashchange', function () { fromHash(false); });
  D.addEventListener('click', function (e) {
    var g = e.target.closest && e.target.closest('[data-go],[data-rsgo],[data-goto],#cpx-tg'); if (!g || e.target.closest('.cpx-x,a')) return;
    if (!g.dataset.rspath || g.dataset.rspath === location.pathname) reveal(g.dataset.goto ? 'cpx.marks' : 'cpx.resume', g.dataset.goto || g.dataset.go || g.dataset.rsgo);
  }, true);

  D.addEventListener('selectionchange', function () { var s = getSelection(); D.body.classList.toggle('hm-sel', !!s && !s.isCollapsed && !!s.anchorNode && D.querySelector('.hm').contains(s.anchorNode)); });

  /* ---------- Mistakes ---------- */
  function paintBank() {
    if (!bookReady) return;
    var m = SQLBank.model({ signedIn: !!(window.SQLSync && SQLSync.signedIn()) }), n = m.counts.due, t = D.getElementById('tab-mistakes');
    if (n) t.dataset.due = n; else t.removeAttribute('data-due'); t.setAttribute('aria-label', 'Mistakes' + (n ? ', ' + n + ' due' : ''));
    m.items.concat(m.later).forEach(function (v) { v.href = 'Practice/mistake-drill.html#resolve-' + encodeURIComponent(v.id); });
    SQLBook.bank.render('bank', m);
    [].forEach.call(D.querySelectorAll('#bank .bank-empty a'), function (a) {   // written for the page in Practice/
      var h = a.getAttribute('href'); a.setAttribute('href', h === 'sqlzoo.html' ? 'Practice/sqlzoo.html' : h.replace('../index.html', ''));
    });
  }
  D.addEventListener('sqlbook:ready', function () { bookReady = true; paintBank(); });
  D.addEventListener('sqlsync:pulled', paintBank);
  D.addEventListener('bank:auth', paintBank);
  addEventListener('storage', function (e) { if (e.key === SQLBank.KEY) paintBank(); });
  addEventListener('pageshow', function (e) { if (e.persisted) paintBank(); });   // Back from the drill

  var last = 'learn'; try { last = localStorage.getItem(KEY) || last; } catch (e) {}
  if (!fromHash(true)) show(isTab(last) ? last : 'learn');
})();
