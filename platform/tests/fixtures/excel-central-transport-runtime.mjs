// Explicit loopback browser fixture. Network routes are supplied by Playwright
// and run the real candidate gateway/SQL against fictional Auth responses.
import {createOfflineSample} from "../../learn/offline-sample.mjs";
import {createAccountStore} from "../../lib/account-store.mjs";
import {createOfflineSession} from "../../offline/session.mjs";
import {createPackManager} from "../../offline/packs.mjs";
import {importPublicKey} from "../../offline/lease.mjs";
import {ownedKey} from "../../offline/database.mjs";
import {openLearningRecords} from "../../learning-records/companion-store.mjs";
import {openCentralAssignedJournal} from "../../learning-records/central-assigned-host.mjs";
import {createCentralTransportRequest} from "../../learning-records/central-transport-client.mjs";
import {mountCentralTransport} from "../../learning-records/central-transport-view.mjs";
import {mountCentralAssignedRecords} from "../../learning-records/central-assigned-view.mjs";
import {mountAssignedExcel} from "../../../Office_work/Excel_study/assigned-lesson.mjs";
import {attempt,state as legacyState,id} from "./excel-learning-source.mjs";

if(location.protocol!=="http:"||!["127.0.0.1","localhost","[::1]"].includes(location.hostname)||
    location.pathname!=="/platform/tests/fixtures/excel-central-transport.html")throw Error("Explicit loopback fixture required.");
const status=document.querySelector("#fixture-status"),draftStatus=document.querySelector("#draft-status"),
  editor=document.querySelector("#central-editor"),records=document.querySelector("#central-records"),syncRoot=document.querySelector("#central-sync");
try{
  const config=await(await fetch("./excel-central-transport-config.json")).json(),namespace=config.scope.namespace,
    sample=await createOfflineSample(namespace),params=new URLSearchParams(location.search);
  sample.state.userId=config.scope.owner_id;
  sample.state.items.clear();sample.state.items.set(config.material.id,config.material);
  sample.state.allowed.clear();sample.state.allowed.add(config.material.id);
  const originalRPC=sample.client.rpc.bind(sample.client),originalInvoke=sample.client.functions.invoke.bind(sample.client.functions);
  const headers=()=>({"Content-Type":"application/json",Authorization:"Bearer synthetic-"+sample.state.userId});
  sample.client.rpc=async(name,args)=>{
    if(name!=="cp_read_material")return originalRPC(name,args);
    const response=await fetch("./excel-central-transport-rpc",{method:"POST",headers:headers(),body:JSON.stringify({name,args})});
    return response.json();
  };
  sample.client.functions.invoke=async(name,options)=>{
    if(name!=="learning-records")return originalInvoke(name,options);
    try{
      const response=await fetch("./excel-central-transport-gateway",{method:"POST",headers:headers(),body:JSON.stringify(options.body),signal:options.signal});
      return response.ok?{data:await response.json()}:{error:{context:response}};
    }catch(error){return {error};}
  };
  const accountStore=createAccountStore(localStorage,namespace),publicKey=await importPublicKey(sample.publicJwk);
  let session;
  const packs=createPackManager({db:sample.db,namespace,origin:sample.origin,publicKey,check:c=>session.check(c)});
  session=createOfflineSession({store:accountStore,storage:localStorage,namespace,loadClient:async()=>sample.client,packs});
  let context=await session.refresh();const scope={kind:"central",namespace,owner_id:context.userId};
  const sourceKey=ownedKey(scope.owner_id,"office.excel","progress",config.target.progress_identity);
  if(params.has("legacy")&&!await sample.db.get("study",sourceKey)){
    const value=legacyState(Array.from({length:Number(params.get("legacy"))},(_,i)=>attempt(i+1)));
    await sample.db.put("study",sourceKey,{owner:scope.owner_id,identity:{section:"office.excel",kind:"progress",id:config.target.progress_identity},
      material:config.material.id,local_version:1,base_revision:"0",dirty:true,value,base_value:null,
      pending:{id:id(900),value:structuredClone(value),revision:"0",local_version:1},conflicts:[],history:[]});
  }
  const transportRequest=createCentralTransportRequest(sample.client),outstanding=new Set(),receipts=[];
  let host,journal,disposeEditor,panels,syncView;
  const assertActive=()=>{if(!host||host.signal.aborted)throw Error("Assigned host closed.");session.check(context);return true;};
  const clearPrivate=()=>{
    disposeEditor?.();panels?.dispose();syncView?.dispose();journal?.close();
    editor.replaceChildren();records.replaceChildren();syncRoot.replaceChildren();draftStatus.textContent="";
    status.textContent="Account view closed. Reopen an authorized account to continue.";
  };
  function mountEditor(state){
    disposeEditor?.();disposeEditor=mountAssignedExcel(editor,host.lesson.bundle,{state:state.worksheet,signal:host.signal,assertActive,
      submission:host.submission,onSaved:async receipt=>{receipts.push(receipt);await panels.refreshHistory();},
      onChange:worksheet=>{
        const task=host.saveDraft(worksheet).then(()=>{assertActive();draftStatus.textContent="Worksheet draft saved on this device.";})
          .catch(error=>{if(!host.signal.aborted)draftStatus.textContent=error.message;});
        outstanding.add(task);void task.finally(()=>outstanding.delete(task));
      }});
  }
  async function open(){
    host=await openCentralAssignedJournal({context,session,store:accountStore,namespace,db:sample.db,
      materialId:config.material.id,transportRequest});
    journal=await openLearningRecords({scope,signal:host.signal,assertActive:()=>assertActive()});
    panels=mountCentralAssignedRecords(records,{host,signal:host.signal,assertActive,
      beforeResolve:()=>disposeEditor.lockForResolution(),onResolved:result=>mountEditor(result.state)});
    mountEditor(host.state);
    syncView=mountCentralTransport(syncRoot,{host,assertActive,onSynced:()=>panels.refreshHistory()});
    host.signal.addEventListener("abort",clearPrivate,{once:true});await panels.refresh();
  }
  await open();
  window.transportFixture={sample,scope,sourceKey,config,accountStore,session,packs,receipts,
    get host(){return host;},get journal(){return journal;},get context(){return context;},
    row:()=>sample.db.get("study",sourceKey),flush:async()=>{while(outstanding.size)await Promise.allSettled([...outstanding]);},
    async reopen(){host.close();await open();status.textContent="Verified local transport candidate ready.";},
    async prepareOffline(){return packs.download(context,sample.client,()=>{},new AbortController().signal);},
    async reopenOffline(){host.close();session.transitionOffline();context=await session.refresh();await open();status.textContent="Verified saved assignment reopened offline.";}
  };
  status.textContent="Verified local transport candidate ready.";
  window.addEventListener("pagehide",event=>{if(!event.persisted){host.close();session.dispose();sample.db.close();}},{once:true});
}catch(error){status.textContent="Transport fixture could not open: "+error.message;throw error;}
