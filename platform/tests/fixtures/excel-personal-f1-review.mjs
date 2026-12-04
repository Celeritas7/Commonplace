// Test-only local review of real F1 content, journal writes and recovery.
import { openLearningRecords } from "../../learning-records/companion-store.mjs";
import { openRecoveryStaging } from "../../learning-records/recovery-staging.mjs";
import { createF1Adapter, createF1SaveController, readF1Progress } from "../../learning-records/personal-f1.mjs";
import { requireLoopbackReview, openReviewInstallation, assertSameReviewScope,
  manifestFilename, partFilename, chooseRecoverySets } from "../../learning-records/personal-review-files.mjs";

const $=id=>document.getElementById(id);
const msg=(id,value)=>{$(id).textContent=value;};
const controller=new AbortController(),signal=controller.signal;
let journal,scope,adapter,saver,progress,exercise,working=false,selectedBackup,reviewStage,recoveryId,recoveryCursor=0;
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
  const pending=!!saver?.pending,blocked=working||pending;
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
}
function renderProgress(){
  const c=choice(),target=currentTarget();
  if(!progress||!target){lock();return;}
  const targets=progress.targets.filter(t=>t.scenario===c.scenario);
  const passed=targets.filter(t=>t.independentPassed).length;
  $("progress").value=passed;
  msg("skill-heading",passed+" / 5 independent formula skills passed in this context (plan v1)");
  $("skills").replaceChildren();
  for(const t of targets){
    const latest=t.latestIndependent?" · latest "+t.latestIndependent.score+"/"+t.latestIndependent.maxScore:"";
    li($("skills"),t.lesson.toUpperCase()+" — "+(t.independentPassed?"Passed":"Not yet passed")+latest);
  }
  msg("reading-status","Reading: "+target.reading.replaceAll("-"," "));
  msg("counts","Saved guided tasks: "+progress.guided+" · Independent attempts: "+progress.independent+" · Quiz attempts: "+progress.quiz);
  msg("coverage","Local review history through checkpoint "+progress.upper+
    ". "+progress.collisionVariants+" collided variants; "+progress.unsupported+" unsupported records; "+progress.other+" other records. Not a cloud or lifetime-history claim.");
  $("history").replaceChildren();
  for(const item of progress.recent)li($("history"),item.scenario+" · "+item.lesson.toUpperCase()+" · "+item.mode+
    " · "+item.score+"/"+item.maxScore);
  if(!progress.recent.length)li($("history"),"No supported saved submissions yet.");
  if(target.latestQuiz)msg("quiz-feedback","Latest saved quiz: "+target.latestQuiz.score+"/"+target.latestQuiz.maxScore);
  lock();
}
function start(){
  const c=choice();exercise=adapter.exercise(c.lesson,c.scenario,c.mode);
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
  progress=await readF1Progress(journal,adapter,{check});renderProgress();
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
    msg("restore-status","Recovered isolated history: "+status.totals.attemptVariants+" attempt variants; "+
      status.totals.factVariants+" learning facts. Current learning journal unchanged.");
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
  start();await refresh();$("workspace").hidden=false;
}
window.addEventListener("pagehide",()=>{controller.abort();journal?.close();reviewStage?.close();clearDownloads();},{once:true});
init().catch(e=>{msg("fatal","Review unavailable. Existing records were not cleared. "+String(e?.message??e));$("fatal").hidden=false;});
