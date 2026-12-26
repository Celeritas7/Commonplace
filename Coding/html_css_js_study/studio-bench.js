/* studio-bench.js: a small code editor with its own preview, used by Practice sets and My Pages.
 * It never touches the shared study project: each caller gives it the files and hears about every edit.
 * create({ host, actions, onEdit(files), onClick(name) }) builds it; open({ files, file, only }) loads code. */
(function () {
  'use strict';
  var NAMES = { html: 'index.html', css: 'style.css', js: 'script.js' }, FILES = ['html', 'css', 'js'], MAX = 30000, count = 0;
  function create(options) {
    var host = options.host, id = 'wb-bench-' + (++count), files = { html: '', css: '', js: '' }, file = 'html', running = false;
    host.classList.add('wb-bench');
    host.innerHTML = '<div class="wb-work-actions"><button type="button" class="wb-primary" data-bench="run">Run preview</button>' +
      (options.actions || []).map(function (a) { return '<button type="button" data-bench="' + a[0] + '"' + (a[2] ? ' class="' + a[2] + '"' : '') + '>' + a[1] + '</button>'; }).join('') +
      '<button type="button" data-bench="stop" hidden>Stop</button></div>' +
      '<p class="wb-run-status" data-bench-status role="status" aria-live="polite"></p><div data-bench-result></div>' +
      '<div class="wb-mobile-panes" aria-label="Code or result"><button type="button" data-bench-pane="code">Code</button><button type="button" data-bench-pane="result">Browser result</button></div>' +
      '<div data-bench-keys></div>' +
      '<div class="wb-work-grid" data-pane="code" data-layout="tabs"><div class="wb-code-editor"><div class="wb-file-tabs" aria-label="Files">' +
      FILES.map(function (f) { return '<button type="button" data-bench-file="' + f + '">' + NAMES[f] + '</button>'; }).join('') + '</div>' +
      '<label class="wb-editor-label" for="' + id + '"></label><textarea class="wb-editor" id="' + id + '" rows="11" maxlength="' + MAX + '" spellcheck="false" autocomplete="off" autocapitalize="off" autocorrect="off"></textarea></div>' +
      '<div class="wb-preview-pane"><div class="wb-preview-head">BROWSER RESULT</div><div class="wb-preview-empty">Run your code to see it here.</div><div data-bench-preview></div><details class="wb-console"><summary>Console</summary><pre aria-live="polite"></pre></details></div></div>';
    var $ = function (s) { return host.querySelector(s); }, area = $('textarea'), grid = $('.wb-work-grid'), log = $('.wb-console pre');
    function status(text, error) { $('[data-bench-status]').textContent = text; $('[data-bench-status]').dataset.error = String(!!error); }
    function pane(name) { grid.dataset.pane = name; host.querySelectorAll('[data-bench-pane]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.benchPane === name)); }); }
    var preview = window.WebStudioPreview.create({ container: $('[data-bench-preview]'), onStatus: status, onLog: function (m) { log.textContent = (log.textContent + '\n' + m).trim().slice(-6000); } });
    var keys = window.WebStudioKeys ? window.WebStudioKeys.attach({ host: $('[data-bench-keys]'), area: function () { return area; }, lang: function () { return file; } }) : null;
    function show(name) {
      file = name; area.value = files[file]; $('.wb-editor-label').textContent = 'Edit ' + NAMES[file];
      host.querySelectorAll('[data-bench-file]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.benchFile === file)); });
      if (keys) keys.refresh();
    }
    function begin() { log.textContent = ''; $('.wb-preview-empty').hidden = true; $('[data-bench="stop"]').hidden = false; running = true; }
    function end() { if (running) preview.stop(); running = false; $('.wb-preview-empty').hidden = false; $('[data-bench="stop"]').hidden = true; status(''); }
    host.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b || b.disabled) return;
      if (b.dataset.benchFile) { show(b.dataset.benchFile); pane('code'); }
      else if (b.dataset.benchPane) pane(b.dataset.benchPane);
      else if (b.dataset.bench === 'run') api.run();
      else if (b.dataset.bench === 'stop') { end(); pane('code'); }
      else if (b.dataset.bench && options.onClick) options.onClick(b.dataset.bench);
    });
    area.addEventListener('input', function () { files[file] = area.value; if (running) status('Code changed. Run the preview again to see it.'); options.onEdit(api.files()); });
    var api = {
      open: function (next) {
        end(); FILES.forEach(function (f) { files[f] = String(next.files[f] || ''); });
        $('.wb-file-tabs').hidden = !!next.only; log.textContent = ''; api.result('');
        show(next.file || 'html'); pane('code');
      },
      files: function () { return { html: files.html, css: files.css, js: files.js }; },
      run: function (other) { begin(); pane('result'); preview.run(other || api.files()); },
      check: function (exerciseId) { begin(); pane('result'); return preview.check(api.files(), exerciseId).then(function (r) { running = false; $('.wb-preview-empty').hidden = false; $('[data-bench="stop"]').hidden = true; pane('code'); return r; }); },
      stop: end, status: status,
      result: function (html) { $('[data-bench-result]').innerHTML = html; },
      button: function (name) { return $('[data-bench="' + name + '"]'); }
    };
    return api;
  }
  window.WebStudioBench = { create: create, NAMES: NAMES, MAX: MAX };
})();
