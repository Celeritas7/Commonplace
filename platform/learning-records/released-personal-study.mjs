// R4-2F: bridge the actual released F1/F2 editors to the existing personal
// journal, only in explicit synthetic loopback review. No hosted activation,
// central ownership, automatic legacy adoption or network delivery.
import {openLearningRecords} from "./companion-store.mjs";
import {createF1Adapter,createF1SaveController} from "./personal-f1.mjs";
import {createF2Adapter} from "./personal-study-adapters.mjs";
import {createPersonalFactAdapter} from "./personal-progress-facts.mjs";
import {readPersonalProgress,personalStudySelection} from "./personal-progress.mjs";
import {canonicalRecordJSON} from "./record-contracts.mjs";
import {createStudyCheckpoint,studyCheckpointSlot,checkpointToken} from "./personal-checkpoints.mjs";
import {requireLoopbackReview,openReviewInstallation,assertSameReviewScope} from "./personal-review-files.mjs";

const fail=message=>{throw Error(message);};
export function requireReleasedReview(locationValue=globalThis.location){
  requireLoopbackReview(locationValue);
  if(new URLSearchParams(locationValue.search).get("r4-review")!=="1")fail("Explicit local review selection required.");
}
function element(tag,text){
  const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;
}
const reviewRuntime=Object.freeze({
  check:requireReleasedReview,openInstallation:openReviewInstallation,assertScope:assertSameReviewScope,
  title:"Local persistent study review",opening:"Opening local review…",
  intro:"Development review only — device-local, not an account. The original session display below is separate; only a confirmed local receipt means a durable submission. Do not enter real personal data.",
  backupLabel:"Open local backup and recovery review",backupHref:"../../platform/tests/fixtures/excel-personal-f1-review.html",
  closed:"Local review closed. Reopen the lesson.",ready:"Local review ready. No cloud history or account changes.",
  unavailable:"Local review unavailable; no durable submission enabled.",otherPage:"Open that lesson in local review mode before resuming."
});
export async function attachReleasedPersonalStudy({family,engine,scenarios,selection,readDraft,restore,runtime=reviewRuntime}){
  runtime.check();
  if(!["f1","f2"].includes(family))fail("Unsupported released controller.");
  const aborter=new AbortController(),signal=aborter.signal;
  const check=()=>{runtime.check();if(signal.aborted)fail(runtime.closed);};
  const panel=element("section");panel.className="panel";panel.id="r4-released-review";panel.setAttribute("aria-labelledby","r4-review-title");
  const heading=element("h2",runtime.title);heading.id="r4-review-title";
  const status=element("p",runtime.opening);status.id="r4-review-status";status.setAttribute("role","status");
  const progressText=element("p","Local history not loaded.");progressText.id="r4-review-progress";
  const resumeText=element("p","No resume place loaded.");resumeText.id="r4-review-resume-status";
  const controls=element("div");controls.className="actions";
  const confirmLabel=element("label"),confirm=element("input");confirm.type="checkbox";confirm.id="r4-review-confirm-load";
  confirmLabel.append(confirm,document.createTextNode(" Replace current unsaved editor inputs when explicitly loading a saved worksheet."));
  const backup=element("a",runtime.backupLabel);backup.href=new URL(runtime.backupHref,location.href).href;backup.target="_blank";backup.rel="noopener";
  panel.append(heading,element("p",runtime.intro),status,progressText,resumeText,confirmLabel,controls,backup);
  (document.querySelector("main")||document.body).prepend(panel);
  let journal,scope,adapter,saver,facts,progress,resumeRow,working=false,pendingDraft=null,exportedPending=false;
  const observed=new Map();
  const buttons={};
  function button(id,label,handler){
    const b=element("button",label);b.type="button";b.className="secondary";b.id="r4-review-"+id;
    b.addEventListener("click",handler);controls.append(b);buttons[id]=b;return b;
  }
  const say=text=>{status.textContent=text;};
  function current(){
    const s=selection(),exact=personalStudySelection(s.lesson,s.scenario,s.mode,s.view);
    if(exact.family!==family)fail("Controller selection changed.");return s;
  }
  function available(){return !!saver&&!working&&!saver.pending&&!pendingDraft&&!signal.aborted;}
  function lock(){
    const busy=!saver||working||signal.aborted;
    for(const [id,b] of Object.entries(buttons))b.disabled=busy||(!["retry","export","release","save-draft"].includes(id)&&!!(saver?.pending||pendingDraft));
    buttons.retry.disabled=busy||!saver?.pending;
    buttons["save-draft"].disabled=busy||!!saver?.pending;
    buttons["save-draft"].textContent=pendingDraft?"Retry original worksheet save":"Save worksheet and resume";
    buttons.release.disabled=busy||!exportedPending||!saver?.pending;
    buttons.load.disabled||=!confirm.checked;
    buttons.resume.disabled||=!confirm.checked;
    const t=progress?.targets.find(t=>t.family===family&&t.lesson===selection().lesson&&t.scenario===selection().scenario);
    for(const id of ["mark","unmark"])buttons[id].disabled||=!t||["review-required","not-applicable"].includes(t.reading);
  }
  function render(){
    if(!progress){lock();return;}
    const s=current(),targets=progress.targets.filter(t=>t.family===family),context=targets.filter(t=>t.scenario===s.scenario),t=context.find(t=>t.lesson===s.lesson);
    const sum=key=>targets.reduce((n,x)=>n+x[key],0);
    progressText.textContent=context.filter(x=>x.independentPassed).length+" / "+context.length+" independent skills passed in "+s.scenario+
      " · Saved guided tasks: "+sum("guided")+" · Independent attempts: "+sum("independent")+" · Quiz attempts: "+sum("quiz")+
      " · Reading: "+(t?.reading??"unavailable")+" · Local journal through "+progress.upper+
      " · "+progress.counts.collisionVariants+" collided variants; "+progress.counts.unsupported+" unsupported records."+
      (t?.latestIndependent?" Latest independent: "+t.latestIndependent.score+"/"+t.latestIndependent.maxScore+".":"")+
      (t?.bestIndependent?" Best independent: "+t.bestIndependent.score+"/"+t.bestIndependent.maxScore+".":"");
    resumeText.textContent=resumeRow?"Saved place: "+resumeRow.checkpoint.selection.lesson+" / "+resumeRow.checkpoint.selection.scenario+" / "+resumeRow.checkpoint.selection.mode+" / "+resumeRow.checkpoint.selection.view+".":"No saved resume place.";
    lock();
  }
  async function refresh(){
    progress=await readPersonalProgress(journal,scope,{check});check();render();
  }
  async function refreshAfterReceipt(){
    try{await refresh();}catch(e){progress=null;progressText.textContent="Saved receipt retained; progress refresh failed. Select Refresh local history. "+e.message;}
  }
  async function run(work){
    if(working||signal.aborted||!saver)return;
    working=true;lock();
    try{check();await work();}catch(e){say("Not confirmed: "+String(e?.message??e));}
    finally{working=false;lock();}
  }
  async function receipt(result){
    if(result.status==="saved-local"||result.status==="saved-conflict"){
      exportedPending=false;say(result.status==="saved-local"?"Saved on this device; cloud history not enabled.":"Saved as a collision variant; review required. Cloud history not enabled.");
      await refreshAfterReceipt();
    }else{
      exportedPending=false;say("Save unconfirmed. Retry the same frozen submission or export its recovery copy before leaving. "+result.error);
    }
  }
  function submit(kind,evidence){
    if(!available())return;
    const frozen=structuredClone(evidence);
    void run(async()=>{
      say("Saving the explicit submission…");
      await receipt(await saver.submit(()=>kind==="quiz"?adapter.quiz(frozen):family==="f1"?adapter.formula(frozen):adapter.assessment(frozen)));
    });
  }
  function offerCopy(data,name){
    const a=element("a"),url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:"application/json"}));
    a.href=url;a.download=name;document.body.append(a);
    try{a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
  }
  function draft(){return createStudyCheckpoint({kind:"draft",...current(),state:readDraft()});}
  function signature(){return canonicalRecordJSON(draft());}
  function slot(s){return studyCheckpointSlot("draft",s.lesson,s.scenario,s.mode);}
  async function loadSelection(s,editorBefore){
    if(!confirm.checked)fail("Confirm replacement of current unsaved editor inputs.");
    const key=slot(s),row=await journal.readStudyCheckpoint(key);check();
    if(!confirm.checked||signature()!==editorBefore)fail("Editor or confirmation changed during the read. Current inputs retained; review again.");
    if(row){restore(row.checkpoint.selection,row.checkpoint.state);}
    else{restore(s,null);}
    observed.set(key,checkpointToken(row));confirm.checked=false;
    say(row?"Saved worksheet loaded explicitly. No attempt was created.":"No saved worksheet in that slot; opened the selected lesson.");
    render();
  }
  button("refresh","Refresh local history",()=>run(async()=>{resumeRow=await journal.readStudyCheckpoint("resume");await refresh();say("Local history refreshed.");}));
  button("retry","Retry same submission",()=>run(async()=>{if(!saver.pending)fail("No pending submission.");await receipt(await saver.retry());}));
  button("export","Export recovery copy",()=>{
    if(!saver||working)return;
    try{
      if(saver.pending){offerCopy({format:"commonplace-unconfirmed-learning-event",version:1,event:saver.pending},"excel-unconfirmed-"+saver.pending.record.event_id+".json");exportedPending=true;}
      else offerCopy({format:"commonplace-unsaved-study-draft",version:1,checkpoint:pendingDraft?.[0].checkpoint??draft()},"excel-unsaved-draft-"+crypto.randomUUID()+".json");
      say("Recovery copy offered for download. Keep it; this is not confirmation of a save or a complete backup.");lock();
    }catch(e){say("Copy not prepared: "+e.message);}
  });
  button("release","Release exported pending submission",()=>{
    if(!exportedPending||!saver?.pending||working)return;
    if(!window.confirm("Have you saved the recovery copy? Releasing this pending submission cannot confirm whether it was committed."))return;
    saver.discardAfterExport(saver.pending.digest);exportedPending=false;say("Pending submission released after explicit confirmation. No durable receipt claimed.");lock();
  });
  button("save-draft","Save worksheet and resume",()=>run(async()=>{
    if(saver.pending)fail("Resolve the pending submission first.");
    if(!pendingDraft){
      const c=draft(),key=slot(c.selection);
      if(!observed.has(key)){
        const row=await journal.readStudyCheckpoint(key);
        if(row){say("A saved worksheet already exists. Export current unsaved inputs if needed, then explicitly load the saved worksheet before replacing it.");return;}
        observed.set(key,null);
      }
      const at=new Date().toISOString();
      pendingDraft=[{checkpoint:c,expected:observed.get(key),writeId:crypto.randomUUID(),savedAt:at},
        {checkpoint:createStudyCheckpoint({kind:"resume",...c.selection}),expected:checkpointToken(resumeRow),writeId:crypto.randomUUID(),savedAt:at}];
    }
    say("Saving worksheet and resume…");
    const result=await journal.saveStudyCheckpoints(pendingDraft);
    const key=slot(pendingDraft[0].checkpoint.selection);pendingDraft=null;
    if(result.status==="stale"){observed.delete(key);say("Saved worksheet or resume changed in another tab. Current editor inputs retained. Export a copy, refresh, and explicitly load before saving.");return;}
    if(!["saved","duplicate"].includes(result.status))fail("Unconfirmed worksheet receipt.");
    const row=result.rows.find(r=>r.checkpoint.kind==="draft");resumeRow=result.rows.find(r=>r.checkpoint.kind==="resume");
    observed.set(key,checkpointToken(row));say("Worksheet and resume saved on this device. No assessment was submitted.");render();
  }));
  button("load","Load saved worksheet",()=>run(()=>loadSelection(current(),signature())));
  button("resume","Resume saved place",()=>run(async()=>{
    const before=signature(),row=await journal.readStudyCheckpoint("resume");check();resumeRow=row;if(!row){say("No saved resume place.");return;}
    const s=row.checkpoint.selection;
    if(s.family!==family){say("Saved place is in "+s.page+". "+runtime.otherPage);render();return;}
    await loadSelection(s,before);
  }));
  for(const [id,marked] of [["mark",true],["unmark",false]])button(id,marked?"Mark lesson as studied":"Mark lesson as not studied",()=>run(async()=>{
    if(!progress)fail("Refresh local history first.");
    const s=current(),t=progress.targets.find(x=>x.family===family&&x.lesson===s.lesson&&x.scenario===s.scenario);
    if(!t||["review-required","not-applicable"].includes(t.reading))fail("Reading evidence requires review.");
    await receipt(await saver.submit(()=>facts.reading({lesson:s.lesson,scenario:s.scenario,marked,heads:t.heads,resolve:t.reading==="conflict"}),progress.upper));
  }));
  button("archive","Archive legacy checklist (no credit)",()=>run(async()=>{
    const raw=localStorage.getItem("commonplace_excel_preview_v1");
    if(raw===null){say("No legacy checklist on this origin.");return;}
    await journal.capturePersonalSource({origin:"personal-preview-checklist",locator:"localStorage:commonplace_excel_preview_v1",raw});
    say("Original checklist archived without adoption or assessment credit. Original localStorage value unchanged.");
  }));
  confirm.addEventListener("change",lock);
  // A history-cache suspension retains the live editor and frozen retries.
  // Closing them here would restore a ready-looking but unusable page on Back.
  window.addEventListener("pagehide",event=>{if(!event.persisted){aborter.abort();journal?.close();}});
  window.addEventListener("pageshow",event=>{
    if(event.persisted&&available())void run(async()=>{resumeRow=await journal.readStudyCheckpoint("resume");await refresh();});
  });
  lock();
  try{
    scope=await runtime.openInstallation();check();
    journal=await openLearningRecords({scope,signal,assertActive:s=>{check();return runtime.assertScope(s,scope);}});
    adapter=(family==="f1"?createF1Adapter:createF2Adapter)({scope,engine,scenarios});
    facts=createPersonalFactAdapter({scope});saver=createF1SaveController({scope,journal,check});
    resumeRow=await journal.readStudyCheckpoint("resume");
    await refresh();say(runtime.ready);
  }catch(e){
    aborter.abort();journal?.close();say(runtime.unavailable+" "+e.message);lock();throw e;
  }
  return Object.freeze({available,submitAssessment:e=>submit("assessment",e),submitQuiz:e=>submit("quiz",e),selectionChanged:render});
}
