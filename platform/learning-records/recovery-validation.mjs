// R4-1C3: validate one complete captured inventory before isolated recovery.
// This is a local, detached reader contract, not authenticated publication,
// a live sync/import writer, or proof of complete lifetime learning history.
import { STREAMS, parseBackupManifest, MANIFEST_BYTES } from "./backup-format.mjs";
import { scopeKey, validateScope, canonicalRecordJSON, recordDigest } from "./record-contracts.mjs";
import { verifyLearningEvent, readingParents } from "./typed-events.mjs";
import { verifyCapturedRaw } from "./legacy-source.mjs";
import { captureIdFor, captureTime, prepareLegacyRows, snapshotJSON, exactTextBytes,
  CAPTURE_MAX_ROWS, CAPTURE_MAX_BYTES, companionStreams } from "./recovery-capture.mjs";
import { ownedKey } from "../offline/database.mjs";
import {verifyStudyCheckpointRow} from "./personal-checkpoints.mjs";
import {verifyCentralBridgeRow} from "./central-bridge-contract.mjs";
import {verifyCentralAppendRow,verifyCentralStreamRow,verifyCentralDiscoveryRow,verifyCentralRetryRow} from "./central-transport-contract.mjs";

export const MAX_RECOVERY_SETS=128;
export const PROMOTION_ROWS=100;
const HASH=/^[0-9a-f]{64}$/;
const DIGEST=/^lr1:sha256:[0-9a-f]{64}$/;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const COUNTS=["new","duplicate","collision","quarantined","empty"];
const fail=message=>{throw Error(message);};
const plain=v=>v!==null&&typeof v==="object"&&Object.getPrototypeOf(v)===Object.prototype;
const natural=n=>Number.isSafeInteger(n)&&n>=0&&!Object.is(n,-0);
const same=(a,b)=>canonicalRecordJSON(a)===canonicalRecordJSON(b);
function exact(v,required,optional=[]){
  if(!plain(v)||required.some(k=>!Object.hasOwn(v,k))||
      Object.keys(v).some(k=>!required.includes(k)&&!optional.includes(k)))
    fail("Unexpected recovered record fields.");
}
function pattern(v,re,message){if(typeof v!=="string"||!re.test(v))fail(message);}
function boundedText(v,max){if(typeof v!=="string"||!v.trim()||v.length>max)fail("Invalid recovery text reference.");}
async function sha(bytes){
  const d=await globalThis.crypto.subtle.digest("SHA-256",bytes);
  return Array.from(new Uint8Array(d),n=>n.toString(16).padStart(2,"0")).join("");
}
function parseExact(raw){
  const value=JSON.parse(raw);
  if(snapshotJSON(value)!==raw)fail("Unsupported or ambiguous captured JSON record.");
  return value;
}
// All six companion streams must be represented, and central captures must
// also include the owned Excel study stream. New central captures additionally
// enumerate their local-only draft bridges; old captures retain null coverage.
export async function planRecoveryCoverage(sourceScope,entries){
  const scope=validateScope(sourceScope);
  if(!Array.isArray(entries)||!entries.length||entries.length>MAX_RECOVERY_SETS)
    fail("Invalid recovery set inventory.");
  const ids=new Set(),exports=new Set(),manifests=[];
  let captureId,createdAt,manifestBytes=0;
  for(const e of entries){
    pattern(e.id,HASH,"Invalid staged manifest identity.");
    if(ids.has(e.id))fail("Duplicate recovery manifest.");
    ids.add(e.id);
    const bytes=exactTextBytes(e.raw,MANIFEST_BYTES);
    manifestBytes+=bytes.length;
    if(manifestBytes>16*1024*1024||await sha(bytes)!==e.id)fail("Recovery manifest bytes or digest mismatch.");
    const m=parseBackupManifest(e.raw,scope);
    captureIdFor(m.capture_id);captureTime(m.created_at);
    if(captureId===undefined){captureId=m.capture_id;createdAt=m.created_at;}
    if(captureId!==m.capture_id||createdAt!==m.created_at||exports.has(m.export_set_id))
      fail("Recovery sets do not belong to one captured inventory.");
    exports.add(m.export_set_id);manifests.push({id:e.id,m});
  }
  const required=new Set(companionStreams.map(([s])=>s));
  if(scope.kind==="central"){
    required.add("legacy-study");
    if(manifests.some(({m})=>m.coverage["delivery-metadata"]!==null))required.add("delivery-metadata");
  }
  // Old personal v2 captures have null coverage here. Null stays "not
  // captured", not an assertion of zero drafts. New captures enumerate
  // this stream atomically with the journal; every split range is required.
  else if(manifests.some(({m})=>m.coverage["progress-checkpoints"]!==null))required.add("progress-checkpoints");
  const coverage={},ranges=[];
  let total=0;
  for(const stream of STREAMS){
    const available=manifests.flatMap(({id,m})=>m.coverage[stream]===null?[]:[{manifestId:id,...m.coverage[stream]}]);
    if(!required.has(stream)){
      if(available.length)fail("Unsupported recovery stream; retain original files.");
      coverage[stream]=null;continue;
    }
    if(!available.length)fail("Required captured stream is missing: "+stream);
    available.sort((a,b)=>a.after-b.after||a.through-b.through);
    const upper=available[0].upper;
    let cursor=0;
    for(const range of available){
      if(range.upper!==upper||range.after!==cursor||
          (range.count===0&&(upper!==0||available.length!==1)))
        fail("Recovery coverage has a gap, overlap or mismatched upper checkpoint: "+stream);
      cursor=range.through;
      if(range.count)ranges.push({stream,...range,exportSetId:manifests.find(e=>e.id===range.manifestId).m.export_set_id});
    }
    if(cursor!==upper)fail("Recovery coverage is incomplete: "+stream);
    coverage[stream]={after:0,through:upper,upper,count:upper};
    total+=upper;
    if(!Number.isSafeInteger(total)||total>CAPTURE_MAX_ROWS)fail("Recovery inventory exceeds its reviewed row bound.");
  }
  const manifestIds=[...ids].sort();
  const selection=await recordDigest({scope,captureId,createdAt,manifestIds});
  return {captureId,createdAt,scope,manifestIds,selection,coverage,ranges,total};
}
export async function verifyStagedItem(item,locator,scope){
  if(!plain(item)||item.manifest_sha256!==locator.manifestId||item.stream!==locator.stream||
      item.ordinal!==locator.ordinal||item.capture_id!==locator.captureId||item.export_set_id!==locator.exportSetId||scopeKey(item.source_scope)!==scopeKey(scope))
    fail("Staged recovery record identity mismatch.");
  boundedText(item.key,2048);pattern(item.sha256,HASH,"Invalid recovered record hash.");
  const bytes=exactTextBytes(item.text);
  if(bytes.length!==item.bytes||await sha(bytes)!==item.sha256)fail("Staged recovery record digest mismatch.");
  return item;
}
function keyParts(item,sk,length){
  const k=parseExact(item.key);
  if(!Array.isArray(k)||k.length!==length||k[0]!==sk)fail("Recovered companion key scope mismatch.");
  return k;
}
function rowKey(item,row){
  if(!plain(row)||snapshotJSON(row.key)!==item.key)fail("Recovered row key mismatch.");
}
function centralAccess(scope,material,identity){
  pattern(material,UUID,"Invalid recovered material identity.");
  if(!plain(identity)||identity.section!=="office.excel"||
      !["progress","note","bookmark"].includes(identity.kind)||
      typeof identity.id!=="string"||!identity.id.length||identity.id.length>160)
    fail("Invalid recovered material study identity.");
  return {material_id:material,identity,scope};
}
export async function requireRecoveryAccess(access,authorize,check){
  check();
  if(access!==null&&(typeof authorize!=="function"||await authorize(structuredClone(access))!==true))
    fail("Recovery material is not currently authorized.");
  check();
}
function pointer(raw,path){
  if(typeof path!=="string"||!/^\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+$/.test(path)||path.length>1024)
    fail("Invalid recovered source path.");
  let value=raw;
  for(const p of path.slice(1).split("/")){
    if(value===null||typeof value!=="object"||!Object.hasOwn(value,p))fail("Recovered source path does not exist.");
    value=value[p];
  }
  return value;
}
function sourceRequest(scope,meta){
  const a=meta.association;
  if(scope.kind==="central"){
    if(!["u8-study-row","v1-backup-record"].includes(meta.origin))fail("Central recovery source origin mismatch.");
    exact(a,["material","activityId","sourceKey","originalProgressIdentity","content_hash"]);
    exact(a.material,["id","version"]);
    if(!natural(a.material.version)||a.material.version<1)fail("Invalid source material version.");
    boundedText(a.activityId,100);
    pattern(a.content_hash,/^source-content-v1:sha256:[0-9a-f]{64}$/,"Invalid source content hash.");
    const request=centralAccess(scope,a.material.id,{section:"office.excel",kind:"progress",id:a.originalProgressIdentity});
    if(a.sourceKey!==meta.sourceKey||meta.sourceKey!==ownedKey(scope.owner_id,"office.excel","progress",a.originalProgressIdentity))
      fail("Recovered source study key mismatch.");
    return {...request,material_version:a.material.version,source_content_hash:a.content_hash,activity_id:a.activityId};
  }
  if(!["personal-section1-session","personal-f1-summary","personal-preview-checklist"].includes(meta.origin))
    fail("Personal recovery source origin mismatch.");
  exact(a,["scope","sourceKey","format"]);
  if(scopeKey(a.scope)!==scopeKey(scope)||a.format!==meta.origin||
      a.sourceKey!==meta.sourceKey||meta.sourceKey!==JSON.stringify(["personal-source-v1",scopeKey(scope),meta.origin]))
    fail("Personal recovered source association mismatch.");
  return null;
}
function sourceEnvelope(raw,meta,scope){
  let parsed;
  try{parsed=JSON.parse(raw);}catch{return null;}
  if(scope.kind!=="central")return parsed;
  const row=meta.origin==="u8-study-row"?parsed?.data:parsed;
  if(meta.origin==="u8-study-row"&&plain(parsed)&&Object.hasOwn(parsed,"key")&&parsed.key!==meta.sourceKey)
    fail("Recovered raw source key mismatch.");
  if(plain(row)){
    if(Object.hasOwn(row,"owner")&&row.owner!==scope.owner_id||
        Object.hasOwn(row,"material")&&row.material!==meta.association.material.id||
        Object.hasOwn(row,"identity")&&!same(row.identity,{section:"office.excel",kind:"progress",id:meta.association.originalProgressIdentity}))
      fail("Recovered raw source contradicts scope or material.");
  }
  return row;
}
function targetAccess(scope,r){
  if(scope.kind!=="central")return null;
  return {...centralAccess(scope,r.target.material_id,{section:"office.excel",kind:"progress",id:r.target.progress_identity}),
    material_version:r.target.material_version,target:r.target};
}
// Legacy study records remain inert recovery alternatives. Validate the
// envelope and bounded known kinds; unsupported original values/grades
// remain archived, never silently reinterpreted or written to U8.
function legacyArchive(row,scope,item){
  if(scope.kind!=="central"||row.key!==item.key)fail("Legacy study recovery scope mismatch.");
  prepareLegacyRows([row],scope);
  const d=row.data;
  exact(d,["owner","identity","material","value","local_version","base_revision","base_value","dirty","pending","conflicts","history"],["imports"]);
  exact(d.identity,["section","kind","id"]);
  if(!natural(d.local_version)||typeof d.base_revision!=="string"||!/^(0|[1-9][0-9]{0,18})$/.test(d.base_revision)||
      typeof d.dirty!=="boolean"||!Array.isArray(d.conflicts)||!Array.isArray(d.history))
    fail("Unsupported legacy study checkpoint.");
  // Do not require the historical grades/answers to be current-schema valid:
  // the complete original row, including unsupported alternatives, is evidence.
  return centralAccess(scope,d.material,d.identity);
}

// Bounded semantic validation. Only compact indexes/locators are retained,
// never the entire raw source or journal text array. Raw source text is read
// once for hash verification, and once per source while checking its links.
export async function validateRecoveryInventory(plan,{read,authorize,check}){
  const scope=validateScope(plan.scope),sk=scopeKey(scope);
  if(typeof read!=="function"||typeof check!=="function")fail("Recovery validation reader required.");
  const variants=new Map(),identities=new Map(),sources=new Map(),uniqueKeys=new Set();
  const receipts=[];let totalBytes=0,counter=null,checkpointCount=null,bridgeCount=null,appendCount=null,streamCount=null,lastSource=null,lastRaw=null;
  const deliveryCounts={bridges:0,appends:0,streams:0},serverReceipts=new Map(),serverIdentities=new Set(),serverStreams=[];
  const sourceLinks=new Set(),appendPointers=new Set();
  const totals={attemptVariants:0,factVariants:0,collidedIdentities:0,archiveSources:0,legacyRows:0,unsupportedVariants:0};
  const central=scope.kind==="central";
  for(const range of plan.ranges){
    for(let ordinal=range.after+1;ordinal<=range.through;ordinal++){
      check();
      const locator={manifestId:range.manifestId,exportSetId:range.exportSetId,captureId:plan.captureId,stream:range.stream,ordinal};
      const item=await verifyStagedItem(await read(locator),locator,scope);check();
      totalBytes+=item.bytes;
      if(totalBytes>CAPTURE_MAX_BYTES)fail("Recovery inventory exceeds captured byte bound.");
      const unique=JSON.stringify([item.stream,item.key]);
      if(uniqueKeys.has(unique))fail("Duplicate recovered semantic row key.");
      uniqueKeys.add(unique);
      let access=null,classification="metadata";
      switch(item.stream){
        case "journal-variants":{
          const k=keyParts(item,sk,3),row=parseExact(item.text);rowKey(item,row);
          exact(row,["key","scope","sequence","sealed"],["retained_at"]);
          if(row.scope!==sk||row.sequence!==ordinal)fail("Recovered journal sequence mismatch.");
          if(row.retained_at!==undefined)captureTime(row.retained_at);
          pattern(k[1],UUID,"Invalid recovered event identity.");pattern(k[2],DIGEST,"Invalid recovered variant digest.");
          const r=row.sealed?.record;
          if(!plain(r)||typeof r.event_id!=="string"||r.event_id.toLowerCase()!==k[1]||
              row.sealed.digest!==k[2]||scopeKey(r.scope)!==sk)
            fail("Recovered variant identity or scope mismatch.");
          let verified;
          try{verified=await verifyLearningEvent(row.sealed,scope);}catch{
            // Preserve unknown/damaged personal records only as an inert
            // archive if the outer identity and original scope are known.
            // An unsupported central target cannot establish access.
            if(central)fail("Unsupported central variant; preserve original backup.");
            classification="unsupported-variant-archive";totals.unsupportedVariants++;
          }
          let historical=false,originalDigest=null;
          if(verified){
            access=targetAccess(scope,verified.record);
            const record=verified.record;
            classification=record.kind==="attempt"?"attempt-variant":"learning-fact";
            if(record.kind==="attempt")totals.attemptVariants++;else totals.factVariants++;
            for(const p of readingParents(record)){
              const parent=variants.get(JSON.stringify([p.event_id.toLowerCase(),p.digest]));
              if(!parent||parent.sequence>=ordinal||!parent.reading||
                  parent.target!==canonicalRecordJSON(record.target))
                fail("Recovered reading parent is missing or mismatched.");
            }
            historical=["legacy-assigned-calculation","legacy-personal-assessment"].includes(record.source_type);
            if(historical)originalDigest=await recordDigest(record.original??record.payload.original);
          }
          const vk=JSON.stringify([k[1],k[2]]);
          const identity=identities.get(k[1])??{count:0,checked:false};
          variants.set(vk,{sequence:ordinal,eventId:k[1],access,locator,historical,originalDigest,creation:identity.count?"collision":"new",createdLinks:0,
            sourceType:r.source_type,linked:0,classification,
            reading:!!verified&&["reading-change","progress-resolution"].includes(r.kind),
            target:verified?canonicalRecordJSON(r.target):null});
          identity.count++;identities.set(k[1],identity);
          break;
        }
        case "identity-index":{
          const k=keyParts(item,sk,2),row=parseExact(item.text);rowKey(item,row);
          exact(row,["key","eventId","variantCount"]);
          const identity=identities.get(k[1]);
          if(row.eventId!==k[1]||!identity||identity.checked||row.variantCount!==identity.count)
            fail("Recovered collision identity count mismatch.");
          identity.checked=true;
          if(identity.count>1)totals.collidedIdentities++;
          // Metadata can reveal central content membership; workspace guard
          // and full material access are rechecked before it is exposed.
          break;
        }
        case "source-metadata":{
          const k=keyParts(item,sk,2),meta=parseExact(item.text);rowKey(item,meta);
          exact(meta,["key","id","origin","locator","sourceKey","rawDigest","rawBytes","bindingDigest","association","status","cursor","counts"],["coverage"]);
          pattern(k[1],DIGEST,"Invalid recovered source identity.");
          if(meta.id!==k[1]||!natural(meta.rawBytes)||
              !["pending","complete","complete-with-quarantine","archive-only","archive-only-unsupported"].includes(meta.status))
            fail("Invalid recovered source checkpoint.");
          boundedText(meta.locator,1024);boundedText(meta.sourceKey,2048);
          exact(meta.cursor,["state","attempt","ordinal"]);exact(meta.counts,COUNTS);
          if(!Object.values(meta.cursor).every(natural)||!Object.values(meta.counts).every(natural)||
              COUNTS.reduce((n,k)=>n+meta.counts[k],0)!==meta.cursor.ordinal||
              (meta.status.startsWith("archive-only")&&meta.cursor.ordinal!==0)||
              (meta.status==="complete"&&meta.counts.quarantined!==0)||
              (meta.status==="complete-with-quarantine"&&meta.counts.quarantined===0))
            fail("Recovered source continuation/count mismatch.");
          access=sourceRequest(scope,meta);
          sources.set(meta.id,{meta,access,rawLocator:null,seen:0,paths:new Set(),counts:Object.fromEntries(COUNTS.map(k=>[k,0]))});
          totals.archiveSources++;break;
        }
        case "source-text":{
          const k=keyParts(item,sk,2),source=sources.get(k[1]);
          if(!source||source.rawLocator)fail("Recovered source text lacks unique metadata.");
          access=source.access;await requireRecoveryAccess(access,authorize,check);
          await verifyCapturedRaw(item.text,source.meta);
          sourceEnvelope(item.text,source.meta,scope);
          source.rawLocator=locator;classification="original-source-archive";break;
        }
        case "source-links":{
          const k=keyParts(item,sk,3),row=parseExact(item.text);rowKey(item,row);
          const source=sources.get(k[1]);
          if(!source||!source.rawLocator||row.sourceId!==k[1]||row.ordinal!==k[2]||row.ordinal!==source.seen||
              !COUNTS.includes(row.outcome))fail("Recovered source link sequence mismatch.");
          const linked=["new","duplicate","collision"].includes(row.outcome);
          exact(row,["key","sourceId","ordinal","path","outcome",...(linked?["eventId","digest"]:["reason"])]);
          boundedText(row.path,1024);
          if(source.paths.has(row.path))fail("Duplicate recovered source location.");
          source.paths.add(row.path);access=source.access;
          if(linked){
            pattern(row.eventId,UUID,"Invalid linked event identity.");pattern(row.digest,DIGEST,"Invalid linked variant digest.");
            const v=variants.get(JSON.stringify([row.eventId,row.digest]));
            if(!v||!v.historical||!v.originalDigest)fail("Recovered source link references an unsupported or missing original attempt.");
            if(central&&(!v.access||v.access.material_id!==source.access.material_id||
                v.access.material_version!==source.access.material_version||v.access.identity.id!==source.access.identity.id||
                v.access.target.activity_id!==source.access.activity_id))
              fail("Recovered source link material mismatch.");
            if(!central&&source.meta.origin!=="personal-section1-session")fail("Weak personal source cannot supply assessment attempts.");
            const validPath=central?
              /^(?:\/value|\/pending\/value|\/base_value|\/conflicts\/\d+\/value|\/history\/\d+\/value|\/history\/\d+\/conflicts\/\d+\/value)\/worksheet\/attempts\/\d+$/.test(row.path):
              /^\/\d+$/.test(row.path);
            if(!validPath)fail("Recovered source attempt location is invalid.");
            if(row.outcome!=="duplicate"){
              if(row.outcome!==v.creation||v.createdLinks!==0)fail("Recovered variant creation provenance mismatch.");
              v.createdLinks++;
            }
            if(lastSource!==row.sourceId){
              await requireRecoveryAccess(source.access,authorize,check);
              const raw=await verifyStagedItem(await read(source.rawLocator),source.rawLocator,scope);
              await verifyCapturedRaw(raw.text,source.meta);
              lastRaw=sourceEnvelope(raw.text,source.meta,scope);lastSource=row.sourceId;
            }
            const original=pointer(lastRaw,row.path);
            if(await recordDigest(original)!==v.originalDigest)fail("Recovered source link original evidence mismatch.");
            v.linked++;
            sourceLinks.add(JSON.stringify([row.eventId,row.digest,row.sourceId,row.ordinal]));
          }else if((row.outcome==="empty"&&row.reason!==null)||
              (row.outcome==="quarantined"&&(typeof row.reason!=="string"||!row.reason||row.reason.length>256)))
            fail("Invalid recovered archive reason.");
          source.seen++;source.counts[row.outcome]++;
          break;
        }
        case "journal-checkpoints":{
          const row=parseExact(item.text);rowKey(item,row);exact(row,["key","sequence"],
            ["personal_checkpoint_count","central_bridge_count","central_append_count","central_stream_count"]);
          if(parseExact(item.key)!==sk||counter!==null||row.sequence!==plan.coverage["journal-variants"].upper)
            fail("Recovered journal checkpoint mismatch.");
          if(Object.hasOwn(row,"personal_checkpoint_count")){
            if(central||!natural(row.personal_checkpoint_count)||row.personal_checkpoint_count<1||
              plan.coverage["progress-checkpoints"]?.upper!==row.personal_checkpoint_count)
              fail("Personal checkpoint backup coverage is incomplete.");
            checkpointCount=row.personal_checkpoint_count;
          }
          if(Object.hasOwn(row,"central_bridge_count")){
            if(!central||!natural(row.central_bridge_count)||row.central_bridge_count<1)
              fail("Central bridge backup coverage is incomplete.");
            bridgeCount=row.central_bridge_count;
          }
          for(const field of ["central_append_count","central_stream_count"]){
            if(!Object.hasOwn(row,field))continue;
            if(!central||!natural(row[field])||row[field]<1)fail("Central transport backup coverage is incomplete.");
            if(field==="central_append_count")appendCount=row[field];else streamCount=row[field];
          }
          counter=row.sequence;break;
        }
        case "progress-checkpoints":{
          if(central)fail("Personal checkpoint cannot be restored into a central scope.");
          const k=keyParts(item,sk,2),row=parseExact(item.text);rowKey(item,row);
          const verified=await verifyStudyCheckpointRow(scope,row);check();
          if(verified.key[1]!==k[1])fail("Recovered checkpoint slot mismatch.");
          classification="personal-study-alternative";break;
        }
        case "legacy-study":{
          const row=parseExact(item.text);access=legacyArchive(row,scope,item);
          classification="legacy-study-alternative";totals.legacyRows++;break;
        }
        case "delivery-metadata":{
          if(!central)fail("Central delivery metadata cannot be recovered into a personal scope.");
          const row=parseExact(item.text);rowKey(item,row);
          if(row.type==="central-append"){
            const k=keyParts(item,sk,4),variant=variants.get(JSON.stringify([k[2],k[3]]));
            if(k[1]!=="append"||!variant||!variant.access)fail("Recovered central append is missing its exact journal variant.");
            access=variant.access;await requireRecoveryAccess(access,authorize,check);
            const original=await verifyStagedItem(await read(variant.locator),variant.locator,scope);check();
            const verified=await verifyCentralAppendRow(scope,row,{event:parseExact(original.text).sealed});check();
            appendPointers.add(JSON.stringify([verified.event_id,verified.digest]));
            if(verified.status==="accepted"){
              const receipt=verified.response.receipt,byCursor=serverReceipts.get(verified.target_key)??new Map();
              if(byCursor.has(receipt.cursor)||serverIdentities.has(receipt.event_id))fail("Recovered central server cursor or identity identifies multiple events.");
              serverIdentities.add(receipt.event_id);
              byCursor.set(receipt.cursor,verified.event_id+":"+verified.digest);serverReceipts.set(verified.target_key,byCursor);
              variant.serverReceipt=true;
            }
            deliveryCounts.appends++;classification="central-append-alternative";break;
          }
          if(["central-stream","central-discovery","central-retry"].includes(row.type)){
            const verified=row.type==="central-stream"?await verifyCentralStreamRow(scope,row):row.type==="central-discovery"?
              await verifyCentralDiscoveryRow(scope,row):await verifyCentralRetryRow(scope,row);check();
            access=targetAccess(scope,{target:verified.target});
            if(row.type==="central-stream")serverStreams.push(verified);
            else if(row.type==="central-discovery"){
              if(verified.upper>plan.coverage["journal-variants"].upper)fail("Recovered central discovery is ahead of its journal.");
              const p=verified.pending;
              if(p!==null){
                const v=variants.get(JSON.stringify([p.event_id,p.digest]));
                if(!v||v.sequence!==p.sequence||v.target!==verified.target_key||
                    (p.after!==null&&!sourceLinks.has(JSON.stringify([p.event_id,p.digest,p.after.source_id,p.after.ordinal]))))
                  fail("Recovered central discovery continuation is missing its exact source evidence.");
              }
            }else if(verified.after!==null){
              const pointer=JSON.stringify([verified.after.event_id,verified.after.digest]),v=variants.get(pointer);
              if(!appendPointers.has(pointer)||v?.target!==verified.target_key)fail("Recovered central retry cursor is missing its frozen intent.");
            }
            deliveryCounts.streams++;classification="central-stream-alternative";break;
          }
          if(Object.hasOwn(row,"type"))fail("Unsupported recovered central delivery metadata.");
          const k=keyParts(item,sk,3);
          const variant=variants.get(JSON.stringify([k[1],k[2]]));
          if(!variant||variant.sourceType!=="native-formula"||!variant.access)
            fail("Recovered central bridge is missing its submitted attempt.");
          access=variant.access;await requireRecoveryAccess(access,authorize,check);
          const original=await verifyStagedItem(await read(variant.locator),variant.locator,scope);check();
          const event=parseExact(original.text).sealed;
          await verifyCentralBridgeRow(scope,row,{event});check();
          // Recovery preserves the exact pending/completed intent as inert
          // evidence. It never drains a bridge or writes into the live U8 DB.
          deliveryCounts.bridges++;classification="central-draft-alternative";break;
        }
        default:fail("Unsupported recovery stream.");
      }
      await requireRecoveryAccess(access,authorize,check);
      // Only bounded locators, digests, access references and classification.
      // The actual immutable text remains in the durable stage store.
      receipts.push({...locator,key:item.key,sha256:item.sha256,bytes:item.bytes,access,classification});
    }
  }
  if(receipts.length!==plan.total||(plan.coverage["journal-variants"].upper>0&&counter===null))
    fail("Recovered journal inventory is incomplete.");
  if((plan.coverage["progress-checkpoints"]?.upper??0)!==(checkpointCount??0))
    fail("Recovered personal checkpoint count is not bound to the journal capture.");
  if((plan.coverage["delivery-metadata"]?.upper??0)!==(bridgeCount??0)+(appendCount??0)+(streamCount??0)||
      deliveryCounts.bridges!==(bridgeCount??0)||deliveryCounts.appends!==(appendCount??0)||deliveryCounts.streams!==(streamCount??0))
    fail("Recovered central delivery count is not bound to the journal capture.");
  for(const stream of serverStreams){
    const byCursor=serverReceipts.get(stream.target_key)??new Map(),through=BigInt(stream.after);
    if(through>BigInt(byCursor.size))fail("Recovered central checkpoint is missing downloaded event receipts.");
    for(let cursor=1;cursor<=Number(through);cursor++)if(!byCursor.has(String(cursor)))
      fail("Recovered central checkpoint has a gap in downloaded event receipts.");
  }
  for(const identity of identities.values())if(!identity.checked)fail("Recovered identity index is incomplete.");
  for(const v of variants.values())if(v.historical&&(!v.linked||v.createdLinks!==1)&&!v.serverReceipt)
    fail("Recovered legacy attempt is missing its source provenance or exact server receipt.");
  for(const source of sources.values()){
    if(!source.rawLocator||source.seen!==source.meta.cursor.ordinal||!same(source.counts,source.meta.counts))
      fail("Recovered source archive or provenance inventory is incomplete.");
  }
  // Mark all variants belonging to a collided identity separately, not as
  // eligible passes. Distinct IDs with identical content remain separate.
  for(const receipt of receipts)if(receipt.stream==="journal-variants"){
    const k=parseExact(receipt.key);
    if(identities.get(k[1]).count>1&&receipt.classification!=="unsupported-variant-archive")
      receipt.classification="collided-variant";
  }
  check();
  return {receipts,totals,totalBytes};
}
