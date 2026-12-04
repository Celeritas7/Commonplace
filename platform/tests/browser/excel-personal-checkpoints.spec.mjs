import {test,expect} from "@playwright/test";
async function load(page){
  await page.goto("/platform/package.json");
  await page.evaluate(async()=>{
    const s=await import("/platform/learning-records/companion-store.mjs"),c=await import("/platform/learning-records/personal-checkpoints.mjs"),
      f=await import("/platform/tests/fixtures/excel-learning-typed.mjs"),b=await import("/platform/learning-records/recovery-staging.mjs"),
      records=await import("/platform/learning-records/record-contracts.mjs");
    window.lr={...s,...c,...f,...b,...records};
  });
}
test("R4-2D actual IndexedDB atomic draft/resume CAS, duplicate retry, failed commit and scope preservation",async({page})=>{
  await load(page);
  const result=await page.evaluate(async()=>{
    const l=window.lr,scope=l.personal,guard={signal:new AbortController().signal,assertActive:()=>true};
    const a=await l.openLearningRecords({scope,...guard}),b=await l.openLearningRecords({scope,...guard});
    const make=(formula,expectedDraft=null,expectedResume=null)=>{
      const selection={lesson:"sum",scenario:"general-office",mode:"guided",view:"practice"};
      return [{checkpoint:l.createStudyCheckpoint({kind:"draft",...selection,state:{values:["12","8","5"],formula,quizChoice:1}}),expected:expectedDraft,writeId:crypto.randomUUID(),savedAt:l.time},
        {checkpoint:l.createStudyCheckpoint({kind:"resume",...selection}),expected:expectedResume,writeId:crypto.randomUUID(),savedAt:l.time}];
    };
    const draftSlot=l.studyCheckpointSlot("draft","sum","general-office","guided"),initial=make("=SUM(B2:B4)");
    const first=await a.saveStudyCheckpoints(initial),retry=await b.saveStudyCheckpoints(initial),stale=await b.saveStudyCheckpoints(make("=COUNT(B2:B4)"));
    const [draft,resume]=await Promise.all([a.readStudyCheckpoint(draftSlot),a.readStudyCheckpoint("resume")]);
    const changed=make("=AVERAGE(B2:B4)",l.checkpointToken(draft),l.checkpointToken(resume));
    const put=IDBObjectStore.prototype.put;let writes=0,failed=false;
    IDBObjectStore.prototype.put=function(...args){if(this.name==="studyCheckpoints"&&++writes===2)throw new DOMException("fixture quota","QuotaExceededError");return put.apply(this,args);};
    try{await a.saveStudyCheckpoints(changed);}catch(e){failed=e.name==="QuotaExceededError";}
    finally{IDBObjectStore.prototype.put=put;}
    const afterFailure=await b.readStudyCheckpoint(draftSlot),resumeAfterFailure=await b.readStudyCheckpoint("resume");
    const next=await a.saveStudyCheckpoints(changed),oldRetry=await b.saveStudyCheckpoints(initial);
    const page=await a.readVerifiedPage();a.close();b.close();
    const reopened=await l.openLearningRecords({scope,...guard}),other=await l.openLearningRecords({scope:l.otherPersonal,...guard});
    const latest=await reopened.readStudyCheckpoint(draftSlot),isolated=await other.readStudyCheckpoint(draftSlot);
    reopened.close();other.close();
    return {first:first.status,retry:retry.status,stale:stale.status,failed,atomic:afterFailure.digest===draft.digest&&resumeAfterFailure.digest===resume.digest,next:next.status,oldRetry:oldRetry.status,attempts:page.upper,latest:latest.checkpoint.state.formula,revision:latest.revision,isolated};
  });
  expect(result).toEqual({first:"saved",retry:"duplicate",stale:"stale",failed:true,atomic:true,next:"saved",oldRetry:"stale",attempts:0,latest:"=AVERAGE(B2:B4)",revision:2,isolated:null});
});
test("R4-2D one consistent backup retains draft-only capture and exact legacy checklist; missing full checkpoint set refused",async({page})=>{
  test.setTimeout(60000);await load(page);
  const result=await page.evaluate(async()=>{
    const l=window.lr,scope=l.personal,guard={signal:new AbortController().signal,assertActive:()=>true},s=await l.openLearningRecords({scope,...guard});
    const selection={lesson:"sum",scenario:"general-office",mode:"guided",view:"practice"};
    const checkpoint=l.createStudyCheckpoint({kind:"draft",...selection,state:{values:["12","8","5"],formula:"=SUM(B2:B4)",quizChoice:null}});
    const first=await s.saveStudyCheckpoints([{checkpoint,expected:null,writeId:crypto.randomUUID(),savedAt:l.time}]);
    const raw='{"read":["cells"],"open":["cells"],"tasks":["locate"],"future":{"text":"原文"}}';
    const archive=await s.capturePersonalSource({origin:"personal-preview-checklist",locator:"fixture/commonplace_excel_preview_v1",raw});
    const captureId=crypto.randomUUID(),capture=await s.captureRecovery({captureId,createdAt:l.time});
    const newer=l.createStudyCheckpoint({kind:"draft",...selection,state:{...checkpoint.state,formula:"=COUNT(B2:B4)"}});
    await s.saveStudyCheckpoints([{checkpoint:newer,expected:l.checkpointToken(first.rows[0]),writeId:crypto.randomUUID(),savedAt:l.time}]);
    const ranges=Object.fromEntries(Object.entries(capture.coverage).filter(([,v])=>v!==null).map(([k,v])=>[k,{after:v.after,through:v.through}]));
    const progress=ranges["progress-checkpoints"];delete ranges["progress-checkpoints"];
    const staging=await l.openRecoveryStaging({sourceScope:scope,installationId:l.otherPersonal.installation_id,...guard}),ids=[];
    for(const selected of [ranges,{"progress-checkpoints":progress}]){
      const parts=new Map(),set=await s.exportCapture(captureId,{exportSetId:crypto.randomUUID(),ranges:selected,writePart:(p,raw)=>parts.set(p.index,raw)});
      const verified=await staging.stageBackup({manifestText:set.manifestText,readPart:p=>parts.get(p.index)});
      if(verified.status!=="integrity-verified")throw Error("Fixture staging failed");ids.push(verified.manifest_sha256);
    }
    let refused=false;
    try{await staging.prepareRecovery([ids[0]]);}catch(e){refused=/checkpoint.*coverage|checkpoint count/i.test(String(e.message));}
    let status=await staging.prepareRecovery(ids);
    while(status.status!=="recovered-isolated")status=await staging.promoteRecoveryNext(captureId);
    const recovered=await staging.readRecoveredPage(captureId,{limit:20});
    const row=recovered.rows.find(r=>r.stream==="progress-checkpoints"),archiveRow=recovered.rows.find(r=>r.stream==="source-text");
    const current=await s.readStudyCheckpoint(l.studyCheckpointSlot("draft","sum","general-office","guided"));
    const original=await s.readSource(archive.id);
    const retained=await s.readVerifiedPage();staging.close();s.close();
    return {refused,captured:capture.coverage["progress-checkpoints"].count,journal:capture.journalUpper,
      marker:capture.coverage["journal-checkpoints"].count,restored:status.status,classification:row.classification,
      originalFormula:JSON.parse(row.text).checkpoint.state.formula,currentFormula:current.checkpoint.state.formula,
      legacyExact:archiveRow.text===raw&&original.raw===raw,archiveKind:archive.coverage.kind,attempts:retained.upper};
  });
  expect(result).toEqual({refused:true,captured:1,journal:0,marker:1,restored:"recovered-isolated",classification:"personal-study-alternative",
    originalFormula:"=SUM(B2:B4)",currentFormula:"=COUNT(B2:B4)",legacyExact:true,archiveKind:"unowned-checklist-archive",attempts:0});
});

test("R4-2E a stale recovery comparison cannot replace a newer local checkpoint",async({page})=>{
  test.setTimeout(60000);await load(page);
  const result=await page.evaluate(async()=>{
    const l=window.lr,api=await import("/platform/learning-records/personal-recovered.mjs"),guard={signal:new AbortController().signal,assertActive:()=>true};
    const source=await l.openLearningRecords({scope:l.personal,...guard}),destination=await l.openLearningRecords({scope:l.otherPersonal,...guard});
    const selection={lesson:"sum",scenario:"general-office",mode:"guided",view:"practice"};
    const draft=formula=>l.createStudyCheckpoint({kind:"draft",...selection,state:{values:["12","8","5"],formula,quizChoice:null}});
    await source.saveStudyCheckpoints([{checkpoint:draft("=COUNT(B2:B4)"),expected:null,writeId:crypto.randomUUID(),savedAt:l.time}]);
    const captureId=crypto.randomUUID();await source.captureRecovery({captureId});
    const plan=await source.planPersonalExports(captureId,{maxRowsPerSet:1});
    const stage=await l.openRecoveryStaging({sourceScope:l.personal,installationId:l.otherPersonal.installation_id,...guard}),ids=[];
    for(const set of plan.sets){
      const parts=new Map(),out=await source.exportCapture(captureId,{exportSetId:set.exportSetId,ranges:set.ranges,writePart:(p,raw)=>parts.set(p.index,raw)});
      const staged=await stage.stageBackup({manifestText:out.manifestText,readPart:p=>parts.get(p.index)});
      if(staged.status!=="integrity-verified")throw Error("Synthetic backup incomplete");
      ids.push(staged.manifest_sha256);
    }
    let status=await stage.prepareRecovery(ids),early=false;
    try{await api.readRecoveredPersonalProgress(stage,captureId);}catch(e){early=/incomplete/i.test(e.message);}
    while(status.status!=="recovered-isolated")status=await stage.promoteRecoveryNext(captureId);
    const p=await stage.readRecoveredPage(captureId),index=p.rows.find(x=>x.stream==="progress-checkpoints").index;
    const decision=await api.compareRecoveredCheckpoint({stage,captureId,index,journal:destination,destinationScope:l.otherPersonal});
    let wrongScope=false,unconfirmed=false;
    try{await api.compareRecoveredCheckpoint({stage,captureId,index,journal:destination,destinationScope:l.personal});}catch(e){wrongScope=/scope mismatch/i.test(e.message);}
    try{await api.copyRecoveredCheckpoint({stage,journal:destination,destinationScope:l.otherPersonal,decision,confirmed:false,writeId:crypto.randomUUID(),savedAt:l.time});}catch(e){unconfirmed=/confirmation required/i.test(e.message);}
    await destination.saveStudyCheckpoints([{checkpoint:draft("=SUM(B2:B4)"),expected:null,writeId:crypto.randomUUID(),savedAt:l.time}]);
    const copy=await api.copyRecoveredCheckpoint({stage,journal:destination,destinationScope:l.otherPersonal,decision,confirmed:true,writeId:crypto.randomUUID(),savedAt:l.time});
    const slot=l.studyCheckpointSlot("draft","sum","general-office","guided"),active=await destination.readStudyCheckpoint(slot),
      recovered=await api.readRecoveredCheckpoint(stage,captureId,index),progress=await api.readRecoveredPersonalProgress(stage,captureId);
    source.close();destination.close();stage.close();
    return {early,wrongScope,unconfirmed,initial:decision.comparison.disposition,status:copy.status,
      refreshed:copy.comparison.comparison.disposition,active:active.checkpoint.state.formula,recovered:recovered.row.checkpoint.state.formula,attempts:progress.upper,
      sourceRetained:recovered.row.scope===l.scopeKey(l.personal),setCount:plan.sets.length};
  });
  expect(result).toEqual({early:true,wrongScope:true,unconfirmed:true,initial:"vacant",status:"stale",refreshed:"different",
    active:"=SUM(B2:B4)",recovered:"=COUNT(B2:B4)",attempts:0,sourceRetained:true,setCount:2});
});
