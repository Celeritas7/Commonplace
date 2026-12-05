// Disposable browser harness around the real session, U8 database, journal host,
// pinned assigned controller and actual Ribbon. Never a learner entry point.
import {createOfflineSample} from "../../learn/offline-sample.mjs";
import {createAccountStore} from "../../lib/account-store.mjs";
import {createOfflineSession} from "../../offline/session.mjs";
import {createPackManager} from "../../offline/packs.mjs";
import {importPublicKey} from "../../offline/lease.mjs";
import {openCentralAssignedJournal} from "../../learning-records/central-assigned-host.mjs";
import {mountCentralAssignedRecords} from "../../learning-records/central-assigned-view.mjs";
import {mountAssignedExcel} from "../../../Office_work/Excel_study/assigned-lesson.mjs";
import {fixture as legacyFixture,attempt,state as legacyState} from "./excel-learning-source.mjs";

if(location.protocol!=="http:"||!["127.0.0.1","localhost","[::1]"].includes(location.hostname)||
    location.pathname!=="/platform/tests/fixtures/excel-central-assigned.html")throw Error("Explicit loopback fixture required.");

const params=new URLSearchParams(location.search),namespace=params.get("namespace")??"r43-assigned-browser";
if(!/^[a-z0-9-]{1,80}$/.test(namespace))throw Error("Invalid fixture namespace.");
const status=document.querySelector("#fixture-status"),draftStatus=document.querySelector("#draft-status"),
  editor=document.querySelector("#central-editor"),records=document.querySelector("#central-records");

try{
  const sample=await createOfflineSample(namespace);
  if(params.get("owner")==="b")sample.state.userId="10000000-0000-4000-8000-000000000003";
  const accountStore=createAccountStore(localStorage,namespace),publicKey=await importPublicKey(sample.publicJwk);
  let session;
  const packs=createPackManager({db:sample.db,namespace,origin:sample.origin,publicKey,check:c=>session.check(c)});
  session=createOfflineSession({store:accountStore,storage:localStorage,namespace,loadClient:async()=>sample.client,packs});
  let context;
  if(params.get("saved")==="1")session.resume();
  context=await session.refresh();
  const scope={kind:"central",namespace,owner_id:context.userId};
  const seeded=await legacyFixture(scope,{entry:{value:legacyState(Array.from({length:Number(params.get("legacy")??0)},(_,i)=>attempt(i+1))),
    pending:null,base_value:null,conflicts:[],history:[]}});
  if(params.has("legacy")&&!await sample.db.get("study",seeded.binding.sourceKey))
    await sample.db.put("study",seeded.binding.sourceKey,seeded.row.data);
  let host=await openCentralAssignedJournal({context,session,store:accountStore,namespace,db:sample.db,materialId:seeded.binding.material.id});
  let disposeEditor,panels,currentDraft=host.state.worksheet;
  const outstanding=new Set(),hooks={},receipts=[],frozenInputs=[],saveCandidates=[];
  let freezeCount=0;
  const assertActive=()=>{if(host.signal.aborted)throw Error("Assigned host closed.");session.check(context);return true;};
  const submission={
    freeze(input){
      freezeCount++;frozenInputs.push(JSON.stringify(input));
      // Invoke before yielding so the host orders its baseline ahead of any
      // later draft edits; this wrapper never invents ownership or a receipt.
      return host.submission.freeze(input);
    },
    async save(frozen){
      saveCandidates.push(frozen);await hooks.beforeSave?.(frozen);
      const result=await host.submission.save(frozen);await hooks.afterSave?.(result);return result;
    }
  };
  function changed(worksheet){
    currentDraft=structuredClone(worksheet);draftStatus.textContent="Saving worksheet draft…";
    const task=host.saveDraft(worksheet).then(()=>{
      assertActive();draftStatus.textContent="Worksheet draft saved on this device.";
    }).catch(error=>{if(!host.signal.aborted)draftStatus.textContent="Worksheet draft not changed: "+error.message;});
    outstanding.add(task);void task.finally(()=>outstanding.delete(task));
  }
  function mountEditor(state){
    disposeEditor?.();currentDraft=structuredClone(state.worksheet);
    disposeEditor=mountAssignedExcel(editor,host.lesson.bundle,{state:state.worksheet,onChange:changed,submission,
      signal:host.signal,assertActive,onSaved:async receipt=>{receipts.push(receipt);await hooks.beforeSavedRefresh?.(receipt);await panels.refreshHistory();}});
  }
  const panelOptions=()=>{
    const currentHost=host;
    return {host:{...currentHost,
      readPage:async options=>{const result=await currentHost.readPage(options);await hooks.afterHistoryRead?.(result);return result;},
      compare:async()=>{const result=await currentHost.compare();await hooks.afterComparisonRead?.(result);return result;}},
      signal:currentHost.signal,assertActive,beforeResolve:()=>disposeEditor.lockForResolution(),
      onResolved:async result=>{await hooks.beforeRemount?.(result);mountEditor(result.state);}};
  };
  panels=mountCentralAssignedRecords(records,panelOptions());
  mountEditor(host.state);await panels.refresh();
  const clearPrivate=()=>{disposeEditor?.();panels.dispose();host.close();editor.replaceChildren();records.replaceChildren();draftStatus.textContent="";status.textContent="Account view closed. Reopen an authorized account to continue.";};
  host.signal.addEventListener("abort",clearPrivate,{once:true});
  window.central={sample,scope,accountStore,session,packs,context,host,hooks,receipts,frozenInputs,saveCandidates,
    get freezeCount(){return freezeCount;},get currentDraft(){return structuredClone(currentDraft);},
    hasPending:()=>disposeEditor.hasPending(),
    sourceKey:seeded.binding.sourceKey,binding:seeded.binding,panels,
    flush:async()=>{while(outstanding.size)await Promise.allSettled([...outstanding]);},
    row:()=>sample.db.get("study",seeded.binding.sourceKey),
    async prepareOffline(){return packs.download(context,sample.client,()=>{},new AbortController().signal);},
    close:clearPrivate,
    async reopen(){
      disposeEditor?.();panels.dispose();host.close();
      host=await openCentralAssignedJournal({context,session,store:accountStore,namespace,db:sample.db,materialId:seeded.binding.material.id});
      this.host=host;
      panels=mountCentralAssignedRecords(records,panelOptions());
      host.signal.addEventListener("abort",clearPrivate,{once:true});
      this.panels=panels;mountEditor(host.state);await panels.refresh();
    },
    async reopenOffline(){
      disposeEditor?.();panels.dispose();host.close();session.transitionOffline();
      context=await session.refresh();this.context=context;
      host=await openCentralAssignedJournal({context,session,store:accountStore,namespace,db:sample.db,materialId:seeded.binding.material.id});
      this.host=host;
      panels=mountCentralAssignedRecords(records,panelOptions());
      host.signal.addEventListener("abort",clearPrivate,{once:true});
      this.panels=panels;mountEditor(host.state);await panels.refresh();
      status.textContent="Verified fictional saved assignment reopened offline.";
    }
  };
  status.textContent="Verified fictional assignment opened. Local journal review is ready.";
  window.addEventListener("pagehide",event=>{if(!event.persisted){clearPrivate();session.dispose();sample.db.close();}},{once:true});
}catch(error){status.textContent="Local assigned review could not open: "+error.message;throw error;}
