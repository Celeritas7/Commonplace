// Offline-only, private input. No connection or credentials accepted.
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {validatePairEvidenceInput} from './render-rm-a3c-pair-evidence.mjs';
export const inventoryQuery=await readFile(new URL('./rm-a3d-owner-inventory-query.sql',import.meta.url),'utf8');
const marker='$1::jsonb';
export function validateInventoryInput(input){
 if(!input||Object.getPrototypeOf(input)!==Object.prototype)throw Error('Inventory input must be an object');
 const {expected_count,...pair}=input;
 if(!Number.isInteger(expected_count)||expected_count<1||expected_count>200)throw Error('Expected count must be 1–200');
 return {...validatePairEvidenceInput(pair),expected_count};
}
export function renderOwnerInventory(input){
 const value=validateInventoryInput(input);
 if(inventoryQuery.split(marker).length!==2)throw Error('Inventory query parameter drift');
 const literal="'"+JSON.stringify(value).replaceAll("'","''")+"'";
 return "begin isolation level repeatable read read only;\nset local search_path=pg_catalog,public;\nset local statement_timeout='30s';\nset local lock_timeout='2s';\nset local timezone='UTC';\nset local datestyle='ISO,YMD';\nset local standard_conforming_strings=on;\n"+inventoryQuery.replace(marker,()=>literal+'::jsonb')+"\nrollback;\n";
}
const statuses=new Set(['HOLD_REVIEW_ONLY','HOLD_INVALID_INPUT_OWNER_OR_CONTEXT','HOLD_ORIGINAL_ANCHOR_DRIFT','HOLD_ROUTE_LIMIT','HOLD_INVENTORY_DRIFT_OR_LIMIT','HOLD_DEPENDENCY_OR_ADDRESS_LIMIT']);
export function parseOwnerInventoryOutput(raw){
 if(Buffer.byteLength(String(raw))>8*1024*1024)throw Error('Report exceeds private review limit');
 const lines=String(raw).trim().split(/\r?\n/).filter(x=>x.trim()&&!/^(BEGIN|SET|ROLLBACK)$/.test(x.trim()));
 if(lines.length!==1)throw Error('Expected exactly one inventory result');
 const report=JSON.parse(lines[0]);
 if(report?.protocol!=='rm.a3d.owner.inventory.v1'||!statuses.has(report.status))throw Error('Unrecognized inventory result');
 if(report.status==='HOLD_REVIEW_ONLY'){
  if(report.transaction?.read_only!=='on'||!['repeatable read','serializable'].includes(report.transaction?.isolation)||report.original_anchor?.verified!==true||
   !Number.isInteger(report.candidate_count)||report.candidate_count<1||report.candidate_count>200||
   !Array.isArray(report.candidates)||report.candidates.length!==report.candidate_count||
   new Set(report.candidates.map(x=>x.id)).size!==report.candidate_count||
   report.candidates.some(x=>typeof x.classification!=='string'||!x.dependencies||!Array.isArray(x.sources)))throw Error('Incomplete inventory report');
  const counts=Object.create(null);
  for(const row of report.candidates)counts[row.classification]=(counts[row.classification]??0)+1;
  if(!report.classifications||JSON.stringify(Object.entries(counts).sort())!==JSON.stringify(Object.entries(report.classifications).sort()))throw Error('Inventory classification counts disagree');
 }else if(Object.hasOwn(report,'candidates'))throw Error('Refused report must not return candidate rows');
 return report;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  const chunks=[];let bytes=0;
  for await(const chunk of process.stdin){bytes+=chunk.length;if(bytes>16384)throw Error('Input exceeds review limit');chunks.push(chunk)}
  process.stdout.write(renderOwnerInventory(JSON.parse(Buffer.concat(chunks).toString('utf8'))));
 }catch(e){console.error('RM-A3D input refused: '+e.message);process.exitCode=1}
}
