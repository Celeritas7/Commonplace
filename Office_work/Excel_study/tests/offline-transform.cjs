/* F6B: real transformation controls and CSV download after the server stops. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {createRequire} = require('node:module');
const {expect} = createRequire(path.resolve(__dirname, '../../../platform/package.json'))('@playwright/test');

module.exports = async function transforms({page, root, navigate, check, onlineOnly=false}) {
  const c = name => page.locator('#f6b-' + name);
  const tab = name => page.getByRole('tab', {name, exact:true}).click();
  const column = (name, kind) => c('column-controls').locator('[data-column="' + name + '"] [data-transform="' + kind + '"]');
  const lessons = ['clean-imported-text', 'convert-imported-types', 'shape-imported-table'];
  const columns = ['Code', 'Description', 'Group', 'Units', 'Amount'];
  async function configure(lesson) {
    for (const name of columns) {
      await column(name, 'trim').setChecked(['Description', 'Group'].includes(name));
      await column(name, 'type').selectOption(lesson === lessons[0] ? 'text' : name === 'Units' ? 'whole' : name === 'Amount' ? 'decimal' : 'text');
      await column(name, 'keep').setChecked(lesson !== lessons[2] || ['Code', 'Description', 'Amount'].includes(name));
    }
    await c('remove-blank').check();
    if (lesson === lessons[2]) {
      await c('filter-column').selectOption('Group');
      await c('filter-value').fill((await c('source-table').locator('tbody tr').first().locator('td').nth(2).textContent()).trim());
    } else await c('filter-column').selectOption('');
  }
  async function submit(score) {
    await c('submit').click();
    await expect(c('feedback')).toContainText(score + ' / 5');
  }
  await navigate('Section_7_Transform.html#f6b-practice-view');
  await expect(c('scenario')).toHaveValue('jp-ph-trade');
  await expect(c('lesson').locator('option')).toHaveCount(3);
  await expect(c('scenario').locator('option')).toHaveCount(5);
  await c('import').click();
  await expect(c('source-row-count')).toHaveText('7');
  await configure(lessons[0]); await c('apply').click(); await submit(5);
  await expect(c('row-count')).toHaveText('6');
  await expect(c('column-count')).toHaveText('5');
  await expect(c('result-table').locator('tbody tr').first().locator('td').first()).toHaveText('00201');
  await expect(c('result-table').locator('tbody th')).toHaveText(['2', '3', '5', '6', '7', '8']);
  check(true, 'offline F6B cleans text and removes only the wholly blank row with original row trace');

  const result = await c('result-table').innerText();
  const original = await c('source').inputValue();
  await c('source').fill(original.replace('1800.50', '1801.50'));
  await c('apply').click();
  await expect(c('transform-status')).toContainText(/import.*(current|again)|current.*import/i);
  assert.equal(await c('result-table').innerText(), result);
  await submit(3);
  await c('import').click(); await c('apply').click(); await submit(4);
  const changed = await c('result-table').innerText();
  await c('source').fill('Code,Description\n00201,"unfinished');
  await c('import').click();
  await expect(c('import-status')).toContainText(/unclosed|quote/i);
  assert.equal(await c('result-table').innerText(), changed);
  check(true, 'offline F6B rejects stale or malformed source while preserving the last successful result');

  await c('lesson').selectOption(lessons[1]); await c('load-example').click();
  await c('import').click(); await configure(lessons[1]); await c('apply').click(); await submit(5);
  await expect(c('result-table').locator('thead')).toContainText('Amount · Decimal number');
  await expect(c('result-table')).toContainText('blank (null)');
  await expect(c('result-table').locator('tbody td').filter({hasText:/^0$/})).toHaveCount(2);
  const typed = await c('result-table').innerText();
  await c('source').fill((await c('source').inputValue()).replace('1800.50', 'JPY1800'));
  await c('import').click();
  await c('filter-column').selectOption('Group'); await c('filter-value').fill('no matching rows');
  await column('Amount', 'keep').uncheck(); await c('apply').click();
  await expect(c('transform-status')).toContainText(/Source row 2, column Amount/);
  assert.equal(await c('result-table').innerText(), typed);
  check(true, 'offline F6B keeps null distinct from zero and surfaces conversion errors before filtering or removing columns');

  await c('lesson').selectOption(lessons[2]); await c('load-example').click();
  await c('independent').click(); await c('import').click(); await configure(lessons[2]);
  await c('apply').click(); await submit(5);
  await expect(c('row-count')).toHaveText('3');
  await expect(c('column-count')).toHaveText('3');
  await expect(c('progress')).toContainText('1 / 5');
  const source = await c('source').inputValue();
  await tab('Quiz'); await c('choices').locator('input').first().check(); await c('check-quiz').click();
  await expect(c('quiz-feedback')).not.toBeEmpty();
  await tab('Practice'); await expect(c('history').locator(':scope > li')).toHaveCount(5);
  check(true, 'offline F6B shapes the independent sample and keeps quiz results separate from practice progress');

  await c('source').fill('Code;Description;Group;Units;Amount\n00007;Private local draft;Cebu;1;2.00');
  await c('import').click(); await c('apply').click(); await submit(4);
  await tab('Files');
  const pending = page.waitForEvent('download'); await c('download-sample').click();
  const download = await pending;
  assert.equal(download.suggestedFilename(), 'Commonplace-Excel-jp-ph-trade-v1-F6B-shape-imported-table-independent.csv');
  const csv = (await fs.readFile(await download.path())).toString('utf8');
  assert.ok(csv.includes('\r\n'));
  assert.equal(csv.replace(/\r\n/g, '\n'), source);
  check(true, 'offline F6B downloads the canonical fictional CSV after an own-source transformation');

  await page.getByRole('link', {name:'Return to Practice', exact:true}).click();
  await expect(page).toHaveURL(new URL('index.html#practice', root).href);
  // The launcher tab is selected before its deferred offline scripts finish.
  // Settle the real document before the next test navigates away; never ignore failed requests.
  await page.waitForLoadState('load');
  if (!onlineOnly) await page.waitForFunction(() => typeof window.ExcelOffline?.status === 'function' && document.getElementById('excel-offline')?.dataset.state === 'ready');
  await expect(page.getByRole('tab', {name:'Practice', exact:true})).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('link', {name:'Open cleaning and transformation practice', exact:true}).click();
  await expect(page).toHaveURL(new URL('Section_7_Transform.html#f6b-practice-view', root).href);
  await page.waitForLoadState('load');
  await expect(page.locator('#f6b-workspace-modes').getByRole('tab', {name:'Practice', exact:true})).toHaveAttribute('aria-selected', 'true');
  await expect(c('history').locator(':scope > li')).toHaveCount(0);
  await expect(c('progress')).toContainText('0 / 5');
  check(true, 'offline F6B returns through the launcher and a new document starts a new session');
};
