// R4-2E: read-only personal recovery workspace and explicit checkpoint copy.
// Source event identities are never rewritten or delivered to a live journal.
import {canonicalRecordJSON,validateScope,scopeKey,recordDigest} from "./record-contracts.mjs";
import {readPersonalProgress} from "./personal-progress.mjs";
import {checkpointSlot,checkpointToken,verifyStudyCheckpointRow,canCopyPersonalCheckpoint} from "./personal-checkpoints.mjs";
import {STREAMS} from "./backup-format.mjs";
const fail=m=>{throw Error(m);};
const same=(a,b)=>canonicalRecordJSON(a)===canonicalRecordJSON(b);
const copy=v=>JSON.parse(canonicalRecordJSON(v));
function local(input){
  const scope=validateScope(input);if(scope.kind!=="personal")fail("Explicit personal installation required.");return scope;
}
async function complete(stage,id){
  const s=await stage.recoveryStatus(id);
  const scope=local(s.source_scope);
  if(s.status!=="recovered-isolated"||!s.promoted||s.next!==s.total)fail("Recovery is incomplete; reader remains closed.");
  return {...s,source_scope:scope};
}
function streamStart(meta,stream){
  const i=STREAMS.indexOf(stream);if(i<0)fail("Unknown recovered stream.");
  return STREAMS.slice(0,i).reduce((n,s)=>n+(meta.coverage[s]?.count??0),0);
}
async function* streamRows(stage,meta,stream,check){
  const range=meta.coverage[stream];
  if(!range)return;
  const start=streamStart(meta,stream);let after=0;
  while(after<range.count){
    check();const page=await stage.readRecoveredPage(meta.capture_id,{after:start+after,limit:Math.min(100,range.count-after)});check();
    if(page.upper!==meta.total||scopeKey(page.source_scope)!==scopeKey(meta.source_scope)||!page.rows.length)fail("Recovered stream changed.");
    for(const item of page.rows){
      if(item.stream!==stream||item.ordinal!==++after||item.index!==start+after)fail("Recovered stream sequence mismatch.");
      yield item;
    }
    if(page.next!==start+after)fail("Recovered stream cursor mismatch.");
  }
}
export async function readRecoveredPersonalProgress(stage,captureId,{check=()=>{}}={}){
  const meta=await complete(stage,captureId),scope=meta.source_scope,identities=new Map();
  const upper=meta.coverage["journal-variants"].upper;
  for await(const item of streamRows(stage,meta,"identity-index",check)){
    const row=JSON.parse(item.text);
    if(identities.has(row.eventId)||!Number.isSafeInteger(row.variantCount)||row.variantCount<1)fail("Recovered identity index invalid.");
    identities.set(row.eventId,{eventId:row.eventId,variantCount:row.variantCount,collision:row.variantCount>1});
  }
  const adapter={
    async readVerifiedPage({after=0,upper:cutoff=upper}={}){
      if(cutoff!==upper||after<0||after>upper)fail("Recovered journal cursor invalid.");
      if(after===upper)return {rows:[],verification:[],upper,next:after,complete:true};
      check();
      const page=await stage.readRecoveredPage(captureId,{after,limit:Math.min(100,upper-after)});
      if(page.upper!==meta.total||scopeKey(page.source_scope)!==scopeKey(scope))fail("Recovered journal scope changed.");
      const rows=[],verification=[];
      for(const item of page.rows){
        if(item.stream!=="journal-variants"||item.index!==after+rows.length+1||item.ordinal!==item.index)fail("Recovered journal sequence mismatch.");
        const row=JSON.parse(item.text);
        rows.push({sequence:row.sequence,sealed:row.sealed});
        verification.push(item.classification==="unsupported-variant-archive"?"unsupported-or-invalid":"supported");
      }
      check();return {rows,verification,upper,next:page.next,complete:page.next===upper};
    },
    async readIdentity(id){check();return identities.get(id.toLowerCase())??null;},
    async readPage(){check();const current=await complete(stage,captureId);if(!same(current.manifestIds,meta.manifestIds))fail("Recovery selection changed.");return {upper};}
  };
  const projection=await readPersonalProgress(adapter,scope,{check});
  return {...projection,coverage:"isolated-recovered-personal-records",sourceScope:scope,captureId,completeHistory:false,liveRestored:false};
}
export async function readRecoveredCheckpoint(stage,captureId,index){
  const meta=await complete(stage,captureId),start=streamStart(meta,"progress-checkpoints"),count=meta.coverage["progress-checkpoints"]?.count??0;
  if(!Number.isSafeInteger(index)||index<=start||index>start+count)fail("Select a recovered study checkpoint.");
  const page=await stage.readRecoveredPage(captureId,{after:index-1,limit:1});
  const item=page.rows[0];
  if(!item||item.index!==index||item.stream!=="progress-checkpoints"||item.classification!=="personal-study-alternative"||
      scopeKey(item.source_scope)!==scopeKey(meta.source_scope))fail("Recovered study alternative is unavailable.");
  const row=await verifyStudyCheckpointRow(meta.source_scope,JSON.parse(item.text));
  return {captureId,index,sourceScope:meta.source_scope,sourceDigest:item.sha256,row};
}
function comparable(row){
  if(!row)return null;
  return {revision:row.revision,digest:row.digest,savedAt:row.saved_at,checkpoint:row.checkpoint};
}
export async function compareRecoveredCheckpoint({stage,captureId,index,journal,destinationScope}){
  const destination=local(destinationScope);
  if(scopeKey(journal.scope)!==scopeKey(destination))fail("Destination journal scope mismatch.");
  const source=await readRecoveredCheckpoint(stage,captureId,index),slot=checkpointSlot(source.row.checkpoint);
  const active=await journal.readStudyCheckpoint(slot);
  if(active&&active.scope!==scopeKey(destination))fail("Destination checkpoint scope mismatch.");
  const disposition=!active?"vacant":same(active.checkpoint,source.row.checkpoint)?"already-present":"different";
  const comparison={captureId,index,sourceScope:source.sourceScope,sourceDigest:source.sourceDigest,sourceRowDigest:source.row.digest,
    destinationScope:destination,slot,activeToken:checkpointToken(active),disposition};
  return {comparison,comparisonDigest:await recordDigest(comparison),recovered:comparable(source.row),active:comparable(active)};
}
// Never replace a different saved checkpoint. This copy is new local work;
// the source checkpoint and its provenance remain in the recovered workspace.
export async function copyRecoveredCheckpoint({stage,journal,destinationScope,decision,confirmed,writeId,savedAt}){
  if(confirmed!==true)fail("Explicit recovered checkpoint copy confirmation required.");
  const d=copy({comparison:decision.comparison,comparisonDigest:decision.comparisonDigest}),current=await compareRecoveredCheckpoint({stage,captureId:d.comparison.captureId,index:d.comparison.index,journal,destinationScope});
  if(current.comparisonDigest!==d.comparisonDigest||!same(current.comparison,d.comparison))return {status:"stale",comparison:current};
  if(current.comparison.disposition==="already-present")return {status:"already-present"};
  if(current.comparison.disposition!=="vacant")return {status:"different",comparison:current};
  // Only explicitly supported shapes are eligible for copy. The receiving
  // editor still has to reconstruct and validate native state before applying.
  const checkpoint=current.recovered.checkpoint;
  if(!canCopyPersonalCheckpoint(checkpoint))return {status:"controller-review-required"};
  const result=await journal.saveStudyCheckpoints([{checkpoint,expected:null,writeId,savedAt}]);
  return result.status==="saved"||result.status==="duplicate"?{status:"copied",row:result.rows[0]}:{status:"stale"};
}
