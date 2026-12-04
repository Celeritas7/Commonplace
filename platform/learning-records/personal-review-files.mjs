// R4-2A: explicit local review installation and file-recovery helpers.
// No login gate, service worker, legacy localStorage migration, or hosted
// endpoint. The loopback review host is the only caller in this increment.
import { validateScope, scopeKey } from "./record-contracts.mjs";
import { parseBackupManifest, MANIFEST_BYTES, PART_BYTES } from "./backup-format.mjs";

const fail=m=>{throw Error(m);};
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export const REVIEW_IDENTITY_DB="commonplace-excel-r4-personal-review-installation";
export function requireLoopbackReview(locationValue=globalThis.location){
  if(!locationValue||locationValue.protocol!=="http:"||
      !["127.0.0.1","localhost","[::1]"].includes(locationValue.hostname))
    fail("This development review is available on a local loopback origin only.");
}
export async function openReviewInstallation(){
  requireLoopbackReview();
  const db=await new Promise((resolve,reject)=>{
    const r=indexedDB.open(REVIEW_IDENTITY_DB,1);
    r.onupgradeneeded=()=>r.result.createObjectStore("installation",{keyPath:"key"});
    r.onerror=()=>reject(r.error);
    let blocked=false;
    r.onblocked=()=>{blocked=true;reject(Error("Review installation storage is blocked."));};
    r.onsuccess=()=>{if(blocked)r.result.close();else resolve(r.result);};
  });
  try{
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction("installation","readwrite"),store=tx.objectStore("installation");
      let scope,error;
      const request=store.get("personal-review-v1");
      request.onsuccess=()=>{
        try{
          const row=request.result;
          if(row){
            if(row.key!=="personal-review-v1"||typeof row.installation_id!=="string"||!UUID.test(row.installation_id))
              fail("Review installation identity is invalid; original data retained.");
            scope=validateScope({kind:"personal",installation_id:row.installation_id});
          }else{
            scope=validateScope({kind:"personal",installation_id:crypto.randomUUID()});
            store.add({key:"personal-review-v1",installation_id:scope.installation_id});
          }
        }catch(e){error=e;tx.abort();}
      };
      tx.oncomplete=()=>resolve(scope);
      tx.onabort=()=>reject(error||tx.error||Error("Review installation transaction failed."));
    });
  }finally{db.close();}
}
function filename(id,suffix){
  if(typeof id!=="string"||!UUID.test(id))fail("Invalid backup set identity.");
  return "excel-learning-"+id+suffix+".json";
}
export const manifestFilename=id=>filename(id,".manifest");
export function partFilename(id,index){
  if(!Number.isSafeInteger(index)||index<0)fail("Invalid backup part index.");
  return filename(id,".part-"+index);
}
export async function chooseRecoveryFiles(files){
  requireLoopbackReview();
  const list=Array.from(files);
  if(!list.length||list.length>1025)fail("Choose one manifest and its original part files.");
  const byName=new Map();
  for(const file of list){
    if(typeof file.name!=="string"||!Number.isSafeInteger(file.size)||file.size<0||byName.has(file.name))
      fail("Duplicate or invalid recovery filename.");
    byName.set(file.name,file);
  }
  const manifests=list.filter(f=>f.name.endsWith(".manifest.json"));
  if(manifests.length!==1||manifests[0].size>MANIFEST_BYTES)fail("Choose exactly one bounded learning-record manifest.");
  const manifestText=await manifests[0].text();
  // This is an explicitly selected original source claim, not authority.
  // Central backups are never eligible in this local review route.
  const declared=JSON.parse(manifestText);
  const scope=validateScope(declared.scope);
  if(scope.kind!=="personal")fail("Only explicitly chosen personal-device backups are supported here.");
  const manifest=parseBackupManifest(manifestText,scope);
  if(manifests[0].name!==manifestFilename(manifest.export_set_id))fail("Manifest filename does not match its set.");
  const expected=new Map(manifest.parts.map(p=>[partFilename(manifest.export_set_id,p.index),p]));
  for(const file of list){
    if(file===manifests[0])continue;
    if(!expected.has(file.name)||file.size>PART_BYTES)fail("Unrecognized or oversized backup part file.");
  }
  return Object.freeze({scope,manifest,manifestText,selectedParts:list.length-1,
    readPart:async descriptor=>{
      const file=byName.get(partFilename(manifest.export_set_id,descriptor.index));
      return file?file.text():null;
    }});
}
export function assertSameReviewScope(actual,expected){
  if(scopeKey(actual)!==scopeKey(expected)||actual.kind!=="personal")fail("Personal review scope changed.");
  return true;
}
