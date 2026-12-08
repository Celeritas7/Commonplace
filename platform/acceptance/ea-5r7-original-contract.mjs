// Restricted original-lesson contracts. Reuse the reviewed native curriculum
// pins and inert draft validators; never open a personal/central journal or
// accept caller-supplied grades. This module is private server/build code.
import {F1_LESSONS,F1_CONTEXTS,f1QuizPin} from '../learning-records/personal-f1.mjs';
import {F2_LESSONS,referenceQuizPin} from '../learning-records/reference-evidence.mjs';
import {ADVANCED_PINS} from '../learning-records/advanced-curriculum-pins.mjs';
import {personalStudySelection} from '../learning-records/personal-progress.mjs';
import {validateStudyCheckpoint,canCopyPersonalCheckpoint} from '../learning-records/personal-checkpoints.mjs';
import {canonicalRecordJSON} from '../learning-records/record-contracts.mjs';
import {performanceSectionRevision} from './ea-5r6e-performance.mjs';

const fail=message=>{throw Error(message);};
const plain=x=>x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;
const exact=(x,keys)=>plain(x)&&Object.keys(x).length===keys.length&&keys.every(key=>Object.hasOwn(x,key));
const integer=x=>Number.isSafeInteger(x)&&x>=0&&x<=2147483647;
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const same=(a,b)=>canonicalRecordJSON(a)===canonicalRecordJSON(b);
const clone=x=>JSON.parse(canonicalRecordJSON(x));
const freeze=x=>{if(x&&typeof x==='object'){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
const probe=fn=>{try{return !!fn();}catch{return false;}};

export const ORIGINAL_FAMILIES=freeze({
 section1:{section:1,page:'Section_1_Study.html'},f1:{section:2,page:'Section_2_Study.html'},
 f2:{section:3,page:'Section_3_Study.html'},table:{section:4,page:'Section_4_Study.html'},
 decision:{section:5,page:'Section_5_Study.html'},conditional:{section:5,page:'Section_5_Conditional_Formatting.html'},
 lookup:{section:5,page:'Section_5_Lookups.html'},summary:{section:6,page:'Section_6_Study.html'},
 pivot:{section:6,page:'Section_6_PivotTables.html'},chart:{section:6,page:'Section_6_Charts.html'},
 import:{section:7,page:'Section_7_Study.html'},transform:{section:7,page:'Section_7_Transform.html'},
 combine:{section:7,page:'Section_7_Combine.html'},query:{section:7,page:'Section_7_Refresh.html'},
 output:{section:7,page:'Section_7_Refresh.html'}
});
export const ORIGINAL_LESSONS=Object.freeze(['section1-basics',...F1_LESSONS,...F2_LESSONS,...Object.keys(ADVANCED_PINS)]);
export const ORIGINAL_SCENARIOS=F1_CONTEXTS;
export const ORIGINAL_CHECKPOINT_BYTES=32*1024; // existing canonical checkpoint bound
const targetKeys=['section','pageRevision','page','family','lesson','scenario','mode'];
const scopeKeys=['learnerId','packageId','packageVersion'];
const nativeTitles=Object.freeze({
 'section1-basics':'Excel basics',sum:'SUM',average:'AVERAGE',count:'COUNT',min:'MIN',max:'MAX'
});
const title=lesson=>nativeTitles[lesson]??lesson.split('-').map(word=>word[0].toUpperCase()+word.slice(1)).join(' ');

export function originalCheckpointSelection(lesson,scenario,mode,view){
 return personalStudySelection(lesson,scenario,mode,view);
}
export function originalQuizDefinition(lesson,scenario){
 if(!F1_CONTEXTS.includes(scenario))fail('Unsupported original professional context.');
 if(lesson==='section1-basics'){
  // Original v1 Section 1 Q1 and scenario-specific Q2 ordering, also pinned
  // and checked by the merged Section 1 adapter and source acceptance.
  return {questionSet:'section1-basics-quiz',answers:[1,F1_CONTEXTS.indexOf(scenario)%3],choiceCounts:[3,3]};
 }
 let q;
 if(F1_LESSONS.includes(lesson))q=f1QuizPin(lesson).questions;
 else if(F2_LESSONS.includes(lesson))q=referenceQuizPin(lesson).questions;
 else if(Object.hasOwn(ADVANCED_PINS,lesson))q=ADVANCED_PINS[lesson].quiz;
 else fail('Unsupported exact original lesson.');
 return {questionSet:lesson+'-original-quiz',answers:q?q.map(x=>x.answer):[],choiceCounts:q?q.map(x=>x.choices.length):[]};
}
export function validOriginalScope(scope){
 return exact(scope,scopeKeys)&&uuid(scope.learnerId)&&uuid(scope.packageId)&&integer(scope.packageVersion)&&scope.packageVersion>0;
}
export function validOriginalContext(context){
 return exact(context,[...scopeKeys,'mask','templates'])&&validOriginalScope(Object.fromEntries(scopeKeys.map(key=>[key,context[key]])))&&
  Number.isInteger(context.mask)&&context.mask>=1&&context.mask<=127&&Array.isArray(context.templates)&&context.templates.length===7&&
  context.templates.every(template=>F1_CONTEXTS.includes(template));
}
export function validOriginalPage(section,page){
 return Number.isInteger(section)&&Object.values(ORIGINAL_FAMILIES).some(family=>family.section===section&&family.page===page);
}
export function validOriginalTarget(target){
 return probe(()=>{
  if(!exact(target,targetKeys)||!hex(target.pageRevision))return false;
  const selection=personalStudySelection(target.lesson,target.scenario,target.mode,'practice');
  const family=ORIGINAL_FAMILIES[selection.family];
  return target.family===selection.family&&target.page===selection.page&&target.section===family.section&&target.page===family.page;
 });
}
export function validateOriginalCheckpoint(checkpoint,target){
 if(!validOriginalTarget(target))fail('Invalid original worksheet target.');
 const value=validateStudyCheckpoint(checkpoint),selection=value.selection;
 if(value.kind!=='draft'||!canCopyPersonalCheckpoint(value)||
  !['page','family','lesson','scenario','mode'].every(key=>selection[key]===target[key]))
  fail('Original worksheet does not match its exact restorable target.');
 // Canonical validation preserves every accepted field and refuses oversized,
 // executable, cyclic, prototype-bearing or ambiguous values.
 if(new TextEncoder().encode(canonicalRecordJSON(value)).byteLength>ORIGINAL_CHECKPOINT_BYTES)
  fail('Original worksheet exceeds its reviewed bound.');
 return value;
}
export function validOriginalAnswers(target,answers){
 return probe(()=>{
  if(!validOriginalTarget(target)||!Array.isArray(answers))return false;
  const quiz=originalQuizDefinition(target.lesson,target.scenario);
  return quiz.answers.length>0&&answers.length===quiz.answers.length&&
   answers.every((answer,i)=>answer===null?target.family==='query':Number.isSafeInteger(answer)&&answer>=0&&answer<quiz.choiceCounts[i]);
 });
}
export function validOriginalAdminQuery(value){
 return exact(value,['op'])&&value.op==='summary'||
  exact(value,['op','after','through'])&&value.op==='history'&&integer(value.after)&&integer(value.through)&&value.after<=value.through||
  exact(value,['op','operationId'])&&value.op==='receipt'&&uuid(value.operationId);
}
export function validOriginalCommand(value){
 return probe(()=>{
  if(exact(value,['op'])&&value.op==='context')return true;
  if(value?.op==='summary'||value?.op==='history')return validOriginalAdminQuery(value);
  if(value?.op==='receipt')return exact(value,['op','scope','operationId'])&&validOriginalScope(value.scope)&&uuid(value.operationId);
  if(value?.op==='resume')return exact(value,['op','scope','section','pageRevision','page'])&&validOriginalScope(value.scope)&&
   validOriginalPage(value.section,value.page)&&hex(value.pageRevision);
  if(!validOriginalScope(value?.scope)||!validOriginalTarget(value?.target))return false;
  if(value.op==='load')return exact(value,['op','scope','target']);
  if(value.op==='save')return exact(value,['op','scope','target','operationId','expectedRevision','checkpoint'])&&
   uuid(value.operationId)&&integer(value.expectedRevision)&&!!validateOriginalCheckpoint(value.checkpoint,value.target);
  return value.op==='quiz'&&exact(value,['op','scope','target','operationId','answers'])&&uuid(value.operationId)&&validOriginalAnswers(value.target,value.answers);
 });
}

export function validOriginalReceipt(value,{metadataOnly=false}={}){
 return probe(()=>{
  const common=['seq','operationId','kind','scope','target','recordedAt'];
  if(!integer(value?.seq)||value.seq===0||!uuid(value.operationId)||!validOriginalScope(value.scope)||!validOriginalTarget(value.target)||
   typeof value.recordedAt!=='string'||!Number.isFinite(Date.parse(value.recordedAt)))return false;
  if(value.kind==='worksheet')return exact(value,[...common,'revision',...(metadataOnly?[]:['checkpoint'])])&&
   integer(value.revision)&&value.revision>0&&(metadataOnly||!!validateOriginalCheckpoint(value.checkpoint,value.target));
  if(value.kind!=='quiz'||!exact(value,[...common,'title','answers','correct','score','total'])||
   typeof value.title!=='string'||!value.title.trim()||value.title.length>200||!validOriginalAnswers(value.target,value.answers))return false;
  const keys=originalQuizDefinition(value.target.lesson,value.target.scenario).answers;
  const correct=keys.map((answer,i)=>value.answers[i]===answer);
  return same(value.correct,correct)&&value.total===correct.length&&value.score===correct.filter(Boolean).length;
 });
}
export function originalReceiptMatchesCommand(receipt,command){
 return probe(()=>validOriginalReceipt(receipt)&&validOriginalCommand(command)&&['save','quiz'].includes(command.op)&&
  receipt.operationId===command.operationId&&same(receipt.scope,command.scope)&&same(receipt.target,command.target)&&
  (command.op==='save'?receipt.kind==='worksheet'&&receipt.revision===command.expectedRevision+1&&same(receipt.checkpoint,command.checkpoint):
   receipt.kind==='quiz'&&same(receipt.answers,command.answers)));
}
export function validOriginalLoad(value){
 return exact(value,['revision','record'])&&integer(value.revision)&&(value.revision===0?value.record===null:
  validOriginalReceipt(value.record)&&value.record.kind==='worksheet'&&value.record.revision===value.revision);
}
export function validOriginalResume(value){
 return exact(value,['record'])&&(value.record===null||validOriginalReceipt(value.record)&&value.record.kind==='worksheet');
}
export function validOriginalSummary(value){
 return probe(()=>{
  if(!exact(value,['scope','learnerId','packageId','packageVersion','mask','through','count','worksheets','attempts','sections'])||
   !uuid(value.learnerId)||!Number.isInteger(value.mask)||value.mask<0||value.mask>127||
   !['through','count','worksheets','attempts'].every(key=>integer(value[key]))||value.count!==value.worksheets+value.attempts||value.count>value.through||
   !Array.isArray(value.sections))return false;
  if(value.scope==='current-package'){
   if(!uuid(value.packageId)||!integer(value.packageVersion)||value.packageVersion===0)return false;
  }else if(value.scope!=='all-packages'||value.packageId!==''||value.packageVersion!==0)return false;
  const expected=Array.from({length:7},(_,i)=>i+1).filter(section=>value.mask&(1<<(section-1)));
  if(!same(value.sections.map(row=>row.section),expected))return false;
  if(value.sections.some(row=>!exact(row,['section','worksheets','attempts','correct','total'])||
   !['worksheets','attempts','correct','total'].every(key=>integer(row[key]))||row.correct>row.total||row.total>row.attempts*3))return false;
  return value.sections.reduce((sum,row)=>sum+row.worksheets,0)===value.worksheets&&
   value.sections.reduce((sum,row)=>sum+row.attempts,0)===value.attempts;
 });
}
export function validOriginalHistory(value){
 return probe(()=>{
  if(!exact(value,['through','events','nextAfter'])||!integer(value.through)||!Array.isArray(value.events)||value.events.length>50||
   value.events.some(row=>!validOriginalReceipt(row,{metadataOnly:true}))||
   new Set(value.events.map(row=>row.operationId)).size!==value.events.length)return false;
  let prior=0;
  for(const row of value.events){if(row.seq<=prior||row.seq>value.through)return false;prior=row.seq;}
  return value.nextAfter===null||value.events.length===50&&value.nextAfter===prior&&integer(value.nextAfter)&&value.nextAfter<value.through;
 });
}

// The caller supplies its exact sealed section runtime. No filesystem,
// compiler, user-provided script or external data is read here. The upgrade
// builder supplies the same transformed runtime as the delivery candidate.
export function buildOriginalCatalog(input){
 const scoped=input?.scoped??input;
 if(typeof scoped?.inventory!=='function')fail('Exact sealed original lesson runtime required.');
 const revisions=new Map(Array.from({length:7},(_,i)=>[i+1,performanceSectionRevision(scoped,i+1)]));
 const rows=[];
 for(const lesson of ORIGINAL_LESSONS)for(const scenario of F1_CONTEXTS)for(const mode of ['guided','independent']){
  const selection=personalStudySelection(lesson,scenario,mode,'practice'),family=ORIGINAL_FAMILIES[selection.family];
  if(!family||family.page!==selection.page)fail('Original page/family inventory drift.');
  const quiz=originalQuizDefinition(lesson,scenario),files=['import','transform','combine','query','output'].includes(selection.family);
  rows.push({pageRevision:revisions.get(family.section),section:family.section,page:selection.page,family:selection.family,
   lesson,scenario,mode,title:'Original quiz · '+title(lesson),answers:quiz.answers,choiceCounts:quiz.choiceCounts,
   views:['study','practice','quiz',files?'files':'workbooks'],quiz:quiz.answers.length>0,targetDefinition:selection.target});
 }
 if(new Set(rows.map(r=>r.page)).size!==14||new Set(rows.map(r=>r.family)).size!==15)fail('Original curriculum coverage drift.');
 return freeze(rows);
}
export const originalCatalog=buildOriginalCatalog;

// Only per-section/per-assigned-scenario inert identity metadata can be
// embedded in a learner bridge. Answer keys and other granted sections are
// never imported through the browser's module graph.
export function originalPublicCatalog(input,section,scenario){
 if(!Number.isInteger(section)||section<1||section>7||!F1_CONTEXTS.includes(scenario))fail('Exact public original scope required.');
 const rows=Array.isArray(input)?input:buildOriginalCatalog(input);
 return rows.filter(row=>row.section===section&&row.scenario===scenario).map(row=>({
  section:row.section,pageRevision:row.pageRevision,page:row.page,family:row.family,lesson:row.lesson,scenario:row.scenario,
  mode:row.mode,views:[...row.views],targetDefinition:clone(row.targetDefinition)
 }));
}
export function originalCatalogSql(rows){
 if(!Array.isArray(rows)||!rows.length)fail('Original catalog rows required.');
 const text=value=>"'"+String(value).replaceAll("'","''")+"'";
 const json=value=>text(JSON.stringify(value))+'::jsonb';
 const keys=['pageRevision','section','page','family','lesson','scenario','mode','title','answers','choiceCounts','views','quiz','targetDefinition'];
 const values=rows.map(row=>{
  if(!exact(row,keys)||!validOriginalTarget(Object.fromEntries(targetKeys.map(k=>[k,row[k]])))||typeof row.title!=='string'||row.title.length>200||
   !same(row.answers,originalQuizDefinition(row.lesson,row.scenario).answers)||
   !same(row.choiceCounts,originalQuizDefinition(row.lesson,row.scenario).choiceCounts)||row.quiz!==(row.answers.length>0)||
   !same(row.targetDefinition,personalStudySelection(row.lesson,row.scenario,row.mode,'practice').target)||
   !same(row.views,['study','practice','quiz',['import','transform','combine','query','output'].includes(row.family)?'files':'workbooks']))
   fail('Original catalog seed differs from reviewed pins.');
  return '('+[text(row.pageRevision),row.section,text(row.page),text(row.family),text(row.lesson),text(row.scenario),text(row.mode),text(row.title),
   json(row.answers),json(row.choiceCounts),json(row.views),row.quiz?'true':'false',json(row.targetDefinition)].join(',')+')';
 });
 const identities=rows.map(row=>JSON.stringify(targetKeys.map(k=>row[k])));
 if(new Set(identities).size!==identities.length)fail('Duplicate original catalog seed.');
 return 'insert into cp_excel_private.original_catalog(page_revision,section,page,family,lesson,scenario,mode,title,answers,choice_counts,views,quiz,target_definition) values\n'+values.join(',\n')+';\n';
}
