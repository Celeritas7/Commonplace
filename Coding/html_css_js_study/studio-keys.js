/* studio-keys.js: a row of keys above a code editor, for the characters an iPad or phone keyboard hides
 * behind extra taps, plus the pieces typed most often in each language. HTML, CSS and JavaScript each get their own.
 * attach({ host, area(), lang() }) draws the keys into `host`; they type into whatever area() returns.
 * Keys never take the focus: with the keyboard up it stays up, and with it down a key does not call it.
 * They show by default on touch screens. The Keys button turns them on or off, remembered on this device only. */
(function () {
  'use strict';
  var STORE = 'commonplace_web_studio_keys', palettes = [], on = null;
  var VOID = /^(?:area|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/i;
  function touch() { return !!window.matchMedia && matchMedia('(any-pointer: coarse)').matches; }
  function enabled() {
    if (on === null) { var saved = null; try { saved = localStorage.getItem(STORE); } catch (_) {} on = saved === 'on' ? true : saved === 'off' ? false : touch(); }
    return on;
  }

  /* one key: [label, text before the caret, text after it, spoken name]. A selection is wrapped. */
  var tag = function (name) { return ['<' + name + '>', '<' + name + '>', '</' + name + '>', name + ' element']; };
  var prop = function (name) { return [name, name + ': ', ';', name + ' property']; };
  var KEYS = {
    html: [
      [['<', '<', '', 'less than'], ['>', '>', '', 'greater than'], ['/', '/', '', 'slash'], ['=', '=', '', 'equals'], ['" "', '"', '"', 'double quotes'], ['close tag', close, '', 'close the open tag'], ['class', ' class="', '"', 'class attribute'], ['id', ' id="', '"', 'id attribute'], ['href', ' href="#', '"', 'href attribute'], ['<!-- -->', '<!-- ', ' -->', 'comment']],
      ['h1', 'h2', 'p', 'div', 'main', 'section', 'button', 'a', 'ul', 'li', 'span', 'label', 'form'].map(tag).concat([['<img>', '<img src="" alt="', '">', 'img element'], ['<input>', '<input id="', '">', 'input element']])
    ],
    css: [
      [['{ }', block, '', 'braces on new lines'], [':', ': ', '', 'colon'], [';', ';', '', 'semicolon'], ['.', '.', '', 'dot'], ['#', '#', '', 'hash'], ['-', '-', '', 'hyphen'], ['( )', '(', ')', 'parentheses'], ['px', 'px', '', 'pixels'], ['%', '%', '', 'percent'], ['rem', 'rem', '', 'rem unit'], ['--', '--', '', 'two hyphens'], ['var( )', 'var(--', ')', 'var function'], ['/* */', '/* ', ' */', 'comment']],
      ['color', 'background', 'padding', 'margin', 'font-size', 'border', 'border-radius', 'width', 'display', 'gap', 'text-align'].map(prop).concat([['flex', 'flex', '', 'flex'], ['grid', 'grid', '', 'grid'], ['center', 'center', '', 'center']])
    ],
    js: [
      [['( )', '(', ')', 'parentheses'], ['{ }', block, '', 'braces on new lines'], ['[ ]', '[', ']', 'square brackets'], [';', ';', '', 'semicolon'], ['" "', '"', '"', 'double quotes'], ['` `', '`', '`', 'backticks'], ['${ }', '${', '}', 'template value'], ['.', '.', '', 'dot'], ['=', ' = ', '', 'equals'], ['===', ' === ', '', 'strictly equals'], ['=>', ' => ', '', 'arrow'], ['+', ' + ', '', 'plus'], ['!', '!', '', 'not'], ['||', ' || ', '', 'or'], ['&&', ' && ', '', 'and'], ['//', '// ', '', 'comment']],
      [['const', 'const ', '', 'const'], ['let', 'let ', '', 'let'], ['if', 'if (', ') {}', 'if'], ['for of', 'for (const ', ' of ) {}', 'for of loop'], ['function', 'function ', '() {}', 'function'], ['return', 'return ', ';', 'return'], ['querySelector', 'document.querySelector("', '")', 'querySelector'], ['on click', listener, '', 'click listener'], ['textContent', '.textContent', '', 'textContent'], ['value', '.value', '', 'value'], ['createElement', 'document.createElement("', '")', 'createElement'], ['append', '.append(', ')', 'append'], ['log', 'console.log(', ')', 'console.log']]
    ]
  };

  function indentAt(area) { var line = area.value.slice(0, area.selectionStart).split('\n').pop(); return /^\s*/.exec(line)[0]; }
  function block(area) { var pad = indentAt(area), before = area.value.slice(0, area.selectionStart); return [(before && !/[\s(]$/.test(before) ? ' ' : '') + '{\n' + pad + '  ', '\n' + pad + '}']; }
  function listener(area) { var pad = indentAt(area); return ['.addEventListener("click", () => {\n' + pad + '  ', '\n' + pad + '});']; }
  /* the innermost element still open before the caret */
  function openTag(text) {
    var stack = [], re = /<!--[\s\S]*?-->|<(\/?)([a-z][a-z0-9-]*)(?:"[^"]*"|'[^']*'|[^>"'])*>/gi, m;
    while ((m = re.exec(text))) {
      if (!m[2] || VOID.test(m[2]) || /\/>$/.test(m[0])) continue;
      if (!m[1]) stack.push(m[2]);
      else { var at = stack.map(function (t) { return t.toLowerCase(); }).lastIndexOf(m[2].toLowerCase()); if (at >= 0) stack.length = at; }
    }
    return stack.pop() || '';
  }
  function close(area) { var name = openTag(area.value.slice(0, area.selectionStart)); return name ? ['</' + name + '>', ''] : null; }

  /* Type at the caret. In a focused editor this goes through the browser, so Undo still works. */
  function type(area, before, after) {
    var start = area.selectionStart, end = area.selectionEnd, picked = area.value.slice(start, end), text = before + picked + after, done = false;
    if (area.maxLength > 0 && area.value.length - picked.length + text.length > area.maxLength) return false;
    if (document.activeElement === area) { try { done = document.execCommand('insertText', false, text); } catch (_) { done = false; } }
    if (!done) { area.setRangeText(text, start, end, 'end'); area.dispatchEvent(new Event('input', { bubbles: true })); }
    var at = start + before.length;
    area.setSelectionRange(at, at + picked.length);
    return true;
  }
  function press(area, key) {
    if (!area || area.disabled || area.readOnly) return false;
    var before = key[1], after = key[2];
    if (typeof before === 'function') { var made = before(area); if (!made) return false; before = made[0]; after = made[1]; }
    return type(area, before, after);
  }
  function move(area, by) { if (!area) return; var at = Math.max(0, Math.min(area.value.length, (by < 0 ? area.selectionStart : area.selectionEnd) + by)); area.setSelectionRange(at, at); }

  function attach(options) {
    var host = options.host, drawn = '';
    if (!host) return null;
    host.classList.add('wb-keys');
    host.innerHTML = '<div class="wb-keys-head"><button type="button" class="wb-quiet" data-key-toggle>⌨ Keys</button><span data-key-caret><button type="button" data-key-move="-1" aria-label="Move caret left">←</button><button type="button" data-key-move="1" aria-label="Move caret right">→</button><button type="button" data-key-indent aria-label="Indent">⇥</button></span></div><div class="wb-keys-rows" role="group"></div>';
    var rows = host.querySelector('.wb-keys-rows'), toggle = host.querySelector('[data-key-toggle]');
    function refresh() {
      var lang = options.lang(), show = enabled();
      toggle.setAttribute('aria-pressed', String(show));
      rows.hidden = !show; host.querySelector('[data-key-caret]').hidden = !show;
      if (!show || drawn === lang || !KEYS[lang]) return;
      drawn = lang;
      rows.setAttribute('aria-label', { html: 'HTML', css: 'CSS', js: 'JavaScript' }[lang] + ' keys');
      rows.replaceChildren.apply(rows, KEYS[lang].map(function (keys, row) {
        var line = document.createElement('div'); line.className = 'wb-keys-row';
        keys.forEach(function (key, i) { var b = document.createElement('button'); b.type = 'button'; b.textContent = key[0]; b.dataset.key = row + ':' + i; if (key[3] !== key[0]) b.setAttribute('aria-label', key[3]); line.appendChild(b); });
        return line;
      }));
    }
    host.addEventListener('mousedown', function (e) { if (e.target.closest('button')) e.preventDefault(); });
    host.addEventListener('click', function (e) {
      var b = e.target.closest('button'), area = options.area(); if (!b) return;
      if (b.dataset.key) { var at = b.dataset.key.split(':'); press(area, KEYS[options.lang()][at[0]][at[1]]); }
      else if (b.dataset.keyMove) move(area, Number(b.dataset.keyMove));
      else if (b.hasAttribute('data-key-indent')) press(area, ['', '  ', '']);
      else if (b.hasAttribute('data-key-toggle')) { on = !enabled(); try { localStorage.setItem(STORE, on ? 'on' : 'off'); } catch (_) {} palettes.forEach(function (p) { p.refresh(); }); }
    });
    var palette = { refresh: refresh };
    palettes.push(palette); refresh();
    return palette;
  }
  window.WebStudioKeys = { attach: attach, _test: { openTag: openTag } };
})();
