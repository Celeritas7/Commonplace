// Fixed capabilities shared by disposable and prepared review paths.
import {createHash} from 'node:crypto';
import {PREPARED_ROLES,PREPARED_SCHEMA} from './ea-5r2-role-contract.mjs';
import {publishArgs,assignArgs} from './ea-5r6b-packages.mjs';
import {saveContentArgs,transitionContentArgs,validLessonTarget} from './ea-5r6d-content.mjs';
import {validPerformanceCommand,validPerformanceRecord,adminPerformanceArgs} from './ea-5r6e-performance.mjs';
import {validSupplementalCommand} from './ea-5r7-offline-supplemental-contract.mjs';
import {validOriginalCommand,validOriginalAdminQuery} from './ea-5r7-original-contract.mjs';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const digest=s=>createHash('sha256').update(s,'utf8').digest('hex');
const keys=(x,k)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
const mailbox=x=>typeof x==='string'&&x.length<=254&&/^[^@\s]+@[^@\s]+$/.test(x)&&x===x.toLowerCase();
const revision=x=>Number.isInteger(x)&&x>=1&&x<=2147483647;
const id=x=>typeof x==='string'&&uuid.test(x);
export const FIXTURE_ROLES=Object.freeze({admission:'ea_c1_admission',delivery:'ea_c1_delivery',admin:'ea_c1_admin'});
const accessCommand=q=>{
 if(keys(q,['op','id','revision','state'])&&q.op==='disable'&&id(q.id)&&revision(q.revision)&&['suspended','revoked'].includes(q.state))return [q];
 if(!keys(q,['op','id','revision','email','displayName','mask','packageId','version','expiresAt'])||q.op!=='save'||
  !(q.id===null&&q.revision===0||id(q.id)&&revision(q.revision))||!mailbox(q.email)||typeof q.displayName!=='string'||
  q.displayName.length>100||q.displayName!==q.displayName.trim()||/[\u0000-\u001f\u007f]/.test(q.displayName)||
  !Number.isInteger(q.mask)||q.mask<1||q.mask>127||!id(q.packageId)||!revision(q.version)||
  !(q.expiresAt===null||typeof q.expiresAt==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(q.expiresAt)&&Number.isFinite(Date.parse(q.expiresAt))))return null;
 return [q];
};
const actions=Object.freeze({
 preauthManage:{sql:'select ea_c1.manage_learner_access($1::jsonb) value',args:accessCommand},
 preauthHistory:{sql:'select ea_c1.learner_access_history($1::uuid) value',args:d=>keys(d,['id'])&&id(d.id)?[d.id]:null},
 directory:{sql:'select ea_c1.directory() value',args:d=>keys(d,[])?[]:null},
 studioCheck:{sql:'select true value',args:d=>keys(d,[])?[]:null},
 studioSnapshot:{sql:'select ea_c1.studio_snapshot() value',args:d=>keys(d,[])?[]:null},
 packageSnapshot:{sql:'select ea_c1.package_snapshot() value',args:d=>keys(d,[])?[]:null},
 packagePublish:{sql:'select ea_c1.package_publish($1::text,$2::integer,$3::text,$4::text,$5::text) value',args:publishArgs},
 packageAssign:{sql:'select ea_c1.package_assign($1::uuid,$2::integer,$3::uuid,$4::integer) value',args:assignArgs},
 contentSnapshot:{sql:'select ea_c1.content_snapshot() value',args:d=>keys(d,[])?[]:null},
 contentSave:{sql:'select ea_c1.content_save($1::jsonb) value',args:saveContentArgs},
 contentTransition:{sql:'select ea_c1.content_transition($1::jsonb) value',args:transitionContentArgs},
 adminPerformance:{sql:'select ea_c1.admin_performance($1::uuid,$2::jsonb) value',args:adminPerformanceArgs},
 adminOriginalLearning:{sql:'select ea_c1.admin_original_learning($1::uuid,$2::jsonb) value',args:d=>keys(d,['memberId','query'])&&id(d.memberId)&&validOriginalAdminQuery(d.query)?[d.memberId,d.query]:null},
 adminLessonImage:{sql:'select ea_c1.admin_lesson_image($1::jsonb) value',args:d=>d&&typeof d==='object'&&!Array.isArray(d)&&['list','file','put','retire'].includes(d.op)?[d]:null},
 adminSubmission:{sql:'select ea_c1.admin_submission($1::jsonb) value',args:d=>d&&typeof d==='object'&&!Array.isArray(d)&&['list','file','review'].includes(d.op)?[d]:null},
 adminWorkbook:{sql:'select ea_c1.admin_workbook($1::jsonb) value',args:d=>d&&typeof d==='object'&&!Array.isArray(d)&&['snapshot','file','create','edit','put','publish','archive','restore','assign','unassign'].includes(d.op)?[d]:null},
 prepare:{sql:'select ea_c1.prepare_signup($1::text) value',args:d=>keys(d,['email'])&&mailbox(d.email)?[d.email]:null},
 complete:{sql:'select ea_c1.complete_reviewed_signup($1::uuid,$2::integer) value',args:d=>keys(d,['id','revision'])&&id(d.id)&&revision(d.revision)?[d.id,d.revision]:null},
 review:{sql:'select ea_c1.review_signup($1::uuid,$2::integer,$3::text) value',args:d=>keys(d,['id','revision','decision'])&&id(d.id)&&revision(d.revision)&&['withdraw','renew','reapprove'].includes(d.decision)?[d.id,d.revision,d.decision]:null},
 sections:{sql:'select ea_c1.save_sections($1::uuid,$2::integer,$3::text,$4::integer) value',args:d=>keys(d,['id','revision','status','mask'])&&id(d.id)&&revision(d.revision)&&['active','suspended','revoked'].includes(d.status)&&Number.isInteger(d.mask)&&d.mask>=0&&d.mask<=127&&(d.status==='active'||d.mask===0)?[d.id,d.revision,d.status,d.mask]:null},
 window:{sql:'select ea_c1.signup_window($1::integer) value',args:d=>keys(d,['minutes'])&&Number.isInteger(d.minutes)&&d.minutes>=0&&d.minutes<=15?[d.minutes]:null},
 access:{sql:'select ea_c1.save_sections($1::uuid,$2::integer,$3::text,$4::integer) value',args:d=>keys(d,['id','revision','status','section'])&&id(d.id)&&revision(d.revision)&&
  ['active','suspended','revoked'].includes(d.status)&&(d.section===null||d.status==='active'&&d.section==='office.excel')?[d.id,d.revision,d.status,d.section==='office.excel'?127:0]:null}
});
async function value(c,sql,args=[]){
 const r=await c.query(sql,args);
 if(!Array.isArray(r?.rows)||r.rows.length!==1||!Object.hasOwn(r.rows[0],'value'))throw Error('Fixture result mismatch');
 return r.rows[0].value;
}
// Fixed SQL and separate capability transports. Only disposable runners may
// supply this transaction adapter; SET LOCAL ROLE is not a live login proof.
export function createFixtureStore({mode,transaction}){
 if(mode!=='disposable-only'||typeof transaction!=='function')throw Error('Disposable store required');
 return createCapabilityStore(transaction,FIXTURE_ROLES,'ea_c1');
}
// Same fixed operations, distinct candidate namespace and independently held roles.
// No driver, connection string or environment lookup is available in this store.
export function createPreparedStore({mode,transaction}){
 if(mode!=='review-only'||typeof transaction!=='function')throw Error('Review store required');
 return createCapabilityStore(transaction,PREPARED_ROLES,PREPARED_SCHEMA);
}
// Review-only HTTPS path. All existing validation and browser/session digests
// are shared with the SQL store. Admin validation and mutation travel in one
// fixed RPC, never two independent HTTP transactions.
export function createPreparedHttpsStore({mode,invoke}={}){
 if(mode!=='review-only'||typeof invoke!=='function')throw Error('Review HTTPS store required');
 const existing=createCapabilityStore(null,PREPARED_ROLES,PREPARED_SCHEMA,invoke);
 // Step 4 read-only qualification. Hosted stores do not expose this operation.
 return Object.freeze({...existing,learnerOfflineInventory:(b,t)=>invoke('delivery','http_learner_offline_inventory',[digest(b),digest(t)]),
  learnerOfflineSupplementalSync:(b,t,q)=>validSupplementalCommand(q)?invoke('delivery','http_learner_offline_supplemental_sync',[digest(b),digest(t),q]):Promise.resolve(null),
  learnerOfflineOriginalSync:(b,t,q)=>['save','quiz'].includes(q?.op)&&validOriginalCommand(q)?invoke('delivery','http_learner_offline_original_sync',[digest(b),digest(t),q]):Promise.resolve(null),
  // Read-only exact-target recovery of the latest server worksheet revision.
  learnerOfflineOriginalRecover:(b,t,q)=>q?.op==='load'&&validOriginalCommand(q)?invoke('delivery','http_learner_offline_original_recover',[digest(b),digest(t),q]):Promise.resolve(null)});
}
export function createHostedHttpsStore({mode,invoke}={}){
 if(mode!=='hosted-candidate'||typeof invoke!=='function')throw Error('Hosted HTTPS store required');
 return createCapabilityStore(null,PREPARED_ROLES,PREPARED_SCHEMA,invoke);
}
function createCapabilityStore(transaction,roles,namespace,invoke){
 const scopedValue=(c,sql,args)=>value(c,sql.replaceAll('ea_c1.',namespace+'.'),args);
 const run=(role,sql,args)=>invoke
  ?invoke(role,/^select ea_c1\.([a-z_]+)\(/.exec(sql)[1],args)
  :transaction(roles[role],c=>scopedValue(c,sql,args));
 return Object.freeze({
  begin:(s,b,n,v,p)=>run('admission','select ea_c1.flow_start($1::text,$2::text,$3::text,$4::text,$5::text) value',[digest(s),digest(b),n,v,p]),
  consume:(s,b)=>run('admission','select ea_c1.flow_take($1::text,$2::text) value',[digest(s),digest(b)]),
  cancel:b=>run('admission','select ea_c1.flow_cancel($1::text) value',[digest(b)]),
  abandon:(s,b)=>run('admission','select ea_c1.flow_abandon($1::text,$2::text) value',[digest(s),digest(b)]),
  learnerLogin:(s,b,e,sub,t)=>run('admission','select ea_c1.flow_finish_learner($1::text,$2::text,$3::text,$4::text,$5::text) value',[digest(s),digest(b),e,sub,digest(t)]),
  learnerCheck:(b,t)=>run('delivery','select ea_c1.http_learner_check($1::text,$2::text) value',[digest(b),digest(t)]),
  learnerSections:(b,t)=>run('delivery','select ea_c1.http_learner_sections($1::text,$2::text) value',[digest(b),digest(t)]),
  learnerPackage:(b,t)=>run('delivery','select ea_c1.http_learner_package($1::text,$2::text) value',[digest(b),digest(t)]),
  learnerContent:(b,t,n,lesson)=>validLessonTarget(n,lesson)&&lesson!==''?run('delivery','select ea_c1.http_learner_content($1::text,$2::text,$3::integer,$4::text) value',[digest(b),digest(t),n,lesson]):Promise.resolve(null),
  learnerPerformance:(b,t,q)=>validPerformanceCommand(q)?run('delivery','select ea_c1.http_learner_performance($1::text,$2::text,$3::jsonb) value',[digest(b),digest(t),q]):Promise.resolve(null),
  learnerOriginalLearning:(b,t,q)=>validOriginalCommand(q)?run('delivery','select ea_c1.http_learner_original_learning($1::text,$2::text,$3::jsonb) value',[digest(b),digest(t),q]):Promise.resolve(null),
  learnerOfflineSnapshot:(b,t)=>run('delivery','select ea_c1.http_learner_offline_snapshot($1::text,$2::text) value',[digest(b),digest(t)]),
  learnerOfflineSync:(b,t,owner,pkg,pv,q)=>id(owner)&&id(pkg)&&revision(pv)&&validPerformanceRecord(q)?run('delivery','select ea_c1.http_learner_offline_sync($1::text,$2::text,$3::uuid,$4::uuid,$5::integer,$6::jsonb) value',[digest(b),digest(t),owner,pkg,pv,q]):Promise.resolve(null),
  learnerLessonImage:(b,t,q)=>q&&typeof q==='object'&&!Array.isArray(q)&&['list','file'].includes(q.op)?run('delivery','select ea_c1.http_learner_lesson_image($1::text,$2::text,$3::jsonb) value',[digest(b),digest(t),q]):Promise.resolve(null),
  learnerSubmission:(b,t,q)=>q&&typeof q==='object'&&!Array.isArray(q)&&['list','file','submit'].includes(q.op)?run('delivery','select ea_c1.http_learner_submission($1::text,$2::text,$3::jsonb) value',[digest(b),digest(t),q]):Promise.resolve(null),
  learnerWorkbook:(b,t,q)=>q&&typeof q==='object'&&!Array.isArray(q)&&['list','file'].includes(q.op)?run('delivery','select ea_c1.http_learner_workbook($1::text,$2::text,$3::jsonb) value',[digest(b),digest(t),q]):Promise.resolve(null),
  learnerClose:t=>run('delivery','select ea_c1.close_session($1::text) value',[digest(t)]),
  adminLogin:(s,b,t)=>run('admin','select ea_c1.flow_finish_admin($1::text,$2::text,$3::text) value',[digest(s),digest(b),digest(t)]),
  adminClose:t=>run('admin','select ea_c1.admin_close($1::text) value',[digest(t)]),
  adminAction:(b,t,op,data)=>{
   if(!Object.hasOwn(actions,op))throw Error('Unknown operation');
   const a=actions[op],args=a.args(data);
   if(args===null)return Promise.resolve({allowed:false,invalid:true});
   if(invoke)return invoke('admin','admin_action',[digest(b),digest(t),op==='access'?'sections':op,args]);
   return transaction(roles.admin,async c=>{
    if(await scopedValue(c,'select ea_c1.http_admin_check($1::text,$2::text) value',[digest(b),digest(t)])!==true)return {allowed:false};
    return {allowed:true,value:await scopedValue(c,a.sql,args)};
   });
  }
 });
}
