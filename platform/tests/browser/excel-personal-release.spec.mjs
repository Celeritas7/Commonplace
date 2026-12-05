import {test,expect} from '@playwright/test';
import {createHash} from 'node:crypto';
import {posix} from 'node:path';
import {buildPersonalStudyRelease} from '../../excel-release/build.mjs';
import {servePersonalStudyRelease} from '../fixtures/excel-personal-release-server.mjs';

const APP='/Office_work/Excel_study/';
const tab=(p,name)=>p.getByRole('tab',{name,exact:true});
const controls=(p,family,name)=>p.locator('#'+(family==='f1'||family==='f2'?'r4-review-':'r4-curriculum-')+name);
const ready=(p,family)=>expect(controls(p,family,'status')).toContainText('Study records ready on this device.',{timeout:15000});
const offlineReady=p=>expect(p.locator('#excel-offline')).toHaveAttribute('data-state','ready',{timeout:45000});
async function complete(page){
  return page.evaluate(async()=>{
    const response=await (await caches.open('cp-excel-study-offline-v1')).match(new URL('__offline/complete.json',location.href));
    return response?(await response.json()).revision:null;
  });
}
async function cold(page,url){
  await page.goto('about:blank');
  const response=await page.goto(url);
  expect(response?.ok()).toBe(true);expect(response?.fromServiceWorker()).toBe(true);
}
async function clearHttpCache(page,context){
  const cdp=await context.newCDPSession(page);
  await cdp.send('Network.enable');await cdp.send('Network.clearBrowserCache');await cdp.detach();
}
async function saveDraft(page,family){
  await controls(page,family,'save-draft').click();
  await expect(controls(page,family,'status')).toContainText(/worksheet and resume saved/i);
}
async function resume(page,family){
  await controls(page,family,'confirm-load').check();await controls(page,family,'resume').click();
  await expect(controls(page,family,'status')).toContainText('Saved worksheet loaded explicitly');
}
async function history(page){
  return page.evaluate(async()=>{
    const {openPersonalInstallation}=await import('/platform/learning-records/personal-device-runtime.mjs');
    const {openLearningRecords}=await import('/platform/learning-records/companion-store.mjs');
    const scope=await openPersonalInstallation(),journal=await openLearningRecords({scope,signal:new AbortController().signal,assertActive:()=>true});
    try{
      const page=await journal.readVerifiedPage(),resume=await journal.readStudyCheckpoint('resume');
      return {scope,events:page.rows.map(row=>({id:row.sealed.record.event_id,digest:row.sealed.digest})),resume};
    }finally{journal.close();}
  });
}
function withoutAsset(manifest,path){
  const files=manifest.files.filter(file=>posix.resolve(APP,file.url)!==path);
  expect(files).toHaveLength(manifest.files.length-1);
  return {version:manifest.version,revision:createHash('sha256').update(JSON.stringify(files)).digest('hex'),
    bytes:files.reduce((n,file)=>n+file.bytes,0),files};
}

test('R4-2L actual v6 worker waits for open lessons, then upgrades atomically and retains personal work across offline rollback',async({page,context})=>{
  test.setTimeout(180000);
  context.setDefaultTimeout(15000);
  const build=await buildPersonalStudyRelease(),host=await servePersonalStudyRelease(build),errors=[];
  let current=page;
  context.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
  page.on('pageerror',e=>errors.push(e.message));
  try{
    const home=host.root+'index.html',lesson=host.root+'Section_2_Study.html';
    await current.goto(home);
    await expect(current.locator('#excel-offline')).toHaveAttribute('data-state','available',{timeout:45000});
    await current.evaluate(async()=>{
      localStorage.setItem('commonplace_excel_preview_v1','{"read":["cells"],"open":[],"tasks":[]}');
      await (await caches.open('r4-unrelated')).put(new URL('r4-sentinel',location.href),new Response('keep'));
    });
    await current.locator('#excel-offline-download').click();await offlineReady(current);
    await current.locator('#excel-offline-reload').click();await offlineReady(current);
    expect(await complete(current)).toBe(build.legacy.manifest.revision);
    expect(host.requests.some(r=>r.path===APP+'sw.js'&&r.worker==='legacy')).toBe(true);
    const old=await context.newPage();await old.goto(lesson);
    await expect(old.locator('#r4-released-review')).toHaveCount(0);

    host.select('candidate');
    const newWorkerPromise=context.waitForEvent('serviceworker');
    await current.evaluate(async()=>{await (await navigator.serviceWorker.getRegistration()).update();});
    const newWorker=await newWorkerPromise;
    await expect.poll(()=>current.evaluate(async()=>(await navigator.serviceWorker.getRegistration()).waiting?.state)).toBe('installed');
    // The released worker is still controlling both lessons and cannot admit v7.
    const oldRefusal=await current.evaluate(()=>ExcelOffline.status().then(()=>null,e=>e.message));
    expect(oldRefusal).toContain('download list is invalid');
    expect(await complete(current)).toBe(build.legacy.manifest.revision);
    await tab(old,'Practice').click();await expect(old.locator('#f1-formula')).toBeVisible();
    await Promise.all(context.pages().map(p=>p.close()));
    await expect.poll(()=>newWorker.evaluate(()=>self.registration.waiting===null&&self.registration.active?.state==='activated'),{timeout:15000}).toBe(true);

    current=await context.newPage();await current.goto(home);
    await expect(current.locator('#excel-offline')).toHaveAttribute('data-state','update',{timeout:45000});
    const pinned=await context.newPage();await pinned.goto(lesson);
    await expect(pinned.locator('#r4-released-review')).toHaveCount(0);
    const dependency=build.extra.find(path=>path.endsWith('.mjs'));
    expect(dependency).toBeTruthy();
    host.overrideManifest(withoutAsset(build.candidate.manifest,dependency));
    const incomplete=await current.evaluate(()=>ExcelOffline.status().then(()=>null,e=>e.message));
    expect(incomplete).toContain('Incomplete or unreviewed persistent study release');
    expect(await complete(current)).toBe(build.legacy.manifest.revision);
    host.overrideManifest(null);
    host.overrideAsset(dependency,null);
    const interrupted=await current.evaluate(()=>ExcelOffline.download().then(()=>null,e=>e.message));
    expect(interrupted).toContain('Download paused at');
    expect(await complete(current)).toBe(build.legacy.manifest.revision);
    host.clearAssetOverride(dependency);
    await current.locator('#excel-offline-check').click();
    await expect(current.locator('#excel-offline')).toHaveAttribute('data-state','update',{timeout:45000});
    await current.locator('#excel-offline-download').click();await offlineReady(current);
    expect(await complete(current)).toBe(build.candidate.manifest.revision);
    const oldHash=await pinned.evaluate(async()=>{
      const bytes=await (await fetch('excel-formula-page.js')).arrayBuffer();
      return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
    });
    expect(oldHash).toBe(build.legacy.manifest.files.find(file=>file.url==='excel-formula-page.js').sha256);
    await pinned.close();

    await clearHttpCache(current,context);await context.setOffline(true);await host.stop();
    await cold(current,lesson);await ready(current,'f1');
    expect(new URL(current.url()).search).toBe('');
    expect(await current.evaluate(()=>navigator.onLine)).toBe(false);
    expect(await current.evaluate(()=>fetch('/__uncached_release_probe').then(()=>false,()=>true))).toBe(true);
    await tab(current,'Practice').click();await current.locator('#f1-independent').click();await current.locator('#f1-formula').fill('=SUM(B2:B4)');
    await current.locator('#f1-submit').click();
    await expect(controls(current,'f1','progress')).toContainText('Independent attempts: 1');
    await saveDraft(current,'f1');
    const before=await history(current);expect(before.events).toHaveLength(1);

    // Rollback selects retained v6 bytes under the compatible worker, with no
    // deletion, worker downgrade or learning-record migration.
    host.select('legacy');host.useWorker('candidate');await host.start();await context.setOffline(false);
    await current.goto(home);await offlineReady(current);
    expect(await complete(current)).toBe(build.legacy.manifest.revision);
    await clearHttpCache(current,context);await context.setOffline(true);await host.stop();
    await cold(current,lesson);await expect(current.locator('#r4-released-review')).toHaveCount(0);
    expect(await current.evaluate(async()=>localStorage.getItem('commonplace_excel_preview_v1')==='{"read":["cells"],"open":[],"tasks":[]}'&&
      await (await (await caches.open('r4-unrelated')).match(new URL('r4-sentinel',location.href))).text()==='keep')).toBe(true);
    host.select('candidate');await host.start();await context.setOffline(false);
    await current.goto(home);await offlineReady(current);
    expect(await complete(current)).toBe(build.candidate.manifest.revision);
    await clearHttpCache(current,context);await context.setOffline(true);await host.stop();
    await cold(current,lesson);await ready(current,'f1');
    await resume(current,'f1');await expect(current.locator('#f1-formula')).toHaveValue('=SUM(B2:B4)');
    const after=await history(current);expect(after.scope).toEqual(before.scope);expect(after.events).toEqual(before.events);
    expect(after.resume).toEqual(before.resume);expect(errors).toEqual([]);
    expect(host.requests.some(r=>r.path.includes('/tests/fixtures/'))).toBe(false);
  }finally{await host.stop();await context.setOffline(false);}
});

const advanced=[
  ['Section_4_Study.html','table','f3',async c=>{},null],
  ['Section_5_Study.html','decision','f4a',async c=>{
    for(const row of [2,3,4])await c('D'+row).fill('=IF(B'+row+'>=C'+row+',"Ready","Review")');await c('preview').click();
  },['D2','=IF(B2>=C2,"Ready","Review")']],
  ['Section_5_Conditional_Formatting.html','conditional','f4b',async c=>{
    for(const [key,value] of Object.entries({range:'B2:B4',operator:'lt',style:'red'}))await c(key).selectOption(value);
    await c('threshold').fill('7');await c('apply').click();
  },['threshold','7']],
  ['Section_5_Lookups.html','lookup','f4c',async c=>{await c('F2').fill('=XLOOKUP(E2,A2:A4,C2:C4)');await c('preview').click();},['F2','=XLOOKUP(E2,A2:A4,C2:C4)']],
  ['Section_6_Study.html','summary','f5a',async c=>{await c('G2').fill('=SUMIF(B2:B7,F2,D2:D7)');await c('preview').click();},['G2','=SUMIF(B2:B7,F2,D2:D7)']],
  ['Section_6_PivotTables.html','pivot','f5b',async c=>{
    for(const [key,value] of Object.entries({rows:'group',columns:'none',values:'sum-amount',filter:'all'}))await c(key).selectOption(value);await c('apply').click();
  },['values','sum-amount']],
  ['Section_6_Charts.html','chart','f5c',async c=>{
    for(const [key,value] of Object.entries({type:'column',category:'group',measure:'sum-amount',filter:'all'}))await c(key).selectOption(value);
    await c('build').click();await c('insight').selectOption('row:0');
  },['insight','row:0']],
  ['Section_7_Study.html','import','f6a',async c=>{await c('preview').click();},null],
  ['Section_7_Transform.html','transform','f6b',async c=>{await c('import').click();await c('apply').click();},null],
  ['Section_7_Combine.html','combine','f6c',async c=>{
    await c('left-import').click();await c('right-import').click();await c('operation').selectOption('append');await c('append-order').selectOption('left-first');await c('combine').click();
  },['operation','append']]
];
async function prepareRelease(page,context,host){
  host.select('candidate');await page.goto(host.root+'index.html');
  await expect(page.locator('#excel-offline')).toHaveAttribute('data-state','available',{timeout:45000});
  await page.locator('#excel-offline-download').click();await offlineReady(page);
  await page.locator('#excel-offline-reload').click();await offlineReady(page);
  await clearHttpCache(page,context);await context.setOffline(true);await host.stop();
}
async function prepareBackup(page){
  await page.locator('#backup').click();await expect(page.locator('#backup-status')).toContainText('Backup files prepared: set 1 / 1',{timeout:45000});
  const files=await page.locator('#downloads a').evaluateAll(async links=>Promise.all(links.map(async a=>({name:a.download,text:await(await fetch(a.href)).text()}))));
  expect(files.some(file=>file.name.endsWith('.manifest.json'))).toBe(true);expect(files.length).toBeGreaterThan(1);return files;
}
async function recoverBackup(page,files){
  await page.locator('#backup-files').setInputFiles(files.map(file=>({name:file.name,mimeType:'application/json',buffer:Buffer.from(file.text)})));
  await page.locator('#restore').click();
  await expect(page.locator('#restore-status')).toContainText('Recovered isolated history: 29 attempt variants; 1 learning facts.',{timeout:45000});
  await expect(page.locator('#restore-status')).toContainText('15 saved worksheet/resume alternatives');
  await page.locator('#recover-progress').click();
  await expect(page.locator('#recovery-progress')).toContainText('13 guided attempts, 2 independent attempts, 14 quiz attempts and 1 guide completions');
  await expect(page.locator('#recovery-progress')).toContainText('Not added to current learning totals');
}

test('R4-2L standalone package records all fifteen families offline and recovers full backups without adopting history',async({page,context,browser})=>{
  test.setTimeout(360000);
  context.setDefaultTimeout(15000);
  const build=await buildPersonalStudyRelease(),host=await servePersonalStudyRelease(build),errors=[];
  let restoredContext;
  page.on('pageerror',e=>errors.push(e.message));
  let submitted=0,f1Selection;
  async function open(file,family){
    await cold(page,host.root+file);await ready(page,family);expect(new URL(page.url()).search).toBe('');await tab(page,'Practice').click();
  }
  async function saved(family,extra=1){
    await expect(controls(page,family,'status')).toContainText('Saved on this device');
    submitted+=extra;await expect.poll(async()=>(await history(page)).events.length).toBe(submitted);
  }
  async function saveAndReopen(file,family,verify){
    await saveDraft(page,family);const before=await history(page);
    if(family==='f1')f1Selection=before.resume.checkpoint.selection;
    await cold(page,host.root+file);await ready(page,family);await resume(page,family);
    await expect(tab(page,'Quiz')).toHaveAttribute('aria-selected','true');
    await verify();const after=await history(page);expect(after.events).toEqual(before.events);
  }
  try{
    await prepareRelease(page,context,host);
    await open('Section_1_Study.html','section1');
    await page.getByRole('button',{name:'Start guided lesson',exact:true}).click();
    await page.locator('[data-cell="B5"]').click();await page.locator('#excel-preview [data-excel-tab="Home"]').click();
    await page.locator('#excel-preview [data-excel-tool="AutoSum"]').click();await saved('section1');
    await page.getByRole('button',{name:'Start assessment',exact:true}).click();
    await page.locator('#b3').fill('10');await page.locator('[data-cell="B5"]').click();await page.locator('#formula').fill('=SUM(B2:B4)');
    await page.getByRole('button',{name:'Apply formula',exact:true}).click();await page.getByRole('button',{name:'Submit worksheet',exact:true}).click();await saved('section1');
    await tab(page,'Quiz').click();await page.locator('#quiz input[name="q1"][value="b"]').check();await page.locator('#quiz input[name="q2"][value="a"]').check();
    await page.getByRole('button',{name:'Check answers',exact:true}).click();await saved('section1');
    await saveAndReopen('Section_1_Study.html','section1',async()=>{
      await expect(page.locator('#quiz input[name="q1"][value="b"]')).toBeChecked();await tab(page,'Practice').click();
      await expect(page.locator('#b3')).toHaveValue('10');await expect(page.locator('#formula')).toHaveValue('=SUM(B2:B4)');
    });

    for(const [file,family] of [['Section_2_Study.html','f1'],['Section_3_Study.html','f2']]){
      await open(file,family);const c=name=>page.locator('#'+family+'-'+name);
      if(family==='f1'){await c('independent').click();await c('formula').fill('=SUM(B2:B4)');}
      else{await c('source-formula').fill('=B2*C2');await c('copy').click();}
      await c('submit').click();await saved(family);
      await tab(page,'Quiz').click();await c('options').locator('input').first().check();await c('quiz').locator('button[type="submit"]').click();await saved(family);
      await saveAndReopen(file,family,async()=>{
        await expect(c('options').locator('input').first()).toBeChecked();await tab(page,'Practice').click();
        await expect(c(family==='f1'?'formula':'source-formula')).toHaveValue(family==='f1'?'=SUM(B2:B4)':'=B2*C2');
      });
    }
    for(const [file,family,prefix,setup,field] of advanced){
      await open(file,family);const c=name=>page.locator('#'+prefix+'-'+name);
      await setup(c);await c('submit').click();await saved(family);
      const resultText=['transform','combine'].includes(family)?await c('result-table').innerText():null;
      if(family==='table'){await c('edit-panel').locator('summary').click();await c('edit-value').fill('unfinished edit');}
      await tab(page,'Quiz').click();await c(family==='table'?'options':'choices').locator('input').first().check();
      if(family==='table')await c('quiz').locator('button[type="submit"]').click();else await c('check-quiz').click();
      await saved(family);
      await saveAndReopen(file,family,async()=>{
        await expect(c(family==='table'?'options':'choices').locator('input').first()).toBeChecked();await tab(page,'Practice').click();
        if(field)await expect(c(field[0])).toHaveValue(field[1]);
        if(family==='table')await expect(c('edit-value')).toHaveValue('unfinished edit');
        if(resultText!==null)expect(await c('result-table').innerText()).toBe(resultText);
      });
    }
    await open('Section_7_Refresh.html','query');
    const query=name=>page.locator('#f6d-'+name),output=name=>page.locator('#f6e-'+name);
    await query('create').click();await query('updated-source').click();await query('refresh').click();
    for(const source of ['missing','invalid']){
      await query(source+'-source').click();await query('refresh').click();await query('updated-source').click();await query('refresh').click();
    }
    await query('comparison').selectOption('1');await query('submit').click();await saved('query');
    await tab(page,'Files').click();await output('answer').selectOption('new-export');
    const download=page.waitForEvent('download');await output('download').click();await download;
    await output('check').click();await saved('query');await expect(output('feedback')).toContainText('3/3');
    await tab(page,'Quiz').click();
    for(let i=0;i<3;i++)await page.locator('[name="f6d-question-'+i+'"][value="'+i+'"]').check();
    await query('quiz-check').click();await saved('query');
    await saveAndReopen('Section_7_Refresh.html','query',async()=>{
      for(let i=0;i<3;i++)await expect(page.locator('[name="f6d-question-'+i+'"][value="'+i+'"]').first()).toBeChecked();
      await tab(page,'Files').click();await expect(output('answer')).toHaveValue('new-export');
    });
    expect(submitted).toBe(30);const original=await history(page);
    await cold(page,host.root+'personal-study.html');await expect(page.locator('#workspace')).toBeVisible();
    await expect(page.locator('#counts')).toContainText('13 guided attempts · 2 independent attempts · 14 quiz attempts · 1 guide completions');
    await expect(page.locator('#curriculum-rows tr')).toHaveCount(15);
    const files=await prepareBackup(page);await recoverBackup(page,files);
    expect((await history(page)).events).toEqual(original.events);

    // A different browser installation opens the same original backup in
    // isolation. Copying one worksheet remains an explicit, empty-slot action.
    restoredContext=await browser.newContext();restoredContext.setDefaultTimeout(15000);const recovered=await restoredContext.newPage();
    recovered.on('pageerror',e=>errors.push(e.message));await host.start();
    await prepareRelease(recovered,restoredContext,host);
    await cold(recovered,host.root+'personal-study.html');await expect(recovered.locator('#workspace')).toBeVisible();
    await expect(recovered.locator('#counts')).toContainText('0 guided attempts · 0 independent attempts · 0 quiz attempts · 0 guide completions');
    const empty=await history(recovered);expect(empty.scope).not.toEqual(original.scope);expect(empty.events).toEqual([]);
    await recoverBackup(recovered,files);
    while(await recovered.locator('#more-recovered').isVisible()){
      const before=await recovered.locator('#recovered li').count();await recovered.locator('#more-recovered').click();
      await expect.poll(()=>recovered.locator('#recovered li').count()).toBeGreaterThan(before);
    }
    const choice=recovered.locator('#recovered li').filter({hasText:'Saved draft · '+f1Selection.lesson.replaceAll('-',' ')+' ·'});
    await expect(choice).toHaveCount(1);await choice.getByRole('button',{name:'Compare saved draft',exact:true}).click();
    await expect(recovered.locator('#compare-status')).toContainText('This saved slot is empty');
    await recovered.locator('#copy-recovered-confirm').check();await recovered.locator('#copy-recovered').click();
    await expect(recovered.locator('#compare-status')).toContainText('Copied to a previously empty local slot');
    await cold(recovered,host.root+'Section_2_Study.html');await ready(recovered,'f1');
    await tab(recovered,'Practice').click();await recovered.locator('#f1-independent').click();await controls(recovered,'f1','confirm-load').check();await controls(recovered,'f1','load').click();
    await expect(controls(recovered,'f1','status')).toContainText('Saved worksheet loaded explicitly');
    await tab(recovered,'Practice').click();await expect(recovered.locator('#f1-formula')).toHaveValue('=SUM(B2:B4)');
    expect((await history(recovered)).events).toEqual([]);
    expect(errors).toEqual([]);expect(host.requests.some(r=>r.path.includes('/tests/fixtures/'))).toBe(false);
  }finally{await restoredContext?.close();await host.stop();await context.setOffline(false);}
});
