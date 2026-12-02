/* O3: real, cold-offline learner interactions in Sections 1–4.
 * Exercise the public controls; expected results do not call lesson engines. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { createRequire } = require('node:module');
const { expect } = createRequire(path.resolve(__dirname, '../../../platform/package.json'))('@playwright/test');

const tab = (page, name) => page.getByRole('tab', {name, exact:true});
const button = (page, name) => page.getByRole('button', {name, exact:true});
const readingKey = 'commonplace_excel_preview_v1';
async function reveal(locator) {
  const closed = locator.locator('xpath=ancestor::details[not(@open)]');
  while (await closed.count()) await closed.first().locator(':scope > summary').click();
}
async function workspaceRoundTrip(page, verify) {
  for (const name of ['Study', 'Quiz', 'Workbooks']) {
    await tab(page, name).click();
    await expect(tab(page, name)).toHaveAttribute('aria-selected', 'true');
    await tab(page, 'Practice').click();
    await verify();
  }
}

module.exports = async function core({page, root, navigate, check,onlineOnly=false}) {
  await navigate('Section_1_Study.html');
  await tab(page, 'Practice').click();
  const preview = page.locator('#excel-preview');
  const cell = id => preview.locator(`[data-cell="${id}"]`);
  const tool = name => preview.getByRole('button', {name, exact:true});
  await expect(page.locator('#scenario-picker')).toHaveValue('general-office');
  await cell('A1').click();
  await tool('Bold').click();
  await tool('Fill Color').click();
  await expect(cell('A1')).toHaveClass(/excel-bold/);
  await expect(cell('A1')).toHaveClass(/excel-fill/);
  await cell('B2').click();
  await preview.locator('[data-excel-value]').fill('20');
  await tool('Set cell').click();
  await expect(page.locator('#b2')).toHaveValue('20');
  await tool('Copy').click();
  await cell('B3').click();
  await tool('Paste').click();
  await expect(page.locator('#b3')).toHaveValue('20');
  await cell('B5').click();
  await tool('AutoSum').click();
  await expect(page.locator('#b5')).toHaveText('45');
  await workspaceRoundTrip(page, async () => {
    await expect(page.locator('#b5')).toHaveText('45');
    await expect(cell('A1')).toHaveClass(/excel-bold/);
  });
  await button(page, 'Reset worksheet').click();
  await expect(page.locator('#b2')).toHaveValue('12');
  await expect(page.locator('#b3')).toHaveValue('8');
  await expect(cell('A1')).not.toHaveClass(/excel-bold|excel-fill/);
  check(true, 'Section 1 offline worksheet editing, clipboard, ribbon formatting, AutoSum and workspace navigation');

  for (const [lesson, actions] of [
    ['sum-basics', ['B5', 'Home', 'AutoSum']],
    ['format-header', ['A1', 'Home', 'Bold', 'Fill Color']],
  ]) {
    await page.locator('[data-guided-picker]').selectOption(lesson);
    await page.locator('[data-guided-start]').click();
    for (const [index, action] of actions.entries()) {
      if (index === 0) await cell(action).click();
      else if (action === 'Home') await preview.getByRole('tab', {name:'Home', exact:true}).click();
      else await tool(action).click();
      await expect(page.locator('[data-guided-count]')).toContainText(`${index + 1} / ${actions.length}`);
    }
    await expect(preview).not.toHaveClass(/excel-guided-active/);
    await expect(page.locator('[data-assessment-history]')).toBeHidden();
    if (lesson === 'sum-basics') await expect(page.locator('#b5')).toHaveText('25');
    else {
      await expect(cell('A1')).toHaveClass(/excel-bold/);
      await expect(cell('A1')).toHaveClass(/excel-fill/);
    }
  }
  for (const lesson of ['stock-revision', 'stock-heading', 'stock-copy']) {
    await page.locator('[data-assessment-picker]').selectOption(lesson);
    await page.locator('[data-assessment-start]').click();
    if (lesson === 'stock-revision') {
      await page.locator('#b3').fill('10');
      await cell('B5').click();
      await page.locator('#formula').fill('=SUM(B2:B4)');
      await button(page, 'Apply formula').click();
      await expect(page.locator('#b5')).toHaveText('27');
    } else if (lesson === 'stock-heading') {
      await cell('A1').click();
      for (const name of ['Bold', 'Fill Color', 'Borders']) await tool(name).click();
    } else {
      await cell('B2').click();
      await tool('Copy').click();
      await cell('B3').click();
      await tool('Paste').click();
      await cell('B5').click();
      await tool('AutoSum').click();
      await expect(page.locator('#b5')).toHaveText('29');
    }
    await page.locator('[data-assessment-submit]').click();
    await expect(page.locator('[data-assessment-results] > strong')).toHaveText('Score: 4 / 4 — all criteria met');
  }
  await expect(page.locator('[data-assessment-history] ol li')).toHaveCount(3);
  await tab(page, 'Quiz').click();
  await page.locator('#quiz input[name="q1"][value="b"]').check();
  await page.locator('#quiz input[name="q2"][value="a"]').check();
  await button(page, 'Check answers').click();
  await expect(page.locator('#score')).toHaveText('Score: 2 / 2');
  check(true, 'Section 1 both guided lessons, all three independent assessments and quiz grade offline');

  // Existing reading/checklist persistence stays distinct from session grades.
  await tab(page, 'Study').click();
  await page.locator('[data-track="cells"] .head').click();
  await page.locator('[data-track="sum"] .head').click();
  await expect(page.locator('#ptext')).toHaveText('Reading progress 100%');
  await tab(page, 'Practice').click();
  await page.locator('[data-task="locate"]').check();
  const reading = await page.evaluate(key => localStorage.getItem(key), readingKey);
  if(onlineOnly){
    assert.equal(reading,'ea-4-preserve-existing-personal-preview');
    const response=await page.reload();
    check(response?.ok()&&!response.fromServiceWorker(),'online Section 1 reload uses the protected gateway');
    await page.waitForFunction(()=>!document.documentElement.hasAttribute('data-ea-locked'));
    await tab(page,'Practice').click();
    await expect(page.locator('[data-task="locate"]')).not.toBeChecked();
    await expect(page.locator('[data-assessment-history]')).toBeHidden();
    assert.equal(await page.evaluate(key=>localStorage.getItem(key),readingKey),reading);
    check(true,'online Section 1 page memory resets and personal preview bytes stay unchanged');
  }else{
    const reloaded = await page.reload();
    check(reloaded?.ok() && reloaded.fromServiceWorker(), 'Section 1 reload succeeds offline from the service worker');
    await expect(page.locator('#ptext')).toHaveText('Reading progress 100%');
    await tab(page, 'Practice').click();
    await expect(page.locator('[data-task="locate"]')).toBeChecked();
    await expect(page.locator('[data-assessment-history]')).toBeHidden();
    assert.equal(await page.evaluate(key => localStorage.getItem(key), readingKey), reading);
    check(true, 'Section 1 retains existing reading/checklist state across offline reload without persisting session grades');
  }

  await navigate('Section_2_Study.html');
  await tab(page, 'Practice').click();
  const f1 = id => page.locator('#f1-' + id);
  const formula = page.getByLabel('Formula for B5', {exact:true});
  const output = page.getByLabel('B5 result', {exact:true});
  await page.getByLabel('Professional example').selectOption('general-office');
  await page.getByLabel('Formula skill').selectOption('sum');
  await button(page, 'Start guided practice').click();
  await f1('coach-hint').locator('summary').click();
  await expect(f1('coach-example')).toContainText('=SUM(B2:B4)');
  await expect(formula).toHaveValue('');
  await formula.fill('=SUM(B2:B4)');
  await button(page, 'Apply formula').click();
  await expect(output).toHaveText('25');
  await expect(f1('coach-status')).toHaveAttribute('data-state', 'matched');
  await f1('value-0').fill('20');
  await expect(output).toHaveText('—');
  await button(page, 'Apply formula').click();
  await expect(output).toHaveText('33');
  await expect(f1('history').locator('li')).toHaveCount(0);
  await page.getByLabel('Formula skill').selectOption('average');
  for (let index = 0; index < 3; index++) await f1('value-' + index).fill('');
  await formula.fill('=AVERAGE(B2:B4)');
  await button(page, 'Apply formula').click();
  await expect(output).toHaveText('#DIV/0!');
  await expect(f1('feedback')).toContainText('AVERAGE requires at least one numeric cell');
  check(true, 'Section 2 offline guided coaching, formula preview, changed inputs and all-blank AVERAGE feedback');

  await page.getByLabel('Professional example').selectOption('jp-ph-trade');
  await button(page, 'Start independent task').click();
  for (const [index, [skill, expected]] of [['sum', '22'], ['average', '7.5'], ['count', '2'], ['min', '6'], ['max', '9']].entries()) {
    await page.getByLabel('Formula skill').selectOption(skill);
    await formula.fill(`=${skill.toUpperCase()}(B2:B4)`);
    await button(page, 'Apply formula').click();
    await expect(output).toHaveText(expected);
    await expect(f1('history').locator('li')).toHaveCount(index);
    await expect(f1('assessment-state')).toHaveAttribute('data-state', 'pending');
    await button(page, 'Submit task').click();
    await expect(f1('result')).toContainText('Task score: 3 / 3');
    await expect(f1('progress')).toContainText(`${index + 1} / 5 independent formula skills passed`);
  }
  await workspaceRoundTrip(page, async () => {
    await expect(formula).toHaveValue('=MAX(B2:B4)');
    await expect(output).toHaveText('9');
    await expect(f1('history').locator('li')).toHaveCount(5);
    await expect(f1('result')).toContainText('Task score: 3 / 3');
  });
  await tab(page, 'Quiz').click();
  await page.getByRole('radio', {name:'-2', exact:true}).check();
  await button(page, 'Check answer').click();
  await expect(f1('quiz-feedback')).toContainText('Correct.');
  await tab(page, 'Practice').click();
  await page.getByLabel('Formula skill').selectOption('count');
  await formula.fill('=C O U N T(B2:B4)');
  await button(page, 'Submit task').click();
  await expect(output).toHaveText('—');
  await expect(f1('result')).toContainText('Task score: 1 / 3');
  await formula.fill('=COUNT(B2:B4)');
  await f1('value-1').fill('0');
  await button(page, 'Submit task').click();
  await expect(output).toHaveText('3');
  await expect(f1('result')).toContainText('Task score: 2 / 3');
  await button(page, 'Reset worksheet').click();
  await expect(f1('value-1')).toHaveValue('');
  await expect(formula).toHaveValue('');
  await expect(f1('history').locator('li')).toHaveCount(7);
  await page.getByLabel('Professional example').selectOption('mechanical-engineering');
  await expect(f1('progress')).toContainText('0 / 5 independent formula skills passed');
  await page.getByLabel('Formula skill').selectOption('sum');
  await formula.fill('=SUM(B2:B4)');
  await button(page, 'Submit task').click();
  await expect(output).toHaveText('46');
  await expect(f1('result')).toContainText('Task score: 3 / 3');
  await page.getByLabel('Professional example').selectOption('jp-ph-trade');
  await expect(f1('progress')).toContainText('5 / 5 independent formula skills passed');
  check(true, 'Section 2 all five offline formula tasks, invalid syntax, blank versus zero, quiz and scenario-specific session progress');

  await navigate('Section_3_Study.html');
  await tab(page, 'Practice').click();
  const f2 = id => page.locator('#f2-' + id);
  await f2('scenario').selectOption('jp-ph-trade');
  const referenceCases = [
    ['relative-line-totals', '=B3*C3', 7, {D4:'=B4*C4', D5:'=B5*C5'}, {D3:'12775', D4:'14700', D5:'20100'}],
    ['absolute-rate', '=B3*$F$2', 7, {C4:'=B4*$F$2', C5:'=B5*$F$2'}, {C3:'5237.75', C4:'6027', C5:'8241'}],
    ['mixed-quotation', '=$B3*C$2', 9, {D3:'=$B3*D$2', C4:'=$B4*C$2', D4:'=$B4*D$2'}, {C3:'5475', D3:'12775', C4:'7350', D4:'17150'}],
    ['relative-unit-cost', '=B3/C3', 7, {D4:'=B4/C4', D5:'=B5/C5'}, {D3:'1835.71428571429', D4:'1950', D5:'1487.5'}],
  ];
  for (const [index, [lesson, expression, maximum, copied, results]] of referenceCases.entries()) {
    await f2('lesson').selectOption(lesson);
    await f2('independent').click();
    const before = await page.locator('[data-input-cell]').evaluateAll(inputs => inputs.map(input => input.value));
    await f2('source-formula').fill(expression);
    await f2('copy').click();
    for (const [id, value] of Object.entries(copied)) await expect(page.locator(`[data-formula-cell="${id}"]`)).toHaveValue(value);
    await f2('submit').click();
    for (const [id, value] of Object.entries(results)) await expect(page.locator(`[data-result-cell="${id}"]`)).toHaveText(value);
    await expect(f2('results')).toContainText(`Task score: ${maximum} / ${maximum}`);
    await expect(f2('progress')).toContainText(`${index + 1} / 4`);
    assert.deepEqual(await page.locator('[data-input-cell]').evaluateAll(inputs => inputs.map(input => input.value)), before);
  }
  await workspaceRoundTrip(page, async () => {
    await expect(f2('source-formula')).toHaveValue('=B3/C3');
    await expect(f2('results')).toContainText('Task score: 7 / 7');
    await expect(f2('history').locator('li')).toHaveCount(4);
  });
  await tab(page, 'Quiz').click();
  await page.getByRole('radio', {name:'=B3/C3', exact:true}).check();
  await f2('quiz').locator('button[type="submit"]').click();
  await expect(f2('quiz-feedback')).toContainText('Correct.');
  await tab(page, 'Practice').click();
  await page.locator('[data-input-cell="C3"]').fill('0');
  await f2('submit').click();
  await expect(page.locator('[data-result-cell="D3"]')).toHaveText('#DIV/0!');
  await expect(f2('results')).toContainText('Task score: 5 / 7');
  await f2('lesson').selectOption('relative-line-totals');
  await f2('source-formula').fill('=B3*C3');
  await f2('copy').click();
  for (const invalid of ['=F11*F11', '=B 3*C3']) {
    await f2('source-formula').fill(invalid);
    await f2('copy').click();
    await expect(page.locator('[data-formula-cell="D4"]')).toHaveValue('=B4*C4');
    await expect(page.locator('[data-formula-cell="D5"]')).toHaveValue('=B5*C5');
  }
  await f2('scenario').selectOption('mechanical-engineering');
  await expect(f2('progress')).toContainText('0 / 4');
  await f2('scenario').selectOption('jp-ph-trade');
  await expect(f2('progress')).toContainText('4 / 4');
  await expect(f2('history').locator('li')).toHaveCount(5);
  check(true, 'Section 3 offline relative, absolute and mixed copying, four task rubrics, quiz, divide-by-zero and atomic invalid-copy rejection');

  await navigate('Section_4_Study.html');
  await tab(page, 'Practice').click();
  const f3 = id => page.locator('#f3-' + id);
  const click = async id => { await reveal(f3(id)); await f3(id).click(); };
  const rows = () => f3('sheet').locator('[data-row-id]').evaluateAll(elements => elements
    .filter(row => !row.hidden && getComputedStyle(row).display !== 'none')
    .map(row => ({id:row.dataset.rowId, ...Object.fromEntries([...row.querySelectorAll('[data-column]')]
      .map(td => [td.dataset.column, td.dataset.rawValue]))})));
  const tableCell = (id, column) => page.locator(`[data-row-id="${id}"] [data-column="${column}"]`);
  const filter = async () => {
    await reveal(f3('filter-status'));
    await f3('filter-status').selectOption('Ready');
    await f3('filter-minimum').fill('5');
    await click('filter');
  };
  const edit = async (column, value) => {
    await reveal(f3('edit-row'));
    await f3('edit-row').selectOption('JP-001');
    await f3('edit-column').selectOption(column);
    await f3('edit-value').fill(value);
    await click('edit');
  };
  await f3('scenario').selectOption('jp-ph-trade');
  for (const [index, [lesson, maximum]] of [['number-formats', 6], ['create-table', 5], ['sort-records', 5], ['filter-records', 5], ['validate-entry', 6]].entries()) {
    await f3('lesson').selectOption(lesson);
    await f3('independent').click();
    const original = await rows();
    let order = ['JP-001', 'JP-002', 'JP-003', 'JP-004', 'JP-005', 'JP-006'];
    if (lesson === 'number-formats') {
      for (const [column, format] of Object.entries({quantity:'integer', unitPrice:'jpy', discount:'percent', shipDate:'date'})) {
        await reveal(f3('format-column'));
        await f3('format-column').selectOption(column);
        await f3('number-format').selectOption(format);
        await click('format');
      }
      await expect(tableCell('JP-001', 'discount')).toHaveText('6.0%');
      await expect(tableCell('JP-001', 'unitPrice')).toContainText('JPY');
    } else if (lesson === 'create-table') {
      await reveal(f3('table-name'));
      await f3('table-name').fill('PracticeItems');
      await f3('table-range').fill('A1:G7');
      await f3('table-headers').check();
      await f3('table-banded').check();
      await click('create-table');
      await expect(f3('table-status')).toContainText('Table: PracticeItems · A1:G7');
    } else if (lesson === 'sort-records') {
      await reveal(f3('sort-column'));
      await f3('sort-column').selectOption('quantity');
      await f3('sort-direction').selectOption('asc');
      await click('sort');
      order = ['JP-005', 'JP-002', 'JP-004', 'JP-001', 'JP-006', 'JP-003'];
    } else if (lesson === 'filter-records') {
      await filter();
      order = ['JP-001', 'JP-004'];
    } else {
      await reveal(f3('validation-quantity'));
      await f3('validation-quantity').check();
      await f3('validation-status').check();
      await click('validation');
      await click('check-values');
      await expect(f3('validation-results')).toContainText('All existing values meet the enabled rules.');
    }
    assert.deepEqual(await rows(), order.map(id => original.find(row => row.id === id)));
    await click('submit');
    await expect(f3('results')).toContainText(`Task score: ${maximum} / ${maximum}`);
    await expect(f3('progress')).toContainText(`${index + 1} / 5`);
    if (lesson === 'filter-records') { await click('clear-filter'); assert.deepEqual(await rows(), original); }
  }
  await workspaceRoundTrip(page, async () => {
    await expect(f3('history').locator('li')).toHaveCount(5);
    await expect(f3('results')).toContainText('Task score: 6 / 6');
  });
  for (const invalid of ['-1', '2.5']) {
    await edit('quantity', invalid);
    await expect(tableCell('JP-001', 'quantity')).toHaveAttribute('data-raw-value', '11');
    await expect(f3('edit-value')).toHaveValue(invalid);
    await expect(f3('feedback')).toContainText('Change not applied.');
  }
  await edit('status', 'Delivered');
  await expect(tableCell('JP-001', 'status')).toHaveAttribute('data-raw-value', 'Ready');
  await expect(f3('feedback')).toContainText('Change not applied.');
  await edit('quantity', '13');
  await expect(tableCell('JP-001', 'quantity')).toHaveAttribute('data-raw-value', '13');
  await click('check-values');
  await expect(f3('validation-results')).toContainText('All existing values meet the enabled rules.');
  await edit('quantity', '11');
  await tab(page, 'Quiz').click();
  await page.getByRole('radio', {name:'It remains and needs a separate correction', exact:true}).check();
  await f3('quiz').locator('button[type="submit"]').click();
  await expect(f3('quiz-feedback')).toContainText('Correct.');
  await tab(page, 'Practice').click();
  await f3('lesson').selectOption('filter-records');
  await f3('guided').click();
  await filter();
  assert.deepEqual((await rows()).map(row => row.id), ['JP-001', 'JP-004']);
  await edit('status', 'Reserved');
  assert.deepEqual((await rows()).map(row => row.id), ['JP-001', 'JP-004']);
  await click('reapply-filter');
  assert.deepEqual((await rows()).map(row => row.id), ['JP-004']);
  await click('clear-filter');
  await expect(f3('sheet').locator('[data-row-id]')).toHaveCount(6);
  await expect(tableCell('JP-001', 'status')).toHaveAttribute('data-raw-value', 'Reserved');
  await f3('scenario').selectOption('mechanical-engineering');
  await expect(f3('progress')).toContainText('0 / 5');
  await f3('scenario').selectOption('jp-ph-trade');
  await expect(f3('progress')).toContainText('5 / 5');
  await expect(f3('history').locator('li')).toHaveCount(5);
  check(true, 'Section 4 all five offline table tasks, record-preserving sort/filter, edit/reapply, validation rejection/correction and quiz');
  assert.equal(await page.evaluate(key => localStorage.getItem(key), readingKey), reading);
  check(true, 'Sections 2–4 leave the existing Section 1 reading record unchanged');

  await tab(page, 'Workbooks').click();
  const returnLink = page.locator('a[href="index.html#workbooks"]').first();
  await returnLink.click();
  await expect(page).toHaveURL(root + 'index.html#workbooks');
  // The launcher tab is selected before its deferred offline scripts finish.
  // Settle the real document before the next test navigates away; never ignore failed requests.
  await page.waitForLoadState('load');
  if (!onlineOnly) await page.waitForFunction(() => typeof window.ExcelOffline?.status === 'function' && document.getElementById('excel-offline')?.dataset.state === 'ready');
  await expect(page.locator('#workbooks')).toBeVisible();
  check(true, 'core lesson return link opens the workbook launcher offline');
};
