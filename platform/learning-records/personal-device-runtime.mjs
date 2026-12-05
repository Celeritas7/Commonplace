// Device-local identity for the standalone persistent-study package. This is
// separate from the synthetic review installation and from central accounts.
// A lost/corrupt identity is never repaired by adopting another journal.
import {validateScope,scopeKey} from "./record-contracts.mjs";

export const PERSONAL_IDENTITY_DB="commonplace-excel-personal-study-installation";
export const PERSONAL_IDENTITY_KEY="excel-personal-device-v1";
export const PERSONAL_INSTALLATION_TIMEOUT=10000;
export const PERSONAL_APP_PATH="/Office_work/Excel_study/";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const fail=m=>{throw Error(m);};

export function requirePersonalStudy(locationValue=globalThis.location){
  if(!locationValue||!(locationValue.protocol==="https:"||locationValue.protocol==="http:"&&
      ["localhost","127.0.0.1","[::1]"].includes(locationValue.hostname)))
    fail("Personal study needs a secure website or a local development server.");
  if(typeof locationValue.pathname!=="string"||!locationValue.pathname.startsWith(PERSONAL_APP_PATH))
    fail("Personal study is available only in the generated Excel Study package.");
}

export function personalInstallationScope(row){
  if(!row||Object.getPrototypeOf(row)!==Object.prototype||Object.keys(row).length!==3||
      row.key!==PERSONAL_IDENTITY_KEY||row.schemaVersion!==1||
      typeof row.installation_id!=="string"||!UUID.test(row.installation_id))
    fail("Device installation identity is invalid. Existing records were retained; use your backup to recover separately.");
  return validateScope({kind:"personal",installation_id:row.installation_id});
}

export async function openPersonalInstallation({locationValue=globalThis.location,
  indexedDBFactory=globalThis.indexedDB,createUUID=()=>globalThis.crypto.randomUUID()}={}){
  requirePersonalStudy(locationValue);
  if(!indexedDBFactory||typeof indexedDBFactory.open!=="function")fail("Device storage is unavailable.");
  const db=await new Promise((resolve,reject)=>{
    const request=indexedDBFactory.open(PERSONAL_IDENTITY_DB,1);
    let blocked=false;
    const timer=setTimeout(()=>{blocked=true;reject(Error("Device installation storage did not respond. Retry opening the study page."));},PERSONAL_INSTALLATION_TIMEOUT);
    request.onupgradeneeded=()=>{
      if(blocked){request.transaction.abort();return;}
      request.result.createObjectStore("installation",{keyPath:"key"});
    };
    request.onerror=()=>{clearTimeout(timer);reject(request.error);};
    request.onblocked=()=>{clearTimeout(timer);blocked=true;reject(Error("Device installation storage is blocked. Close older study tabs and retry."));};
    request.onsuccess=()=>{
      clearTimeout(timer);
      if(blocked){request.result.close();return;}
      request.result.onversionchange=()=>request.result.close();
      resolve(request.result);
    };
  });
  try{
    // The read and first write share one transaction. Concurrent first tabs
    // therefore select the same identity instead of creating split journals.
    return await new Promise((resolve,reject)=>{
      const transaction=db.transaction("installation","readwrite"),store=transaction.objectStore("installation");
      let scope,error;
      const timer=setTimeout(()=>{
        error=Error("Device installation storage did not respond. Existing records were retained; retry opening the study page.");
        try{transaction.abort();}catch{}
        reject(error);
      },PERSONAL_INSTALLATION_TIMEOUT);
      const request=store.get(PERSONAL_IDENTITY_KEY);
      request.onsuccess=()=>{
        if(error)return;
        try{
          if(request.result!==undefined)scope=personalInstallationScope(request.result);
          else{
            const row={key:PERSONAL_IDENTITY_KEY,schemaVersion:1,installation_id:createUUID()};
            scope=personalInstallationScope(row);store.add(row);
          }
        }catch(e){error=e;transaction.abort();}
      };
      transaction.oncomplete=()=>{clearTimeout(timer);resolve(scope);};
      transaction.onabort=()=>{clearTimeout(timer);reject(error||transaction.error||Error("Device installation transaction failed."));};
    });
  }finally{db.close();}
}

export function assertSamePersonalScope(actual,expected){
  if(actual.kind!=="personal"||expected.kind!=="personal"||scopeKey(actual)!==scopeKey(expected))
    fail("Device installation changed. Reopen the study page.");
  return true;
}

export const personalStudyRuntime=Object.freeze({
  check:requirePersonalStudy,
  openInstallation:openPersonalInstallation,
  assertScope:assertSamePersonalScope,
  title:"Your study record",
  intro:"Your progress stays in this browser on this device. Submit tasks and quizzes to record results, and save your worksheet before closing. Use backup files to keep another copy.",
  opening:"Opening your study record…",
  ready:"Study records ready on this device.",
  closed:"Study page closed. Reopen the lesson.",
  unavailable:"Device study records unavailable. Existing records were retained.",
  backupLabel:"Progress, backup and recovery",
  backupHref:"personal-study.html",
  otherPage:"Open that study page before resuming."
});
