// Authored progress remains distinct from native worksheet/quiz operations.
import {validPerformanceRecord,performanceReceipt} from './ea-5r6e-performance.mjs';
import {validContentRecord} from './ea-5r6d-content.mjs';
const exact=(v,k)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
export const validSupplementalCommand=q=>exact(q,['scope','event'])&&exact(q.scope,['learnerId','packageId','packageVersion'])&&uuid(q.scope.learnerId)&&uuid(q.scope.packageId)&&Number.isInteger(q.scope.packageVersion)&&q.scope.packageVersion>0&&q.scope.packageVersion<=2147483647&&validPerformanceRecord(q.event);
export function supplementalAllowed(q,records){
 if(!validSupplementalCommand(q)||!Array.isArray(records))return false;
 const e=q.event;if(e.kind==='reading')return true;
 const c=records.find(v=>v.id===e.contentId&&v.version===e.contentVersion);
 if(!c||!validContentRecord(c,{learner:true})||c.section!==e.section||c.lesson&&c.lesson!==e.lesson||c.packageId&&(c.packageId!==q.scope.packageId||c.packageVersion!==q.scope.packageVersion))return false;
 if(e.kind==='material')return ['explanation','example','dataset','guided','assignment'].includes(c.kind);
 if(c.kind!=='quiz')return false;
 const questions=c.blocks.filter(b=>b.kind==='question');
 return e.answers.length===questions.length&&e.answers.every((a,i)=>a<questions[i].choices.length);
}
export function supplementalReceiptMatches(r,q){
 return validSupplementalCommand(q)&&performanceReceipt(r)&&r.packageId===q.scope.packageId&&r.packageVersion===q.scope.packageVersion&&
 ['eventId','kind','section','lesson','pageRevision','contentId','contentVersion'].every(k=>r[k]===q.event[k])&&JSON.stringify(r.answers)===JSON.stringify(q.event.answers);
}
