// R4-1C2 — durable, isolated backup staging. NOT a live journal writer,
// complete restore, or permission boundary. No projection or source store
// is changed; promotion requires the subsequent reviewed semantic gate.
import { scopeKey, validateScope, canonicalRecordJSON } from "./record-contracts.mjs";
import { parseBackupManifest, verifyBackupSet, MANIFEST_BYTES, PART_BYTES, STREAMS } from "./backup-format.mjs";
import { captureIdFor, exactTextBytes, recoveryGuard, snapshotJSON } from "./recovery-capture.mjs";
import { planRecoveryCoverage, validateRecoveryInventory, verifyStagedItem, requireRecoveryAccess, PROMOTION_ROWS } from "./recovery-validation.mjs";

export const RECOVERY_STAGE_DB_VERSION=2;
const RECOVERY_PAGE_BYTES=1024*1024;

const HASH=/^[0-9a-f]{64}$/;
const fail=message=>{throw Error(message);};
async function sha(bytes){
  const d=await globalThis.crypto.subtle.digest("SHA-256",bytes);
  return Array.from(new Uint8Array(d),n=>n.toString(16).padStart(2,"0")).join("");
}
function digestId(v){if(typeof v!=="string"||!HASH.test(v))fail("Invalid staged manifest digest.");return v;}
export function recoveryStagingDatabaseName(installationId){
  return "commonplace-lr-recovery-stage:"+captureIdFor(installationId);
}
function open(name){
  return new Promise((resolve,reject)=>{
    const r=indexedDB.open(name,RECOVERY_STAGE_DB_VERSION);let blocked=false;
    r.onupgradeneeded=()=>{
      for(const s of ["sets","manifests","parts","records","recoveryMeta","recoveryPlan","recovered"])
        if(!r.result.objectStoreNames.contains(s))r.result.createObjectStore(s,{keyPath:"key"});
    };
    r.onblocked=()=>{blocked=true;reject(Error("Recovery staging database blocked."));};
    r.onerror=()=>reject(r.error||Error("Recovery staging unavailable."));
    r.onsuccess=()=>{if(blocked)r.result.close();else {r.result.onversionchange=()=>r.result.close();resolve(r.result);}};
  });
}
// The caller explicitly chooses the source scope and local isolated
// installation workspace. These values and the guard do NOT authenticate
// the owner. In particular, a replacement personal installation retains
// the old source scope verbatim; it does not become the source owner.
export async function openRecoveryStaging({sourceScope,installationId,signal,assertActive,authorizeMaterial}){
  const scope=validateScope(sourceScope),sk=scopeKey(scope),guard=recoveryGuard(scope,{signal,assertActive});
  let closed=false;
  const check=()=>{if(closed)fail("Recovery stage closed.");guard();};
  check();
  const db=await open(recoveryStagingDatabaseName(installationId));
  try{check();}catch(e){db.close();throw e;}
  const key=(...parts)=>[sk,...parts];
  function transaction(names,mode,work){
    return new Promise((resolve,reject)=>{
      let tx,error,result;
      try{check();tx=db.transaction(names,mode);}catch(e){reject(e);return;}
      const stop=e=>{error=e;try{tx.abort();}catch{}};
      const aborted=()=>stop(Error("Recovery scope is inactive."));
      const detach=()=>signal.removeEventListener("abort",aborted);
      signal.addEventListener("abort",aborted,{once:true});
      tx.onabort=()=>{detach();reject(error||tx.error||Error("Recovery staging transaction aborted."));};
      tx.oncomplete=()=>{detach();try{check();resolve(result);}catch(e){reject(e);}};
      const get=(name,k,handle)=>{
        const r=tx.objectStore(name).get(k);
        r.onsuccess=()=>{try{check();handle(r.result);}catch(e){stop(e);}};
      };
      const add=(name,row)=>tx.objectStore(name).add(row);
      const put=(name,row)=>tx.objectStore(name).put(row);
      try{check();work({get,add,put,finish:v=>{result=v;}});}catch(e){stop(e);}
    });
  }
  function begin(manifest,raw,id){
    return transaction(["sets","manifests"],"readwrite",({get,add,finish})=>{
      const setKey=key(manifest.export_set_id),mk=key(id);
      get("sets",setKey,known=>{
        if(known&&known.manifest_sha256!==id)fail("Export-set identity reused with different manifest.");
        get("manifests",mk,old=>{
          if(old){
            if(old.raw!==raw||!known)fail("Staged manifest identity mismatch.");
            finish(old);return;
          }
          if(known)fail("Staged manifest receipt missing.");
          const row={key:mk,manifest_sha256:id,export_set_id:manifest.export_set_id,
            capture_id:manifest.capture_id,source_scope:scope,raw,
            status:"staging",partCount:0,recordCount:0};
          add("sets",{key:setKey,manifest_sha256:id});add("manifests",row);finish(row);
        });
      });
    });
  }
  function lookupPart(id,index){
    return transaction(["parts"],"readonly",({get,finish})=>get("parts",key(id,index),finish));
  }
  function stagePart(id,descriptor,raw){
    return transaction(["manifests","parts"],"readwrite",({get,put,add,finish})=>{
      get("manifests",key(id),meta=>{
        if(!meta)fail("Staged manifest missing.");
        const k=key(id,descriptor.index);
        get("parts",k,old=>{
          if(old){
            if(old.raw!==raw||old.sha256!==descriptor.sha256||old.bytes!==descriptor.bytes)
              fail("Conflicting staged backup part.");
            finish(false);return;
          }
          if(meta.status==="integrity-verified")fail("Verified backup part receipt missing.");
          add("parts",{key:k,index:descriptor.index,sha256:descriptor.sha256,bytes:descriptor.bytes,frames:descriptor.frames,raw});
          put("manifests",{...meta,partCount:meta.partCount+1});finish(true);
        });
      });
    });
  }
  function stageRecord(id,item){
    // The verifier delivers a reconstructed exact record only after its
    // fragment/whole-record hashes pass. A retry may revisit the same
    // ordinal; retain one receipt and require the exact same content.
    if(item.manifest_sha256!==id||scopeKey(item.source_scope)!==sk)fail("Staged record scope mismatch.");
    return transaction(["manifests","records"],"readwrite",({get,put,add,finish})=>{
      get("manifests",key(id),meta=>{
        if(!meta||meta.export_set_id!==item.export_set_id||meta.capture_id!==item.capture_id)
          fail("Staged record manifest mismatch.");
        const k=key(id,item.stream,item.ordinal);
        get("records",k,old=>{
          if(old){
            const p=old.item;
            if(p.key!==item.key||p.sha256!==item.sha256||p.bytes!==item.bytes||p.text!==item.text||
                p.manifest_sha256!==item.manifest_sha256||p.export_set_id!==item.export_set_id||
                p.capture_id!==item.capture_id||p.stream!==item.stream||p.ordinal!==item.ordinal||
                scopeKey(p.source_scope)!==scopeKey(item.source_scope))
              fail("Conflicting staged backup record.");
            finish(false);return;
          }
          if(meta.status==="integrity-verified")fail("Verified backup record receipt missing.");
          add("records",{key:k,item});
          put("manifests",{...meta,recordCount:meta.recordCount+1});finish(true);
        });
      });
    });
  }
  function status(id){
    return transaction(["manifests"],"readonly",({get,finish})=>{
      get("manifests",key(digestId(id)),meta=>{
        if(!meta)fail("Staged manifest not found in this scope.");
        // Metadata only. Inert records are not exposed to learning views.
        const {manifest_sha256,export_set_id,capture_id,source_scope,status,partCount,recordCount}=meta;
        finish({manifest_sha256,export_set_id,capture_id,source_scope,status,partCount,recordCount,
          completeHistory:false,promoted:false});
      });
    });
  }
  async function stageBackup({manifestText,readPart}){
    check();
    if(typeof readPart!=="function")fail("Explicit backup part reader required.");
    const manifest=parseBackupManifest(manifestText,scope);
    const id=await sha(exactTextBytes(manifestText,MANIFEST_BYTES));check();
    await begin(manifest,manifestText,id);check();
    const result=await verifyBackupSet({manifestText,expectedScope:scope,signal,
      assertActive:()=>{check();return true;},
      readPart:async descriptor=>{
        check();const saved=await lookupPart(id,descriptor.index);check();
        if(saved){
          if(saved.sha256!==descriptor.sha256||saved.bytes!==descriptor.bytes||saved.frames!==descriptor.frames)
            fail("Staged part receipt mismatch.");
          // The codec independently rehashes this raw saved part on replay.
          return saved.raw;
        }
        const raw=await readPart(descriptor);check();
        if(raw==null)return null;
        const bytes=exactTextBytes(raw,PART_BYTES);
        // Do not persist corrupt part bytes as a successful receipt.
        if(bytes.length===descriptor.bytes&&await sha(bytes)===descriptor.sha256){
          check();await stagePart(id,descriptor,raw);check();
        }
        return raw;
      },
      stageRecord:item=>stageRecord(id,item)
    });
    if(result.status!=="integrity-verified")return {...result,manifest_sha256:id,promoted:false};
    check();
    const expected=STREAMS.reduce((n,s)=>n+(manifest.coverage[s]?.count??0),0);
    await transaction(["manifests"],"readwrite",({get,put,finish})=>{
      get("manifests",key(id),meta=>{
        if(!meta||meta.partCount!==manifest.parts.length||meta.recordCount!==expected||
            result.verifiedParts!==meta.partCount||result.verifiedRecords!==meta.recordCount)
          fail("Incomplete durable staging receipts.");
        put("manifests",{...meta,status:"integrity-verified"});finish(true);
      });
    });
    check();
    return {...result,promoted:false};
  }
  function manifestRow(id){
    return transaction(["manifests"],"readonly",({get,finish})=>{
      get("manifests",key(digestId(id)),row=>{
        if(!row||row.status!=="integrity-verified"||row.manifest_sha256!==id||
            scopeKey(row.source_scope)!==sk)fail("Every selected backup set must be durably integrity-verified.");
        finish(row);
      });
    });
  }
  function stagedRecord(locator){
    return transaction(["records"],"readonly",({get,finish})=>{
      get("records",key(locator.manifestId,locator.stream,locator.ordinal),row=>{
        if(!row?.item)fail("Staged recovery record missing.");
        finish(row.item);
      });
    });
  }
  function lookupRecovery(captureId,required=true){
    captureIdFor(captureId);
    return transaction(["recoveryMeta"],"readonly",({get,finish})=>{
      get("recoveryMeta",key(captureId),row=>{
        if(required&&!row)fail("Recovery inventory has not passed semantic validation.");
        if(row&&scopeKey(row.scope)!==sk)fail("Recovery workspace scope mismatch.");
        finish(row??null);
      });
    });
  }
  async function recheckWorkspace(meta){
    check();
    // Even identity/source-count metadata can disclose central learning
    // membership. Recheck ALL unique captured material requests before
    // promotion or reading an isolated central recovery workspace.
    if(scope.kind==="central"&&typeof authorizeMaterial!=="function")
      fail("Current central material authorization is required.");
    if(!Array.isArray(meta.accesses))fail("Recovery access inventory missing.");
    for(const access of meta.accesses)await requireRecoveryAccess(access,authorizeMaterial,check);
    check();
  }
  function resultMeta(meta){
    return {capture_id:meta.captureId,source_scope:scope,manifestIds:[...meta.manifestIds],
      status:meta.status,coverage:structuredClone(meta.coverage),total:meta.total,next:meta.next,
      totals:{...meta.totals},promoted:meta.status==="recovered-isolated",
      completeHistory:false,liveRestored:false};
  }
  async function recoveryStatus(captureId){
    const meta=await lookupRecovery(captureId);
    await recheckWorkspace(meta);
    return resultMeta(meta);
  }
  async function prepareRecovery(manifestIds){
    check();
    if(!Array.isArray(manifestIds)||!manifestIds.length||manifestIds.length>128)
      fail("Select a bounded recovery manifest inventory.");
    if(scope.kind==="central"&&typeof authorizeMaterial!=="function")
      fail("Current central material authorization is required.");
    // Snapshot input before async reads; the exact selection is immutable.
    const selected=[...manifestIds],entries=[];
    for(const id of selected){
      check();
      const row=await manifestRow(id);
      entries.push({id,raw:row.raw});
    }
    const plan=await planRecoveryCoverage(scope,entries);check();
    const existing=await lookupRecovery(plan.captureId,false);
    if(existing&&existing.selection!==plan.selection)
      fail("This capture already has a selected recovery inventory; retain the original sets.");
    // Do not trust an old status flag alone. Re-verify all exact saved
    // parts and record receipts without fetching any missing external file.
    for(const entry of entries){
      const verified=await stageBackup({manifestText:entry.raw,readPart:()=>null});
      check();
      if(verified.status!=="integrity-verified"||verified.manifest_sha256!==entry.id)
        fail("Selected recovery set is incomplete or damaged.");
    }
    const validated=await validateRecoveryInventory(plan,{read:stagedRecord,authorize:authorizeMaterial,check});
    check();
    const unique=new Map();
    for(const r of validated.receipts)if(r.access!==null)unique.set(canonicalRecordJSON(r.access),r.access);
    const accesses=[...unique.values()];
    snapshotJSON(accesses); // bounded metadata work, not a lifetime history cap
    const prepared={key:key(plan.captureId),captureId:plan.captureId,scope,
      selection:plan.selection,manifestIds:plan.manifestIds,coverage:plan.coverage,
      total:plan.total,next:0,totals:validated.totals,accesses,
      status:plan.total?"restore-in-progress":"recovered-isolated"};
    await recheckWorkspace(prepared);
    const committed=await transaction(["recoveryMeta","recoveryPlan"],"readwrite",({get,add,finish})=>{
      get("recoveryMeta",key(plan.captureId),current=>{
        if(current){
          if(current.selection!==plan.selection||current.total!==prepared.total||
              canonicalRecordJSON(current.totals)!==canonicalRecordJSON(prepared.totals))
            fail("Recovery plan changed; original workspace retained.");
          finish(current);return;
        }
        // Store only compact per-record receipts, not duplicate raw data.
        // No recovered pointer is visible until every semantic check passes.
        validated.receipts.forEach((receipt,index)=>{
          check();add("recoveryPlan",{key:key(plan.captureId,index+1),receipt});
        });
        add("recoveryMeta",prepared);finish(prepared);
      });
    });
    await recheckWorkspace(committed);
    return resultMeta(committed);
  }
  function planPage(captureId,after,through,storeName){
    return transaction([storeName],"readonly",({get,finish})=>{
      const rows=[];
      function next(n){
        if(n>through){finish(rows);return;}
        get(storeName,key(captureId,n),row=>{
          if(!row?.receipt)fail("Recovery checkpoint receipt missing.");
          rows.push({index:n,receipt:row.receipt});next(n+1);
        });
      }
      next(after+1);
    });
  }
  async function checkedRecord(receipt){
    check();
    await requireRecoveryAccess(receipt.access,authorizeMaterial,check);
    const item=await verifyStagedItem(await stagedRecord(receipt),receipt,scope);
    if(item.key!==receipt.key||item.sha256!==receipt.sha256||item.bytes!==receipt.bytes)
      fail("Staged record changed after semantic validation.");
    check();return item;
  }
  async function promoteRecoveryNext(captureId,{limit=PROMOTION_ROWS}={}){
    if(!Number.isSafeInteger(limit)||limit<1||limit>PROMOTION_ROWS)fail("Invalid recovery promotion limit.");
    const meta=await lookupRecovery(captureId);
    await recheckWorkspace(meta);
    if(meta.status==="recovered-isolated")return resultMeta(meta);
    if(meta.status!=="restore-in-progress")fail("Recovery inventory is not eligible.");
    const through=Math.min(meta.total,meta.next+limit);
    const page=await planPage(captureId,meta.next,through,"recoveryPlan");
    for(const row of page)await checkedRecord(row.receipt);
    await recheckWorkspace(meta);
    const committed=await transaction(["recoveryMeta","recovered"],"readwrite",({get,add,put,finish})=>{
      get("recoveryMeta",key(captureId),current=>{
        if(!current||current.selection!==meta.selection)fail("Recovery selection changed.");
        if(current.next!==meta.next||current.status!=="restore-in-progress"){
          finish(current);return; // another tab advanced; retry from durable cursor
        }
        for(const row of page){
          check();add("recovered",{key:key(captureId,row.index),receipt:row.receipt});
        }
        const updated={...current,next:through,status:through===current.total?"recovered-isolated":"restore-in-progress"};
        put("recoveryMeta",updated);finish(updated);
      });
    });
    // If access changes after local commit, leave the original evidence
    // in the isolated workspace but never return it to the stale caller.
    await recheckWorkspace(committed);
    return resultMeta(committed);
  }
  // Read exact recovered evidence, not a live grade projection. Current U8
  // drafts and current journal are untouched, and imported revision/receipt
  // metadata never becomes a live sync intent. A replacement installation
  // reads the retained source scope in this isolated recovery workspace.
  async function readRecoveredPage(captureId,{after=0,limit=PROMOTION_ROWS,maxBytes=RECOVERY_PAGE_BYTES}={}){
    if(!Number.isSafeInteger(after)||after<0||!Number.isSafeInteger(limit)||limit<1||limit>PROMOTION_ROWS||
        !Number.isSafeInteger(maxBytes)||maxBytes<65536||maxBytes>RECOVERY_PAGE_BYTES)
      fail("Invalid recovered page bounds.");
    const meta=await lookupRecovery(captureId);
    await recheckWorkspace(meta);
    if(meta.status!=="recovered-isolated"||meta.next!==meta.total)fail("Restore in progress; recovered reader remains closed.");
    if(after>meta.total)fail("Recovered page cursor outside inventory.");
    const pointers=await planPage(captureId,after,Math.min(meta.total,after+limit),"recovered");
    const rows=[];let bytes=0,next=after;
    for(const {index,receipt} of pointers){
      if(rows.length&&bytes+receipt.bytes>maxBytes)break;
      const item=await checkedRecord(receipt);
      rows.push({index,classification:receipt.classification,stream:item.stream,ordinal:item.ordinal,
        key:item.key,text:item.text,sha256:item.sha256,source_scope:scope});
      bytes+=item.bytes;next=index;
      if(bytes>=maxBytes)break; // one large original is allowed within record bound
    }
    await recheckWorkspace(meta);
    return {rows,next,upper:meta.total,complete:next===meta.total,bytes,
      source_scope:scope,completeHistory:false,liveRestored:false};
  }
  return Object.freeze({stageBackup,status,prepareRecovery,promoteRecoveryNext,recoveryStatus,readRecoveredPage,
    close(){closed=true;db.close();}});
}
