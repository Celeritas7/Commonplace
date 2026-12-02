/* F6D: exercise actual learner controls after a verified cold offline reopen. */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
module.exports=async ({page,navigate,check})=>{
  await navigate('Section_7_Refresh.html#f6d-practice-view');
  const c=id=>page.locator('#f6d-'+id);
  await c('create').click();
  assert.match(await c('counts').innerText(),/Original: 3 rows/);
  await c('updated-source').click();
  assert.match(await c('freshness').innerText(),/out of date/);
  await c('refresh').click();
  assert.match(await c('counts').innerText(),/last successful: 4 rows/);
  const last=await c('last-result').innerText();
  check(true,'offline F6D creates a query and refreshes with the same instructions');
  for(const [key,pattern] of [['missing',/Missing columns: Amount/],['invalid',/column Amount/]]){
    await c(key+'-source').click();await c('refresh').click();
    assert.match(await c('error').innerText(),pattern);
    assert.equal(await c('last-result').innerText(),last);
    assert.match(await c('freshness').innerText(),/out of date/);
    await c('updated-source').click();await c('refresh').click();
    assert.match(await c('freshness').innerText(),/Result is current/);
  }
  await c('comparison').selectOption('1');await c('submit').click();
  assert.match(await c('feedback').innerText(),/6\/6/);
  check(true,'offline F6D preserves successful results through missing-column and number errors and grades recovered practice');
  await page.getByRole('tab',{name:'Quiz',exact:true}).click();
  for(let i=0;i<3;i++)await page.locator('[name="f6d-question-'+i+'"][value="'+i+'"]').check();
  await c('quiz-check').click();assert.match(await c('quiz-feedback').innerText(),/3\/3/);
  await page.getByRole('tab',{name:'Practice',exact:true}).click();assert.match(await c('feedback').innerText(),/6\/6/);
  check(true,'offline F6D concept quiz and practical assessment remain separate');
  const expected=await c('source').inputValue();await c('source').fill('edited source should not appear in sample');
  await page.getByRole('tab',{name:'Files',exact:true}).click();
  const downloadPromise=page.waitForEvent('download');await c('file-updated').click();
  const download=await downloadPromise;
  assert.equal(download.suggestedFilename(),'Commonplace-Excel-general-office-v1-F6D-guided-updated.csv');
  assert.equal(await fs.readFile(await download.path(),'utf8'),expected);
  check(true,'offline F6D downloads canonical revised source, not user-edited or generated output');
};
