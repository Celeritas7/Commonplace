/* F6A: actual lesson controls and sample download after a cold offline reopen.
 * Called by offline-learning.cjs only after its source server has stopped. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {createRequire} = require('node:module');
const {expect} = createRequire(path.resolve(__dirname, '../../../platform/package.json'))('@playwright/test');

module.exports = async function imports({page, root, navigate, check, onlineOnly=false}) {
  const c = name => page.locator('#f6a-' + name);
  const tab = name => page.getByRole('tab', {name, exact:true}).click();
  async function submit(score) {
    await c('submit').click();
    await expect(c('feedback')).toContainText(score + ' / 4');
  }
  await navigate('Section_7_Study.html#f6a-practice-view');
  await expect(c('scenario')).toHaveValue('jp-ph-trade');
  await expect(c('scenario').locator('option')).toHaveCount(5);
  await c('preview').click();
  await expect(c('row-count')).toHaveText('6');
  await expect(c('column-count')).toHaveText('4');
  assert.deepEqual(await c('preview-table').locator('tbody tr').first().locator('td').allTextContents(),
    ['00201', 'Used office chairs, fictional sample', 'Manila', '1800.00']);
  await submit(4);
  await expect(c('progress')).toContainText('0 / 5');
  check(true, 'offline F6A guided preview preserves six records, quoted text and leading-zero codes');

  const original = await c('source').inputValue();
  await c('source').fill(original.replace('1800.00', '1801.00'));
  await expect(c('freshness')).toContainText('out of date');
  await submit(2);
  await c('preview').click();
  await submit(3);
  const lastPreview = await c('preview-table').innerText();
  await c('source').fill('Code,Description\n00201,"unfinished');
  await c('preview').click();
  await expect(c('preview-status')).toContainText('unclosed quoted field');
  assert.equal(await c('preview-table').innerText(), lastPreview);
  await c('reset').click();
  await expect(c('source')).toHaveValue(original);
  await expect(c('history').locator(':scope > li')).toHaveCount(3);
  check(true, 'offline F6A rejects stale or changed sample records and retains the last preview after invalid input');

  await c('independent').click();
  await expect(c('hint')).toBeHidden();
  await c('delimiter').selectOption(';');
  await c('headers').check();
  await c('preview').click();
  assert.deepEqual(await c('preview-table').locator('tbody tr').first().locator('td').allTextContents(),
    ['01201', 'Used office chairs; fictional sample', 'Cebu', '1600.00']);
  await submit(4);
  await expect(c('progress')).toContainText('1 / 5');
  await c('headers').uncheck();
  await expect(c('freshness')).toContainText('out of date');
  await c('preview').click();
  await expect(c('row-count')).toHaveText('7');
  await expect(c('preview-table').locator('thead th')).toHaveText(['Row', 'Column1', 'Column2', 'Column3', 'Column4']);
  assert.deepEqual(await c('preview-table').locator('tbody tr').first().locator('td').allTextContents(),
    ['Code', 'Description', 'Group', 'Amount']);
  await submit(2);
  await tab('Quiz');
  await c('choices').locator('input').nth(1).check();
  await c('check-quiz').click();
  await expect(c('quiz-feedback')).toContainText('Correct');
  await tab('Practice');
  await expect(c('history').locator(':scope > li')).toHaveCount(5);
  check(true, 'offline F6A independent settings, headerless preview and concept quiz keep separate results');

  const ownText = 'Code\tDescription\tAmount\n00007\t"Own, private data"\t0.00\n';
  await c('file').setInputFiles({name:'offline-example.tsv', mimeType:'text/tab-separated-values', buffer:Buffer.from(ownText)});
  await expect(c('source')).toHaveValue(ownText);
  await c('delimiter').selectOption('\t');
  await c('headers').check();
  await c('preview').click();
  await expect(c('row-count')).toHaveText('1');
  assert.deepEqual(await c('preview-table').locator('tbody tr').first().locator('td').allTextContents(),
    ['00007', 'Own, private data', '0.00']);
  await expect(c('submit')).toBeDisabled();
  await expect(c('history').locator(':scope > li')).toHaveCount(5);
  check(true, 'offline F6A reads a local UTF-8 file without a server and keeps exploration separate from sample assessment');

  await tab('Files');
  const pending = page.waitForEvent('download');
  await c('download-sample').click();
  const download = await pending;
  assert.equal(download.suggestedFilename(), 'Commonplace-Excel-jp-ph-trade-v1-F6A-independent.csv');
  const bytes = await fs.readFile(await download.path()), source = bytes.toString('utf8');
  assert.ok(source.startsWith('Code;Description;Group;Amount\r\n01201;"Used office chairs; fictional sample";Cebu;1600.00\r\n'));
  assert.equal(source.split('\r\n').filter(Boolean).length, 7);
  assert.ok(!source.includes('private data'));
  assert.ok(bytes.byteLength > 0 && bytes.byteLength < 65536);
  check(true, 'offline F6A real CSV download contains the canonical fictional sample after a user-file preview');

  await page.getByRole('link', {name:'Return to Practice', exact:true}).click();
  await expect(page).toHaveURL(new URL('index.html#practice', root).href);
  // The launcher tab is selected before its deferred offline scripts finish.
  // Settle the real document before the next test navigates away; never ignore failed requests.
  await page.waitForLoadState('load');
  if (!onlineOnly) await page.waitForFunction(() => typeof window.ExcelOffline?.status === 'function' && document.getElementById('excel-offline')?.dataset.state === 'ready');
  await expect(page.getByRole('tab', {name:'Practice', exact:true})).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('link', {name:'Open import practice', exact:true}).click();
  // The empty history and 0/5 progress also exist in the initial HTML. Wait for
  // the new document's scripts before the parent suite starts its next navigation.
  await expect(page).toHaveURL(new URL('Section_7_Study.html#f6a-practice-view', root).href);
  await page.waitForLoadState('load');
  await expect(page.locator('#f6a-workspace-modes').getByRole('tab', {name:'Practice', exact:true})).toHaveAttribute('aria-selected', 'true');
  await expect(c('history').locator(':scope > li')).toHaveCount(0);
  await expect(c('progress')).toContainText('0 / 5');
  check(true, 'offline F6A returns through the real launcher and a new lesson document starts a new session');
};
