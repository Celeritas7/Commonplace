// R4-3: additive, resumable reconciliation for one verified assigned U8 key.
// Source capture and import checkpoints are the existing companion transactions.
// This adapter never changes the U8 row or makes a network/access decision.
import {scopeKey,validateScope} from "./record-contracts.mjs";
import {IMPORT_ITEMS} from "./legacy-source.mjs";
import {canonicalCentralSource,centralSourceDigest} from "./central-comparison-token.mjs";

const fail=message=>{throw Error(message);};
const complete=status=>status==="complete"||status==="complete-with-quarantine";

export function createCentralReconciler({journal,scope:input,binding:sourceBinding,readRow,assertActive}){
  const scope=validateScope(input),binding=structuredClone(sourceBinding);
  if(scope.kind!=="central"||scopeKey(journal?.scope)!==scopeKey(scope)||
      typeof readRow!=="function"||typeof assertActive!=="function"||
      typeof journal.captureLegacySource!=="function"||typeof journal.importNext!=="function")
    fail("A verified central journal, source binding and active owner guard are required.");
  const check=()=>{if(assertActive(scope)!==true)fail("Central reconciliation scope is inactive.");};
  const locator="central-u8:"+binding.sourceKey;
  check();

  async function reconcileRow(input,{maxChunks=32,limit=IMPORT_ITEMS}={}){
    if(!Number.isSafeInteger(maxChunks)||maxChunks<1||maxChunks>1024||
        !Number.isSafeInteger(limit)||limit<1||limit>IMPORT_ITEMS)
      fail("Invalid central reconciliation bounds.");
    check();
    // Capture all alternatives together before importing any of them. Source
    // bytes include pending UUID/base, history and nested conflict envelopes.
    const raw=canonicalCentralSource(input),row=JSON.parse(raw);
    if(row?.key!==binding.sourceKey||row?.data?.owner!==scope.owner_id)
      fail("Central reconciliation source owner or key mismatch.");
    const rowFingerprint=await centralSourceDigest(raw);check();
    let source=await journal.captureLegacySource({...binding,origin:"u8-study-row",locator,raw});check();
    let chunks=0;
    while(!complete(source.status)&&chunks<maxChunks){
      const result=await journal.importNext(source.id,binding,{limit});check();
      source=result.source;chunks++;
      // Another tab may have committed the next chunk. Its persisted cursor
      // is authoritative; repeat from it without deleting or replacing data.
      if(!["pending","complete","stale"].includes(result.status))
        fail("Unsupported central reconciliation continuation.");
    }
    return Object.freeze({sourceId:source.id,sourceKey:binding.sourceKey,rowFingerprint,
      status:source.status,complete:complete(source.status),chunks,
      cursor:structuredClone(source.cursor),counts:structuredClone(source.counts)});
  }
  async function reconcile(options){
    check();const row=await readRow(binding.sourceKey);check();
    if(!row)fail("The assigned legacy source is unavailable; no source was replaced.");
    return reconcileRow(row,options);
  }
  return Object.freeze({reconcile,reconcileRow});
}
