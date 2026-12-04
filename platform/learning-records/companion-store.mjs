// R4-1B1: companion IndexedDB only; not imported by any live application.
// All writes are synthetic/explicit caller operations. Never touch U8 stores.
import { canonicalRecordJSON, scopeKey, validateScope, EVENT_BYTES } from "./record-contracts.mjs";
import { bindLegacySource, prepareLegacyCapture, planLegacyChunk, firstCursor, verifyCapturedRaw } from "./legacy-source.mjs";

export const JOURNAL_DB_VERSION = 1;
export const PAGE_ROWS = 100;
export const PAGE_BYTES = 1024 * 1024;
const stores = ["variants","identities","sources","rawSources","links","counters"];
const encoder = new TextEncoder();
const sourceIdPattern = /^lr1:sha256:[0-9a-f]{64}$/;
const eventIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const fail = message => {throw Error(message);};
const positive = n=>Number.isSafeInteger(n)&&n>=0;
const bytesOf = value => encoder.encode(JSON.stringify(value)).byteLength;
function boundPage(limit,maxBytes) {
  if (!Number.isSafeInteger(limit)||limit<1||limit>PAGE_ROWS||
      !Number.isSafeInteger(maxBytes)||maxBytes<2*EVENT_BYTES||maxBytes>PAGE_BYTES)
    fail("Invalid learning-record page bounds.");
}
function validSourceId(id) {
  if (typeof id!=="string"||!sourceIdPattern.test(id)) fail("Invalid source capture identity.");
  return id;
}
export function journalDatabaseName(input) {
  const s=validateScope(input);
  if(s.kind==="central")return "commonplace-lr:central:"+s.namespace;
  if(s.kind==="personal")return "commonplace-lr:personal:"+s.installation_id;
  return "commonplace-lr:sample:"+s.namespace;
}
function openDatabase(name) {
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open(name,JOURNAL_DB_VERSION);
    let blocked=false;
    request.onupgradeneeded=()=>{
      const db=request.result;
      for(const name of stores)db.createObjectStore(name,{keyPath:"key"});
      request.transaction.objectStore("variants").createIndex("sequence",["scope","sequence"],{unique:true});
    };
    request.onblocked=()=>{blocked=true;reject(Error("Close older learning-record tabs and retry."));};
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>{
      const db=request.result;
      if(blocked){db.close();return;}
      db.onversionchange=()=>db.close();
      resolve(db);
    };
  });
}

// Scope is bound when opened and all keys include it. The explicit guard is
// a future host integration seam, not a substitute for verified account/material
// authorization. No live host calls this API in R4-1B1.
export async function openLearningRecords({scope:input,signal,assertActive}) {
  const scope=validateScope(input), sk=scopeKey(scope);
  if(!signal||typeof signal.addEventListener!=="function"||typeof assertActive!=="function")
    fail("An explicit active-scope guard and abort signal are required.");
  let closed=false;
  const check=()=>{
    if(closed||signal.aborted||assertActive(scope)!==true)fail("Learning-record scope is inactive.");
  };
  check();
  const db=await openDatabase(journalDatabaseName(scope));
  try {check();}catch(e){db.close();throw e;}
  const key=(...parts)=>[sk,...parts];
  const transaction=(names,mode,work)=>new Promise((resolve,reject)=>{
    let tx, error, result;
    try {check();tx=db.transaction(names,mode);}catch(e){reject(e);return;}
    const stop=e=>{error=e;try{tx.abort();}catch{}};
    const aborted=()=>stop(Error("Learning-record scope is inactive."));
    const detach=()=>signal.removeEventListener("abort",aborted);
    signal.addEventListener("abort",aborted,{once:true});
    tx.onabort=()=>{detach();reject(error||tx.error||Error("Learning-record transaction aborted."));};
    tx.oncomplete=()=>{
      detach();
      // A commit before scope loss is still durable in the original scope.
      // Do not expose its result in a stale view; retry under that scope.
      try{check();resolve(result);}catch(e){reject(e);}
    };
    const on=(request,handle)=>{
      request.onsuccess=()=>{try{check();handle(request.result,request);}catch(e){stop(e);}};
      // Request errors retain IndexedDB's default abort behavior.
    };
    const get=(name,k,handle)=>on(tx.objectStore(name).get(k),handle);
    const put=(name,row)=>tx.objectStore(name).put(row);
    const add=(name,row)=>tx.objectStore(name).add(row);
    const finish=v=>{result=v;};
    try{check();work({tx,on,get,put,add,finish});}catch(e){stop(e);}
  });
  const readSourceUnverified=id=>transaction(["sources","rawSources"],"readonly",({get,finish})=>{
    const k=key(validSourceId(id));
    get("sources",k,meta=>{
      if(!meta)fail("Source capture not found in this scope.");
      get("rawSources",k,raw=>{
        if(!raw||typeof raw.raw!=="string")fail("Source archive is incomplete.");
        finish({meta,raw:raw.raw});
      });
    });
  });

  async function readSource(id) {
    const captured=await readSourceUnverified(id);
    await verifyCapturedRaw(captured.raw,captured.meta);
    check();
    return captured;
  }

  async function captureLegacySource(input) {
    check();
    const prepared=await prepareLegacyCapture(scope,input);
    check();
    const {raw,...fields}=prepared;
    return transaction(["sources","rawSources"],"readwrite",({get,add,finish})=>{
      const k=key(fields.id);
      get("sources",k,existing=>{
        if(existing){
          if(existing.bindingDigest!==fields.bindingDigest||
              existing.rawDigest!==fields.rawDigest||existing.rawBytes!==fields.rawBytes||
              existing.origin!==fields.origin||existing.locator!==fields.locator||
              existing.sourceKey!==fields.sourceKey)fail("Source capture association mismatch.");
          get("rawSources",k,archived=>{
            if(!archived||archived.raw!==raw)fail("Source archive does not match capture.");
            finish(existing);
          });
          return;
        }
        const meta={key:k,...fields,status:"pending",cursor:firstCursor(),
          counts:{new:0,duplicate:0,collision:0,quarantined:0,empty:0}};
        add("rawSources",{key:k,raw});
        add("sources",meta);
        finish(meta);
      });
    });
  }

  async function importNext(id,binding,options={}) {
    check();
    const bound=await bindLegacySource(scope,binding);
    check();
    const {meta,raw}=await readSource(id);
    if(meta.bindingDigest!==bound.bindingDigest||meta.sourceKey!==bound.sourceKey)
      fail("Source association changed; preserve and review the original.");
    if(meta.status!=="pending")return {status:"complete",source:meta};
    const chunk=await planLegacyChunk(raw,meta,bound,options);
    check();
    return transaction(["sources","variants","identities","links","counters"],"readwrite",
      ({get,put,add,finish})=>{
        get("sources",key(id),current=>{
          if(!current)fail("Source capture not found.");
          if(current.status!=="pending"||
              canonicalRecordJSON(current.cursor)!==canonicalRecordJSON(meta.cursor)){
            finish({status:"stale",source:current});return;
          }
          if(current.bindingDigest!==bound.bindingDigest)fail("Source association changed.");
          get("counters",sk,counter=>{
            let sequence=counter?.sequence??0;
            if(!positive(sequence))fail("Invalid journal sequence.");
            const counts={...current.counts};
            function next(index){
              if(index===chunk.items.length){
                const updated={...current,cursor:chunk.cursor,counts,
                  status:chunk.done?(counts.quarantined?"complete-with-quarantine":"complete"):"pending"};
                put("counters",{key:sk,sequence});
                put("sources",updated);
                finish({status:chunk.done?"complete":"pending",source:updated});
                return;
              }
              const item=chunk.items[index];
              const link={key:key(id,item.ordinal),sourceId:id,ordinal:item.ordinal,path:item.path};
              const saveLink=(outcome,fields={})=>{
                counts[outcome]++;
                add("links",{...link,outcome,...fields});
                next(index+1);
              };
              if(item.outcome!=="attempt"){
                saveLink(item.outcome,{reason:item.reason});return;
              }
              const sealed=item.sealed, eventId=sealed.record.event_id.toLowerCase(), digest=sealed.digest;
              const vk=key(eventId,digest), ik=key(eventId);
              get("variants",vk,existing=>{
                if(existing){
                  if(canonicalRecordJSON(existing.sealed.record)!==canonicalRecordJSON(sealed.record)||
                      existing.sealed.digest!==digest)fail("Retained variant integrity mismatch.");
                  saveLink("duplicate",{eventId,digest});return;
                }
                get("identities",ik,identity=>{
                  const prior=identity?.variantCount??0;
                  if(!positive(prior)||!Number.isSafeInteger(prior+1)||!Number.isSafeInteger(sequence+1))
                    fail("Journal sequence exhausted; no history removed.");
                  sequence++;
                  const row={key:vk,scope:sk,sequence,sealed};
                  add("variants",row);
                  put("identities",{key:ik,eventId,variantCount:prior+1});
                  saveLink(prior?"collision":"new",{eventId,digest});
                });
              });
            }
            next(0);
          });
        });
      });
  }

  // Immutable variant pages use a captured upper sequence, not client time.
  // Collision count and source statuses are separately read mutable metadata;
  // this is not the consistent multi-store backup snapshot required by R4-1C.
  function readPage({after=0,upper,limit=PAGE_ROWS,maxBytes=PAGE_BYTES}={}){
    boundPage(limit,maxBytes);
    if(!positive(after)||(upper!==undefined&&!positive(upper)))fail("Invalid journal page cursor.");
    return transaction(["variants","counters"],"readonly",({tx,on,get,finish})=>{
      get("counters",sk,counter=>{
        const latest=counter?.sequence??0, cutoff=upper??latest;
        if(!positive(latest)||cutoff>latest||after>cutoff)fail("Invalid journal upper checkpoint.");
        const rows=[];let used=128, next=after;
        const done=complete=>finish({rows,upper:cutoff,next,complete,bytes:used});
        if(after===cutoff){done(true);return;}
        const range=IDBKeyRange.bound(key(after),key(cutoff),true,false);
        on(tx.objectStore("variants").index("sequence").openCursor(range),cursor=>{
          if(!cursor){done(true);return;}
          const {sequence,sealed}=cursor.value, row={sequence,sealed};
          const size=bytesOf(row)+1;
          if(rows.length===limit||used+size>maxBytes){
            if(!rows.length)fail("A retained variant exceeds the page bound.");
            done(false);return;
          }
          rows.push(row);used+=size;next=sequence;
          cursor.continue();
        });
      });
    });
  }
  function readIdentity(eventId){
    if(typeof eventId!=="string"||!eventIdPattern.test(eventId))fail("Invalid event identity.");
    return transaction(["identities"],"readonly",({get,finish})=>
      get("identities",key(eventId.toLowerCase()),row=>finish(row?{eventId:row.eventId,
        variantCount:row.variantCount,collision:row.variantCount>1}:null)));
  }
  function listSources({after="",limit=PAGE_ROWS,maxBytes=PAGE_BYTES}={}){
    boundPage(limit,maxBytes);
    if(after!=="")validSourceId(after);
    return transaction(["sources"],"readonly",({tx,on,finish})=>{
      const rows=[];let next=after,used=128;
      const done=complete=>finish({rows,next,complete,bytes:used});
      on(tx.objectStore("sources").openCursor(IDBKeyRange.bound(key(after),key("\uffff"),true,false)),cursor=>{
        if(!cursor){done(true);return;}
        const {key:ignored,...row}=cursor.value,size=bytesOf(row)+1;
        if(rows.length===limit||used+size>maxBytes){
          if(!rows.length)fail("Source metadata exceeds the page bound.");
          done(false);return;
        }
        rows.push(row);next=row.id;used+=size;cursor.continue();
      });
    });
  }
  function readLinks(id,{after=-1,limit=PAGE_ROWS,maxBytes=PAGE_BYTES}={}){
    validSourceId(id);boundPage(limit,maxBytes);
    if(!Number.isSafeInteger(after)||after< -1)fail("Invalid provenance cursor.");
    return transaction(["sources","links"],"readonly",({tx,on,get,finish})=>{
      get("sources",key(id),meta=>{
        if(!meta)fail("Source capture not found in this scope.");
        if(after>=meta.cursor.ordinal)fail("Invalid provenance cursor.");
        const rows=[];let next=after,used=128;
        const done=complete=>finish({rows,next,complete,through:meta.cursor.ordinal,bytes:used});
        if(after+1===meta.cursor.ordinal){done(true);return;}
        on(tx.objectStore("links").openCursor(IDBKeyRange.bound(key(id,after),key(id,meta.cursor.ordinal-1),true,false)),cursor=>{
          if(!cursor){done(true);return;}
          const {key:ignored,...row}=cursor.value,size=bytesOf(row)+1;
          if(rows.length===limit||used+size>maxBytes){
            if(!rows.length)fail("Provenance metadata exceeds the page bound.");
            done(false);return;
          }
          rows.push(row);next=row.ordinal;used+=size;cursor.continue();
        });
      });
    });
  }
  return Object.freeze({captureLegacySource,importNext,readPage,readIdentity,listSources,readLinks,readSource,
    close(){closed=true;db.close();}});
}
