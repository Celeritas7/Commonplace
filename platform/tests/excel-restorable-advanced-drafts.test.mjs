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
  assert.deepEqual(cases.map(c=>c[0]),RESTORABLE_ADVANCED_FAMILIES);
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
  assert.throws(()=>validateRestorableAdvancedDraft(c),/no reviewed draft restore/);
  assert.equal(canCopyPersonalCheckpoint(createStudyCheckpoint({kind:"resume",lesson:"repeatable-query-refresh",scenario,mode,view:"files"})),true);
  assert.throws(()=>draft("preview-delimited-data",{sourceKind:"local",source:"private file",settings:{delimiter:",",headers:true},preview:null,quizChoice:null}),/Local file/);
});
