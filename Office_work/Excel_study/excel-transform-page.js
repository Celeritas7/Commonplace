/* Section 7: explicit, session-only source capture and bounded transformations. */
(function () {
  'use strict';
  const A = window.CommonplaceExcelTransformFoundations;
  const scenarios = window.CommonplaceExcelScenarios.list(), lessons = A.list();
  const $ = id => document.getElementById('f6b-' + id);
  const make = (tag, text) => { const node = document.createElement(tag); node.textContent = text; return node; };
  const modeLabel = value => value === 'independent' ? 'Independent' : 'Guided';
  const delimiterLabel = value => value === ';' ? 'Semicolon' : value === '\t' ? 'Tab' : 'Comma';
  const typeLabels = {text: 'Text', whole: 'Whole number', decimal: 'Decimal number'};
  const attempts = [], passed = new Set(), MAX_ATTEMPTS = 100;
  let exercise, mode = 'guided', source = null, result = null, columnControls = [];

  const settings = () => ({delimiter: $('delimiter').value, headers: true});
  const currentSource = () => !!source && source.source === $('source').value && source.settings.delimiter === $('delimiter').value;
  function config() {
    return {
      trimColumns: columnControls.filter(control => control.trim.checked).map(control => control.column),
      removeBlankRows: $('remove-blank').checked,
      types: columnControls.map(control => ({column: control.column, type: control.type.value})),
      filter: $('filter-column').value ? {column: $('filter-column').value, value: $('filter-value').value} : null,
      keepColumns: columnControls.filter(control => control.keep.checked).map(control => control.column),
    };
  }
  const currentResult = () => !!result && currentSource() &&
    result.input.source === source.source && result.input.settings.delimiter === source.settings.delimiter &&
    JSON.stringify(result.config) === JSON.stringify(config());
  function clearGrade() {
    $('feedback').textContent = ''; $('feedback').className = 'feedback'; $('criteria').replaceChildren();
  }
  function status(id, message, error = false) {
    $(id).className = 'feedback' + (error ? ' review' : '');
    $(id).textContent = message;
  }
  function revealStatus(node) {
    if (!node.textContent || !node.getClientRects().length) return;
    const rect = node.getBoundingClientRect(), viewport = window.visualViewport;
    const top = viewport?.offsetTop ?? 0, bottom = top + (viewport?.height ?? innerHeight);
    if (rect.top < top || rect.bottom > bottom) node.scrollIntoView({block: 'nearest', inline: 'nearest', behavior: 'instant'});
  }
  function updateState() {
    const sourceFresh = currentSource(), resultFresh = currentResult();
    $('source-freshness').className = 'transform-freshness' + (source && !sourceFresh ? ' review' : '');
    $('source-freshness').textContent = source
      ? (sourceFresh ? 'Source import is current. All values are text.' : 'Source import is out of date. Import the current text and delimiter before applying transformations.')
      : 'No source imported yet.';
    $('freshness').className = 'transform-freshness' + (result && !resultFresh ? ' review' : '');
    $('freshness').textContent = result
      ? (resultFresh ? 'Result is current. Compare its values and types with the original table.' : 'Result is out of date. Import the current source if needed, then apply the current transformations.')
      : 'No result yet. Import a source and apply transformations.';
    $('apply').disabled = !source;
    $('submit').disabled = !result || attempts.length >= MAX_ATTEMPTS;
    $('submit-help').textContent = attempts.length >= MAX_ATTEMPTS
      ? 'Session history is full. Earlier submissions remain available; you can continue exploring.'
      : !result ? 'Apply transformations before submitting.'
      : resultFresh ? 'The result is current. Submit to check the original example and your transformation choices.'
      : 'The result is out of date. Submit to see the checks, or import and apply again to update the result.';
  }
  function renderTable(table, snapshot, transformed) {
    table.replaceChildren();
    if (!snapshot) return;
    table.append(make('caption', transformed ? 'Transformed result' : 'Imported source · all values are text'));
    const head = document.createElement('thead'), headings = document.createElement('tr');
    const sourceHeading = make('th', 'Source row'); sourceHeading.scope = 'col'; sourceHeading.className = 'transform-row-number'; headings.append(sourceHeading);
    snapshot.columns.forEach((column, index) => {
      const cell = make('th', column); cell.scope = 'col';
      if (transformed) { const label = make('span', ' · ' + typeLabels[snapshot.columnTypes[index].type]); label.className = 'transform-type-label'; cell.append(label); }
      headings.append(cell);
    });
    head.append(headings); table.append(head);
    const body = document.createElement('tbody');
    snapshot.rows.forEach((values, index) => {
      const row = document.createElement('tr'), number = make('th', String(transformed ? snapshot.sourceRows[index] : index + 2));
      number.scope = 'row'; number.className = 'transform-row-number'; row.append(number);
      values.forEach(value => {
        const cell = make('td', value === null ? 'blank (null)' : String(value));
        if (value === null) { cell.className = 'transform-null'; cell.setAttribute('aria-label', 'Blank numeric value, null'); }
        else if (value === '') { cell.setAttribute('aria-label', 'Empty text'); if (transformed) { cell.textContent = 'empty text'; cell.className = 'transform-empty-value'; } }
        if (typeof value === 'number') cell.classList.add('transform-number');
        row.append(cell);
      });
      body.append(row);
    });
    if (!snapshot.rows.length) {
      const row = document.createElement('tr'), cell = make('td', transformed ? 'No records remain after these transformations.' : 'No data rows. The source contains only headers.');
      cell.colSpan = snapshot.columnCount + 1; row.append(cell); body.append(row);
    }
    table.append(body);
  }
  function renderSource() {
    $('source-empty').hidden = !!source; $('source-content').hidden = !source;
    $('source-row-count').textContent = String(source?.rowCount ?? 0);
    $('source-column-count').textContent = String(source?.columnCount ?? 0);
    renderTable($('source-table'), source, false);
  }
  function renderResult() {
    $('result-empty').hidden = !!result; $('result-content').hidden = !result;
    $('row-count').textContent = String(result?.rowCount ?? 0);
    $('column-count').textContent = String(result?.columnCount ?? 0);
    $('result-summary').textContent = result ? result.input.rowCount + ' source data rows → ' + result.rowCount + ' result rows. ' + result.input.columnCount + ' source columns → ' + result.columnCount + ' result columns.' : '';
    renderTable($('result-table'), result, true);
  }
  function updateFilterColumns(preferred) {
    const previous = preferred === undefined ? $('filter-column').value : preferred;
    $('filter-column').replaceChildren();
    const none = make('option', 'No filter'); none.value = ''; $('filter-column').append(none);
    for (const control of columnControls.filter(item => item.type.value === 'text')) {
      const option = make('option', control.column); option.value = control.column; $('filter-column').append(option);
    }
    $('filter-column').value = columnControls.some(control => control.column === previous && control.type.value === 'text') ? previous : '';
    $('filter-value').disabled = !$('filter-column').value;
    return !!previous && !$('filter-column').value;
  }
  function recipeChanged(event) {
    clearGrade();
    const filterCleared = event?.target?.dataset.transform === 'type' && updateFilterColumns();
    $('filter-value').disabled = !$('filter-column').value;
    updateState();
    status('transform-status', (filterCleared ? 'Filter cleared because its column is no longer Text. ' : '') +
      'Transformation choices changed. Choose Apply transformations to update the result.' + (result ? ' Last successful result retained.' : ''));
  }
  function renderControls(previous = null) {
    columnControls = []; $('column-controls').replaceChildren();
    $('controls-empty').hidden = !!source; $('controls-content').hidden = !source;
    $('remove-blank').checked = previous?.removeBlankRows ?? false;
    $('filter-value').value = previous?.filter?.value ?? '';
    if (source) {
      const priorTypes = new Map((previous?.types ?? []).map(item => [item.column, item.type]));
      for (const [index, column] of source.columns.entries()) {
        const card = document.createElement('fieldset'); card.className = 'transform-column'; card.dataset.column = column;
        card.append(make('legend', column));
        const trimLabel = document.createElement('label'), trim = document.createElement('input');
        trimLabel.className = 'transform-checkbox'; trim.type = 'checkbox'; trim.id = 'f6b-trim-' + index; trim.dataset.transform = 'trim'; trim.checked = previous?.trimColumns.includes(column) ?? false;
        trimLabel.htmlFor = trim.id; trimLabel.append(trim, make('span', 'Trim ' + column)); card.append(trimLabel);
        const typeLabel = make('label', 'Type for ' + column), type = document.createElement('select');
        typeLabel.className = 'transform-type-control'; type.id = 'f6b-type-' + index; type.dataset.transform = 'type'; typeLabel.htmlFor = type.id;
        for (const [value, title] of Object.entries(typeLabels)) { const option = make('option', title); option.value = value; type.append(option); }
        type.value = priorTypes.get(column) ?? 'text'; typeLabel.append(type); card.append(typeLabel);
        const keepLabel = document.createElement('label'), keep = document.createElement('input');
        keepLabel.className = 'transform-checkbox'; keep.type = 'checkbox'; keep.id = 'f6b-keep-' + index; keep.dataset.transform = 'keep';
        keep.checked = priorTypes.has(column) ? previous.keepColumns.includes(column) : true;
        keepLabel.htmlFor = keep.id; keepLabel.append(keep, make('span', 'Keep ' + column)); card.append(keepLabel);
        for (const control of [trim, type, keep]) control.addEventListener('change', recipeChanged);
        columnControls.push({column, trim, type, keep}); $('column-controls').append(card);
      }
    }
    updateFilterColumns(previous?.filter?.column ?? '');
  }
  function renderQuiz() {
    const lesson = exercise.lesson;
    $('question').textContent = lesson.question; $('choices').replaceChildren(); status('quiz-feedback', '');
    lesson.choices.forEach((choice, index) => {
      const label = document.createElement('label'), radio = document.createElement('input');
      radio.type = 'radio'; radio.name = 'f6b-quiz'; radio.value = String(index); radio.id = 'f6b-choice-' + index;
      radio.addEventListener('change', () => status('quiz-feedback', ''));
      label.append(radio, document.createTextNode(choice)); $('choices').append(label);
    });
  }
  function renderHistory() {
    const count = scenarios.filter(scenario => passed.has(exercise.lesson.id + ':' + scenario.id)).length;
    $('progress').textContent = 'Independent examples passed for this lesson: ' + count + ' / ' + scenarios.length;
    $('history-count').textContent = attempts.length ? attempts.length + ' practice ' + (attempts.length === 1 ? 'submission' : 'submissions') + ' in this session.' : 'No submissions yet.';
    $('history').replaceChildren();
    for (const attempt of attempts.slice(-10).reverse()) {
      const li = document.createElement('li'), details = document.createElement('details');
      details.append(make('summary', attempt.lessonTitle + ' · ' + attempt.scenarioTitle + ' · ' + modeLabel(attempt.mode) + ' · ' + attempt.grade.score + ' / ' + attempt.grade.maxScore));
      details.append(make('p', 'Submitted ' + attempt.submittedAt + ' · ' + attempt.result.rowCount + ' result rows, ' + attempt.result.columnCount + ' result columns.'));
      const criteria = document.createElement('ul');
      for (const criterion of attempt.grade.criteria) criteria.append(make('li', (criterion.passed ? 'Passed: ' : 'Review: ') + criterion.label));
      details.append(criteria); li.append(details); $('history').append(li);
    }
  }
  function loadExample(lessonId, scenarioId, nextMode, message = '') {
    const scenario = scenarios.find(item => item.id === scenarioId);
    if (!scenario || !lessons.some(lesson => lesson.id === lessonId)) return;
    exercise = A.exercise(lessonId, scenario.id, scenario.version, nextMode);
    mode = nextMode; source = null; result = null;
    $('lesson').value = lessonId; $('scenario').value = scenarioId; $('source').value = exercise.source;
    $('source').removeAttribute('aria-invalid'); $('delimiter').value = exercise.delimiter;
    for (const value of ['guided', 'independent']) { $(value).setAttribute('aria-pressed', String(mode === value)); $(value).classList.toggle('secondary', mode !== value); }
    $('context').textContent = exercise.lesson.title + ' · ' + scenario.title + ' · ' + modeLabel(mode) + ' sample';
    $('selection-status').textContent = message;
    $('concept-title').textContent = exercise.lesson.title; $('concept').textContent = exercise.lesson.concept;
    $('task').textContent = exercise.lesson.task;
    $('target').textContent = 'Expected result: ' + exercise.expectedRows + ' rows and ' + exercise.expectedColumns + ' columns.' +
      (lessonId === 'shape-imported-table' ? ' Keep Group exactly equal to “' + exercise.targetGroup + '”, then keep Code, Description and Amount.' : '');
    $('mode-note').textContent = mode === 'guided' ? 'Follow the setup below, then compare the source and result.' : 'Use the new sample to complete this lesson yourself. Preserve the original source records and choose the transformations.';
    $('hint').hidden = mode !== 'guided';
    const typed = lessonId !== 'clean-imported-text', shaped = lessonId === 'shape-imported-table';
    $('hint-text').textContent = 'Import the source. Trim Description and Group, and remove wholly blank rows. ' +
      (typed ? 'Set Units to Whole number and Amount to Decimal number. Keep Code, Description and Group as Text. ' : 'Keep all five columns as Text. ') +
      (shaped ? 'Filter Group to “' + exercise.targetGroup + '” and keep Code, Description and Amount. ' : 'Keep every column and use no filter. ') + 'Apply transformations, then submit the result.';
    $('source-origin').textContent = 'Original ' + mode + ' example. The source is editable.';
    $('file-description').textContent = exercise.lesson.title + ' · ' + scenario.title + ' · ' + modeLabel(mode) + ' · ' + delimiterLabel(exercise.delimiter) + ' delimiter · First row contains headers';
    clearGrade(); renderControls(); renderSource(); renderResult(); renderQuiz(); renderHistory(); updateState();
    status('download-status', ''); status('transform-status', '');
    status('import-status', 'Example loaded. Inspect the source and choose Import source.');
  }
  function sourceChanged() {
    clearGrade(); $('source').removeAttribute('aria-invalid'); updateState();
    $('source-origin').textContent = $('source').value === exercise.source ? 'Original ' + mode + ' example. The source is editable.' : 'Edited source for exploration. Original sample records are checked on submission.';
    status('import-status', 'Source or delimiter changed. Choose Import source before applying transformations.' + (source ? ' Last successful source and result retained.' : ''));
    status('transform-status', '');
  }
  for (const lesson of lessons) { const option = make('option', lesson.title); option.value = lesson.id; $('lesson').append(option); }
  for (const scenario of scenarios) { const option = make('option', scenario.title); option.value = scenario.id; $('scenario').append(option); }
  for (const id of ['lesson', 'scenario']) $(id).addEventListener('change', () => {
    $('selection-status').textContent = $('lesson').value === exercise.lesson.id && $('scenario').value === exercise.scenario.id
      ? 'The active lesson and example are selected. Load example restores their starting source.'
      : 'Selection changed. Choose Load example to replace the current source, transformations and quiz answer.';
  });
  $('load-example').addEventListener('click', () => loadExample($('lesson').value, $('scenario').value, mode, 'Example loaded. Current work and quiz answer cleared. Session submissions retained.'));
  for (const value of ['guided', 'independent']) $(value).addEventListener('click', () => {
    if (mode !== value) loadExample(exercise.lesson.id, exercise.scenario.id, value, modeLabel(value) + ' sample loaded. Current work and quiz answer cleared. Session submissions retained.');
  });
  $('reset').addEventListener('click', () => {
    loadExample(exercise.lesson.id, exercise.scenario.id, mode, 'Current example reset. Starting source restored; previews and transformations cleared. Session submissions retained.');
    revealStatus($('import-status'));
  });
  $('source').addEventListener('input', sourceChanged);
  $('delimiter').addEventListener('change', sourceChanged);
  $('remove-blank').addEventListener('change', recipeChanged);
  $('filter-column').addEventListener('change', recipeChanged);
  $('filter-value').addEventListener('input', recipeChanged);
  $('import').addEventListener('click', () => {
    clearGrade();
    try {
      const next = A.capture($('source').value, settings()), previous = source ? config() : null;
      source = next; $('source').removeAttribute('aria-invalid'); renderControls(previous); renderSource(); updateState();
      status('import-status', 'Source imported: ' + next.rowCount + ' data rows and ' + next.columnCount + ' columns. All values are text. ' +
        (previous ? 'Settings for matching columns retained; new columns start as Text and are kept.' : 'Columns start as Text with no trimming; all columns are kept.'));
      status('transform-status', result ? 'Last successful result retained. Apply transformations to update it.' : 'Choose your transformations, then apply them.');
    } catch (error) {
      $('source').setAttribute('aria-invalid', 'true'); updateState();
      status('import-status', 'Source not imported. ' + error.message + (source ? ' Last successful source and result retained.' : ' No source preview created.'), true);
    }
    revealStatus($('import-status'));
  });
  $('apply').addEventListener('click', () => {
    clearGrade();
    if (!currentSource()) {
      updateState(); status('transform-status', 'Import the current source before applying transformations.' + (result ? ' Last successful result retained.' : ''), true);
      revealStatus($('transform-status')); return;
    }
    try {
      const next = A.transform(source, config()); result = next;
      renderResult(); updateState();
      status('transform-status', 'Transformations applied: ' + next.rowCount + ' result rows and ' + next.columnCount + ' result columns. Compare the result with the original source.');
    } catch (error) {
      updateState(); status('transform-status', 'Transformations not applied. ' + error.message + (result ? ' Last successful result retained.' : ' No result created.'), true);
    }
    revealStatus($('transform-status'));
  });
  $('submit').addEventListener('click', () => {
    if (!result || attempts.length >= MAX_ATTEMPTS) { updateState(); return; }
    const chosen = config(), applied = settings(), grade = A.grade(exercise, result, $('source').value, applied, chosen), lesson = exercise.lesson;
    const record = {
      submittedAt: new Date().toISOString(), lesson: {id: lesson.id, version: lesson.version}, lessonTitle: lesson.title,
      runtime: lesson.runtime, rubric: lesson.rubric, scenario: {id: exercise.scenario.id, version: exercise.scenario.version},
      scenarioTitle: exercise.scenario.title, dataset: exercise.dataset, mode, source: $('source').value, settings: applied, config: chosen, result, grade,
    };
    attempts.push(JSON.parse(JSON.stringify(record)));
    if (mode === 'independent' && grade.passed) passed.add(lesson.id + ':' + exercise.scenario.id);
    status('feedback', 'Practice score: ' + grade.score + ' / ' + grade.maxScore + '. ' +
      (grade.passed ? (mode === 'independent' ? 'Independent example passed.' : 'Guided example passed. Try Independent when you are ready.') : 'Review the checks below, then import or apply again.'), !grade.passed);
    $('criteria').replaceChildren();
    for (const criterion of grade.criteria) { const li = make('li', (criterion.passed ? 'Passed: ' : 'Review: ') + criterion.label); li.className = criterion.passed ? 'correct' : 'review'; li.dataset.criterion = criterion.id; $('criteria').append(li); }
    renderHistory(); updateState(); revealStatus($('feedback'));
  });
  $('check-quiz').addEventListener('click', () => {
    const answer = $('choices').querySelector('input:checked'), lesson = exercise.lesson;
    const correct = answer && Number(answer.value) === lesson.answer;
    status('quiz-feedback', answer ? (correct ? 'Correct. ' : 'Review. ') + lesson.explanation : 'Choose an answer first.', !!answer && !correct);
  });
  $('download-sample').addEventListener('click', () => {
    let url;
    try {
      const file = A.sourceFile(exercise), link = document.createElement('a');
      url = URL.createObjectURL(new Blob([file.bytes], {type: file.mime})); link.href = url; link.download = file.filename; link.hidden = true;
      document.body.append(link); link.click(); link.remove();
      status('download-status', 'CSV sample prepared: ' + exercise.lesson.title + ' · ' + exercise.scenario.title + ' · ' + modeLabel(mode) + '.');
    } catch { status('download-status', 'The sample could not be prepared. Try downloading again.', true); }
    finally { if (url) setTimeout(() => URL.revokeObjectURL(url), 1000); }
  });
  loadExample('clean-imported-text', 'jp-ph-trade', 'guided');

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
    const index = panes.findIndex(pane => target && pane.contains(target)); return index < 0 ? 0 : index;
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
    tabs.forEach((tab, other) => { tab.setAttribute('aria-selected', String(other === index)); tab.tabIndex = other === index ? 0 : -1; panes[other].hidden = other !== index; });
    if (recover) focusTab(index, recoveringHistory); return recover;
  }
  function selectView(index, keyboard = false) {
    const hash = tabs[index].getAttribute('href');
    if (location.hash !== hash && !(index === 0 && !location.hash)) { try { history.pushState(null, '', hash); } catch { location.hash = hash; } }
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
    tab.addEventListener('click', event => { if (modified(event)) return; event.preventDefault(); selectView(index, event.detail === 0 && document.activeElement === tab); });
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
  document.querySelectorAll('[data-f6b-view]').forEach(link => link.addEventListener('click', event => {
    if (modified(event)) return; event.preventDefault(); selectView(Number(link.dataset.f6bView), true);
  }));
  window.addEventListener('popstate', () => fromHash()); window.addEventListener('hashchange', () => fromHash()); window.addEventListener('pageshow', () => fromHash());
  fromHash(true);
})();
