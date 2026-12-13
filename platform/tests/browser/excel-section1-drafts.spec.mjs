import {test,expect} from '@playwright/test';
import {buildPersonalOfflineCandidate,servePersonalOfflineCandidate} from '../fixtures/excel-personal-offline-candidate.mjs';
const review=(p,name)=>p.locator('#r4-curriculum-'+name);
const ready=p=>expect(review(p,'status')).toContainText('Local curriculum review ready',{timeout:15000});
const readySave=p=>expect(review(p,'status')).toContainText('Captured worksheet and resume saved');
const count=(p,name,n)=>expect(review(p,'counts')).toContainText(name+': '+n+' ·');
async function cold(page,url){await page.goto('about:blank');const response=await page.goto(url);expect(response?.ok()).toBe(true);expect(response?.fromServiceWorker()).toBe(true);await ready(page);}
async function savedState(page,tamper=false){
  return page.evaluate(async tamper=>{
    const {openLearningRecords}=await import('/platform/learning-records/companion-store.mjs'),
      {openReviewInstallation}=await import('/platform/learning-records/personal-review-files.mjs'),
      {checkpointToken}=await import('/platform/learning-records/personal-checkpoints.mjs');
    const scope=await openReviewInstallation(),journal=await openLearningRecords({scope,signal:new AbortController().signal,assertActive:()=>true});
    try{
      const resume=await journal.readStudyCheckpoint('resume'),s=resume.checkpoint.selection,
        row=await journal.readStudyCheckpoint(JSON.stringify(['draft',s.lesson,s.scenario,s.mode]));
      if(tamper){const checkpoint=structuredClone(row.checkpoint);checkpoint.state.worksheet.formula='=SUM(B2:B4)';checkpoint.state.worksheet.cells.B5.value='999999';
        await journal.saveStudyCheckpoints([{checkpoint,expected:checkpointToken(row),writeId:crypto.randomUUID(),savedAt:new Date().toISOString()}]);}
      const events=await journal.readVerifiedPage();return {state:row.checkpoint.state,records:events.rows.map(x=>x.sealed.record)};
    }finally{journal.close();}
  },tamper);
}
async function resume(page){await review(page,'confirm-load').check();await review(page,'resume').click();await expect(review(page,'status')).toContainText('Saved worksheet loaded explicitly');}
test('R4-2K Section 1 cold-offline resume preserves unfinished guide, clipboard and assessment identity; malformed results leave current editor intact',async({page,context})=>{
  test.setTimeout(180000);
  const build=await buildPersonalOfflineCandidate({curriculumWide:true}),host=await servePersonalOfflineCandidate(build),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  try{
    host.select('candidate');await page.goto(host.root+'index.html');
    const panel=page.locator('#excel-offline');await expect(panel).toHaveAttribute('data-state','available',{timeout:45000});
    await page.locator('#excel-offline-download').click();await expect(panel).toHaveAttribute('data-state','ready',{timeout:45000});
    await page.locator('#excel-offline-reload').click();await expect(panel).toHaveAttribute('data-state','ready',{timeout:45000});
    const cdp=await context.newCDPSession(page);await cdp.send('Network.enable');await cdp.send('Network.clearBrowserCache');await cdp.detach();
    await context.setOffline(true);await host.stop();
    const url=host.root+'Section_1_Study.html?r4-review=1';await cold(page,url);
    await page.getByRole('tab',{name:'Practice',exact:true}).click();
    await page.locator('#scenario-picker').selectOption('jp-ph-trade');await page.locator('#scenario-apply').click();
    await page.locator('[data-guided-picker]').selectOption('format-header');await page.locator('[data-guided-start]').click();
    await page.locator('[data-cell="A1"]').click();await page.locator('[data-excel-tab="Home"]').click();
    await page.locator('[data-excel-tool="Bold"]').click();await page.locator('[data-excel-tool="Copy"]').click();
    await page.locator('[data-excel-value]').fill('unfinished heading ');
    await expect(page.locator('[data-guided-count]')).toContainText('3 / 4');
    await review(page,'save-draft').click();await readySave(page);
    const guide=await savedState(page);expect(guide.state.guide.actions).toHaveLength(3);expect(guide.records).toHaveLength(0);
    await cold(page,url);await resume(page);
    await expect(page.locator('[data-guided-count]')).toContainText('3 / 4');
    await expect(page.locator('[data-cell="A1"]')).toHaveClass(/excel-bold/);
    await expect(page.locator('[data-excel-value]')).toHaveValue('unfinished heading ');
    await count(page,'Guide completions',0);await count(page,'Independent attempts',0);
    await page.locator('[data-excel-tool="Fill Color"]').click();
    await expect(review(page,'status')).toContainText('Saved on this device');await count(page,'Guide completions',1);
    await review(page,'save-draft').click();await readySave(page);
    await cold(page,url);await resume(page);await count(page,'Guide completions',1);
    await expect(page.locator('[data-guided-count]')).toContainText('4 / 4');
    await page.locator('[data-assessment-picker]').selectOption('stock-copy');await page.locator('[data-assessment-start]').click();
    // A table-cell centre can land on the number input's native spin button.
    // Focus uses the released selection handler without changing the quantity.
    await expect(page.locator('#b2')).toHaveValue('6');await page.locator('#b2').focus();
    await expect(page.locator('[data-excel-name]')).toHaveText('B2');await expect(page.locator('#b2')).toHaveValue('6');
    await page.locator('[data-excel-tool="Copy"]').click();await expect(page.locator('#b2')).toHaveValue('6');
    await page.locator('#b3').focus();await expect(page.locator('[data-excel-name]')).toHaveText('B3');await page.locator('#b3').fill('');
    await page.locator('[data-excel-value]').fill('unapplied edit');await page.locator('#formula').evaluate(el=>{el.value='=SUM(';el.dispatchEvent(new Event('input',{bubbles:true}));});
    await page.getByRole('tab',{name:'Quiz',exact:true}).click();await page.locator('#quiz input[name="q1"][value="b"]').check();
    await review(page,'save-draft').click();await readySave(page);
    const assessment=await savedState(page);expect(assessment.state.assessment.attempt).not.toBeNull();expect(assessment.state.worksheet.clipboard.value).toBe('6');
    await cold(page,url);await resume(page);await count(page,'Independent attempts',0);
    await expect(page.locator('#quiz input[name="q1"][value="b"]')).toBeChecked();
    await page.getByRole('tab',{name:'Practice',exact:true}).click();
    await expect(page.locator('#excel-preview')).toHaveClass(/excel-assessment-active/);
    await expect(page.locator('#b3')).toHaveValue('');await expect(page.locator('[data-excel-value]')).toHaveValue('unapplied edit');
    await page.locator('[data-excel-tool="Paste"]').click();await expect(page.locator('#b3')).toHaveValue('6');
    await page.locator('[data-cell="B5"]').click();await page.locator('#formula').fill('=SUM(B2:B4)');await page.locator('#practice button[type="submit"]').click();
    await expect(page.locator('#b5')).toHaveText('21');await page.locator('[data-assessment-submit]').click();
    await expect(review(page,'status')).toContainText('Saved on this device');await count(page,'Independent attempts',1);
    const submitted=await savedState(page),record=submitted.records.find(r=>r.source_type==='native-section1-assessment');
    expect(record.payload.original.attempt_id).toBe(assessment.state.assessment.attempt.attemptId);
    expect(record.payload.original.started_at).toBe(assessment.state.assessment.attempt.startedAt);
    for(let reload=0;reload<2;reload++){
      await cold(page,url);await resume(page);await page.getByRole('tab',{name:'Practice',exact:true}).click();
      await expect(page.locator('#excel-preview')).not.toHaveClass(/excel-assessment-active/);
      await expect(page.locator('[data-assessment-submit]')).toBeHidden();await expect(page.locator('[data-assessment-start]')).toBeVisible();
      await expect(page.locator('#b3')).toHaveValue('');await expect(page.locator('#formula')).toHaveValue('=SUM(');
      await count(page,'Independent attempts',1);await count(page,'Guide completions',1);
      await expect(review(page,'counts')).toContainText('Unsupported: 0 · Collided variants: 0');
    }
    await page.locator('#b3').pressSequentially('-');
    expect(await page.locator('#b3').evaluate(el=>el.validity.badInput)).toBe(true);
    await review(page,'save-draft').click();await expect(review(page,'status')).toContainText('Complete or clear unfinished numeric input');
    expect(await page.locator('#b3').evaluate(el=>el.validity.badInput)).toBe(true);
    await page.locator('#b3').fill('');
    await savedState(page,true);await page.locator('#b3').fill('55');await page.locator('[data-cell="B5"]').click();await page.locator('#formula').fill('=SUM(');
    await review(page,'confirm-load').check();await review(page,'resume').click();
    await expect(review(page,'status')).toContainText('Saved SUM result cannot be reproduced');
    await expect(page.locator('#b3')).toHaveValue('55');await expect(page.locator('#formula')).toHaveValue('=SUM(');
    await expect(page.locator('#excel-preview')).not.toHaveClass(/excel-assessment-active/);
    await count(page,'Independent attempts',1);await count(page,'Guide completions',1);expect(errors).toEqual([]);
  }finally{await host.stop();await context.setOffline(false);}
});
