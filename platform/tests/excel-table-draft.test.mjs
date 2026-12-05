import {test} from "node:test";
import assert from "node:assert/strict";
import {releasedAdvanced} from "./fixtures/excel-advanced-evidence.mjs";
import {ADVANCED_CONTEXTS} from "../learning-records/advanced-curriculum-pins.mjs";
import {reconstructTableDraft,encodeTableDraft,validateTableDraft,TABLE_DRAFT_ACTION_LIMIT,TABLE_DRAFT_PANELS} from "../learning-records/table-draft.mjs";
import {canonicalRecordJSON} from "../learning-records/record-contracts.mjs";
import {createStudyCheckpoint,canCopyPersonalCheckpoint} from "../learning-records/personal-checkpoints.mjs";
import {createAdvancedAdapter} from "../learning-records/personal-advanced.mjs";
import {verifyTypedEvent} from "../learning-records/typed-events.mjs";
import {personal,eventId,time} from "./fixtures/excel-learning-typed.mjs";

const W=releasedAdvanced(),E=W.CommonplaceExcelTableFoundations;
function value(ex,actions){
  const state=actions.reduce((s,a)=>E.apply(s,a),E.initial(ex));
  return {worksheet:{state,actions,controls:{
    "format-column":"discount","number-format":"date","table-name":"unfinished name","table-range":"A1:",
    "table-headers":false,"table-banded":false,"sort-column":"id","sort-direction":"desc",
    "filter-status":"Reserved","filter-minimum":"unfinished","validation-quantity":true,"validation-status":false,
    "edit-row":ex.rows[0].id,"edit-column":"quantity","edit-value":"=unfinished"
  },panels:Object.fromEntries(TABLE_DRAFT_PANELS.map((k,i)=>[k,i%2===0]))},quizChoice:1};
}
function checkpoint(ex,v){return createStudyCheckpoint({kind:"draft",lesson:ex.lesson.id,scenario:ex.scenario.id,mode:ex.mode,view:"quiz",state:v});}

test("R4-2K table recovery replays every context and mode with pending controls and stale filter/order",()=>{
  for(const scenario of ADVANCED_CONTEXTS)for(const mode of ["guided","independent"])for(const lesson of E.list()){
    const ex=E.exercise(lesson.id,scenario,1,mode),actions=[
      {type:"create-table",name:"PracticeItems",range:"A1:G7",headers:true,banded:true},
      {type:"sort",column:"quantity",direction:"asc"},
      {type:"filter",status:"Ready",minimumQuantity:5},
      {type:"edit-cell",rowId:ex.rows[0].id,column:"quantity",value:""},
      {type:"edit-cell",rowId:ex.rows[0].id,column:"status",value:"unfinished"},
      {type:"set-validation",column:"quantity",enabled:true},
      {type:"set-validation",column:"status",enabled:true}
    ];
    const v=value(ex,actions),c=checkpoint(ex,v),restored=reconstructTableDraft(E,c.selection,c.state);
    assert.equal(canCopyPersonalCheckpoint(c),true);
    assert.deepEqual(restored.state,v.worksheet.state);
    assert.deepEqual(restored.draft,v);
    // This row stays visible until the learner explicitly reapplies the filter.
    assert.ok(E.view(restored.state).some(row=>row.id===ex.rows[0].id&&row.quantity===null));
    assert.equal(E.inspect(restored.state).length,2);
    const refreshed=E.apply(restored.state,{type:"filter",...restored.state.filters});
    assert.ok(!E.view(refreshed).some(row=>row.id===ex.rows[0].id));
  }
});
test("R4-2K table recovery refuses altered native state or operations without changing supplied data",()=>{
  const ex=E.exercise("sort-records","jp-ph-trade",1,"guided"),v=value(ex,[]),c=checkpoint(ex,v);
  for(const change of [
    w=>{w.state.rows[0].item="altered immutable source";},
    w=>{w.state.order.reverse();},
    w=>{w.actions.push({type:"edit-cell",rowId:ex.rows[0].id,column:"quantity",value:"20"});},
    w=>{w.actions.push({type:"create-table",name:"A1",range:"A1:G7",headers:true,banded:true});}
  ]){
    const bad=structuredClone(v);change(bad.worksheet);const before=structuredClone(bad);
    assert.throws(()=>reconstructTableDraft(E,c.selection,bad));assert.deepEqual(bad,before);
  }
  for(const change of [
    w=>{w.controls["edit-row"]="unrelated";},
    w=>{w.controls["table-name"]="x".repeat(33);},
    w=>{w.actions=[{type:"delete-rows"}];},
    w=>{w.panels.extra=false;},
    w=>{w.actions=Array.from({length:TABLE_DRAFT_ACTION_LIMIT+1},()=>({type:"clear-filter"}));}
  ]){const bad=structuredClone(c);change(bad.state.worksheet);assert.equal(canCopyPersonalCheckpoint(bad),false);}
  assert.equal(canCopyPersonalCheckpoint(checkpoint(ex,{worksheet:v.worksheet.state,quizChoice:null})),false);
});
test("R4-2K native blank quantity remains valid failed-assessment evidence after recovery",async()=>{
  const ex=E.exercise("validate-entry","jp-ph-trade",1,"independent"),v=value(ex,[
    {type:"edit-cell",rowId:ex.rows[0].id,column:"quantity",value:""},
    {type:"set-validation",column:"quantity",enabled:true}
  ]),c=checkpoint(ex,v),restored=reconstructTableDraft(E,c.selection,c.state);
  const a=createAdvancedAdapter({scope:personal,family:"table",engine:E,scenarios:W.CommonplaceExcelScenarios,newId:()=>eventId(45001),now:()=>time});
  const saved=await a.assessment({lesson:ex.lesson.id,scenario:ex.scenario.id,mode:ex.mode,evidence:{state:restored.state}});
  assert.equal(saved.record.payload.evidence.state.rows[0].quantity,null);
  assert.equal(saved.record.payload.recorded_outcome.grade.passed,false);
  assert.deepEqual(await verifyTypedEvent(saved,personal),saved);
});
test("R4-2K table drafts preserve native negative zero and exact typed text without changing canonical JSON",()=>{
  const ex=E.exercise("filter-records","jp-ph-trade",1,"guided"),actions=[
    {type:"edit-cell",rowId:ex.rows[0].id,column:"quantity",value:"-0"},
    {type:"edit-cell",rowId:ex.rows[1].id,column:"status",value:"-0"},
    {type:"filter",status:null,minimumQuantity:-0}
  ];
  const live=value(ex,actions);live.worksheet.controls["edit-value"]="-0";live.worksheet.controls["filter-minimum"]="-0";
  assert.throws(()=>canonicalRecordJSON(live),/Unsupported JSON number/);
  const encoded=encodeTableDraft(live),c=checkpoint(ex,encoded);
  assert.equal(canCopyPersonalCheckpoint(c),true);assert.doesNotThrow(()=>canonicalRecordJSON(c));
  assert.equal(encoded.worksheet.state.rows[0].quantity,"-0");
  assert.equal(encoded.worksheet.state.rows[1].status,"-0");
  assert.equal(encoded.worksheet.state.filters.minimumQuantity,"-0");
  assert.equal(encoded.worksheet.actions[2].minimumQuantity,"-0");
  assert.equal(encoded.worksheet.actions[0].value,"-0");assert.equal(encoded.worksheet.controls["edit-value"],"-0");
  const restored=reconstructTableDraft(E,c.selection,c.state);
  assert.equal(Object.is(restored.state.rows[0].quantity,-0),true);
  assert.equal(Object.is(restored.state.filters.minimumQuantity,-0),true);
  assert.equal(Object.is(restored.actions[2].minimumQuantity,-0),true);
  assert.equal(E.format("quantity",restored.state.rows[0].quantity,"integer"),"-0");
  assert.deepEqual(encodeTableDraft({...encoded,worksheet:{...encoded.worksheet,state:restored.state,actions:restored.actions}}),encoded);
  assert.equal(Object.is(live.worksheet.state.rows[0].quantity,-0),true);
  // Only the narrow snapshot/action positions decode a sentinel. Other
  // numeric spellings, malformed fields and invented numeric values fail.
  for(const change of [
    v=>{v.worksheet.state.rows[0].quantity="0";},
    v=>{v.worksheet.state.filters.minimumQuantity={negativeZero:true};},
    v=>{v.worksheet.actions[2].minimumQuantity="-0.0";},
    v=>{v.worksheet.state.formats.quantity="-0";},
    v=>{v.worksheet.state.rows[0].unitPrice="-0";},
    v=>{v.worksheet.actions[2].extra="-0";}
  ]){const bad=structuredClone(encoded);change(bad);assert.throws(()=>reconstructTableDraft(E,c.selection,bad));}
  assert.throws(()=>validateTableDraft(live),/Unsupported JSON number/);
  const invalid=structuredClone(live);invalid.worksheet.controls["edit-value"]=-0;
  assert.throws(()=>encodeTableDraft(invalid),/Unsupported JSON number/);
});
