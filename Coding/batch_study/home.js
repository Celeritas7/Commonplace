/* home.js — the batch home page: Today card, foldable parts, Mistake Bank.
   It only reads what the pages save. The one key it writes is bat_home_open, the parts left open.

   A mistake is open while its page still says so, so solving it there takes it out of the bank:
     drill    commonplace_bat_m01, _m02 ...  { p2: 'miss' }             when: commonplace_bat_m01_miss { p2: time }
     problem  commonplace_practice_bat01_attempts   { B03: [{ q, ok, msg, t }] }   the last try decides
     script   commonplace_myscripts_v1       rated: { script: { 2: 'miss' } }      when: missAt { 'script|2': time }
   The titles below are copies; tests/home.cjs compares them with the pages. */
window.BAT_HOME = (function () {
  'use strict';
  var PRACTICE = 'The%20Modules/Batch%20Practice.dc.html', MINE = 'The%20Modules/My%20Scripts.dc.html';
  /* n: how many cards and scripts there are to read */
  var MODULES = [
    { id: 'm01', no: '01', name: 'Foundations — Your First Commands', href: 'The%20Modules/Module%2001%20%C2%B7%20Foundations%20-%20Folders.dc.html', n: { brief: 12, step: 8 },
      drills: { p1: 'Predict the output', p2: 'Wildcards', p3: 'COPY vs MOVE', p4: 'Modify the code', p5: 'CD alone', p6: 'Write the script', p7: 'FIND and quotes', p8: 'Write the REN', p9: 'ATTRIB in reverse',
        t1: 'Why @ECHO OFF', t2: 'DEL /s', t3: 'ATTRIB +h +r', t4: 'Quoting paths', t5: 'MOVE into nothing' } },
    { id: 'm02', no: '02', name: 'Variables & Arguments', href: 'The%20Modules/Module%2002%20%C2%B7%20Variables%20and%20Arguments.dc.html', n: { brief: 12, step: 10 },
      drills: { p1: 'Copy, then change', p2: 'The missing name', p3: 'Seven by two', p4: 'Ask, with a default', p5: 'Quotes on or off', p6: 'Add two numbers', p7: 'What %~dp0 is', p8: 'Too many quotes', p9: 'After the last SHIFT',
        t1: 'Why the quotes', t2: 'After ENDLOCAL', t3: 'Text or sum', t4: 'A new window', t5: 'Name and folder' } },
    { id: 'm03', no: '03', name: 'Decision Making', href: 'The%20Modules/Module%2003%20%C2%B7%20Decision%20Making.dc.html', n: { brief: 12, step: 10 },
      drills: { p1: 'Skipped or not', p2: 'Capital letters', p3: 'ELSE on its own line', p4: 'Add the other half', p5: 'Set inside a block', p6: 'Is it here?', p7: 'ERRORLEVEL 1', p8: 'It dies without a word', p9: 'The wrong order',
        t1: 'Ten and nine', t2: 'EXIT or EXIT /B', t3: 'Down the list', t4: 'Your own line', t5: 'A safe copy' } }
  ];
  var PROBLEMS = { B01: 'Bare listing', B02: 'Read a log', B03: 'Project skeleton', B04: 'Two-line note', B05: 'Back up the text files', B06: 'Clean up' };
  var SCRIPTS = {
    '01_pull': ['0_pull.bat', 'Silence the commands', "Go to this file's folder", 'Pull from GitHub', 'Keep the window open'],
    '02_launch_app': ['Launch_app.bat', 'Silence the commands', 'start: a new window', 'cmd /k: run and keep open', 'PowerShell, staying open', "Set-Location '%~dp0'"],
    '03_git_auto_sync': ['1_git_auto_sync.bat', 'Silence the commands', "Go to this file's folder", 'Guard: is this a repo?', 'Ask for a message, with a default', 'Stage everything', 'Commit only if something changed', 'Keep the window open'],
    '04_run_akatsuki_local': ['run-akatsuki-local.bat', 'Header: quiet, titled, in its folder', 'Guard: is index.html here?', 'Find Python', 'No Python? Say what to do', 'Banner', 'Open the browser, run the server', 'After the server stops'],
    '05_git_upload': ['2_git_upload.bat', 'Quiet + delayed expansion', 'Dragged-in folder', 'Banner', 'Is git installed?', 'Inside a repo? If not, make one', "Make sure 'origin' exists", 'Which branch?', 'Stage, then commit if needed', 'Push and report', 'Wait, then tidy up']
  };
  var STAGES = ['', 'understand', 'rebuild', 'change', 'new'];

  function ls(k) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v && typeof v === 'object' ? v : {}; } catch (e) { return {}; } }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function $(id) { return document.getElementById(id); }
  function days(t) { return Math.max(0, Math.floor((Date.now() - t) / 864e5)); }

  /* ---------- what is saved ---------- */
  function mistakes() {
    var open = [], fixed = 0, att = ls('commonplace_practice_bat01_attempts'), my = ls('commonplace_myscripts_v1'), when = my.missAt || {};
    MODULES.forEach(function (m) {
      var prog = ls('commonplace_bat_' + m.id), at = ls('commonplace_bat_' + m.id + '_miss');
      Object.keys(m.drills).forEach(function (id) {
        if (prog[id] === 'miss') open.push({ kind: 'Drill', title: m.drills[id], from: 'Module ' + m.no + ' · ' + (id[0] === 'p' ? 'practice.bat' : 'test.bat'), t: at[id], href: m.href + '#redo-' + id });
        else if (prog[id] === 'got' && at[id]) fixed++;
      });
    });
    Object.keys(PROBLEMS).forEach(function (id) {
      var a = Array.isArray(att[id]) ? att[id] : [], last = a[a.length - 1]; if (!last) return;
      if (!last.ok) open.push({ kind: 'Problem', title: PROBLEMS[id], from: 'Practice', t: last.t, code: last.q, why: last.msg, href: PRACTICE + '#' + id });
      else if (a.some(function (x) { return !x.ok; })) fixed++;
    });
    Object.keys(SCRIPTS).forEach(function (id) {
      var r = (my.rated || {})[id] || {}, name = SCRIPTS[id];
      for (var i = 0; i < name.length - 1; i++) {
        if (r[i] === 'miss') open.push({ kind: 'Explain', title: name[i + 1], from: 'My Scripts · ' + name[0], t: when[id + '|' + i], href: MINE + '#redo-' + id + '-' + i });
        else if (r[i] && when[id + '|' + i]) fixed++;
      }
    });
    open.sort(function (a, b) { return (a.t || 0) - (b.t || 0); });   // oldest first; ones from before times were kept come first
    return { open: open, fixed: fixed };
  }
  function count(prog, re, v) { return Object.keys(prog).filter(function (k) { return re.test(k) && prog[k] === v; }).length; }
  function progress(m) {
    var p = ls('commonplace_bat_' + m.id), n = { brief: Math.min(m.n.brief, count(p, /^b\d/, 'read')), step: Math.min(m.n.step, count(p, /^step/, 'done')), prac: count(p, /^p\d/, 'got'), test: count(p, /^t\d/, 'got') };
    n.read = n.brief + n.step; n.of = m.n.brief + m.n.step; return n;
  }
  function where(m) {   // the folder the reader was last in
    var k = ls('commonplace_bat_' + m.id + '_mark');
    return { start: '00_START_HERE', brief: '01_BRIEFING · card ' + ((k.brief || 0) + 1), step: '02_WALKTHROUGH · script ' + (k.step || 1), card: '03_COMMAND_CARD', prac: 'practice.bat · challenge ' + ((k.prac || 0) + 1), test: 'test.bat · challenge ' + ((k.test || 0) + 1) }[k.view];
  }
  function begun(m) { var n = progress(m); return n.read + n.prac + n.test > 0 || !!where(m); }
  function current() {   // the unfinished module used last; else the first one not begun; else the last one
    var on = MODULES.filter(function (m) { var n = progress(m); return begun(m) && n.read < n.of; }), at = function (m) { return ls('commonplace_bat_' + m.id + '_mark').at || 0; };
    on.sort(function (a, b) { return at(b) - at(a); });
    return on[0] || MODULES.filter(function (m) { return !begun(m); })[0] || MODULES[MODULES.length - 1];
  }

  /* ---------- Today ---------- */
  function row(cls, label, title, meta, href, right, pct) {
    return '<a class="td-r ' + cls + '" href="' + href + '"><span><span class="td-l">' + label + '</span><span class="td-t">' + esc(title) + '</span><span class="td-m">' + esc(meta) + '</span>' +
      (pct == null ? '' : '<span class="td-bar"><i style="width:' + pct + '%"></i></span>') + '</span>' + right + '</a>';
  }
  function today(bank) {
    var GO = '<span class="td-go" aria-hidden="true">→</span>', m = current(), n = progress(m), began = begun(m), pct = Math.round(n.read / n.of * 100), h = '';
    h += row('lead', began ? 'Resume' : 'Begin', m.name, 'Module ' + m.no + ' · ' + (began ? (where(m) || 'module map') + ' · ' + pct + '% read' : 'not started'), m.href, GO, began ? pct : null);
    if (bank.open.length) {
      var t = bank.open.filter(function (x) { return x.t; })[0], d = t ? days(t.t) : 0;
      h += row('', 'Re-solve', 'Mistakes waiting', t ? 'oldest ' + (d === 0 ? 'from today' : d === 1 ? '1 day' : d + ' days') : 'in the Mistake Bank', '#bank', '<span class="td-n">' + bank.open.length + '</span>');
    }
    var solved = ls('commonplace_practice_bat01_solved'), left = Object.keys(PROBLEMS).filter(function (id) { return !solved[id]; }), sand = Object.keys(ls('bat_sandbox_v1').done || {}).length;
    if (left.length) h += row('', 'Next problem', PROBLEMS[left[0]], 6 - left.length + ' / 6 solved', PRACTICE + '#' + left[0], GO);
    else if (sand < 10) h += row('', 'Sandbox missions', 'Typed at a live prompt', sand + ' / 10 done', 'The%20Modules/Batch%20Sandbox.dc.html', GO);
    var ui = ls('commonplace_myscripts_v1').ui || {}, s = SCRIPTS[ui.sid];
    h += row('', 'My script', s ? s[0] : SCRIPTS['01_pull'][0], s ? 'step ' + (ui.stage || 1) + ' of 4 · ' + STAGES[ui.stage || 1] : 'explain it in your own words', MINE, GO);
    $('today').innerHTML = '<div class="td-h"><b>Today</b><span>' + new Date().toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) + '</span></div><div class="td-rows">' + h + '</div>';
  }

  /* ---------- Mistake Bank ---------- */
  function tile(n, l) { return '<div><b>' + n + '</b><span>' + l + '</span></div>'; }
  function bankTab(bank) {
    var o = bank.open, t = o.filter(function (x) { return x.t; })[0], h = '<h2>Every miss, kept until <span class="nb">re-solved</span></h2><p class="mb-sub">Misses from the module drills, the practice problems and My Scripts come here by themselves. Get one right and it leaves.</p>' +
      '<div class="mb-stats">' + tile(o.length, 'to <span class="nb">re-solve</span>') + tile(bank.fixed, 'fixed') + tile(t ? (days(t.t) ? days(t.t) + 'd' : 'today') : '—', 'oldest') + '</div>';
    if (!o.length) h += '<div class="empty"><div class="k">NOTHING TO RE-SOLVE</div><p>Miss a drill, a practice problem or a script part, and it waits here until you get it right.</p><button type="button" class="mb-btn ghost" data-go="practice">Go to Practice →</button></div>';
    else h += '<div class="mb-list">' + o.map(function (m) {
      return '<article class="mb-card"><div class="mb-top"><span class="mb-tag">' + m.kind + '</span><span>' + esc(m.from) + (m.t ? ' · ' + new Date(m.t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : '') + '</span></div><h3>' + esc(m.title) + '</h3>' +
        (m.code ? '<pre aria-label="Your last try">' + esc(m.code.split('\n').slice(0, 6).join('\n')) + '</pre>' : '') +
        (m.why ? '<details><summary>Show why</summary><p>' + esc(m.why) + '</p></details>' : '') + '<a class="mb-btn" href="' + m.href + '">Re-solve →</a></article>';
    }).join('') + '</div>';
    $('bank').innerHTML = h;
    var chip = $('bank-n'); chip.textContent = o.length; chip.hidden = !o.length;
  }

  /* ---------- counts on the rows, and the folding ---------- */
  function set(id, t) { var e = $(id); if (e) e.textContent = t; }
  function counts() {
    var solved = ls('commonplace_practice_bat01_solved');
    MODULES.forEach(function (m) {
      var n = progress(m), id = function (x) { return m.id + '-' + x; };
      set(id('read'), n.read + ' / ' + n.of + ' read'); set(id('sum'), n.read + ' / ' + n.of + ' read');
      set(id('brief'), n.brief + ' / ' + m.n.brief + ' read'); set(id('step'), n.step + ' / ' + m.n.step + ' done'); set(id('prac'), n.prac + ' / 9 got'); set(id('test'), n.test + ' / 5 got');
      set(id('got'), n.prac + n.test + ' / 14 got');
    });
    set('pr-solved', Object.keys(solved).filter(function (k) { return solved[k]; }).length + ' / 6 solved'); set('sb-done', Object.keys(ls('bat_sandbox_v1').done || {}).length + ' / 10 done');
  }
  function fold() {
    var parts = [].slice.call(document.querySelectorAll('details.part')), saved = ls('bat_home_open'), page = decodeURIComponent(location.pathname);
    var marks = [].concat(ls('cpx.marks')[page] || [], ls('cpx.resume')[page] || []);
    parts.forEach(function (d) {
      if (d.id in saved) d.open = !!saved[d.id];
      /* a highlight or bookmark cannot be shown, or jumped to, inside a closed part */
      if (marks.some(function (m) { return m.text && d.textContent.indexOf(m.text) >= 0; })) d.open = true;
      d.querySelector('summary').addEventListener('click', function () { var o = ls('bat_home_open'); o[d.id] = d.open ? 0 : 1; try { localStorage.setItem('bat_home_open', JSON.stringify(o)); } catch (e) {} });
      d.addEventListener('toggle', function () { window.dispatchEvent(new Event('resize')); });   // extras.js then moves its highlights to the new layout
    });
  }
  function draw() { var b = mistakes(); today(b); bankTab(b); counts(); }
  function start(show) {
    fold(); draw();
    document.addEventListener('click', function (e) {
      var a = e.target.closest('[data-go], a[href="#bank"]'); if (!a) return;
      e.preventDefault(); show(a.getAttribute('data-go') || 'bank'); window.scrollTo(0, document.querySelector('.modes').offsetTop - 12);
    });
    window.addEventListener('pageshow', function (e) { if (e.persisted) draw(); });
    window.addEventListener('storage', draw);
  }
  return { start: start, mistakes: mistakes, titles: { drills: MODULES.reduce(function (o, m) { o[m.id] = m.drills; return o; }, {}), problems: PROBLEMS, scripts: SCRIPTS } };
})();
