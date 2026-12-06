// Inactive server transport candidate. No connection is opened here. The
// selected host must come from exact separately reviewed Connect-panel evidence.
import {createHash} from 'node:crypto';
import {PREPARED_ROLES,PREPARED_SCHEMA} from './ea-5r2-role-contract.mjs';
export const PROJECT_REF='wylxvmkcrexwfpjpbhyy';
const FIXTURE_ROLES=Object.freeze({admission:'ea_c1_admission',delivery:'ea_c1_delivery',admin:'ea_c1_admin'});
const keys=(x,k)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
const sha=b=>createHash('sha256').update(b).digest('hex');
const unavailable=()=>Error('EA_RUNTIME_UNAVAILABLE');
const require=(condition)=>{if(!condition)throw unavailable();};
export function preparedPoolOptions({mode,review,ca,passwords,env=process.env}={}){
 require(mode==='review-only'&&keys(review,['projectRef','host','port','database','caSha256'])&&review.projectRef===PROJECT_REF&&
  typeof review.host==='string'&&/^[a-z0-9][a-z0-9-]{0,62}\.pooler\.supabase\.com$/.test(review.host)&&
  review.port===6543&&review.database==='postgres'&&/^[0-9a-f]{64}$/.test(review.caSha256??''));
 // Ambient libpq defaults must never replace target, TLS, role or startup parameters.
 require(env&&typeof env==='object'&&!Object.keys(env).some(k=>/^PG[A-Z_]/.test(k)&&env[k]!==undefined&&env[k]!=='')&&env.NODE_TLS_REJECT_UNAUTHORIZED!=='0');
 require(typeof ca==='string'&&ca.length<65536&&ca.startsWith('-----BEGIN CERTIFICATE-----')&&sha(ca)===review.caSha256);
 require(keys(passwords,Object.keys(PREPARED_ROLES))&&Object.values(passwords).every(p=>typeof p==='string'&&/^[a-f0-9]{64}$/.test(p))&&new Set(Object.values(passwords)).size===3);
 return Object.fromEntries(Object.entries(PREPARED_ROLES).map(([cap,role])=>[role,{
  host:review.host,port:6543,database:'postgres',user:role+'.'+PROJECT_REF,password:passwords[cap],
  ssl:{ca,rejectUnauthorized:true,servername:review.host,minVersion:'TLSv1.2'},sslnegotiation:'postgres',
  application_name:'cp-excel-'+cap,connectionTimeoutMillis:2000,query_timeout:6000,
  max:1,min:0,idleTimeoutMillis:2000,keepAlive:true,allowExitOnIdle:false
 }]));
}
// Exact SQL capability vocabulary. No SQL text, identifier, statement name,
// query-mode choice or search path can come from an HTTP request.
const calls={
 admission:{flow_start:'$1::text,$2::text,$3::text,$4::text,$5::text',flow_take:'$1::text,$2::text',flow_cancel:'$1::text',
  flow_abandon:'$1::text,$2::text',flow_finish_learner:'$1::text,$2::text,$3::text,$4::text,$5::text'},
 delivery:{http_learner_check:'$1::text,$2::text',http_learner_sections:'$1::text,$2::text',http_learner_package:'$1::text,$2::text',close_session:'$1::text'},
 admin:{flow_finish_admin:'$1::text,$2::text,$3::text',admin_close:'$1::text',http_admin_check:'$1::text,$2::text',
  directory:'',studio_snapshot:'',package_snapshot:'',package_publish:'$1::text,$2::integer,$3::text,$4::text,$5::text',package_assign:'$1::uuid,$2::integer,$3::uuid,$4::integer',prepare_signup:'$1::text',complete_reviewed_signup:'$1::uuid,$2::integer',
  review_signup:'$1::uuid,$2::integer,$3::text',save_sections:'$1::uuid,$2::integer,$3::text,$4::integer',signup_window:'$1::integer'}
};
const identitySQL="select session_user::text session_name,current_user::text effective_name,current_database()::text database_name, "+
 "(r.rolcanlogin and not(r.rolinherit or r.rolsuper or r.rolcreatedb or r.rolcreaterole or r.rolreplication or r.rolbypassrls)) safe_role, "+
 "not exists(select 1 from pg_catalog.pg_auth_members m where r.oid in(m.member,m.roleid)) no_memberships, "+
 "not pg_catalog.has_database_privilege(current_user,current_database(),'CREATE,TEMPORARY') no_temp_or_create, "+
 "not exists(select 1 from pg_catalog.pg_namespace n where n.nspname !~ '^pg_' and n.nspname not in ('information_schema',$1::text) "+
 "and pg_catalog.has_schema_privilege(current_user,n.oid,'USAGE,CREATE')) no_foreign_schema "+
 "from pg_catalog.pg_roles r where r.rolname=current_user";
const controls=['set local search_path = pg_catalog','set local statement_timeout = 3000','set local lock_timeout = 1000','set local idle_in_transaction_session_timeout = 5000'];
export function createCapabilityTransport({mode,pools,execute}={}){
 const fixture=mode==='disposable-only';
 require(fixture||mode==='review-only');
 require(execute===undefined||fixture&&typeof execute==='function');
 const roles=fixture?FIXTURE_ROLES:PREPARED_ROLES,namespace=fixture?'ea_c1':PREPARED_SCHEMA,database=fixture?'ea_connection_fixture':'postgres';
 require(keys(pools,Object.values(roles))&&Object.values(pools).every(p=>p&&typeof p.connect==='function')&&new Set(Object.values(pools)).size===3);
 const held=Object.freeze({...pools});
 const run=execute??((client,text,values)=>client.query({text,values}));
 const allowed=Object.fromEntries(Object.entries(roles).map(([cap,role])=>[role,new Map([
  ...Object.entries(calls[cap]).map(([name,args])=>['select '+namespace+'.'+name+'('+args+') value',args?args.split(',').length:0]),
  ...(cap==='admin'?[['select true value',0]]:[])
 ])]));
 return async(role,operation)=>{
  require(Object.hasOwn(allowed,role)&&typeof operation==='function');
  let client,active=false,failed=false,busy=false,destroy=false;
  try{
   client=await held[role].connect();
   await run(client,'begin',[]);
   for(const control of controls)await run(client,control,[]);
   const result=await run(client,identitySQL,[namespace]),r=result?.rows?.[0];
   require(result?.rows?.length===1&&r.session_name===role&&r.effective_name===role&&r.database_name===database&&
    r.safe_role===true&&r.no_memberships===true&&r.no_temp_or_create===true&&r.no_foreign_schema===true);
   active=true;
   const guarded=Object.freeze({query:async(text,values=[])=>{
    if(!active||busy||typeof text!=='string'||!allowed[role].has(text)||!Array.isArray(values)||values.length!==allowed[role].get(text)){
     failed=true;throw unavailable();
    }
    busy=true;
    try{return await run(client,text,values);}
    catch{failed=true;throw unavailable();}
    finally{busy=false;}
   }});
   const output=await operation(guarded);
   active=false;if(busy)destroy=true;require(!failed&&!busy);
   const commit=await run(client,'commit',[]);
   require(commit?.command==='COMMIT');
   return output;
  }catch{
   active=false;
   if(client&&!destroy){try{await run(client,'rollback',[]);}catch{destroy=true;}}
   throw unavailable();
  }finally{
   active=false;
   if(client)try{client.release(destroy);}catch{throw unavailable();}
  }
 };
}
