// RM-A4D3: offline SELECT-only renderer. No database connection or admission path.
import {readFile} from 'node:fs/promises';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {parsePilotJson} from './rm-a4d2e-pilot-manifest.mjs';
export const baseline=Object.freeze({commonplace:'5ec5e894614b1676b7943f4b1436e96a4c4b15ad',roadmap:'99f2464347106028f64924a24d7c18aa07f7eea3'});
export function validateD3Input(input){
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
 const fail=()=>{throw Error('RM_D3_INVALID_SCOPE')};
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).sort().join(',')!=='candidate_ids,folder_ids,link_ids,mode,owner_id'||!['legacy','checked'].includes(input.mode)||typeof input.owner_id!=='string'||!uuid.test(input.owner_id))fail();
 for(const [name,n] of [['link_ids',241],['candidate_ids',69],['folder_ids',4]]){
  const ids=input[name];if(!Array.isArray(ids)||ids.length!==n||ids.some(id=>typeof id!=='string'||!uuid.test(id))||new Set(ids).size!==n)fail();
 }
 if(input.candidate_ids.some(id=>input.folder_ids.includes(id)))fail();
 return {owner_id:input.owner_id,mode:input.mode,link_ids:[...input.link_ids].sort(),candidate_ids:[...input.candidate_ids].sort(),folder_ids:[...input.folder_ids].sort()};
}
const literal=value=>"'"+String(value).replaceAll("'","''")+"'";
const ledgers=['roadmap_mirror_pairs','roadmap_mirror_receipts','roadmap_hub_received','roadmap_hub_acknowledged','roadmap_done_requests','roadmap_done_receipts','roadmap_done_aliases','rm_recovery_hold_decisions'];
const hash=expr=>"encode(sha256(convert_to("+expr+"::text,'UTF8')),'hex')";
const template=await readFile(new URL('./rm-a4d3-reconciliation-query.sql',import.meta.url),'utf8');
const checked=await readFile(new URL('./rm-a4d3-checked-review.sql',import.meta.url),'utf8');
const legacy="select null::bigint as pair_count,null::boolean as exact_pair,null::boolean as mirror_receipt_matches,null::boolean as receive_matches,null::boolean as ack_matches,null::text as last_seq,null::text as effect_seq,null::bigint as completion_requests,null::bigint as unverified_completion_events,null::boolean as effect_evidence,null::bigint as holds";
export function renderD3Report(value){
 const input=validateD3Input(value),installed=input.mode==='checked';
 const fields=ledgers.map(name=>"to_regclass('ga_private."+name+"') is "+(installed?"not null":"null"));
 const privateBounds=installed?ledgers.map(name=>{
  const ownerColumn=name==='rm_recovery_hold_decisions'?'owner_id':'auth_user_id';
  return "(select count(*) from (select 1 from ga_private."+name+" p where p."+ownerColumn+"=s.owner_id limit 20001) bounded)<=20000";
 }).join(' and '):'true';
 const privateOrphans=installed?"(select count(*) from ga_private.roadmap_mirror_pairs p where p.auth_user_id=s.owner_id and not exists(select 1 from owner_links l where l.a_addr=p.address and l.b_addr=jsonb_build_object('id',p.task_id)))":'null::bigint';
 const parts={APPROVED_INPUT:literal(JSON.stringify(input))+'::jsonb',LEDGER_MODE:fields.join(' and '),PRIVATE_BOUNDS:privateBounds,PRIVATE_ORPHANS:privateOrphans,PRIVATE_REVIEW:installed?checked:legacy,LINK_HASH:hash('to_jsonb(l)'),ADDRESS_HASH:hash('l.a_addr'),TASK_HASH:hash('to_jsonb(t)'),EVENT_HASH:hash('to_jsonb(e)')};
 const query=template.replace(/\/\*D3:([A-Z_]+)\*\//g,(_,name)=>{if(!Object.hasOwn(parts,name))throw Error('RM_D3_UNKNOWN_MARKER');return parts[name]});
 if(query.includes('/*D3:'))throw Error('RM_D3_UNREPLACED_MARKER');
 return "begin isolation level repeatable read read only;\nset local search_path=pg_catalog;\nset local timezone='UTC';\nset local datestyle='ISO,YMD';\nset local standard_conforming_strings=on;\nset local statement_timeout='30s';\nset local lock_timeout='2s';\n"+query+"\nrollback;\n";
}
export function parseD3Output(text){
 if(typeof text!=='string'||Buffer.byteLength(text)>8*1024*1024)throw Error('RM_D3_OUTPUT_LIMIT');
 const lines=text.trim().split(/\r?\n/).filter(x=>x.startsWith('RM_D3_REPORT:'));
 if(lines.length!==1||text.split(/\r?\n/).some(line=>/^(ERROR|FATAL|PANIC):/.test(line)))throw Error('RM_D3_OUTPUT_SHAPE');
 const report=parsePilotJson(lines[0].slice('RM_D3_REPORT:'.length),{maxBytes:8*1024*1024});
 if(report.protocol!=='rm.a4d3.reconciliation.v1'||report.productionQualified!==false||report.pairAdmissionAuthorized!==false||report.receiptCreationAuthorized!==false||!['HOLD_REVIEW_ONLY','HOLD_SCOPE_OR_COVERAGE'].includes(report.status))throw Error('RM_D3_OUTPUT_SHAPE');
 if(report.status==='HOLD_REVIEW_ONLY'){
  if(!Array.isArray(report.links)||report.links.length!==241||new Set(report.links.map(x=>x.link_id)).size!==241||report.counts?.links!==241||report.counts?.unlinked!==69||report.counts?.reviewed_roots!==4)throw Error('RM_D3_OUTPUT_COVERAGE');
  if(report.links.some(x=>typeof x.label!=='string'||!x.label.endsWith('_REVIEW')))throw Error('RM_D3_OUTPUT_SHAPE');
 }else if(Object.hasOwn(report,'links'))throw Error('RM_D3_OUTPUT_SHAPE');
 return report;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  if(process.argv.length!==2)throw Error('RM_D3_ARGUMENTS');
  // Explicit private stdin; no credentials or database client. Never log private input.
  const input=readFileSync(0,'utf8');
  process.stdout.write(renderD3Report(parsePilotJson(input,{maxBytes:256*1024})));
 }catch{process.stderr.write('RM_D3_RENDER_REFUSED\n');process.exitCode=1}
}
