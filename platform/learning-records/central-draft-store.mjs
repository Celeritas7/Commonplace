// R4-3 candidate adapter over the unchanged U8 v1 database. The published
// sync-store and offline shell remain pinned. No cloud operation is sent here.
import {ownedKey} from "../offline/database.mjs";
import {initialAttempt,validateAttempt} from "../learn/progress.mjs";
import {scopeKey,validateScope} from "./record-contracts.mjs";
import {canonicalCentralSource,verifyCentralComparisonToken,assertCentralComparisonCurrent} from "./central-comparison-token.mjs";
import {centralBridgeIdentity} from "./central-bridge-contract.mjs";

const same=(a,b)=>canonicalCentralSource(a)===canonicalCentralSource(b);
const natural=v=>Number.isSafeInteger(v)&&v>=0;
const revision=v=>typeof v==="string"&&/^(0|[1-9][0-9]{0,18})$/.test(v);
const fail=message=>{throw Error(message);};

export async function openCentralDraftStore({db,scope:input,binding,material,assertActive,legacy=null}){
  const scope=validateScope(input),identity={section:"office.excel",kind:"progress",id:binding.originalProgressIdentity};
  const sourceKey=ownedKey(scope.owner_id,identity.section,identity.kind,identity.id);
  if(scope.kind!=="central"||binding.sourceKey!==sourceKey||binding.material.id!==material.id||
      binding.material.version!==material.version||typeof assertActive!=="function")
    fail("An exact authorized assigned draft is required.");
  const check=()=>{if(assertActive(scope)!==true)fail("Central draft scope is inactive.");};
  function validate(data){
    check();
    if(!data||data.owner!==scope.owner_id||data.material!==material.id||!same(data.identity,identity)||
        !natural(data.local_version)||!revision(data.base_revision)||typeof data.dirty!=="boolean"||
        !Array.isArray(data.conflicts)||!Array.isArray(data.history))
      fail("Saved assigned draft identity or metadata is invalid; the original was kept.");
    validateAttempt(data.value,material);
    return data;
  }
  function increment(data){
    if(!Number.isSafeInteger(data.local_version+1))fail("Draft revision exhausted; saved work was kept.");
    data.local_version++;
  }
  check();
  const initial=validateAttempt(legacy?.value??initialAttempt(material),material);
  const first=await db.update("study",sourceKey,existing=>{
    check();
    return validate(existing??{owner:scope.owner_id,identity,material:material.id,value:initial,
      local_version:0,base_revision:"0",base_value:null,dirty:!!legacy,pending:null,conflicts:[],history:[]});
  });
  check();
  async function read(){
    check();const data=await db.get("study",sourceKey);check();
    return {key:sourceKey,data:validate(data)};
  }
  async function save(value,{expectedVersion,writer}){
    check();value=validateAttempt(value,material);
    if(!natural(expectedVersion)||typeof writer!=="string"||!writer.length)fail("A draft writer and revision are required.");
    let applied=false;
    const data=await db.update("study",sourceKey,current=>{
      const row=validate(current);
      if(row.local_version!==expectedVersion||row.conflicts.length){
        const alternative={id:writer,source:"tab",value};
        const previous=row.conflicts.findIndex(x=>x.id===writer);
        if(previous<0)row.conflicts.push(alternative);else row.conflicts[previous]=alternative;
      }else{
        row.value=value;increment(row);row.dirty=!same(value,row.base_value);applied=true;
      }
      // Existing pending UUID/value/revision is never changed by a local edit.
      canonicalCentralSource({key:sourceKey,data:row});
      return row;
    });
    check();return {applied,row:{key:sourceKey,data}};
  }
  async function bridge(intent){
    check();
    if(intent.source_key!==sourceKey||scopeKey(intent.scope)!==scopeKey(scope))fail("Draft bridge scope mismatch.");
    const identity=centralBridgeIdentity({event_id:intent.event_id,digest:intent.digest});
    const candidate=validateAttempt(intent.candidate,material);
    const alternativeId="journal:"+identity.event_id+":"+identity.digest.slice("lr1:sha256:".length);
    const expected=await verifyCentralComparisonToken(intent.expected);check();
    if(expected.source_key!==sourceKey)fail("Draft bridge source mismatch.");
    let result;
    await db.update("study",sourceKey,current=>{
      const row=validate(current);
      if(same(row.value,candidate)){
        result={status:"complete",alreadyApplied:true,row:{key:sourceKey,data:row}};return undefined;
      }
      const retain=reason=>{
        const alternatives=[...row.conflicts];
        for(const history of row.history)if(Array.isArray(history?.conflicts))alternatives.push(...history.conflicts);
        for(const copy of alternatives)if(copy?.id===alternativeId&&(!Object.hasOwn(copy,"value")||!same(copy.value,candidate)))
          fail("Retained journal worksheet identity conflict; original alternatives were kept.");
        const holds=copy=>copy!=null&&Object.hasOwn(copy,"value")&&same(copy.value,candidate);
        // Only this submission's stable identity proves a lost-marker replay.
        // A later deliberate submission may have identical worksheet answers;
        // its different event ID still needs its own selectable alternative.
        const alreadyRetained=alternatives.some(copy=>copy?.id===alternativeId&&holds(copy));
        if(!alreadyRetained){
          row.conflicts.push({id:alternativeId,source:"journal",value:candidate});
          canonicalCentralSource({key:sourceKey,data:row});
        }
        result={status:"retained",reason,alternativeId,alreadyRetained,row:{key:sourceKey,data:row}};
        return alreadyRetained?undefined:row;
      };
      try{assertCentralComparisonCurrent({key:sourceKey,data:row},expected);}
      catch(error){
        if(error.code!=="STALE_CENTRAL_COMPARISON")throw error;
        return retain("newer-draft");
      }
      if(row.conflicts.length){
        return retain("conflict");
      }
      row.value=candidate;increment(row);row.dirty=!same(candidate,row.base_value);
      canonicalCentralSource({key:sourceKey,data:row});
      result={status:"complete",alreadyApplied:false,row:{key:sourceKey,data:row}};
      return row;
    });
    check();return result;
  }
  async function resolve(choice,comparison){
    check();const expected=await verifyCentralComparisonToken(comparison);check();
    if(expected.source_key!==sourceKey)fail("Conflict comparison source mismatch.");
    const data=await db.update("study",sourceKey,current=>{
      const row=validate(current);
      assertCentralComparisonCurrent({key:sourceKey,data:row},expected);
      const chosen=choice==="local"?{value:row.value}:row.conflicts.find(x=>x.id===choice);
      if(!chosen||chosen.value===null)fail("Choose an available saved worksheet.");
      const value=validateAttempt(chosen.value,material),cloud=row.conflicts.find(x=>x.source==="cloud");
      if(cloud){
        if(!revision(cloud.revision))fail("The cloud revision is invalid; saved alternatives were kept.");
        row.base_revision=cloud.revision;row.base_value=cloud.value;
      }
      row.history.push({value:row.value,conflicts:row.conflicts});
      row.value=value;increment(row);row.conflicts=[];row.dirty=!same(value,row.base_value);
      // An existing in-flight v1 operation is immutable until its own receipt.
      // Reconciliation archived its original value/base before this choice.
      canonicalCentralSource({key:sourceKey,data:row});
      return row;
    });
    check();return {key:sourceKey,data};
  }
  return Object.freeze({sourceKey,initial:{key:sourceKey,data:first},read,save,bridge,resolve});
}
