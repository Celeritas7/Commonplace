// Offline preservation planning only. Checksums detect changed bytes; they do
// not authenticate evidence, approve a disposition, or authorize any operation.
import {createHash} from 'node:crypto';

export const PILOT_FORMAT='rm-a4d2e-preservation-v1';
export const MAX_MANIFEST_BYTES=32*1024*1024;
export const MAX_EVIDENCE_BYTES=16*1024*1024;
export const PILOT_BASELINE=Object.freeze({
  roadmapCommit:'99f2464347106028f64924a24d7c18aa07f7eea3',
  commonplaceCommit:'c7e755a7b76e22ff98422b690afcd591a1b411f7',
});
const requirements=Object.freeze({unlinkedCandidates:69,authoritativeLinks:241,rootFolders:4,otherCandidatesUntouched:68});
const provenance=Object.freeze({case:'original-a1-sync-test',candidateSourceIdentity:'unresolved',creationReceipt:'unavailable',disposition:'preserve-exact-row-read-only'});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const hash=/^[0-9a-f]{64}$/;
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value)&&[Object.prototype,null].includes(Object.getPrototypeOf(value));
const digest=value=>createHash('sha256').update(value,'utf8').digest('hex');
const size=value=>Buffer.byteLength(value,'utf8');
function fail(code){throw Object.assign(new Error(code),{code});}
function requireThat(value,code){if(!value)fail(code);}
function keys(value,expected,code){requireThat(object(value)&&Object.keys(value).sort().join('\0')===expected.slice().sort().join('\0'),code);}
function jsonValue(value,depth=0){
  requireThat(depth<=64,'RM_PILOT_JSON_DEPTH');
  if(typeof value==='string'){
    requireThat(!value.includes('\0')&&!/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/u.test(value),'RM_PILOT_JSON_UNICODE');return;
  }
  if(value===null||typeof value==='boolean')return;
  if(typeof value==='number'){requireThat(Number.isFinite(value)&&(!Number.isInteger(value)||Number.isSafeInteger(value)),'RM_PILOT_JSON_NUMBER');return;}
  requireThat(Array.isArray(value)||object(value),'RM_PILOT_JSON_VALUE');
  for(const descriptor of Object.values(Object.getOwnPropertyDescriptors(value))){
    requireThat('value' in descriptor,'RM_PILOT_JSON_VALUE');
    jsonValue(descriptor.value,depth+1);
  }
}
// Sort object keys for the manifest seal only. PostgreSQL evidence bytes are
// kept verbatim; this function is never used to recreate a PostgreSQL row hash.
function canonical(value){
  if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
  if(object(value))return '{'+Object.keys(value).sort().map(key=>JSON.stringify(key)+':'+canonical(value[key])).join(',')+'}';
  return JSON.stringify(value);
}
const same=(a,b)=>canonical(a)===canonical(b);
function frozen(value){if(value&&typeof value==='object'){for(const child of Object.values(value))frozen(child);Object.freeze(value);}return value;}
function decimal(value){return typeof value==='string'&&/^[1-9][0-9]*$/.test(value)&&value.length<=16&&BigInt(value)<=9007199254740991n;}
function validRef(value){return typeof value==='string'&&value.trim().length>0&&value.length<=512&&!/[\u0000-\u001f\u007f]/.test(value);}
function date(value){
  if(typeof value!=='string')return false;
  const parts=/^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d):(\d\d)(?:\.\d{1,6})?(?:Z|[+-]\d\d:\d\d)$/.exec(value);
  if(!parts||!Number.isFinite(Date.parse(value)))return false;
  const [,year,month,day,hour,minute,second]=parts.map(Number);
  const days=[31,year%4===0&&(year%100!==0||year%400===0)?29:28,31,30,31,30,31,31,30,31,30,31];
  return month>=1&&month<=12&&day>=1&&day<=days[month-1]&&hour<=23&&minute<=59&&second<=59;
}
const taskColumns=['id','user_id','parent_id','title','done','kind','position','expanded','tags','created_at','updated_at','streak','streak_day'];
function fullTaskRow(row,code){
  keys(row,taskColumns,code);
  requireThat(typeof row.title==='string'&&(row.parent_id===null||typeof row.parent_id==='string'&&uuid.test(row.parent_id))&&
    (row.position===null||Number.isSafeInteger(row.position))&&(row.expanded===null||typeof row.expanded==='boolean')&&
    [row.created_at,row.updated_at].every(value=>value===null||date(value)),code);
}
// Conservatively include alternate PostgreSQL UUID spellings when refusing an
// existing candidate reference. Exact selected identities remain canonical.
const referencesId=(value,id)=>typeof value==='string'&&value.replace(/[{}-]/g,'').toLowerCase()===id.replaceAll('-','').toLowerCase();

// Native JSON.parse silently accepts duplicate object keys. A reviewed owner,
// action or before-image must have one interpretation, including escaped keys.
export function parsePilotJson(text,{maxBytes=MAX_MANIFEST_BYTES}={}){
  requireThat(typeof text==='string'&&size(text)<=maxBytes,'RM_PILOT_JSON_SIZE');
  let index=0,nodes=0;const number=/-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?/y;
  const space=()=>{while(/[\x20\t\r\n]/.test(text[index]??'x'))index++;};
  function string(){
    const begin=index++;requireThat(text[begin]==='"','RM_PILOT_JSON_SYNTAX');
    while(index<text.length){
      const char=text[index++];
      if(char==='\\'){index++;continue;}
      if(char==='"'){
        let value;try{value=JSON.parse(text.slice(begin,index));}catch{fail('RM_PILOT_JSON_SYNTAX');}
        jsonValue(value);
        return value;
      }
    }
    fail('RM_PILOT_JSON_SYNTAX');
  }
  function value(depth){
    requireThat(depth<=64&&++nodes<=2_000_000,'RM_PILOT_JSON_DEPTH');space();
    if(text[index]==='"')return string();
    if(text[index]==='{'){
      index++;space();const result={},seen=new Set();if(text[index]==='}'){index++;return result;}
      while(index<text.length){
        space();const key=string();requireThat(!seen.has(key),'RM_PILOT_JSON_DUPLICATE_KEY');seen.add(key);
        space();requireThat(text[index++]===':','RM_PILOT_JSON_SYNTAX');
        Object.defineProperty(result,key,{value:value(depth+1),enumerable:true,writable:true,configurable:true});
        space();const separator=text[index++];if(separator==='}')return result;requireThat(separator===',','RM_PILOT_JSON_SYNTAX');
      }
    }else if(text[index]==='['){
      index++;space();const result=[];if(text[index]===']'){index++;return result;}
      while(index<text.length){result.push(value(depth+1));space();const separator=text[index++];if(separator===']')return result;requireThat(separator===',','RM_PILOT_JSON_SYNTAX');}
    }else{
      for(const [literal,result] of [['true',true],['false',false],['null',null]])if(text.startsWith(literal,index)){index+=literal.length;return result;}
      number.lastIndex=index;const match=number.exec(text);if(match){index=number.lastIndex;const n=Number(match[0]);requireThat(Number.isFinite(n)&&(!Number.isInteger(n)||Number.isSafeInteger(n)),'RM_PILOT_JSON_NUMBER');return n;}
    }
    fail('RM_PILOT_JSON_SYNTAX');
  }
  const result=value(0);space();requireThat(index===text.length,'RM_PILOT_JSON_SYNTAX');return result;
}

export function validatePilotSelection(value){
  keys(value,['ownerId','candidateId','anchorTaskId','linkId','eventSequence','sourceAddress'],'RM_PILOT_SELECTION_SHAPE');
  for(const name of ['ownerId','candidateId','anchorTaskId','linkId'])requireThat(typeof value[name]==='string'&&uuid.test(value[name]),'RM_PILOT_SELECTION_ID');
  requireThat(new Set([value.candidateId.toLowerCase(),value.anchorTaskId.toLowerCase(),value.linkId.toLowerCase()]).size===3,'RM_PILOT_SELECTION_ID');
  requireThat(decimal(value.eventSequence),'RM_PILOT_SELECTION_SEQUENCE');
  requireThat(object(value.sourceAddress),'RM_PILOT_SOURCE_ADDRESS');jsonValue(value.sourceAddress);
  for(const key of ['board_id','item_key','sub_id'])requireThat(typeof value.sourceAddress[key]==='string'&&value.sourceAddress[key].trim().length>0,'RM_PILOT_SOURCE_ADDRESS');
  requireThat(size(JSON.stringify(value.sourceAddress))<=4096,'RM_PILOT_SOURCE_ADDRESS');
  return frozen(structuredClone(value));
}

function validateAction(action){
  keys(action,['kind','decisionId','releaseId','reviewRef'],'RM_PILOT_ACTION_SHAPE');
  requireThat(['preserve','release'].includes(action.kind),'RM_PILOT_ACTION_KIND');
  requireThat(typeof action.decisionId==='string'&&uuid.test(action.decisionId)&&validRef(action.reviewRef),'RM_PILOT_ACTION_REVIEW');
  requireThat(action.kind==='preserve'?action.releaseId===null:typeof action.releaseId==='string'&&uuid.test(action.releaseId)&&action.releaseId.toLowerCase()!==action.decisionId.toLowerCase(),'RM_PILOT_ACTION_RELEASE');
}

function validateSnapshot(snapshot,selection,action,scope){
  keys(snapshot,['selection','identity','candidate','anchor','dependenciesClear','projection','rows','sequences','catalog'],'RM_PILOT_SNAPSHOT_SHAPE');
  requireThat(same(snapshot.selection,selection),'RM_PILOT_SNAPSHOT_SELECTION');
  keys(snapshot.identity,['id','confirmed','anonymous'],'RM_PILOT_OWNER_EVIDENCE');
  requireThat(snapshot.identity.id===selection.ownerId&&snapshot.identity.confirmed===true&&snapshot.identity.anonymous===false,'RM_PILOT_OWNER_EVIDENCE');
  keys(snapshot.candidate,['row','digest'],'RM_PILOT_CANDIDATE_EVIDENCE');
  const task=snapshot.candidate.row;
  fullTaskRow(task,'RM_PILOT_CANDIDATE_EVIDENCE');
  requireThat(object(task)&&task.id===selection.candidateId&&task.user_id===selection.ownerId&&task.kind==='task'&&
    task.done===false&&task.streak===0&&task.streak_day===null&&Array.isArray(task.tags)&&
    task.tags.some(tag=>['wf','orphaned','wf-orphan'].includes(tag))&&hash.test(snapshot.candidate.digest),'RM_PILOT_CANDIDATE_EVIDENCE');
  requireThat(snapshot.dependenciesClear===true,'RM_PILOT_DEPENDENCY_CONFLICT');
  keys(snapshot.anchor,['task','link','event','verified'],'RM_PILOT_ANCHOR_EVIDENCE');
  const {task:anchor,link,event,verified}=snapshot.anchor;
  fullTaskRow(anchor,'RM_PILOT_ANCHOR_EVIDENCE');
  requireThat(verified===true&&object(anchor)&&anchor.id===selection.anchorTaskId&&anchor.user_id===selection.ownerId&&
    anchor.kind==='task'&&Array.isArray(anchor.tags)&&anchor.tags.includes('wf'),'RM_PILOT_ANCHOR_EVIDENCE');
  requireThat(object(link)&&link.id===selection.linkId&&link.user_id===selection.ownerId&&link.a_app==='wf'&&link.b_app==='rm'&&
    link.kind==='task.upsert'&&link.source==='wf'&&String(link.seq)===selection.eventSequence&&link.orphaned_at===null&&
    same(link.a_addr,selection.sourceAddress)&&same(link.b_addr,{id:selection.anchorTaskId}),'RM_PILOT_LINK_EVIDENCE');
  requireThat(object(event)&&String(event.seq)===selection.eventSequence&&event.user_id===selection.ownerId&&event.from_app==='wf'&&
    event.to_app==='rm'&&event.kind==='task.upsert'&&event.status==='delivered'&&event.reply===null&&event.reply_seq===null&&event.error===null&&
    date(event.created_at)&&date(event.delivered_at)&&Date.parse(event.delivered_at)>=Date.parse(event.created_at)&&
    same(event.src_addr,selection.sourceAddress)&&Object.hasOwn(event,'src_clock')&&Object.hasOwn(link,'a_clock')&&same(event.src_clock,link.a_clock)&&object(event.payload)&&
    !Object.hasOwn(event.payload,'deleted')&&(!Object.hasOwn(event.payload,'del')||event.payload.del===false),'RM_PILOT_EVENT_EVIDENCE');
  const projection=snapshot.projection;
  keys(projection,['owner_id','qualified','revision','records'],'RM_PILOT_PROJECTION');
  requireThat(projection.owner_id===selection.ownerId&&projection.qualified===false&&hash.test(projection.revision)&&Array.isArray(projection.records),'RM_PILOT_PROJECTION');
  const seen=new Set();
  for(const row of projection.records){
    keys(row,['task_id','state','row_digest'],'RM_PILOT_PROJECTION');
    requireThat(uuid.test(row.task_id)&&!seen.has(row.task_id)&&['held','unresolved','conflict','paired-review-required'].includes(row.state)&&hash.test(row.row_digest),'RM_PILOT_PROJECTION');
    seen.add(row.task_id);
  }
  const protectedRow=projection.records.find(row=>row.task_id===selection.candidateId);
  requireThat(protectedRow?.state===(action.kind==='preserve'?'unresolved':'held')&&protectedRow.row_digest===snapshot.candidate.digest,'RM_PILOT_TARGET_STATE');
  requireThat(object(snapshot.rows)&&object(snapshot.sequences)&&object(snapshot.catalog)&&Object.keys(snapshot.catalog).length>0,'RM_PILOT_PRESERVATION_EVIDENCE');
  for(const [name,rows] of Object.entries(snapshot.rows))requireThat(/^(?:public|ga_private)\.[a-z][a-z0-9_]*$/.test(name)&&Array.isArray(rows)&&rows.every(object),'RM_PILOT_PRESERVATION_EVIDENCE');
  for(const name of ['public.roadmap_tasks','public.akatsuki_links','public.akatsuki_requests','ga_private.rm_recovery_hold_decisions','ga_private.roadmap_control','ga_private.roadmap_mirror_pairs'])
    requireThat(Array.isArray(snapshot.rows[name]),'RM_PILOT_BEFORE_IMAGES_REQUIRED');
  const control=snapshot.rows['ga_private.roadmap_control'];
  requireThat(control.length===1&&control[0].id===true&&typeof control[0].paused==='boolean','RM_PILOT_CONTROL_EVIDENCE');
  keys(control[0],['id','paused'],'RM_PILOT_CONTROL_EVIDENCE');
  const tasks=snapshot.rows['public.roadmap_tasks'],links=snapshot.rows['public.akatsuki_links'],events=snapshot.rows['public.akatsuki_requests'];
  for(const [rows,expected,key] of [[tasks,task,'id'],[tasks,anchor,'id'],[links,link,'id'],[events,event,'seq']]){
    const matches=rows.filter(row=>object(row)&&row[key]===expected[key]);
    requireThat(matches.length===1&&same(matches[0],expected),'RM_PILOT_BEFORE_IMAGE_MISMATCH');
  }
  const route=links.filter(row=>row.user_id===selection.ownerId&&row.a_app==='wf'&&row.b_app==='rm');
  requireThat(route.filter(row=>same(row.a_addr,selection.sourceAddress)).length===1&&
    route.filter(row=>same(row.b_addr,{id:selection.anchorTaskId})).length===1&&
    !links.some(row=>(row.b_app==='rm'&&referencesId(row.b_addr?.id,selection.candidateId))||
      (row.a_app==='rm'&&referencesId(row.a_addr?.id,selection.candidateId))),'RM_PILOT_LINK_CONFLICT');
  const pairs=snapshot.rows['ga_private.roadmap_mirror_pairs'];
  if(pairs)requireThat(!pairs.some(row=>row.task_id===selection.candidateId),'RM_PILOT_PAIR_CONFLICT');
  const ledger=snapshot.rows['ga_private.rm_recovery_hold_decisions'];
  const active=ledger.filter(row=>row.task_id===selection.candidateId&&row.release_id===null);
  if(action.kind==='preserve')requireThat(active.length===0&&!ledger.some(row=>row.decision_id===action.decisionId||row.release_id===action.decisionId),'RM_PILOT_LEDGER_CONFLICT');
  else{
    const hold=active[0];
    requireThat(active.length===1&&hold.decision_id===action.decisionId&&hold.owner_id===selection.ownerId&&
      hold.row_digest===snapshot.candidate.digest&&same(hold.before_image,task)&&
      date(hold.held_at)&&validRef(hold.review_ref)&&hold.release_ref===null&&hold.released_at===null&&
      !ledger.some(row=>row.decision_id===action.releaseId||row.release_id===action.releaseId),'RM_PILOT_LEDGER_CONFLICT');
    keys(hold,['decision_id','owner_id','task_id','row_digest','before_image','review_ref','held_at','release_id','release_ref','released_at'],'RM_PILOT_LEDGER_CONFLICT');
  }
  requireThat(Object.keys(snapshot.sequences).length>0,'RM_PILOT_SEQUENCE_EVIDENCE');
  for(const [name,sequence] of Object.entries(snapshot.sequences)){
    requireThat(/^(?:public|ga_private)\.[a-z][a-z0-9_]*$/.test(name),'RM_PILOT_SEQUENCE_EVIDENCE');
    keys(sequence,['last_value','is_called'],'RM_PILOT_SEQUENCE_EVIDENCE');
    requireThat(typeof sequence.last_value==='string'&&/^-?[0-9]+$/.test(sequence.last_value)&&typeof sequence.is_called==='boolean','RM_PILOT_SEQUENCE_EVIDENCE');
  }
  // Private review is deliberately incomplete until separately authorized exact
  // evidence, operator review and device work have been obtained. These checks
  // establish internal consistency only, even for a perfectly formed manifest.
  requireThat(['private-review','disposable'].includes(scope),'RM_PILOT_SCOPE');
}

const rootKeys=['format','phase','scope','baseline','requirements','provenance','selection','action','capturedAt','evidence','deviceEvidence',
  'productionQualified','projectionQualified','executionAuthorized','seal'];
export function validatePilotManifest(value,{scope}={}){
  keys(value,rootKeys,'RM_PILOT_MANIFEST_SHAPE');jsonValue(value);
  requireThat(size(JSON.stringify(value))<=MAX_MANIFEST_BYTES,'RM_PILOT_MANIFEST_SIZE');
  requireThat(value.format===PILOT_FORMAT&&value.phase==='RM-A4D2E','RM_PILOT_MANIFEST_VERSION');
  requireThat(['private-review','disposable'].includes(value.scope)&&(scope===undefined||value.scope===scope),'RM_PILOT_SCOPE');
  requireThat(value.productionQualified===false&&value.projectionQualified===false&&value.executionAuthorized===false,'RM_PILOT_NO_AUTHORITY');
  requireThat(same(value.baseline,PILOT_BASELINE),'RM_PILOT_SOURCE_PIN');
  requireThat(same(value.requirements,requirements)&&same(value.provenance,provenance),'RM_PILOT_PRESERVATION_SCOPE');
  requireThat(same(value.deviceEvidence,{status:'not-collected',pendingQueues:'unknown',rejectedHistory:'unknown',offlineWork:'unknown'}),'RM_PILOT_DEVICE_EVIDENCE');
  const selection=validatePilotSelection(value.selection);validateAction(value.action);
  requireThat(date(value.capturedAt),'RM_PILOT_CAPTURE_TIME');
  keys(value.evidence,['coverage','canonicalText','sha256'],'RM_PILOT_EVIDENCE_SHAPE');
  requireThat(value.evidence.coverage===(value.scope==='disposable'?'complete-disposable-reviewed-schemas':'approved-private-scope'),'RM_PILOT_EVIDENCE_COVERAGE');
  requireThat(typeof value.evidence.canonicalText==='string'&&size(value.evidence.canonicalText)>0&&size(value.evidence.canonicalText)<=MAX_EVIDENCE_BYTES&&
    typeof value.evidence.sha256==='string'&&hash.test(value.evidence.sha256),'RM_PILOT_EVIDENCE_BYTES');
  requireThat(digest(value.evidence.canonicalText)===value.evidence.sha256,'RM_PILOT_EVIDENCE_HASH');
  const snapshot=parsePilotJson(value.evidence.canonicalText,{maxBytes:MAX_EVIDENCE_BYTES});
  jsonValue(snapshot);validateSnapshot(snapshot,selection,value.action,value.scope);
  const {seal,...sealed}=value;
  requireThat(typeof seal==='string'&&hash.test(seal)&&digest(canonical(sealed))===seal,'RM_PILOT_MANIFEST_SEAL');
  return frozen({manifest:structuredClone(value),snapshot});
}

export function createPilotManifest({scope='disposable',selection,action,evidence,capturedAt}={}){
  const value={format:PILOT_FORMAT,phase:'RM-A4D2E',scope,baseline:structuredClone(PILOT_BASELINE),requirements:{...requirements},
    provenance:{...provenance},selection:structuredClone(selection),action:structuredClone(action),capturedAt,evidence:structuredClone(evidence),
    deviceEvidence:{status:'not-collected',pendingQueues:'unknown',rejectedHistory:'unknown',offlineWork:'unknown'},
    productionQualified:false,projectionQualified:false,executionAuthorized:false};
  jsonValue(value);value.seal=digest(canonical(value));
  return validatePilotManifest(value).manifest;
}

export function pilotTemplate(){
  return {format:PILOT_FORMAT,phase:'RM-A4D2E',scope:'private-review',baseline:{...PILOT_BASELINE},requirements:{...requirements},provenance:{...provenance},
    selection:{ownerId:null,candidateId:null,anchorTaskId:null,linkId:null,eventSequence:null,sourceAddress:null},
    action:{kind:'preserve',decisionId:null,releaseId:null,reviewRef:null},capturedAt:null,
    evidence:{coverage:'approved-private-scope',canonicalText:null,sha256:null},
    deviceEvidence:{status:'not-collected',pendingQueues:'unknown',rejectedHistory:'unknown',offlineWork:'unknown'},
    productionQualified:false,projectionQualified:false,executionAuthorized:false,seal:null};
}

export function summarizePilotManifest(value){
  let result,code=null;
  try{result=validatePilotManifest(value);}catch(error){code=typeof error?.code==='string'&&/^RM_PILOT_[A-Z_]+$/.test(error.code)?error.code:'RM_PILOT_INVALID_MANIFEST';}
  return {phase:'RM-A4D2E',manifestConsistent:!!result,scope:result?.manifest.scope??null,action:result?.manifest.action.kind??null,
    evidenceStatus:result?'internally-consistent-unverified':'incomplete-or-invalid',
    productionQualified:false,projectionQualified:false,executionAuthorized:false,pilotReady:false,
    blockers:[...(code?[code]:[]),'FRESH_HOSTED_EVIDENCE_REQUIRES_SEPARATE_APPROVAL','PRIVATE_BEFORE_IMAGES_REQUIRE_CONTROLLED_RETENTION',
      'DEVICE_PENDING_REJECTED_OFFLINE_WORK_NOT_CAPTURED','INDIVIDUAL_PRESERVATION_DISPOSITION_REQUIRED',
      'EXACT_OPERATOR_AND_INVERSE_REVIEW_REQUIRED','PRODUCTION_EXECUTION_NOT_AUTHORIZED']};
}
