// Disposable R4-4 server fixture. No hosted endpoint, credentials or deployment.
// The adapter only needs query(sql, parameters) -> {rows} and exec(sql).
import {readFile,readdir} from "node:fs/promises";
import {PGlite} from "@electric-sql/pglite";
import {storageFixture} from "./storage-fixture.mjs";
import {users,access} from "./acceptance-fixture.mjs";
import {exampleBundle} from "../content/examples.mjs";
import {progressIdentity} from "../content/contracts.mjs";
import {canonicalRecordJSON,adaptLegacyAssignedAttempt} from "../learning-records/record-contracts.mjs";
import {createFormulaEvent} from "../learning-records/typed-events.mjs";
import {appendCalculation} from "../../Office_work/Excel_study/calculation-history.mjs";

export {users};
export const CANDIDATE_SQL=new URL("../learning-records/server/central-journal-candidate.sql",import.meta.url);
export const APPEND_SQL="select public.cp_service_learning_append($1,$2,$3,$4,$5::jsonb) data";
export const READ_SQL="select public.cp_service_learning_read($1,$2,$3,$4,$5::jsonb,$6::jsonb,$7::bigint,$8::bigint,$9,$10) data";
export const eventId=n=>"30000000-0000-4000-8000-"+String(n).padStart(12,"0");
export const entry=sealed=>({event_id:sealed.record.event_id.toLowerCase(),digest:sealed.digest,
  canonical_record:canonicalRecordJSON(sealed.record),target:structuredClone(sealed.record.target),
  kind:sealed.record.kind,source_type:sealed.record.source_type});

async function installBase(db){
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    alter default privileges in schema public grant all on tables to anon,authenticated,service_role;
    alter default privileges grant execute on functions to anon,authenticated,service_role;
    create schema auth;
    create table auth.users(id uuid primary key,email_confirmed_at timestamptz,email text);
    create function auth.uid() returns uuid language sql stable as
      $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema public,auth to anon,authenticated;
    grant execute on function auth.uid() to anon,authenticated;
  `);
  for(const [name,id] of Object.entries(users))await db.query("insert into auth.users values($1,now(),$2)",[id,name+"@example.invalid"]);
  await db.exec(storageFixture);
  for(const file of (await readdir(new URL("../supabase/migrations/",import.meta.url))).sort())
    await db.exec(await readFile(new URL("../supabase/migrations/"+file,import.meta.url),"utf8"));
}

export async function prepareCentralTransportDatabase(db,{namespace="r44-database-fixture"}={}){
  await installBase(db);
  await db.exec(await readFile(CANDIDATE_SQL,"utf8"));
  await db.query("select cp_private.bootstrap_owner($1)",[users.admin]);
  const {as,scalar}=access(db);
  for(const user of [users.a,users.b]){
    await as(users.admin,"select cp_set_learner($1,'active','Synthetic journal learner')",[user]);
    await as(users.admin,"select cp_set_section_grant($1,'office.excel','allow')",[user]);
  }
  const targets=new Map();
  async function seedMaterial({owners=[users.a],variant="trade",materialType="practice",versionLexeme}={}){
    const bundle=exampleBundle(variant),version=versionLexeme===undefined?1:Number(versionLexeme);
    for(const name of ["lesson","concept","scenario","dataset"])bundle[name].version=version;
    for(const name of ["concept_ref","scenario_ref","dataset_ref"])bundle.lesson[name].version=version;
    const payload={schema_version:1,section_id:"office.excel",
      title:"Synthetic journal "+variant,material_type:materialType,content:{format:"bundle",bundle}},
      raw=versionLexeme===undefined?JSON.stringify(payload):JSON.stringify(payload).replaceAll('"version":'+version,'"version":'+versionLexeme);
    const id=await scalar(users.admin,"select cp_admin_material_save(null,0,$1::jsonb) data",[raw]);
    await as(users.admin,"select cp_admin_material_transition($1,1,'published',true)",[id]);
    await as(users.admin,"select cp_admin_material_assign($1,2,$2)",[id,{learners:owners,groups:[],excluded:[],release_answers:false}]);
    const material={id,version:1,payload,publication_state:"published",owner_id:owners[0]},
      assignment={schema_version:1,kind:"assignment",id:"material."+id,version:1,section_id:"office.excel",
        lesson_ref:{id:bundle.lesson.id,version:bundle.lesson.version},status:"assigned"},activityId="sum",
      scope={kind:"central",namespace,owner_id:owners[0]},
      ref=value=>({id:value.id,version:value.version}),
      target={material_id:id,material_version:1,assignment_ref:ref(assignment),lesson_ref:ref(bundle.lesson),
        concept_ref:ref(bundle.concept),scenario_ref:ref(bundle.scenario),dataset_ref:ref(bundle.dataset),activity_id:activityId,
        progress_identity:await progressIdentity(assignment,bundle,activityId)};
    targets.set(id,target);
    await db.exec("reset role");
    return {material,assignment,bundle,activityId,scope,target};
  }
  const source=await seedMaterial(),{scope,target}=source;
  let nextId=1;
  async function makeEvent(n=nextId++,options={}){
    return createFormulaEvent(options.scope??scope,{eventId:options.eventId??eventId(n),target:options.target??target,
      activity:"free",runtimeRef:{id:"assigned-sum",version:1},rubricRef:null,
      submittedAt:options.submittedAt??"2026-12-05T01:02:03.000Z",
      evidence:options.evidence??{values:["12","8","5"],formula:"=SUM(B2:B4)",tool_state:null},
      calculation:options.calculation??{accepted:true,result:25,error:null}});
  }
  async function makeLegacy(n=nextId++,options={}){
    const exact=options.source??source;
    const original=options.original??appendCalculation([],options.values??["12","8","5"],options.formula??" =SUM( B2:B4 ) ",
      {id:eventId(n),submittedAt:"2026-12-05T01:02:03.000Z"})[0];
    return adaptLegacyAssignedAttempt({scope:options.scope??exact.scope,material:{id:exact.material.id,version:exact.material.version},
      assignment:exact.assignment,bundle:exact.bundle,activityId:exact.activityId,
      originalProgressIdentity:exact.target.progress_identity,attempt:original});
  }
  const service=async(sql,params=[])=>{
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub','',false)");
    await db.exec("set role service_role");
    try{return await db.query(sql,params);}finally{await db.exec("reset role");}
  };
  const appendParameters=(events,options={})=>[options.owner??scope.owner_id,
    options.expectedOwner??options.owner??scope.owner_id,options.namespace??namespace,options.materialId??target.material_id,
    JSON.stringify(events.map(value=>value?.record?entry(value):value))];
  const readParameters=(options={})=>[options.owner??scope.owner_id,options.expectedOwner??options.owner??scope.owner_id,
    options.namespace??namespace,options.materialId??target.material_id,
    JSON.stringify(options.target??targets.get(options.materialId??target.material_id)),
    options.authorization==null?null:JSON.stringify(options.authorization),options.after??"0",options.upper??null,
    options.limit??64,options.maxBytes??524288];
  const append=async(events,options={})=>(await service(APPEND_SQL,appendParameters(events,options))).rows[0].data;
  const read=async(options={})=>(await service(READ_SQL,readParameters(options))).rows[0].data;
  return {db,users,...source,entry,makeEvent,makeLegacy,as,scalar,service,seedMaterial,
    appendParameters,readParameters,append,read};
}

export async function createCentralTransportDatabase(options){
  const db=new PGlite();
  try{return await prepareCentralTransportDatabase(db,options);}catch(error){await db.close();throw error;}
}
