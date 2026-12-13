import {test} from 'node:test';
import assert from 'node:assert/strict';
import {planPreservation,summarizePreservation} from '../acceptance/ea-5r2-preservation-plan.mjs';

const role=(oid,name,extra={})=>({oid,name,superuser:false,login:false,inherit:true,bypass_rls:false,...extra});
const acl=(grantee,privilege,grantor='postgres',grantable=false)=>({grantee,grantor,privilege,grantable});
function witness(){
 const roles=[role(10,'postgres',{superuser:true,login:true,bypass_rls:true}),
  role(20000,'incumbent_app'),role(20001,'incumbent_parent'),role(20002,'incumbent_child'),role(20003,'incumbent quoted')];
 const matrix=(kind,name,privilege,independent)=>({kind,name,privilege,
  principals:roles.map(r=>({role:r.name,effective:true,independent:independent.includes(r.name)}))});
 return {version:1,status:'HOLD_METADATA_ONLY',database:'postgres',server_version:170006,roles,
  memberships:[{role:'incumbent_parent',member:'incumbent_child',grantor:'postgres',admin:false,inherit:true,set:true}],
  schemas:[{name:'fenced_public',owner:'postgres',explicit_acl:true,acl:[
   acl('postgres','USAGE'),acl('postgres','CREATE'),acl('incumbent_parent','USAGE'),acl(null,'USAGE')
  ]},{name:'fenced_network',owner:'postgres',explicit_acl:true,acl:[
   acl('postgres','USAGE'),acl('postgres','CREATE'),acl(null,'USAGE')
  ]}],
  database_acl:{name:'postgres',owner:'postgres',explicit_acl:true,acl:[
   acl('postgres','CONNECT'),acl('postgres','CREATE'),acl('postgres','TEMPORARY'),acl(null,'CONNECT'),acl(null,'TEMPORARY')
  ]},
  matrix:[matrix('schema','fenced_public','USAGE',['postgres','incumbent_parent','incumbent_child']),
   matrix('schema','fenced_network','USAGE',['postgres']),matrix('database','postgres','TEMPORARY',['postgres'])]};
}
const plan=(a,b=a)=>planPreservation(a,b,{mode:'review-only'});
test('EA-5R2 preservation planner: complete structured draft, independent grants retained, exact inverse and private summary',()=>{
 const a=witness(),p=plan(a,structuredClone(a));
 assert.equal(p.completeDraft,true);assert.equal(p.targetCount,3);assert.equal(p.plannedTargetCount,3);
 assert.equal(p.executionAllowed,false);assert.equal(p.hostedPrivilegeClosureVerified,false);
 const schema=p.targets.find(x=>x.name==='fenced_public');
 assert.deepEqual(schema.addRecipients,['incumbent quoted','incumbent_app']);
 assert.ok(p.targets.some(t=>t.name==='fenced_network'));
 assert.ok(p.targets.some(t=>t.kind==='database'&&t.privilege==='TEMPORARY'));
 assert.ok(p.forward.every(o=>o.privilege!=='CONNECT'));
 const state=new Map();
 const k=o=>JSON.stringify([o.kind,o.name,o.privilege,o.recipient]);
 for(const o of [...a.schemas.map(s=>({kind:'schema',...s})),{kind:'database',...a.database_acl}])
  for(const g of o.acl)state.set(k({...o,privilege:g.privilege,recipient:g.grantee}),g.grantable);
 const original=[...state].sort();
 function apply(ops){
  for(const o of ops){
   const id=k(o);
   if(o.operation==='grant'){assert.equal(state.has(id),false);state.set(id,false);}
   else{assert.equal(o.operation,'revoke');assert.equal(state.delete(id),true);}
  }
 }
 apply(p.forward);
 assert.equal(state.has(k({kind:'database',name:'postgres',privilege:'CONNECT',recipient:null})),true);
 assert.equal(state.has(k({kind:'schema',name:'fenced_public',privilege:'USAGE',recipient:'incumbent_parent'})),true);
 apply(p.reverse);
 assert.deepEqual([...state].sort(),original);
 assert.doesNotMatch(JSON.stringify(summarizePreservation(p)),/incumbent_app|fenced_network|fenced_public/);
});
test('EA-5R2 preservation planner rejects drift, omitted roles/targets, collisions, default ACL and grant-chain ambiguity',()=>{
 const a=witness();
 assert.equal(plan(a).completeDraft,true,'valid base witness required');
 assert.equal(planPreservation(a,a,{mode:'production'}).executionAllowed,false);
 assert.equal(plan(a).executionAllowed,false);
 const invalid=mutate=>{const b=structuredClone(a);mutate(b);return plan(b);};
 for(const mutate of [b=>b.matrix.pop(),b=>b.matrix[0].principals.pop(),
  b=>{b.roles[0].oid=String(b.roles[0].oid);},b=>{b.roles[0].oid=4294967296;},
  b=>{b.matrix[0].principals[0].independent=false;},b=>{b.matrix[0].principals[0].effective=false;}])
  assert.deepEqual(invalid(mutate).reasons,['INVALID_CAPTURE']);
 const stale=structuredClone(a);stale.roles[0].login=!stale.roles[0].login;
 assert.equal(plan(stale).completeDraft,true);
 assert.deepEqual(plan(a,stale).reasons,['CAPTURE_DRIFT']);
 for(const mutate of [b=>{b.database_acl.explicit_acl=false;},
  b=>{b.schemas[0].acl.find(g=>g.grantee===null).grantable=true;},
  b=>{b.schemas[0].acl.find(g=>g.grantee===null).grantor='incumbent_app';}]){
  const blocked=invalid(mutate);assert.equal(blocked.completeDraft,false);
  assert.deepEqual(blocked.forward,[]);assert.deepEqual(blocked.reverse,[]);
 }
 const collision=structuredClone(a);
 collision.roles.push(role(21000,'cp_excel_admin'));
 for(const m of collision.matrix)m.principals.push({role:'cp_excel_admin',effective:true,independent:false});
 assert.deepEqual(plan(collision).reasons,['CANDIDATE_COLLISION']);
 const namespace=structuredClone(a);namespace.schemas.push({name:'cp_excel_private',owner:'postgres',explicit_acl:true,acl:[]});
 assert.deepEqual(plan(namespace).reasons,['CANDIDATE_COLLISION']);
});
