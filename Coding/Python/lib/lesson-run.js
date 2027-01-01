/* lesson-run.js — a Run box under the "Your turn" exercises. Loaded by lesson-reader.js (no change to the lesson HTML).
   Write Python in the lesson and run it: CPython (the bundled Pyodide) in lib/py-worker.js, loaded on the first Run.
   - Every run is a fresh program, like running a script: nothing is kept from the run before, only print() shows.
   - input(): the program stops, the box asks, and the program is run again from the top with the answers so far and the
     same random numbers. So it needs no SharedArrayBuffer, whose page headers would block the lesson's other scripts.
   - ■ Stop ends the worker; the next run gets a new one. Printing stops at 20,000 characters.
   - What you write is kept on this device: localStorage lr:run:<lesson file> = {"1": code, ...}.
   Also used by topic-problems.js (the problems under the topic notebooks): LessonRunBox(element, name, {start, tests, judge, solved}) is the
   same box with given lines and a ✓ Check button, which runs the code once per test, each time with other values in the given lines.
   The box lives in a shadow root on purpose: extras.js finds saved highlights and bookmarks by the page's text, and text
   added in the middle of a lesson would move them. For the same reason the host element must stay empty. */
(function () {
  'use strict';
  if (window.__lessonRun || !window.Worker || !Element.prototype.attachShadow) return;
  window.__lessonRun = 1;
  var ME = document.currentScript && document.currentScript.src; if (!ME) return;
  var WORKER = new URL('py-worker.js', ME).href, INDEX = new URL('../../../_lib/pyodide/', ME).href;
  var FILE = location.pathname.split('/').pop(), LID = (FILE.match(/Py_Lesson_([0-9]+_[0-9]+)\.html$/) || [])[1];
  if (!LID && !window.NB_PROBLEMS) return;
  /* exercises with nothing to run here: written answers, commands for your own PC, work in your notebooks */
  var NO_CODE = { '0_1': [1, 2, 3], '0_2': [1, 2, 3], '0_3': [3], '0_4': [3], '1_1': [3], '2_2': [3], '5_3': [2, 3], '5_4': [1, 2, 3] };
  var KEY = 'lr:run:' + FILE, SEEN = 'cp-py-pyodide-seen';
  var coarse = !!(window.matchMedia && matchMedia('(pointer:coarse)').matches);
  function read() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  function keep(n, code) { try { var d = read(); if (code.trim()) d[n] = code; else delete d[n]; localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} }

  /* ---------- the Python side: one fresh namespace per run, output and input sent to the page ---------- */
  var HELPER = [
    'def __cp_make():',
    '    import sys, io, builtins, traceback, linecache, random, js',
    '    from pyodide.ffi import to_js',
    '    LIMIT, NAME = 20000, "your_code.py"',
    '    class Halt(BaseException): pass',
    '    def run(src, answers, seed, rid):',
    '        st = {"n": 0, "halt": ""}',
    '        def post(**m): js.postMessage(to_js(dict(m, rid=rid), dict_converter=js.Object.fromEntries))',
    '        def halt(why, **m):',
    '            st["halt"] = why; out.send(); err.send(); post(t=why, **m); raise Halt()',
    '        class Out(io.TextIOBase):',
    '            def __init__(self, kind): self.kind, self.buf = kind, []',
    '            def writable(self): return True',
    '            def send(self):',
    '                if self.buf: s = "".join(self.buf); self.buf = []; post(t="text", kind=self.kind, s=s)',
    '            def flush(self): self.send()',
    '            def write(self, s):',
    '                if st["halt"]: raise Halt()',
    '                if not isinstance(s, str): raise TypeError("write() argument must be str, not " + type(s).__name__)',
    '                room = LIMIT - st["n"]; st["n"] += len(s); self.buf.append(s[:room])',
    '                if len(s) > room: halt("limit")',
    '                if "\\n" in s: self.send()',
    '                return len(s)',
    '        out, err = Out("out"), Out("err")',
    '        def ask(prompt=""):',
    '            out.write(str(prompt))',
    '            if st["halt"]: raise Halt()',
    '            if not answers: halt("ask")',
    '            a = answers.pop(0); out.write(a + "\\n"); return a',
    '        old = sys.stdout, sys.stderr, builtins.input',
    '        ok = True',
    '        sys.stdout, sys.stderr, builtins.input = out, err, ask',
    '        random.seed(seed)',
    '        linecache.cache[NAME] = (len(src), None, src.splitlines(True), NAME)',
    '        try:',
    '            exec(compile(src, NAME, "exec"), {"__name__": "__main__", "__builtins__": builtins})',
    '        except Halt: ok = False',
    '        except SystemExit as e:',
    '            if isinstance(e.code, str) and not st["halt"]: err.write(e.code + "\\n")',
    '        except BaseException as e:',
    '            ok = False',
    '            if not st["halt"]:',
    '                tb = e.__traceback__.tb_next if e.__traceback__ else None',
    '                st["n"] = 0; err.write("".join(traceback.format_exception(type(e), e, tb)))',
    '        finally:',
    '            sys.stdout, sys.stderr, builtins.input = old',
    '        out.send(); err.send()',
    '        post(t="end", ok=ok, halt=st["halt"])',
    '    return run',
    '__cp_run = __cp_make()',
    'del __cp_make'
  ].join('\n');

  /* ---------- the engine: one worker for the page, one run at a time ---------- */
  var w = null, up = null, cur = null, rid = 0;
  function seen() { try { return localStorage.getItem(SEEN) === '1'; } catch (e) { return false; } }
  function kill() { if (w) w.terminate(); w = null; up = null; }
  function start(note) {
    if (up) return up;
    var me = w = new Worker(WORKER);
    return (up = new Promise(function (ok, no) {
      var live = false;
      function fail(m) { if (me !== w) return; kill(); no(new Error(m)); }
      me.onmessage = function (e) {
        var m = e.data || {}; if (me !== w) return;
        if (m.t === 'progress') note(m.total ? Math.min(99, Math.round(100 * m.loaded / m.total)) : 0);
        else if (m.t === 'ready') me.postMessage({ t: 'run', id: 0, code: HELPER });
        else if (m.t === 'loadfail') fail(m.message);
        else if (m.id === 0) { if (m.t === 'done') { live = true; try { localStorage.setItem(SEEN, '1'); } catch (x) {} ok(); } else if (m.t === 'error') fail(m.traceback); }
        else if (cur) cur.on(m);
      };
      me.onerror = function (ev) {
        if (ev && ev.preventDefault) ev.preventDefault();
        if (!live) return fail(ev && ev.message || 'the Python worker did not start');
        if (me === w) { kill(); if (cur) cur.on({ t: 'crash' }); }
      };
      me.postMessage({ t: 'init', indexURL: INDEX, measure: !seen(), sab: null });
    }));
  }
  function imports(src) { // so the worker loads numpy and friends: it looks for import lines, not inside a string
    var names = {}, re = /^[ \t]*(?:import|from)[ \t]+([A-Za-z_]\w*)/gm, m;
    while ((m = re.exec(src))) names[m[1]] = 1;
    names = Object.keys(names); return names.length ? 'if False: import ' + names.join(', ') + '\n' : '';
  }

  /* one run without showing it, for the check: -> {out, err, ok, halt} */
  function silent(src, own) {
    if (cur) cur.stop('Stopped: another box is running.');
    return new Promise(function (res) {
      var id = ++rid, out = '', err = '', ok = false, halt = '', t = 0, over = false, me;
      function fin(why) { if (over) return; over = true; clearTimeout(t); if (why) { halt = why; kill(); } if (cur === me) cur = null; res({ out: out, err: err, ok: ok, halt: halt }); }
      me = cur = {
        stop: function () { fin('stop'); }, note: own.note,
        on: function (m) {
          if (m.t === 'crash' || (m.t === 'error' && m.id === id)) return fin('crash');
          if (m.t === 'done' && m.id === id) return fin('');
          if (m.rid !== id) return;
          if (m.t === 'text') { if (m.kind === 'err') err += m.s; else out += m.s; }
          else if (m.t === 'ask' || m.t === 'limit') fin(m.t);
          else if (m.t === 'end') ok = m.ok;
        }
      };
      start(function (pc) { if (cur) cur.note(pc); }).then(function () {
        if (cur !== me) return;
        t = setTimeout(function () { fin('time'); }, 6000);
        w.postMessage({ t: 'run', id: id, code: imports(src) + '__cp_run(' + JSON.stringify(src) + ', [], 1, ' + id + ')' });
      }, function () { fin('load'); });
    });
  }

  /* ---------- the box ---------- */
  var CSS = [
    ':host{display:block;margin:10px 0 4px}',
    '*{box-sizing:border-box}[hidden]{display:none!important}',
    'button{flex:0 0 auto;white-space:nowrap;font:600 14px/1 var(--f-mono,ui-monospace,monospace);min-height:44px;padding:0 16px;border-radius:10px;border:1px solid var(--line,#d2dacb);background:var(--card,#fbfcf6);color:var(--ink,#1a2820);cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}',
    'button:focus-visible,textarea:focus-visible,input:focus-visible{outline:2px solid var(--green,#2f6b4f);outline-offset:2px}',
    '.go{background:var(--green-deep,#16352a);border-color:transparent;color:var(--on-deep,#eaf2ea)}',
    '.box{border:1px solid var(--code-line,#284736);border-radius:12px;overflow:hidden;background:var(--code-bg,#152620)}',
    'textarea{display:block;width:100%;min-height:124px;margin:0;padding:14px;border:0;border-radius:0;resize:none;overflow:auto hidden;white-space:pre;background:transparent;color:var(--code-ink,#dceadf);caret-color:var(--mint,#6fce9a);font:400 16px/1.6 var(--f-mono,ui-monospace,monospace);tab-size:4}',
    'textarea:focus-visible{outline-offset:-2px;border-radius:12px}',
    'textarea::placeholder{color:var(--code-dim,#84a090)}',
    '.keys{display:flex;gap:6px;overflow-x:auto;padding:0 10px 8px;scrollbar-width:none}',
    '.keys button{flex:0 0 auto;min-width:44px;padding:0 10px;background:var(--code-bg-2,#1b3029);border-color:var(--code-line,#284736);color:var(--code-ink,#dceadf)}',
    '.bar{display:flex;align-items:center;gap:8px;padding:8px 10px;border-top:1px solid var(--code-line,#284736)}',
    '.bar .run,form .go{background:var(--mint,#6fce9a);border-color:transparent;color:var(--on-green-2,#08130b)}',
    '.bar .stop{background:var(--err,#e79088);border-color:transparent;color:#1c0906}',
    '.bar .clear{background:transparent;border-color:transparent;color:var(--code-dim,#84a090)}',
    '.say{flex:1 1 auto;min-width:0;color:var(--code-dim,#84a090);font:500 13px/1.35 var(--f-mono,ui-monospace,monospace)}',
    '.out{margin:0;padding:12px 14px;border-top:1px solid var(--code-line,#284736);max-height:340px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;color:var(--code-ink,#dceadf);font:400 14px/1.55 var(--f-mono,ui-monospace,monospace)}',
    '.out .err{color:var(--err,#e79088)}.out img{display:block;max-width:100%;background:#fff;border-radius:6px;margin-top:8px}',
    '.check{background:var(--code-bg-2,#1b3029);border-color:var(--mint,#6fce9a);color:var(--code-ink,#dceadf)}button:disabled{opacity:.55}',
    '.verdict{padding:12px 14px;border-top:1px solid var(--code-line,#284736);background:var(--bad-soft,#f9ece7);color:var(--ink,#1a2820);font:400 17px/1.5 var(--f-serif,"EB Garamond",Georgia,serif)}.verdict.ok{background:var(--ok-soft,#e8f4ec)}',
    '.verdict b{font-weight:700}.verdict pre{margin:4px 0 8px;padding:8px 10px;max-height:160px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;border:1px solid var(--line,#d2dacb);border-radius:8px;background:var(--card,#fbfcf6);font:400 13px/1.5 var(--f-mono,ui-monospace,monospace)}',
    'form{display:flex;gap:8px;padding:8px 10px;border-top:1px solid var(--code-line,#284736)}',
    'form input{flex:1 1 auto;min-width:0;height:44px;padding:0 12px;border:1px solid var(--mint,#6fce9a);border-radius:10px;background:var(--code-bg-2,#1b3029);color:var(--code-ink,#dceadf);font:400 16px/1 var(--f-mono,ui-monospace,monospace)}'
  ].join('\n');
  var KEYS = [['⇥', '    ', 'Indent'], [':', ':'], ['( )', '()'], ['[ ]', '[]'], ['" "', '""'], ['=', '='], ['_', '_'], ['{ }', '{}'], ['#', '# '], ["' '", "''"]];

  function mount(ex, n, opts) {
    opts = opts || {}; var given = opts.start ? opts.start + '\n\n' : '';
    var host = document.createElement('div'); host.className = 'lrun';
    var root = host.attachShadow({ mode: 'open' });
    root.innerHTML = '<style>' + CSS + '</style><button type="button" class="open go">▶ Write and run it here</button>' +
      '<div class="box" hidden><textarea rows="5" wrap="off" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off"></textarea>' +
      '<div class="keys"' + (coarse ? '' : ' hidden') + '></div><pre class="out" tabindex="0" aria-label="Output" hidden></pre><div class="verdict" role="status" hidden></div>' +
      '<form hidden><input type="text" aria-label="Your answer to input()" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="send"><button type="submit" class="go">Enter</button></form>' +
      '<div class="bar"><button type="button" class="run">▶ Run</button><button type="button" class="check" hidden>✓ Check</button><button type="button" class="stop" hidden>■ Stop</button>' +
      '<span class="say" role="status"></span><button type="button" class="clear">Clear</button></div></div>';
    ex.appendChild(host);
    var $ = function (s) { return root.querySelector(s); };
    var ta = $('textarea'), out = $('.out'), say = $('.say'), runB = $('.run'), stopB = $('.stop'), clearB = $('.clear'), form = $('form'), ans = $('form input');
    var tag = ex.querySelector('.ex-tag'), name = opts.title || (tag ? tag.textContent.trim() : 'Exercise ' + n);
    ta.setAttribute('aria-label', 'Your code, ' + name); ta.placeholder = '# your code here';
    if (!coarse) runB.title = 'Ctrl+Enter';
    // the page's own shortcuts (scroll pacer, quiz) must not fire while typing here
    ['keydown', 'keyup', 'keypress'].forEach(function (t) { host.addEventListener(t, function (e) { e.stopPropagation(); }); });

    function fit() { ta.style.height = 'auto'; ta.style.height = Math.max(124, ta.scrollHeight) + 'px'; }
    function show(focus) { $('.open').hidden = true; $('.box').hidden = false; fit(); if (focus) ta.focus(); }
    $('.open').onclick = function () { show(true); };

    /* ---- editing ---- */
    var gone = null;   // the code Clear took away, until something is typed
    function type(text, back) { // through execCommand so the browser's own undo keeps working
      ta.focus();
      var done = false; try { done = document.execCommand('insertText', false, text); } catch (e) {}
      if (!done) { ta.setRangeText(text, ta.selectionStart, ta.selectionEnd, 'end'); changed(); }
      if (back) ta.setSelectionRange(ta.selectionStart - back, ta.selectionStart - back);
    }
    function changed() {
      if (/[“”‘’]/.test(ta.value)) { // phones turn quotes into curly ones, which Python refuses
        var a = ta.selectionStart, b = ta.selectionEnd;
        ta.value = ta.value.replace(/[“”]/g, '"').replace(/[‘’]/g, "'"); ta.setSelectionRange(a, b);
      }
      if (gone !== null && ta.value) { gone = null; clearB.textContent = 'Clear'; }
      fit(); save();
    }
    function save() { keep(n, ta.value.trim() === given.trim() ? '' : ta.value); }
    ta.addEventListener('input', changed);
    function lineBefore() { var v = ta.value.slice(0, ta.selectionStart); return v.slice(v.lastIndexOf('\n') + 1); }
    ta.addEventListener('beforeinput', function (e) {
      if (!e.cancelable || e.isComposing) return;
      var l = lineBefore();
      if (e.inputType === 'insertLineBreak' || e.inputType === 'insertParagraph') {
        e.preventDefault(); type('\n' + l.match(/^[ ]*/)[0] + (/:\s*(#.*)?$/.test(l) ? '    ' : ''));
      } else if (e.inputType === 'deleteContentBackward' && ta.selectionStart === ta.selectionEnd && l && /^ +$/.test(l) && l.length % 4 === 0) {
        e.preventDefault(); ta.setSelectionRange(ta.selectionStart - 4, ta.selectionStart);
        var ok = false; try { ok = document.execCommand('delete'); } catch (x) {} if (!ok) { ta.setRangeText(''); changed(); }
      }
    });
    ta.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run([]); }
      else if (e.key === 'Escape') ta.blur();   // then Tab moves on to Run
      else if (e.key === 'Tab' && !e.ctrlKey && !e.altKey && !e.metaKey) {
        if (e.shiftKey) { var l = lineBefore(); if (/^ {4,}$/.test(l)) { e.preventDefault(); ta.setRangeText('', ta.selectionStart - 4, ta.selectionStart, 'end'); changed(); } return; }
        e.preventDefault(); type('    ');
      }
    });
    KEYS.forEach(function (k) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = k[0]; b.setAttribute('aria-label', k[2] || 'Type ' + k[1].trim());
      b.addEventListener('pointerdown', function (e) { e.preventDefault(); });   // keep the keyboard and the caret where they are
      b.onclick = function () { type(k[1], /^(\(\)|\[\]|\{\}|""|'')$/.test(k[1]) ? 1 : 0); };
      $('.keys').appendChild(b);
    });
    clearB.onclick = function () {
      if (gone !== null) { ta.value = gone; gone = null; clearB.textContent = 'Clear'; }
      else if (ta.value && ta.value !== given) { gone = ta.value; ta.value = given; clearB.textContent = 'Undo'; }
      fit(); save(); verdict.hidden = true;
      if (!mine()) { out.hidden = true; form.hidden = true; say.textContent = ''; }
    };

    /* ---- running ---- */
    var job = null, checkB = $('.check'), verdict = $('.verdict');
    function mine() { return !!job && cur === job; }
    function busy(on) { runB.hidden = on; stopB.hidden = !on; checkB.hidden = on || !opts.tests; }
    function run(answers, seed) {
      var src = ta.value; if (answers.src != null) src = answers.src;
      if (!src.trim()) { say.textContent = 'Write some code first.'; ta.focus(); return; }
      if (cur) cur.stop('Stopped: another box is running.');
      var id = ++rid, parts = [], raf = 0, asked = false, ended = false, t0 = 0, slow = 0, guard = 0, me;
      seed = seed || 1 + Math.floor(Math.random() * 1e9);
      function paint() {
        raf = 0; out.textContent = '';
        parts.forEach(function (p) { var s = document.createElement('span'); if (p[0] === 'err') s.className = 'err'; s.textContent = p[1]; out.appendChild(s); });
        out.hidden = !parts.length; out.scrollTop = out.scrollHeight;
      }
      function add(kind, s) { var l = parts[parts.length - 1]; if (l && l[0] === kind) l[1] += s; else parts.push([kind, s]); if (!raf) raf = requestAnimationFrame(paint); }
      function finish(msg) { clearTimeout(slow); clearTimeout(guard); if (cur === me) cur = null; busy(false); if (raf) cancelAnimationFrame(raf); paint(); say.textContent = msg; }
      /* the program was told to end (it asked, or printed too much). A bare "except:" can swallow that, so make sure. */
      function mustEnd() { guard = setTimeout(function () { if (!ended) { ended = true; kill(); if (cur === me) cur = null; } }, 400); }
      function askFor() {
        asked = true; clearTimeout(slow); busy(false); paint(); say.textContent = 'Your program is waiting for input().';
        form.hidden = false; ans.value = ''; ans.focus({ preventScroll: true }); form.scrollIntoView({ block: 'nearest' });
        form.onsubmit = function (e) {
          e.preventDefault(); form.hidden = true;
          var next = answers.concat([ans.value]); next.src = src;
          if (!ended) { ended = true; kill(); } if (cur === me) cur = null;
          run(next, seed);
        };
      }
      me = job = cur = {
        stop: function (msg) { ended = true; kill(); form.hidden = true; finish(msg); },
        on: function (m) {
          if (m.t === 'crash' || (m.t === 'error' && m.id === id)) {
            if (asked) { ended = true; kill(); if (cur === me) cur = null; return; }
            if (m.t !== 'crash') kill();
            ended = true; if (m.traceback && !m.fatal) add('err', m.traceback);
            finish('Python stopped working on that. Press Run to try again.'); return;
          }
          if (m.t === 'done' && m.id === id) {
            ended = true; clearTimeout(guard); if (asked) { if (cur === me) cur = null; return; }
            finish(me.msg || 'Done.');
            (m.figures || []).forEach(function (f) { var i = new Image(); i.alt = 'Plot'; i.src = 'data:image/png;base64,' + f; out.appendChild(i); out.hidden = false; });
            return;
          }
          if (m.rid !== id) return;
          if (m.t === 'text') add(m.kind, m.s);
          else if (m.t === 'ask') { askFor(); mustEnd(); }
          else if (m.t === 'limit') { ended = true; kill(); finish('Stopped: it printed more than 20,000 characters. Is there a loop that never ends?'); }
          else if (m.t === 'end' && !m.halt) {
            me.msg = !m.ok ? 'Your code raised an error. The last line says which.' :
              parts.length ? 'Done' + (performance.now() - t0 > 950 ? ' in ' + ((performance.now() - t0) / 1000).toFixed(1) + ' s.' : '.') : 'It ran, but printed nothing. Use print() to see a value.';
          }
        }
      };
      busy(true); form.hidden = true; verdict.hidden = true;
      if (!answers.length) { out.hidden = true; out.textContent = ''; }
      say.textContent = up ? 'Running…' : 'Starting Python…';
      start(function (pc) { if (cur) cur.note(pc); }).then(function () {
        if (cur !== me) return;
        t0 = performance.now(); say.textContent = 'Running…';
        slow = setTimeout(function () { if (cur === me && !ended) say.textContent = 'Still running. If it never ends, press Stop.'; }, 5000);
        w.postMessage({ t: 'run', id: id, code: imports(src) + '__cp_run(' + JSON.stringify(src) + ', ' + JSON.stringify([].slice.call(answers)) + ', ' + seed + ', ' + id + ')' });
      }, function () {
        if (cur !== me) return;
        finish(navigator.onLine === false ? 'Python is not on this device yet. Connect once, or use Study offline on the Python page.' : 'Python did not load. Check the connection, then press Run again.');
      });
      me.note = function (pc) { say.textContent = 'Getting Python ready, first time only (about 14 MB): ' + pc + '%'; };
    }
    runB.onclick = function () { run([]); };

    /* ---- the check: the code runs once per test, with that test's values in the given lines ---- */
    function norm(s) { return String(s).replace(/[ \t]+$/gm, '').replace(/\s+$/, ''); }
    function tell(ok, parts) { // parts: 'text' or ['label', 'text in a box']
      verdict.textContent = ''; verdict.className = 'verdict' + (ok ? ' ok' : ''); verdict.hidden = false;
      parts.forEach(function (p, i) {
        if (typeof p === 'string') { var s = document.createElement(i ? 'span' : 'b'); s.textContent = p + ' '; verdict.appendChild(s); return; }
        var l = document.createElement('div'), b = document.createElement('pre'); l.textContent = p[0]; b.textContent = norm(p[1]) || '(nothing)'; verdict.appendChild(l); verdict.appendChild(b);
      });
    }
    function check() {
      var src = ta.value, i = 0;
      if (!norm(src) || norm(src) === norm(given)) { say.textContent = 'Write your code under the given lines first.'; ta.focus(); return; }
      out.hidden = true; form.hidden = true; verdict.hidden = true;
      function done(ok, parts) { busy(false); say.textContent = ''; tell(ok, parts); if (ok && opts.solved) opts.solved(); }
      function next() {
        if (i >= opts.tests.length) return opts.judge ? judge() : done(true, ['Correct.', 'It also works with other values.']);
        var t = opts.tests[i++], code = src, lost = '', names = Object.keys(t.set);
        names.forEach(function (k) { var re = new RegExp('^' + k + '[ \\t]*=(?!=).*$', 'm'); if (!re.test(code)) lost = k; else code = code.replace(re, function () { return k + ' = ' + t.set[k]; }); });
        if (lost) return done(false, ['Almost.', 'Keep the given line that sets ' + lost + '. The check puts other values there.']);
        var when = names.length ? names.map(function (k) { return k + ' = ' + t.set[k]; }).join('\n') : '';
        if (t.add) code += '\nprint("\\x1e")\n' + t.add;   // a call to the function the task asks for; only what it prints counts
        ask(code, i > 1, function (r) {
          var given2 = t.add ? [['The check ran this under your code:', t.add]] : when ? [['It works with the given values, but not with these:', when]] : [];
          if (!r.ok) return done(false, ['Not yet.', 'Your code raised an error.'].concat(given2, [['Python says:', norm(r.err).split('\n').pop()]]));
          if (opts.judge) return next();
          var got = t.add ? r.out.slice(r.out.lastIndexOf('\x1e') + 2) : r.out;
          if (norm(got) !== norm(t.out)) return done(false, ['Not yet.'].concat(given2, [['It should print:', t.out], ['Yours prints:', got]]));
          next();
        }, when && [['It works with the given values, but not with these:', when]]);
      }
      /* a random result: the judge runs the code many times and looks at all the output */
      function judge() {
        ask('SRC = ' + JSON.stringify(src) + '\n' + opts.judge, true, function (r) {
          if (!r.ok) return done(false, ['Not yet.', 'In some runs your code raises an error.', ['Python says:', norm(r.err).split('\n').pop()]]);
          var said = r.out.split('\x1e');
          if (said.length > 1) return done(false, ['Not yet.', said[0]].concat(said[1].trim() ? [['One run printed:', said[1]]] : []));
          done(true, ['Correct.', 'The check ran it many times.']);
        });
      }
      function ask(code, warm, then, more) {
        var p = silent(code, { note: function (pc) { say.textContent = 'Getting Python ready, first time only (about 14 MB): ' + pc + '%'; } });
        job = cur; busy(true); say.textContent = up && warm ? 'Checking…' : 'Starting Python…';
        p.then(function (r) {
          if (r.halt === 'stop') { busy(false); say.textContent = 'Stopped.'; return; }
          if (r.halt === 'load' || r.halt === 'crash') { busy(false); say.textContent = r.halt === 'load' ? 'Python did not load. Check the connection, then press Check again.' : 'Python stopped working on that. Press Check to try again.'; return; }
          if (r.halt === 'ask') return done(false, ['Not yet.', 'This one does not need input(). Use the given lines.']);
          if (r.halt) return done(false, ['Not yet.', 'The program does not end. Look at what should stop your loop.'].concat(more || []));
          then(r);
        });
      }
      next();
    }
    checkB.onclick = check; checkB.hidden = !opts.tests;
    stopB.onclick = function () { if (mine()) job.stop('Stopped.'); };

    var saved = read()[n]; if (typeof saved === 'string' && saved) { ta.value = saved; show(false); }
    else if (given) { ta.value = given; show(false); }
  }
  if (!LID) { window.LessonRunBox = mount; window.addEventListener('pagehide', function () { if (cur) cur.stop('Stopped.'); }); return; }

  var skip = NO_CODE[LID] || [];
  document.querySelectorAll('.exercise').forEach(function (ex, i) { if (skip.indexOf(i + 1) < 0) mount(ex, i + 1); });
  window.addEventListener('pagehide', function () { if (cur) cur.stop('Stopped.'); });
})();
