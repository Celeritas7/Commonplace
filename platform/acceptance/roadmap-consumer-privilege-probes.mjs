// Synthetic fixtures only. Used by both PGlite and the disposable local
// Supabase acceptance runner, before candidate 22 is installed.
import assert from 'node:assert/strict';

const tables=['roadmap_answer_receipts','roadmap_study_report_receipts','roadmap_study_report_pairs','roadmap_study_sources'];
const oldPrivileges='SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER';
const roles=['anon','authenticated','service_role'];
const allPrivileges=oldPrivileges+',MAINTAIN';
const columnPrivileges='SELECT,INSERT,UPDATE,REFERENCES';
const parent='fixture_c1_receipt_parent';
const q=t=>'ga_private.'+t;

// Snapshot actual rows, table and column ACLs, and existing/new consumer
// objects (including the old RPC grants) before and after each rejection.
const snapshotSql=`select jsonb_build_object(
 'relations',(select coalesce(jsonb_agg(jsonb_build_array(c.relname,c.relkind,c.relowner,c.relrowsecurity,c.relacl) order by c.relname),'[]')
  from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='ga_private' and c.relname like 'roadmap_%'),
 'columns',(select coalesce(jsonb_agg(jsonb_build_array(c.relname,a.attnum,a.attname,a.attacl) order by c.relname,a.attnum),'[]')
  from pg_class c join pg_namespace n on n.oid=c.relnamespace join pg_attribute a on a.attrelid=c.oid
  where n.nspname='ga_private' and c.relname like 'roadmap_%' and a.attnum>0 and not a.attisdropped),
 'functions',(select coalesce(jsonb_agg(jsonb_build_array(n.nspname,p.proname,p.oid::regprocedure::text,p.proacl,p.proconfig,p.prosecdef,md5(p.prosrc)) order by n.nspname,p.proname,p.oid),'[]')
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where (n.nspname='public' and p.proname like 'ga_roadmap_%') or (n.nspname='ga_private' and p.proname like 'roadmap_%')),
 'rows',jsonb_build_object(${tables.map(t=>"'"+t+"',(select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]') from "+q(t)+" r)").join(',')})
)::text as snapshot`;

function grantCase(table,privilege,grantee='authenticated',columns=[],options={}){
 const name=q(table),clause=privilege+(columns.length?' ('+columns.join(',')+')':'');
 const role=options.probeRole??grantee;
 const inquiry=columns.length
  ? "has_column_privilege('"+role+"','"+name+"','"+columns[0]+"','"+privilege+(options.grantable?' WITH GRANT OPTION':'')+"')"
  : "has_table_privilege('"+role+"','"+name+"','"+privilege+(options.grantable?' WITH GRANT OPTION':'')+"')";
 return {table,label:name+' '+clause+' to '+grantee+(options.grantable?' WITH GRANT OPTION':''),
  setup:(options.setup??'')+'grant '+clause+' on table '+name+' to '+grantee+(options.grantable?' with grant option':'')+';',
  cleanup:'revoke '+clause+' on table '+name+' from '+grantee+';'+(options.cleanup??''),
  inquiry,role,legacyMiss:options.legacyMiss??false};
}

export async function verifyConsumerPrivilegeDrift({exec,scalar,install,rollback}){
 const cases=[];
 for(const table of tables){
  cases.push(grantCase(table,'REFERENCES','authenticated',table===tables[0]?['auth_user_id','request_id']:['auth_user_id'],{legacyMiss:true}));
  cases.push(grantCase(table,'UPDATE','authenticated',[table===tables[0]?'outcome':'auth_user_id'],{legacyMiss:true}));
  cases.push(grantCase(table,'MAINTAIN','authenticated',[],{legacyMiss:true}));
 }
 cases.push(
  grantCase(tables[0],'SELECT'),
  grantCase(tables[1],'SELECT','public',['auth_user_id'],{probeRole:'anon',legacyMiss:true}),
  grantCase(tables[2],'INSERT','service_role',['auth_user_id'],{grantable:true,legacyMiss:true}),
  grantCase(tables[3],'MAINTAIN','anon',[],{grantable:true,legacyMiss:true}),
  grantCase(tables[0],'REFERENCES',parent,['auth_user_id'],{probeRole:'authenticated',legacyMiss:true,
   setup:'create role '+parent+';grant '+parent+' to authenticated with inherit true;',
   cleanup:'revoke '+parent+' from authenticated;drop role '+parent+';'}),
  grantCase(tables[1],'SELECT',parent,[],{probeRole:'authenticated',
   setup:'create role '+parent+';grant '+parent+' to authenticated with inherit true;',
   cleanup:'revoke '+parent+' from authenticated;drop role '+parent+';'})
 );
 for(const c of cases){
  await exec(c.setup);
  // Positive control: the grant is actually effective before trying the candidate.
  assert.equal(await scalar('select ('+c.inquiry+')::text'), 'true',c.label);
  assert.equal(await scalar("select has_table_privilege('"+c.role+"','"+q(c.table)+"','"+oldPrivileges+"')::text"),String(!c.legacyMiss),'legacy guard control: '+c.label);
  const before=await scalar(snapshotSql);
  try{
   await assert.rejects(install,e=>String(e.message).includes('review private consumer grant: '+c.table),c.label);
  }finally{await rollback();}
  assert.equal(await scalar(snapshotSql),before,'rejection must leave ACLs, rows and objects unchanged: '+c.label);
  assert.equal(await scalar('select ('+c.inquiry+')::text'),'true','rejection must not revoke drift: '+c.label);
  await exec(c.cleanup);
 }
 // The original private state is restored, so the normal candidate and its
 // existing receive/acknowledge acceptance can run with no drift.
 for(const t of tables)for(const role of roles){
  assert.equal(await scalar("select (has_table_privilege('"+role+"','"+q(t)+"','"+allPrivileges+"') or has_any_column_privilege('"+role+"','"+q(t)+"','"+columnPrivileges+"'))::text"),'false','clean baseline: '+t+' '+role);
 }
}
