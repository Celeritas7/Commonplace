// Explicit R4-3 local candidate UI. No public entry point mounts this view.
// The host owns access checks, durable writes, exact-target filtering and CAS.
import {reviewCalculation,practiceCriteria} from "../../Office_work/Excel_study/calculation-history.mjs";

const node=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
const button=text=>{const b=node("button",text);b.type="button";return b;};
const ref=value=>value?`${value.id}@${value.version}`:"Not recorded";
const raw=value=>value===null?"Not recorded":JSON.stringify(value);
const calculation=value=>value==="not_recorded"||!value?"Not recorded":value.accepted?`Accepted; result ${value.result}`:"Not accepted";

function retainedItem(row,bundle,verification){
  const li=node("li");li.dataset.retainedAttempt="";
  const record=row.sealed?.record;
  if(!record||verification==="unsupported-or-invalid"){
    li.append(node("p","Unsupported retained evidence. Its original bytes remain available for recovery; no score is inferred."));return li;
  }
  li.append(node("strong",`Attempt ${record.event_id}`));
  if(row.collision)li.append(node("p","Identity collision: all variants kept; review required before pass/mastery credit."));
  const legacy=record.source_type==="legacy-assigned-calculation",p=record.payload,evidence=legacy?record.original:p?.evidence;
  if(!evidence){li.append(node("p","Recorded event has no worksheet attempt evidence."));return li;}
  const activity=legacy?record.original.activity??"free":p.activity;
  li.append(node("p",`Mode: ${activity} · Client time: ${legacy?record.original.submitted_at:p.submitted_at}`),
    node("p",`Material ${record.target.material_id}@${record.target.material_version} · Lesson ${ref(record.target.lesson_ref)} · Dataset ${ref(record.target.dataset_ref)}`),
    node("p",`Raw cells: ${evidence.values.map(raw).join(", ")} · Formula: ${raw(evidence.formula)}`));
  if(evidence.tool_state)li.append(node("p",`Observed tools: bold=${evidence.tool_state.bold}; fill=${evidence.tool_state.fill}; border=${evidence.tool_state.border}; copy/paste=${evidence.tool_state.copy_used}`));
  if(legacy){
    li.append(node("p",`Recorded calculation: ${record.recorded_outcome.calculation_accepted?`Accepted; result ${record.recorded_outcome.calculation_result}`:"Not accepted"}. Recorded practice grade: Not recorded.`));
    const current=reviewCalculation(record.original);
    li.append(node("p",`Current check, separate from the recorded outcome: ${calculation(current)}.`));
    if(activity!=="free"){
      try{
        const grade=practiceCriteria(activity,bundle.dataset.rows,evidence.values,evidence.formula,evidence.tool_state);
        li.append(node("p",`Current review under assigned-practice@1: ${grade.score}/${grade.maxScore}. This does not replace a missing historical grade.`));
      }catch{li.append(node("p","Current practice review: Not comparable with the available evidence."));}
    }
  }else{
    const out=p.recorded_outcome,grade=out?.grade;
    li.append(node("p",`Recorded calculation: ${calculation(out?.calculation)}. Recorded practice grade: ${grade==="not_recorded"?"Not recorded":`${grade?.score}/${grade?.max_score??grade?.maxScore}`} under ${ref(p.rubric_ref)}.`));
    if(grade&&grade!=="not_recorded"){
      const list=node("ul");
      let labels=[];
      try{labels=practiceCriteria(activity,bundle.dataset.rows,evidence.values,evidence.formula,evidence.tool_state).criteria.map(item=>item.label);}catch{}
      for(const [index,item]of(grade.criteria??[]).entries())
        list.append(node("li",`${item.criterion_id}${labels[index]?" — "+labels[index]:""}: ${item.passed?"Met":"Review"}`));
      li.append(list);
    }
  }
  return li;
}

function attemptDetails(value){
  const list=node("ul");
  const append=(label,entry)=>{if(entry!==undefined)list.append(node("li",`${label}: ${typeof entry==="string"?entry:JSON.stringify(entry)}`));};
  append("Membership",value.membershipLabel??value.label??value.membership??value.status);
  append("Attempt",value.eventId??value.event_id??value.id);
  append("Activity",value.activityLabel);
  if(value.submittedAt)append(value.timeLabel??"Client-reported time",value.submittedAt);
  if(value.evidence)append("Raw worksheet evidence",value.evidence);
  if(value.recorded){
    append("Original outcome",value.recorded.calculation?.label);
    if(value.recorded.calculation?.accepted)append("Original result",value.recorded.calculation.result);
    append("Original grading",value.recorded.practiceLabel);
    append("Original evaluator version",value.recorded.evaluatorVersion);
  }
  if(value.currentReview){
    append("Separate current review",value.currentReview.calculation?.label);
    if(value.currentReview.calculation?.reason)append("Current check explanation",value.currentReview.calculation.reason);
    append("Current rubric feedback",value.currentReview.gradeLabel);
    append("Current runtime",ref(value.currentReview.runtimeRef));
    append("Current rubric",ref(value.currentReview.rubricRef));
    for(const criterion of value.currentReview.criteria??[])
      append(`${criterion.criterionId} — ${criterion.label}`,criterion.passed?"Met":"Review");
    append("Review scope",value.currentReview.note);
  }
  append("Retention",value.retentionLabel);
  append("Comparability",value.reason);
  return list;
}

export function mountCentralAssignedRecords(root,{host,signal,assertActive,beforeResolve=()=>null,onResolved=()=>{}}){
  if(!host||!signal||typeof assertActive!=="function")throw Error("Verified assigned journal host required.");
  let disposed=false,historyRequest=0,comparisonRequest=0,comparisonLoadRequest=0,comparison=null,selection=null,attemptAfter=0,resolving=false;
  let pageAfter=0,pageUpper,previous=[];
  let legacyReconciliation=host.reconciliation??null,bridgeAfter=host.bridges?.complete===false?host.bridges.next:null,bridgeBusy=false;
  const active=()=>{
    try{if(disposed||signal.aborted||assertActive()!==true)throw Error("Assigned evidence is no longer authorized.");}
    catch(error){root.replaceChildren();throw error;}
  };
  const history=node("section");history.setAttribute("aria-label","Retained attempt history");
  const heading=node("h3","Retained attempt history"),historyStatus=node("p"),historyList=node("ol"),
    refreshHistory=button("Refresh retained history"),previousPage=button("Previous history page"),nextPage=button("Next history page");
  historyStatus.setAttribute("role","status");historyStatus.dataset.journalHistoryStatus="";
  historyList.dataset.journalHistory="";heading.tabIndex=-1;
  history.append(heading,node("p","Committed attempts remain in this account’s separate local journal. Cloud history is not enabled. Pages are bounded; changing pages does not delete evidence."),
    historyStatus,historyList,previousPage,nextPage,refreshHistory);
  const bridgeStatus=node("p",host.bridges?.complete===false
    ?"More pending worksheet updates remain. Retry to continue the next bounded group."
    :"Pending worksheet updates can be retried without replacing the editor currently open."),
    retryBridges=button("Retry pending worksheet updates");
  bridgeStatus.setAttribute("role","status");bridgeStatus.dataset.bridgeStatus="";
  history.append(bridgeStatus,retryBridges);
  const conflict=node("section");conflict.setAttribute("aria-label","Worksheet conflict comparison");
  const conflictHeading=node("h3","Choose worksheet to continue"),conflictStatus=node("p"),refreshConflict=button("Refresh conflict comparison"),
    alternatives=node("div"),comparisonBody=node("div"),attemptList=node("ol"),nextAttempts=button("Next comparison evidence page"),restartAttempts=button("First comparison evidence page");
  conflictStatus.setAttribute("role","status");conflictStatus.dataset.comparisonStatus="";
  alternatives.className="central-evidence-grid";comparisonBody.dataset.comparisonFields="";attemptList.dataset.comparisonAttempts="";
  conflict.append(conflictHeading,node("p","Choose only the worksheet draft to resume. Distinct attempts and collision variants from every alternative must be retained before a choice is applied."),
    conflictStatus,refreshConflict,alternatives,comparisonBody,attemptList,restartAttempts,nextAttempts);
  root.replaceChildren(history,conflict);

  async function loadHistory({reset=false,focus=false}={}){
    const request=++historyRequest;
    try{
      active();if(reset){pageAfter=0;pageUpper=undefined;previous=[];}
      historyStatus.textContent="Reading a bounded journal page…";
      previousPage.disabled=nextPage.disabled=refreshHistory.disabled=true;
      // An owner-wide cursor can cross records for another material; the host
      // filters those before exposure. Keep advancing empty pages without ever
      // rendering or retaining their private payloads in this view.
      let page,after=pageAfter;
      do{
        page=await host.readPage({after,upper:pageUpper,limit:20,maxBytes:131072});active();
        if(request!==historyRequest)return;
        if(page.reconciliation)legacyReconciliation=page.reconciliation;
        if(!page.complete&&!page.rows.length&&page.next<=after)throw Error("History cursor did not advance.");
        after=page.next;
      }while(!page.complete&&!page.rows.length);
      pageUpper=page.upper;
      historyList.replaceChildren(...page.rows.map((row,index)=>retainedItem(row,host.lesson.bundle,page.verification?.[index])));
      historyStatus.textContent=`Showing ${page.rows.length} retained variant${page.rows.length===1?"":"s"}. ${page.complete?"End of this snapshot.":"More evidence is available on the next page."}`;
      if(legacyReconciliation?.complete===false)historyStatus.textContent+=" Legacy source reconciliation is still pending; Refresh retained history continues it. This snapshot does not yet include all saved evidence.";
      if(legacyReconciliation?.counts?.quarantined>0)historyStatus.textContent+=` ${legacyReconciliation.counts.quarantined} original source item(s) are retained for recovery review; they are not counted as failed attempts.`;
      previousPage.disabled=!previous.length;nextPage.disabled=page.complete;
      nextPage.onclick=()=>{previous.push(pageAfter);pageAfter=page.next;void loadHistory({focus:true});};
      if(focus)heading.focus();
    }catch(error){if(!disposed&&!signal.aborted&&request===historyRequest){historyList.replaceChildren();historyStatus.textContent="Retained history could not be displayed. "+error.message;}}
    finally{if(!disposed&&!signal.aborted&&request===historyRequest)refreshHistory.disabled=false;}
  }
  previousPage.onclick=()=>{if(previous.length){pageAfter=previous.pop();void loadHistory({focus:true});}};
  refreshHistory.onclick=()=>void loadHistory({reset:true});

  async function showComparison(leftId,rightId,{reset=true}={}){
    const request=++comparisonRequest,current=comparison;
    try{
      active();selection={leftId,rightId};if(reset)attemptAfter=0;
      nextAttempts.disabled=restartAttempts.disabled=true;
      const details=await current.compare(leftId,rightId);active();if(request!==comparisonRequest)return;
      const grid=node("div");grid.className="central-evidence-grid";
      for(const field of details.fields){
        const block=node("section");block.dataset.changed=String(field.changed);
        block.append(node("h4",`${field.label}${field.changed?" — different":" — same"}`),
          node("p",`${details.left.label}: ${field.leftText}`),node("p",`${details.right.label}: ${field.rightText}`));grid.append(block);
      }
      const counts=details.membership;
      comparisonBody.replaceChildren(grid,node("p",`Attempt membership: ${counts.shared} shared; ${counts.leftOnly} only on the left; ${counts.rightOnly} only on the right; ${counts.collisionIdentities} identity collision(s), ${counts.collisionVariants} collision variant(s).`),
        node("p",`Unsupported evidence: ${counts.unsupportedLeft} left; ${counts.unsupportedRight} right. ${details.collisionCoverage??""}`));
      const page=await current.attemptPage(leftId,rightId,{after:attemptAfter,limit:20,maxBytes:131072});active();if(request!==comparisonRequest)return;
      attemptList.replaceChildren(...page.rows.map(value=>{const li=node("li");li.append(attemptDetails(value));return li;}));
      restartAttempts.disabled=attemptAfter===0;nextAttempts.disabled=page.complete;
      nextAttempts.onclick=()=>{attemptAfter=page.next;void showComparison(leftId,rightId,{reset:false});};
    }catch(error){if(!disposed&&!signal.aborted&&request===comparisonRequest){comparisonBody.replaceChildren();attemptList.replaceChildren();conflictStatus.textContent="Comparison unavailable. "+error.message;}}
  }
  restartAttempts.onclick=()=>{attemptAfter=0;if(selection)void showComparison(selection.leftId,selection.rightId,{reset:false});};

  async function loadComparison(){
    const request=++comparisonLoadRequest;++comparisonRequest;
    try{
      active();refreshConflict.disabled=true;conflictStatus.textContent="Reading retained worksheet alternatives…";
      const value=await host.compare();active();if(request!==comparisonLoadRequest)return;
      comparison=value;alternatives.replaceChildren();comparisonBody.replaceChildren();attemptList.replaceChildren();
      nextAttempts.disabled=restartAttempts.disabled=true;
      if(!value||value.alternatives.length<2){conflictStatus.textContent="No worksheet conflict currently needs a choice.";return;}
      conflictStatus.textContent="Compare the exact displayed alternatives. Applying a stale choice requires a refreshed comparison.";
      for(const alternative of value.alternatives){
        const panel=node("section");panel.append(node("h4",alternative.label),
          node("p",`Source: ${alternative.source}. Client time: ${alternative.clientTime??"Not recorded"}. Retained attempts in this alternative: ${alternative.attemptCount}.`),
          node("p",`Exact target: ${JSON.stringify(alternative.target)}`));
        if(!alternative.available)panel.append(node("p",alternative.reason??"Source content is unavailable."));
        const choose=button(`Resume worksheet: ${alternative.label}`);choose.disabled=!alternative.available;
        choose.onclick=async()=>{
          if(resolving)return;
          let unlock,committed=false,remounted=false;
          try{
            active();
            // Synchronous consent from the editor prevents an in-flight or
            // frozen unsaved submission from being discarded by this remount.
            unlock=beforeResolve();resolving=true;
            for(const item of alternatives.querySelectorAll("button"))item.disabled=true;
            refreshConflict.disabled=nextAttempts.disabled=restartAttempts.disabled=true;
            conflictStatus.textContent="Retaining every alternative before applying the worksheet choice…";
            const result=await host.resolve(alternative.id,value.token);active();
            committed=true;
            conflictStatus.textContent="Worksheet choice saved. All distinct attempts and alternative snapshots were retained.";
            await onResolved(result);active();remounted=true;
            await loadHistory({reset:true});await loadComparison();
          }catch(error){
            if(!disposed&&!signal.aborted){
              if(committed)conflictStatus.textContent="Worksheet choice saved. The editor could not be refreshed; reopen this assignment before editing. "+error.message;
              else if(error.code==="CENTRAL_PENDING_SUBMISSION")conflictStatus.textContent=error.message;
              else{
                conflictStatus.textContent="Worksheet choice was not applied. Refresh the comparison before choosing again. "+error.message;
                for(const item of alternatives.querySelectorAll("button"))item.disabled=true;
              }
            }
          }finally{
            resolving=false;
            // A committed choice with a failed remount must leave the obsolete
            // editor locked. Reopening the assignment restores the chosen draft.
            if(!committed||remounted)unlock?.();
            if(!disposed&&!signal.aborted)refreshConflict.disabled=false;
          }
        };
        panel.append(choose);
        if(alternative.id!=="local"){
          const inspect=button(`Compare with this device: ${alternative.label}`);
          inspect.onclick=()=>void showComparison("local",alternative.id);panel.append(inspect);
        }
        alternatives.append(panel);
      }
      const other=value.alternatives.find(alternative=>alternative.id!=="local");
      if(other)await showComparison("local",other.id);
    }catch(error){if(!disposed&&!signal.aborted&&request===comparisonLoadRequest){alternatives.replaceChildren();comparisonBody.replaceChildren();attemptList.replaceChildren();conflictStatus.textContent="Conflict alternatives could not be displayed. "+error.message;}}
    finally{if(!disposed&&!signal.aborted&&request===comparisonLoadRequest)refreshConflict.disabled=false;}
  }
  refreshConflict.onclick=()=>void loadComparison();
  retryBridges.onclick=async()=>{
    if(bridgeBusy)return;
    try{
      active();bridgeBusy=true;retryBridges.disabled=true;bridgeStatus.textContent="Checking one bounded group of pending worksheet updates…";
      const result=await host.resumeBridges({after:bridgeAfter,limit:20});active();
      bridgeAfter=result.complete?null:result.next;
      const count=status=>result.outcomes.filter(outcome=>outcome.status===status).length;
      bridgeStatus.textContent=`Worksheet updates applied: ${count("complete")}. Retained for an explicit choice: ${count("retained")}. Still pending: ${count("pending")}. `+
        (result.complete?"This pass is complete; retry again to check pending or later updates.":"More updates remain; retry to continue the next bounded group.");
      await loadHistory({reset:true});await loadComparison();
    }catch(error){if(!disposed&&!signal.aborted)bridgeStatus.textContent="Worksheet update check did not finish. Retained attempts remain available; retry to inspect saved status. "+error.message;}
    finally{bridgeBusy=false;if(!disposed&&!signal.aborted)retryBridges.disabled=false;}
  };
  const dispose=()=>{disposed=true;historyRequest++;comparisonRequest++;comparisonLoadRequest++;root.replaceChildren();signal.removeEventListener("abort",dispose);};
  signal.addEventListener("abort",dispose,{once:true});
  return {refresh:async()=>{await loadHistory({reset:true});await loadComparison();},refreshHistory:()=>loadHistory({reset:true}),refreshComparison:loadComparison,dispose};
}
