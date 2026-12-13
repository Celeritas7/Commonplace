// Offline review-only planner for the targeted metadata supplement.
// Outputs structured deltas, never executable hosted SQL. No network/DB driver.
import {createHash} from 'node:crypto';
import {PREPARED_OWNER,PREPARED_ROLES,PREPARED_SCHEMA} from './ea-5r2-role-contract.mjs';
const candidateRoles=[PREPARED_OWNER,...Object.values(PREPARED_ROLES)];
const sha=x=>createHash('sha256').update(x).digest('hex');
const exact=(x,fields)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===fields.length&&fields.every(k=>Object.hasOwn(x,k));
const name=x=>typeof x==='string'&&x.length>0&&x.isWellFormed()&&!/[\x00-\x1f\x7f]/.test(x)&&Buffer.byteLength(x,'utf8')<=63;
const bool=x=>typeof x==='boolean';
const unique=(a,key)=>new Set(a.map(key)).size===a.length;
const sort=(a,b)=>a<b?-1:a>b?1:0;
const canonical=x=>Array.isArray(x)?'['+x.map(canonical).join(',')+']':
 x!==null&&typeof x==='object'?'{'+Object.keys(x).sort(sort).map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}':JSON.stringify(x);
const key=(kind,n,p)=>JSON.stringify([kind,n,p]);
const safe=()=>Error('EA_PRESERVATION_CAPTURE_INVALID');
const require=x=>{if(!x)throw safe();};
const limits={roles:512,schemas:256,grants:16384,memberships:16384,bytes:16*1024*1024};
function check(c){
 require(exact(c,['version','status','database','server_version','roles','memberships','schemas','database_acl','matrix'])&&
  c.version===1&&c.status==='HOLD_METADATA_ONLY'&&name(c.database)&&Number.isInteger(c.server_version)&&c.server_version>=160000);
 require(Array.isArray(c.roles)&&c.roles.length>=1&&c.roles.length<=limits.roles&&
  c.roles.every(r=>exact(r,['oid','name','superuser','login','inherit','bypass_rls'])&&Number.isSafeInteger(r.oid)&&r.oid>0&&r.oid<=4294967295&&name(r.name)&&
   ['superuser','login','inherit','bypass_rls'].every(k=>bool(r[k])))&&unique(c.roles,r=>r.name)&&unique(c.roles,r=>r.oid));
 const roleNames=new Set(c.roles.map(r=>r.name));
 require(Array.isArray(c.memberships)&&c.memberships.length<=limits.memberships&&c.memberships.every(m=>
  exact(m,['role','member','grantor','admin','inherit','set'])&&['role','member','grantor'].every(k=>roleNames.has(m[k]))&&
  ['admin','inherit','set'].every(k=>bool(m[k])))&&unique(c.memberships,m=>key(m.role,m.member,m.grantor)));
 const object=(o,kind)=>{
  const allowed=kind==='schema'?['USAGE','CREATE']:['CONNECT','CREATE','TEMPORARY'];
  return exact(o,['name','owner','explicit_acl','acl'])&&name(o.name)&&roleNames.has(o.owner)&&bool(o.explicit_acl)&&
   Array.isArray(o.acl)&&o.acl.length<=limits.grants&&o.acl.every(g=>exact(g,['grantee','grantor','privilege','grantable'])&&
    (g.grantee===null||roleNames.has(g.grantee))&&roleNames.has(g.grantor)&&allowed.includes(g.privilege)&&bool(g.grantable))&&
   unique(o.acl,g=>key(g.grantee,g.grantor,g.privilege));
 };
 require(Array.isArray(c.schemas)&&c.schemas.length<=limits.schemas&&c.schemas.every(o=>object(o,'schema')&&!o.name.startsWith('pg_')&&o.name!=='information_schema')&&
  unique(c.schemas,o=>o.name)&&object(c.database_acl,'database')&&c.database_acl.name===c.database);
 const objects=[...c.schemas.map(o=>({kind:'schema',...o})),{kind:'database',...c.database_acl}];
 const targets=new Map();
 for(const o of objects){
  for(const g of o.acl.filter(g=>g.grantee===null&&g.privilege!=='CONNECT')){
   const k=key(o.kind,o.name,g.privilege);
   require(!targets.has(k));targets.set(k,{object:o,publicGrant:g});
  }
 }
 require(Array.isArray(c.matrix)&&c.matrix.length===targets.size&&unique(c.matrix,m=>key(m.kind,m.name,m.privilege)));
 for(const m of c.matrix){
  require(exact(m,['kind','name','privilege','principals'])&&targets.has(key(m.kind,m.name,m.privilege))&&
   Array.isArray(m.principals)&&m.principals.length===c.roles.length&&unique(m.principals,p=>p.role)&&
   m.principals.every(p=>exact(p,['role','effective','independent'])&&roleNames.has(p.role)&&p.effective===true&&bool(p.independent)));
  // SQL observations of effective and independent authority are not proof of
  // provenance. Still reject contradictions with obvious independent grants.
  const {object:o}=targets.get(key(m.kind,m.name,m.privilege));
  for(const p of m.principals){
   const r=c.roles.find(x=>x.name===p.role);
   if(r.superuser||o.acl.some(g=>g.grantee===p.role&&g.privilege===m.privilege))require(p.independent);
  }
 }
 const encoded=canonical(c);
 require(Buffer.byteLength(encoded)<=limits.bytes);
 return {digest:sha(encoded),targets,roleNames};
}
const hold=(reasons,extra={})=>Object.freeze({status:'HOLD_REVIEW_ONLY',reasons:Object.freeze(reasons),...extra,
 provenanceVerified:false,hostedPrivilegeClosureVerified:false,coreExtensionClosureVerified:false,
 anonymousExposureVerified:false,managedRoleGrantabilityVerified:false,recoveryVerified:false,
 tlsVerified:false,executionAllowed:false,installationAllowed:false,deploymentAllowed:false,activationAllowed:false});
export function planPreservation(first,second,{mode}={}){
 if(mode!=='review-only')return hold(['REVIEW_MODE_REQUIRED']);
 let a,b;
 try{a=check(first);b=check(second);}catch{return hold(['INVALID_CAPTURE']);}
 if(a.digest!==b.digest)return hold(['CAPTURE_DRIFT']);
 if(candidateRoles.some(r=>a.roleNames.has(r))||first.schemas.some(s=>s.name===PREPARED_SCHEMA))
  return hold(['CANDIDATE_COLLISION'],{captureSha256:a.digest});
 const reasons=['REVIEW_EXISTING_PRIVATE_C2_AND_SOURCE_EVIDENCE','VERIFY_MANAGED_ROLE_GRANTABILITY_AND_FUTURE_ROLE_POLICY',
  'VERIFY_CORE_EXTENSION_AND_INDIRECT_AUTHORITY','VERIFY_ANONYMOUS_API_EXPOSURE','VERIFY_EXACT_RECOVERY_AND_TLS'];
 const targets=[],forward=[],reverse=[];
 for(const m of first.matrix){
  const {object:o,publicGrant:g}=a.targets.get(key(m.kind,m.name,m.privilege));
  // Require an owner-issued, non-grantable PUBLIC ACL. Refuse to rewrite
  // any nonowner grant chain, ambiguous recipient or nonexplicit ACL.
  if(g.grantable||g.grantor!==o.owner||!o.explicit_acl){
   reasons.push('PUBLIC_GRANT_REQUIRES_OWNER_OR_DEFAULT_ACL_REVIEW');continue;
  }
  const add=m.principals.filter(p=>!p.independent).map(p=>p.role).sort(sort);
  // No new direct grant to an existing direct recipient. This is essential
  // for the inverse to avoid removing an incumbent grant.
  if(add.some(r=>o.acl.some(g=>g.grantee===r&&g.privilege===m.privilege))){
   reasons.push('INCUMBENT_GRANT_CHAIN_REVIEW');continue;
  }
  const base={kind:m.kind,name:m.name,privilege:m.privilege,owner:o.owner};
  targets.push({...base,addRecipients:add,retainedIndependent:m.principals.length-add.length});
  // A complete draft plan is ordered add -> remove; rollback restore ->
  // remove only new owner-issued grants, RESTRICT, never CASCADE. This
  // module deliberately does not implement executing these descriptors.
  for(const role of add)forward.push({...base,operation:'grant',recipient:role});
  forward.push({...base,operation:'revoke',recipient:null});
  const undo=[{...base,operation:'grant',recipient:null},...add.slice().reverse().map(role=>({...base,operation:'revoke',recipient:role}))];
  reverse.unshift(...undo);
 }
 const allPlanned=targets.length===a.targets.size;
 const blocked=!allPlanned;
 // The default (null) ACL on the database cannot be recreated exactly by
 // inverse GRANT/REVOKE. Do not emit a partial candidate as a safe plan.
 return hold([...new Set(reasons)],{captureSha256:a.digest,roles:first.roles.length,schemas:first.schemas.length,
  targetCount:a.targets.size,plannedTargetCount:targets.length,
  completeDraft:!blocked,targets:blocked?[]:targets,forward:blocked?[]:forward,reverse:blocked?[]:reverse});
}
export function summarizePreservation(plan){
 return {status:plan.status,reasons:plan.reasons,captureSha256:plan.captureSha256??null,
  roles:plan.roles??null,schemas:plan.schemas??null,targetCount:plan.targetCount??null,
  plannedTargetCount:plan.plannedTargetCount??null,completeDraft:plan.completeDraft??false,
  forwardCount:plan.forward?.length??0,reverseCount:plan.reverse?.length??0,
  hostedPrivilegeClosureVerified:false,executionAllowed:false,activationAllowed:false};
}
