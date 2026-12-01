// Pure offline script generation. No DB client, credentials or network.
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
const sql=await readFile(new URL('./rm-a3c-pair-evidence-query.sql',import.meta.url),'utf8');
const marker='$1::jsonb';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const keys=['address','link_id','linked_task_id','other_task_id','owner_id','source_seq'];
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
const hasInvalidText=x=>typeof x==='string'&&(/[\u0000]/.test(x)||!x.isWellFormed());
function safeJson(x,depth=0){
 if(depth>20)throw Error('Address depth exceeds review limit');
 if(typeof x==='string'){if(hasInvalidText(x))throw Error('Invalid address text');return;}
 if(x===null||typeof x==='boolean'||typeof x==='number'&&Number.isFinite(x))return;
 if(Array.isArray(x)){for(const v of x)safeJson(v,depth+1);return;}
 if(object(x)){for(const [k,v] of Object.entries(x)){if(hasInvalidText(k))throw Error('Invalid address key');safeJson(v,depth+1)}return;}
 throw Error('Address must be exact JSON');
}
export function validatePairEvidenceInput(input){
 if(!object(input)||JSON.stringify(Object.keys(input).sort())!==JSON.stringify(keys))throw Error('Supply exactly the reviewed owner, link, two distinct task IDs, source sequence and full address');
 for(const k of ['owner_id','link_id','linked_task_id','other_task_id'])if(typeof input[k]!=='string'||!uuid.test(input[k]))throw Error('Invalid canonical UUID: '+k);
 if(input.linked_task_id===input.other_task_id)throw Error('Task IDs must differ');
 if(!Number.isSafeInteger(input.source_seq)||input.source_seq<1)throw Error('Invalid original source sequence');
 if(!object(input.address))throw Error('Full opaque source address is required');
 for(const k of ['board_id','item_key','sub_id'])if(typeof input.address[k]!=='string'||!input.address[k].trim())throw Error('Missing exact source address field: '+k);
 safeJson(input.address);
 if(Buffer.byteLength(JSON.stringify(input.address))>4096)throw Error('Source address exceeds review limit');
 return JSON.parse(JSON.stringify(input));
}
export const evidenceQuery=sql;
export function renderPairEvidence(input){
 const value=validatePairEvidenceInput(input);
 if(sql.split(marker).length!==2)throw Error('Evidence query parameter drift');
 const literal="'"+JSON.stringify(value).replaceAll("'","''")+"'";
 return "begin isolation level repeatable read read only;\nset local search_path=pg_catalog,public;\nset local statement_timeout='20s';\nset local lock_timeout='2s';\nset local timezone='UTC';\nset local datestyle='ISO,YMD';\nset local standard_conforming_strings=on;\n"+sql.replace(marker,()=>literal+'::jsonb')+"\nrollback;\n";
}
// psql -t -A may include BEGIN/SET/ROLLBACK command tags. Reject any extra
// data, errors or multiple result rows instead of guessing at a private report.
export function parsePairEvidenceOutput(raw){
 const lines=String(raw).trim().split(/\r?\n/).filter(x=>x.trim()&&!/^(BEGIN|SET|ROLLBACK)$/.test(x.trim()));
 if(lines.length!==1)throw Error('Expected one evidence result');
 const report=JSON.parse(lines[0]);
 if(report?.protocol!=='rm.a3c.pair.evidence.v1'||!['HOLD_REVIEW_ONLY','HOLD_INVALID_INPUT_OWNER_OR_CONTEXT'].includes(report.status))throw Error('Unrecognized evidence result');
 return report;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 // Explicit stdin only; no automatic execution. Input and stdout are private.
 try{
  const chunks=[];for await(const chunk of process.stdin){chunks.push(chunk);if(chunks.reduce((n,c)=>n+c.length,0)>16384)throw Error('Input exceeds review limit')}
  process.stdout.write(renderPairEvidence(JSON.parse(Buffer.concat(chunks).toString('utf8'))));
 }catch(e){console.error('RM-A3C input refused: '+e.message);process.exitCode=1}
}
