// Scoped companion journal and recovery storage. The caller establishes access;
// this module never touches U8 stores or grants account/material authority.
import { canonicalRecordJSON, scopeKey, validateScope, EVENT_BYTES } from "./record-contracts.mjs";
import { bindLegacySource, prepareLegacyCapture, planLegacyChunk, firstCursor, verifyCapturedRaw } from "./legacy-source.mjs";
import { preparePersonalCapture, planPersonalChunk } from "./personal-source.mjs";
import { verifyTypedEvent, verifyLearningEvent, readingParents } from "./typed-events.mjs";
import { buildBackupSet, STREAMS } from "./backup-format.mjs";
import {planPersonalExportSets} from "./personal-export-plan.mjs";
import { companionStreams, blankCoverage, fullRange, captureRow, captureIdFor, captureTime,
  prepareLegacyRows, requireUnchangedLegacy, capturedRanges, exactTextBytes, CAPTURE_MAX_ROWS, CAPTURE_MAX_BYTES } from "./recovery-capture.mjs";

// v3 adds only the detached personal checkpoint store. U8 stays at v1.
import {prepareStudyCheckpoint,verifyStudyCheckpointRow,validateCheckpointSlot,
  compareCheckpointCandidate,checkpointToken} from "./personal-checkpoints.mjs";
import {prepareCentralBridgeSubmission,verifyCentralBridgeRow,centralBridgeIdentity,
  sameCentralBridgeIntent,centralBridgeSummary,validateCentralBridgeSourceKey} from "./central-bridge-contract.mjs";
import {canonicalCentralSource} from "./central-comparison-token.mjs";
export const JOURNAL_DB_VERSION = 3;
export const CENTRAL_JOURNAL_DB_VERSION = 4;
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
function openDatabase(name,version) {
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open(name,version);
    let blocked=false;
    request.onupgradeneeded=()=>{
      const db=request.result;
      // v2 is additive to the detached companion only. The old U8 database
      // and its explicit version-1 opener are never changed.
      for(const name of stores)if(!db.objectStoreNames.contains(name))db.createObjectStore(name,{keyPath:"key"});
      const variants=request.transaction.objectStore("variants");
      if(!variants.indexNames.contains("sequence"))variants.createIndex("sequence",["scope","sequence"],{unique:true});
      for(const name of ["captureMeta","captureRows","studyCheckpoints"])if(!db.objectStoreNames.contains(name))db.createObjectStore(name,{keyPath:"key"});
      // Central-only v4 never upgrades the separate personal/sample v3 DBs.
      if(version===CENTRAL_JOURNAL_DB_VERSION){
        const bridges=db.objectStoreNames.contains("centralBridges")?request.transaction.objectStore("centralBridges"):
          db.createObjectStore("centralBridges",{keyPath:"key"});
        if(!bridges.indexNames.contains("bySourceStatus"))
          bridges.createIndex("bySourceStatus",["source_key","status","event_id","digest"],{unique:true});
      }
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
// supplied by the host and does not replace verified account/material access.
export async function openLearningRecords({scope:input,signal,assertActive}) {
  const scope=validateScope(input), sk=scopeKey(scope);
  if(!signal||typeof signal.addEventListener!=="function"||typeof assertActive!=="function")
    fail("An explicit active-scope guard and abort signal are required.");
  let closed=false;
  const check=()=>{
    if(closed||signal.aborted||assertActive(scope)!==true)fail("Learning-record scope is inactive.");
  };
  check();
  const db=await openDatabase(journalDatabaseName(scope),scope.kind==="central"?CENTRAL_JOURNAL_DB_VERSION:JOURNAL_DB_VERSION);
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
    return capturePrepared(prepared);
  }
  async function capturePersonalSource(input) {
    check();
    const prepared=await preparePersonalCapture(scope,input);
    check();
    return capturePrepared(prepared);
  }
  function capturePrepared(prepared) {
    const {raw,status="pending",...fields}=prepared;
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
        const meta={key:k,...fields,status,cursor:firstCursor(),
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
    if(!["u8-study-row","v1-backup-record"].includes(meta.origin)||
        meta.bindingDigest!==bound.bindingDigest||meta.sourceKey!==bound.sourceKey)
      fail("Source association changed; preserve and review the original.");
    if(meta.status!=="pending")return {status:"complete",source:meta};
    const chunk=await planLegacyChunk(raw,meta,bound,options);
    check();
    return commitChunk(id,meta,chunk);
  }
  async function importNextPersonal(id,options={}) {
    check();
    const {meta,raw}=await readSource(id);
    if(scope.kind==="central"||!["personal-section1-session","personal-f1-summary","personal-preview-checklist"].includes(meta.origin))
      fail("Personal source required.");
    if(meta.status.startsWith("archive-only"))return {status:meta.status,source:meta};
    if(meta.status!=="pending")return {status:"complete",source:meta};
    const chunk=await planPersonalChunk(raw,meta,scope,options);
    check();
    return commitChunk(id,meta,chunk);
  }
  // Shared atomic insert for both import and explicit inert fixture retention.
  // Local receipt time is outside the immutable digest and unchanged on retry.
  function insertVariant({get,put,add},sealed,sequence,retainedAt,done) {
    const eventId=sealed.record.event_id.toLowerCase(),digest=sealed.digest;
    const vk=key(eventId,digest),ik=key(eventId);
    get("variants",vk,existing=>{
      if(existing){
        if(canonicalRecordJSON(existing.sealed.record)!==canonicalRecordJSON(sealed.record)||
            existing.sealed.digest!==digest)fail("Retained variant integrity mismatch.");
        done("duplicate",sequence,existing);return;
      }
      get("identities",ik,identity=>{
        const prior=identity?.variantCount??0;
        if(!positive(prior)||!Number.isSafeInteger(prior+1)||!Number.isSafeInteger(sequence+1))
          fail("Journal sequence exhausted; no history removed.");
        const row={key:vk,scope:sk,sequence:sequence+1,sealed,retained_at:retainedAt};
        add("variants",row);
        put("identities",{key:ik,eventId,variantCount:prior+1});
        done(prior?"collision":"new",row.sequence,row);
      });
    });
  }
  function commitChunk(id,meta,chunk) {
    const retainedAt=new Date().toISOString();
    return transaction(["sources","variants","identities","links","counters"],"readwrite",
      ({get,put,add,finish})=>{
        get("sources",key(id),current=>{
          if(!current)fail("Source capture not found.");
          if(current.status!=="pending"||
              canonicalRecordJSON(current.cursor)!==canonicalRecordJSON(meta.cursor)){
            finish({status:"stale",source:current});return;
          }
          if(current.bindingDigest!==meta.bindingDigest)fail("Source association changed.");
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
              const sealed=item.sealed,eventId=sealed.record.event_id.toLowerCase(),digest=sealed.digest;
              insertVariant({get,put,add},sealed,sequence,retainedAt,(outcome,nextSequence)=>{
                sequence=nextSequence;
                saveLink(outcome,{eventId,digest});
              });
            }
            next(0);
          });
        });
      });
  }

  // Retain an explicitly submitted typed event only. This is not a live
  // learning writer, an authorization decision, or application of a reading
  // resolution. Parent variants must already exist in this exact scope and
  // target; ordering by committed sequence prevents cyclic parent chains.
  async function retainTypedEvent(input,{expectedUpper}={}) {
    check();
    const sealed=await verifyTypedEvent(input,scope);
    if(sealed.record.source_type==="legacy-personal-assessment")
      fail("Historical personal attempts require their source archive.");
    if(expectedUpper!==undefined&&(!positive(expectedUpper)||
        !["reading-change","progress-resolution"].includes(sealed.record.kind)))
      fail("Expected journal checkpoint is only supported for explicit reading changes.");
    check();
    const retainedAt=new Date().toISOString(),record=sealed.record;
    return transaction(["variants","identities","counters"],"readwrite",({get,put,add,finish})=>{
      get("counters",sk,counter=>{
        const sequence=counter?.sequence??0;
        if(!positive(sequence))fail("Invalid journal sequence.");
        const parents=readingParents(record);
        function next(i){
          if(i===parents.length){
            insertVariant({get,put,add},sealed,sequence,retainedAt,(outcome,n,row)=>{
              put("counters",{key:sk,sequence:n});
              finish({outcome,event_id:record.event_id,digest:sealed.digest,sequence:row.sequence,
                retained_at:row.retained_at??null});
            });
            return;
          }
          const p=parents[i];
          get("variants",key(p.event_id.toLowerCase(),p.digest),parent=>{
            if(!parent||parent.sealed.digest!==p.digest||parent.sequence>sequence||
                !["reading-change","progress-resolution"].includes(parent.sealed.record.kind)||
                parent.sealed.record.event_id.toLowerCase()!==p.event_id.toLowerCase()||
                scopeKey(parent.sealed.record.scope)!==sk||
                canonicalRecordJSON(parent.sealed.record.target)!==canonicalRecordJSON(record.target))
              fail("Missing or mismatched reading parent.");
            next(i+1);
          });
        }
        if(expectedUpper===undefined||sequence===expectedUpper)next(0);
        else {
          // A lost acknowledgement must still allow an exact retry. A new
          // reading decision from stale heads must not commit over newer facts.
          get("variants",key(record.event_id.toLowerCase(),sealed.digest),old=>{
            if(!old)fail("Reading history changed; refresh before choosing again.");
            if(canonicalRecordJSON(old.sealed.record)!==canonicalRecordJSON(record)||old.sealed.digest!==sealed.digest)
              fail("Retained variant integrity mismatch.");
            finish({outcome:"duplicate",event_id:record.event_id,digest:sealed.digest,sequence:old.sequence,
              retained_at:old.retained_at??null});
          });
        }
      });
    });
  }

  function centralBridgeGuard(){
    check();if(scope.kind!=="central")fail("Central draft bridges cannot use a personal or sample workspace.");
  }
  async function retainCentralSubmission(input){
    centralBridgeGuard();
    if(!input||Object.getPrototypeOf(input)!==Object.prototype||
        Object.keys(input).sort().join(",")!=="bridge,event")fail("A frozen central event and draft bridge are required.");
    const prepared=await prepareCentralBridgeSubmission({scope,event:input.event,bridge:input.bridge});
    centralBridgeGuard();
    const {sealed,row}=prepared;
    const receipt=await transaction(["variants","identities","counters","centralBridges"],"readwrite",({get,put,add,finish})=>{
      get("centralBridges",row.key,existing=>{
        if(existing&&!sameCentralBridgeIntent(existing,row))
          fail("This submitted attempt already has a different frozen draft bridge.");
        get("counters",sk,counter=>{
          const sequence=counter?.sequence??0;
          if(!positive(sequence))fail("Invalid journal sequence.");
          insertVariant({get,put,add},sealed,sequence,row.retained_at,(outcome,nextSequence,variant)=>{
            // Event + exact source token + candidate + pending marker share one
            // commit. An abort/quota failure cannot expose a half-saved attempt.
            if(!existing)add("centralBridges",row);
            put("counters",{key:sk,sequence:nextSequence});
            finish({outcome,event_id:sealed.record.event_id,digest:sealed.digest,sequence:variant.sequence,
              retained_at:variant.retained_at??null,bridge:existing??row});
          });
        });
      });
    });
    const bridge=await verifyCentralBridgeRow(scope,receipt.bridge,{event:sealed});
    centralBridgeGuard();return {...receipt,bridge};
  }
  async function readCentralBridge(pointer){
    centralBridgeGuard();const identity=centralBridgeIdentity(pointer),k=key(identity.event_id,identity.digest);
    const found=await transaction(["centralBridges","variants"],"readonly",({get,finish})=>{
      get("centralBridges",k,row=>{
        if(!row){finish(null);return;}
        get("variants",k,variant=>{
          if(!variant)fail("Retained central bridge is missing its submitted attempt.");
          finish({row,event:variant.sealed});
        });
      });
    });
    if(found===null)return null;
    const verified=await verifyCentralBridgeRow(scope,found.row,{event:found.event});
    centralBridgeGuard();return verified;
  }
  async function readCentralBridges({after=null,limit=PAGE_ROWS,maxBytes=PAGE_BYTES,sourceKey,status}={}){
    centralBridgeGuard();boundPage(limit,maxBytes);
    const filtered=sourceKey!==undefined||status!==undefined;
    if(filtered){
      if(sourceKey===undefined||!["pending","complete","retained"].includes(status))
        fail("A central bridge source key and exact status are required together.");
      validateCentralBridgeSourceKey(scope,sourceKey);
    }
    const previous=after===null?null:centralBridgeIdentity(after);
    const page=await transaction(["centralBridges"],"readonly",({tx,on,finish})=>{
      const pointers=[];let next=previous,used=512;
      const prefix=filtered?[sourceKey,status]:[sk];
      const lower=previous?[...prefix,previous.event_id,previous.digest]:prefix;
      const source=tx.objectStore("centralBridges"),reader=filtered?source.index("bySourceStatus"):source;
      on(reader.openCursor(IDBKeyRange.bound(lower,[...prefix,[]],true,true)),cursor=>{
        if(!cursor){finish({pointers,next,complete:true});return;}
        if(filtered&&(cursor.value.source_key!==sourceKey||cursor.value.status!==status))
          fail("Central bridge filter index mismatch.");
        const summary=centralBridgeSummary(cursor.value),size=bytesOf(summary)+1;
        if(pointers.length===limit||used+size>maxBytes){
          if(!pointers.length)fail("A central bridge summary exceeds the page bound.");
          finish({pointers,next,complete:false});return;
        }
        const pointer=centralBridgeIdentity({event_id:summary.event_id,digest:summary.digest});
        pointers.push(pointer);next=pointer;used+=size;cursor.continue();
      });
    });
    // Full intents may contain a source-sized history token. Verify one at a
    // time and expose bounded summaries, never accumulate those full sources.
    const rows=[];let bytes=512;
    for(const pointer of page.pointers){
      const bridge=await readCentralBridge(pointer);
      if(!bridge)fail("Central bridge inventory changed; retry the page.");
      // A concurrent settlement may move an entry out of this status range.
      // Keep advancing its cursor without exposing a different status/target.
      if(filtered&&(bridge.source_key!==sourceKey||bridge.status!==status))continue;
      const summary=centralBridgeSummary(bridge);bytes+=bytesOf(summary)+1;
      if(bytes>maxBytes)fail("Central bridge summaries changed; retry the page.");
      rows.push(summary);
    }
    centralBridgeGuard();return {rows,next:page.next,complete:page.complete,bytes};
  }
  async function settleCentralBridge(pointer,outcome){
    centralBridgeGuard();
    if(!["complete","retained"].includes(outcome))fail("Invalid central bridge settlement.");
    const before=await readCentralBridge(pointer);
    if(!before)fail("Central draft bridge is unavailable.");
    if(before.status!=="pending")return before;
    const settledAt=new Date().toISOString();
    await transaction(["centralBridges"],"readwrite",({get,put,finish})=>{
      get("centralBridges",before.key,current=>{
        if(!current||!sameCentralBridgeIntent(current,before))fail("Central draft bridge changed; review its retained attempt.");
        if(current.status!=="pending"){finish();return;}
        if(canonicalCentralSource(current)!==canonicalCentralSource(before))
          fail("Central draft bridge checkpoint changed; retry its review.");
        put("centralBridges",{...current,status:outcome,settled_at:settledAt});finish();
      });
    });
    // Terminal states are monotonic. A concurrent settle wins without reviving
    // or deleting an alternative; the caller receives the actual saved state.
    return readCentralBridge(pointer);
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
          const {sequence,sealed,retained_at}=cursor.value, row={sequence,sealed,
            ...(retained_at===undefined?{}:{retained_at})};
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
  // Verify all supported variants on a bounded page. Unknown/damaged data
  // stays in the raw journal and must not enter graded progress. No authority
  // or complete-backup claim is established by these flags.
  async function readVerifiedPage(options={}) {
    check();
    const page=await readPage(options),verification=[];
    for(const row of page.rows){
      check();
      try{await verifyLearningEvent(row.sealed,scope);verification.push("supported");}
      catch{verification.push("unsupported-or-invalid");}
      check();
    }
    return {...page,verification};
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
  function personalCheckpointGuard(){
    check();if(scope.kind==="central")fail("Personal study checkpoints cannot use a central account.");
  }
  async function readStudyCheckpoint(slot){
    personalCheckpointGuard();validateCheckpointSlot(slot);
    const raw=await transaction(["studyCheckpoints"],"readonly",({get,finish})=>
      get("studyCheckpoints",key(slot),row=>finish(row??null)));
    if(raw===null)return null;
    const row=await verifyStudyCheckpointRow(scope,raw);personalCheckpointGuard();
    if(row.key[1]!==slot)fail("Study checkpoint key mismatch.");
    return row;
  }
  // Prepare and hash every candidate before opening the write transaction.
  // One or two distinct slots (draft + resume) commit together. A stale
  // decision or a partial duplicate batch never overwrites another tab.
  async function saveStudyCheckpoints(requests){
    personalCheckpointGuard();
    if(!Array.isArray(requests)||requests.length<1||requests.length>2)fail("One or two study checkpoint writes required.");
    const prepared=await Promise.all(requests.map(r=>prepareStudyCheckpoint(scope,r)));
    const slots=prepared.map(p=>p.row.key[1]);
    if(new Set(slots).size!==slots.length||new Set(prepared.map(p=>p.row.write_id)).size!==slots.length)fail("Duplicate checkpoint slot or write identity.");
    const prior=await Promise.all(slots.map(slot=>readStudyCheckpoint(slot)));
    personalCheckpointGuard();
    return transaction(["studyCheckpoints"],"readwrite",({get,put,finish})=>{
      const decisions=[],current=[];
      function next(i){
        if(i===prepared.length){
          if(decisions.includes("stale")||decisions.includes("duplicate")&&decisions.includes("new")){
            finish({status:"stale",current:current.map((r,i)=>({slot:slots[i],token:checkpointToken(r??null)}))});return;
          }
          if(decisions.every(d=>d==="duplicate")){finish({status:"duplicate",rows:prepared.map(p=>p.row)});return;}
          for(const p of prepared)put("studyCheckpoints",p.row);
          finish({status:"saved",rows:prepared.map(p=>p.row)});return;
        }
        get("studyCheckpoints",prepared[i].row.key,row=>{
          // A concurrent commit since the verified read requires review,
          // except for an exact idempotent retry of this same candidate.
          const unchanged=canonicalRecordJSON(row??null)===canonicalRecordJSON(prior[i]);
          const decision=compareCheckpointCandidate(scope,row,prepared[i]);
          decisions.push(unchanged||decision==="duplicate"?decision:"stale");current.push(row);next(i+1);
        });
      }
      next(0);
    });
  }
  // Capture all companion stores, including personal draft/resume rows,
  // in ONE transaction. Old v2 captures explicitly omit this new stream. Cursor-copy into
  // the additive snapshot stores; never collect the journal into an array.
  // The captured counter/variant index and mutable import metadata share
  // this transaction's committed cut. Fail closed on a row/byte limit.
  function captureJournal(captureId,createdAt) {
    const central=scope.kind==="central";
    const streams=central?[...companionStreams,["delivery-metadata","centralBridges"]]:[...companionStreams,["progress-checkpoints","studyCheckpoints"]];
    const names=central?[...stores,"centralBridges"]:[...stores,"studyCheckpoints"];
    return transaction([...names,"captureMeta","captureRows"],"readwrite",({tx,on,get,add,finish})=>{
      const ck=key(captureId);
      get("captureMeta",ck,existing=>{
        if(existing)fail("Capture ID already used; keep its original snapshot.");
        get("counters",sk,counter=>{
          const upper=counter?.sequence??0;
          if(!positive(upper))fail("Invalid captured journal upper checkpoint.");
          let rows=0,bytes=0,checkpointCount=0,bridgeCount=0;
          const coverage=blankCoverage();
          function appendCaptured(stream,ordinal,row,primaryKey){
            const item=captureRow(stream,ordinal,row,primaryKey,sk);
            rows++;bytes+=item.bytes;
            if(rows>CAPTURE_MAX_ROWS||bytes>CAPTURE_MAX_BYTES)
              fail("Recovery snapshot bound reached; no original records removed.");
            add("captureRows",{key:key(captureId,stream,ordinal),item});
          }
          function next(index){
            if(index===streams.length){
              if(coverage["journal-variants"].count!==upper)fail("Captured journal sequence is incomplete.");
              if(scope.kind!=="central"&&coverage["progress-checkpoints"].count!==checkpointCount)
                fail("Captured personal checkpoint coverage mismatch.");
              if(central&&coverage["delivery-metadata"].count!==bridgeCount)
                fail("Captured central bridge coverage mismatch.");
              const meta={key:ck,captureId,createdAt,scope,status:"journal-captured",
                coverage,journalUpper:upper,rows,bytes};
              add("captureMeta",meta);finish(meta);return;
            }
            const [stream,name]=streams[index],source=tx.objectStore(name);
            let ordinal=0,request;
            if(name==="variants"){
              // Enumerate every scoped sequence, not only the declared upper.
              // A corrupted counter must not hide retained variants.
              request=source.index("sequence").openCursor(IDBKeyRange.bound([sk],[sk,[]],false,true));
            }else if(name==="counters"){
              request=source.openCursor(IDBKeyRange.only(sk));
            }else{
              request=source.openCursor(IDBKeyRange.bound([sk],[sk,[]],false,true));
            }
            on(request,c=>{
              if(!c){
                // A draft can precede the first submitted attempt. Its
                // captured coverage still needs a required-stream marker.
                if(name==="counters"&&(checkpointCount>0||bridgeCount>0)&&!ordinal)
                  appendCaptured(stream,++ordinal,{key:sk,sequence:0,
                    ...(central?{central_bridge_count:bridgeCount}:{personal_checkpoint_count:checkpointCount})},sk);
                coverage[stream]=fullRange(ordinal);
                if(name==="variants"){
                  // Detect a damaged row omitted by the sequence index.
                  on(source.count(IDBKeyRange.bound([sk],[sk,[]],false,true)),count=>{
                    if(count!==ordinal)fail("Captured variant index coverage mismatch.");
                    next(index+1);
                  });
                }else next(index+1);
                return;
              }
              const row=name==="counters"&&checkpointCount>0?{...c.value,personal_checkpoint_count:checkpointCount}:
                name==="counters"&&bridgeCount>0?{...c.value,central_bridge_count:bridgeCount}:c.value;
              appendCaptured(stream,++ordinal,row,c.primaryKey);
              c.continue();
            });
          }
          if(central)on(tx.objectStore("centralBridges").count(IDBKeyRange.bound([sk],[sk,[]],false,true)),n=>{
            bridgeCount=n;next(0);
          });
          else on(tx.objectStore("studyCheckpoints").count(IDBKeyRange.bound([sk],[sk,[]],false,true)),n=>{
            checkpointCount=n;next(0);
          });
        });
      });
    });
  }
  async function captureRecovery({captureId,createdAt=new Date().toISOString(),readLegacyStudy,assertDraftsPaused}){
    check();captureIdFor(captureId);captureTime(createdAt);
    const central=scope.kind==="central";
    const paused=()=>{
      check();
      if(central&&(typeof assertDraftsPaused!=="function"||assertDraftsPaused()!==true))
        fail("Pause new-client draft writes before capturing owned legacy study.");
    };
    let before=[];
    if(central){
      if(typeof readLegacyStudy!=="function")fail("Explicit owned legacy study reader required.");
      paused();before=prepareLegacyRows(await readLegacyStudy(),scope);paused();
    }else if(readLegacyStudy!==undefined)fail("Personal/sample capture cannot adopt central study rows.");
    const meta=await captureJournal(captureId,createdAt);
    let legacy=[];
    if(central){
      paused();legacy=prepareLegacyRows(await readLegacyStudy(),scope);paused();
      // Two bounded, internally consistent U8 reads. Both key inventory and
      // exact values/revisions must agree. This does NOT claim cross-DB
      // atomicity; a changing old client requires a new capture.
      requireUnchangedLegacy(before,legacy);
    }
    const legacyBytes=legacy.reduce((sum,r)=>sum+r.bytes,0);
    if(meta.rows+legacy.length>CAPTURE_MAX_ROWS||meta.bytes+legacyBytes>CAPTURE_MAX_BYTES)
      fail("Combined recovery capture exceeds bound; original retained.");
    paused();
    return transaction(["captureMeta","captureRows"],"readwrite",({get,put,add,finish})=>{
      get("captureMeta",key(captureId),current=>{
        paused();
        if(!current||current.status!=="journal-captured")fail("Recovery capture checkpoint changed.");
        // Only the detached copy is written. A failed transaction leaves
        // journal-captured, never an exportable completed snapshot.
        for(const item of legacy)add("captureRows",{key:key(captureId,item.stream,item.ordinal),item});
        const coverage={...current.coverage,"legacy-study":central?fullRange(legacy.length):null};
        const done={...current,coverage,status:"capture-ready",
          rows:current.rows+legacy.length,bytes:current.bytes+legacyBytes,
          legacyCheck:central?"two-identical-owned-snapshots":"not-applicable"};
        put("captureMeta",done);finish(done);
      });
    });
  }
  function readCapture(captureId){
    captureIdFor(captureId);
    return transaction(["captureMeta"],"readonly",({get,finish})=>{
      get("captureMeta",key(captureId),meta=>{
        if(!meta)fail("Capture not found in this scope.");
        finish(meta);
      });
    });
  }
  // Read the immutable captured rows, not the changing live journal. A
  // single large original is allowed; all other reads remain paged.
  async function* capturedRecords(captureId,coverage){
    for(const stream of STREAMS){
      const range=coverage[stream];if(!range)continue;
      let after=range.after;
      while(after<range.through){
        check();
        const page=await transaction(["captureRows"],"readonly",({tx,on,finish})=>{
          const rows=[];let used=0;
          const bounds=IDBKeyRange.bound(key(captureId,stream,after+1),key(captureId,stream,range.through));
          on(tx.objectStore("captureRows").openCursor(bounds),c=>{
            if(!c){
              if(after+rows.length!==range.through)fail("Captured recovery record missing.");
              finish(rows);return;
            }
            const item=c.value.item;
            if(!item||item.stream!==stream||item.ordinal!==after+rows.length+1||
               item.bytes!==exactTextBytes(item.text).length)fail("Captured recovery row invalid.");
            if(rows.length&&(rows.length>=PAGE_ROWS||used+item.bytes>PAGE_BYTES)){finish(rows);return;}
            rows.push(item);used+=item.bytes;
            if(rows.length===PAGE_ROWS||used>=PAGE_BYTES){finish(rows);return;}
            c.continue();
          });
        });
        if(!page.length)fail("Captured recovery record missing.");
        for(const item of page){check();yield item;after++;}
      }
    }
  }
  async function readyCapture(captureId){
    check();
    const meta=await readCapture(captureId);
    if(meta.status!=="capture-ready")fail("Incomplete capture is not exportable.");
    if(meta.captureId!==captureId||scopeKey(meta.scope)!==sk)fail("Captured export scope or identity mismatch.");
    return meta;
  }
  async function planPersonalExports(captureId,{maxRowsPerSet}={}){
    personalCheckpointGuard();
    const meta=await readyCapture(captureId);
    async function* descriptors(){
      for await(const {stream,ordinal,key,bytes} of capturedRecords(captureId,meta.coverage))
        yield {stream,ordinal,key,bytes};
    }
    return planPersonalExportSets(meta,descriptors(),{maxRowsPerSet,check});
  }
  async function exportCapture(captureId,{exportSetId,ranges,writePart}){
    const meta=await readyCapture(captureId);
    const coverage=capturedRanges(meta.coverage,ranges);
    async function* records(){
      for await(const {bytes:ignored,...record} of capturedRecords(captureId,coverage))
        yield record;
    }
    const result=await buildBackupSet({scope,captureId,exportSetId,createdAt:meta.createdAt,
      coverage,records:records(),writePart,signal,assertActive:()=>{check();return true;}});
    check();return result;
  }
  return Object.freeze({scope,captureLegacySource,capturePersonalSource,importNext,importNextPersonal,retainTypedEvent,readPage,readVerifiedPage,readIdentity,listSources,readLinks,readSource,
    retainCentralSubmission,readCentralBridge,readCentralBridges,settleCentralBridge,
    captureRecovery,readCapture,exportCapture,planPersonalExports,readStudyCheckpoint,saveStudyCheckpoints,
    close(){closed=true;db.close();}});
}
