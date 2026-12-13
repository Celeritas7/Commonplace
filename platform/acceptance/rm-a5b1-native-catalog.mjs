// Disposable A5B1 catalog qualification only. A completed, source-pinned C3C
// result is required BEFORE the additive DDL. This is never a hosted baseline
// capture, migration installer, privilege grant, or production qualification.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {assertC3cIdentityCatalog} from './rm-a4d2c3c-identity.mjs';

const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const digest=(value,algorithm='sha256')=>createHash(algorithm).update(value).digest('hex');
const marker='A5B1_CATALOG:';
const rulesMarker='A5B1_RULES:';
const defaultsMarker='A5B1_DEFAULTS:';
const retainedBaselines=new WeakMap();
const table='ga_private.roadmap_native_completion_receipts';
const index='roadmap_native_completion_receipts_pkey';
const sections=['schemas','relations','columns','defaults','constraints','indexes','triggers','policies','functions','roles','memberships','default_acls'];
const sourceNames=['rm-a5b1-native-completion-prototype.sql','rm-a5b1-native-protection-prototype.sql'];

// Deliberate snapshot of the unchanged C3C query. Its JSON digest MUST equal
// the completed predecessor's catalogDigest before any new DDL; changing this
// query cannot silently turn a different catalog into a trusted baseline.
const catalogSql=[
 'with schemas as (select * from pg_namespace where nspname in (\'public\',\'ga_private\')),',
 'rels as (select c.*,n.nspname from pg_class c join schemas n on n.oid=c.relnamespace),',
 'funcs as (select p.*,n.nspname from pg_proc p join pg_namespace n on n.oid=p.pronamespace',
 " where n.nspname in ('public','ga_private') or n.nspname='auth' and p.proname in ('uid','jwt')),",
 "client_roles as (select * from pg_roles where rolname in ('anon','authenticated','service_role'))",
 "select '"+marker+"'||jsonb_build_object(",
 "'schemas',(select jsonb_agg(to_jsonb(s) order by nspname) from schemas s),",
 "'relations',(select jsonb_agg(jsonb_build_object('oid',oid,'schema',nspname,'name',relname,'kind',relkind,'owner',pg_get_userbyid(relowner),",
 " 'acl',relacl,'rls',relrowsecurity,'force_rls',relforcerowsecurity,'persistence',relpersistence,'options',reloptions,",
 " 'replica_identity',relreplident,'partition',relispartition,'access',case when relkind in ('r','p','v','m','f') then",
 " (select jsonb_agg(jsonb_build_object('role',r.rolname,'table',has_table_privilege(r.oid,c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN'),",
 " 'column',has_any_column_privilege(r.oid,c.oid,'SELECT,INSERT,UPDATE,REFERENCES')) order by r.rolname) from client_roles r) else '[]'::jsonb end)",
 ' order by nspname,relname) from rels c),',
 "'columns',(select coalesce(jsonb_agg(to_jsonb(a) order by a.attrelid,a.attnum),'[]') from pg_attribute a join rels c on c.oid=a.attrelid where a.attnum>0),",
 "'defaults',(select coalesce(jsonb_agg(jsonb_build_object('oid',a.oid,'relation',a.adrelid,'number',a.adnum,'definition',pg_get_expr(a.adbin,a.adrelid)) order by a.adrelid,a.adnum),'[]') from pg_attrdef a join rels c on c.oid=a.adrelid),",
 "'constraints',(select coalesce(jsonb_agg(to_jsonb(k)||jsonb_build_object('definition',pg_get_constraintdef(k.oid)) order by k.oid),'[]') from pg_constraint k where k.conrelid in(select oid from rels) or k.confrelid in(select oid from rels)),",
 "'indexes',(select coalesce(jsonb_agg(to_jsonb(i)||jsonb_build_object('definition',pg_get_indexdef(i.indexrelid)) order by i.indexrelid),'[]') from pg_index i where i.indrelid in(select oid from rels)),",
 "'triggers',(select coalesce(jsonb_agg(to_jsonb(t)||jsonb_build_object('relation',c.nspname||'.'||c.relname,'routine',t.tgfoid::regprocedure::text,'definition',pg_get_triggerdef(t.oid)) order by c.nspname,c.relname,t.tgname),'[]') from pg_trigger t join rels c on c.oid=t.tgrelid where not t.tgisinternal),",
 "'policies',(select coalesce(jsonb_agg(to_jsonb(p) order by p.oid),'[]') from pg_policy p where p.polrelid in(select oid from rels)),'functions',",
 "(select jsonb_agg((to_jsonb(p)-'prosrc'-'probin')||jsonb_build_object('body_hash',md5(replace(p.prosrc,chr(13),'')),'binary_hash',md5(p.probin),'owner',pg_get_userbyid(p.proowner),",
 " 'language',(select lanname from pg_language where oid=p.prolang),'signature',p.oid::regprocedure::text,",
 " 'public_execute',exists(select from aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a where a.grantee=0 and a.privilege_type='EXECUTE'),",
 " 'access',(select jsonb_agg(jsonb_build_object('role',r.rolname,'execute',has_function_privilege(r.oid,p.oid,'EXECUTE')) order by r.rolname) from client_roles r)) order by p.oid) from funcs p),",
 "'roles',(select jsonb_agg(jsonb_build_object('oid',oid,'name',rolname,'superuser',rolsuper,'inherit',rolinherit,'create_role',rolcreaterole,'create_db',rolcreatedb,'replication',rolreplication,'bypass_rls',rolbypassrls,'login',rolcanlogin,'config',rolconfig,'limit',rolconnlimit) order by rolname) from pg_roles),",
 "'memberships',(select coalesce(jsonb_agg(to_jsonb(m) order by roleid,member,grantor),'[]') from pg_auth_members m),",
 "'default_acls',(select coalesce(jsonb_agg(to_jsonb(d) order by d.oid),'[]') from pg_default_acl d)",
 ')::text;'
].join('\n');

// Supplemental evidence, kept OUT of the historical C3C digest. The successor
// legitimately adds no rewrite rules. A rule on an existing relation is not
// visible in the old query's selected pg_class fields, so retain it explicitly.
const rulesSql="select '"+rulesMarker+"'||coalesce(jsonb_agg(to_jsonb(r)||jsonb_build_object("+
 "'relation',n.nspname||'.'||c.relname,'definition',pg_get_ruledef(r.oid)) order by r.oid),'[]')::text "+
 "from pg_rewrite r join pg_class c on c.oid=r.ev_class join pg_namespace n on n.oid=c.relnamespace "+
 "where n.nspname in ('public','ga_private');";

const functionSpecs=[
 {signature:'public.ga_roadmap_native_completion_snapshot(uuid,text)',names:['p_task_id','p_suggestion_id'],types:['2950','25'],result:'3802',definer:true,publicRpc:true},
 {signature:'public.ga_roadmap_set_native_completion(uuid,timestamp with time zone,boolean,jsonb,uuid)',names:['p_task_id','p_expected_updated_at','p_done','p_suggestion','p_request_id'],types:['2950','1184','16','3802','2950'],result:'3802',definer:true,publicRpc:true},
 {signature:'ga_private.rm_a5b1_native_assert_target(uuid,uuid)',names:['p_owner','p_task'],types:['2950','2950'],result:'2278',definer:false},
 {signature:'ga_private.rm_a5b1_native_preflight(uuid,text,uuid)',names:['p_task','p_suggestion','p_request'],types:['2950','25','2950'],result:'2278',definer:false,defaults:2},
 {signature:'ga_private.rm_a5b1_native_receipt_guard()',names:null,types:[],result:'2279',definer:true},
 {signature:'ga_private.rm_a5b1_native_hold_history_guard()',names:null,types:[],result:'2279',definer:true}
];
const triggerSpecs=[
 [table,'aa_rm_a5b1_native_receipt','ga_private.rm_a5b1_native_receipt_guard()',31],
 [table,'aa_rm_a5b1_native_receipt_truncate','ga_private.rm_a5b1_native_receipt_guard()',34],
 ['ga_private.rm_recovery_hold_decisions','aa_rm_a5b1_native_hold_history','ga_private.rm_a5b1_native_hold_history_guard()',31],
 ['ga_private.rm_recovery_hold_decisions','aa_rm_a5b1_native_hold_truncate','ga_private.rm_a5b1_native_hold_history_guard()',34]
];
const columnSpecs=[['auth_user_id','2950'],['request_id','2950'],['task_id','2950'],['payload','3802'],
 ['before_task','3802'],['after_task','3802'],['before_suggestion','3802'],['after_suggestion','3802'],
 ['task_changed','16'],['suggestion_changed','16'],['created_at','1184']];

function parse(output){
 assert.equal(typeof output,'string');assert.ok(Buffer.byteLength(output)<=32*1024*1024,'Catalog output exceeded bound');
 const lines=output.split('\n').filter(line=>line.startsWith(marker));
 assert.equal(lines.length,1,'Exactly one complete A5B1 catalog result required');
 const value=JSON.parse(lines[0].slice(marker.length));
 assert.deepEqual(Object.keys(value).sort(),sections.slice().sort());
 for(const key of sections)assert.ok(Array.isArray(value[key]),'Catalog section incomplete: '+key);
 return value;
}
function parseDefaults(output){
 assert.equal(typeof output,'string');assert.ok(Buffer.byteLength(output)<=16384,'Routine defaults output exceeded bound');
 const lines=output.split('\n').filter(line=>line.startsWith(defaultsMarker));
 assert.equal(lines.length,1,'Exactly one complete routine defaults result required');
 const value=JSON.parse(lines[0].slice(defaultsMarker.length));
 assert.ok(value&&typeof value==='object'&&!Array.isArray(value),'Routine defaults result is not an object');
 assert.deepEqual(Object.keys(value).sort(),functionSpecs.map(s=>s.signature).sort(),'Exact six-routine defaults result required');
 return value;
}
const snapshot=async(sql,prefix='')=>{
 const output=await sql("begin;set local search_path='';"+prefix+'\n'+catalogSql+'\n'+rulesSql+'\nrollback;');
 const catalog=parse(output),lines=output.split('\n').filter(line=>line.startsWith(rulesMarker));
 assert.equal(lines.length,1,'Exactly one complete supplemental rules result required');
 const rules=JSON.parse(lines[0].slice(rulesMarker.length));assert.ok(Array.isArray(rules));
 assert.equal(new Set(rules.map(r=>String(r.oid))).size,rules.length,'Duplicate rewrite-rule identity');
 return {catalog,rules};
};
const rowKey=(section,row)=>section==='columns'?row.attrelid+':'+row.attnum:
 section==='indexes'?String(row.indexrelid):section==='memberships'?[row.roleid,row.member,row.grantor].join(':'):String(row.oid);
function unchangedOriginals(reference,current){
 const added={};
 for(const section of sections){
  const before=new Map(reference[section].map(row=>[rowKey(section,row),row]));
  const after=new Map(current[section].map(row=>[rowKey(section,row),row]));
  assert.equal(before.size,reference[section].length,'Duplicate baseline catalog identity: '+section);
  assert.equal(after.size,current[section].length,'Duplicate current catalog identity: '+section);
  for(const [key,row] of before){assert.ok(after.has(key),'Original catalog object missing: '+section);
   assert.deepEqual(after.get(key),row,'Original catalog object changed: '+section);}
  added[section]=current[section].filter(row=>!before.has(rowKey(section,row)));
 }
 return added;
}
async function reviewedBodies(){
 const bodies=new Map(),sourceDigests={};
 for(const name of sourceNames){
  const rawSource=await readFile(new URL(name,import.meta.url),'utf8'),source=rawSource.replaceAll('\r','');
  sourceDigests[name]=digest(rawSource);
  const pattern=/\bcreate\s+function\s+([a-z_][a-z0-9_]*\.[a-z_][a-z0-9_]*)\s*\([\s\S]*?\bas\s+(\$(?:[a-z_][a-z0-9_]*)?\$)([\s\S]*?)\2\s*;/gi;
  for(const match of source.matchAll(pattern)){
   assert.ok(!bodies.has(match[1]),'Duplicate prototype routine');bodies.set(match[1],digest(match[3],'md5'));
  }
 }
 assert.deepEqual([...bodies.keys()].sort(),functionSpecs.map(s=>s.signature.split('(')[0]).sort(),'Exact reviewed six-function SQL source required');
 return {bodies,sourceDigests};
}

function validateFunctions(rows,bodies){
 assert.deepEqual(rows.map(r=>r.signature).sort(),functionSpecs.map(s=>s.signature).sort(),'Exact additive routine set');
 for(const spec of functionSpecs){
  const fn=rows.find(r=>r.signature===spec.signature),name=spec.signature;
  assert.equal(fn.owner,'postgres',name+' owner');assert.equal(fn.language,'plpgsql');
  assert.equal(fn.prokind,'f');assert.equal(fn.prosecdef,spec.definer);
  for(const flag of ['proleakproof','proisstrict','proretset'])assert.equal(fn[flag],false,name+' '+flag);
  assert.equal(fn.provolatile,'v');assert.equal(fn.proparallel,'u');assert.equal(fn.procost,100);assert.equal(fn.prorows,0);
  // prosupport is regproc: PostgreSQL renders the zero OID as "-" in JSON.
  assert.equal(fn.prosupport,'-',name+' prosupport');assert.equal(String(fn.provariadic),'0',name+' provariadic');
  assert.equal(String(fn.prorettype),spec.result);assert.equal(fn.pronargs,spec.types.length);
  assert.deepEqual(fn.proargtypes.map(String),spec.types);assert.deepEqual(fn.proargnames,spec.names);
  assert.equal(fn.proallargtypes,null);assert.equal(fn.proargmodes,null);assert.equal(fn.protrftypes,null);
  assert.equal(fn.pronargdefaults,spec.defaults||0);assert.equal(fn.prosqlbody,null);
  assert.equal(fn.binary_hash,null);assert.equal(fn.body_hash,bodies.get(name.split('(')[0]),name+' reviewed body');
  assert.deepEqual(fn.proconfig,spec.publicRpc?['search_path=""','TimeZone=UTC']:['search_path=""']);
  assert.equal(fn.public_execute,false);assert.deepEqual(fn.proacl?.slice().sort(),
   (spec.publicRpc?['postgres=X/postgres','authenticated=X/postgres']:['postgres=X/postgres']).sort(),name+' exact ACL');
  assert.deepEqual(fn.access.map(a=>a.role),['anon','authenticated','service_role']);
  for(const entry of fn.access)assert.equal(entry.execute,!!spec.publicRpc&&entry.role==='authenticated',name+' effective '+entry.role);
 }
}
function validateTriggers(rows){
 assert.equal(rows.length,triggerSpecs.length,'Exact four additive guards');
 for(const [relation,name,routine,type] of triggerSpecs){
  const trigger=rows.find(t=>t.relation===relation&&t.tgname===name);assert.ok(trigger,relation+'.'+name);
  assert.equal(trigger.routine,routine);assert.equal(trigger.tgtype,type);assert.equal(trigger.tgenabled,'O');
  assert.equal(trigger.tgnargs,0);assert.equal(trigger.tgargs,'\\x');assert.deepEqual(trigger.tgattr,[]);
  for(const key of ['tgconstraint','tgparentid'])assert.equal(String(trigger[key]),'0');
  for(const key of ['tgdeferrable','tginitdeferred','tgisinternal'])assert.equal(trigger[key],false);
  for(const key of ['tgqual','tgoldtable','tgnewtable'])assert.equal(trigger[key],null);
  assert.equal(trigger.definition,'CREATE TRIGGER '+name+' '+(type===34?'BEFORE TRUNCATE':'BEFORE INSERT OR DELETE OR UPDATE')+
   ' ON '+relation+' FOR EACH '+(type===34?'STATEMENT':'ROW')+' EXECUTE FUNCTION '+routine);
 }
}
function assertNewAttributeOptions(options){
 // PostgreSQL's attribute-versioning backpatch adds this engine-owned option
 // to new columns. It cannot be assigned by user DDL. Admit only its bounded
 // decimal shape here; NEVER remove or normalize it from retained catalogs.
 // https://www.postgresql.org/docs/17/catalog-pg-attribute.html
 if(options===null)return;
 assert.ok(Array.isArray(options)&&options.length===1&&typeof options[0]==='string'&&
  /^pg_attver=[1-9][0-9]{0,19}$/.test(options[0]),'Unreviewed new-column attribute options');
 assert.ok(BigInt(options[0].slice('pg_attver='.length))<=18446744073709551615n,
  'Engine attribute version exceeds the bounded decimal range');
}
function validateRelations(added){
 assert.deepEqual(added.relations.map(r=>r.schema+'.'+r.name).sort(),[table,'ga_private.'+index].sort());
 const receipt=added.relations.find(r=>r.name===table.split('.')[1]),primary=added.relations.find(r=>r.name===index);
 for(const relation of added.relations){assert.equal(relation.owner,'postgres');assert.equal(relation.persistence,'p');
  assert.equal(relation.partition,false);assert.equal(relation.options,null);assert.equal(relation.force_rls,false);}
 assert.equal(receipt.kind,'r');assert.equal(receipt.rls,true);assert.equal(receipt.replica_identity,'d');
 assert.deepEqual(receipt.acl,['postgres=arwdDxtm/postgres']);
 assert.deepEqual(receipt.access.map(r=>r.role),['anon','authenticated','service_role']);
 assert.ok(receipt.access.every(r=>!r.table&&!r.column),'Receipt is not a private ledger');
 assert.equal(primary.kind,'i');assert.equal(primary.rls,false);assert.equal(primary.acl,null);assert.deepEqual(primary.access,[]);
 const columns=added.columns.filter(c=>c.attrelid===receipt.oid).sort((a,b)=>a.attnum-b.attnum);
 assert.equal(columns.length,columnSpecs.length);
 for(let i=0;i<columns.length;i++){
  const c=columns[i],[name,type]=columnSpecs[i];assert.equal(c.attnum,i+1);assert.equal(c.attname,name);
  assert.equal(String(c.atttypid),type);assert.equal(c.atttypmod,-1);assert.equal(c.attndims,0);
  assert.equal(c.attnotnull,!['before_suggestion','after_suggestion'].includes(name));assert.equal(c.attisdropped,false);
  assert.equal(c.attidentity,'');assert.equal(c.attgenerated,'');assert.equal(c.atthasdef,name==='created_at');
  assert.equal(c.attacl,null);assertNewAttributeOptions(c.attoptions);assert.equal(c.attfdwoptions,null);
 }
 const indexColumns=added.columns.filter(c=>c.attrelid===primary.oid).sort((a,b)=>a.attnum-b.attnum);
 assert.equal(added.columns.length,columnSpecs.length+2);assert.deepEqual(indexColumns.map(c=>c.attname),['auth_user_id','request_id']);
 assert.ok(indexColumns.every(c=>String(c.atttypid)==='2950'&&!c.attisdropped&&c.attacl===null));
 for(const c of indexColumns)assertNewAttributeOptions(c.attoptions);
 assert.equal(added.defaults.length,1);assert.equal(added.defaults[0].relation,receipt.oid);
 assert.equal(added.defaults[0].number,11);assert.equal(added.defaults[0].definition,'clock_timestamp()');
 assert.equal(added.constraints.length,2);assert.ok(added.constraints.every(c=>c.conrelid===receipt.oid));
 const pk=added.constraints.find(c=>c.conname===index),shape=added.constraints.find(c=>c.conname==='rm_a5b1_native_receipt_images');
 assert.ok(pk);assert.ok(shape);assert.equal(pk.contype,'p');assert.equal(pk.definition,'PRIMARY KEY (auth_user_id, request_id)');
 assert.deepEqual(pk.conkey,[1,2]);assert.equal(String(pk.confrelid),'0');
 assert.equal(shape.contype,'c');assert.equal(shape.convalidated,true);assert.equal(shape.connoinherit,false);
 assert.equal(shape.definition,"CHECK (((jsonb_typeof(payload) = 'object'::text) AND (jsonb_typeof(before_task) = 'object'::text) AND (jsonb_typeof(after_task) = 'object'::text) AND (((before_suggestion IS NULL) AND (after_suggestion IS NULL)) OR ((before_suggestion IS NOT NULL) AND (after_suggestion IS NOT NULL) AND (jsonb_typeof(before_suggestion) = 'object'::text) AND (jsonb_typeof(after_suggestion) = 'object'::text)))))");
 assert.equal(added.indexes.length,1);const ix=added.indexes[0];
 assert.equal(ix.indexrelid,primary.oid);assert.equal(ix.indrelid,receipt.oid);assert.equal(ix.indisprimary,true);
 for(const key of ['indisunique','indisvalid','indisready','indislive'])assert.equal(ix[key],true);
 assert.equal(ix.indisexclusion,false);assert.equal(ix.indnullsnotdistinct,false);assert.equal(ix.indnkeyatts,2);assert.equal(ix.indnatts,2);
 assert.equal(ix.indexprs,null);assert.equal(ix.indpred,null);
 assert.equal(ix.definition,'CREATE UNIQUE INDEX '+index+' ON '+table+' USING btree (auth_user_id, request_id)');
}
function validateDelta(reference,current,bodies){
 const added=unchangedOriginals(reference,current);
 for(const key of ['schemas','policies','roles','memberships','default_acls'])assert.deepEqual(added[key],[],'Unreviewed additive '+key);
 validateFunctions(added.functions,bodies);validateTriggers(added.triggers);validateRelations(added);
 assertC3cIdentityCatalog(current.functions);
 assert.equal(current.functions.filter(p=>p.nspname==='ga_private'&&p.proname.startsWith('rm_hold_')).length,42);
 assert.equal(current.triggers.filter(t=>t.tgname.includes('rm_hold')).length,88);
 return {originalHelpers:42,originalHoldTriggers:88,originalReplayRoutines:24,addedRoutines:6,addedRelations:2,addedGuards:4};
}

export async function captureNativeCompletionBaseline({sql,predecessor}){
 assert.equal(predecessor?.phase,'RM-A4D2C3C');assert.equal(predecessor.scope,'disposable');
 assert.equal(predecessor.productionQualified,false);assert.equal(predecessor.projectionQualified,false);
 assert.equal(predecessor.catalog?.disposableCatalogReady,true);assert.equal(predecessor.catalog.helpers,42);
 assert.equal(predecessor.catalog.holdTriggers,88);assert.equal(predecessor.catalog.negativeCases,16);
 const {catalog,rules}=await snapshot(sql);assertC3cIdentityCatalog(catalog.functions);
 assert.equal(hash(catalog),predecessor.catalog.catalogDigest,'Only the completed original C3C catalog may become a successor baseline');
 assert.ok(!catalog.relations.some(r=>r.schema+'.'+r.name===table),'A5B1 DDL must follow baseline capture');
 const replay=JSON.parse(await sql('select ga_private.rm_hold_c3b3_catalog();'));
 assert.equal(replay.routine_count,24);assert.equal(replay.preserved,true);assert.equal(replay.intact,true);
 assert.equal(await sql('select ga_private.rm_hold_c2_unknown_fk();'),'f');
 const baseline=Object.freeze({phase:'RM-A5B1',scope:'disposable',catalogDigest:hash(catalog),rulesDigest:hash(rules),productionQualified:false});
 retainedBaselines.set(baseline,{catalog,rules,replay});return baseline;
}

export async function nativeCompletionCatalogAcceptance({sql,check,evidence,baseline}){
 assert.ok(retainedBaselines.has(baseline),'An in-process completed C3C baseline is required');
 const original=retainedBaselines.get(baseline),reviewed=await reviewedBodies();
 let reference,referenceRules,counts;
 await check('A5B1 exact additive catalog preserves original 42 helpers, 88 guards, 24 wrappers and FK inventory',async()=>{
  const current=await snapshot(sql);reference=current.catalog;referenceRules=current.rules;
  counts=validateDelta(original.catalog,reference,reviewed.bodies);
  assert.deepEqual(referenceRules,original.rules,'No successor rewrite rule is reviewed');
  assert.deepEqual(JSON.parse(await sql('select ga_private.rm_hold_c3b3_catalog();')),original.replay);
  assert.equal(await sql('select ga_private.rm_hold_c2_unknown_fk();'),'f');
  const c2=JSON.parse(await sql('select ga_private.rm_hold_c2_catalog();'));
  assert.equal(c2.length,19);assert.ok(c2.every(r=>r.present&&r.row_guard&&r.truncate_guard));
  // psql emits SET/BEGIN/ROLLBACK command tags; PGlite's row-only adapter does
  // not. Frame this one result explicitly and keep session settings unchanged.
  const defaults=parseDefaults(await sql("begin;set local search_path='';select '"+defaultsMarker+
   "'||jsonb_object_agg(p.oid::regprocedure::text,pg_get_expr(p.proargdefaults,0))::text from pg_proc p where p.oid in ("+
   functionSpecs.map(s=>"'"+s.signature+"'::regprocedure").join(',')+');rollback;'));
  for(const spec of functionSpecs)assert.equal(defaults[spec.signature],spec.defaults?'NULL::text, NULL::uuid':null);
  const framed=defaultsMarker+JSON.stringify(defaults);
  assert.deepEqual(parseDefaults('BEGIN\nSET\n'+framed+'\nROLLBACK'),defaults,'psql command tags must not become JSON');
  for(const invalid of ['SET\n'+JSON.stringify(defaults),'BEGIN\nSET\nROLLBACK',framed+'\n'+framed,
   defaultsMarker+'{',defaultsMarker+'{}'])assert.throws(()=>parseDefaults(invalid),undefined,'Missing, duplicate or incomplete metadata must refuse');
 });
 await check('A5B1 new-column shape permits only one engine version while retaining exact catalog options',async()=>{
  const receipt=reference.relations.find(r=>r.schema+'.'+r.name===table),before=hash(reference);
  const probe=options=>{
   const candidate=structuredClone(reference);
   candidate.columns.find(c=>c.attrelid===receipt.oid&&c.attname==='payload').attoptions=options;
   return ()=>validateDelta(original.catalog,candidate,reviewed.bodies);
  };
  for(const options of [null,['pg_attver=38542296'],['pg_attver=38837840']])assert.doesNotThrow(probe(options));
  for(const options of [[],false,['pg_attver='],['pg_attver=0'],['pg_attver=-1'],['pg_attver=1e6'],
   ['pg_attver=01'],['pg_attver=18446744073709551616'],['pg_attver=1','pg_attver=2'],
   ['pg_attver=1','n_distinct=7'],['pg_other=1'],['n_distinct=7']])assert.throws(probe(options));
  assert.equal(hash(reference),before,'Attribute-option validation changed retained metadata');
 });
 const retained=()=>sql("select jsonb_build_object('new_receipts',(select coalesce(jsonb_agg(to_jsonb(r) order by auth_user_id,request_id),'[]') from "+table+" r),"+
  "'holds',(select coalesce(jsonb_agg(to_jsonb(r) order by decision_id),'[]') from ga_private.rm_recovery_hold_decisions r),"+
  "'routine_evidence',(select coalesce(jsonb_agg(to_jsonb(r) order by signature),'[]') from ga_private.rm_hold_c3b3_routine_evidence r));");
 const rowsBefore=await evidence(),retainedBefore=await retained();
 const negatives=[
  ['new receipt trigger disabled','alter table '+table+' disable trigger aa_rm_a5b1_native_receipt;'],
  ['hold dependency trigger missing','drop trigger aa_rm_a5b1_native_hold_history on ga_private.rm_recovery_hold_decisions;'],
  ['new receipt RLS disabled','alter table '+table+' disable row level security;'],
  ['new receipt column grant','grant select(before_task) on '+table+' to authenticated;'],
  ['new receipt user column option','alter table '+table+' alter column payload set (n_distinct=7);'],
  ['new helper PUBLIC grant','grant execute on function ga_private.rm_a5b1_native_preflight(uuid,text,uuid) to public;'],
  ['new RPC service execution','grant execute on function public.ga_roadmap_set_native_completion(uuid,timestamptz,boolean,jsonb,uuid) to service_role;'],
  ['new RPC configuration drift',"alter function public.ga_roadmap_native_completion_snapshot(uuid,text) set search_path=public;"],
  ['new RPC COST drift','alter function public.ga_roadmap_native_completion_snapshot(uuid,text) cost 101;'],
  ['new helper body drift',"do $drift$ declare p pg_proc;begin select * into p from pg_proc where oid='ga_private.rm_a5b1_native_preflight(uuid,text,uuid)'::regprocedure;execute replace(pg_get_functiondef(p.oid),p.prosrc,p.prosrc||E'\\n-- unreviewed A5B1 change');end $drift$;"],
  ['new receipt constraint weakened','alter table '+table+' drop constraint rm_a5b1_native_receipt_images;alter table '+table+' add constraint rm_a5b1_native_receipt_images check(true);'],
  ['new receipt FK not reviewed','alter table '+table+' add constraint a5b1_unreviewed_fk foreign key(task_id) references public.roadmap_tasks(id);'+
   "do $fk$ begin if not ga_private.rm_hold_c2_unknown_fk() then raise exception 'A5B1 original unknown-FK refusal was lost';end if;end $fk$;"],
  ['extra private callable copy',"create function ga_private.a5b1_unreviewed_copy() returns void language plpgsql as $$begin null;end$$;"],
  ['unexpected rewrite rule','create rule a5b1_unreviewed_rule as on update to public.roadmap_tasks do also notify a5b1_unreviewed_rule;'],
  ['original hold trigger disabled','alter table public.roadmap_tasks disable trigger rm_hold_task_guard;'],
  ['original helper body drift',"do $drift$ declare p pg_proc;begin select * into p from pg_proc where oid='ga_private.rm_hold_direct_evidence_clear(uuid)'::regprocedure;execute replace(pg_get_functiondef(p.oid),p.prosrc,p.prosrc||E'\\n-- unreviewed historical inventory');end $drift$;"]
 ];
 await check('A5B1 catalog refuses additive and historical drift, then restores exact catalog and evidence',async()=>{
  for(const [label,mutation] of negatives){
   // Each mutation and read is in ONE connection-bound transaction. No
   // application call occurs with weakened guards; ROLLBACK happens first.
   const changed=await snapshot(sql,mutation);
   assert.throws(()=>{validateDelta(original.catalog,changed.catalog,reviewed.bodies);
    assert.deepEqual(changed.rules,original.rules,'Unreviewed rewrite rule');},undefined,label+' was accepted');
   if(label==='unexpected rewrite rule')assert.equal(hash(changed.catalog),hash(reference),
    'Rewrite-rule control must demonstrate the supplemental coverage, not another catalog change');
   assert.notEqual(hash(changed),hash({catalog:reference,rules:referenceRules}),label+' did not change the covered catalog');
   assert.deepEqual(await snapshot(sql),{catalog:reference,rules:referenceRules},label+' left catalog drift after rollback');
   assert.equal(await evidence(),rowsBefore,label+' changed original rows or clock');
   assert.equal(await retained(),retainedBefore,label+' changed retained history');
  }
 });
 const assertCurrent=async()=>{
  const current=await snapshot(sql);validateDelta(original.catalog,current.catalog,reviewed.bodies);
  assert.deepEqual(current.catalog,reference,'A5B1 exact final catalog changed');
  assert.deepEqual(current.rules,referenceRules,'A5B1 original rewrite rules changed');
  assert.deepEqual(JSON.parse(await sql('select ga_private.rm_hold_c3b3_catalog();')),original.replay);
  assert.equal(await sql('select ga_private.rm_hold_c2_unknown_fk();'),'f');
  assert.deepEqual((await reviewedBodies()).sourceDigests,reviewed.sourceDigests,'Reviewed successor SQL source changed');
  return {disposableCatalogReady:true,productionQualified:false,projectionQualified:false};
 };
 return {...counts,negativeCases:negatives.length,catalogDigest:hash(reference),predecessorCatalogDigest:baseline.catalogDigest,
  supplementalRulesDigest:hash(referenceRules),originalRulesUnchanged:true,
  sourceDigests:reviewed.sourceDigests,originalCatalogUnchanged:true,historicalInventoryUnchanged:true,
  holdEvidenceExtension:'additive ledger trigger; historical direct_evidence_clear remains unchanged',
  disposableCatalogReady:true,productionQualified:false,projectionQualified:false,installedClosureVerified:false,
  hostedInstallationAuthorized:false,assertCurrent};
}
