/* O3: use the six advanced lesson pages after a cold, network-disabled reopen.
 * Expectations below are independent worked examples from the visible lessons;
 * no controller or calculation engine is called directly by these checks. */
'use strict';
const path = require('node:path');
const { createRequire } = require('node:module');
const { expect } = createRequire(path.resolve(__dirname, '../../../platform/package.json'))('@playwright/test');

module.exports = async function advanced({ page, root, navigate, check, onlineOnly=false }) {
  const c = (prefix, name) => page.locator('#' + prefix + '-' + name);
  async function tab(name) {
    const control = page.getByRole('tab', { name, exact: true });
    await control.click();
    await expect(control).toHaveAttribute('aria-selected', 'true');
  }
  async function open(file, prefix) {
    await navigate(file);
    await tab('Practice');
    await expect(c(prefix, 'scenario')).toHaveValue('jp-ph-trade');
    await expect(c(prefix, 'scenario').locator('option')).toHaveCount(5);
  }
  async function quiz(prefix, answer, attempts) {
    await tab('Quiz');
    await c(prefix, 'choices').locator('input').nth(answer).check();
    await c(prefix, 'check-quiz').click();
    await expect(c(prefix, 'quiz-feedback')).toContainText('Correct');
    await tab('Practice');
    await expect(c(prefix, 'history').locator(':scope > li')).toHaveCount(attempts);
  }
  async function returnToPractice(label) {
    await page.getByRole('link', { name: 'Return to Practice', exact: true }).click();
    await expect(page).toHaveURL(new URL('index.html#practice', root).href);
    // The launcher tab is selected before its deferred offline scripts finish.
    // Settle the real document before the next test navigates away; never ignore failed requests.
    await page.waitForLoadState('load');
    if (!onlineOnly) await page.waitForFunction(() => typeof window.ExcelOffline?.status === 'function' && document.getElementById('excel-offline')?.dataset.state === 'ready');
    await expect(page.getByRole('tab', { name: 'Practice', exact: true })).toHaveAttribute('aria-selected', 'true');
    check(true, label + ' returns to the correct homepage tab while offline');
  }

  // IF decisions: actual inputs distinguish an equality boundary, invalid data,
  // previews, independent submission and the separate concept check.
  await open('Section_5_Study.html', 'f4a');
  const decisions = async () => {
    for (const row of [2, 3, 4]) await c('f4a', 'D' + row).fill(`=IF(B${row}>=C${row},"Ready","Review")`);
  };
  await decisions();
  await c('f4a', 'preview').click();
  for (const [row, expected] of [[2, 'Ready'], [3, 'Review'], [4, 'Ready']])
    await expect(c('f4a', 'result-' + row)).toHaveText(expected);
  await c('f4a', 'B2').fill('1');
  await c('f4a', 'preview').click();
  await expect(c('f4a', 'result-2')).toHaveText('Review');
  await c('f4a', 'D2').fill('=I F(B2>=C2,"Ready","Review")');
  await c('f4a', 'B3').fill('text');
  await c('f4a', 'preview').click();
  await expect(c('f4a', 'result-2')).toHaveText('Check formula/input');
  await expect(c('f4a', 'result-3')).toHaveText('Check formula/input');
  await expect(c('f4a', 'D2')).toHaveValue('=I F(B2>=C2,"Ready","Review")');
  await expect(c('f4a', 'B3')).toHaveValue('text');
  await expect(c('f4a', 'history').locator(':scope > li')).toHaveCount(0);
  check(true, 'offline IF previews recalculate edits and preserve invalid inputs without creating attempts');
  await c('f4a', 'independent').click();
  await expect(c('f4a', 'hint')).toBeHidden();
  await decisions();
  await c('f4a', 'D4').fill('=IF(B4>C4,"Ready","Review")');
  await c('f4a', 'submit').click();
  await expect(c('f4a', 'feedback')).toHaveText('Task score: 5 / 7');
  await expect(c('f4a', 'progress')).toContainText('0 / 5');
  await decisions();
  await c('f4a', 'submit').click();
  await expect(c('f4a', 'feedback')).toHaveText('Task score: 7 / 7');
  await expect(c('f4a', 'progress')).toContainText('1 / 5');
  await quiz('f4a', 0, 2);
  await c('f4a', 'scenario').selectOption('mechanical-engineering');
  await decisions();
  await c('f4a', 'submit').click();
  await expect(c('f4a', 'progress')).toContainText('2 / 5');
  await expect(c('f4a', 'history').locator(':scope > li')).toHaveCount(3);
  check(true, 'offline IF equality grading, independent progress, scenario changes and quiz remain separate');
  await returnToPractice('IF lesson');

  // Conditional formatting: edits affect an applied rule immediately, while
  // draft and invalid rules cannot silently replace the last applied rule.
  await open('Section_5_Conditional_Formatting.html', 'f4b');
  async function rule(threshold, operator = 'lt') {
    await c('f4b', 'range').selectOption('B2:B4');
    await c('f4b', 'operator').selectOption(operator);
    await c('f4b', 'threshold').fill(threshold);
    await c('f4b', 'style').selectOption('red');
  }
  await rule('5');
  await c('f4b', 'apply').click();
  await expect(c('f4b', 'cell-3')).toHaveClass(/highlight-red/);
  await expect(c('f4b', 'cell-4')).not.toHaveClass(/highlight-red/);
  await c('f4b', 'B2').fill('4');
  await expect(c('f4b', 'cell-2')).toHaveClass(/highlight-red/);
  await c('f4b', 'B3').fill('5');
  await expect(c('f4b', 'cell-3')).not.toHaveClass(/highlight-red/);
  await c('f4b', 'threshold').fill('invalid');
  await c('f4b', 'apply').click();
  await expect(c('f4b', 'feedback')).toContainText('Previous applied rule retained');
  await expect(c('f4b', 'active')).toContainText('less than 5');
  await expect(c('f4b', 'cell-2')).toHaveClass(/highlight-red/);
  await c('f4b', 'B2').fill('text');
  await expect(c('f4b', 'state-2')).toHaveText('Invalid value');
  await expect(c('f4b', 'B2')).toHaveAttribute('aria-invalid', 'true');
  await expect(c('f4b', 'cell-2')).not.toHaveClass(/highlight-red/);
  await c('f4b', 'clear').click();
  await expect(c('f4b', 'active')).toHaveText('No rule applied.');
  await expect(c('f4b', 'B2')).toHaveValue('text');
  await expect(c('f4b', 'history').locator(':scope > li')).toHaveCount(0);
  check(true, 'offline conditional formatting applies strict matches live and retains valid rules on invalid input');
  await c('f4b', 'independent').click();
  await expect(c('f4b', 'hint')).toBeHidden();
  await rule('7');
  await c('f4b', 'apply').click();
  await c('f4b', 'operator').selectOption('lte');
  await expect(c('f4b', 'draft-status')).toContainText('Unapplied');
  await c('f4b', 'submit').click();
  await expect(c('f4b', 'feedback')).toContainText('Task score: 6 / 6');
  await c('f4b', 'apply').click();
  await c('f4b', 'submit').click();
  await expect(c('f4b', 'feedback')).toContainText('Task score: 4 / 6');
  await expect(c('f4b', 'progress')).toContainText('1 / 5');
  await quiz('f4b', 0, 2);
  check(true, 'offline conditional-formatting assessment grades the applied rule, with separate quiz and retained attempts');
  await returnToPractice('Conditional-formatting lesson');

  // Exact lookups: a zero amount and a missing code must remain different.
  await open('Section_5_Lookups.html', 'f4c');
  const xlookup = '=XLOOKUP(E2,A2:A4,C2:C4)';
  const vlookup = '=VLOOKUP(E2,A2:C4,3,FALSE)';
  await c('f4c', 'F2').fill(xlookup);
  await c('f4c', 'preview').click();
  await expect(c('f4c', 'result')).toHaveText('1800 JPY');
  await expect(c('f4c', 'match')).toContainText('C3');
  await expect(c('f4c', 'cell-C3')).toHaveClass(/matched-amount/);
  await c('f4c', 'C3').fill('0');
  await expect(c('f4c', 'result')).toHaveText('—');
  await c('f4c', 'preview').click();
  await expect(c('f4c', 'result')).toHaveText('0 JPY');
  await c('f4c', 'E2').fill('jp-204');
  await c('f4c', 'preview').click();
  await expect(c('f4c', 'result')).toHaveText('2400 JPY');
  await c('f4c', 'E2').fill('MISSING-999');
  await c('f4c', 'preview').click();
  await expect(c('f4c', 'result')).toHaveText('#N/A');
  await expect(c('f4c', 'match')).toContainText('No exact code match');
  await expect(c('f4c', 'cell-C3')).not.toHaveClass(/matched-amount/);
  check(true, 'offline XLOOKUP returns exact source values, zero and #N/A with accurate matching evidence');
  await c('f4c', 'independent').click();
  await expect(c('f4c', 'hint')).toBeHidden();
  await c('f4c', 'F2').fill(vlookup);
  await c('f4c', 'submit').click();
  await expect(c('f4c', 'feedback')).toHaveText('Task score: 5 / 6');
  await c('f4c', 'F2').fill(xlookup);
  await c('f4c', 'submit').click();
  await expect(c('f4c', 'feedback')).toHaveText('Task score: 6 / 6');
  await expect(c('f4c', 'result')).toHaveText('2650 JPY');
  await c('f4c', 'lesson').selectOption('vlookup-exact');
  await c('f4c', 'F2').fill('=VLOOKUP(E2,A2:C4,3,TRUE)');
  await c('f4c', 'preview').click();
  await expect(c('f4c', 'result')).toHaveText('Check formula or inputs');
  await expect(c('f4c', 'F2')).toHaveValue('=VLOOKUP(E2,A2:C4,3,TRUE)');
  await c('f4c', 'F2').fill(vlookup);
  await c('f4c', 'submit').click();
  await expect(c('f4c', 'feedback')).toHaveText('Task score: 6 / 6');
  await expect(c('f4c', 'result')).toHaveText('1970 JPY');
  await expect(c('f4c', 'progress')).toContainText('2 / 10');
  await quiz('f4c', 2, 3);
  check(true, 'offline XLOOKUP/VLOOKUP independent assessment rejects approximate mode and retains separate quiz results');
  await returnToPractice('Lookup lesson');

  // Conditional summaries include positional evidence, both criteria and count
  // units, rather than merely checking that a formula input accepts text.
  await open('Section_6_Study.html', 'f5a');
  const sumif = '=SUMIF(B2:B7,F2,D2:D7)';
  const sumifs = '=SUMIFS(D2:D7,B2:B7,F2,C2:C7,F3)';
  const countif = '=COUNTIF(B2:B7,F2)';
  await c('f5a', 'G2').fill(sumif);
  await c('f5a', 'preview').click();
  await expect(c('f5a', 'result')).toHaveText('4200 JPY');
  await expect(c('f5a', 'cell-D5')).toHaveClass(/matched-cell/);
  await expect(c('f5a', 'match')).toContainText('3 matching position');
  await c('f5a', 'G2').fill(sumifs);
  await c('f5a', 'preview').click();
  await expect(c('f5a', 'result')).toHaveText('1800 JPY');
  await expect(c('f5a', 'cell-D3')).not.toHaveClass(/matched-cell/);
  await c('f5a', 'G2').fill(countif);
  await c('f5a', 'preview').click();
  await expect(c('f5a', 'result')).toHaveText('3 matching records');
  await expect(c('f5a', 'cell-B5')).toHaveClass(/matched-cell/);
  await expect(c('f5a', 'cell-D5')).not.toHaveClass(/matched-cell/);
  await c('f5a', 'F2').fill('Absent');
  await expect(c('f5a', 'result')).toHaveText('—');
  await c('f5a', 'preview').click();
  await expect(c('f5a', 'result')).toHaveText('0 matching records');
  await c('f5a', 'F2').fill('Ready');
  await c('f5a', 'G2').fill('=SUMIF(B2:B6,F2,D3:D7)');
  await c('f5a', 'preview').click();
  await expect(c('f5a', 'result')).toHaveText('6500 JPY');
  await expect(c('f5a', 'match')).toContainText('B2 → D3');
  check(true, 'offline SUMIF, SUMIFS and COUNTIF compute values and positional matches, including empty matches');
  await c('f5a', 'independent').click();
  await expect(c('f5a', 'hint')).toBeHidden();
  await c('f5a', 'G2').fill('=SUMIF(B2:B7,"Pending",D2:D7)');
  await c('f5a', 'submit').click();
  await expect(c('f5a', 'feedback')).toHaveText('Task score: 5 / 6');
  await c('f5a', 'G2').fill(sumif);
  await c('f5a', 'submit').click();
  await expect(c('f5a', 'feedback')).toHaveText('Task score: 6 / 6');
  await c('f5a', 'lesson').selectOption('sumifs-status-group');
  await c('f5a', 'G2').fill('=SUMIFS(D2:D7,C2:C7,F3,B2:B7,F2)');
  await c('f5a', 'submit').click();
  await expect(c('f5a', 'feedback')).toHaveText('Task score: 6 / 6');
  await c('f5a', 'lesson').selectOption('countif-status');
  await c('f5a', 'G2').fill('=COUNTIF(B 2:B7,F2)');
  await c('f5a', 'preview').click();
  await expect(c('f5a', 'result')).toHaveText('Check formula or inputs');
  await c('f5a', 'G2').fill(countif);
  await c('f5a', 'submit').click();
  await expect(c('f5a', 'feedback')).toHaveText('Task score: 5 / 5');
  await expect(c('f5a', 'progress')).toContainText('3 / 15');
  await quiz('f5a', 2, 4);
  check(true, 'offline summary assessment checks all three functions, rejects malformed references and keeps quiz separate');
  await returnToPractice('Conditional-summary lesson');

  // PivotTables distinguish applying a draft layout from refreshing the source
  // snapshot used by the already-applied fields and filter.
  await open('Section_6_PivotTables.html', 'f5b');
  async function layout(rows = 'group', columns = 'none', values = 'sum-amount', filter = 'all') {
    for (const [field, value] of Object.entries({ rows, columns, values, filter }))
      await c('f5b', field).selectOption(value);
  }
  await c('f5b', 'apply').click();
  await expect(c('f5b', 'layout-feedback')).toContainText('Choose a Rows field and a Values summary first.');
  await expect(c('f5b', 'rows')).toHaveAttribute('aria-invalid', 'true');
  await layout();
  await c('f5b', 'apply').click();
  await expect(c('f5b', 'grand-total')).toHaveText('9200');
  await expect(c('f5b', 'result').getByRole('row').filter({ hasText: 'Cebu' })).toContainText('5800');
  await c('f5b', 'D2').fill('1900');
  await expect(c('f5b', 'source-status')).toContainText('Refresh required');
  await expect(c('f5b', 'grand-total')).toHaveText('9200');
  await c('f5b', 'filter').selectOption('Ready');
  await c('f5b', 'apply').click();
  await expect(c('f5b', 'grand-total')).toHaveText('4200');
  await c('f5b', 'D2').fill('bad');
  await c('f5b', 'refresh').click();
  await expect(c('f5b', 'layout-feedback')).toContainText('Refresh failed');
  await expect(c('f5b', 'grand-total')).toHaveText('4200');
  await expect(c('f5b', 'D2')).toHaveValue('bad');
  await c('f5b', 'filter').selectOption('all');
  await c('f5b', 'D2').fill('1900');
  await c('f5b', 'refresh').click();
  await expect(c('f5b', 'grand-total')).toHaveText('4300');
  await expect(c('f5b', 'draft-status')).toContainText('Unapplied layout changes');
  await c('f5b', 'apply').click();
  await expect(c('f5b', 'grand-total')).toHaveText('9300');
  await c('f5b', 'columns').selectOption('group');
  await c('f5b', 'apply').click();
  await expect(c('f5b', 'layout-feedback')).toContainText('Rows and Columns must use different fields.');
  await expect(c('f5b', 'grand-total')).toHaveText('9300');
  await c('f5b', 'clear').click();
  await expect(c('f5b', 'active')).toHaveText('No PivotTable created.');
  await expect(c('f5b', 'D2')).toHaveValue('1900');
  check(true, 'offline PivotTable Apply and Refresh preserve snapshots, pending layouts and invalid-source recovery');
  await c('f5b', 'independent').click();
  await expect(c('f5b', 'hint')).toBeHidden();
  await layout('group', 'none', 'count-records');
  await c('f5b', 'apply').click();
  await c('f5b', 'submit').click();
  await expect(c('f5b', 'feedback')).toContainText('Task score: 5 / 7');
  await layout();
  await c('f5b', 'apply').click();
  await c('f5b', 'values').selectOption('count-records');
  await c('f5b', 'submit').click();
  await expect(c('f5b', 'feedback')).toContainText('Task score: 7 / 7');
  await c('f5b', 'lesson').selectOption('pivot-status-count');
  await layout('group', 'status', 'count-records');
  await c('f5b', 'apply').click();
  await expect(c('f5b', 'grand-total')).toHaveText('6');
  await expect(c('f5b', 'result').getByRole('columnheader', { name: 'Ready', exact: true })).toBeVisible();
  await c('f5b', 'submit').click();
  await expect(c('f5b', 'feedback')).toContainText('Task score: 7 / 7');
  await quiz('f5b', 1, 3);
  await c('f5b', 'lesson').selectOption('pivot-filtered-total');
  await layout('group', 'none', 'sum-amount', 'Ready');
  await c('f5b', 'apply').click();
  await c('f5b', 'submit').click();
  await expect(c('f5b', 'feedback')).toContainText('Task score: 7 / 7');
  await expect(c('f5b', 'progress')).toContainText('3 / 15');
  await expect(c('f5b', 'history').locator(':scope > li')).toHaveCount(4);
  check(true, 'offline PivotTable grouping, status counts, filtered totals, independent grading and quiz work through controls');
  await returnToPractice('PivotTable lesson');

  // Charts use the rendered SVG, summary table and conclusion controls. Invalid
  // rebuilds must retain the previous report; an empty filter is not zero data.
  await open('Section_6_Charts.html', 'f5c');
  async function chart(type = 'column', category = 'group', measure = 'sum-amount', filter = 'all') {
    for (const [field, value] of Object.entries({ type, category, measure, filter }))
      await c('f5c', field).selectOption(value);
  }
  await c('f5c', 'build').click();
  await expect(c('f5c', 'build-feedback')).toContainText('Choose the chart type');
  await expect(c('f5c', 'type')).toHaveAttribute('aria-invalid', 'true');
  await chart();
  await c('f5c', 'build').click();
  await expect(c('f5c', 'total')).toHaveText('Report total: 9200 JPY');
  await expect(c('f5c', 'chart').locator('rect[data-category]')).toHaveCount(2);
  await expect(c('f5c', 'data').getByRole('row').filter({ hasText: 'Cebu' })).toContainText('5800');
  await c('f5c', 'insight').selectOption('row:0');
  await c('f5c', 'submit').click();
  await expect(c('f5c', 'feedback')).toHaveText('Report score: 7 / 7');
  await c('f5c', 'D2').fill('bad');
  await c('f5c', 'build').click();
  await expect(c('f5c', 'build-feedback')).toContainText('Previous chart retained');
  await expect(c('f5c', 'total')).toHaveText('Report total: 9200 JPY');
  await c('f5c', 'D2').fill('1900');
  await expect(c('f5c', 'source-status')).toContainText('out of date');
  await c('f5c', 'build').click();
  await expect(c('f5c', 'total')).toHaveText('Report total: 9300 JPY');
  await expect(c('f5c', 'insight')).toHaveValue('');
  await c('f5c', 'clear').click();
  await expect(c('f5c', 'report')).toBeHidden();
  await expect(c('f5c', 'D2')).toHaveValue('1900');
  check(true, 'offline charts render source totals and SVG bars, reject invalid rebuilds and rebuild edited values');
  await c('f5c', 'lesson').selectOption('chart-status-counts');
  await chart('bar', 'status', 'count-records');
  await c('f5c', 'build').click();
  await expect(c('f5c', 'total')).toHaveText('Report total: 6 records');
  await expect(c('f5c', 'chart').locator('rect[data-category]')).toHaveCount(3);
  await c('f5c', 'filter').selectOption('Ready');
  await c('f5c', 'build').click();
  await expect(c('f5c', 'build-feedback')).toContainText('For a Status category, use All statuses');
  await expect(c('f5c', 'total')).toHaveText('Report total: 6 records');
  await c('f5c', 'lesson').selectOption('chart-ready-report');
  await chart('bar', 'group', 'sum-amount', 'Ready');
  await c('f5c', 'build').click();
  await expect(c('f5c', 'scope')).toContainText('Ready only');
  await expect(c('f5c', 'total')).toHaveText('Report total: 4200 JPY');
  for (let row = 2; row <= 7; row++) await c('f5c', 'B' + row).selectOption('Pending');
  await c('f5c', 'build').click();
  await expect(c('f5c', 'chart')).toContainText('No records match');
  await c('f5c', 'insight').selectOption('none');
  await c('f5c', 'submit').click();
  await expect(c('f5c', 'feedback')).toHaveText('Report score: 7 / 7');
  await c('f5c', 'independent').click();
  await expect(c('f5c', 'hint')).toBeHidden();
  await chart('bar', 'group', 'sum-amount', 'Ready');
  await c('f5c', 'build').click();
  await c('f5c', 'insight').selectOption('row:1');
  await c('f5c', 'submit').click();
  await expect(c('f5c', 'feedback')).toHaveText('Report score: 8 / 8');
  await expect(c('f5c', 'progress')).toContainText('1 / 15');
  await quiz('f5c', 0, 3);
  check(true, 'offline chart counts, filtered and empty reports, independent conclusions and separate quiz remain functional');
  await returnToPractice('Chart lesson');
};
