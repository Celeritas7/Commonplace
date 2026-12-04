// Test-only local review of real F1 content, journal writes and recovery.
import { openLearningRecords } from "../../learning-records/companion-store.mjs";
import { openRecoveryStaging } from "../../learning-records/recovery-staging.mjs";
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
async function prepareBackup(){
  return run(async()=>{
    clearDownloads();msg("backup-status","Capturing local review history…");
    const captureId=crypto.randomUUID(),exportSetId=crypto.randomUUID(),parts=[];
    let bytes=0;
    await journal.captureRecovery({captureId});
    try{
      const result=await journal.exportCapture(captureId,{exportSetId,writePart:(p,raw)=>{
        bytes+=p.bytes;
        // Keep browser download-link memory bounded. Never truncate or
        // announce a complete set when the preview UI cannot hold it.
        if(bytes>64*1024*1024)throw Error("Review download-link limit reached; original journal retained.");
        parts.push({name:partFilename(exportSetId,p.index),raw});
      }});
      for(const p of parts){const node=document.createElement("li");downloadLink(p.raw,p.name,node);$("downloads").append(node);}
      const node=document.createElement("li");downloadLink(result.manifestText,manifestFilename(exportSetId),node);$("downloads").prepend(node);
      msg("backup-status","Backup files prepared. Save the manifest and every listed part. File preparation is not confirmation of download or complete lifetime history.");
    }catch(e){clearDownloads();throw e;}
  },"backup-status");
}
async function restore(){
  return run(async()=>{
    if(!selectedBackup)throw Error("Choose the original backup files first.");
    if(reviewStage)reviewStage.close();
    reviewStage=await openRecoveryStaging({sourceScope:selectedBackup.scope,installationId:scope.installation_id,...guard});
    const ids=[],incomplete=[];
    for(const set of selectedBackup.sets){
      check();
      msg("restore-status","Verifying set "+(ids.length+incomplete.length+1)+" / "+selectedBackup.sets.length+"…");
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
    recoveryId=prepared.capture_id;recoveryCursor=0;
    let status=prepared;
    while(status.status!=="recovered-isolated"){
      check();msg("restore-status","Restore in progress: "+status.next+" / "+status.total+" records.");
      status=await reviewStage.promoteRecoveryNext(recoveryId);
    }
    $("recovered").replaceChildren();
    const drafts=status.coverage["progress-checkpoints"];
    msg("restore-status","Recovered isolated history: "+status.totals.attemptVariants+" attempt variants; "+
      status.totals.factVariants+" learning facts. "+(drafts===null?"Older backup: worksheet and resume coverage not included.":drafts.count+" saved worksheet/resume alternatives.")+" Current learning journal unchanged.");
    await recoveredPage();
  },"restore-status");
}
async function recoveredPage(){
  const page=await reviewStage.readRecoveredPage(recoveryId,{after:recoveryCursor,limit:20});
  for(const r of page.rows){
    // Render a concise metadata preview, not arbitrary source contents.
    let detail=r.classification;
    if(r.stream==="journal-variants"){
      const v=JSON.parse(r.text);
      detail+=" · "+v.sealed.record.kind+" · "+v.sealed.record.event_id;
    }else if(r.stream==="progress-checkpoints"){
      const v=JSON.parse(r.text),s=v.checkpoint.selection;
      detail+=" · "+v.checkpoint.kind+" · "+s.lesson+" · "+s.scenario+" · "+s.mode+" · revision "+v.revision;
    }
    li($("recovered"),r.stream+" · "+detail);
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
  $("backup-files").addEventListener("change",()=>run(async()=>{
    selectedBackup=null;msg("restore-source","");msg("restore-status","");$("recovered").replaceChildren();$("more-recovered").hidden=true;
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
