// Restricted learner-only offline packet builder. Never serves or changes
// existing owner packs. Private bytes are fetched with current authorization.
import {createHash,createPrivateKey,createPublicKey,sign,verify,randomUUID} from 'node:crypto';
import {pages,scopePath} from './ea-5r2-section-runtime.mjs';
import {validPackageAccess,projectAssignedAsset} from './ea-5r6b-packages.mjs';
import {projectContentAsset,validContentRecord} from './ea-5r6d-content.mjs';
import {performanceSectionRevision,validPerformanceRecord,performanceReceipt} from './ea-5r6e-performance.mjs';
import {makeOfflinePublicAssets} from './ea-5r6f-offline-browser.mjs';
export const OFFLINE_MAX_HOURS=168,OFFLINE_MAX_BYTES=24*1024*1024,OFFLINE_ITEM_BYTES=2*1024*1024;
const sha=b=>createHash('sha256').update(b).digest('hex');
const csp=s=>"'sha256-"+createHash('sha256').update(s,'utf8').digest('base64')+"'";
const id=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(s);
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const exact=(x,k)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
const pos=x=>Number.isInteger(x)&&x>0&&x<=2147483647;
const stableContext='0'.repeat(64);
export function validOfflineSnapshot(s){
 return exact(s,['owner','mask','package','records'])&&id(s.owner)&&validPackageAccess({mask:s.mask,package:s.package})&&
  Array.isArray(s.records)&&s.records.length<=120&&new Set(s.records.map(r=>r?.id)).size===s.records.length&&
  s.records.every(r=>validContentRecord(r,{learner:true})&&(s.mask&(1<<(r.section-1)))!==0&&(!r.packageId||r.packageId===s.package.id&&r.packageVersion===s.package.version));
}
const allowed=(s,n,file)=>validOfflineSnapshot(s)&&Number.isInteger(n)&&n>=1&&n<=7&&Boolean(s.mask&(1<<(n-1)))&&pages[n-1].includes(file);
export function buildOfflineLesson(scoped,snapshot,n,file){
 if(!allowed(snapshot,n,file))return null;
 const access={mask:snapshot.mask,package:snapshot.package},path=scopePath(n,file),base=scoped.get(path,snapshot.mask,stableContext);
 if(!base)throw Error('Missing reviewed lesson');
 const records=snapshot.records.filter(v=>v.section===n&&(!v.lesson||v.lesson===file));
 let body=projectContentAsset(path,projectAssignedAsset(path,base,access),records,access).body;
 body=String(body).replace(' data-ea-locked','').replace(/<meta name="cp-ea-context" content="[a-f0-9]{64}">/g,'')
  .replace(/<aside id="ea-gate-status"[\s\S]*?<\/aside>/,'').replace(/<nav id="ea-account"[\s\S]*?<\/nav>/,'');
 // Resolve only exact sealed resources in the current section. All network
 // navigation is removed; fragments still operate the original lesson tabs.
 const local=ref=>{
  const name=ref.startsWith('/excel/section-'+n+'/')?ref.slice(('/excel/section-'+n+'/').length):ref;
  if(!/^[A-Za-z0-9_.-]+\.(?:js|css)$/.test(name)||name.startsWith('.'))throw Error('Unreviewed offline resource');
  const target=scopePath(n,name),a=scoped.get(target,snapshot.mask,stableContext);
  if(!a)throw Error('Missing offline resource');
  return {name,code:Buffer.from(projectAssignedAsset(target,a,access).body).toString('utf8').replace(/\r\n?/g,'\n')};
 };
 body=body.replace(/(<a\b[^>]*?)\bhref="([^"]+)"/gi,(tag,before,href)=>href.startsWith('#')?tag:before+'aria-disabled="true" title="Use saved study navigation outside this lesson"');
 body=body.replaceAll('Practice stays in this open lesson','Practice stays in this open saved lesson').replaceAll('Saved on this device</span>','Practice stays in this open saved lesson</span>');
 body=body.replace(/<link\b[^>]*>/gi,tag=>{
  const ref=/\bhref="([^"]+)"/i.exec(tag);
  if(!ref||!/rel="stylesheet"/i.test(tag))throw Error('Unreviewed offline stylesheet');
  if(ref[1].endsWith('/_access.css'))return '';
  const {code}=local(ref[1]);if(/<\/style/i.test(code))throw Error('Unexpected style closing tag');
  return '<style>'+code+'</style>';
 });
 body=body.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi,(tag,attrs)=>{
  const src=/\bsrc="([^"]+)"/i.exec(attrs);
  if(!src)return tag;
  if(src[1].endsWith('/_access.js'))return '';
  if(/\b(?:async|defer|type)\s*(?:=|\b)/i.test(attrs.replace(src[0],'')))throw Error('Unreviewed script timing');
  const {code}=local(src[1]);
  if(/<\/script/i.test(code))throw Error('Unexpected script closing tag');
  return '<script>'+code+'</script>';
 });
 if(/<script\b[^>]*\bsrc=|<link\b|<base\b|<iframe\b|<object\b|<embed\b/i.test(body))throw Error('Unexpected offline dependency');
 const hashes=[...body.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(x=>csp(x[1]));
 const packet={schema:1,section:n,lesson:file,pageRevision:performanceSectionRevision(scoped,n),html:body,hashes:[...new Set(hashes)],records};
 const bytes=Buffer.from(JSON.stringify(packet),'utf8');
 if(bytes.length>OFFLINE_ITEM_BYTES)throw Error('Offline lesson exceeds candidate limit');
 return {bytes,entry:{section:n,lesson:file,pageRevision:packet.pageRevision,bytes:bytes.length,sha256:sha(bytes)}};
}
export function createRestrictedOffline({mode,origin,privateJwk,hours,scoped,now=Date.now}={}){
 if(!['review-only','hosted-candidate'].includes(mode)||typeof origin!=='string'||new URL(origin).origin!==origin||!origin.startsWith('https://')||
  !Number.isInteger(hours)||hours<1||hours>OFFLINE_MAX_HOURS||!scoped?.inventory||privateJwk?.kty!=='EC'||privateJwk?.crv!=='P-256'||typeof privateJwk.d!=='string')
  throw Error('Explicit offline policy and separate signing key required');
 if(mode==='review-only'&&!origin.endsWith('.example.invalid')||mode==='hosted-candidate'&&(!origin.endsWith('.vercel.app')||origin==='https://commonplace-gamma.vercel.app'))throw Error('Offline origin refused');
 const privateKey=createPrivateKey({key:privateJwk,format:'jwk'}),publicKey=createPublicKey(privateKey),jwk=publicKey.export({format:'jwk'});
 const signToken=payload=>{const text=JSON.stringify(payload);return {payload:text,signature:sign('sha256',Buffer.from(text),{key:privateKey,dsaEncoding:'ieee-p1363'}).toString('base64url')};};
 const verifyTicket=token=>{
  try{
   if(!exact(token,['payload','signature'])||typeof token.payload!=='string'||Buffer.byteLength(token.payload)>1024||! /^[A-Za-z0-9_-]{86}$/.test(token.signature)||
    !verify('sha256',Buffer.from(token.payload),{key:publicKey,dsaEncoding:'ieee-p1363'},Buffer.from(token.signature,'base64url')))return null;
   const q=JSON.parse(token.payload);
   if(!exact(q,['schema','origin','leaseId','owner','packageId','packageVersion','mask','issuedAt','expiresAt'])||q.schema!=='cp-excel-offline-ticket/1'||q.origin!==origin||
    !id(q.leaseId)||!id(q.owner)||!id(q.packageId)||!pos(q.packageVersion)||!Number.isInteger(q.mask)||q.mask<1||q.mask>127||
    !Number.isSafeInteger(q.issuedAt)||!Number.isSafeInteger(q.expiresAt)||q.expiresAt<=q.issuedAt||q.expiresAt-q.issuedAt>OFFLINE_MAX_HOURS*3600000||q.issuedAt>now()+60000)return null;
   // Expired tickets never authorize reading or downloading. For pending
   // work, they may bind identity when the SAME account reconnects; current
   // material/package/section authorization is still mandatory in the DB.
   return q;
  }catch{return null;}
 };
 const publicAssets=makeOfflinePublicAssets(jwk,origin);
 const manifest=snapshot=>{
  if(!validOfflineSnapshot(snapshot))throw Error('Invalid offline snapshot');
  const items=[];
  for(let n=1;n<=7;n++)if(snapshot.mask&(1<<(n-1)))for(const file of pages[n-1])items.push(buildOfflineLesson(scoped,snapshot,n,file).entry);
  const bytes=items.reduce((sum,e)=>sum+e.bytes,0);
  if(!items.length||bytes>OFFLINE_MAX_BYTES)throw Error('Offline pack exceeds candidate limit');
  const issuedAt=now(),ticket=signToken({schema:'cp-excel-offline-ticket/1',origin,leaseId:randomUUID(),owner:snapshot.owner,packageId:snapshot.package.id,packageVersion:snapshot.package.version,mask:snapshot.mask,issuedAt,expiresAt:issuedAt+hours*3600000});
  return signToken({schema:'cp-excel-offline-manifest/1',ticket,packageTitle:snapshot.package.title,items,totalBytes:bytes});
 };
 return Object.freeze({
  publicAsset:path=>publicAssets.get(path)??null,
  manifest,
  lesson:(snapshot,n,file)=>buildOfflineLesson(scoped,snapshot,n,file),
  async sync(store,b,t,d){
   if(!exact(d,['ticket','event'])||!validPerformanceRecord(d.event))return {state:'invalid'};
   const ticket=verifyTicket(d.ticket),q=d.event;
   if(!ticket||!(ticket.mask&(1<<(q.section-1))))return {state:'denied'};
   if(q.pageRevision!==performanceSectionRevision(scoped,q.section))return {state:'conflict'};
   const result=await store.learnerOfflineSync(b,t,ticket.owner,ticket.packageId,ticket.packageVersion,q);
   if(result===null)return {state:'denied'};
   if(!performanceReceipt(result)||result.eventId!==q.eventId||result.packageId!==ticket.packageId||result.packageVersion!==ticket.packageVersion)throw Error('Offline receipt mismatch');
   return {state:'ok',value:result};
  }
 });
}
export function addOfflineLauncher(asset){
 const body=String(asset.body);
 if(!/<main\b[^>]*>/i.test(body))throw Error('Unreviewed launcher');
 return {...asset,body:body.replace(/<main\b[^>]*>/i,m=>m+'<section class="ea-assigned-package"><strong>Study offline</strong><p>Download your assigned Excel lessons for disconnected study.</p><a href="/saved-study/">Study offline / Resume download</a></section>')};
}
