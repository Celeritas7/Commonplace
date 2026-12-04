// Test-only local review of real F1 content, journal writes and recovery.
import { openLearningRecords } from "../../learning-records/companion-store.mjs";
import { openRecoveryStaging } from "../../learning-records/recovery-staging.mjs";
import {EXPORT_LINK_BYTES} from "../../learning-records/personal-export-plan.mjs";
import {readRecoveredPersonalProgress,compareRecoveredCheckpoint,copyRecoveredCheckpoint} from "../../learning-records/personal-recovered.mjs";
import { createF1Adapter, createF1SaveController } from "../../learning-records/personal-f1.mjs";
import {readPersonalProgress} from "../../learning-records/personal-progress.mjs";
import {createStudyCheckpoint,studyCheckpointSlot,checkpointToken} from "../../learning-records/personal-checkpoints.mjs";
import { requireLoopbackReview, openReviewInstallation, assertSameReviewScope,
  manifestFilename, partFilename, chooseRecoverySets } from "../../learning-records/personal-review-files.mjs";

const $=id=>document.getElementById(id);
const msg=(id,value)=>{$(id).textContent=value;};
const controller=new AbortController(),signal=controller.signal;
let journal,scope,adapter,saver,progress,exercise,working=false,selectedBackup,reviewStage,recoveryId,recoveryCursor=0;
let resumeRow=null,draftRow=null,draftSlot=null,pendingCheckpoint=null;
let exportPlan=null,recoveryDecision=null,recoveryReady=false;
const urls=[];
const values=()=>[0,1,2].map(i=>$("value-"+i).value);
const choice=()=>({lesson:$("lesson").value,scenario:$("scenario").value,mode:$("mode").value});
const check=()=>{requireLoopbackReview();if(signal.aborted)throw Error("Review closed.");};
const guard={signal,assertActive:()=>{check();return true;}};
function clearDownloads(){
  while(urls.length)URL.revokeObjectURL(urls.pop());
  $("downloads").replaceChildren();
}
function downloadLink(raw,name,parent){
  const blob=new Blob([raw],{type:"application/json"}),url=URL.createObjectURL(blob);urls.push(url);
  const a=document.createElement("a");a.href=url;a.download=name;a.textContent=name;
  if(parent)parent.append(a);
  return a;
}
function option(select,id,title){
  const o=document.createElement("option");o.value=id;o.textContent=title;select.append(o);
}
function li(parent,text){
  const node=document.createElement("li");node.textContent=text;parent.append(node);
}
function currentTarget(){const c=choice();return progress?.targets.find(t=>t.lesson===c.lesson&&t.scenario===c.scenario);}
function lock(){
  const pending=!!saver?.pending,blocked=working||pending||!!pendingCheckpoint;
  for(const id of ["scenario","lesson","mode","formula","value-0","value-1","value-2","apply","submit","reset","quiz","refresh","backup","backup-files"])
    $(id).disabled=blocked;
  for(const input of $("choices").querySelectorAll("input"))input.disabled=blocked;
  const t=currentTarget(),review=t?.reading==="review-required"||!t;
  const conflict=t?.reading==="conflict";
  for(const id of ["mark","unmark"])$(id).disabled=blocked||review||conflict;
  for(const id of ["resolve-mark","resolve-unmark"]){$(id).hidden=!conflict;$(id).disabled=blocked||review;}
  $("retry").hidden=!pending;$("retry").disabled=working;
  $("export-pending").hidden=!pending;$("export-pending").disabled=working;
  $("release-panel").hidden=!pending;$("release").disabled=working||!pending||!$("release-confirm").checked;
  $("restore").disabled=blocked||!selectedBackup;
  $("more-recovered").disabled=blocked;
  $("save-draft").disabled=working||pending;
  $("save-draft").textContent=pendingCheckpoint?"Retry same draft save":"Save worksheet and resume place";
  $("load-draft").disabled=blocked;
  $("copy-draft").disabled=working||pending;
  $("release-draft").hidden=!pendingCheckpoint;
  $("release-draft").disabled=working||pending;
  for(const id of ["capture-id","export-size","resume-export","export-set","prepare-set","recovery-source-id","recovery-capture-id","reopen-recovery"])
    $(id).disabled=blocked;
  $("export-set").disabled=blocked||!exportPlan;
  $("prepare-set").disabled=blocked||!exportPlan;
  $("recover-progress").disabled=blocked||!recoveryReady;
  $("copy-recovered").disabled=blocked||!recoveryDecision||recoveryDecision.comparison.disposition!=="vacant"||
    recoveryDecision.recovered.checkpoint.kind==="draft"&&!["f1","f2"].includes(recoveryDecision.recovered.checkpoint.selection.family)||!$("copy-recovered-confirm").checked;
  $("copy-recovered-confirm").disabled=blocked||!recoveryDecision;
  for(const b of $("recovered").querySelectorAll("button"))b.disabled=blocked||!recoveryReady;
}
function renderProgress(){
  const c=choice(),target=currentTarget();
  if(!progress||!target){lock();return;}
  const contextTargets=progress.targets.filter(t=>t.scenario===c.scenario);
  const targets=contextTargets.filter(t=>t.family==="f1");
  const practice=contextTargets.filter(t=>["practice","assessment"].includes(t.kind));
  msg("curriculum-progress",practice.filter(t=>t.independentPassed).length+" / "+practice.length+" independent curriculum tasks passed in this context. Guided completions: "+contextTargets.reduce((n,t)=>n+t.guidedCompleted,0)+". Reading and quiz results are separate.");
  msg("curriculum-summary","Best and latest eligible results are kept per exact lesson and professional context. Historical imported assessments without a verified current rubric: "+progress.counts.historical+".");
  const passed=targets.filter(t=>t.independentPassed).length;
  $("progress").value=passed;
  msg("skill-heading",passed+" / 5 independent formula skills passed in this context (plan v1)");
  $("skills").replaceChildren();
  for(const t of targets){
    const latest=t.latestIndependent?" · latest "+t.latestIndependent.score+"/"+t.latestIndependent.maxScore:"";
    const best=t.bestIndependent?" · best "+t.bestIndependent.score+"/"+t.bestIndependent.maxScore:"";
    li($("skills"),t.lesson.toUpperCase()+" — "+(t.independentPassed?"Passed":"Not yet passed")+latest+best);
  }
  msg("reading-status","Reading: "+target.reading.replaceAll("-"," "));
  msg("counts","Saved guided tasks: "+progress.counts.guided+" · Independent attempts: "+progress.counts.independent+" · Quiz attempts: "+progress.counts.quiz);
  msg("coverage","Local review history through checkpoint "+progress.upper+
    ". "+progress.counts.collisionVariants+" collided variants; "+progress.counts.unsupported+" unsupported records; "+progress.counts.other+" other records. Not a cloud or lifetime-history claim.");
  $("history").replaceChildren();
  for(const item of progress.recent)li($("history"),item.scenario+" · "+item.lesson.toUpperCase()+" · "+item.mode+
    " · "+item.score+"/"+item.maxScore);
  if(!progress.recent.length)li($("history"),"No supported saved submissions yet.");
  if(target.latestQuiz)msg("quiz-feedback","Latest saved quiz: "+target.latestQuiz.score+"/"+target.latestQuiz.maxScore);
  lock();
}
function start(){
  const c=choice();exercise=adapter.exercise(c.lesson,c.scenario,c.mode);
  const slot=studyCheckpointSlot("draft",c.lesson,c.scenario,c.mode);
  if(slot!==draftSlot){draftRow=null;draftSlot=slot;}
  msg("draft-status","Current inputs are not yet saved. Load a previous draft or explicitly save this worksheet.");
  msg("context",exercise.scenario.context);msg("concept",exercise.lesson.concept);
  msg("instruction",exercise.instruction);
  for(let i=0;i<3;i++){msg("label-"+i,exercise.scenario.labels[i]);$("value-"+i).value=exercise.values[i];}
  $("formula").value="";msg("calculation","");
  const q=adapter.question(c.lesson,c.scenario);msg("question",q.question);$("choices").replaceChildren();
  q.choices.forEach((text,i)=>{
    const label=document.createElement("label"),input=document.createElement("input");
    input.type="radio";input.name="question";input.value=String(i);
    label.append(input,document.createTextNode(text));$("choices").append(label);
  });
  msg("quiz-feedback","");renderProgress();
}
async function refresh(){
  progress=await readPersonalProgress(journal,scope,{check});renderProgress();
}
async function run(work,report="save-status"){
  if(working)return;
  working=true;lock();
  try{await work();}catch(e){msg(report,String(e?.message??e));}
  finally{working=false;lock();}
}
async function handleSave(result){
  if(result.status==="save-unconfirmed"){
    msg("save-status","Save not confirmed. Earlier saved work is retained. Retry this exact submission or keep an unconfirmed recovery copy before closing. "+result.error);
    $("release-confirm").checked=false;return;
  }
  msg("save-status",result.status==="saved-conflict"?"Saved on this device; identity conflict requires review.":
    "Saved on this device; cloud history not enabled.");
  try{await refresh();}catch(e){
    msg("coverage","Save confirmed, but history refresh failed. Refresh saved history to review the committed result.");
  }
}
function submit(make,expectedUpper){
  return run(async()=>{msg("save-status","Saving explicit submission…");await handleSave(await saver.submit(make,expectedUpper));});
}
function reading(marked,resolve){
  const t=currentTarget(),c=choice(),upper=progress?.upper;
  if(!t||t.reading==="review-required"||(t.reading==="conflict")!==resolve){
    msg("save-status","Refresh reading progress and review any conflicting choices first.");return;
  }
  return submit(()=>adapter.reading({...c,marked,heads:t.heads,resolve}),upper);
}
function currentDraft(){
  const selected=$("choices").querySelector("input:checked");
  return createStudyCheckpoint({kind:"draft",...choice(),view:"practice",
    state:{values:values(),formula:$("formula").value,quizChoice:selected?Number(selected.value):null}});
}
function applyDraft(row){
  const v=row.checkpoint.state;
  v.values.forEach((value,i)=>{$("value-"+i).value=value;});
  $("formula").value=v.formula;
  for(const input of $("choices").querySelectorAll("input"))input.checked=v.quizChoice!==null&&Number(input.value)===v.quizChoice;
  msg("calculation","");draftRow=row;
}
function describeResume(row){
  if(!row)return "No saved resume place.";
  const s=row.checkpoint.selection;
  return "Latest saved place: "+s.lesson+" · "+s.scenario+" · "+s.mode+" (revision "+row.revision+").";
}
async function loadDraft(){
  const [draft,resume]=await Promise.all([journal.readStudyCheckpoint(draftSlot),journal.readStudyCheckpoint("resume")]);
  resumeRow=resume;draftRow=draft;
  if(draft)applyDraft(draft);
  msg("draft-status",(draft?"Loaded saved worksheet revision "+draft.revision+". ":"No saved worksheet for this selection. Current inputs kept. ")+describeResume(resume));
}
async function restoreResume(){
  resumeRow=await journal.readStudyCheckpoint("resume");
  if(!resumeRow)return;
  const s=resumeRow.checkpoint.selection;
  if(s.family!=="f1"){msg("draft-status",describeResume(resumeRow)+" This F1 review cannot open that lesson.");return;}
  $("scenario").value=s.scenario;$("lesson").value=s.lesson;$("mode").value=s.mode;
  start();
  const draft=await journal.readStudyCheckpoint(draftSlot);
  if(draft){applyDraft(draft);msg("draft-status","Resumed saved worksheet revision "+draft.revision+". No assessment was submitted.");}
  else msg("draft-status","Resumed saved topic. No worksheet draft was saved for it.");
}
async function saveDraft(){
  return run(async()=>{
    if(!pendingCheckpoint){
      const savedAt=new Date().toISOString(),draft=currentDraft(),resume=createStudyCheckpoint({kind:"resume",...choice(),view:"practice"});
      pendingCheckpoint=[
        {checkpoint:draft,expected:checkpointToken(draftRow),writeId:crypto.randomUUID(),savedAt},
        {checkpoint:resume,expected:checkpointToken(resumeRow),writeId:crypto.randomUUID(),savedAt}
      ];
    }
    msg("draft-status","Saving worksheet and resume place…");
    let result;
    try{result=await journal.saveStudyCheckpoints(pendingCheckpoint);}
    catch(e){msg("draft-status","Draft save not confirmed. Retry this same save or export a copy before closing. "+String(e?.message??e));return;}
    pendingCheckpoint=null;
    if(result.status==="stale"){
      msg("draft-status","Saved draft or resume place changed in another tab. Current unsaved inputs kept. Export a copy before loading the newer saved worksheet.");return;
    }
    if(!["saved","duplicate"].includes(result.status))throw Error("Unconfirmed draft receipt.");
    draftRow=result.rows.find(row=>row.checkpoint.kind==="draft");resumeRow=result.rows.find(row=>row.checkpoint.kind==="resume");
    msg("draft-status","Worksheet and resume saved on this device (revision "+draftRow.revision+"). No assessment was submitted.");
  },"draft-status");
}
function copyDraft(){
  try{
    const checkpoint=pendingCheckpoint?.[0].checkpoint??currentDraft();
    const a=downloadLink(JSON.stringify({format:"commonplace-unsaved-study-draft",version:1,checkpoint}),
      "excel-unsaved-draft-"+crypto.randomUUID()+".json");
    document.body.append(a);a.click();a.remove();
    msg("draft-status","Draft copy offered for download. This is not a complete learning-history backup or confirmation of a save.");
  }catch(e){msg("draft-status",String(e?.message??e));}
}
function clearExportPlan(){
  exportPlan=null;clearDownloads();$("export-set").replaceChildren();msg("export-coverage","");
}
function renderExportPlan(plan){
  exportPlan=plan;$("capture-id").value=plan.captureId;$("export-set").replaceChildren();
  for(const set of plan.sets)option($("export-set"),String(set.index),"Set "+(set.index+1)+" of "+plan.sets.length+" · "+set.rows+" record(s)");
  $("export-set").value="0";
}
async function prepareSelectedSet(){
  if(!exportPlan)throw Error("Choose a complete captured backup first.");
  const set=exportPlan.sets[Number($("export-set").value)];
  if(!set)throw Error("Choose a valid export set.");
  clearDownloads();
  const coverage=Object.entries(set.ranges).map(([stream,range])=>stream+": "+range.after+"–"+range.through+" (exclusive lower / inclusive upper)").join("; ");
  msg("export-coverage","Capture "+exportPlan.captureId+" · journal through "+exportPlan.journalUpper+
    " · set "+(set.index+1)+" / "+exportPlan.sets.length+" · "+coverage);
  msg("backup-status","Preparing set "+(set.index+1)+" of "+exportPlan.sets.length+"…");
  const parts=[];let bytes=0;
  try{
    const result=await journal.exportCapture(exportPlan.captureId,{exportSetId:set.exportSetId,ranges:set.ranges,writePart:(p,raw)=>{
      bytes+=p.bytes;
      if(bytes>EXPORT_LINK_BYTES)throw Error("Set exceeds the reviewed download-link memory bound; original capture retained.");
      parts.push({name:partFilename(set.exportSetId,p.index),raw});
    }});
    // A manifest appears only after the complete selected set was generated.
    for(const p of parts){const node=document.createElement("li");downloadLink(p.raw,p.name,node);$("downloads").append(node);}
    const node=document.createElement("li");downloadLink(result.manifestText,manifestFilename(set.exportSetId),node);$("downloads").prepend(node);
    msg("backup-status","Backup files prepared: set "+(set.index+1)+" / "+exportPlan.sets.length+
      ". Save its manifest and every part, then prepare each remaining set. Keep the capture ID and the same set-size option to resume. File preparation is not confirmation of download or complete lifetime history.");
  }catch(e){clearDownloads();throw e;}
}
async function prepareBackup(){
  return run(async()=>{
    clearExportPlan();msg("backup-status","Capturing local review history…");
    const captureId=crypto.randomUUID();$("capture-id").value=captureId;
    await journal.captureRecovery({captureId});
    renderExportPlan(await journal.planPersonalExports(captureId,{maxRowsPerSet:Number($("export-size").value)}));
    await prepareSelectedSet();
  },"backup-status");
}
async function resumeExport(){
  return run(async()=>{
    const id=$("capture-id").value.trim();clearExportPlan();msg("backup-status","Reading the original captured inventory…");
    renderExportPlan(await journal.planPersonalExports(id,{maxRowsPerSet:Number($("export-size").value)}));
    await prepareSelectedSet();
  },"backup-status");
}
function clearComparison(){
  recoveryDecision=null;$("copy-recovered-confirm").checked=false;$("recovery-compare").hidden=true;
  msg("compare-status","");msg("compare-active","");msg("compare-source","");
}
function resetRecoveryView(){
  recoveryReady=false;recoveryCursor=0;clearComparison();$("recovered").replaceChildren();
  $("recovered-recent").replaceChildren();msg("recovery-progress","");$("more-recovered").hidden=true;
}
async function showRecovery(prepared){
  recoveryId=prepared.capture_id;$("recovery-capture-id").value=recoveryId;
  $("recovery-source-id").value=prepared.source_scope.installation_id;
  let status=prepared;
  while(status.status!=="recovered-isolated"){
    check();msg("restore-status","Restore in progress: "+status.next+" / "+status.total+" records.");
    status=await reviewStage.promoteRecoveryNext(recoveryId);
  }
  resetRecoveryView();recoveryReady=true;
  const drafts=status.coverage["progress-checkpoints"];
  msg("restore-status","Recovered isolated history: "+status.totals.attemptVariants+" attempt variants; "+
    status.totals.factVariants+" learning facts. "+(drafts===null?"Older backup: worksheet and resume coverage not included.":drafts.count+" saved worksheet/resume alternatives.")+
    " Current learning journal unchanged. Keep the source installation and capture IDs to reopen this workspace.");
  await recoveredPage();
}
async function restore(){
  return run(async()=>{
    if(!selectedBackup)throw Error("Choose the original backup files first.");
    resetRecoveryView();
    if(reviewStage)reviewStage.close();
    reviewStage=await openRecoveryStaging({sourceScope:selectedBackup.scope,installationId:scope.installation_id,...guard});
    const ids=[],incomplete=[];
    for(const set of selectedBackup.sets){
      check();msg("restore-status","Verifying set "+(ids.length+incomplete.length+1)+" / "+selectedBackup.sets.length+"…");
      const staged=await reviewStage.stageBackup({manifestText:set.manifestText,readPart:set.readPart});
      if(staged.status==="integrity-verified")ids.push(staged.manifest_sha256);
      else incomplete.push(staged.reason);
    }
    if(incomplete.length){
      msg("restore-status","Recovery incomplete ("+incomplete.length+" set(s): "+incomplete.join(", ")+"). Keep all original manifests; reselect them with missing parts to resume.");return;
    }
    let prepared;
    try{prepared=await reviewStage.prepareRecovery(ids);}
    catch(e){throw Error("Recovery incomplete or requires review. Keep the original files. "+String(e?.message??e));}
    await showRecovery(prepared);
  },"restore-status");
}
async function reopenRecovery(){
  return run(async()=>{
    resetRecoveryView();
    const sourceScope={kind:"personal",installation_id:$("recovery-source-id").value.trim()},id=$("recovery-capture-id").value.trim();
    if(reviewStage)reviewStage.close();
    reviewStage=await openRecoveryStaging({sourceScope,installationId:scope.installation_id,...guard});
    await showRecovery(await reviewStage.recoveryStatus(id));
  },"restore-status");
}
async function recoveredProgress(){
  return run(async()=>{
    if(!recoveryReady)throw Error("Complete recovery first.");
    msg("recovery-progress","Reading recovered learning history…");$("recovered-recent").replaceChildren();
    const p=await readRecoveredPersonalProgress(reviewStage,recoveryId,{check}),c=p.counts;
    msg("recovery-progress","Recovered source only, through journal checkpoint "+p.upper+": "+c.guided+" guided tasks, "+c.independent+
      " independent attempts, "+c.quiz+" quiz attempts, "+c.guidedCompleted+" guide completions; "+
      c.collisionVariants+" collided variants and "+c.unsupported+" unsupported records excluded. Not added to current learning totals.");
    for(const item of p.recent)li($("recovered-recent"),item.scenario+" · "+item.lesson+" · "+item.mode+" · "+item.score+"/"+item.maxScore);
    if(!p.recent.length)li($("recovered-recent"),"No eligible submitted attempts in this captured history.");
  },"recovery-progress");
}
async function compareCheckpoint(index){
  return run(async()=>{
    clearComparison();$("recovery-compare").hidden=false;
    if(!recoveryReady)throw Error("Complete recovery first.");
    const result=await compareRecoveredCheckpoint({stage:reviewStage,captureId:recoveryId,index,journal,destinationScope:scope});
    renderComparison(result);
  },"compare-status");
}
function renderComparison(result){
  recoveryDecision=result;
  $("recovery-compare").hidden=false;$("copy-recovered-confirm").checked=false;
  const summary=v=>v?JSON.stringify({revision:v.revision,savedAt:v.savedAt,selection:v.checkpoint.selection,state:v.checkpoint.state},null,2):"No saved checkpoint in this slot.";
  msg("compare-source",summary(result.recovered));msg("compare-active",summary(result.active));
  const d=result.comparison.disposition;
  msg("compare-status",d==="vacant"?"No saved local checkpoint occupies this slot. You can explicitly copy this alternative; the original recovery workspace remains.":
    d==="already-present"?"The same saved contents already exist. No copy is required.":"Different saved local work exists. Both versions remain available; direct replacement is refused.");
  if(result.recovered.checkpoint.kind==="draft"&&!["f1","f2"].includes(result.recovered.checkpoint.selection.family))
    msg("compare-status","Advanced worksheet restoration requires its controller-specific validation. Both saved versions remain available.");
}
async function copyCheckpoint(){
  return run(async()=>{
    if(!recoveryDecision||!$("copy-recovered-confirm").checked)throw Error("Compare and explicitly confirm the recovered checkpoint first.");
    const decision={comparison:recoveryDecision.comparison,comparisonDigest:recoveryDecision.comparisonDigest};
    const result=await copyRecoveredCheckpoint({stage:reviewStage,journal,destinationScope:scope,decision,confirmed:true,writeId:crypto.randomUUID(),savedAt:new Date().toISOString()});
    if(result.status==="copied"){
      renderComparison(await compareRecoveredCheckpoint({stage:reviewStage,captureId:recoveryId,index:decision.comparison.index,journal,destinationScope:scope}));
      msg("compare-status","Copied to a previously empty local slot as a new local checkpoint. Original source retained. Current editor inputs and assessment history unchanged. Load the saved worksheet explicitly, or reopen for the saved resume place.");
    }else if(result.comparison){
      renderComparison(result.comparison);msg("compare-status","Saved local work changed. Review the refreshed comparison; no existing checkpoint was replaced.");
    }else{
      msg("compare-status","Copy not applied ("+result.status+"). Refresh the comparison before trying again.");
    }
    $("copy-recovered-confirm").checked=false;
  },"compare-status");
}
async function recoveredPage(){
  const page=await reviewStage.readRecoveredPage(recoveryId,{after:recoveryCursor,limit:20});
  for(const r of page.rows){
    let detail=r.classification;
    const node=document.createElement("li");
    if(r.stream==="journal-variants"){
      const v=JSON.parse(r.text);
      detail+=" · "+v.sealed.record.kind+" · "+v.sealed.record.event_id;
    }else if(r.stream==="progress-checkpoints"){
      const v=JSON.parse(r.text),s=v.checkpoint.selection;
      detail+=" · "+v.checkpoint.kind+" · "+s.lesson+" · "+s.scenario+" · "+s.mode+" · revision "+v.revision;
    }
    node.textContent=r.stream+" · "+detail;
    if(r.stream==="progress-checkpoints"){
      const button=document.createElement("button");button.type="button";button.className="secondary";button.textContent="Compare saved "+JSON.parse(r.text).checkpoint.kind;
      button.addEventListener("click",()=>compareCheckpoint(r.index));node.append(" ",button);
    }
    $("recovered").append(node);
  }
  recoveryCursor=page.next;$("more-recovered").hidden=page.complete;
}

async function init(){
  requireLoopbackReview();
  scope=await openReviewInstallation();
  journal=await openLearningRecords({scope,...guard,assertActive:s=>{check();return assertSameReviewScope(s,scope);}});
  const engine=window.CommonplaceExcelFormulaFoundations,scenarios=window.CommonplaceExcelScenarios;
  adapter=createF1Adapter({scope,engine,scenarios});
  saver=createF1SaveController({scope,journal,check});
  for(const s of adapter.contexts)option($("scenario"),s.id,s.title);
  for(const l of adapter.lessons)option($("lesson"),l.id,l.title);
  $("scenario").value="general-office";$("lesson").value="sum";
  for(const id of ["scenario","lesson","mode"])$(id).addEventListener("change",start);
  $("reset").addEventListener("click",start);
  const dirty=()=>{if(!pendingCheckpoint)msg("draft-status","Current worksheet or quiz selection has unsaved changes. Save explicitly to retain this draft.");};
  for(const id of ["formula","value-0","value-1","value-2"])$(id).addEventListener("input",dirty);
  $("choices").addEventListener("change",dirty);
  $("apply").addEventListener("click",()=>{
    try{const result=engine.evaluate($("formula").value,values());msg("calculation","Preview only: "+(result.error??result.result));}
    catch(e){msg("calculation",e.message);}
  });
  $("submit").addEventListener("click",()=>{
    const input={...choice(),values:values(),formula:$("formula").value};
    submit(()=>adapter.formula(input));
  });
  $("quiz").addEventListener("click",()=>{
    const picked=$("choices").querySelector("input:checked");
    if(!picked){msg("quiz-feedback","Choose an answer first. Nothing recorded.");return;}
    const input={...choice(),selectedChoice:Number(picked.value)};
    submit(()=>adapter.quiz(input));
  });
  $("mark").addEventListener("click",()=>reading(true,false));$("unmark").addEventListener("click",()=>reading(false,false));
  $("resolve-mark").addEventListener("click",()=>reading(true,true));$("resolve-unmark").addEventListener("click",()=>reading(false,true));
  $("retry").addEventListener("click",()=>run(async()=>handleSave(await saver.retry())));
  $("export-pending").addEventListener("click",()=>{
    if(!saver.pending)return;
    const a=downloadLink(JSON.stringify({format:"commonplace-learning-unconfirmed",version:1,event:saver.pending}),
      "unconfirmed-"+saver.pending.record.event_id+".json");
    document.body.append(a);a.click();a.remove();
    msg("save-status","Unconfirmed submission copy offered for download. This is not a complete journal backup or a confirmed save.");
  });
  $("release-confirm").addEventListener("change",lock);
  $("release").addEventListener("click",()=>{
    if(!saver.pending||!$("release-confirm").checked)return;
    saver.discardAfterExport(saver.pending.digest);$("release-confirm").checked=false;
    msg("save-status","Pending in-memory submission released by your choice; saved journal records were not deleted.");
    run(refresh);
  });
  $("refresh").addEventListener("click",()=>run(refresh,"coverage"));
  $("save-draft").addEventListener("click",saveDraft);
  $("load-draft").addEventListener("click",()=>run(loadDraft,"draft-status"));
  $("copy-draft").addEventListener("click",copyDraft);
  $("release-draft").addEventListener("click",()=>{
    if(!pendingCheckpoint)return;
    pendingCheckpoint=null;
    msg("draft-status","Unconfirmed save request released. Current inputs remain; an earlier commit may still exist. Export a copy or load the saved version before replacing it.");lock();
  });
  $("backup").addEventListener("click",prepareBackup);
  $("resume-export").addEventListener("click",resumeExport);
  $("prepare-set").addEventListener("click",()=>run(prepareSelectedSet,"backup-status"));
  for(const id of ["capture-id","export-size"])$(id).addEventListener("change",()=>{clearExportPlan();msg("backup-status","Resume the original capture with the chosen set size before preparing files.");lock();});
  $("export-set").addEventListener("change",()=>{clearDownloads();msg("backup-status","Prepare the selected set. Previously generated links are released; keep every downloaded file.");});
  $("reopen-recovery").addEventListener("click",reopenRecovery);
  $("recover-progress").addEventListener("click",recoveredProgress);
  $("copy-recovered-confirm").addEventListener("change",lock);
  $("copy-recovered").addEventListener("click",copyCheckpoint);
  $("backup-files").addEventListener("change",()=>run(async()=>{
    selectedBackup=null;msg("restore-source","");msg("restore-status","");resetRecoveryView();
    selectedBackup=await chooseRecoverySets($("backup-files").files);
    msg("restore-source","Selected source installation: "+selectedBackup.scope.installation_id+
      ". Local recovery installation: "+scope.installation_id+". "+selectedBackup.sets.length+" manifest(s), "+selectedBackup.selectedParts+" part file(s) selected.");
  },"restore-status"));
  $("restore").addEventListener("click",restore);
  $("more-recovered").addEventListener("click",()=>run(recoveredPage,"restore-status"));
  msg("scope","Personal review installation "+scope.installation_id+" · local device only");
  start();
  try{await restoreResume();}catch(e){
    check();msg("draft-status","Saved draft or resume could not be verified. Existing records retained; learning history remains available. "+String(e?.message??e));
  }
  await refresh();$("workspace").hidden=false;
}
window.addEventListener("pagehide",()=>{controller.abort();journal?.close();reviewStage?.close();clearDownloads();},{once:true});
init().catch(e=>{msg("fatal","Review unavailable. Existing records were not cleared. "+String(e?.message??e));$("fatal").hidden=false;});
