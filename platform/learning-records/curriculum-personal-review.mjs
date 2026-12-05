// R4-2H: local candidate-only bridge for the remaining curriculum controllers.
// Uses the existing journal, exact adapters and immutable receipt/retry path.
// Every enabled controller reconstructs its draft before replacing live state.
// No hosted or central-account writer.
import {openLearningRecords} from "./companion-store.mjs";
import {createF1SaveController} from "./personal-f1.mjs";
import {createAdvancedAdapter,createQueryStudyAdapter} from "./personal-advanced.mjs";
import {createSection1Adapter} from "./personal-study-adapters.mjs";
import {reconstructTableDraft,encodeTableDraft} from "./table-draft.mjs";
import {reconstructSection1Guide} from "./section1-drafts.mjs";
import {createPersonalFactAdapter,createSection1GuideSession} from "./personal-progress-facts.mjs";
import {readPersonalProgress} from "./personal-progress.mjs";
import {canonicalRecordJSON} from "./record-contracts.mjs";
import {createStudyCheckpoint,studyCheckpointSlot,checkpointToken,validateRestorableAdvancedDraft} from "./personal-checkpoints.mjs";
import {openReviewInstallation,assertSameReviewScope,requireLoopbackReview} from "./personal-review-files.mjs";

const fail=m=>{throw Error(m);};
const same=(a,b)=>canonicalRecordJSON(a)===canonicalRecordJSON(b);
const node=(tag,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;};
function guard(){
  requireLoopbackReview();
  if(new URLSearchParams(location.search).get("r4-review")!=="1")fail("Explicit local review required.");
}
const reviewRuntime=Object.freeze({
  check:guard,openInstallation:openReviewInstallation,assertScope:assertSameReviewScope,
  title:"Local persistent curriculum review",opening:"Opening local review…",
  intro:"Development review with fictional practice records only. Scores are self-assessments; only confirmed receipts are saved. No account or cloud sync.",
  backupLabel:"Open local backup and recovery review",backupHref:"excel-personal-recovery-review.html",
  closed:"Local review closed.",ready:"Local curriculum review ready. No cloud history or account changes.",
  unavailable:"Local review unavailable; no durable submission enabled.",otherPage:"Open that lesson in local review mode before resuming."
});
export async function attachCurriculumPersonalReview({family,engine,scenarios,selection,assessmentLessons,guidedLessons,guidedEngine,output,draftController=null,runtime=reviewRuntime}){
  runtime.check();
  const ordinary=["table","decision","conditional","lookup","summary","pivot","chart","import","transform","combine"];
  if(!ordinary.includes(family)&&!["section1","query"].includes(family))fail("Unsupported curriculum review family.");
  const aborter=new AbortController(),signal=aborter.signal;
  const check=()=>{runtime.check();if(signal.aborted)fail(runtime.closed);};
  const panel=node("section");panel.className="panel";panel.id="r4-curriculum-review";panel.setAttribute("aria-labelledby","r4-curriculum-heading");
  const heading=node("h2",runtime.title);heading.id="r4-curriculum-heading";
  const status=node("p",runtime.opening);status.id="r4-curriculum-status";status.setAttribute("role","status");
  const counts=node("p","Local records not loaded.");counts.id="r4-curriculum-counts";
  const target=node("p","");target.id="r4-curriculum-target";
  const controls=node("div");controls.className="actions";
  const backup=node("a",runtime.backupLabel);backup.href=new URL(runtime.backupHref,location.href).href;
  backup.target="_blank";backup.rel="noopener";
  const topic=node("select");topic.setAttribute("aria-label","Reading topic");topic.id="r4-curriculum-reading-topic";
  if(family==="section1")for(const [value,label] of [["section1-cells","Cells and ranges"],["section1-sum","SUM formula"]]){
    const option=node("option",label);option.value=value;topic.append(option);
  }
  panel.append(heading,node("p",runtime.intro+(draftController?" Save worksheets explicitly before closing.":" Complex worksheet drafts remain session-only.")),status,counts,target);
  const resumeStatus=node("p","No saved resume place.");resumeStatus.id="r4-curriculum-resume-status";
  const confirmation=node("label"),confirm=node("input");confirm.type="checkbox";confirm.id="r4-curriculum-confirm-load";
  confirmation.append(confirm,document.createTextNode(" Explicitly replace current unsaved editor inputs when loading."));
  if(draftController)panel.append(resumeStatus,confirmation);
  if(family==="section1")panel.append(topic);
  panel.append(controls,backup);
  (document.querySelector("main")||document.body).prepend(panel);
  let journal,scope,saver,facts,adapter,progress,working=false,exported=false,guide=null;
  let pendingDraft=null,resumeRow=null,draftExported=false;
  const observed=new Map();
  const buttons={};
  function button(id,label,handler){
    const b=node("button",label);b.type="button";b.className="secondary";b.id="r4-curriculum-"+id;
    b.addEventListener("click",handler);controls.append(b);buttons[id]=b;return b;
  }
  const say=text=>{status.textContent=text;};
  const available=()=>!!saver&&!working&&!saver.pending&&!pendingDraft&&!signal.aborted;
  function readingTarget(){
    const current=selection();
    const lesson=family==="section1"?topic.value:current.lesson;
    const scenario=family==="section1"?null:current.scenario;
    return progress?.targets.find(t=>t.lesson===lesson&&t.scenario===scenario);
  }
  function lock(){
    for(const b of Object.values(buttons))b.disabled=!available();
    buttons.retry.disabled=!saver||working||!saver.pending||signal.aborted;
    buttons.export.disabled=buttons.retry.disabled;
    buttons.release.disabled=buttons.retry.disabled||!exported;
    if(draftController){
      buttons["save-draft"].disabled=!saver||working||!!saver.pending||signal.aborted;
      buttons["save-draft"].textContent=pendingDraft?"Retry original worksheet save":"Save worksheet and resume";
      buttons["export-draft"].disabled=!saver||working||!!saver.pending||signal.aborted;
      buttons["release-draft"].disabled=!pendingDraft||!draftExported||working||signal.aborted;
      buttons.load.disabled||=!confirm.checked;buttons.resume.disabled||=!confirm.checked;
    }
    const t=readingTarget();
    for(const id of ["mark","unmark"])buttons[id].disabled||=!t||["review-required","not-applicable"].includes(t.reading);
  }
  function render(){
    if(!progress){lock();return;}
    const c=progress.counts,s=selection(),families=family==="query"?["query","output"]:[family];
    if(draftController)resumeStatus.textContent=resumeRow?"Saved place: "+[resumeRow.checkpoint.selection.lesson,resumeRow.checkpoint.selection.scenario,resumeRow.checkpoint.selection.mode,resumeRow.checkpoint.selection.view].join(" / ")+".":"No saved resume place.";
    const familyTargets=progress.targets.filter(t=>families.includes(t.family)&&t.scenario===s.scenario);
    const assessed=familyTargets.filter(t=>["practice","assessment"].includes(t.kind));
    counts.textContent="All saved local records · Guided tasks: "+c.guided+" · Independent attempts: "+c.independent+
      " · Quiz attempts: "+c.quiz+" · Guide completions: "+c.guidedCompleted+" · Reading decisions: "+c.readingChanges+
      " · Journal through "+progress.upper+" · Unsupported: "+c.unsupported+" · Collided variants: "+c.collisionVariants;
    target.textContent=assessed.filter(t=>t.independentPassed).length+" / "+assessed.length+
      " independent targets passed in this context · Reading: "+(readingTarget()?.reading??"unavailable");
    const recent=progress.recent.find(t=>families.includes(t.family)&&t.scenario===s.scenario);
    if(recent)target.textContent+=" · Latest saved: "+recent.lesson+" / "+recent.mode+" / "+recent.score+"/"+recent.maxScore;
    lock();
  }
  async function refresh(){progress=await readPersonalProgress(journal,scope,{check});check();render();}
  async function run(work){
    if(working||signal.aborted||!saver)return;
    working=true;lock();
    try{check();await work();}catch(e){say("Not confirmed: "+String(e?.message??e));}
    finally{working=false;lock();}
  }
  async function receipt(result){
    exported=false;
    if(result.status==="saved-local"||result.status==="saved-conflict"){
      say(result.status==="saved-local"?"Saved on this device; cloud history not enabled.":"Saved collision variant; review required.");
      try{await refresh();}catch(e){progress=null;counts.textContent="Receipt retained; refresh local history. "+e.message;}
    }else say("Save unconfirmed. Retry the same frozen submission or export a recovery copy. "+result.error);
  }
  function submit(make,expectedUpper){
    if(!available()){say("Submission not saved. Finish the pending operation and retry explicitly.");return false;}
    void run(async()=>{say("Saving explicit learning evidence…");await receipt(await saver.submit(make,expectedUpper));});
    return true;
  }
  function checkedGrade(sealed,grade){
    if(!same(sealed.record.payload.recorded_outcome.grade,grade))fail("Saved evidence does not match the released displayed grade.");
    return sealed;
  }
  function assessment(evidence,grade){
    const selected=structuredClone(selection()),frozen=structuredClone(evidence),original=structuredClone(grade);
    return submit(async()=>checkedGrade(await adapter.assessment({...selected,evidence:frozen}),original));
  }
  function quiz(selectedChoices,displayedQuestions){
    const frozen=structuredClone({...selection(),selectedChoices,displayedQuestions});
    return submit(()=>adapter.quiz(frozen));
  }
  function sectionAssessment(record,state){
    const original=structuredClone(record),worksheet={cells:Object.fromEntries(Object.entries(state.cells).map(([k,v])=>[k,{...v}])),formula:state.formula};
    return submit(async()=>{
      if(await journal.readIdentity(original.attempt_id))fail("This assessment was already submitted. Start a new assessment to practise again.");
      check();
      const sealed=await adapter.assessment({lesson:original.assessment_id,scenario:original.scenario_id,state:worksheet,
        attemptId:original.attempt_id,startedAt:original.started_at,submittedAt:original.submitted_at});
      if(!same(sealed.record.payload.original,original))fail("Section 1 original recorded grade changed.");
      return sealed;
    });
  }
  function guideStarted(id,scenario){
    guide=null;
    if(!available()){say("Guide review not ready. Restart the guide after the pending operation.");return;}
    try{guide=createSection1GuideSession({scope,guide:id,scenario,scenarios,guidedLessons,guidedEngine});}
    catch(e){say("Guide not recorded: "+e.message);}
  }
  function guideAccepted(action,done){
    if(!guide)return;
    try{
      if(!guide.accept(action)||guide.done!==done){guide=null;fail("Released guide action sequence changed.");}
      if(done){const completed=guide;guide=null;submit(()=>completed.completion());}
    }catch(e){say("Guide not recorded: "+e.message);}
  }
  button("refresh","Refresh local history",()=>run(async()=>{if(draftController)resumeRow=await journal.readStudyCheckpoint("resume");await refresh();say("Local history refreshed.");}));
  button("retry","Retry same submission",()=>run(async()=>{await receipt(await saver.retry());}));
  button("export","Export unconfirmed submission",()=>{
    if(!saver?.pending||working)return;
    const event=saver.pending,a=node("a");
    const url=URL.createObjectURL(new Blob([JSON.stringify({format:"commonplace-unconfirmed-learning-event",version:1,event})],{type:"application/json"}));
    a.href=url;a.download="excel-unconfirmed-"+event.record.event_id+".json";document.body.append(a);
    try{a.click();exported=true;say("Recovery copy offered. This is not confirmation of a saved file or a journal receipt.");}
    finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);lock();}
  });
  button("release","Release exported pending submission",()=>{
    if(!saver?.pending||working||!exported)return;
    if(!window.confirm("Have you saved the recovery copy? Releasing cannot confirm whether the submission was committed."))return;
    saver.discardAfterExport(saver.pending.digest);exported=false;say("Pending submission released after explicit confirmation.");lock();
  });
  for(const [id,marked] of [["mark",true],["unmark",false]])button(id,marked?"Mark lesson as studied":"Mark lesson as not studied",()=>{
    const t=readingTarget();
    if(!t||["review-required","not-applicable"].includes(t.reading))return;
    submit(()=>facts.reading({lesson:t.lesson,scenario:t.scenario,marked,heads:t.heads,resolve:t.reading==="conflict"}),progress.upper);
  });
  button("archive","Archive legacy checklist (no credit)",()=>run(async()=>{
    const raw=localStorage.getItem("commonplace_excel_preview_v1");
    if(raw===null){say("No legacy checklist found.");return;}
    await journal.capturePersonalSource({origin:"personal-preview-checklist",locator:"localStorage:commonplace_excel_preview_v1",raw});
    say("Original checklist archived without adoption or credit. Original value unchanged.");
  }));

  if(draftController){
    const slot=s=>studyCheckpointSlot("draft",s.lesson,s.scenario,s.mode);
    function draft(){
      return validateRestorableAdvancedDraft(createStudyCheckpoint({kind:"draft",...selection(),state:draftController.read()}));
    }
    function signature(){return canonicalRecordJSON(draft());}
    function offerDraft(c){
      const a=node("a"),url=URL.createObjectURL(new Blob([JSON.stringify({format:"commonplace-unsaved-study-draft",version:1,checkpoint:c})],{type:"application/json"}));
      a.href=url;a.download="excel-unsaved-draft-"+crypto.randomUUID()+".json";document.body.append(a);
      try{a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
    }
    async function load(s,editorBefore){
      if(!confirm.checked)fail("Confirm replacement of current unsaved editor inputs.");
      const key=slot(s),row=await journal.readStudyCheckpoint(key);check();
      const checked=row?validateRestorableAdvancedDraft(row.checkpoint):null;
      let alreadySubmitted=false;
      if(checked?.selection.family==="section1"&&checked.state.assessment.attempt){
        alreadySubmitted=!!(await journal.readIdentity(checked.state.assessment.attempt.attemptId));check();
        // Recover the worksheet, but never rearm an already recorded attempt.
        if(alreadySubmitted)checked.state.assessment.attempt=null;
      }
      if(!confirm.checked||signature()!==editorBefore)fail("Editor or confirmation changed during the read. Current inputs retained; review again.");
      if(row){
        // Controller validates and reconstructs before replacing any editor input.
        draftController.restore(checked.selection,checked.state);
      }else{
        say("No saved worksheet in that slot. Current inputs retained.");return;
      }
      observed.set(key,checkpointToken(row));confirm.checked=false;
      say("Saved worksheet loaded explicitly. No attempt was created."+(alreadySubmitted?" The saved assessment was already submitted and has not been restarted.":""));render();
    }
    button("save-draft","Save worksheet and resume",()=>run(async()=>{
      if(saver.pending)fail("Resolve pending submission first.");
      if(!pendingDraft){
        const c=draft(),key=slot(c.selection);
        if(!observed.has(key)){
          const row=await journal.readStudyCheckpoint(key);check();
          if(row){say("A saved worksheet already exists. Export unsaved work if needed, then explicitly load the saved worksheet before replacing it.");return;}
          observed.set(key,null);
        }
        const at=new Date().toISOString();
        pendingDraft=[{checkpoint:c,expected:observed.get(key),writeId:crypto.randomUUID(),savedAt:at},
          {checkpoint:createStudyCheckpoint({kind:"resume",...c.selection}),expected:checkpointToken(resumeRow),writeId:crypto.randomUUID(),savedAt:at}];
        draftExported=false;
      }
      say("Saving captured worksheet and resume…");
      const result=await journal.saveStudyCheckpoints(pendingDraft);check();
      const key=slot(pendingDraft[0].checkpoint.selection);
      if(result.status==="stale"){
        observed.delete(key);pendingDraft=null;draftExported=false;
        say("Saved worksheet or resume changed in another tab. Current inputs retained; export, refresh and explicitly load before saving.");return;
      }
      if(!["saved","duplicate"].includes(result.status))fail("Unconfirmed worksheet receipt.");
      const row=result.rows.find(r=>r.checkpoint.kind==="draft");resumeRow=result.rows.find(r=>r.checkpoint.kind==="resume");
      observed.set(key,checkpointToken(row));pendingDraft=null;draftExported=false;
      say("Captured worksheet and resume saved on this device. No assessment was submitted.");render();
    }));
    button("load","Load saved worksheet",()=>run(()=>load(selection(),signature())));
    button("resume","Resume saved place",()=>run(async()=>{
      const before=signature(),row=await journal.readStudyCheckpoint("resume");check();resumeRow=row;
      if(!row){say("No saved resume place.");return;}
      const s=row.checkpoint.selection;
      if(s.family!==family&&!(family==="query"&&s.family==="output")){say("Saved place is in "+s.page+". "+runtime.otherPage);render();return;}
      await load(s,before);
    }));
    button("export-draft","Export worksheet copy",()=>{
      if(working||saver?.pending)return;
      try{offerDraft(pendingDraft?.[0].checkpoint??draft());draftExported=!!pendingDraft;say("Worksheet copy offered. This is not a complete backup or confirmation of a save.");lock();}
      catch(e){say("Copy not prepared: "+e.message);}
    });
    button("release-draft","Release exported pending worksheet",()=>{
      if(working||!pendingDraft||!draftExported)return;
      if(!window.confirm("Have you saved the worksheet copy? Releasing cannot confirm whether the original save committed."))return;
      observed.delete(slot(pendingDraft[0].checkpoint.selection));pendingDraft=null;draftExported=false;
      say("Pending worksheet released after explicit confirmation. Refresh and review before saving.");lock();
    });
    confirm.addEventListener("change",lock);
  }

  const changed=()=>{if(progress&&!signal.aborted)render();};
  topic.addEventListener("change",changed);
  document.addEventListener("click",changed);
  document.addEventListener("change",changed);
  window.addEventListener("pagehide",event=>{
    if(event.persisted)return;
    aborter.abort();journal?.close();document.removeEventListener("click",changed);document.removeEventListener("change",changed);
  });
  window.addEventListener("pageshow",event=>{
    if(event.persisted&&available())void run(async()=>{if(draftController)resumeRow=await journal.readStudyCheckpoint("resume");await refresh();});
  });
  lock();
  try{
    scope=await runtime.openInstallation();check();
    journal=await openLearningRecords({scope,signal,assertActive:s=>{check();return runtime.assertScope(s,scope);}});
    saver=createF1SaveController({scope,journal,check});facts=createPersonalFactAdapter({scope});
    if(family==="section1")adapter=createSection1Adapter({scope,assessmentEngine:engine,scenarios,assessmentLessons});
    else if(family!=="query")adapter=createAdvancedAdapter({scope,family,engine,scenarios});
    if(draftController)resumeRow=await journal.readStudyCheckpoint("resume");
    await refresh();say(runtime.ready);
  }catch(e){aborter.abort();journal?.close();say(runtime.unavailable+" "+e.message);lock();throw e;}
  return Object.freeze({available,assessment,quiz,sectionAssessment,guideStarted,guideAccepted,selectionChanged:changed,
    tableDraftCapture:v=>{check();return encodeTableDraft(v);},
    tableDraft:(selected,state)=>{check();return reconstructTableDraft(engine,selected,state);},
    prepareSection1Restore:(scenario,draft,assessmentId)=>{
      check();
      const next=reconstructSection1Guide({scope,scenario,draft,scenarios,guidedLessons,guidedEngine});
      adapter.lessonFor(assessmentId,scenario);
      return ()=>{check();guide=next;};
    },
    querySession:(scenario,mode,recovery=null)=>{check();return createQueryStudyAdapter({scope,query:engine,output,scenarios,scenario,mode,recovery});},
    queryAttempt:(make,grade)=>{const original=structuredClone(grade);return submit(async()=>checkedGrade(await make(),original));},
    queryQuiz:make=>submit(make)});
}
