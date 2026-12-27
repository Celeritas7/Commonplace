/* lesson-run.js — a Run box under the exercises of a C or C++ lesson. Loaded by lesson-reader.js (no change to the lesson HTML).
   The same box as Coding/Python/lib/lesson-run.js, but the program is compiled and run online, by the service the Practice Lab
   uses (Supabase function code-exec, which passes it to Judge0): sign-in and a connection are needed.
   - Input cannot be asked for while the program runs, so a program that reads input gets a "Program input" field.
   - The service has one compiler, g++, so C lessons are compiled as C++ and say so.
   - What you write is kept on this device only: localStorage lr:run:<lesson file> = {"1": code, "1i": input, ...}.
     Runs are not saved as Practice Lab attempts or mistakes.
   The box lives in a shadow root on purpose: extras.js finds saved highlights and bookmarks by the page's text, and text
   added in the middle of a lesson would move them. For the same reason the host element must stay empty. */
(function () {
  'use strict';
  if (window.__lessonRun || !Element.prototype.attachShadow) return;
  window.__lessonRun = 1;
  var FILE = location.pathname.split('/').pop(), M = FILE.match(/^(C|Cpp)_Book_Lesson_(\d+_\d+)(?:_v\d+)?\.html$/);
  if (!M) return;
  /* lesson -> exercises with nothing to run. Only the lessons listed here have boxes: two to try first. */
  var LESSONS = { C_6_1: [], Cpp_2_9: [] };
  var skip = LESSONS[M[1] + '_' + M[2]]; if (!skip) return;
  var IS_C = M[1] === 'C', KEY = 'lr:run:' + FILE, LIMIT = 20000, WAIT = 45000;
  var URL_ = 'https://wylxvmkcrexwfpjpbhyy.supabase.co', PUB = 'sb_publishable_e3pDOuxIdstaC7s0a680kQ_R10TrAyv';   // public, as in reading-sync.js
  var START = IS_C ? '#include <stdio.h>\n\nint main(void) {\n    \n    return 0;\n}\n' : '#include <iostream>\nusing namespace std;\n\nint main() {\n    \n    return 0;\n}\n';
  var READS = /\bcin\b|\bgetline\s*\(|\bf?scanf\s*\(|\bf?gets\s*\(|\bf?getc(?:har)?\s*\(/;
  var coarse = !!(window.matchMedia && matchMedia('(pointer:coarse)').matches);
  function read() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  function keep(k, v) { try { var d = read(); if (v.trim()) d[k] = v; else delete d[k]; localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} }

  /* ---------- the service ---------- */
  function client() {
    if (!window.__cpSupabase && window.supabase && window.supabase.createClient)
      window.__cpSupabase = window.supabase.createClient(URL_, PUB, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
    return window.__cpSupabase || null;
  }
  var SIGNIN = 'Sign in to run code: use Sign in in the toolbar.';
  /* resolves with the service's answer, or rejects with an Error whose message can be shown as it is */
  function send(src, input) {
    var sb = client();
    if (navigator.onLine === false) return Promise.reject(new Error('You are offline. Running C and C++ needs a connection. Your code is kept here.'));
    if (!sb) return Promise.reject(new Error('The run service did not load. Reload the page, then press Run again.'));
    return sb.auth.getSession().then(function (r) {
      if (!r.data || !r.data.session) throw new Error(SIGNIN);
      return sb.functions.invoke('code-exec', { body: { source_code: src, stdin: input } });
    }).then(function (r) {
      if (!r.error) { if (r.data && r.data.error) throw new Error(plain(r.data.error)); return r.data || {}; }
      var c = r.error.context;
      if (!c || typeof c.json !== 'function') throw new Error('Could not reach the run service. Check the connection, then press Run again.');
      return c.json().then(function (b) { return b && b.error; }, function () { return ''; }).then(function (m) { throw new Error(plain(m, c.status)); });
    });
  }
  function plain(m, status) {
    if (status === 401 || /sign in/i.test(m || '')) return SIGNIN;
    if (/\(429\)|quota/i.test(m || '')) return 'The run service has reached its limit for now. The Practice Lab shares it. Try again later.';
    return 'The run service had a problem' + (m ? ': ' + String(m).slice(0, 160) : '') + ' Try again in a minute.';
  }
  /* Judge0's status, in words */
  function verdict(d, printed) {
    var id = d.status && d.status.id, code = d.exit_code;
    if (id === 3) return printed ? 'Done.' : 'It ran, but printed nothing.';
    if (id === 6) return 'It did not compile. Start with the first error; the number after the file name is the line.';
    if (id === 5) return 'Stopped: it ran for too long. Is there a loop that never ends?';
    if (id === 7) return 'It crashed (segmentation fault): it used memory it does not own.';
    if (id === 9) return 'It crashed: a whole number was divided by zero, or did not fit.';
    if (id === 10) return 'It stopped itself (abort). An exception nobody caught, or a failed assert, does that.';
    if (id === 11) return 'It ended with exit code ' + (code == null ? 'other than 0' : code) + '.' + (code ? ' 0 means success.' : '');
    return 'It did not finish: ' + (d.status && d.status.description || 'unknown reason') + '.';
  }

  /* ---------- the box ---------- */
  var CSS = [
    ':host{display:block;margin:10px 0 4px}',
    '*{box-sizing:border-box}[hidden]{display:none!important}',
    'button{flex:0 0 auto;white-space:nowrap;font:600 14px/1 var(--mono,ui-monospace,monospace);min-height:44px;padding:0 16px;border-radius:10px;border:1px solid var(--lr-line,#ddd6fe);background:#fff;color:#1a202c;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}',
    'button:focus-visible,textarea:focus-visible,input:focus-visible{outline:2px solid var(--lr-accent,#6d28d9);outline-offset:2px}',
    '.go{background:var(--lr-deep,#5b21b6);border-color:transparent;color:#fff}',
    '.box{border:1px solid #3b3a63;border-radius:12px;overflow:hidden;background:#16152f}',
    'textarea{display:block;width:100%;min-height:124px;margin:0;padding:14px;border:0;border-radius:0;resize:none;overflow:auto hidden;white-space:pre;background:transparent;color:#e6e6fa;caret-color:var(--lr-soft,#ede9fe);font:400 16px/1.6 var(--mono,ui-monospace,monospace);tab-size:4}',
    'textarea:focus-visible{outline-offset:-2px;border-radius:12px}',
    'textarea::placeholder{color:#a9a8cf}',
    '.keys{display:flex;gap:6px;overflow-x:auto;padding:0 10px 8px;scrollbar-width:none}',
    '.keys button{flex:0 0 auto;min-width:44px;padding:0 10px;background:#26254a;border-color:#3b3a63;color:#e6e6fa}',
    '.bar{display:flex;align-items:center;gap:8px;padding:8px 10px;border-top:1px solid #3b3a63}',
    '.bar .run,form .go{background:var(--lr-soft,#ede9fe);border-color:transparent;color:var(--lr-deep,#5b21b6)}',
    '.bar .stop{background:#ff9d94;border-color:transparent;color:#1c0906}',
    '.bar .clear{background:transparent;border-color:transparent;color:#a9a8cf}',
    '.say{flex:1 1 auto;min-width:0;color:#a9a8cf;font:500 13px/1.35 var(--mono,ui-monospace,monospace)}',
    '.out{margin:0;padding:12px 14px;border-top:1px solid #3b3a63;max-height:340px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;color:#e6e6fa;font:400 14px/1.55 var(--mono,ui-monospace,monospace)}',
    '.out .err{color:#ff9d94}',
    '.in{display:block;padding:8px 10px;border-top:1px solid #3b3a63;color:#a9a8cf;font:500 13px/1.35 var(--mono,ui-monospace,monospace)}',
    '.in textarea{min-height:52px;margin-top:6px;padding:10px;border:1px solid #3b3a63;border-radius:10px;background:#26254a;overflow:auto}',
    '.note{margin:0;padding:8px 14px;border-top:1px solid #3b3a63;color:#a9a8cf;font:500 13px/1.45 var(--mono,ui-monospace,monospace)}'
  ].join('\n');
  var KEYS = [['⇥', '    ', 'Indent'], [';', ';'], ['{ }', '{}'], ['( )', '()'], ['" "', '""'], ['<', '<'], ['>', '>'], ['*', '*'], ['&', '&'], ['[ ]', '[]'], ['=', '='], ['#', '#'], ["' '", "''"], ['\\', '\\'], ['%', '%'], ['_', '_']];
  var cur = null;   // one run at a time

  function mount(ex, n) {
    var host = document.createElement('div'); host.className = 'lrun';
    var root = host.attachShadow({ mode: 'open' }), OFF = ' spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off"';
    root.innerHTML = '<style>' + CSS + '</style><button type="button" class="open go">▶ Write and run it here</button>' +
      '<div class="box" hidden><textarea class="code" rows="8" wrap="off"' + OFF + '></textarea>' +
      '<div class="keys"' + (coarse ? '' : ' hidden') + '></div>' +
      '<label class="in" hidden>Program input, one answer per line<textarea rows="2"' + OFF + '></textarea></label>' +
      '<pre class="out" tabindex="0" aria-label="Output" hidden></pre>' +
      (IS_C ? '<p class="note" hidden>This runs with a C++ compiler, which is stricter than C. If your C is correct but does not compile, that may be why. For example, malloc needs a cast: (int *)malloc(…).</p>' : '') +
      '<div class="bar"><button type="button" class="run">▶ Run</button><button type="button" class="stop" hidden>■ Stop</button>' +
      '<span class="say" role="status"></span><button type="button" class="clear">Reset</button></div></div>';
    ex.appendChild(host);
    var $ = function (s) { return root.querySelector(s); };
    var ta = $('.code'), out = $('.out'), say = $('.say'), runB = $('.run'), stopB = $('.stop'), clearB = $('.clear'), inBox = $('.in'), inp = $('.in textarea'), note = $('.note');
    var tag = ex.querySelector('.ex-tag'), name = tag ? tag.textContent.trim() : 'Exercise ' + n;
    ta.setAttribute('aria-label', 'Your code, ' + name);
    if (!coarse) runB.title = 'Ctrl+Enter';
    // the page's own shortcuts (scroll pacer, quiz) must not fire while typing here
    ['keydown', 'keyup', 'keypress'].forEach(function (t) { host.addEventListener(t, function (e) { e.stopPropagation(); }); });

    ['focusin', 'focusout'].forEach(function (t) { host.addEventListener(t, function () { document.documentElement.classList.toggle('lr-coding', t === 'focusin'); }); });

    function fit() { ta.style.height = 'auto'; ta.style.height = Math.max(124, ta.scrollHeight) + 'px'; inBox.hidden = !READS.test(ta.value); }
    function store() { keep(n, ta.value === START ? '' : ta.value); }   // the untouched start is not worth keeping
    function show(focus) {
      $('.open').hidden = true; $('.box').hidden = false; fit();
      if (focus) { ta.focus(); var at = ta.value.indexOf('{\n    ') + 6; if (ta.value === START) ta.setSelectionRange(at, at); }
    }
    $('.open').onclick = function () { show(true); };

    /* ---- editing ---- */
    var gone = null, warned = false;   // gone: the code Reset took away, until something is typed
    function type(text, back) { // through execCommand so the browser's own undo keeps working
      ta.focus();
      var done = false; try { done = document.execCommand('insertText', false, text); } catch (e) {}
      if (!done) { ta.setRangeText(text, ta.selectionStart, ta.selectionEnd, 'end'); changed(); }
      if (back) ta.setSelectionRange(ta.selectionStart - back, ta.selectionStart - back);
    }
    function changed() {
      if (/[“”‘’—]/.test(ta.value)) { // phones turn quotes into curly ones and -- into a dash, which do not compile
        var tidy = function (s) { return s.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/—/g, '--'); };
        var a = tidy(ta.value.slice(0, ta.selectionStart)).length, b = tidy(ta.value.slice(0, ta.selectionEnd)).length;
        ta.value = tidy(ta.value); ta.setSelectionRange(a, b);
      }
      if (gone !== null) { gone = null; clearB.textContent = 'Reset'; }
      fit(); store();
    }
    ta.addEventListener('input', changed);
    inp.addEventListener('input', function () { keep(n + 'i', inp.value); });
    function lineBefore() { var v = ta.value.slice(0, ta.selectionStart); return v.slice(v.lastIndexOf('\n') + 1); }
    function eat(k) { // take k characters away before the caret
      ta.setSelectionRange(ta.selectionStart - k, ta.selectionStart);
      var ok = false; try { ok = document.execCommand('delete'); } catch (x) {} if (!ok) { ta.setRangeText(''); changed(); }
    }
    ta.addEventListener('beforeinput', function (e) {
      if (!e.cancelable || e.isComposing) return;
      var l = lineBefore(), blank = /^(?: {4})+$/.test(l);
      if (e.inputType === 'insertLineBreak' || e.inputType === 'insertParagraph') {
        e.preventDefault();
        var pad = l.match(/^ */)[0], opens = /\{\s*(\/\/.*)?$/.test(l), closes = opens && ta.value.charAt(ta.selectionEnd) === '}';
        type('\n' + pad + (opens ? '    ' : '') + (closes ? '\n' + pad : ''), closes ? pad.length + 1 : 0);
      } else if (e.inputType === 'insertText' && e.data === '}' && blank && ta.selectionStart === ta.selectionEnd) {
        e.preventDefault(); eat(4); type('}');
      } else if (e.inputType === 'deleteContentBackward' && ta.selectionStart === ta.selectionEnd && blank) { e.preventDefault(); eat(4); }
    });
    function go(e) { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run(); return true; } }
    inp.addEventListener('keydown', go);
    ta.addEventListener('keydown', function (e) {
      if (go(e)) return;
      if (e.key === 'Escape') ta.blur();   // then Tab moves on to Run
      else if (e.key === 'Tab' && !e.ctrlKey && !e.altKey && !e.metaKey) {
        if (e.shiftKey) { if (/^ {4,}$/.test(lineBefore())) { e.preventDefault(); eat(4); } return; }
        e.preventDefault(); type('    ');
      }
    });
    KEYS.forEach(function (k) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = k[0]; b.setAttribute('aria-label', k[2] || 'Type ' + k[1]);
      b.addEventListener('pointerdown', function (e) { e.preventDefault(); });   // keep the keyboard and the caret where they are
      b.onclick = function () { type(k[1], /^(\(\)|\[\]|\{\}|""|'')$/.test(k[1]) ? 1 : 0); };
      $('.keys').appendChild(b);
    });
    clearB.onclick = function () {
      if (gone !== null) { ta.value = gone; gone = null; clearB.textContent = 'Reset'; }
      else if (ta.value !== START) { gone = ta.value; ta.value = START; clearB.textContent = 'Undo'; }
      fit(); store();
      if (!cur || cur !== job) { out.hidden = true; say.textContent = ''; if (note) note.hidden = true; }
    };

    /* ---- running ---- */
    var job = null;
    function busy(on) { runB.hidden = on; stopB.hidden = !on; }
    function run() {
      if (cur && cur === job) return;
      if (!ta.value.trim()) { say.textContent = 'Write some code first.'; ta.focus(); return; }
      if (READS.test(ta.value) && !inp.value && !warned) { // asked once: running without input is allowed
        warned = true; say.textContent = 'This program reads input. Type it above, then press Run.'; inp.focus(); return;
      }
      if (cur) cur.stop('Stopped: another box is running.');
      var me = job = cur = { stop: function (msg) { finish(msg); } }, slow, end;
      function finish(msg) { clearTimeout(slow); clearTimeout(end); if (cur === me) cur = null; busy(false); say.textContent = msg; }
      function part(s, err) { if (!s) return; var e = document.createElement('span'); if (err) e.className = 'err'; e.textContent = s; out.appendChild(e); out.hidden = false; }
      busy(true); out.hidden = true; out.textContent = ''; if (note) note.hidden = true; say.textContent = 'Compiling and running…';
      slow = setTimeout(function () { say.textContent = 'Still waiting for the run service…'; }, 8000);
      end = setTimeout(function () { finish('No answer from the run service. Check the connection, then press Run again.'); }, WAIT);
      send(ta.value, READS.test(ta.value) ? inp.value : '').then(function (d) {
        if (cur !== me) return;   // stopped, or another run started: this answer is late
        var text = d.stdout || '', bad = d.status && d.status.id === 6;
        part(text.slice(0, LIMIT)); if (text.length > LIMIT) part('\n(The rest is not shown: more than 20,000 characters.)', true);
        if (bad) part((d.compile_output || d.stderr || '').slice(0, LIMIT), true); else part((d.stderr || '').slice(0, LIMIT), true);
        if (bad && note) note.hidden = false;
        finish(verdict(d, !!text));
      }).catch(function (e) { if (cur === me) finish(e && e.message || 'Something went wrong. Press Run to try again.'); });
    }
    runB.onclick = run;
    stopB.onclick = function () { if (cur && cur === job) job.stop('Stopped.'); };

    var d = read(); ta.value = START; if (typeof d[n + 'i'] === 'string') inp.value = d[n + 'i'];
    if (typeof d[n] === 'string' && d[n]) { ta.value = d[n]; show(false); }
  }

  /* the mascot's bubble must not cover the code while a box is in use */
  var css = document.createElement('style');
  css.textContent = '.pixel-companion,.bit-companion{transition:opacity .15s,visibility .15s}html.lr-coding .pixel-companion,html.lr-coding .bit-companion{opacity:0;visibility:hidden}';
  document.head.appendChild(css);
  document.querySelectorAll('.exercise').forEach(function (ex, i) { if (skip.indexOf(i + 1) < 0) mount(ex, i + 1); });
})();
