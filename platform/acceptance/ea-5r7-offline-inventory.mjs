// Step 4 review-only material planning. Trusted server inventory is returned
// by the bound signed SQL operation. No browser JSON is authorization.
// The signed v2 review runtime binds this entire plan; do not expose this
// module or treat an unsigned plan as offline permission.
import {createHash} from 'node:crypto';
import {pages} from './ea-5r2-section-runtime.mjs';
import {validOfflineSnapshot,OFFLINE_MAX_HOURS,OFFLINE_MAX_BYTES,OFFLINE_ITEM_BYTES} from './ea-5r6f-offline.mjs';
import {validLessonImage} from './ea-5r7-image-runtime.mjs';
import {validLessonTarget} from './ea-5r6d-content.mjs';
const exact=(x,keys)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const id=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const pos=x=>Number.isSafeInteger(x)&&x>0&&x<=2147483647;
const time=x=>Number.isSafeInteger(x)&&x>0&&x<=253402300799999;
const sha=x=>createHash('sha256').update(x).digest('hex');
const order=(a,b)=>a<b?-1:a>b?1:0;
const stable=v=>v===null||typeof v!=='object'?JSON.stringify(v):Array.isArray(v)?'['+v.map(stable).join(',')+']':'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+stable(v[k])).join(',')+'}';
const allowed=(s,n)=>Number.isInteger(n)&&n>=1&&n<=7&&!!(s.mask&(1<<(n-1)));
const mime='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const text=(x,max)=>typeof x==='string'&&x.length<=max&&!/[\x00-\x09\x0b-\x1f\x7f]/.test(x);
const workbookFile=f=>exact(f,['filename','mime','bytes','sha256'])&&typeof f.filename==='string'&&/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,119}\.xlsx$/.test(f.filename)&&f.mime===mime&&pos(f.bytes)&&f.bytes<=OFFLINE_ITEM_BYTES&&hex(f.sha256);
function validWorkbook(w,s){
 return exact(w,['id','version','title','description','instructions','section','lesson','packageId','packageVersion','status','files'])&&
  id(w.id)&&pos(w.version)&&text(w.title,100)&&w.title.trim()===w.title&&!!w.title&&text(w.description,300)&&text(w.instructions,1000)&&
  allowed(s,w.section)&&validLessonTarget(w.section,w.lesson)&&w.packageId===s.package.id&&w.packageVersion===s.package.version&&
  w.status==='published'&&w.files!==null&&typeof w.files==='object'&&!Array.isArray(w.files)&&
  Object.hasOwn(w.files,'practice')&&Object.keys(w.files).every(k=>['practice','solution'].includes(k)&&workbookFile(w.files[k]));
}
export function validOfflineInventory(s){
 if(!exact(s,['owner','mask','package','records','approvalExpiresAt','workbooks','images'])||!time(s.approvalExpiresAt)||
  !validOfflineSnapshot({owner:s.owner,mask:s.mask,package:s.package,records:s.records}))return false;
 return Array.isArray(s.workbooks)&&s.workbooks.length<=100&&s.workbooks.every(w=>validWorkbook(w,s))&&new Set(s.workbooks.map(w=>w.id)).size===s.workbooks.length&&
  Array.isArray(s.images)&&s.images.length<=100&&s.images.every(i=>validLessonImage(i)&&!i.retired&&s.records.some(c=>c.id===i.contentId&&c.version===i.version))&&
  new Set(s.images.map(i=>i.id)).size===s.images.length&&s.records.every(c=>s.images.filter(i=>i.contentId===c.id&&i.version===c.version).length<=6);
}
function materialEntries(s){
 const rows=[];
 for(const w of s.workbooks)for(const kind of Object.keys(w.files).sort())rows.push({
  key:'workbook/'+w.id+'/'+w.version+'/'+kind,type:'workbook',id:w.id,version:w.version,kind,section:w.section,lesson:w.lesson,title:w.title,...w.files[kind]});
 for(const i of s.images){
  const c=s.records.find(c=>c.id===i.contentId&&c.version===i.version);
  rows.push({key:'image/'+i.id,type:'image',id:i.id,contentId:i.contentId,version:i.version,revision:c.revision,section:c.section,lesson:c.lesson,
   filename:i.filename,mime:i.mime,bytes:i.bytes,sha256:i.sha256,alt:i.alt,caption:i.caption});
 }
 return rows.sort((a,b)=>order(a.key,b.key));
}
function fingerprint(s){
 const sort=(xs,key)=>[...xs].sort((a,b)=>order(key(a),key(b)));
 return sha(stable({...s,records:sort(s.records,x=>x.id),workbooks:sort(s.workbooks,x=>x.id),images:sort(s.images,x=>x.id)}));
}
export function buildOfflineInventoryPlan(s,lessons,{issuedAt,hours}={}){
 if(!validOfflineInventory(s)||!time(issuedAt)||!Number.isInteger(hours)||hours<1||hours>OFFLINE_MAX_HOURS||
  s.approvalExpiresAt<=issuedAt)throw Error('Current approved offline inventory and policy required');
 const required=pages.flatMap((files,i)=>allowed(s,i+1)?files.map(lesson=>(i+1)+'/'+lesson):[]);
 if(!Array.isArray(lessons)||lessons.length!==required.length||!lessons.every(e=>exact(e,['section','lesson','pageRevision','bytes','sha256'])&&allowed(s,e.section)&&
  pages[e.section-1].includes(e.lesson)&&hex(e.pageRevision)&&hex(e.sha256)&&pos(e.bytes)&&e.bytes<=OFFLINE_ITEM_BYTES)||
  new Set(lessons.map(e=>e.section+'/'+e.lesson)).size!==required.length||!required.every(k=>lessons.some(e=>e.section+'/'+e.lesson===k))||
  pages.some((_,i)=>new Set(lessons.filter(e=>e.section===i+1).map(e=>e.pageRevision)).size>1))throw Error('Exact authorized lesson packet inventory required');
 const material=materialEntries(s),totalBytes=[...lessons,...material].reduce((n,e)=>n+e.bytes,0);
 if(totalBytes>OFFLINE_MAX_BYTES)throw Error('Offline pack exceeds candidate limit; no previous work removed');
 return structuredClone({schema:'cp-excel-offline-inventory-plan/1',owner:s.owner,packageId:s.package.id,packageVersion:s.package.version,mask:s.mask,
  issuedAt,expiresAt:Math.min(s.approvalExpiresAt,issuedAt+hours*3600000),inventorySha256:fingerprint(s),
  lessons:[...lessons].sort((a,b)=>a.section-b.section||order(a.lesson,b.lesson)),materials:material,totalBytes});
}
// Verify a complete immutable file against the planned entry AND a fresh,
// independently authorized inventory. A changed scope, expiry, version or
// released material is a conflict. No storage mutation or fallback here.
export function matchesOfflineInventoryScope(scope,s,now){
 return !!scope&&validOfflineInventory(s)&&time(now)&&time(scope.issuedAt)&&time(scope.expiresAt)&&
  now>=scope.issuedAt&&now<scope.expiresAt&&now<s.approvalExpiresAt&&scope.expiresAt<=s.approvalExpiresAt&&
  scope.owner===s.owner&&scope.packageId===s.package.id&&scope.packageVersion===s.package.version&&scope.mask===s.mask&&
  scope.inventorySha256===fingerprint(s);
}
export function offlineInventoryMaterial(s,key){
 return validOfflineInventory(s)?materialEntries(s).find(e=>e.key===key)??null:null;
}
export function verifyOfflineInventoryMaterial(plan,s,key,bytes,now){
 if(plan?.schema!=='cp-excel-offline-inventory-plan/1'||!matchesOfflineInventoryScope(plan,s,now)||
  !Array.isArray(plan.materials)||!Buffer.isBuffer(bytes))return false;
 const entry=materialEntries(s).find(e=>e.key===key),saved=plan.materials.find(e=>e.key===key);
 return !!entry&&!!saved&&stable(entry)===stable(saved)&&bytes.length===entry.bytes&&sha(bytes)===entry.sha256;
}
