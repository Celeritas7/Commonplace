// R4-3 local qualification overlay. The actual assigned controller is pinned
// and left byte-for-byte unchanged; no public entry imports this generator.
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";

export const ASSIGNED_SOURCE_SHA="f972081ef5db303bd1619f7b96edaa939fd474432e241cca0bfa0c556f903b15";
export const CENTRAL_ASSIGNED_FIXTURE="/platform/tests/fixtures/excel-central-assigned.html";
export const CENTRAL_TRANSPORT_FIXTURE="/platform/tests/fixtures/excel-central-transport.html";
const sourceURL=new URL("../../../Office_work/Excel_study/assigned-lesson.mjs",import.meta.url);
const hash=value=>createHash("sha256").update(value).digest("hex");

export async function centralAssignedCandidate(input,{transport=false}={}){
  if(typeof transport!=="boolean")throw Error("Explicit local candidate mode required.");
  const fixture=transport?CENTRAL_TRANSPORT_FIXTURE:CENTRAL_ASSIGNED_FIXTURE;
  let source=input??await readFile(sourceURL,"utf8");
  if(hash(source)!==ASSIGNED_SOURCE_SHA)throw Error("Assigned controller source changed; review the local overlay before applying it.");
  const replace=(before,after)=>{
    if(source.split(before).length!==2)throw Error("Assigned overlay anchor is not unique.");
    source=source.replace(before,after);
  };
  replace("  { state, onChange = () => {} } = {},", "  { state, onChange = () => {}, submission, onSaved = () => {}, signal, assertActive } = {},");
  replace("  const prepared = prepareExcelExercise(bundle),", `  if(location.protocol!=="http:" || !["127.0.0.1","localhost","[::1]"].includes(location.hostname) ||
      location.pathname!==${JSON.stringify(fixture)})
    throw Error("Central assigned review is available only in the explicit local fixture.");
  if(!submission || typeof submission.freeze!=="function" || typeof submission.save!=="function" ||
      !signal || typeof assertActive!=="function")throw Error("A verified local host is required.");
  const prepared = prepareExcelExercise(bundle),`);
  replace("  let history = validateCalculationHistory(state.attempts ?? []);", `  const legacyHistory = validateCalculationHistory(state.attempts ?? []);
  let history = structuredClone(legacyHistory);
  let pendingSubmission = null, savingSubmission = false;`);
  replace('  historyPanel.className = "learn-personal";', '  historyPanel.className = "learn-personal";\n  historyPanel.dataset.recentFeedback="";');
  replace('    historyTitle.textContent = "Calculation history (" + history.length + "/" + CALCULATION_HISTORY_LIMIT + ")";', '    historyTitle.textContent = "Recent worksheet feedback (up to 40 submissions)";');
  replace(`    historyHint.textContent = "The latest five submissions are shown, including formatting and clipboard practice. All recorded submissions are retained with this assigned lesson. This is practice feedback, not an exam score." +
      (history.length === CALCULATION_HISTORY_LIMIT ? " History is full; further calculations update the worksheet but are not added to history." : "");`, '    historyHint.textContent = "The latest five items from this bounded recent view are shown. Complete retained evidence is available in the journal below. This is self-practice feedback, not an exam score.";');
  replace("    ...(history.length ? { attempts: structuredClone(history) } : {}),", "    ...(legacyHistory.length ? { attempts: structuredClone(legacyHistory) } : {}),");
  replace("    const full = history.length >= CALCULATION_HISTORY_LIMIT;", "    const full = !!pendingSubmission;");
  replace('    if (full) practiceInstruction.textContent += " The shared 40-submission history is full; new scored submissions are unavailable.";', '    if (full) practiceInstruction.textContent += " Finish saving or explicitly discard the pending submission before starting another mode.";');
  replace('    practiceResults.append(el("p", "Guided: "', '    practiceResults.append(el("p", "Recent feedback · Guided: "');
  replace('    practiceResults.append(el("p", "Formatting: "', '    practiceResults.append(el("p", "Recent feedback · Formatting: "');
  const start=source.indexOf("  form.onsubmit = (event) => {");
  const end=source.indexOf("  function resetDraft() {",start);
  if(start<0||end<start)throw Error("Assigned submission overlay anchors missing.");
  source=source.slice(0,start)+`  const journalStatus=el("p","New submissions are saved in the local journal. Cloud history is not enabled.");
  journalStatus.setAttribute("role","status");journalStatus.dataset.journalSaveStatus="";
  const retrySubmission=modeButton("Retry frozen submission"),recoverySubmission=modeButton("Download unsaved submission"),
    discardSubmission=modeButton("Discard unsaved submission");
  retrySubmission.hidden=recoverySubmission.hidden=discardSubmission.hidden=true;
  form.append(journalStatus,retrySubmission,recoverySubmission,discardSubmission);
  const freezeValue=value=>{if(value&&typeof value==="object"){Object.values(value).forEach(freezeValue);Object.freeze(value);}return value;};
  const active=()=>{if(disposed||signal.aborted||assertActive()!==true)throw Error("Assigned view is no longer authorized.");};
  function pendingControls(){
    const pending=!!pendingSubmission;
    apply.disabled=pending;submitFormat.disabled=pending;
    retrySubmission.hidden=recoverySubmission.hidden=discardSubmission.hidden=!pending||savingSubmission;
    retrySubmission.disabled=savingSubmission;
    renderPractice();
  }
  async function saveSubmission(){
    if(!pendingSubmission||savingSubmission)return;
    const current=pendingSubmission;
    try{
      active();savingSubmission=true;pendingControls();
      journalStatus.textContent="Saving frozen submission on this device…";
      const frozen=await current.preparation;active();
      const receipt=await submission.save(frozen);active();
      if(receipt?.saved!==true)throw Error("No durable attempt receipt was returned.");
      history=[...history,current.input.legacyEntry].slice(-CALCULATION_HISTORY_LIMIT);
      renderHistory();renderPractice();
      journalStatus.textContent=receipt.bridge?.status==="complete"
        ?"Saved on this device; cloud history not enabled."
        :"Attempt saved; worksheet draft needs review. Cloud history is not enabled.";
      try{await onSaved(receipt);}catch{if(!disposed&&!signal.aborted)journalStatus.textContent+=" Refresh the retained history to inspect this receipt.";}
      // Keep the candidate present until post-save rendering finishes. A second
      // formatting click must not create a new candidate behind a busy save.
      pendingSubmission=null;
    }catch(error){
      if(!disposed&&!signal.aborted){
        journalStatus.textContent="Save not confirmed. Earlier records are retained. Retry reuses the exact frozen evidence. "+error.message;
      }
    }finally{
      savingSubmission=false;
      if(!disposed&&!signal.aborted)pendingControls();
    }
  }
  function beginSubmission(applied){
    if(disposed||pendingSubmission)return;
    try{
      active();
      if(inputs.some(input=>input.validity.badInput))throw Error("Complete or clear the unfinished numeric input before submitting.");
      const legacyEntry=appendCalculation([],inputs.map(input=>input.value),formula.value,{
        id:crypto.randomUUID(),submittedAt:new Date().toISOString(),activity:mode,
        ...([formatMode,copyMode].includes(mode)?{toolState:tools}:{})
      })[0];
      const input=freezeValue({worksheet:structuredClone(snapshot(applied)),legacyEntry});
      // A deliberate click creates one immutable candidate. Async preparation
      // runs once; every retry awaits this same promise and saves its same value.
      const preparation=Promise.resolve(submission.freeze(input));
      pendingSubmission={input,preparation};
      void preparation.catch(()=>{});
      void saveSubmission();
    }catch(error){journalStatus.textContent="Submission not saved. "+error.message;}
  }
  retrySubmission.onclick=()=>void saveSubmission();
  recoverySubmission.onclick=()=>{
    if(!pendingSubmission||savingSubmission)return;
    try{
      active();
      const blob=new Blob([JSON.stringify({format:"commonplace-unsaved-assigned-submission",version:1,
        durable:false,submission:pendingSubmission.input},null,2)],{type:"application/json"});
      const url=URL.createObjectURL(blob),link=el("a");link.href=url;link.download="commonplace-unsaved-assigned-submission.json";
      link.click();setTimeout(()=>URL.revokeObjectURL(url),0);
    }catch(error){journalStatus.textContent=error.message;}
  };
  discardSubmission.onclick=()=>{
    if(!pendingSubmission||savingSubmission)return;
    active();pendingSubmission=null;pendingControls();
    journalStatus.textContent="Unsaved submission discarded. Current worksheet and all earlier durable records are retained.";
  };
  form.onsubmit=(event)=>{
    event.preventDefault();
    if(disposed||pendingSubmission)return;
    if(mode===formatMode){feedback.textContent="Use Submit formatting to record this exercise.";return;}
    ribbon.select("B5");let applied=false;
    try{calculate();applied=true;}catch(error){output.textContent="—";feedback.textContent=error.message;}
    appliedNow=applied;renderPractice();beginSubmission(applied);
  };
  submitFormat.onclick=()=>{
    if(disposed||pendingSubmission||mode!==formatMode)return;
    feedback.textContent="Formatting evaluated. See the separate journal save status.";
    beginSubmission(appliedNow);
  };
  const revoke=()=>{disposed=true;copied=null;pendingSubmission=null;root.replaceChildren();};
  signal.addEventListener("abort",revoke,{once:true});
`+source.slice(end);
  replace("    if (disposed || history.length >= CALCULATION_HISTORY_LIMIT || mode === next) return;", "    if (disposed || pendingSubmission || mode === next) return;");
  replace(`  return () => {
    disposed = true;
    copied = null;
    root.replaceChildren();
  };`, `  const dispose=()=>{
    signal.removeEventListener("abort",revoke);
    pendingSubmission=null;disposed=true;copied=null;root.replaceChildren();
  };
  dispose.hasPending=()=>!!pendingSubmission||savingSubmission;
  dispose.lockForResolution=()=>{
    active();
    if(dispose.hasPending()){
      const error=Error("Finish saving or explicitly discard the frozen submission before choosing a worksheet.");
      error.code="CENTRAL_PENDING_SUBMISSION";throw error;
    }
    const controls=[...root.querySelectorAll("button,input,select,textarea")].map(control=>[control,control.disabled]);
    for(const [control]of controls)control.disabled=true;
    let released=false;
    return ()=>{
      if(released||disposed)return;released=true;
      for(const [control,disabled]of controls)control.disabled=disabled;
      pendingControls();
    };
  };
  return dispose;`);
  if(transport){
    source=source.replace("New submissions are saved in the local journal. Cloud history is not enabled.",
      "New submissions are saved on this device and queued for history sync.");
    source=source.replace("Saved on this device; cloud history not enabled.","Saved on this device; queued for history sync.");
    source=source.replace("Attempt saved; worksheet draft needs review. Cloud history is not enabled.",
      "Attempt saved and queued for sync; worksheet draft needs review.");
  }
  return source;
}

export async function routeCentralAssignedCandidate(page,{transport=false}={}){
  const source=await centralAssignedCandidate(undefined,{transport});
  const fixture=transport?CENTRAL_TRANSPORT_FIXTURE:CENTRAL_ASSIGNED_FIXTURE,
    runtime=transport?"/platform/tests/fixtures/excel-central-transport-runtime.mjs":"/platform/tests/fixtures/excel-central-assigned-runtime.mjs";
  await page.route("http://127.0.0.1:4173/Office_work/Excel_study/assigned-lesson.mjs",async route=>{
    let ref;try{ref=new URL(route.request().headers().referer);}catch{await route.continue();return;}
    if(route.request().frame()!==page.mainFrame() || ref.origin!=="http://127.0.0.1:4173" ||
        ![fixture,runtime].includes(ref.pathname)){
      await route.continue();return;
    }
    await route.fulfill({status:200,contentType:"application/javascript; charset=utf-8",body:source});
  });
}
