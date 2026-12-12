// Review-only signed offline v2 delivery; no hosted registration or storage
// writes. Reuse the incumbent authorization and binary file validators.
import {createHash,createPrivateKey,createPublicKey,sign,verify,randomUUID} from 'node:crypto';
import {pages} from './ea-5r2-section-runtime.mjs';
import {buildOfflineLesson,OFFLINE_MAX_HOURS,OFFLINE_ITEM_BYTES} from './ea-5r6f-offline.mjs';
import {validOfflineInventory,buildOfflineInventoryPlan,matchesOfflineInventoryScope,offlineInventoryMaterial,verifyOfflineInventoryMaterial} from './ea-5r7-offline-inventory.mjs';
import {inspectAttachment} from '../materials/file-policy.mjs';
import {makeOfflineV2PublicAssets} from './ea-5r7-offline-v2-browser.mjs';
import {validOriginalCommand,originalReceiptMatchesCommand,validOriginalLoad} from './ea-5r7-original-contract.mjs';
import {buildOfflineOriginalLesson} from './ea-5r7-offline-original-packet.mjs';
import {validSupplementalCommand,supplementalAllowed,supplementalReceiptMatches} from './ea-5r7-offline-supplemental-contract.mjs';

export const OFFLINE_V2_MANIFEST_BYTES=512*1024;
const sha=b=>createHash('sha256').update(b).digest('hex');
const exact=(v,k)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const id=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const pos=x=>Number.isSafeInteger(x)&&x>0&&x<=2147483647;
const time=x=>Number.isSafeInteger(x)&&x>0&&x<=253402300799999;
const result=state=>({state});
const lessonSnapshot=s=>({owner:s.owner,mask:s.mask,package:s.package,records:s.records});
const lessonKey=e=>'lesson/'+e.section+'/'+e.lesson;
function parseKey(key){
 if(typeof key!=='string'||key.length>160)return null;
 const p=key.split('/');
 if(p.length===3&&p[0]==='lesson'&&/^[1-7]$/.test(p[1])&&pages[Number(p[1])-1].includes(p[2]))
  return {type:'lesson',section:Number(p[1]),lesson:p[2]};
 if(p.length===4&&p[0]==='workbook'&&id(p[1])&&/^[1-9]\d{0,9}$/.test(p[2])&&pos(Number(p[2]))&&['practice','solution'].includes(p[3]))
  return {type:'workbook',id:p[1],version:Number(p[2]),kind:p[3]};
 if(p.length===2&&p[0]==='image'&&id(p[1]))return {type:'image',id:p[1]};
 return null;
}
const leaseFields=['schema','origin','leaseId','owner','packageId','packageVersion','mask','issuedAt','expiresAt','inventorySha256','planSha256'];
const proofFields=['schema','origin','leaseId','planSha256','key','bytes','sha256'];
function materialBytes(value,entry){
 if(entry.type==='workbook'){
  if(!exact(value,['filename','mime','bytes','sha256','data']))return null;
 }else{
  if(!exact(value,['id','contentId','version','filename','mime','bytes','sha256','alt','caption','retired','data'])||
   value.id!==entry.id||value.contentId!==entry.contentId||value.version!==entry.version||value.retired!==false||
   value.alt!==entry.alt||value.caption!==entry.caption)return null;
 }
 if(value.filename!==entry.filename||value.mime!==entry.mime||value.bytes!==entry.bytes||value.sha256!==entry.sha256||
  typeof value.data!=='string'||value.data.length!==4*Math.ceil(entry.bytes/3)||!/^[A-Za-z0-9+/]+={0,2}$/.test(value.data))return null;
 const bytes=Buffer.from(value.data,'base64');
 return bytes.length===entry.bytes&&bytes.toString('base64')===value.data&&sha(bytes)===entry.sha256?bytes:null;
}
export function createOfflineV2Review({mode,origin,privateJwk,hours,scoped,now=Date.now,originalSync=false,supplementalSync=false,originalRecovery=false}={}){
 if(typeof originalRecovery!=='boolean'||originalRecovery&&!originalSync||typeof supplementalSync!=='boolean'||supplementalSync&&!originalSync||typeof originalSync!=='boolean'||mode!=='review-only'||typeof origin!=='string'||!/^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)*\.example\.invalid$/.test(origin)||
  new URL(origin).origin!==origin||typeof scoped?.inventory!=='function'||typeof scoped?.get!=='function'||typeof now!=='function'||
  !Number.isInteger(hours)||hours<1||hours>OFFLINE_MAX_HOURS||privateJwk?.kty!=='EC'||privateJwk?.crv!=='P-256'||typeof privateJwk.d!=='string')
  throw Error('Explicit synthetic offline v2 review required');
 const privateKey=createPrivateKey({key:privateJwk,format:'jwk'}),publicKey=createPublicKey(privateKey);
 const publicJwk=Object.freeze(publicKey.export({format:'jwk'}));
 const assets=makeOfflineV2PublicAssets(publicJwk,origin,{originalSync,supplementalSync,originalRecovery});
 const buildPacket=(snapshot,n,page)=>originalSync?buildOfflineOriginalLesson(scoped,snapshot,n,page,origin):buildOfflineLesson(scoped,snapshot,n,page);
 const token=(value,limit=2048)=>{
  const payload=JSON.stringify(value);
  if(Buffer.byteLength(payload)>limit)throw Error('Offline signed payload exceeds candidate limit');
  return {payload,signature:sign('sha256',Buffer.from(payload),{key:privateKey,dsaEncoding:'ieee-p1363'}).toString('base64url')};
 };
 const open=t=>{
  try{
   if(!exact(t,['payload','signature'])||typeof t.payload!=='string'||Buffer.byteLength(t.payload)>2048||
    typeof t.signature!=='string'||!/^[A-Za-z0-9_-]{86}$/.test(t.signature))return null;
   const signature=Buffer.from(t.signature,'base64url');
   if(signature.toString('base64url')!==t.signature||!verify('sha256',Buffer.from(t.payload),{key:publicKey,dsaEncoding:'ieee-p1363'},signature))return null;
   return JSON.parse(t.payload);
  }catch{return null;}
 };
 const lease=t=>{
  const q=open(t);
  return exact(q,leaseFields)&&q.schema==='cp-excel-offline-ticket/2'&&q.origin===origin&&id(q.leaseId)&&id(q.owner)&&id(q.packageId)&&pos(q.packageVersion)&&
   Number.isInteger(q.mask)&&q.mask>=1&&q.mask<=127&&time(q.issuedAt)&&time(q.expiresAt)&&q.expiresAt>q.issuedAt&&
   q.expiresAt-q.issuedAt<=hours*3600000&&hex(q.inventorySha256)&&hex(q.planSha256)?q:null;
 };
 const proof=(t,l)=>{
  const q=open(t);
  return exact(q,proofFields)&&q.schema==='cp-excel-offline-item/2'&&q.origin===origin&&q.leaseId===l.leaseId&&q.planSha256===l.planSha256&&
   parseKey(q.key)&&pos(q.bytes)&&q.bytes<=OFFLINE_ITEM_BYTES&&hex(q.sha256)?q:null;
 };
 async function current(store,b,t,l){
  const s=await store.learnerOfflineInventory(b,t);
  if(s===null)return {state:'denied'};
  if(!validOfflineInventory(s))return {state:'unavailable'};
  if(!matchesOfflineInventoryScope(l,s,now()))return {state:'conflict'};
  return {state:'ok',snapshot:s};
 }
 // Shared by original writes and recovery reads: the signed lease and item
 // proof bind the previous owner, package and exact lesson bytes, then current
 // same-owner authorization and the rebuilt packet must still match.
 async function originalScope(store,b,t,input){
  const q=input.command,l=lease(input.ticket);
  if(!l)return result('denied');
  const item=proof(input.proof,l),clock=now(),target=q.target;
  if(!item||item.key!=='lesson/'+target.section+'/'+target.page||!time(clock)||clock<l.issuedAt||
   !(l.mask&(1<<(target.section-1)))||q.scope.learnerId!==l.owner||q.scope.packageId!==l.packageId||q.scope.packageVersion!==l.packageVersion)
   return result('denied');
  const s=await store.learnerOfflineInventory(b,t);
  if(s===null)return result('denied');
  if(!validOfflineInventory(s))return result('unavailable');
  if(!time(now())||now()>=s.approvalExpiresAt||s.owner!==l.owner||s.package.id!==l.packageId||s.package.version!==l.packageVersion||
   !(s.mask&(1<<(target.section-1)))||s.package.templates[target.section-1]!==target.scenario)return result('denied');
  // Exact native revision AND the signed lesson bytes must still match.
  // A changed lesson is a retained conflict; do not rewrite the frozen target.
  const packet=buildPacket(lessonSnapshot(s),target.section,target.page);
  if(!packet||packet.entry.pageRevision!==target.pageRevision||packet.entry.bytes!==item.bytes||packet.entry.sha256!==item.sha256)
   return result('conflict');
  return {state:'ok'};
 }
 return Object.freeze({mode,origin,publicJwk,originalSync,supplementalSync,originalRecovery,
  publicAsset:path=>assets.get(path)??null,
  async manifest(store,b,t){
   const s=await store.learnerOfflineInventory(b,t);
   if(s===null)return result('denied');
   if(!validOfflineInventory(s))return result('unavailable');
   const issuedAt=now();
   if(!time(issuedAt)||issuedAt>=s.approvalExpiresAt)return result('denied');
   try{
    const snapshot=lessonSnapshot(s),lessons=[];
    for(let section=1;section<=7;section++)if(s.mask&(1<<(section-1)))for(const name of pages[section-1])
     lessons.push(buildPacket(snapshot,section,name).entry);
    const plan=buildOfflineInventoryPlan(s,lessons,{issuedAt,hours});
    const l={schema:'cp-excel-offline-ticket/2',origin,leaseId:randomUUID(),owner:plan.owner,packageId:plan.packageId,packageVersion:plan.packageVersion,
     mask:plan.mask,issuedAt:plan.issuedAt,expiresAt:plan.expiresAt,inventorySha256:plan.inventorySha256,planSha256:sha(JSON.stringify(plan))};
    const fresh=await current(store,b,t,l);if(fresh.state!=='ok')return result(fresh.state);
    const entries=[...plan.lessons.map(e=>({...e,key:lessonKey(e)})),...plan.materials];
    const proofs=entries.map(e=>({key:e.key,token:token({schema:'cp-excel-offline-item/2',origin,leaseId:l.leaseId,planSha256:l.planSha256,
     key:e.key,bytes:e.bytes,sha256:e.sha256})}));
    const value=token({schema:'cp-excel-offline-manifest/2',ticket:token(l),plan,packageTitle:s.package.title,workbooks:s.workbooks,proofs},OFFLINE_V2_MANIFEST_BYTES);
    if(!matchesOfflineInventoryScope(l,fresh.snapshot,now()))return result('conflict');
    return {state:'ok',value};
   }catch(e){return result(/candidate limit/.test(String(e?.message))?'capacity':'unavailable');}
  },
  // Recovery is an explicit read of the latest server revision for the same
  // frozen target. It never writes, rebases or resolves on the server; the
  // device chooses, and any replacement still uses the existing CAS writer.
  async recoverOriginal(store,b,t,input){
   if(!originalRecovery||typeof store.learnerOfflineOriginalRecover!=='function')return result('denied');
   if(!exact(input,['ticket','proof','command'])||input.command?.op!=='load'||!validOriginalCommand(input.command))return result('invalid');
   const q=input.command,checked=await originalScope(store,b,t,input);
   if(checked.state!=='ok')return checked;
   const reply=await store.learnerOfflineOriginalRecover(b,t,q);
   if(reply===null)return result('denied');
   if(!validOriginalLoad(reply)||reply.record&&(JSON.stringify(reply.record.scope)!==JSON.stringify(q.scope)||
    Object.keys(q.target).some(k=>reply.record.target[k]!==q.target[k])))return result('unavailable');
   return {state:'ok',value:reply};
  },
  // Old signed tickets authenticate provenance only. They cannot authorize a
  // download, open a page, or establish the time an offline action occurred.
  // Current same-owner authorization is independently required for every write.
  async syncOriginal(store,b,t,input){
   if(!originalSync||typeof store.learnerOfflineOriginalSync!=='function')return result('denied');
   if(!exact(input,['ticket','proof','command'])||!['save','quiz'].includes(input.command?.op)||!validOriginalCommand(input.command))return result('invalid');
   const q=input.command,checked=await originalScope(store,b,t,input);
   if(checked.state!=='ok')return checked;
   // The signed SQL wrapper repeats current expiry/scope checks under the
   // incumbent member lock, in the same transaction as the existing ledger.
   // No client grade, timestamp, rebasing, or automatic retry is accepted.
   const reply=await store.learnerOfflineOriginalSync(b,t,q);
   if(reply===null)return result('denied');
   if(q.op==='save'&&exact(reply,['status','revision'])&&reply.status==='conflict'&&Number.isSafeInteger(reply.revision)&&reply.revision>=0&&reply.revision<=2147483647)
    return {state:'conflict',revision:reply.revision};
   if(!exact(reply,['status','record'])||!['saved','duplicate'].includes(reply.status)||!originalReceiptMatchesCommand(reply.record,q))return result('unavailable');
   return {state:'ok',value:reply};
  },
  async syncSupplemental(store,b,t,input){
   if(!supplementalSync||typeof store.learnerOfflineSupplementalSync!=='function')return result('denied');
   if(!exact(input,['ticket','proof','command'])||!validSupplementalCommand(input.command))return result('invalid');
   const q=input.command,e=q.event,l=lease(input.ticket);
   if(!l)return result('denied');
   const item=proof(input.proof,l),clock=now();
   if(!item||item.key!=='lesson/'+e.section+'/'+e.lesson||!time(clock)||clock<l.issuedAt||
    !(l.mask&(1<<(e.section-1)))||q.scope.learnerId!==l.owner||q.scope.packageId!==l.packageId||q.scope.packageVersion!==l.packageVersion)return result('denied');
   const s=await store.learnerOfflineInventory(b,t);
   if(s===null)return result('denied');
   if(!validOfflineInventory(s))return result('unavailable');
   if(!time(now())||now()>=s.approvalExpiresAt||s.owner!==l.owner||s.package.id!==l.packageId||s.package.version!==l.packageVersion||
    !(s.mask&(1<<(e.section-1))))return result('denied');
   const packet=buildPacket(lessonSnapshot(s),e.section,e.lesson);
   if(!packet||packet.entry.pageRevision!==e.pageRevision||packet.entry.bytes!==item.bytes||packet.entry.sha256!==item.sha256)return result('conflict');
   if(!supplementalAllowed(q,s.records))return result('invalid');
   const receipt=await store.learnerOfflineSupplementalSync(b,t,q);
   if(receipt===null)return result('denied');
   if(!supplementalReceiptMatches(receipt,q))return result('unavailable');
   return {state:'ok',value:receipt};
  },
  async download(store,b,t,command){
   if(!exact(command,['ticket','proof']))return result('invalid');
   const l=lease(command.ticket);if(!l)return result('denied');
   const q=proof(command.proof,l);if(!q)return result('denied');
   const clock=now();if(!time(clock)||clock<l.issuedAt||clock>=l.expiresAt)return result('denied');
   const target=parseKey(q.key),initial=await current(store,b,t,l);
   if(initial.state!=='ok')return result(initial.state);
   const s=initial.snapshot;
   let bytes,entry=null;
   if(target.type==='lesson'){
    if(!(s.mask&(1<<(target.section-1))))return result('denied');
    const p=buildPacket(lessonSnapshot(s),target.section,target.lesson);
    if(!p||p.entry.bytes!==q.bytes||p.entry.sha256!==q.sha256)return result('conflict');
    bytes=p.bytes;
   }else{
    entry=offlineInventoryMaterial(s,q.key);
    if(!entry||entry.bytes!==q.bytes||entry.sha256!==q.sha256)return result('conflict');
    const value=target.type==='workbook'?await store.learnerWorkbook(b,t,{op:'file',id:target.id,version:target.version,kind:target.kind}):
     await store.learnerLessonImage(b,t,{op:'file',id:target.id});
    if(value===null)return result('denied');
    bytes=materialBytes(value,entry);
    if(!bytes)return result('conflict');
    try{
     const checked=await inspectAttachment(bytes,entry.filename);
     if(checked.mime!==entry.mime||checked.bytes!==entry.bytes||checked.sha256!==entry.sha256)return result('conflict');
    }catch{return result('conflict');}
   }
   // Existing file operations recheck current authorization in the read
   // transaction. Re-read inventory after bytes to detect intervening changes.
   const fresh=await current(store,b,t,l);if(fresh.state!=='ok')return result(fresh.state);
   if(entry&&!verifyOfflineInventoryMaterial({...l,schema:'cp-excel-offline-inventory-plan/1',materials:[entry]},fresh.snapshot,q.key,bytes,now()))
    return result('conflict');
   if(!matchesOfflineInventoryScope(l,fresh.snapshot,now())||bytes.length!==q.bytes||sha(bytes)!==q.sha256)return result('conflict');
   return {state:'ok',bytes};
  }
 });
}
