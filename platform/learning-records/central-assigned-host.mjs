// R4-3 repository candidate. Only an existing verified account/offline session
// can bind an assigned lesson. Public workspace/controller mounts stay unchanged.
import {readAssignedMaterial,lessonFromMaterial} from "../materials/learner.mjs";
import {studyIdentity,validateAttempt} from "../learn/progress.mjs";
import {EXCEL_PHASE_A_CAPABILITIES,prepareExcelExercise} from "../content/excel-contract.mjs";
import {ownedKey} from "../offline/database.mjs";
import {validateCalculationHistory,practiceCriteria,emptyToolState,CALCULATION_EVALUATION_VERSION} from "../../Office_work/Excel_study/calculation-history.mjs";
import {canonicalRecordJSON,scopeKey,validateScope,verifyCentralTarget} from "./record-contracts.mjs";
import {createFormulaEvent} from "./typed-events.mjs";
import {openLearningRecords} from "./companion-store.mjs";
import {openCentralDraftStore} from "./central-draft-store.mjs";
import {createCentralReconciler} from "./central-reconciliation.mjs";
import {prepareCentralComparison} from "./central-comparison.mjs";
import {canonicalCentralSource,prepareCentralComparisonToken,verifyCentralComparisonToken} from "./central-comparison-token.mjs";
import {openCentralJournalTransport} from "./central-transport-client.mjs";

const clone=value=>structuredClone(value);
const same=(a,b)=>canonicalRecordJSON(a)===canonicalRecordJSON(b);
const ref=value=>({id:value.id,version:value.version});
const fail=message=>{throw Error(message);};
function freeze(value){if(value&&typeof value==="object"){Object.values(value).forEach(freeze);Object.freeze(value);}return value;}

export async function openCentralAssignedJournal({context,session,store,namespace,db,materialId,
    journalFactory=openLearningRecords,transportRequest=null}){
  if(!context?.ticket?.signal||typeof session?.check!=="function"||typeof store?.ticket!=="function"||
      typeof db?.update!=="function"||!context.client)fail("An existing verified learning session is required.");
  const scope=validateScope({kind:"central",namespace,owner_id:context.userId}),sk=scopeKey(scope);
  const controller=new AbortController(),prepared=new WeakSet(),writer=crypto.randomUUID();
  let closed=false,failedAuthorization=false,journal,material,lesson,binding,target,drafts,reconciler,knownRow,transport;
  let queue=Promise.resolve(),draftGeneration=0;
  const aborted=()=>close();
  context.ticket.signal.addEventListener("abort",aborted,{once:true});
  function close(){
    if(closed)return;
    closed=true;controller.abort();context.ticket.signal.removeEventListener("abort",aborted);journal?.close();
  }
  function check(){
    try{
      if(closed||controller.signal.aborted||context.ticket.signal.aborted)fail("Assigned learning session is closed.");
      session.check(context);
      const ticket=store.ticket();
      if(ticket.owner!==scope.owner_id||ticket.signal!==context.ticket.signal||ticket.signal.aborted||
          context.ticket.owner!==scope.owner_id||
          !context.sections?.some(s=>s.id==="office.excel"&&s.kind==="section")||
          (context.offline&&(!Number.isFinite(context.expiresAt)||Date.now()>=context.expiresAt)))
        fail("Assigned learning access changed. Reopen your verified learning session.");
      return true;
    }catch(error){close();throw error;}
  }
  const assertActive=input=>{check();if(scopeKey(input)!==sk)fail("Central learning scope mismatch.");return true;};
  async function authorize(){
    check();
    try{
      const current=await readAssignedMaterial(context.client,context,materialId);check();
      if(material&&(current.id!==material.id||current.version!==material.version||
          canonicalCentralSource(current.payload)!==canonicalCentralSource(material.payload)))
        fail("The assigned material version changed. Reopen the lesson before continuing.");
      return current;
    }catch(error){
      // Closing a view while its material read is in flight is cancellation,
      // not failed online verification. Keep that owner's valid saved pack.
      if(!closed)failedAuthorization=true;
      close();throw error;
    }
  }
  const enqueue=work=>{
    const next=queue.catch(()=>{}).then(()=>{check();return work();});
    queue=next;return next;
  };
  const matches=record=>record?.section_id==="office.excel"&&record.target&&same(record.target,target);
  const receipt=retained=>({saved:true,outcome:retained.outcome,event_id:retained.event_id,
    digest:retained.digest,sequence:retained.sequence,retained_at:retained.retained_at});

  function worksheetCandidate(value,row,completed){
    const worksheet=clone(value),prior=row.data.value;
    // Legacy history remains byte-for-byte evidence for old readers. New
    // journal entries never enter, trim, or replace its 40-entry array.
    if(Object.hasOwn(prior.worksheet,"attempts"))worksheet.attempts=clone(prior.worksheet.attempts);
    else delete worksheet.attempts;
    return validateAttempt({...clone(prior),worksheet,
      ...(completed===undefined?{}:{completed})},material);
  }
  async function finishBridge(intent){
    if(intent.status!=="pending")return {status:intent.status};
    await authorize();check();
    try{
      // A different tab may have settled the receipt while this callback was
      // queued. Re-read its verified state before touching the older candidate.
      const current=await journal.readCentralBridge({event_id:intent.event_id,digest:intent.digest});check();
      if(!current)fail("The retained worksheet update is unavailable.");
      if(current.status!=="pending")return {status:current.status};
      const result=await drafts.bridge(current);check();
      if(result.status==="complete")knownRow=result.row;
      const settled=await journal.settleCentralBridge({event_id:intent.event_id,digest:intent.digest},result.status);check();
      return {status:settled.status??result.status,...(result.reason?{reason:result.reason}:{}),
        ...(result.alreadyApplied===undefined?{}:{alreadyApplied:result.alreadyApplied})};
    }catch(error){
      check();
      // A committed journal receipt survives a failed second-database write
      // or acknowledgement. Its durable pending intent can be retried later.
      return {status:"pending",message:"Attempt saved. The worksheet update needs attention."};
    }
  }
  function freezeSubmission({worksheet,legacyEntry}){
    check();
    const captured=clone(worksheet),[entry]=validateCalculationHistory([clone(legacyEntry)]);
    const mode=captured.practice_mode??"free";
    if(entry.evaluation_version!==CALCULATION_EVALUATION_VERSION||!same(entry.values,captured.values)||
        entry.formula!==captured.formula||(entry.activity??"free")!==mode||
        (["independent-format-v1","independent-copy-v1"].includes(mode)&&!same(entry.tool_state,captured.tool_state??emptyToolState())))
      fail("The submitted worksheet and its recorded evaluation must match.");
    if(["independent-format-v1","independent-copy-v1"].includes(mode))captured.tool_state=clone(entry.tool_state);
    // Queue this boundary immediately, before the first await. Older autosaves
    // finish first; edits made after this click cannot become its expected base.
    const generation=draftGeneration,atClick=clone(knownRow);
    const baseline=enqueue(()=>clone(generation===draftGeneration?knownRow:atClick));
    return (async()=>{
      const row=await baseline;check();await authorize();check();
      const candidate=worksheetCandidate(captured,row),expected=await prepareCentralComparisonToken(row);check();
      const tools=["independent-format-v1","independent-copy-v1"].includes(mode)?entry.tool_state:null;
      const grade=mode==="free"?undefined:practiceCriteria(mode,lesson.bundle.dataset.rows,entry.values,entry.formula,tools??undefined);
      const event=await createFormulaEvent(scope,{eventId:entry.id,target,activity:mode,
        runtimeRef:{id:"assigned-sum",version:1},rubricRef:mode==="free"?null:{id:"assigned-practice",version:1},
        submittedAt:entry.submitted_at,evidence:{values:entry.values,formula:entry.formula,tool_state:tools},
        calculation:{accepted:entry.accepted,result:entry.result,error:null},grade});
      check();
      const frozen=freeze({event,bridge:{version:1,source_key:binding.sourceKey,expected,candidate}});
      prepared.add(frozen);return frozen;
    })();
  }
  async function saveSubmission(frozen){
    check();if(!prepared.has(frozen))fail("Use the frozen submission from this assigned session.");
    await authorize();check();
    const retained=await journal.retainCentralSubmission(frozen);check();
    const bridge=await enqueue(()=>finishBridge(retained.bridge));check();
    return {...receipt(retained),bridge};
  }
  function saveDraft(worksheet,{completed}={}){
    check();const captured=clone(worksheet),generation=draftGeneration,atEdit=clone(knownRow);
    return enqueue(async()=>{
      await authorize();check();
      // Ordinary autosaves serialize within one editor generation. A queued
      // edit from before an explicit worksheet choice keeps its old baseline
      // and becomes a retained conflict instead of overwriting that choice.
      const baseline=generation===draftGeneration?knownRow:atEdit;
      const value=worksheetCandidate(captured,baseline,completed);
      const result=await drafts.save(value,{expectedVersion:baseline.data.local_version,writer});check();
      if(!result.applied){
        const error=Error("A competing worksheet was kept. Compare the saved worksheets before choosing one.");
        error.code="CENTRAL_DRAFT_CONFLICT";throw error;
      }
      knownRow=result.row;
      return {state:clone(knownRow.data.value),local_version:knownRow.data.local_version};
    });
  }
  async function reconcile(options){
    await authorize();check();const result=await reconciler.reconcile(options);check();return result;
  }
  async function readPage(options={}){
    await authorize();check();
    const reconciliation=options.upper===undefined&&(options.after??0)===0?await reconciler.reconcile():null;check();
    const page=await journal.readVerifiedPage(options);check();
    // The companion journal is owner-wide. One assignment must never reveal
    // another material's protected evidence or an unsupported raw variant.
    const rows=[];let bytes=128,next=options.after??0,complete=page.complete;
    const maxBytes=options.maxBytes??1024*1024;
    for(let i=0;i<page.rows.length;i++){
      const row=page.rows[i];
      if(page.verification[i]!=="supported"||!matches(row.sealed.record)){next=row.sequence;continue;}
      const identity=await journal.readIdentity(row.sealed.record.event_id);check();
      const shown={...row,collision:identity?.collision===true};
      const size=new TextEncoder().encode(JSON.stringify(shown)).length+1;
      if(bytes+size>maxBytes){complete=false;break;}
      rows.push(shown);bytes+=size;next=row.sequence;
    }
    // Cursor numbers remain internal owner-journal traversal checkpoints, not
    // assignment totals. Bytes describe only the evidence exposed by this host.
    return {...page,rows,next,complete,bytes,verification:rows.map(()=>"supported"),
      ...(reconciliation?{reconciliation}:{})};
  }
  async function compare(){
    await authorize();check();const row=await drafts.read();check();
    const comparison=await prepareCentralComparison({scope,binding,row,journal,assertActive});check();
    const guarded=method=>async(...args)=>{
      await authorize();check();const result=await method(...args);check();return result;
    };
    return Object.freeze({...comparison,compare:guarded(comparison.compare),attemptPage:guarded(comparison.attemptPage)});
  }
  function resolve(choice,comparison){
    return enqueue(async()=>{
      await authorize();check();const expected=await verifyCentralComparisonToken(comparison);check();
      const row=JSON.parse(expected.canonical);
      // Archive/import every displayed alternative before changing any draft.
      // A later old-client write still fails the exact comparison inside U8.
      const reconciliation=await reconciler.reconcileRow(row);check();
      if(!reconciliation.complete){
        const error=Error("Saved alternatives are still being retained. Continue reconciliation before choosing a worksheet.");
        error.code="CENTRAL_RECONCILIATION_PENDING";throw error;
      }
      await authorize();check();knownRow=await drafts.resolve(choice,expected);check();draftGeneration++;
      return {state:clone(knownRow.data.value),local_version:knownRow.data.local_version,reconciliation};
    });
  }
  async function resumeBridges(options={}){
    await authorize();check();
    const page=await journal.readCentralBridges({...options,sourceKey:binding.sourceKey,status:"pending"});check();
    const outcomes=[];
    for(const summary of page.rows){
      if(summary.status!=="pending"||!same(summary.target,target))continue;
      const intent=await journal.readCentralBridge({event_id:summary.event_id,digest:summary.digest});check();
      if(!intent||!same(intent.target,target))fail("Retained bridge target changed.");
      const result=await enqueue(()=>finishBridge(intent));check();
      outcomes.push({event_id:summary.event_id,digest:summary.digest,...result});
    }
    return {outcomes,next:page.next,complete:page.complete};
  }
  async function sync(options){
    check();if(!transport)fail("Central history sync is not configured for this candidate.");
    try{
      if(context.offline)throw Object.assign(Error("Reconnect and verify this account online before syncing saved history."),{code:"CENTRAL_TRANSPORT_OFFLINE"});
      const reconciliation=await reconcile();check();
      const result=await transport.sync(options);check();return {...result,reconciliation};
    }catch(error){
      if((error.code==="CENTRAL_TRANSPORT_DENIED"||failedAuthorization)&&!context.offline){
        // Only the still-current owner may be locked. An obsolete response
        // must never lock or block a newly selected account's saved pack.
        try{
          session.check(context);
          const ticket=store.ticket();
          if(ticket.owner===scope.owner_id&&ticket.signal===context.ticket.signal&&!ticket.signal.aborted){
            close();await session.deny?.();
          }
        }catch{}
      }
      throw error;
    }
  }
  try{
    material=await authorize();check();
    lesson=await lessonFromMaterial(context,material,"office.excel",EXCEL_PHASE_A_CAPABILITIES);check();
    const exercise=prepareExcelExercise(lesson.bundle);
    const originalProgressIdentity=await studyIdentity(material,lesson);check();
    const sourceKey=ownedKey(scope.owner_id,"office.excel","progress",originalProgressIdentity);
    binding=freeze({material:{id:material.id,version:material.version},assignment:clone(lesson.assignment),
      bundle:clone(lesson.bundle),activityId:exercise.activityId,sourceKey,originalProgressIdentity});
    target=await verifyCentralTarget({material_id:material.id,material_version:material.version,
      assignment_ref:ref(lesson.assignment),lesson_ref:ref(lesson.bundle.lesson),concept_ref:ref(lesson.bundle.concept),
      scenario_ref:ref(lesson.bundle.scenario),dataset_ref:ref(lesson.bundle.dataset),
      activity_id:exercise.activityId,progress_identity:originalProgressIdentity});check();
    journal=await journalFactory({scope,signal:controller.signal,assertActive});check();
    const readRaw=async()=>{
      check();const data=await db.get("study",sourceKey);check();
      return data===undefined?null:{key:sourceKey,data};
    };
    reconciler=createCentralReconciler({journal,scope,binding,readRow:readRaw,assertActive});
    // Archive the original before the strict editor validator runs. An unknown
    // old attempt can be quarantined without losing its supported siblings or
    // preventing preservation of the full original row.
    const existing=await readRaw();check();
    let reconciliation=existing?await reconciler.reconcileRow(existing):null;check();
    const legacy=existing?null:store.get(context.ticket,{section:"office.excel",kind:"progress",id:originalProgressIdentity});check();
    drafts=await openCentralDraftStore({db,scope,binding,material,assertActive,legacy});check();
    knownRow=drafts.initial;
    if(!reconciliation){reconciliation=await reconciler.reconcile();check();}
    const bridges=await resumeBridges();check();
    if(transportRequest!==null){
      transport=await openCentralJournalTransport({scope,target,journal,request:transportRequest,
        signal:controller.signal,assertActive,authorize:async()=>{
          check();
          if(context.offline)throw Object.assign(Error("Verify this account online before syncing saved history."),{code:"CENTRAL_TRANSPORT_OFFLINE"});
          await authorize();check();
        }});check();
    }
    return Object.freeze({scope,binding,material:freeze(clone(material)),lesson:freeze(clone(lesson)),
      target,signal:controller.signal,state:freeze(clone(knownRow.data.value)),reconciliation,bridges,
      submission:Object.freeze({freeze:freezeSubmission,save:saveSubmission}),saveDraft,reconcile,readPage,compare,resolve,
      resumeBridges,sync,getState:()=>{check();return clone(knownRow.data.value);},close});
  }catch(error){close();throw error;}
}
