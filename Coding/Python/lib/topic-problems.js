/* topic-problems.js — "Problems to solve" under a topic notebook: window.NB_PROBLEMS (fundamentals/problems/<notebook>.js,
   made by tools/gen_topic_problems.py), one line per problem, opened by a tap. Load order in the page:
   problems/<notebook>.js, lesson-run.js (the box that runs and checks the code), this file, all after the notebook.
   - The section is a shadow root at the end of the page, and the links to it at the top get their words from CSS: extras.js finds
     saved highlights by counting matches in the page's text, so new text in front of them would move them.
   - Solved problems are kept on this device: localStorage nbp:<file> = {"<problem id>": 1}. Your code: lesson-run.js. */
(function () {
  'use strict';
  var LIST = window.NB_PROBLEMS, box = window.LessonRunBox, main = document.querySelector('.np-main, .wrap'); if (!LIST || !box || !main) return;
  var KEY = 'nbp:' + location.pathname.split('/').pop(), COUNT = LIST.length + ' problems';
  function read() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
  function text(s) { return esc(s).replace(/`([^`]+)`/g, '<code>$1</code>'); }

  var host = document.createElement('section'); host.id = 'problems'; host.setAttribute('aria-label', 'Problems to solve');
  var root = host.attachShadow({ mode: 'open' });
  root.innerHTML = '<style>' + [
    ':host{display:block;margin-top:56px;scroll-margin-top:calc(var(--np-head,57px) + 16px);font:400 18px/1.6 var(--f-serif,"EB Garamond",Georgia,serif);color:var(--ink)}',
    '*{box-sizing:border-box}[hidden]{display:none!important}',
    'h2{font:600 30px/1.2 var(--f-display,"Cormorant Garamond",Georgia,serif);margin:0;display:flex;align-items:baseline;gap:14px;flex-wrap:wrap}',
    '.n{font:600 13px/1.4 var(--f-mono,monospace);color:var(--ink-mute);margin-left:auto}',
    '.lead{margin:8px 0 16px;color:var(--ink-soft)}',
    '.p{border:1px solid var(--line);border-radius:12px;background:var(--card);margin:0 0 10px}',
    '.p>summary{display:flex;align-items:center;gap:12px;min-height:56px;padding:8px 16px;cursor:pointer;list-style:none}',
    'summary::-webkit-details-marker{display:none}summary:focus-visible{outline:2px solid var(--green);outline-offset:2px;border-radius:12px}',
    '.dot{flex:none;width:22px;height:22px;border-radius:50%;border:2px solid var(--ink-mute);display:grid;place-items:center;font:700 13px/1 var(--f-mono,monospace);color:transparent}',
    '.done .dot{background:var(--green);border-color:var(--green);color:var(--on-fill)}',
    '.t{flex:1 1 auto;min-width:0;font-weight:600;font-size:19px;line-height:1.3}',
    '.lv{flex:none;font:600 12px/1 var(--f-mono,monospace);color:var(--ink-mute)}',
    '.in{padding:0 16px 14px}.in p{margin:0 0 10px}',
    'code{font-family:var(--f-mono,monospace);font-size:.84em;background:var(--sage-soft);border-radius:5px;padding:1px 6px;color:var(--green-dk);overflow-wrap:anywhere}',
    '.more{border-top:1px solid var(--line-soft)}.more>summary{display:flex;align-items:center;gap:10px;min-height:46px;cursor:pointer;list-style:none;font:600 14px/1 var(--f-mono,monospace);color:var(--green-dk)}',
    '.more>summary::before{content:"\\25B8";color:var(--green)}.more[open]>summary::before{content:"\\25BE"}',
    'pre{margin:0 0 10px;padding:12px 14px;border-radius:10px;background:var(--code-bg);color:var(--code-ink);font:400 14px/1.6 var(--f-mono,monospace);overflow-x:auto}',
    '@media(max-width:480px){h2{font-size:27px}.p>summary{padding:8px 12px}.in{padding:0 12px 10px}}'
  ].join('\n') + '</style><h2>Problems to solve <span class="n" role="status"></span></h2>' +
    '<p class="lead">Write your own code, run it, then press Check. Your code is saved on this device.</p>' +
    LIST.map(function (p) {
      return '<details class="p" data-id="' + esc(p.id) + '"><summary><span class="dot" aria-hidden="true">✓</span><span class="t">' + esc(p.title) + '</span><span class="lv">' + esc(p.level) + '</span></summary><div class="in"></div></details>';
    }).join('');

  function paint() {
    var s = read(), n = 0;
    LIST.forEach(function (p) { var d = root.querySelector('[data-id="' + p.id + '"]'); d.classList.toggle('done', !!s[p.id]); d.querySelector('.dot').title = s[p.id] ? 'Solved' : 'Not solved yet'; if (s[p.id]) n++; });
    root.querySelector('.n').textContent = n + ' of ' + LIST.length + ' solved';
  }
  root.querySelectorAll('.p').forEach(function (d, i) {
    var p = LIST[i], made = false;
    d.addEventListener('toggle', function () {
      if (!d.open || made) return; made = true;
      var inn = d.querySelector('.in');
      inn.innerHTML = '<p>' + text(p.ask) + '</p><div class="code"></div>' +
        '<details class="more"><summary>Hint</summary><p>' + text(p.hint) + '</p></details>' +
        '<details class="more"><summary>Show the answer</summary><pre>' + esc(p.answer) + '</pre><p>' + text(p.why) + '</p></details>';
      box(inn.querySelector('.code'), p.id, { title: p.title, start: p.start, tests: p.tests, judge: p.judge, solved: function () {
        try { var s = read(); s[p.id] = 1; localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} paint();
      } });
    });
  });
  main.insertBefore(host, main.querySelector('.np-colophon, .colophon')); paint();

  /* ways in: a button at the top, the last line of the outline, the last entry of the phone's section list */
  var css = document.createElement('style');
  css.textContent = '[data-nbp]::after{content:attr(data-nbp)}.np-ol a [data-nbp]{flex:1}'; document.head.appendChild(css);
  function go(e) { if (e) e.preventDefault(); host.scrollIntoView({ block: 'start' }); if (history.replaceState) history.replaceState(null, '', '#problems'); }
  function link(cls, label) { var a = document.createElement('a'); a.href = '#problems'; a.className = cls; a.setAttribute('aria-label', 'Problems to solve: ' + LIST.length); a.onclick = go; if (label) a.setAttribute('data-nbp', label); return a; }
  var reset = document.getElementById('np-resetall'), ol = document.getElementById('np-ol'), sel = document.getElementById('np-sel');
  if (reset) reset.parentNode.insertBefore(link('np-btn nbp-go', COUNT), reset.nextSibling);
  var group = document.querySelector('.grouprow');   // the Random Module page
  if (group) group.appendChild(link('fd-btn nbp-go', COUNT));
  if (ol) { var li = document.createElement('li'), a = link(''), s = document.createElement('span'); s.setAttribute('data-nbp', 'Problems to solve'); a.appendChild(s); li.appendChild(a); ol.appendChild(li); }
  if (sel) { var o = document.createElement('option'); o.value = 'problems'; o.label = 'Problems to solve (' + LIST.length + ')'; sel.appendChild(o); sel.addEventListener('change', function () { if (sel.value === 'problems') go(); }); }
  if (location.hash === '#problems') setTimeout(go, 250);   // after the player has gone back to the last section
})();
