import {test} from "node:test";
import assert from "node:assert/strict";
import {createStudyCheckpoint,validateRestorableAdvancedDraft,canCopyPersonalCheckpoint,RESTORABLE_ADVANCED_FAMILIES} from "../learning-records/personal-checkpoints.mjs";
import {releasedAdvanced} from "./fixtures/excel-advanced-evidence.mjs";
const scenario="jp-ph-trade",mode="guided",view="practice";
const draft=(lesson,state)=>createStudyCheckpoint({kind:"draft",lesson,scenario,mode,view,state});
const W=releasedAdvanced();
test("R4-2I restorable advanced checkpoint contract accepts exact fields and distinguishes applied from draft choices",()=>{
  const cases=[
    ["decision",W.CommonplaceExcelDecisionFoundations.exercise(scenario,1,mode),x=>({cells:x.values,formulas:{D2:"=IF(",D3:"",D4:""},quizChoice:0})],
    ["conditional",W.CommonplaceExcelConditionalFoundations.exercise(scenario,1,mode),x=>({cells:x.values,activeRule:W.CommonplaceExcelConditionalFoundations.apply({range:"B2:B4",operator:"lt",threshold:"7",style:"red"}),ruleDraft:{range:"B2:B3",operator:"lte",threshold:"unfinished",style:"amber"},quizChoice:null})],
    ["lookup",W.CommonplaceExcelLookupFoundations.exercise("xlookup-exact",scenario,1,mode),x=>({cells:x.values,formula:"=XLOOKUP(",quizChoice:2})],
    ["summary",W.CommonplaceExcelSummaryFoundations.exercise("sumif-status",scenario,1,mode),x=>({cells:x.values,formula:"=SUMIF(",quizChoice:1})],
    ["pivot",W.CommonplaceExcelPivotFoundations.exercise("pivot-group-total",scenario,1,mode),x=>({current:{...x.values,D2:"bad"},layout:x.lesson.goal,layoutDraft:{...x.lesson.goal,filter:"Ready"},snapshot:W.CommonplaceExcelPivotFoundations.capture(x.values),quizChoice:null})],
    ["chart",W.CommonplaceExcelChartFoundations.exercise("chart-group-amounts",scenario,1,mode),x=>({current:{...x.values,D2:"bad"},config:x.lesson.goal,configDraft:{...x.lesson.goal,type:"bar"},snapshot:W.CommonplaceExcelChartFoundations.capture(x.values),insight:"row:0",quizChoice:null})],
    ["import",W.CommonplaceExcelImportFoundations.exercise("preview-delimited-data",scenario,1,mode),x=>({sourceKind:"sample",source:"unfinished,source",settings:{delimiter:x.delimiter,headers:true},preview:W.CommonplaceExcelImportFoundations.preview(x.source,{delimiter:x.delimiter,headers:true}),quizChoice:null})]
  ];
  assert.deepEqual(cases.map(c=>c[0]),RESTORABLE_ADVANCED_FAMILIES.filter(f=>!["transform","combine","table","query","output","section1"].includes(f)));
  for(const [family,x,make] of cases){
    const c=draft(x.lesson.id,make(x));
    assert.equal(c.selection.family,family);
    assert.deepEqual(validateRestorableAdvancedDraft(c),c);
    assert.equal(canCopyPersonalCheckpoint(c),true);
    const bad=structuredClone(c);
    if(family==="import")bad.state.settings.delimiter="|";
    else if(family==="chart")bad.state.insight="row:99";
    else if(family==="pivot")bad.state.layoutDraft.rows="unknown";
    else if(family==="conditional")bad.state.ruleDraft.range="A1:Z99";
    else bad.state.cells.unexpected="not a cell";
    assert.equal(canCopyPersonalCheckpoint(bad),false);
  }
});
test("R4-2I unsupported inert envelopes remain readable but are not eligible for copy",()=>{
  const c=draft("repeatable-query-refresh",{text:"",draft:{},state:null,comparison:"",observedFailures:[],quizChoices:[null,null,null],answer:""});
  assert.equal(canCopyPersonalCheckpoint(c),false);
  assert.throws(()=>validateRestorableAdvancedDraft(c),/Unexpected query recovery fields/);
  assert.equal(canCopyPersonalCheckpoint(createStudyCheckpoint({kind:"resume",lesson:"repeatable-query-refresh",scenario,mode,view:"files"})),true);
  assert.throws(()=>draft("preview-delimited-data",{sourceKind:"local",source:"private file",settings:{delimiter:",",headers:true},preview:null,quizChoice:null}),/Local file/);
});

test("R4-2J pipeline drafts retain stale captures/results and incomplete controls separately",()=>{
  const T=W.CommonplaceExcelTransformFoundations,C=W.CommonplaceExcelCombineFoundations;
  const x=T.exercise("clean-imported-text",scenario,1,mode),settings={delimiter:x.delimiter,headers:true},captured=T.capture(x.source,settings);
  const recipe={trimColumns:[],removeBlankRows:false,types:captured.columns.map(column=>({column,type:"text"})),filter:null,keepColumns:captured.columns};
  const result=T.transform(captured,recipe);
  const a=draft(x.lesson.id,{source:"unfinished",settings,config:{recipe:{...recipe,keepColumns:[]},filterValue:"unapplied"},captured,result,quizChoice:1});
  assert.equal(canCopyPersonalCheckpoint(a),true);
  assert.deepEqual(validateRestorableAdvancedDraft(a),a);
  const wrong=structuredClone(a);wrong.state.config.recipe.types[0].column="unknown";
  assert.equal(canCopyPersonalCheckpoint(wrong),false);
  const empty=draft(x.lesson.id,{source:"unfinished",settings,config:{recipe:{trimColumns:[],removeBlankRows:false,types:[],filter:null,keepColumns:[]},filterValue:""},captured:null,result:null,quizChoice:null});
  assert.equal(canCopyPersonalCheckpoint(empty),true);
  const y=C.exercise("append-imported-tables",scenario,1,mode);
  const sources=Object.fromEntries(["left","right"].map(side=>[side,{text:y.sources[side].source,settings:{delimiter:y.sources[side].delimiter,headers:true}}]));
  const pair=Object.fromEntries(["left","right"].map(side=>[side,C.capture(sources[side].text,sources[side].settings)]));
  const combined=C.combine(pair.left,pair.right,{operation:"append",order:"left-first"});
  const b=draft(y.lesson.id,{sources:{...sources,left:{...sources.left,text:"unfinished"}},config:{operation:"merge",order:"right-first",join:"inner",leftKey:"",rightKey:"",expandColumns:[]},captured:pair,result:combined,quizChoice:2});
  assert.equal(canCopyPersonalCheckpoint(b),true);
  assert.deepEqual(validateRestorableAdvancedDraft(b),b);
  const invalid=structuredClone(b);invalid.state.config.expandColumns=["unknown"];
  assert.equal(canCopyPersonalCheckpoint(invalid),false);
  const partial=draft(y.lesson.id,{sources,config:{operation:"",order:"left-first",join:"left",leftKey:pair.left.columns[0],rightKey:"",expandColumns:[]},captured:{left:pair.left,right:null},result:null,quizChoice:null});
  assert.equal(canCopyPersonalCheckpoint(partial),true);
});
