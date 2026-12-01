/* Section 7: explicit, session-only source imports and bounded combinations. */
(function () {
  'use strict';
  const A = window.CommonplaceExcelCombineFoundations;
  const scenarios = window.CommonplaceExcelScenarios.list(), lessons = A.list();
  const $ = id => document.getElementById('f6c-' + id);
  const make = (tag, text) => { const node = document.createElement(tag); node.textContent = text; return node; };
  const sides = ['left', 'right'];
  const sideLabel = side => side === 'left' ? 'Left' : 'Right';
  const modeLabel = value => value === 'independent' ? 'Independent' : 'Guided';
  const delimiterLabel = value => value === ';' ? 'Semicolon' : value === '\t' ? 'Tab' : 'Comma';
  const attempts = [], passed = new Set(), MAX_ATTEMPTS = 100;
  let exercise, mode = 'guided', sources = {left: null, right: null}, result = null, expandedControls = [];

  const settings = side => ({delimiter: $(side + '-delimiter').value, headers: true});
  const currentSource = side => !!sources[side] && sources[side].source === $(side + '-source').value &&
    sources[side].settings.delimiter === $(side + '-delimiter').value;
  const currentSources = () => Object.fromEntries(sides.map(side => [side, {text: $(side + '-source').value, settings: settings(side)}]));
  function config() {
    const operation = $('operation').value;
    if (operation === 'append') return {operation, order: $('append-order').value};
    if (operation === 'merge') return {operation, join: $('join').value, leftKey: $('left-key').value, rightKey: $('right-key').value,
      expandColumns: expandedControls.filter(control => control.input.checked).map(control => control.column)};
    return null;
  }
  const currentResult = () => !!result && sides.every(side => currentSource(side) &&
    result.inputs[side].source === sources[side].source && result.inputs[side].settings.delimiter === sources[side].settings.delimiter) &&
    JSON.stringify(result.config) === JSON.stringify(config());
  function clearGrade() {
    $('feedback').textContent = ''; $('feedback').className = 'feedback'; $('criteria').replaceChildren();
  }
  function status(id, message, error = false) {
    $(id).className = 'feedback' + (error ? ' review' : ''); $(id).textContent = message;
  }
  function revealStatus(node) {
    if (!node.textContent || !node.getClientRects().length) return;
    const rect = node.getBoundingClientRect(), viewport = window.visualViewport;
    const top = viewport?.offsetTop ?? 0, bottom = top + (viewport?.height ?? innerHeight);
    if (rect.top < top || rect.bottom > bottom) node.scrollIntoView({block: 'nearest', inline: 'nearest', behavior: 'instant'});
  }
  function updateState() {
    for (const side of sides) {
      const fresh = currentSource(side), captured = sources[side];
      $(side + '-freshness').className = 'combine-freshness' + (captured && !fresh ? ' review' : '');
      $(side + '-freshness').textContent = captured
        ? fresh ? sideLabel(side) + ' source import is current. All values are text.'
          : sideLabel(side) + ' source import is out of date. Import its current text and delimiter before combining.'
        : 'No ' + side + ' source imported yet.';
    }
    const fresh = currentResult();
    $('freshness').className = 'combine-freshness' + (result && !fresh ? ' review' : '');
    $('freshness').textContent = result
      ? fresh ? 'Result is current. Compare its source-row trace, missing values and counts with both original tables.'
        : 'Result is out of date. Import changed sources, then combine again using the current choices.'
      : 'No result yet. Import both sources and combine them.';
    $('append-settings').hidden = $('operation').value !== 'append';
    $('merge-settings').hidden = $('operation').value !== 'merge';
    $('combine').disabled = !sources.left || !sources.right;
    $('submit').disabled = !result || attempts.length >= MAX_ATTEMPTS;
    $('submit-help').textContent = attempts.length >= MAX_ATTEMPTS
      ? 'Session history is full. Earlier submissions remain available; you can continue exploring.'
      : !result ? 'Combine the tables before submitting.'
      : fresh ? 'The result is current. Submit to check the original examples and your combination choices.'
      : 'The result is out of date. Submit to see the checks, or import and combine again to update it.';
  }
  function trace(provenance, operation) {
    if (operation === 'append') return provenance.leftRow !== null ? 'L' + provenance.leftRow : 'R' + provenance.rightRow;
    return 'L' + provenance.leftRow + ' · ' + (provenance.rightRow === null ? 'no match' : 'R' + provenance.rightRow);
  }
  function renderTable(table, snapshot, side = null) {
    table.replaceChildren();
    if (!snapshot) return;
    const combined = side === null;
    table.append(make('caption', combined ? 'Combined result · text and missing values' : sideLabel(side) + ' source · all values are text'));
    const head = document.createElement('thead'), headings = document.createElement('tr');
    const sourceHeading = make('th', combined ? 'Source trace' : 'Source row');
    sourceHeading.scope = 'col'; sourceHeading.className = 'combine-source-trace'; headings.append(sourceHeading);
    for (const column of snapshot.columns) { const cell = make('th', column); cell.scope = 'col'; headings.append(cell); }
    head.append(headings); table.append(head);
    const body = document.createElement('tbody');
    snapshot.rows.forEach((values, index) => {
      const row = document.createElement('tr'), source = make('th', combined ? trace(snapshot.provenance[index], snapshot.config.operation) : String(index + 2));
      source.scope = 'row'; source.className = 'combine-source-trace';
      if (combined) {
        const provenance = snapshot.provenance[index];
        source.setAttribute('aria-label', snapshot.config.operation === 'append'
          ? (provenance.leftRow !== null ? 'Left source row ' + provenance.leftRow : 'Right source row ' + provenance.rightRow)
          : 'Left source row ' + provenance.leftRow + (provenance.rightRow === null ? ', no right match' : ', right source row ' + provenance.rightRow));
      }
      row.append(source);
      for (const value of values) {
        const cell = make('td', value === null ? 'blank (null)' : String(value));
        if (value === null) { cell.className = 'combine-null'; cell.setAttribute('aria-label', 'Missing value, null'); }
        else if (value === '') {
          cell.setAttribute('aria-label', 'Empty text');
          if (combined) { cell.textContent = 'empty text'; cell.className = 'combine-empty-value'; }
        }
        row.append(cell);
      }
      body.append(row);
    });
    if (!snapshot.rows.length) {
      const row = document.createElement('tr'), cell = make('td', combined ? 'No rows in this combined result. Check the sources and matching choices.' : 'No data rows. This source contains only headers.');
      cell.colSpan = snapshot.columnCount + 1; row.append(cell); body.append(row);
    }
    table.append(body);
  }
  function renderSource(side) {
    const source = sources[side];
    $(side + '-empty').hidden = !!source; $(side + '-content').hidden = !source;
    $(side + '-row-count').textContent = String(source?.rowCount ?? 0);
    $(side + '-column-count').textContent = String(source?.columnCount ?? 0);
    renderTable($(side + '-table'), source, side);
  }
  function renderDiagnostics() {
    const container = $('diagnostics'); container.replaceChildren();
    if (!result) return;
    const d = result.diagnostics;
    if (result.config.operation === 'append') {
      container.append(make('p', 'Append kept all ' + result.inputs.left.rowCount + ' left records and ' + result.inputs.right.rowCount +
        ' right records, including duplicates. Exact header names determine column alignment.'));
      container.append(make('p', 'Columns present only on the left: ' + (d.leftOnlyColumns.join(', ') || 'none') +
        '. Columns present only on the right: ' + (d.rightOnlyColumns.join(', ') || 'none') + '. Missing source columns produce null values.'));
      container.append(make('p', result.config.order === 'left-first' ? 'Record order: left rows followed by right rows.' : 'Record order: right rows followed by left rows.'));
      return;
    }
    const metrics = [
      ['matchedLeftRows', 'Left rows with a match'], ['unmatchedLeftRows', 'Left rows without a match'],
      ['unmatchedRightRows', 'Right rows unused by the match'], ['multipleMatchLeftRows', 'Left rows with multiple matches'],
      ['matchedPairs', 'Matching pairs'],
    ];
    const list = document.createElement('dl');
    for (const [key, label] of metrics) {
      const item = document.createElement('div'), value = document.createElement('dd'), number = make('strong', String(d[key]));
      number.dataset.metric = key; value.append(number); item.append(make('dt', label), value); list.append(item);
    }
    container.append(list);
    container.append(make('p', result.config.join === 'left'
      ? 'Left outer expands every matching pair and retains each unmatched left row with null right-hand values.'
      : 'Inner expands every matching pair and omits left rows with no match.'));
    container.append(make('p', 'Matched left rows and matching pairs are different counts: one left row can contribute several result rows. The source trace identifies each pair.'));
  }
  function renderResult() {
    $('result-empty').hidden = !!result; $('result-content').hidden = !result;
    $('row-count').textContent = String(result?.rowCount ?? 0); $('column-count').textContent = String(result?.columnCount ?? 0);
    renderTable($('result-table'), result); renderDiagnostics();
  }
  function choiceState() {
    return {leftKey: $('left-key').value, rightKey: $('right-key').value,
      expandColumns: expandedControls.filter(control => control.input.checked).map(control => control.column)};
  }
  function renderColumnChoices(previous = null) {
    let cleared = false;
    for (const side of sides) {
      const select = $(side + '-key'), columns = sources[side]?.columns ?? [], wanted = previous?.[side + 'Key'] ?? '';
      select.replaceChildren();
      const placeholder = make('option', sources[side] ? 'Choose the ' + side + ' key' : 'Import the ' + side + ' source first');
      placeholder.value = ''; select.append(placeholder);
      for (const column of columns) { const option = make('option', column); option.value = column; select.append(option); }
      select.value = columns.includes(wanted) ? wanted : ''; select.disabled = !sources[side];
      if (wanted && !select.value) cleared = true;
    }
    expandedControls = []; $('expand-columns').replaceChildren(); $('expand-empty').hidden = !!sources.right;
    const rightColumns = sources.right?.columns ?? [];
    if (previous?.expandColumns.some(column => !rightColumns.includes(column))) cleared = true;
    rightColumns.forEach((column, index) => {
      const label = document.createElement('label'), input = document.createElement('input');
      label.className = 'combine-checkbox';
      input.type = 'checkbox'; input.id = 'f6c-expand-' + index; input.dataset.column = column;
      input.checked = previous?.expandColumns.includes(column) ?? false;
      label.htmlFor = input.id; label.append(input, make('span', column));
      input.addEventListener('change', choicesChanged); $('expand-columns').append(label);
      expandedControls.push({column, input});
    });
    return cleared;
  }
  function choicesChanged() {
    clearGrade(); updateState();
    status('combine-status', 'Combination choices changed. Choose Combine tables to update the result.' + (result ? ' Last successful result retained.' : ''));
  }
  function renderQuiz() {
    const lesson = exercise.lesson;
    $('question').textContent = lesson.question; $('choices').replaceChildren(); status('quiz-feedback', '');
    lesson.choices.forEach((choice, index) => {
      const label = document.createElement('label'), radio = document.createElement('input');
      radio.type = 'radio'; radio.name = 'f6c-quiz'; radio.value = String(index); radio.id = 'f6c-choice-' + index;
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
    mode = nextMode; sources = {left: null, right: null}; result = null;
    $('lesson').value = lessonId; $('scenario').value = scenarioId;
    $('operation').value = ''; $('append-order').value = 'left-first'; $('join').value = 'left';
    for (const side of sides) {
      $(side + '-source').value = exercise.sources[side].source; $(side + '-source').removeAttribute('aria-invalid');
      $(side + '-delimiter').value = exercise.sources[side].delimiter; $(side + '-label').textContent = exercise.sources[side].label;
      $(side + '-origin').textContent = 'Original ' + mode + ' example. The source is editable.';
      status(side + '-status', 'Example loaded. Inspect the text and choose Import ' + side + ' source.');
      renderSource(side);
    }
    for (const value of ['guided', 'independent']) { $(value).setAttribute('aria-pressed', String(mode === value)); $(value).classList.toggle('secondary', mode !== value); }
    $('context').textContent = exercise.lesson.title + ' · ' + scenario.title + ' · ' + modeLabel(mode) + ' samples';
    $('selection-status').textContent = message;
    $('concept-title').textContent = exercise.lesson.title; $('concept').textContent = exercise.lesson.concept;
    $('task').textContent = exercise.lesson.task; $('target').textContent = 'Expected result: ' + exercise.expectedRows + ' rows and ' + exercise.expectedColumns + ' columns.';
    $('mode-note').textContent = mode === 'guided' ? 'Follow the setup below, then compare both sources with the result.' : 'Use the new pair of samples to complete the lesson yourself. Preserve both original sources and choose the combination.';
    $('hint').hidden = mode !== 'guided'; $('hint-text').textContent = exercise.lesson.hint;
    $('file-description').textContent = exercise.lesson.title + ' · ' + scenario.title + ' · ' + modeLabel(mode) +
      ' · Left: ' + delimiterLabel(exercise.sources.left.delimiter) + '; Right: ' + delimiterLabel(exercise.sources.right.delimiter) + ' · First rows contain headers';
    clearGrade(); renderColumnChoices(); renderResult(); renderQuiz(); renderHistory(); updateState();
    status('download-status', ''); status('combine-status', '');
  }
  function sourceChanged(side) {
    clearGrade(); $(side + '-source').removeAttribute('aria-invalid'); updateState();
    const original = exercise.sources[side].source.replace(/\r\n?/g, '\n');
    $(side + '-origin').textContent = $(side + '-source').value === original
      ? 'Original ' + mode + ' example. The source is editable.'
      : 'Edited source for exploration. Original sample records are checked on submission.';
    status(side + '-status', sideLabel(side) + ' source or delimiter changed. Import the current source before combining.' +
      (sources[side] ? ' Last successful source and result retained.' : ''));
    status('combine-status', '');
  }
  for (const lesson of lessons) { const option = make('option', lesson.title); option.value = lesson.id; $('lesson').append(option); }
  for (const scenario of scenarios) { const option = make('option', scenario.title); option.value = scenario.id; $('scenario').append(option); }
  for (const id of ['lesson', 'scenario']) $(id).addEventListener('change', () => {
    $('selection-status').textContent = $('lesson').value === exercise.lesson.id && $('scenario').value === exercise.scenario.id
      ? 'The active lesson and example are selected. Load example restores both starting sources.'
      : 'Selection changed. Choose Load example to replace both sources, settings and the quiz answer.';
  });
  $('load-example').addEventListener('click', () => loadExample($('lesson').value, $('scenario').value, mode, 'Example loaded. Current work and quiz answer cleared. Session submissions retained.'));
  for (const value of ['guided', 'independent']) $(value).addEventListener('click', () => {
    if (mode !== value) loadExample(exercise.lesson.id, exercise.scenario.id, value, modeLabel(value) + ' samples loaded. Current work and quiz answer cleared. Session submissions retained.');
  });
  $('reset').addEventListener('click', () => {
    loadExample(exercise.lesson.id, exercise.scenario.id, mode, 'Current example reset. Both starting sources restored; imports, choices and result cleared. Session submissions retained.');
    revealStatus($('selection-status'));
  });
  for (const side of sides) {
    $(side + '-source').addEventListener('input', () => sourceChanged(side));
    $(side + '-delimiter').addEventListener('change', () => sourceChanged(side));
    $(side + '-import').addEventListener('click', () => {
      clearGrade();
      try {
        const next = A.capture($(side + '-source').value, settings(side)), previous = choiceState();
        sources[side] = next; $(side + '-source').removeAttribute('aria-invalid');
        const cleared = renderColumnChoices(previous); renderSource(side); updateState();
        status(side + '-status', sideLabel(side) + ' source imported: ' + next.rowCount + ' data rows and ' + next.columnCount + ' columns. All values are text. ' +
          (cleared ? 'Selections for missing columns were cleared.' : 'Existing choices for matching column names were retained.'));
        status('combine-status', result ? 'Last successful result retained. Combine tables to update it.' : 'Import both sources, choose an operation and its settings, then combine.');
      } catch (error) {
        $(side + '-source').setAttribute('aria-invalid', 'true'); updateState();
        status(side + '-status', sideLabel(side) + ' source not imported. ' + error.message +
          (sources[side] ? ' Last successful imports and result retained.' : ' No new source preview created.'), true);
      }
      revealStatus($(side + '-status'));
    });
  }
  for (const id of ['operation', 'append-order', 'join', 'left-key', 'right-key']) $(id).addEventListener('change', choicesChanged);
  $('combine').addEventListener('click', () => {
    clearGrade();
    const stale = sides.filter(side => !currentSource(side));
    if (stale.length) {
      updateState(); status('combine-status', 'Import the current ' + stale.join(' and ') + ' source before combining.' + (result ? ' Last successful result retained.' : ''), true);
      revealStatus($('combine-status')); return;
    }
    const chosen = config();
    if (!chosen) {
      status('combine-status', 'Choose Append rows or Merge by a key before combining.' + (result ? ' Last successful result retained.' : ''), true);
      updateState(); revealStatus($('combine-status')); return;
    }
    try {
      const next = A.combine(sources.left, sources.right, chosen); result = next;
      renderResult(); updateState();
      status('combine-status', 'Tables combined: ' + next.rowCount + ' result rows and ' + next.columnCount + ' result columns. Inspect the source trace and combination summary.');
    } catch (error) {
      updateState(); status('combine-status', 'Tables not combined. ' + error.message + (result ? ' Last successful result retained.' : ' No result created.'), true);
    }
    revealStatus($('combine-status'));
  });
  $('submit').addEventListener('click', () => {
    if (!result || attempts.length >= MAX_ATTEMPTS) { updateState(); return; }
    try {
      const chosen = config(), current = currentSources(), grade = A.grade(exercise, result, current, chosen), lesson = exercise.lesson;
      const record = {
        submittedAt: new Date().toISOString(), lesson: {id: lesson.id, version: lesson.version}, lessonTitle: lesson.title,
        runtime: lesson.runtime, rubric: lesson.rubric, scenario: {id: exercise.scenario.id, version: exercise.scenario.version},
        scenarioTitle: exercise.scenario.title, dataset: exercise.dataset, mode, sources: current, config: chosen, result, grade,
      };
      attempts.push(JSON.parse(JSON.stringify(record)));
      if (mode === 'independent' && grade.passed) passed.add(lesson.id + ':' + exercise.scenario.id);
      status('feedback', 'Practice score: ' + grade.score + ' / ' + grade.maxScore + '. ' +
        (grade.passed ? mode === 'independent' ? 'Independent example passed.' : 'Guided example passed. Try Independent when you are ready.' : 'Review the checks below, then import or combine again.'), !grade.passed);
      $('criteria').replaceChildren();
      for (const criterion of grade.criteria) {
        const li = make('li', (criterion.passed ? 'Passed: ' : 'Review: ') + criterion.label);
        li.className = criterion.passed ? 'correct' : 'review'; li.dataset.criterion = criterion.id; $('criteria').append(li);
      }
      renderHistory(); updateState();
    } catch (error) { status('feedback', 'Practice could not be checked. ' + error.message, true); }
    revealStatus($('feedback'));
  });
  $('check-quiz').addEventListener('click', () => {
    const answer = $('choices').querySelector('input:checked'), lesson = exercise.lesson;
    const correct = answer && Number(answer.value) === lesson.answer;
    status('quiz-feedback', answer ? (correct ? 'Correct. ' : 'Review. ') + lesson.explanation : 'Choose an answer first.', !!answer && !correct);
  });
  for (const side of sides) $('download-' + side).addEventListener('click', () => {
    let url;
    try {
      const file = A.sourceFile(exercise, side), link = document.createElement('a');
      url = URL.createObjectURL(new Blob([file.bytes], {type: file.mime})); link.href = url; link.download = file.filename; link.hidden = true;
      document.body.append(link); link.click(); link.remove();
      status('download-status', sideLabel(side) + ' CSV prepared: ' + exercise.lesson.title + ' · ' + exercise.scenario.title + ' · ' + modeLabel(mode) + '.');
    } catch { status('download-status', 'The sample could not be prepared. Try downloading again.', true); }
    finally { if (url) setTimeout(() => URL.revokeObjectURL(url), 1000); }
  });
  loadExample('append-imported-tables', 'jp-ph-trade', 'guided');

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
  document.querySelectorAll('[data-f6c-view]').forEach(link => link.addEventListener('click', event => {
    if (modified(event)) return; event.preventDefault(); selectView(Number(link.dataset.f6cView), true);
  }));
  window.addEventListener('popstate', () => fromHash()); window.addEventListener('hashchange', () => fromHash()); window.addEventListener('pageshow', () => fromHash());
  fromHash(true);
})();
