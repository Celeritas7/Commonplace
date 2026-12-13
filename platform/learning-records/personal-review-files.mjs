// R4-2A: explicit local review installation and file-recovery helpers.
// No login gate, service worker, legacy localStorage migration, or hosted
// endpoint. The loopback review host is the only caller in this increment.
import { validateScope, scopeKey } from "./record-contracts.mjs";
import {chooseRecoverySets as choosePersonalRecoverySets} from "./personal-backup-files.mjs";
export {manifestFilename,partFilename} from "./personal-backup-files.mjs";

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
export async function chooseRecoverySets(files){
  requireLoopbackReview();
  return choosePersonalRecoverySets(files);
}
export async function chooseRecoveryFiles(files){
  const selected=await chooseRecoverySets(files);
  if(selected.sets.length!==1)fail("Choose exactly one bounded learning-record manifest.");
  return selected.sets[0];
}
export function assertSameReviewScope(actual,expected){
  if(scopeKey(actual)!==scopeKey(expected)||actual.kind!=="personal")fail("Personal review scope changed.");
  return true;
}
