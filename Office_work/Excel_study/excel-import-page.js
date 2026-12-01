/* Section 7: bounded text preview and session-only practice. No persistence or uploads. */
(function () {
  'use strict';
  const A = window.CommonplaceExcelImportFoundations;
  const scenarios = window.CommonplaceExcelScenarios.list();
  const $ = id => document.getElementById('f6a-' + id);
  const make = (tag, text) => { const node = document.createElement(tag); node.textContent = text; return node; };
  const attempts = [], passed = new Set();
  const MAX_FILE_BYTES = 65536, MAX_ATTEMPTS = 100;
  let exercise, mode = 'guided', snapshot = null, sourceKind = 'sample', fileReadEpoch = 0, readingFile = false;

  const modeLabel = value => value === 'independent' ? 'Independent' : 'Guided';
  const delimiterLabel = value => value === ';' ? 'Semicolon' : value === '\t' ? 'Tab' : 'Comma';
  const settings = () => ({delimiter: $('delimiter').value, headers: $('headers').checked});
  const currentPreview = () => !!snapshot && snapshot.source === $('source').value &&
    snapshot.settings.delimiter === $('delimiter').value && snapshot.settings.headers === $('headers').checked;

  function invalidateFileRead() {
    // Every subsequent source decision wins over a previously selected file.
    fileReadEpoch += 1;
    if (readingFile) $('file').value = '';
    readingFile = false;
  }
  function clearGrade() {
    $('feedback').textContent = '';
    $('feedback').className = 'feedback';
    $('criteria').replaceChildren();
  }
  function operation(message, error = false) {
    $('preview-status').className = 'feedback' + (error ? ' review' : '');
    if ($('preview-status').textContent !== message) $('preview-status').textContent = message;
  }
  function retained() {
    return snapshot ? ' Current source and last successful preview retained.' : ' Current source retained.';
  }
  function updateState() {
    const fresh = currentPreview();
    $('freshness').className = 'import-freshness' + (snapshot && !fresh ? ' review' : '');
    $('freshness').textContent = snapshot
      ? (fresh ? 'Preview is current. All values are text.' : 'Preview is out of date. Choose Preview data to apply the current source and settings.')
      : 'No preview yet. Choose Preview data to inspect the source.';
    let reason = '';
    if (attempts.length >= MAX_ATTEMPTS) reason = 'Session history is full. Earlier submissions remain available; you can continue exploring.';
    else if (sourceKind === 'local') reason = 'Local files are for exploration. Reset current example to submit the provided sample.';
    else if (readingFile) reason = 'A local file is being read. Wait for it to finish or edit the source to cancel it.';
    else if (!snapshot) reason = 'Preview the example before submitting.';
    else if (!fresh) reason = 'The preview is out of date. Submit to see the checks, or preview again to apply the current source and settings.';
    else reason = 'The preview is current. Submit to check the provided example.';
    $('submit-help').textContent = reason;
    $('submit').disabled = !snapshot || sourceKind === 'local' || readingFile || attempts.length >= MAX_ATTEMPTS;
  }
  function renderPreview() {
    $('preview-empty').hidden = !!snapshot;
    $('preview-content').hidden = !snapshot;
    $('preview-table').replaceChildren();
    if (!snapshot) {
      $('row-count').textContent = '0';
      $('column-count').textContent = '0';
      $('preview-settings').textContent = '';
      return;
    }
    $('row-count').textContent = String(snapshot.rowCount);
    $('column-count').textContent = String(snapshot.columnCount);
    $('preview-settings').textContent = delimiterLabel(snapshot.settings.delimiter) + ' delimiter · ' +
      (snapshot.settings.headers ? 'First row used as headers' : 'First row kept as data') + ' · All values are text';
    const table = $('preview-table');
    table.append(make('caption', 'Data preview'));
    const head = document.createElement('thead'), headings = document.createElement('tr');
    const rowHeading = make('th', 'Row'); rowHeading.scope = 'col'; rowHeading.className = 'import-row-number';
    headings.append(rowHeading);
    for (const column of snapshot.columns) { const th = make('th', column); th.scope = 'col'; headings.append(th); }
    head.append(headings); table.append(head);
    const body = document.createElement('tbody');
    snapshot.rows.forEach((row, index) => {
      const tr = document.createElement('tr'), number = make('th', String(index + 1));
      number.scope = 'row'; number.className = 'import-row-number'; tr.append(number);
      // Imported strings are always text nodes, including strings that resemble HTML or formulas.
      for (const value of row) tr.append(make('td', value));
      body.append(tr);
    });
    if (!snapshot.rows.length) {
      const row = document.createElement('tr'), cell = make('td', 'No data rows. The source contains only the header row.');
      cell.colSpan = snapshot.columnCount + 1; row.append(cell); body.append(row);
    }
    table.append(body);
  }
  function renderQuiz() {
    const lesson = exercise.lesson;
    $('question').textContent = lesson.question;
    $('choices').replaceChildren();
    $('quiz-feedback').textContent = '';
    $('quiz-feedback').className = 'feedback';
    lesson.choices.forEach((choice, index) => {
      const label = document.createElement('label'), radio = document.createElement('input');
      radio.type = 'radio'; radio.name = 'f6a-quiz'; radio.value = String(index); radio.id = 'f6a-choice-' + index;
      radio.addEventListener('change', () => { $('quiz-feedback').textContent = ''; $('quiz-feedback').className = 'feedback'; });
      label.append(radio, document.createTextNode(choice)); $('choices').append(label);
    });
  }
  function loadExample(scenarioId, nextMode, message = '') {
    const scenario = scenarios.find(item => item.id === scenarioId);
    if (!scenario) return;
    invalidateFileRead();
    exercise = A.exercise('preview-delimited-data', scenario.id, scenario.version, nextMode);
    mode = nextMode; sourceKind = 'sample'; snapshot = null;
    $('scenario').value = scenario.id;
    $('file').value = '';
    $('source').value = exercise.source;
    $('source').removeAttribute('aria-invalid');
    $('delimiter').value = mode === 'guided' ? exercise.delimiter : ',';
    $('headers').checked = mode === 'guided';
    for (const value of ['guided', 'independent']) {
      $(value).setAttribute('aria-pressed', String(mode === value));
      $(value).classList.toggle('secondary', mode !== value);
    }
    $('context').textContent = scenario.title + ' · ' + modeLabel(mode) + ' sample · ' + exercise.expectedRows + ' records, ' + exercise.expectedColumns + ' columns';
    $('selection-status').textContent = message;
    $('task').textContent = exercise.lesson.task;
    $('mode-note').textContent = mode === 'guided'
      ? 'Follow the setup below, then compare the preview with the source.'
      : 'Inspect the new sample and choose its import settings yourself. Keep all six original records unchanged.';
    $('hint').hidden = mode !== 'guided';
    $('hint-text').textContent = exercise.context + ' Choose Preview data, then check for six data rows and four columns.';
    $('source-origin').textContent = 'Original ' + mode + ' example. The source is editable.';
    $('file-description').textContent = scenario.title + ' · ' + modeLabel(mode) + ' · ' + delimiterLabel(exercise.delimiter) + ' delimiter · First row contains headers';
    $('download-status').textContent = '';
    clearGrade(); renderPreview(); renderQuiz(); updateState();
    operation('Example loaded. Inspect the source and choose Preview data.');
  }
  function sourceChanged() {
    invalidateFileRead(); clearGrade(); $('source').removeAttribute('aria-invalid');
    if (sourceKind !== 'local') { sourceKind = 'edited'; $('source-origin').textContent = 'Edited source for the active example. Original records are checked on submission.'; }
    updateState();
    operation(currentPreview() ? 'The preview matches the current source and settings.' : 'Source changed. Choose Preview data to update the table.' + (snapshot ? ' Last successful preview retained.' : ''));
  }
  function settingsChanged() {
    invalidateFileRead(); clearGrade(); $('source').removeAttribute('aria-invalid'); updateState();
    operation(currentPreview() ? 'The preview matches the current source and settings.' : 'Settings changed. Choose Preview data to update the table.' + (snapshot ? ' Last successful preview retained.' : ''));
  }
  function revealStatus(node) {
    if (!node.textContent || !node.getClientRects().length) return;
    const rect = node.getBoundingClientRect(), viewport = window.visualViewport;
    const top = viewport?.offsetTop ?? 0, bottom = top + (viewport?.height ?? innerHeight);
    if (rect.top < top || rect.bottom > bottom) node.scrollIntoView({block: 'nearest', inline: 'nearest', behavior: 'instant'});
  }

  for (const scenario of scenarios) {
    const option = make('option', scenario.title); option.value = scenario.id; $('scenario').append(option);
  }
  $('scenario').addEventListener('change', () => {
    invalidateFileRead(); updateState();
    $('selection-status').textContent = $('scenario').value === exercise.scenario.id
      ? 'The active example is selected. Load example restores its starting source.'
      : 'Selection changed. Choose Load example to replace the current source, preview and quiz answer.';
    operation('Example selection changed. Choose Load example to use the selected example.');
  });
  $('load-example').addEventListener('click', () => loadExample($('scenario').value, mode, 'Example loaded. Source restored; preview and quiz answer cleared. Session submissions retained.'));
  for (const value of ['guided', 'independent']) $(value).addEventListener('click', () => {
    if (mode !== value) loadExample(exercise.scenario.id, value, modeLabel(value) + ' sample loaded. Source restored; preview and quiz answer cleared. Session submissions retained.');
  });
  $('reset').addEventListener('click', () => {
    loadExample(exercise.scenario.id, mode, 'Current example reset. Source restored; preview and quiz answer cleared. Session submissions retained.');
    operation('Current example reset. Starting source restored; preview cleared. Session submissions retained.');
    revealStatus($('preview-status'));
  });
  $('source').addEventListener('input', sourceChanged);
  $('delimiter').addEventListener('input', settingsChanged);
  $('delimiter').addEventListener('change', settingsChanged);
  $('headers').addEventListener('input', settingsChanged);
  $('headers').addEventListener('change', settingsChanged);

  $('file').addEventListener('change', async () => {
    const file = $('file').files?.[0];
    invalidateFileRead();
    const epoch = fileReadEpoch;
    if (!file) { updateState(); return; }
    const fail = message => { operation('File not loaded. ' + message + retained(), true); updateState(); };
    if (!/\.(csv|tsv|txt)$/i.test(file.name)) { fail('Choose a CSV, TSV or TXT file.'); $('file').value = ''; return; }
    if (file.size > MAX_FILE_BYTES) { fail('The file is larger than 64 KiB.'); $('file').value = ''; return; }
    if (!file.size) { fail('The file is empty.'); $('file').value = ''; return; }
    readingFile = true; updateState(); operation('Reading ' + file.name + ' in this browser…');
    try {
      const bytes = await file.arrayBuffer();
      if (epoch !== fileReadEpoch) return;
      if (bytes.byteLength > MAX_FILE_BYTES) throw Error('The file is larger than 64 KiB.');
      let text;
      try { text = new TextDecoder('utf-8', {fatal: true}).decode(bytes); }
      catch { throw Error('The file is not valid UTF-8. Save it as UTF-8 text and try again.'); }
      if (!text.length) throw Error('The file contains no source text.');
      if (epoch !== fileReadEpoch) return;
      readingFile = false; sourceKind = 'local';
      $('source').value = text;
      $('source').removeAttribute('aria-invalid');
      $('source-origin').textContent = 'Local file: ' + file.name + ' · Exploration only.';
      clearGrade(); updateState();
      operation('Loaded ' + file.name + '. Choose Preview data to inspect it.' + (snapshot ? ' Last successful preview retained.' : ''));
    } catch (error) {
      if (epoch !== fileReadEpoch) return;
      readingFile = false;
      const message = error instanceof Error ? error.message : 'The file could not be read. Try selecting it again.';
      fail(message);
    } finally {
      if (epoch === fileReadEpoch) { readingFile = false; $('file').value = ''; updateState(); }
    }
  });
  $('preview').addEventListener('click', () => {
    invalidateFileRead(); clearGrade();
    try {
      const next = A.preview($('source').value, settings());
      snapshot = next;
      $('source').removeAttribute('aria-invalid');
      renderPreview(); updateState();
      operation('Preview created: ' + next.rowCount + ' data ' + (next.rowCount === 1 ? 'row' : 'rows') + ' and ' + next.columnCount + ' ' + (next.columnCount === 1 ? 'column' : 'columns') + '. All values are text.');
    } catch (error) {
      $('source').setAttribute('aria-invalid', 'true');
      updateState();
      operation('Preview not updated. ' + error.message + (snapshot ? ' Last successful preview retained.' : ' No preview created.'), true);
    }
    revealStatus($('preview-status'));
  });
  function renderHistory() {
    $('progress').textContent = 'Independent examples passed: ' + passed.size + ' / ' + scenarios.length;
    $('history-count').textContent = attempts.length ? attempts.length + ' practice ' + (attempts.length === 1 ? 'submission' : 'submissions') + ' in this session.' : 'No submissions yet.';
    $('history').replaceChildren();
    for (const attempt of attempts.slice(-10).reverse()) {
      const li = document.createElement('li'), details = document.createElement('details');
      details.append(make('summary', attempt.scenarioTitle + ' · ' + modeLabel(attempt.mode) + ' · ' + attempt.grade.score + ' / ' + attempt.grade.maxScore));
      details.append(make('p', 'Submitted ' + attempt.submittedAt + ' · ' + attempt.preview.rowCount + ' data rows, ' + attempt.preview.columnCount + ' columns.'));
      details.append(make('p', delimiterLabel(attempt.settings.delimiter) + ' delimiter · ' + (attempt.settings.headers ? 'First row used as headers.' : 'First row kept as data.')));
      const criteria = document.createElement('ul');
      for (const criterion of attempt.grade.criteria) criteria.append(make('li', (criterion.passed ? 'Passed: ' : 'Review: ') + criterion.label));
      details.append(criteria); li.append(details); $('history').append(li);
    }
  }
  $('submit').addEventListener('click', () => {
    if (attempts.length >= MAX_ATTEMPTS || sourceKind === 'local' || readingFile || !snapshot) { updateState(); return; }
    const applied = settings(), grade = A.grade(exercise, snapshot, $('source').value, applied), lesson = exercise.lesson;
    const record = {
      submittedAt: new Date().toISOString(),
      lesson: {id: lesson.id, version: lesson.version}, runtime: lesson.runtime, rubric: lesson.rubric,
      scenario: {id: exercise.scenario.id, version: exercise.scenario.version}, scenarioTitle: exercise.scenario.title,
      dataset: exercise.dataset, mode, source: $('source').value, settings: applied, preview: snapshot, grade,
    };
    attempts.push(JSON.parse(JSON.stringify(record)));
    if (mode === 'independent' && grade.passed) passed.add(exercise.dataset.id);
    $('feedback').textContent = 'Practice score: ' + grade.score + ' / ' + grade.maxScore + '. ' +
      (grade.passed ? (mode === 'independent' ? 'Independent example passed.' : 'Guided example passed. Try Independent when you are ready.') : 'Review the checks below, then adjust and preview again.');
    $('feedback').className = 'feedback' + (grade.passed ? '' : ' review');
    $('criteria').replaceChildren();
    for (const criterion of grade.criteria) {
      const li = make('li', (criterion.passed ? 'Passed: ' : 'Review: ') + criterion.label);
      li.className = criterion.passed ? 'correct' : 'review'; $('criteria').append(li);
    }
    renderHistory(); updateState(); revealStatus($('feedback'));
  });
  $('check-quiz').addEventListener('click', () => {
    const answer = $('choices').querySelector('input:checked'), lesson = exercise.lesson;
    const correct = answer && Number(answer.value) === lesson.answer;
    $('quiz-feedback').textContent = answer ? (correct ? 'Correct. ' : 'Review. ') + lesson.explanation : 'Choose an answer first.';
    $('quiz-feedback').className = 'feedback' + (answer && !correct ? ' review' : '');
  });
  $('download-sample').addEventListener('click', () => {
    let url;
    try {
      const file = A.sourceFile(exercise), link = document.createElement('a');
      url = URL.createObjectURL(new Blob([file.bytes], {type: file.mime}));
      link.href = url; link.download = file.filename; link.hidden = true;
      document.body.append(link); link.click(); link.remove();
      $('download-status').textContent = 'CSV sample prepared: ' + exercise.scenario.title + ' · ' + modeLabel(mode) + '.';
      $('download-status').className = 'feedback';
    } catch {
      $('download-status').textContent = 'The sample could not be prepared. Try downloading again.';
      $('download-status').className = 'feedback review';
    } finally { if (url) setTimeout(() => URL.revokeObjectURL(url), 1000); }
  });
  loadExample('jp-ph-trade', 'guided');
  renderHistory();

  // Scoped view navigation matches the existing Excel lesson workspace behavior.
  const nav = $('workspace-modes'), tabs = [...nav.querySelectorAll('a')];
  const panes = tabs.map(tab => document.getElementById(tab.getAttribute('href').slice(1)));
  nav.setAttribute('role', 'tablist');
  tabs.forEach((tab, index) => {
    tab.setAttribute('role', 'tab'); tab.setAttribute('aria-controls', panes[index].id);
    panes[index].setAttribute('role', 'tabpanel'); panes[index].setAttribute('aria-labelledby', tab.id); panes[index].tabIndex = 0;
  });
  function hashTarget() {
    let id;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch { id = location.hash.slice(1); }
    return document.getElementById(id);
  }
  function indexFor(target) {
    const index = panes.findIndex(pane => target && pane.contains(target));
    return index < 0 ? 0 : index;
  }
  function revealTab(tab) {
    const rect = tab.getBoundingClientRect(), viewport = window.visualViewport;
    const top = viewport?.offsetTop ?? 0, left = viewport?.offsetLeft ?? 0;
    const bottom = top + (viewport?.height ?? innerHeight), right = left + (viewport?.width ?? innerWidth);
    if (rect.top >= top + 5 && rect.bottom <= bottom - 5 && rect.left >= left + 5 && rect.right <= right - 5) return;
    tab.scrollIntoView({block: 'nearest', inline: 'nearest', behavior: 'instant'});
  }
  function focusTab(index, recoveringHistory = false) {
    const tab = tabs[index]; tab.focus({preventScroll: true}); revealTab(tab);
    if (recoveringHistory) {
      const destination = location.hash;
      requestAnimationFrame(() => {
        if (location.hash !== destination || tab.getAttribute('aria-selected') !== 'true') return;
        const active = document.activeElement;
        if (active === document.body || active === document.documentElement || (active === panes[index] && destination === '#' + panes[index].id)) tab.focus({preventScroll: true});
        if (document.activeElement === tab) revealTab(tab);
      });
    }
  }
  function activate(index, recoveringHistory = false) {
    const focused = document.activeElement;
    const recover = tabs.some((tab, other) => other !== index && tab === focused) || panes.some((pane, other) => other !== index && pane.contains(focused));
    tabs.forEach((tab, other) => {
      tab.setAttribute('aria-selected', String(other === index)); tab.tabIndex = other === index ? 0 : -1; panes[other].hidden = other !== index;
    });
    if (recover) focusTab(index, recoveringHistory);
    return recover;
  }
  function selectView(index, keyboard = false) {
    const hash = tabs[index].getAttribute('href');
    if (location.hash !== hash && !(index === 0 && !location.hash)) {
      try { history.pushState(null, '', hash); } catch { location.hash = hash; }
    }
    activate(index); if (keyboard) focusTab(index);
  }
  function fromHash(initial = false) {
    const target = hashTarget(), index = indexFor(target), newlyRevealed = panes[index].hidden;
    const recovered = activate(index, !initial);
    if (!recovered && target && target !== panes[index] && (initial || newlyRevealed) && panes[index].contains(target)) {
      const destination = location.hash;
      requestAnimationFrame(() => {
        if (location.hash !== destination || !target.getClientRects().length) return;
        const rect = target.getBoundingClientRect(), top = window.visualViewport?.offsetTop ?? 0;
        if (rect.top < top + 4 || rect.top >= innerHeight - 40) target.scrollIntoView({block: 'start', inline: 'nearest', behavior: 'instant'});
      });
    }
  }
  const modified = event => event.ctrlKey || event.metaKey || event.shiftKey || event.altKey;
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', event => {
      if (modified(event)) return; event.preventDefault(); selectView(index, event.detail === 0 && document.activeElement === tab);
    });
    tab.addEventListener('keydown', event => {
      if (modified(event)) return;
      let next;
      if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
      else if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = tabs.length - 1;
      else if (event.key === ' ' || event.key === 'Enter') next = index;
      else return;
      event.preventDefault(); selectView(next, true);
    });
  });
  document.querySelectorAll('[data-f6a-view]').forEach(link => link.addEventListener('click', event => {
    if (modified(event)) return; event.preventDefault(); selectView(Number(link.dataset.f6aView), true);
  }));
  window.addEventListener('popstate', () => fromHash());
  window.addEventListener('hashchange', () => fromHash());
  window.addEventListener('pageshow', () => fromHash());
  fromHash(true);
})();
