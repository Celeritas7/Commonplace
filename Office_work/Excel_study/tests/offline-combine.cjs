/* F6C: source capture, append/merge controls and actual CSV files with no server. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {createRequire} = require('node:module');
const {expect} = createRequire(path.resolve(__dirname, '../../../platform/package.json'))('@playwright/test');

module.exports = async function combine({page, root, navigate, check, onlineOnly=false}) {
  const c = name => page.locator('#f6c-' + name);
  const tab = name => page.getByRole('tab', {name, exact:true}).click();
  const cells = (table, row) => c(table).locator('tbody tr').nth(row).locator('td');
  async function capture() { await c('left-import').click(); await c('right-import').click(); }
  async function configure(join) {
    await c('operation').selectOption(join ? 'merge' : 'append');
    if (!join) { await c('append-order').selectOption('left-first'); return; }
    await c('join').selectOption(join); await c('left-key').selectOption('Code'); await c('right-key').selectOption('ReferenceCode');
    for (const name of ['Category', 'Location']) await c('expand-columns').locator('[data-column="' + name + '"]').check();
  }
  async function submit(score) {
    await c('submit').click(); await expect(c('feedback')).toContainText(score + ' / 4');
  }
  await navigate('Section_7_Combine.html#f6c-practice-view');
  await expect(c('lesson').locator('option')).toHaveCount(3); await expect(c('scenario').locator('option')).toHaveCount(5);
  await capture(); await configure(); await c('combine').click(); await submit(4);
  await expect(c('row-count')).toHaveText('6'); await expect(c('column-count')).toHaveText('5');
  assert.deepEqual((await c('result-table').locator('thead th').allTextContents()).slice(1), ['Code', 'Description', 'Units', 'Amount', 'Note']);
  assert.deepEqual(await cells('result-table', 3).allTextContents(), await cells('result-table', 4).allTextContents());
  await expect(c('result-table').locator('td').filter({hasText:/^blank \(null\)$/})).toHaveCount(6);
  await expect(c('result-table')).toContainText('empty text');
  await expect(cells('result-table', 0).first()).toHaveText(/^0\d+$/);
  check(true, 'offline F6C append aligns reordered headers, preserves duplicate rows and distinguishes missing from empty text');

  const left = await c('left-source').inputValue(), key = await cells('left-table', 0).first().textContent();
  const result = await c('result-table').innerText(), rightTable = await c('right-table').innerText();
  await c('left-source').fill(left.replace(key, '09991'));
  await c('combine').click(); await expect(c('combine-status')).toContainText(/import.*left|left.*import/i);
  assert.equal(await c('result-table').innerText(), result); await submit(2);
  await c('left-import').click(); await c('combine').click(); await submit(3);
  const changed = await c('result-table').innerText();
  await c('right-source').fill('Code,Description\n00001,"unfinished'); await c('right-import').click();
  await expect(c('right-status')).toContainText(/unclosed|quote/i);
  assert.equal(await c('right-table').innerText(), rightTable); assert.equal(await c('result-table').innerText(), changed);
  check(true, 'offline F6C blocks stale sources and retains successful source/result previews after invalid input');

  await c('lesson').selectOption('merge-left-outer'); await c('load-example').click();
  await capture(); await configure('left'); await c('combine').click(); await submit(4);
  await expect(c('row-count')).toHaveText('8'); await expect(c('column-count')).toHaveText('6');
  await expect(c('result-table').locator('tbody th')).toHaveText([
    'L2 · R2', 'L2 · R4', 'L3 · R3', 'L4 · R5', 'L5 · no match', 'L6 · R2', 'L6 · R4', 'L7 · no match',
  ]);
  for (const [metric, value] of Object.entries({matchedLeftRows:4, unmatchedLeftRows:2, unmatchedRightRows:1, multipleMatchLeftRows:2, matchedPairs:6}))
    await expect(c('diagnostics').locator('[data-metric="' + metric + '"]')).toHaveText(String(value));
  const merged = await c('result-table').innerText();
  await c('left-source').fill('Code,Description,Units,Amount\n' + Array.from({length:20}, (_, i) => `00001,Left ${i},1,2.00`).join('\n'));
  await c('right-source').fill('ReferenceCode,Category,Location\n' + Array.from({length:11}, (_, i) => `00001,Group,Room ${i}`).join('\n'));
  await capture(); await c('combine').click(); await expect(c('combine-status')).toContainText(/200.*row|row.*200/i);
  assert.equal(await c('result-table').innerText(), merged);
  check(true, 'offline F6C expands all merge matches, traces unmatched rows and rejects an oversized join atomically');

  await c('lesson').selectOption('merge-inner-matches'); await c('load-example').click(); await c('independent').click();
  await capture(); await configure('inner'); await c('combine').click(); await submit(4);
  await expect(c('row-count')).toHaveText('6'); await expect(c('progress')).toContainText('1 / 5');
  const originals = {left:await c('left-source').inputValue(), right:await c('right-source').inputValue()};
  await tab('Quiz'); await c('choices').locator('input').first().check(); await c('check-quiz').click();
  await expect(c('quiz-feedback')).not.toBeEmpty(); await tab('Practice');
  await expect(c('history').locator(':scope > li')).toHaveCount(5);
  check(true, 'offline F6C inner merge keeps all matching pairs and separates independent progress from the quiz');

  await c('left-source').fill('Code;Description;Units;Amount\n00007;Private left draft;1;2.00');
  await c('right-source').fill('ReferenceCode;Category;Location\n00007;Private right draft;Here');
  await capture(); await c('combine').click(); await submit(3); await tab('Files');
  for (const side of ['left', 'right']) {
    const pending = page.waitForEvent('download'); await c('download-' + side).click();
    const download = await pending;
    assert.equal(download.suggestedFilename(), `Commonplace-Excel-jp-ph-trade-v1-F6C-merge-inner-matches-independent-${side}.csv`);
    const source = (await fs.readFile(await download.path())).toString('utf8');
    assert.ok(source.includes('\r\n')); assert.equal(source.replace(/\r\n/g, '\n'), originals[side]);
    assert.ok(!source.includes('Private'));
  }
  check(true, 'offline F6C downloads both canonical fictional CSV sources after combining user-edited drafts');

  await page.getByRole('link', {name:'Return to Practice', exact:true}).click();
  await expect(page).toHaveURL(new URL('index.html#practice', root).href);
  // The launcher tab is selected before its deferred offline scripts finish.
  // Settle the real document before the next test navigates away; never ignore failed requests.
  await page.waitForLoadState('load');
  if (!onlineOnly) await page.waitForFunction(() => typeof window.ExcelOffline?.status === 'function' && document.getElementById('excel-offline')?.dataset.state === 'ready');
  await expect(page.getByRole('tab', {name:'Practice', exact:true})).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('link', {name:'Open merge and append practice', exact:true}).click();
  await expect(page).toHaveURL(new URL('Section_7_Combine.html#f6c-practice-view', root).href);
  await page.waitForLoadState('load');
  await expect(page.locator('#f6c-workspace-modes').getByRole('tab', {name:'Practice', exact:true})).toHaveAttribute('aria-selected', 'true');
  await expect(c('history').locator(':scope > li')).toHaveCount(0); await expect(c('progress')).toContainText('0 / 5');
  check(true, 'offline F6C returns through the real launcher and a new document starts a new session');
};
