// Restricted learner records. Exact version identities and explicit progress
// facts follow the existing R4 learning-record conventions, but never access
// personal/local/central legacy stores. Scores are computed only in PostgreSQL.
import {validLessonTarget} from './ea-5r6d-content.mjs';
import {createHash} from 'node:crypto';
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
const integer=x=>Number.isInteger(x)&&x>=0&&x<=2147483647;
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const exact=(x,k)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
export function validPerformanceQuery(d){
 return exact(d,['op'])&&d.op==='summary'||exact(d,['op','after','through'])&&d.op==='history'&&integer(d.after)&&integer(d.through)&&d.after<=d.through;
}
export function validPerformanceRecord(d){
 if(!exact(d,['op','eventId','kind','section','lesson','pageRevision','contentId','contentVersion','answers'])||d.op!=='record'||!uuid(d.eventId)||
  !validLessonTarget(d.section,d.lesson)||d.lesson===''||!hex(d.pageRevision)||!Array.isArray(d.answers)||d.answers.length>12||
  !d.answers.every(x=>integer(x)&&x<=5))return false;
 if(d.kind==='reading')return d.contentId===''&&d.contentVersion===0&&d.answers.length===0;
 if(!uuid(d.contentId)||!integer(d.contentVersion)||d.contentVersion===0)return false;
 return d.kind==='quiz'?d.answers.length>0:d.kind==='material'&&d.answers.length===0;
}
export const validPerformanceCommand=d=>validPerformanceQuery(d)||validPerformanceRecord(d);
export function adminPerformanceArgs(d){
 return exact(d,['memberId','query'])&&uuid(d.memberId)&&validPerformanceQuery(d.query)?[d.memberId,d.query]:null;
}
// Pin all released assets in the section, not just the HTML or current title.
// Server obtains the inventory from the sealed curriculum; clients cannot
// choose a source revision or report an accepted grade.
export function performanceSectionRevision(scoped,section){
 if(!Number.isInteger(section)||section<1||section>7||typeof scoped?.inventory!=='function')throw Error('Sealed section required');
 const rows=scoped.inventory().filter(a=>a.section===section);
 if(!rows.length||rows.some(a=>typeof a.path!=='string'||!hex(a.sha256))||new Set(rows.map(a=>a.path)).size!==rows.length)throw Error('Invalid section inventory');
 return createHash('sha256').update(JSON.stringify(rows.map(a=>[a.path,a.sha256]).sort((a,b)=>a[0].localeCompare(b[0])))).digest('hex');
}
export function performanceReceipt(v){
 return exact(v,['seq','eventId','kind','section','lesson','pageRevision','packageId','packageVersion','contentId','contentVersion','title','answers','correct','score','total','recordedAt'])&&
  integer(v.seq)&&v.seq>0&&uuid(v.eventId)&&['reading','material','quiz'].includes(v.kind)&&validLessonTarget(v.section,v.lesson)&&v.lesson!==''&&hex(v.pageRevision)&&
  uuid(v.packageId)&&integer(v.packageVersion)&&v.packageVersion>0&&typeof v.title==='string'&&v.title.length<=200&&
  validPerformanceRecord({op:'record',eventId:v.eventId,kind:v.kind,section:v.section,lesson:v.lesson,pageRevision:v.pageRevision,contentId:v.contentId,contentVersion:v.contentVersion,answers:v.answers})&&
  Array.isArray(v.correct)&&v.correct.length===v.answers.length&&v.correct.every(x=>typeof x==='boolean')&&v.total===v.correct.length&&v.score===v.correct.filter(Boolean).length&&
  typeof v.recordedAt==='string'&&Number.isFinite(Date.parse(v.recordedAt));
}
