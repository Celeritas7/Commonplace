import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtemp,readFile,writeFile,rm,truncate,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {PGlite} from '@electric-sql/pglite';
import {assessCatalogCaptures,CATALOG_SOURCE_SHA256,CATALOG_LIMITS} from '../acceptance/ea-5r2-catalog-assessment.mjs';

const sql=await readFile(new URL('../acceptance/ea-5r2c2-public-acl.sql',import.meta.url),'utf8');
const cli=fileURLToPath(new URL('../acceptance/ea-5r2-catalog-assessment.mjs',import.meta.url));
const options={sourceSha256:CATALOG_SOURCE_SHA256};
const fingerprint='a'.repeat(32);
const marker='PRIVATE_SYNTHETIC_CATALOG_NAME';
const row=(kind,object,details)=>({kind,object,details});
const routine=(schema_public_usage,definer)=>({schema_public_usage,definer,kind:'f',volatility:'v',language:'sql',
  extension:null,owner:marker,grantable:false,explicit_acl:false,body_md5:fingerprint,config_md5:null});
function fixture(){
  return [
    row('scope','review',{status:'HOLD_REVIEW_ONLY',connection_verified:false,gateway_verified:false,
      authorization_verified:false,scope:'PUBLIC ACLs, existing role-name collisions, database privileges, extensions and recorded cross-schema dependencies'}),
    row('database_public',marker,{privilege:'CONNECT',grantable:false,explicit_acl:false}),
    row('database_public',marker,{privilege:'TEMPORARY',grantable:false,explicit_acl:false}),
    row('schema_public','public',{privilege:'USAGE',grantable:false,explicit_acl:true,owner:marker}),
    row('relation_public',`${marker}.records`,{kind:'r',privilege:'SELECT',grantable:false,schema_public_usage:false,rls:true,force_rls:false,owner:marker,explicit_acl:true}),
    row('relation_public',`${marker}.sequence`,{kind:'S',privilege:'USAGE',grantable:false,schema_public_usage:false,rls:false,force_rls:false,owner:marker,explicit_acl:true}),
    row('column_public',`${marker}.records.column`,{privilege:'SELECT',grantable:false,schema_public_usage:false,rls:true}),
    row('routine_public',`public.${marker}()`,routine(true,true)),
    row('routine_public',`${marker}.hidden()`,routine(false,true)),
    row('core_routine_public','pg_catalog',{kind:'f',volatility:'i',language:'internal',schema_public_usage:true,count:3,fingerprint}),
    row('default_acl',`${marker}:<global>:f`,{fingerprint,public_privileges:['EXECUTE']}),
    row('extension',marker,{schema:marker,version:'1.0',owner:marker}),
    row('foreign_key_cross_schema',`${marker}.records:fk`,{target:`other.${marker}`,on_update:'a',on_delete:'r'}),
    row('trigger_cross_schema',`${marker}.records:trigger`,{routine:`other.${marker}()`,enabled:'O',internal:false,definer:true}),
    row('routine_relation_dependency',`${marker}.routine()`,{target:`other.${marker}`,dependency_type:'n',column_number:0}),
    row('routine_routine_dependency',`${marker}.routine()`,{target:`other.${marker}()`,dependency_type:'n'}),
    row('foreign_server_public',marker,{privilege:'USAGE',grantable:false}),
    row('large_object_public','aggregate',{privilege:'SELECT',count:2}),
    row('proposed_role_collision','cp_excel_delivery',{login:false,inherit:false,superuser:false,bypass_rls:false,membership_count:0}),
  ];
}
function assess(first,second=structuredClone(first),config=options){return assessCatalogCaptures(first,second,config);}
function held(report){
  assert.equal(report.status,'HOLD');
  for(const key of ['provenanceVerified','captureCompletenessVerified','connectionVerified','gatewayVerified',
    'authorizationVerified','hostingAccepted','productionQualified','executionAllowed','installationAllowed',
    'deploymentAllowed','activationAllowed','enrollmentAllowed'])assert.equal(report[key],false,key);
  assert.ok(report.reasons.includes('CATALOG_PROVENANCE_NOT_ESTABLISHED'));
  assert.ok(report.reasons.includes('CAPTURE_COMPLETENESS_NOT_ATTESTED'));
  assert.doesNotMatch(JSON.stringify(report),new RegExp(marker));
}
function refused(report,code){
  held(report);assert.equal(report.evidenceInternallyConsistent,false);assert.equal(report.counts,null);
  assert.equal(report.leads,null);assert.ok(report.reasons.includes(code),code);
}
async function inputs(run){
  const dir=await mkdtemp(join(tmpdir(),'ea-catalog-'));
  const first=join(dir,`${marker}-first.json`),second=join(dir,`${marker}-second.json`);
  try{
    await writeFile(first,JSON.stringify(fixture()),{mode:0o600});
    await writeFile(second,JSON.stringify(fixture()),{mode:0o600});
    await run({dir,first,second});
  }finally{await rm(dir,{recursive:true,force:true});}
}
function command(first,second,extra=[]){
  const child=spawnSync(process.execPath,[cli,'--first',first,'--second',second,'--source-sha256',CATALOG_SOURCE_SHA256,...extra],
    {encoding:'utf8',timeout:10000,maxBuffer:1024*1024});
  assert.equal(child.error,undefined);assert.equal(child.signal,null);assert.equal(child.stderr,'');
  assert.doesNotMatch(child.stdout,new RegExp(marker));assert.ok(!child.stdout.includes(first));assert.ok(!child.stdout.includes(second));
  const report=JSON.parse(child.stdout);held(report);return {status:child.status,report};
}

test('assessor is pinned to unchanged C2 SQL and remains HOLD for consistent synthetic evidence',()=>{
  assert.equal(createHash('sha256').update(sql).digest('hex'),CATALOG_SOURCE_SHA256);
  const report=assess(fixture());held(report);
  assert.equal(report.evidenceInternallyConsistent,true);assert.equal(report.capturesAgree,true);
  assert.equal(report.counts.rows,19);assert.equal(report.counts.byKind.routine_public,2);
  assert.equal(report.leads.reachablePublicRoutines,1);assert.equal(report.leads.latentPublicRoutines,1);
  assert.equal(report.leads.reachablePublicSchemaDefiners,1);assert.equal(report.leads.corePublicRoutines,3);
  assert.equal(report.leads.databaseConnectGrantRows,1);assert.equal(report.leads.databaseTemporaryGrantRows,1);
  assert.ok(report.reasons.includes('PUBLIC_SEQUENCE_GRANTS_REQUIRE_REVIEW'));
  assert.ok(report.reasons.includes('PROPOSED_ROLE_COLLISION_REQUIRES_REVIEW'));
  assert.ok(Object.isFrozen(report));assert.ok(Object.isFrozen(report.counts.byKind));
});

test('actual disposable C2 query output is accepted structurally, including implicit PUBLIC EXECUTE',async()=>{
  const db=new PGlite();
  try{
    await db.exec(`create schema synthetic_hidden;
      create function synthetic_hidden.catalog_probe() returns integer language sql security definer
      set search_path=pg_catalog as $$select 1$$;`);
    async function capture(){
      await db.exec('begin isolation level repeatable read read only');
      try{return (await db.query(sql)).rows;}finally{await db.exec('rollback');}
    }
    const first=await capture(),report=assess(first,await capture());
    held(report);assert.equal(report.evidenceInternallyConsistent,true);
    const probe=first.find(r=>r.kind==='routine_public'&&r.object==='synthetic_hidden.catalog_probe()');
    assert.equal(probe.details.explicit_acl,false);assert.equal(probe.details.schema_public_usage,false);
    assert.ok(report.leads.latentPublicDefiners>0);
    await db.exec('grant usage on schema synthetic_hidden to public');
    const changed=await capture();
    refused(assess(first,changed),'CAPTURE_DRIFT');
    const after=assess(changed);held(after);assert.equal(after.evidenceInternallyConsistent,true);
    assert.equal(after.leads.reachablePublicDefiners,report.leads.reachablePublicDefiners+1);
    assert.ok(after.reasons.includes('REACHABLE_PUBLIC_DEFINERS_REQUIRE_REVIEW'));
    const invalid=(await db.query(sql)).rows;
    refused(assess(invalid),'INVALID_SCOPE_CONTEXT');
  }finally{await db.close();}
});

test('row and JSON object key order are irrelevant while duplicate ACL multiplicity is retained',()=>{
  const first=fixture();first.push(structuredClone(first[7]));
  const reorder=value=>Array.isArray(value)?value.map(reorder):value&&typeof value==='object'
    ?Object.fromEntries(Object.entries(value).reverse().map(([k,v])=>[k,reorder(v)])):value;
  const second=reorder(first).reverse();
  const report=assess(first,second);assert.equal(report.evidenceInternallyConsistent,true);
  assert.equal(report.counts.rows,20);assert.equal(report.counts.byKind.routine_public,3);
  assert.equal(report.leads.reachablePublicRoutines,2);
  refused(assess(first,fixture()),'CAPTURE_DRIFT');
  assert.equal(first.length,20);
});

test('source mismatch and caller provenance assertions never qualify supplied captures',()=>{
  refused(assess(fixture(),fixture(),{sourceSha256:'b'.repeat(64)}),'SOURCE_HASH_MISMATCH');
  refused(assess(fixture(),fixture(),{...options,provenanceVerified:true}),'INVALID_OPTIONS');
  refused(assessCatalogCaptures(fixture(),fixture()),'INVALID_OPTIONS');
});

test('missing, duplicated, malformed and authority-bearing scope rows fail closed',()=>{
  const changes=[
    rows=>rows.shift(),rows=>rows.push(structuredClone(rows[0])),
    rows=>{rows[0].object=marker;},rows=>{rows[0].details.status='READY';},
    rows=>{rows[0].details.connection_verified=true;},rows=>{delete rows[0].details.authorization_verified;},
    rows=>{rows[0].details.scope='PUBLIC only';},rows=>{rows[0].details.extra=marker;},
  ];
  for(const change of changes){const rows=fixture();change(rows);refused(assess(rows),'INVALID_CAPTURE_SHAPE');}
  const invalid=fixture();invalid[0].details.status='HOLD_INVALID_CONTEXT';
  refused(assess(invalid),'INVALID_SCOPE_CONTEXT');
});

test('unknown kinds and malformed per-kind values cannot disappear from a summary',()=>{
  const unknown=fixture();unknown[1].kind=marker;refused(assess(unknown),'UNKNOWN_CAPTURE_KIND');
  const changes=[
    rows=>{rows[1].extra=marker;},rows=>{rows[1].details=null;},rows=>{rows[2].details.privilege='SELECT';},
    rows=>{rows[3].details.owner=null;},rows=>{rows[4].details.rls='true';},
    rows=>{rows[5].details.privilege='TRUNCATE';},rows=>{rows[6].details.privilege='EXECUTE';},
    rows=>{rows[7].details.body_md5=marker;},rows=>{rows[7].details.config_md5='';},
    rows=>{rows[9].details.count=9007199254740992;},rows=>{rows[9].object=marker;},
    rows=>{rows[10].details.public_privileges=['UNKNOWN'];},rows=>{rows[11].details.version=null;},
    rows=>{rows[12].details.on_delete='unknown';},rows=>{rows[13].details.enabled=true;},
    rows=>{rows[14].details.column_number=-1;},rows=>{rows[15].details.dependency_type='unknown';},
    rows=>{rows[16].details.privilege='CREATE';},rows=>{rows[17].object=marker;},
    rows=>{rows[18].details.membership_count=0.5;},rows=>{rows[18].object=marker;},
    rows=>{rows[1].object='bad\0name';},
  ];
  for(const change of changes){const rows=fixture();change(rows);refused(assess(rows),'INVALID_CAPTURE_SHAPE');}
  for(const bad of [null,{},[],true])refused(assess(bad),'INVALID_CAPTURE_SHAPE');
});

test('metadata drift includes fingerprints, grantability and latent schema reachability',()=>{
  for(const change of [rows=>{rows[7].details.body_md5='b'.repeat(32);},
    rows=>{rows[1].details.grantable=true;},rows=>{rows[8].details.schema_public_usage=true;},
    rows=>{rows[10].details.public_privileges.push('EXECUTE');}]){
    const rows=fixture();change(rows);refused(assess(fixture(),rows),'CAPTURE_DRIFT');
  }
});

test('private names are never copied into either successful or refused reports',()=>{
  const good=assess(fixture());held(good);
  assert.ok(!JSON.stringify(good).includes(fingerprint));
  const bad=fixture();bad[1].details[marker]=marker;held(assess(bad));
  const accessor=fixture();Object.defineProperty(accessor[1],'object',{get(){throw Error(marker);}});
  refused(assess(accessor,fixture()),'INVALID_CAPTURE_SHAPE');
});

test('pure assessment bounds capture size and does not equate a partial catalog with completeness',()=>{
  const oversized=Array(CATALOG_LIMITS.rows+1).fill(fixture()[1]);
  refused(assess(oversized),'CAPTURE_LIMIT_EXCEEDED');
  const scopeOnly=assess([fixture()[0]]);held(scopeOnly);
  assert.equal(scopeOnly.evidenceInternallyConsistent,true);
  assert.equal(scopeOnly.captureCompletenessVerified,false);
});

test('CLI reads private arrays, emits only aggregate HOLD JSON and uses exit 2 for consistency',async()=>{
  await inputs(async({first,second})=>{
    const {status,report}=command(first,second);assert.equal(status,2);
    assert.equal(report.evidenceInternallyConsistent,true);assert.equal(report.counts.rows,19);
    assert.ok(!JSON.stringify(report).includes('public.'));
  });
});

test('CLI refuses duplicate JSON keys, malformed UTF-8 and unsafe or normalized numeric tokens',async()=>{
  await inputs(async({first,second})=>{
    const original=JSON.stringify(fixture());
    for(const source of [
      original.replace('"object":"review"','"object":"ignored","object":"review"'),
      original.replace('"connection_verified":false','"connection_verified":true,"connection_\\u0076erified":false'),
      original.replace('"count":3','"count":9007199254740993'),
      original.replace('"count":3','"count":3.0000000000000001'),
      original.replace('"count":3','"count":3e0'),
      `${original}\n${marker}`,Buffer.from([0x5b,0xc3,0x28,0x5d]),
    ]){
      await writeFile(first,source);const {status,report}=command(first,second);
      assert.equal(status,1);refused(report,'INVALID_JSON_INPUT');
    }
  });
});

test('CLI refuses bounded input violations, directories, symlinks and missing files without path leaks',async()=>{
  await inputs(async({dir,first,second})=>{
    await truncate(first,CATALOG_LIMITS.bytes+1);
    let call=command(first,second);assert.equal(call.status,1);refused(call.report,'INPUT_LIMIT_EXCEEDED');
    await writeFile(first,'['.repeat(CATALOG_LIMITS.depth+2)+'0'+']'.repeat(CATALOG_LIMITS.depth+2));
    call=command(first,second);assert.equal(call.status,1);refused(call.report,'INPUT_LIMIT_EXCEEDED');
    call=command(dir,second);assert.equal(call.status,1);refused(call.report,'INPUT_UNREADABLE');
    const alias=join(dir,`${marker}-alias.json`);await symlink(second,alias);
    call=command(alias,second);assert.equal(call.status,1);refused(call.report,'INPUT_UNREADABLE');
    call=command(join(dir,`${marker}-missing`),second);assert.equal(call.status,1);refused(call.report,'INPUT_UNREADABLE');
  });
});

test('CLI refuses extra arguments and capture drift using exit 1 without raw errors',async()=>{
  await inputs(async({first,second})=>{
    let call=command(first,second,['--provenance',marker]);assert.equal(call.status,1);refused(call.report,'INVALID_ARGUMENTS');
    const changed=fixture();changed.pop();await writeFile(second,JSON.stringify(changed));
    call=command(first,second);assert.equal(call.status,1);refused(call.report,'CAPTURE_DRIFT');
  });
});
