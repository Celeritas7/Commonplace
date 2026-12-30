/* bat-run.js — the Run box: buttons, window, variables and files around bat-sim.js. Nothing real is run or saved.
     BAT_RUN.mount(host, { src, sim, code, pace })
       host  an empty element that stays empty     src   the script
       sim   options for BAT_SIM.start             code  the <pre> showing src; the current line is lit there
       pace  ms between commands while Run plays
   The box lives in a shadow root on purpose, as in the Python lessons: extras.js finds saved highlights and
   bookmarks by the page's text, and text added in the middle of a page would move them. */
(function () {
  'use strict';
  var CSS = [
    ':host{display:block}',
    '*{box-sizing:border-box;font-variant-ligatures:none!important}[hidden]{display:none!important}',
    '.box{border:1px solid #28313f;border-radius:12px;overflow:hidden;background:#050709;color:#e8eef7;font:400 14px/1.6 "JetBrains Mono",ui-monospace,Consolas,monospace}',
    'button{white-space:nowrap;font:600 14px/1 inherit;font-family:inherit;min-height:44px;padding:0 14px;border-radius:10px;border:1px solid #28313f;background:#0f141c;color:#d7dee9;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}',
    'button:disabled{color:#5d6a7e;cursor:default}',
    'button:focus-visible,input:focus-visible,pre:focus-visible{outline:2px solid #e8b64c;outline-offset:2px}pre:focus-visible{outline-offset:-2px}',
    '.run,.ask button{background:#6ee29a;border-color:transparent;color:#08130b}.run.stop{background:#e79088;color:#1c0906}.run:disabled{background:#0f141c;border-color:#28313f;color:#5d6a7e}',
    '.bar{display:flex;gap:8px;padding:10px}.run{min-width:112px}',
    '.say{padding:0 14px 12px;min-height:58px;color:#b4c0cf}.say b{color:#f5cd77;font-weight:600}.say div{overflow-wrap:anywhere}.tip{color:#f5cd77}',
    'h4{margin:0;padding:10px 14px 0;font:600 12px/1.4 inherit;font-family:inherit;color:#9aa7b8}',
    '.win{border-top:1px solid #28313f}pre{margin:0;padding:6px 14px 12px;min-height:76px;max-height:320px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;font:inherit}',
    '.echo{color:#9aa7b8}.err{color:#f08d78}.sim,.dim{color:#9aa7b8;font-style:italic}',
    '.cur{display:inline-block;width:8px;height:14px;margin-left:1px;vertical-align:-2px;background:#6ee29a}',
    '.ask{display:flex;gap:8px;padding:0 14px 12px;margin:0}.ask input{flex:1 1 auto;min-width:0;height:44px;padding:0 12px;border:1px solid #6ee29a;border-radius:10px;background:#0f141c;color:#e8eef7;font:400 16px/1 inherit;font-family:inherit}',
    '.two{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:1px;background:#28313f;border-top:1px solid #28313f}.two>div{background:#0b0f16;padding-bottom:12px;min-width:0}',
    'ul{list-style:none;margin:0;padding:4px 14px 0}li{padding:1px 6px;margin:0 -6px;border-radius:4px;overflow-wrap:anywhere}',
    '.new{background:rgba(110,226,154,.14)}.gone{color:#f08d78}.gone s{text-decoration-thickness:1px}.n{color:#f5cd77}small{font-size:12px;color:#9aa7b8;margin-left:8px}.new small{color:#6ee29a}.gone small{color:inherit}',
    '@media(max-width:480px){.bar{display:grid;grid-template-columns:1.5fr 1fr 1fr 1.1fr;gap:6px}button{padding:0 6px}.run{min-width:0}}'
  ].join('\n');

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  /* the reader's folders and files, without the script itself and the folders Windows always has */
  function rows(v, own, dirs) {
    v.drive.forEach(function (f) { dirs[f.path] = f.dir; });   // remembered, so that a removed folder still looks like one
    var all = v.drive.map(function (f) { return { path: f.path, dir: f.dir, at: f.at, fresh: f.isNew, is: f.changed ? 'new' : '' }; })
      .concat(v.removed.map(function (p) { return { path: p, dir: dirs[p], at: '', is: 'gone' }; }));
    return all.filter(function (f) { return f.path.toLowerCase() !== own && f.path !== 'C:\\Windows' && !(f.path === 'C:\\Users' && !all.some(function (g) { return g.path.indexOf('C:\\Users\\') === 0; })); })
      .sort(function (a, b) { a = a.path.toLowerCase().replace(/\\/g, '\u0001'); b = b.path.toLowerCase().replace(/\\/g, '\u0001'); return a < b ? -1 : a > b ? 1 : 0; });
  }

  function mount(host, o) {
    if (host.shadowRoot || !host.attachShadow || !window.BAT_SIM) return;
    var root = host.attachShadow({ mode: 'open' }), sim = window.BAT_SIM.start(o.src, o.sim), own = ((o.sim && o.sim.path) || 'C:\\Work\\script.bat').toLowerCase();
    root.innerHTML = '<style>' + CSS + '</style><div class="box"><div class="bar"><button type="button" class="run"></button><button type="button" class="step">Step</button>' +
      '<button type="button" class="back">Back</button><button type="button" class="reset">Reset</button></div><div class="say" role="status"></div>' +
      '<div class="win"><h4>Window</h4><pre tabindex="0" aria-label="Window"></pre><form class="ask" hidden></form></div>' +
      '<div class="two"><div><h4>Variables</h4><ul class="vars"></ul></div><div><h4>Files</h4><ul class="files"></ul></div></div></div>';
    var $ = function (s) { return root.querySelector(s); }, runB = $('.run'), stepB = $('.step'), backB = $('.back'), resetB = $('.reset'), win = $('pre'), ask = $('.ask');
    var v = sim.state(), timer = 0, playing = false, dirs = {};
    // the page's own shortcuts must not fire while a key is pressed in here
    ['keydown', 'keyup', 'keypress'].forEach(function (t) { host.addEventListener(t, function (e) { e.stopPropagation(); }); });

    function light() {
      if (!o.code) return;
      var s = o.code.style, on = v.steps && !v.ended && v.line; s.backgroundImage = on ? 'linear-gradient(rgba(232,182,76,.26),rgba(232,182,76,.26))' : '';
      if (!on) return;
      var c = getComputedStyle(o.code), h = parseFloat(c.lineHeight);
      s.backgroundRepeat = 'no-repeat'; s.backgroundSize = '100% ' + h + 'px'; s.backgroundPosition = '0 ' + (parseFloat(c.paddingTop) + h * (v.line - 1)) + 'px';
    }
    function item(list, cls) { var li = el('li', cls); list.appendChild(li); return li; }
    function draw(focus) {
      var say = $('.say'), vars = $('.vars'), files = $('.files'), n = v.vars.length + v.loop.length + v.gone.length;
      runB.textContent = playing ? '■ Stop' : v.ended ? '▶ Again' : '▶ Run'; runB.classList.toggle('stop', playing);
      runB.disabled = !!v.waiting; stepB.disabled = v.ended || !!v.waiting; backB.disabled = resetB.disabled = !v.steps;

      say.textContent = '';
      var d = el('div'); say.appendChild(d);
      if (!v.steps) d.textContent = 'Run plays the script. Step does one command at a time.';
      else { if (!v.ended) d.appendChild(el('b', '', 'Line ' + v.line + '  ')); d.appendChild(document.createTextNode(v.note)); }
      if (v.seen) say.appendChild(el('div', 'dim', 'What cmd ran: ' + v.seen));
      if (v.tip) say.appendChild(el('div', 'tip', v.tip));

      win.textContent = '';
      v.out.forEach(function (l, i) { win.appendChild(el('span', l.k, l.t)); if (i < v.out.length - 1) win.appendChild(document.createTextNode('\n')); });
      if (v.waiting) win.appendChild(el('span', 'cur'));
      else if (!v.out.length) win.appendChild(el('span', 'dim', !v.steps ? 'What the script prints shows up here.' : v.ended ? 'It printed nothing.' : 'Nothing printed so far.'));
      win.scrollTop = win.scrollHeight;

      vars.textContent = '';
      v.vars.forEach(function (x) { var li = item(vars, x.changed ? 'new' : ''); li.appendChild(el('span', 'n', x.name)); li.appendChild(document.createTextNode(' = ' + x.value)); });
      v.loop.forEach(function (x) { var li = item(vars); li.appendChild(el('span', 'n', x.name)); li.appendChild(document.createTextNode(' = ' + x.value)); });
      v.gone.forEach(function (x) { item(vars, 'gone').appendChild(el('s', '', x)); });
      if (!n) item(vars, 'dim').textContent = /\bset\b|\bfor\b/i.test(o.src) ? 'None yet.' : 'This script makes none.';

      files.textContent = '';
      var list = rows(v, own, dirs);
      list.forEach(function (f) {
        var p = f.path.split('\\'), li = item(files, f.is), tag = [];
        li.style.paddingLeft = 6 + 16 * (p.length - 2) + 'px';
        li.appendChild(el(f.is === 'gone' ? 's' : 'span', '', p[p.length - 1] + (f.dir ? '\\' : '')));
        if (/R/.test(f.at)) tag.push('read-only'); if (/H/.test(f.at)) tag.push('hidden'); if (f.is === 'gone') tag.push('gone'); else if (f.fresh) tag.push('new'); else if (f.is && !tag.length) tag.push('changed');
        if (tag.length) { li.appendChild(document.createTextNode(' ')); li.appendChild(el('small', '', tag.join(', '))); }
      });
      if (!list.length) item(files, 'dim').textContent = 'This script touches none.';
      light(); question(focus);
    }
    function question(focus) {
      var w = v.waiting; ask.textContent = ''; ask.hidden = !w; ask.onsubmit = function (e) { e.preventDefault(); };
      if (!w) return;
      function button(label, text) { var b = el('button', '', label); b.type = 'button'; b.onclick = function () { reply(text); }; ask.appendChild(b); return b; }
      var first;
      if (w.kind === 'line') {
        first = el('input'); first.type = 'text'; first.setAttribute('aria-label', w.prompt || 'Your answer'); first.autocomplete = 'off'; first.spellcheck = false; first.setAttribute('autocapitalize', 'off'); first.setAttribute('enterkeyhint', 'send');
        ask.appendChild(first); var go = el('button', '', 'Enter'); go.type = 'submit'; ask.appendChild(go);
        ask.onsubmit = function (e) { e.preventDefault(); reply(first.value); };
      } else if (w.kind === 'key') first = button('Press a key', '');
      else if (w.kind === 'yn') { first = button('Y  yes', 'Y'); button('N  no', 'N'); }
      else w.keys.split('').forEach(function (k) { var b = button(k, k); first = first || b; });
      if (focus) { first.focus({ preventScroll: true }); ask.scrollIntoView({ block: 'nearest' }); }
    }

    /* reaching the end of the file does nothing by itself, so leave the last command's note and changes in view */
    function step() {
      var was = v, now = sim.step();
      return now.ended && was.steps && /^End of the file/.test(now.note) ? Object.assign({}, was, { ended: true, steps: now.steps, note: was.note + ' That was the last line.' }) : now;
    }
    var resume = false;   // Run was playing when the script stopped to ask
    function halt() { clearTimeout(timer); playing = false; }
    function next() {
      if (!host.isConnected) { halt(); return; }
      v = step();
      if (v.ended || v.waiting) { resume = !!v.waiting; halt(); }
      else timer = setTimeout(next, v.steps < 40 ? o.pace || 900 : 80);   // a long loop hurries up
      draw(true);
    }
    function play() { playing = true; next(); }
    function reply(text) {
      v = sim.answer(text);
      if (v.waiting) { draw(true); return; }
      if (resume && !v.ended) { playing = true; timer = setTimeout(next, o.pace || 900); }
      draw(); (runB.disabled ? stepB : resume ? runB : stepB).focus({ preventScroll: true });
    }
    function move(f) { return function () { halt(); resume = false; v = f(); draw(true); }; }
    runB.onclick = function () { if (playing) { halt(); draw(); return; } if (v.ended) sim.reset(); play(); };
    stepB.onclick = move(step); backB.onclick = move(sim.back); resetB.onclick = move(sim.reset);
    window.addEventListener('resize', function () { if (host.isConnected) light(); });
    draw();
  }
  window.BAT_RUN = { mount: mount };
})();
