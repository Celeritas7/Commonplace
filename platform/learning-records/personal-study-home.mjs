// Standalone device-local progress, backup and isolated recovery. There is no
// account writer, network transport, legacy adoption or practice demo here.
import {openLearningRecords} from "./companion-store.mjs";
import {openRecoveryStaging} from "./recovery-staging.mjs";
import {EXPORT_LINK_BYTES} from "./personal-export-plan.mjs";
import {readRecoveredPersonalProgress,compareRecoveredCheckpoint,copyRecoveredCheckpoint} from "./personal-recovered.mjs";
import {canCopyPersonalCheckpoint} from "./personal-checkpoints.mjs";
import {readPersonalProgress} from "./personal-progress.mjs";
import {manifestFilename,partFilename,chooseRecoverySets} from "./personal-backup-files.mjs";
import {personalStudyRuntime as runtime} from "./personal-device-runtime.mjs";

const $=id=>document.getElementById(id);
const msg=(id,text)=>{$(id).textContent=text;};
const node=(tag,text)=>{const value=document.createElement(tag);if(text!==undefined)value.textContent=text;return value;};
const contexts={"general-office":"General office","jp-ph-trade":"Japan–Philippines trade","ph-customer-quote":"Philippine customer quote","mechanical-engineering":"Mechanical engineering","monthly-expenses":"Monthly expenses"};
const families=[
  ["section1","Worksheet basics","Section_1_Study.html"],["f1","Formula foundations","Section_2_Study.html"],
  ["f2","Cell references","Section_3_Study.html"],["table","Tables","Section_4_Study.html"],
  ["decision","IF decisions","Section_5_Study.html"],["conditional","Conditional formatting","Section_5_Conditional_Formatting.html"],
  ["lookup","Lookups","Section_5_Lookups.html"],["summary","Conditional summaries","Section_6_Study.html"],
  ["pivot","PivotTables","Section_6_PivotTables.html"],["chart","Charts","Section_6_Charts.html"],
  ["import","Data import","Section_7_Study.html"],["transform","Transform data","Section_7_Transform.html"],
  ["combine","Combine sources","Section_7_Combine.html"],["query","Query refresh","Section_7_Refresh.html"],
  ["output","Query output","Section_7_Refresh.html"]
];
const controller=new AbortController(),signal=controller.signal,urls=[];
let scope,journal,progress,working=false,selectedBackup,stage,recoveryId,recoveryCursor=0;
let exportPlan=null,recoveryDecision=null,recoveryReady=false;
const check=()=>{runtime.check();if(signal.aborted)throw Error(runtime.closed);};
const recoveryGuard={signal,assertActive:()=>{check();return true;}};
function option(select,value,title){const o=node("option",title);o.value=value;select.append(o);}
function lock(){
  const blocked=working||!journal||signal.aborted;
  for(const id of ["scenario","refresh","backup","backup-files","capture-id","export-size","resume-export","recovery-source-id","recovery-capture-id","reopen-recovery"])
    $(id).disabled=blocked;
  for(const id of ["export-set","prepare-set"])$(id).disabled=blocked||!exportPlan;
  $("restore").disabled=blocked||!selectedBackup;
  for(const id of ["recover-progress","more-recovered"])$(id).disabled=blocked||!recoveryReady;
  $("copy-recovered-confirm").disabled=blocked||!recoveryDecision;
  $("copy-recovered").disabled=blocked||!recoveryDecision||recoveryDecision.comparison.disposition!=="vacant"||
    !canCopyPersonalCheckpoint(recoveryDecision.recovered.checkpoint)||!$("copy-recovered-confirm").checked;
  for(const button of $("recovered").querySelectorAll("button"))button.disabled=blocked||!recoveryReady;
}
async function run(work,report){
  if(working||!journal||signal.aborted)return;
  working=true;lock();
  try{check();await work();check();}catch(e){if(!signal.aborted)msg(report,String(e?.message??e));}
  finally{working=false;lock();}
}
function resultLine(item){
  return (contexts[item.scenario]??item.scenario)+" · "+item.lesson.replaceAll("-"," ")+" · "+item.mode+" · "+item.score+"/"+item.maxScore;
}
function renderProgress(){
  if(!progress)return;
  const selected=progress.targets.filter(t=>t.scenario===$("scenario").value),assessed=selected.filter(t=>["practice","assessment"].includes(t.kind));
  msg("curriculum-progress",assessed.filter(t=>t.independentPassed).length+" / "+assessed.length+" independent skills passed in this context.");
  const c=progress.counts;
  msg("counts","Saved across all contexts: "+c.guided+" guided attempts · "+c.independent+" independent attempts · "+c.quiz+" quiz attempts · "+c.guidedCompleted+" guide completions.");
  msg("coverage","Only confirmed records retained on this device are included. Reading marks, recovered history and older unverified assessments do not grant independent skill credit. "+
    (c.collisionVariants||c.unsupported?c.collisionVariants+" collided variants and "+c.unsupported+" unsupported records need review.":""));
  $("curriculum-rows").replaceChildren();
  for(const [family,title,page] of families){
    const targets=selected.filter(t=>t.family===family),skills=targets.filter(t=>["practice","assessment"].includes(t.kind));
    const tr=node("tr"),label=node("th"),link=node("a",title);label.scope="row";link.href=page;label.append(link);tr.append(label);
    tr.append(node("td",skills.filter(t=>t.independentPassed).length+" / "+skills.length));
    for(const key of ["guided","independent","quiz"])tr.append(node("td",String(targets.reduce((n,t)=>n+t[key],0))));
    $("curriculum-rows").append(tr);
  }
  $("history").replaceChildren();
  for(const item of progress.recent)$("history").append(node("li",resultLine(item)));
  if(!progress.recent.length)$("history").append(node("li","No supported saved submissions yet."));
}
async function refresh(){
  progress=await readPersonalProgress(journal,scope,{check});check();renderProgress();
  const row=await journal.readStudyCheckpoint("resume");check();
  $("resume-link").hidden=!row;
  if(row){
    const s=row.checkpoint.selection;
    msg("resume-status",s.lesson.replaceAll("-"," ")+" · "+contexts[s.scenario]+" · "+s.mode+" · "+s.view);
    $("resume-link").href=s.page;
  }else msg("resume-status","No saved resume place. Save a worksheet on a lesson page to continue it later.");
}
function clearDownloads(){while(urls.length)URL.revokeObjectURL(urls.pop());$("downloads").replaceChildren();}
function downloadLink(raw,name){
  const url=URL.createObjectURL(new Blob([raw],{type:"application/json"}));urls.push(url);
  const a=node("a",name);a.href=url;a.download=name;const li=node("li");li.append(a);$("downloads").append(li);
}
function clearExportPlan(){exportPlan=null;clearDownloads();$("export-set").replaceChildren();msg("export-coverage","");}
function renderExportPlan(plan){
  exportPlan=plan;$("capture-id").value=plan.captureId;$("export-set").replaceChildren();
  for(const set of plan.sets)option($("export-set"),String(set.index),"Set "+(set.index+1)+" of "+plan.sets.length+" · "+set.rows+" record(s)");
  $("export-set").value="0";
}
async function prepareSelectedSet(){
  if(!exportPlan)throw Error("Choose a captured backup first.");
  const set=exportPlan.sets[Number($("export-set").value)];
  if(!set)throw Error("Choose a valid backup set.");
  clearDownloads();msg("export-coverage","Set "+(set.index+1)+" / "+exportPlan.sets.length+" · Capture "+exportPlan.captureId);
  msg("backup-status","Preparing backup files…");
  const parts=[];let bytes=0;
  try{
    const result=await journal.exportCapture(exportPlan.captureId,{exportSetId:set.exportSetId,ranges:set.ranges,writePart:(p,raw)=>{
      check();bytes+=p.bytes;
      if(bytes>EXPORT_LINK_BYTES)throw Error("This set is too large to prepare download links. The original capture is retained; use smaller sets.");
      parts.push({name:partFilename(set.exportSetId,p.index),raw});
    }});check();
    downloadLink(result.manifestText,manifestFilename(set.exportSetId));
    for(const part of parts)downloadLink(part.raw,part.name);
    msg("backup-status","Backup files prepared: set "+(set.index+1)+" / "+exportPlan.sets.length+
      ". Save its manifest and every part, then prepare each remaining set. Prepared links do not confirm that the files were downloaded.");
  }catch(e){clearDownloads();throw e;}
}
async function prepareBackup(){
  clearExportPlan();msg("backup-status","Capturing your saved records…");
  const captureId=crypto.randomUUID();$("capture-id").value=captureId;
  await journal.captureRecovery({captureId});check();
  renderExportPlan(await journal.planPersonalExports(captureId,{maxRowsPerSet:Number($("export-size").value)}));
  await prepareSelectedSet();
}
async function resumeExport(){
  const id=$("capture-id").value.trim();clearExportPlan();msg("backup-status","Reading the original captured backup…");
  renderExportPlan(await journal.planPersonalExports(id,{maxRowsPerSet:Number($("export-size").value)}));
  await prepareSelectedSet();
}
function clearComparison(){
  recoveryDecision=null;$("copy-recovered-confirm").checked=false;$("recovery-compare").hidden=true;
  for(const id of ["compare-status","compare-active","compare-source"])msg(id,"");
}
function resetRecoveryView(){
  recoveryReady=false;recoveryCursor=0;clearComparison();$("recovered").replaceChildren();
  $("recovered-recent").replaceChildren();msg("recovery-progress","");$("more-recovered").hidden=true;
}
async function recoveredPage(){
  const page=await stage.readRecoveredPage(recoveryId,{after:recoveryCursor,limit:20});check();
  for(const row of page.rows){
    const li=node("li");
    if(row.stream==="progress-checkpoints"){
      const saved=JSON.parse(row.text),s=saved.checkpoint.selection;
      li.textContent="Saved "+saved.checkpoint.kind+" · "+s.lesson.replaceAll("-"," ")+" · "+contexts[s.scenario]+" · "+s.mode;
      const button=node("button","Compare saved "+saved.checkpoint.kind);button.type="button";button.className="secondary";
      button.addEventListener("click",()=>run(()=>compareCheckpoint(row.index),"compare-status"));li.append(" ",button);
    }else if(row.stream==="journal-variants"){
      const record=JSON.parse(row.text).sealed.record;
      li.textContent="Learning record · "+record.kind+" · "+row.classification;
    }else li.textContent="Archived source · "+row.classification;
    $("recovered").append(li);
  }
  recoveryCursor=page.next;$("more-recovered").hidden=page.complete;
}
async function showRecovery(prepared){
  recoveryId=prepared.capture_id;$("recovery-capture-id").value=recoveryId;
  $("recovery-source-id").value=prepared.source_scope.installation_id;
  let status=prepared;
  while(status.status!=="recovered-isolated"){
    check();msg("restore-status","Recovering verified records: "+status.next+" / "+status.total+".");
    status=await stage.promoteRecoveryNext(recoveryId);
  }
  check();resetRecoveryView();recoveryReady=true;
  const drafts=status.coverage["progress-checkpoints"];
  msg("restore-status","Recovered isolated history: "+status.totals.attemptVariants+" attempt variants; "+status.totals.factVariants+" learning facts. "+
    (drafts===null?"This older backup does not include saved worksheets.":drafts.count+" saved worksheet/resume alternatives.")+" Current learning history unchanged.");
  await recoveredPage();
}
async function restore(){
  if(!selectedBackup)throw Error("Choose the original backup files first.");
  resetRecoveryView();stage?.close();
  stage=await openRecoveryStaging({sourceScope:selectedBackup.scope,installationId:scope.installation_id,...recoveryGuard});
  const ids=[],incomplete=[];
  for(const set of selectedBackup.sets){
    check();msg("restore-status","Verifying backup set "+(ids.length+incomplete.length+1)+" / "+selectedBackup.sets.length+"…");
    const staged=await stage.stageBackup({manifestText:set.manifestText,readPart:set.readPart});
    if(staged.status==="integrity-verified")ids.push(staged.manifest_sha256);else incomplete.push(staged.reason);
  }
  if(incomplete.length){msg("restore-status","Recovery incomplete. Keep the original manifests and choose them again with the missing parts. "+incomplete.join(", "));return;}
  await showRecovery(await stage.prepareRecovery(ids));
}
async function reopenRecovery(){
  resetRecoveryView();stage?.close();
  stage=await openRecoveryStaging({sourceScope:{kind:"personal",installation_id:$("recovery-source-id").value.trim()},installationId:scope.installation_id,...recoveryGuard});
  await showRecovery(await stage.recoveryStatus($("recovery-capture-id").value.trim()));
}
async function recoveredProgress(){
  if(!recoveryReady)throw Error("Complete recovery first.");
  const p=await readRecoveredPersonalProgress(stage,recoveryId,{check}),c=p.counts;check();
  msg("recovery-progress","Recovered source only: "+c.guided+" guided attempts, "+c.independent+" independent attempts, "+c.quiz+" quiz attempts and "+c.guidedCompleted+
    " guide completions. "+c.collisionVariants+" collided variants and "+c.unsupported+" unsupported records excluded. Not added to current learning totals.");
  $("recovered-recent").replaceChildren();
  for(const item of p.recent)$("recovered-recent").append(node("li",resultLine(item)));
  if(!p.recent.length)$("recovered-recent").append(node("li","No eligible submitted attempts in this captured history."));
}
function renderComparison(result){
  recoveryDecision=result;$("recovery-compare").hidden=false;$("copy-recovered-confirm").checked=false;
  const summary=v=>v?JSON.stringify({revision:v.revision,savedAt:v.savedAt,selection:v.checkpoint.selection,state:v.checkpoint.state},null,2):"No saved checkpoint in this slot.";
  msg("compare-source",summary(result.recovered));msg("compare-active",summary(result.active));
  const disposition=result.comparison.disposition;
  msg("compare-status",disposition==="vacant"?"This saved slot is empty. You can explicitly copy the recovered alternative.":
    disposition==="already-present"?"The same saved contents already exist. No copy is required.":"Different saved work exists. Both versions remain available; replacement is refused.");
  if(!canCopyPersonalCheckpoint(result.recovered.checkpoint))msg("compare-status","This saved worksheet format cannot be restored by this version. The recovered original remains available.");
}
async function compareCheckpoint(index){
  clearComparison();$("recovery-compare").hidden=false;
  if(!recoveryReady)throw Error("Complete recovery first.");
  const result=await compareRecoveredCheckpoint({stage,captureId:recoveryId,index,journal,destinationScope:scope});check();renderComparison(result);
}
async function copyCheckpoint(){
  if(!recoveryDecision||!$("copy-recovered-confirm").checked)throw Error("Compare and confirm the recovered checkpoint first.");
  const decision={comparison:recoveryDecision.comparison,comparisonDigest:recoveryDecision.comparisonDigest};
  const result=await copyRecoveredCheckpoint({stage,journal,destinationScope:scope,decision,confirmed:true,writeId:crypto.randomUUID(),savedAt:new Date().toISOString()});check();
  if(result.status==="copied"){
    const receipt="Copied to a previously empty local slot. The recovered original and learning history are unchanged. Open the lesson and explicitly load the saved worksheet.";
    recoveryDecision=null;$("copy-recovered-confirm").checked=false;
    try{
      renderComparison(await compareRecoveredCheckpoint({stage,captureId:recoveryId,index:decision.comparison.index,journal,destinationScope:scope}));
      msg("compare-status",receipt);
    }catch(e){msg("compare-status",receipt+" The comparison could not refresh: "+e.message);}
    try{await refresh();}catch(e){msg("coverage","Saved work was copied, but progress could not refresh. "+e.message);}
  }else if(result.comparison){renderComparison(result.comparison);msg("compare-status","Saved work changed. Review the refreshed comparison; no existing checkpoint was replaced.");}
  else msg("compare-status","Copy not applied ("+result.status+"). Compare the saved work again before retrying.");
  $("copy-recovered-confirm").checked=false;
}
async function init(){
  runtime.check();scope=await runtime.openInstallation();check();
  journal=await openLearningRecords({scope,signal,assertActive:s=>{check();return runtime.assertScope(s,scope);}});
  for(const [value,title] of Object.entries(contexts))option($("scenario"),value,title);
  $("scenario").addEventListener("change",renderProgress);
  for(const [id,handler,report] of [["refresh",refresh,"coverage"],["backup",prepareBackup,"backup-status"],
    ["resume-export",resumeExport,"backup-status"],["prepare-set",prepareSelectedSet,"backup-status"],
    ["restore",restore,"restore-status"],["reopen-recovery",reopenRecovery,"restore-status"],
    ["recover-progress",recoveredProgress,"recovery-progress"],["more-recovered",recoveredPage,"restore-status"],
    ["copy-recovered",copyCheckpoint,"compare-status"]])$(id).addEventListener("click",()=>run(handler,report));
  for(const id of ["capture-id","export-size"])$(id).addEventListener("change",()=>{clearExportPlan();msg("backup-status","Resume the original capture with the selected set size before preparing files.");lock();});
  $("export-set").addEventListener("change",()=>{clearDownloads();msg("backup-status","Prepare the selected set. Keep every file already downloaded.");});
  $("copy-recovered-confirm").addEventListener("change",lock);
  $("backup-files").addEventListener("change",()=>run(async()=>{
    selectedBackup=null;resetRecoveryView();msg("restore-source","");msg("restore-status","");
    const selection=await chooseRecoverySets($("backup-files").files);check();selectedBackup=selection;
    msg("restore-source",selection.sets.length+" manifest(s) and "+selection.selectedParts+" part file(s) selected from one device backup.");
  },"restore-status"));
  try{await refresh();}catch(e){
    check();msg("coverage","Saved history could not be fully verified. Existing records were retained, and backup and recovery remain available. "+e.message);
    msg("resume-status","Saved resume place could not be loaded. Existing saved worksheets were retained.");
  }
  check();
  msg("scope","Study records are stored in this browser on this device. They are not synced to an account.");
  $("workspace").hidden=false;lock();
}
window.addEventListener("pagehide",event=>{
  if(event.persisted)return;
  controller.abort();journal?.close();stage?.close();clearDownloads();
});
window.addEventListener("pageshow",event=>{if(event.persisted&&!working)void run(refresh,"coverage");});
lock();
init().catch(e=>{if(!signal.aborted){msg("fatal",runtime.unavailable+" "+String(e?.message??e));$("fatal").hidden=false;}controller.abort();journal?.close();stage?.close();lock();});
