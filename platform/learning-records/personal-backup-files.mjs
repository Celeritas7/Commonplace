// Personal backup file selection is data-only. Each caller supplies its own
// installation guard; choosing files never adopts records into an active journal.
import {validateScope,scopeKey} from "./record-contracts.mjs";
import {parseBackupManifest,MANIFEST_BYTES,PART_BYTES} from "./backup-format.mjs";
import {MAX_RECOVERY_SETS} from "./recovery-validation.mjs";
const fail=m=>{throw Error(m);};
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
function filename(id,suffix){
  if(typeof id!=="string"||!UUID.test(id))fail("Invalid backup set identity.");
  return "excel-learning-"+id+suffix+".json";
}
export const manifestFilename=id=>filename(id,".manifest");
export function partFilename(id,index){
  if(!Number.isSafeInteger(index)||index<0)fail("Invalid backup part index.");
  return filename(id,".part-"+index);
}
// Select all manifests from one capture. Missing parts may already be
// durably staged, but an unknown file or another capture never joins it.
export async function chooseRecoverySets(files){
  const list=Array.from(files);
  if(!list.length||list.length>8192)fail("Choose a bounded set of original manifests and their part files.");
  const byName=new Map();
  for(const file of list){
    if(typeof file.name!=="string"||!Number.isSafeInteger(file.size)||file.size<0||byName.has(file.name))
      fail("Duplicate or invalid recovery filename.");
    byName.set(file.name,file);
  }
  const manifests=list.filter(f=>f.name.endsWith(".manifest.json"));
  if(!manifests.length||manifests.length>MAX_RECOVERY_SETS||
      manifests.some(f=>f.size>MANIFEST_BYTES)||manifests.reduce((n,f)=>n+f.size,0)>16*1024*1024)
    fail("Choose one to "+MAX_RECOVERY_SETS+" bounded learning-record manifests from one capture.");
  let scope,captureId,createdAt;
  const expected=new Map(),sets=[],ids=new Set();
  for(const file of manifests){
    const manifestText=await file.text(),declared=JSON.parse(manifestText),source=validateScope(declared.scope);
    if(source.kind!=="personal")fail("Only explicitly chosen personal-device backups are supported here.");
    const manifest=parseBackupManifest(manifestText,source);
    if(file.name!==manifestFilename(manifest.export_set_id)||ids.has(manifest.export_set_id))
      fail("Manifest filename or export set identity mismatch.");
    ids.add(manifest.export_set_id);
    if(scope===undefined){scope=source;captureId=manifest.capture_id;createdAt=manifest.created_at;}
    if(scopeKey(source)!==scopeKey(scope)||manifest.capture_id!==captureId||manifest.created_at!==createdAt)
      fail("Choose manifests from the same source installation and captured inventory.");
    for(const p of manifest.parts){
      const name=partFilename(manifest.export_set_id,p.index);
      if(expected.has(name))fail("Duplicate backup part identity.");
      expected.set(name,p);
    }
    sets.push(Object.freeze({scope,manifest,manifestText,
      selectedParts:manifest.parts.filter(p=>byName.has(partFilename(manifest.export_set_id,p.index))).length,
      readPart:async descriptor=>{
        const file=byName.get(partFilename(manifest.export_set_id,descriptor.index));
        return file?file.text():null;
      }}));
  }
  for(const file of list){
    if(manifests.includes(file))continue;
    if(!expected.has(file.name)||file.size>PART_BYTES)fail("Unrecognized or oversized backup part file.");
  }
  return Object.freeze({scope,captureId,createdAt,sets:Object.freeze(sets),
    selectedParts:list.length-manifests.length});
}
export async function chooseRecoveryFiles(files){
  const selected=await chooseRecoverySets(files);
  if(selected.sets.length!==1)fail("Choose exactly one bounded learning-record manifest.");
  return selected.sets[0];
}
