// R4-1C2 — durable, isolated backup staging. NOT a live journal writer,
// complete restore, or permission boundary. No projection or source store
// is changed; promotion requires the subsequent reviewed semantic gate.
import { scopeKey, validateScope } from "./record-contracts.mjs";
import { parseBackupManifest, verifyBackupSet, MANIFEST_BYTES, PART_BYTES, STREAMS } from "./backup-format.mjs";
import { captureIdFor, exactTextBytes, recoveryGuard } from "./recovery-capture.mjs";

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
    const r=indexedDB.open(name,1);let blocked=false;
    r.onupgradeneeded=()=>{
      for(const s of ["sets","manifests","parts","records"])r.result.createObjectStore(s,{keyPath:"key"});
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
export async function openRecoveryStaging({sourceScope,installationId,signal,assertActive}){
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
            if(p.key!==item.key||p.sha256!==item.sha256||p.bytes!==item.bytes||p.text!==item.text)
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
  return Object.freeze({stageBackup,status,close(){closed=true;db.close();}});
}
