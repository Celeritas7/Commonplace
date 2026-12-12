import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {buildOriginalCatalog,originalCatalogSql,ORIGINAL_FAMILIES,ORIGINAL_LESSONS,ORIGINAL_SCENARIOS,
 originalPublicCatalog,originalQuizDefinition,originalCheckpointSelection,validOriginalCommand,
 validOriginalScope,validOriginalTarget,validOriginalContext,validateOriginalCheckpoint,
 validOriginalReceipt,originalReceiptMatchesCommand,validOriginalSummary,validOriginalHistory,
 validOriginalLoad,validOriginalResume,validOriginalAdminQuery} from '../acceptance/ea-5r7-original-contract.mjs';
import {createStudyCheckpoint} from '../learning-records/personal-checkpoints.mjs';
import {ADVANCED_PINS} from '../learning-records/advanced-curriculum-pins.mjs';
import {releasedAdvanced} from './fixtures/excel-advanced-evidence.mjs';

const hash='a'.repeat(64),id='10000000-0000-4000-8000-000000000001';
const scope={learnerId:id,packageId:'20000000-0000-4000-8000-000000000002',packageVersion:1};
const target={section:2,pageRevision:hash,page:'Section_2_Study.html',family:'f1',lesson:'sum',scenario:'general-office',mode:'guided'};
const checkpoint=createStudyCheckpoint({kind:'draft',lesson:target.lesson,scenario:target.scenario,mode:target.mode,view:'practice',state:{values:['12','','5'],formula:'=SUM(',quizChoice:null}});
const save={op:'save',scope,target,operationId:id,expectedRevision:0,checkpoint};
const quiz={op:'quiz',scope,target,operationId:id,answers:[0]};
const common={seq:1,operationId:id,scope,target,recordedAt:'2026-12-08T00:00:00.000Z'};
const worksheet={...common,kind:'worksheet',revision:1,checkpoint};
const quizReceipt={...common,kind:'quiz',title:'Original quiz · SUM',answers:[0],correct:[true],score:1,total:1};
const fixture={inventory:()=>Array.from({length:7},(_,i)=>({section:i+1,path:'/excel/section-'+(i+1)+'/pinned.js',sha256:hash}))};

test('original catalog covers all 14 existing pages and 15 families with exact immutable question and draft identities',()=>{
 const rows=buildOriginalCatalog(fixture);
 assert.equal(rows.length,370);assert.equal(rows.filter(row=>row.quiz).length,360);
 assert.equal(new Set(rows.map(row=>row.page)).size,14);assert.equal(new Set(rows.map(row=>row.family)).size,15);
 assert.deepEqual(new Set(rows.map(row=>row.lesson)),new Set(ORIGINAL_LESSONS));
 for(const row of rows){
  assert.equal(row.section,ORIGINAL_FAMILIES[row.family].section);
  assert.equal(row.page,ORIGINAL_FAMILIES[row.family].page);
  const selection=originalCheckpointSelection(row.lesson,row.scenario,row.mode,'practice');
  assert.deepEqual(row.targetDefinition,selection.target);
  assert.deepEqual(row.answers,originalQuizDefinition(row.lesson,row.scenario).answers);
  assert.equal(row.quiz,row.family!=='output');
 }
 const first=rows.find(row=>row.section===1&&row.scenario==='general-office');
 assert.deepEqual(first.answers,[1,0]);
 assert.equal(rows.find(row=>row.family==='query').answers.length,3);
 assert.throws(()=>rows[0].answers.push(2),TypeError);
 const alternate={inventory:()=>fixture.inventory().map(row=>row.section===2?{...row,sha256:'b'.repeat(64)}:row)};
 const newer=buildOriginalCatalog(alternate);
 assert.notEqual(rows.find(row=>row.section===2).pageRevision,newer.find(row=>row.section===2).pageRevision);
 assert.equal(rows.find(row=>row.section===1).pageRevision,newer.find(row=>row.section===1).pageRevision);
 const sql=originalCatalogSql(rows);assert.match(sql,/insert into cp_excel_private\.original_catalog/);
 assert.throws(()=>originalCatalogSql([...rows,rows[0]]),/Duplicate/);
 const tampered=structuredClone(rows);tampered[0].answers[0]=2;
 assert.throws(()=>originalCatalogSql(tampered),/pins/);
});

test('every original quiz key agrees with the released engine/controller source, including Section 1 scenario order and Query null choices',()=>{
 const w=releasedAdvanced();
 for(const name of ['excel-formula-foundations.js','excel-reference-foundations.js'])
  new Function('window',readFileSync(new URL('../../Office_work/Excel_study/'+name,import.meta.url),'utf8'))(w);
 const section1=readFileSync(new URL('../../Office_work/Excel_study/Section_1_Study.html',import.meta.url),'utf8');
 assert.match(section1,/<fieldset class="q" data-answer="b"><legend class="qt">Q1\. Which range includes B2, B3 and B4\?<\/legend>/);
 const querySource=readFileSync(new URL('../../Office_work/Excel_study/excel-query-page.js',import.meta.url),'utf8');
 const quizText=/const quiz=(\[[\s\S]*?\n  \]);/.exec(querySource)?.[1];assert.ok(quizText);
 const queryQuestions=new Function('return '+quizText)();
 assert.deepEqual(queryQuestions.map(q=>({question:q.q,choices:q.choices,answer:q.correct})),ADVANCED_PINS['repeatable-query-refresh'].quiz);
 for(const row of buildOriginalCatalog(fixture)){
  let expected;
  if(row.family==='section1')expected=[1,['a','b','c'].indexOf(w.CommonplaceExcelScenarios.quiz(w.CommonplaceExcelScenarios.select(row.scenario)).answer)];
  else if(row.family==='output')expected=[];
  else if(row.family==='query')expected=queryQuestions.map(q=>q.correct);
  else{
   const family=row.family==='f1'?'Formula':row.family==='f2'?'Reference':row.family[0].toUpperCase()+row.family.slice(1);
   const engine=w['CommonplaceExcel'+family+'Foundations'];assert.ok(engine,row.family);
   const ex=['decision','conditional'].includes(row.family)?engine.exercise(row.scenario,1,row.mode):engine.exercise(row.lesson,row.scenario,1,row.mode);
   expected=[ex.lesson.answer];assert.deepEqual(row.choiceCounts,[ex.lesson.choices.length]);
  }
  assert.deepEqual(row.answers,expected,row.lesson+' '+row.scenario+' '+row.mode);
 }
 // The complete original sources remain admitted by their reviewed inventory.
 const pin=JSON.parse(readFileSync(new URL('../excel-online/curriculum-source.json',import.meta.url),'utf8'));
 for(const file of pin.assets){
  const bytes=readFileSync(new URL('../../Office_work/Excel_study/'+file.path,import.meta.url));
  assert.equal(bytes.length,file.bytes,file.path);assert.equal(createHash('sha256').update(bytes).digest('hex'),file.sha256,file.path);
 }
});

test('browser checkpoint metadata excludes answer keys and all other section and professional package contexts',()=>{
 const publicRows=originalPublicCatalog(fixture,2,'mechanical-engineering');
 assert.equal(publicRows.length,10);
 assert.ok(publicRows.every(row=>row.section===2&&row.scenario==='mechanical-engineering'&&row.family==='f1'));
 assert.doesNotMatch(JSON.stringify(publicRows),/"(?:answers|choiceCounts|correct|quiz|questionSet)":/);
 assert.deepEqual(publicRows[0].targetDefinition,originalCheckpointSelection(publicRows[0].lesson,'mechanical-engineering',publicRows[0].mode,'practice').target);
 assert.throws(()=>originalPublicCatalog(fixture,0,'general-office'));
 assert.throws(()=>originalPublicCatalog(fixture,1,'unassigned'));
});

test('restricted command validation rejects caller grades, changed scope, unsupported targets and unreviewed checkpoints',()=>{
 for(const command of [{op:'context'},{op:'summary'},{op:'history',after:0,through:0},{op:'receipt',scope,operationId:id},
  {op:'resume',scope,section:2,pageRevision:hash,page:target.page},{op:'load',scope,target},save,quiz])assert.equal(validOriginalCommand(command),true);
 assert.equal(validOriginalScope(scope),true);assert.equal(validOriginalTarget(target),true);
 const context={...scope,mask:2,templates:Array(7).fill('general-office')};assert.equal(validOriginalContext(context),true);
 for(const invalid of [{...save,owner:id},{...quiz,score:1},{...save,scope:{...scope,learnerId:'other'}},
  {...save,target:{...target,section:3}},{...save,target:{...target,family:'f2'}},{...quiz,answers:[3]},
  {...quiz,answers:[null]},{...save,expectedRevision:-1},{...save,checkpoint:{...checkpoint,kind:'resume'}},
  {...save,checkpoint:{...checkpoint,selection:{...checkpoint.selection,scenario:'mechanical-engineering'}}},
  {...save,checkpoint:{...checkpoint,state:{...checkpoint.state,extra:'discarded'}}},
  {op:'resume',scope,section:3,pageRevision:hash,page:target.page},{op:'summary',scope},
  {op:'history',after:2,through:1},{op:'receipt',operationId:id}])assert.equal(validOriginalCommand(invalid),false,JSON.stringify(invalid));
 const q={...target,section:7,page:'Section_7_Refresh.html',family:'query',lesson:'repeatable-query-refresh'};
 assert.equal(validOriginalCommand({...quiz,target:q,answers:[0,null,2]}),true);
 assert.equal(validOriginalCommand({...quiz,target:{...q,family:'output',lesson:'export-query-output'},answers:[]}),false);
 assert.equal(validOriginalAdminQuery({op:'receipt',operationId:id}),true);
 assert.equal(validOriginalAdminQuery({op:'receipt',scope,operationId:id}),false);
});

test('original worksheet validation reuses reviewed exact restore contracts and retains unfinished inputs losslessly',()=>{
 assert.deepEqual(validateOriginalCheckpoint(checkpoint,target),checkpoint);
 assert.equal(checkpoint.state.formula,'=SUM(');
 const w=releasedAdvanced(),ex=w.CommonplaceExcelLookupFoundations.exercise('xlookup-exact','general-office',1,'guided');
 const t={...target,section:5,page:'Section_5_Lookups.html',family:'lookup',lesson:'xlookup-exact'};
 const c=createStudyCheckpoint({kind:'draft',lesson:t.lesson,scenario:t.scenario,mode:t.mode,view:'practice',state:{cells:ex.values,formula:'=XLOOKUP(',quizChoice:2}});
 assert.deepEqual(validateOriginalCheckpoint(c,t),c);
 assert.throws(()=>validateOriginalCheckpoint({...c,state:{...c.state,cells:{...c.state.cells,Z99:'unexpected'}}},t));
 assert.throws(()=>validateOriginalCheckpoint({...checkpoint,selection:{...checkpoint.selection,target:{...checkpoint.selection.target,extra:'unreviewed'}}},target));
 assert.throws(()=>validateOriginalCheckpoint({...checkpoint,state:{...checkpoint.state,formula:'x'.repeat(40000)}},target));
});

test('saved receipt validators require exact frozen request identity, worksheet revision and independently pinned quiz grade',()=>{
 assert.equal(validOriginalReceipt(worksheet),true);assert.equal(originalReceiptMatchesCommand(worksheet,save),true);
 assert.equal(validOriginalReceipt(quizReceipt),true);assert.equal(originalReceiptMatchesCommand(quizReceipt,quiz),true);
 const meta={...worksheet};delete meta.checkpoint;
 assert.equal(validOriginalReceipt(meta,{metadataOnly:true}),true);assert.equal(validOriginalReceipt(meta),false);
 assert.equal(validOriginalReceipt(worksheet,{metadataOnly:true}),false);
 for(const bad of [{...quizReceipt,score:0},{...quizReceipt,correct:[false]},{...quizReceipt,total:2},
  {...worksheet,revision:0},{...worksheet,checkpoint:{...checkpoint,kind:'resume'}},
  {...quizReceipt,callerGrade:true},{...quizReceipt,scope:{...scope,owner:id}}])assert.equal(validOriginalReceipt(bad),false);
 assert.equal(originalReceiptMatchesCommand({...worksheet,revision:2},save),false);
 assert.equal(originalReceiptMatchesCommand({...worksheet,scope:{...scope,packageVersion:2}},save),false);
 assert.equal(originalReceiptMatchesCommand(quizReceipt,{...quiz,answers:[1]}),false);
 assert.equal(validOriginalLoad({revision:1,record:worksheet}),true);assert.equal(validOriginalLoad({revision:0,record:null}),true);
 assert.equal(validOriginalLoad({revision:2,record:worksheet}),false);
 assert.equal(validOriginalResume({record:worksheet}),true);assert.equal(validOriginalResume({record:null}),true);
 assert.equal(validOriginalResume(null),false);assert.equal(validOriginalResume({record:quizReceipt}),false);
});

test('original summary and history validation preserves fact types, page bounds and gaps without accepting forged grades',()=>{
 const summary={scope:'current-package',...scope,mask:2,through:2,count:2,worksheets:1,attempts:1,
  sections:[{section:2,worksheets:1,attempts:1,correct:1,total:1}]};
 assert.equal(validOriginalSummary(summary),true);
 assert.equal(validOriginalSummary({...summary,count:3}),false);
 assert.equal(validOriginalSummary({...summary,sections:[{section:3,worksheets:1,attempts:1,correct:1,total:1}]}),false);
 const meta={...worksheet};delete meta.checkpoint;
 const history={through:3,events:[meta,{...quizReceipt,seq:3,operationId:'30000000-0000-4000-8000-000000000003'}],nextAfter:null};
 assert.equal(validOriginalHistory(history),true,'authorized history may have gaps from inaccessible records');
 assert.equal(validOriginalHistory({...history,events:[...history.events].reverse()}),false);
 assert.equal(validOriginalHistory({...history,nextAfter:3}),false);
 assert.equal(validOriginalHistory({...history,events:[worksheet]}),false,'timeline must not expose worksheet bodies');
 assert.equal(validOriginalHistory({...history,events:[{...quizReceipt,score:0}]}),false);
});
