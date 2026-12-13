// R4-2K: inert query recovery contract. A snapshot is accepted for live use
// only after replay through the pinned native session, never by assigning flags.
import {canonicalRecordJSON} from "./record-contracts.mjs";
import {validateAdvancedEvidence} from "./advanced-evidence.mjs";

export const QUERY_RECOVERY_OPERATIONS=128;
const fail=m=>{throw Error(m);};
const empty={saved:null,original:null,last:null,error:null,unsaved:true,fresh:false,successfulRefreshes:0,rowDelta:null};
function keys(v,expected){
  if(!v||Object.getPrototypeOf(v)!==Object.prototype||Object.keys(v).length!==expected.length||!expected.every(k=>Object.hasOwn(v,k)))
    fail("Unexpected query recovery fields.");
}
export function validateQueryDraft(v){
  canonicalRecordJSON(v);
  keys(v,["text","draft","state","comparison","observedFailures","quizChoices","answer"]);
  keys(v.state,["snapshot","operations"]);
  validateAdvancedEvidence("query",{text:v.text,draft:v.draft,state:v.state.snapshot,comparison:v.comparison,observedFailures:v.observedFailures});
  if(!["","-1","0","1","2"].includes(v.comparison)||!["","live","new-export","edit"].includes(v.answer))
    fail("Unsupported saved query answer.");
  if(!Array.isArray(v.quizChoices)||v.quizChoices.length!==3||v.quizChoices.some(x=>x!==null&&(!Number.isSafeInteger(x)||x<0||x>2)))
    fail("Unsupported saved query quiz selection.");
  const operations=v.state.operations;
  if(!Array.isArray(operations)||operations.length>QUERY_RECOVERY_OPERATIONS)fail("Query recovery operation limit exceeded.");
  for(const op of operations){
    if(op.kind==="save"){
      keys(op,["kind","draft","text"]);
      validateAdvancedEvidence("query",{text:op.text,draft:op.draft,state:empty,comparison:"",observedFailures:[]});
    }else if(op.kind==="refresh"){
      keys(op,["kind","text"]);
      if(typeof op.text!=="string"||op.text.length>65536)fail("Invalid query refresh source.");
    }else fail("Unsupported query recovery operation.");
  }
  return v;
}

// Canonical JSON changes object insertion order. Native query v1 compares
// its ordered steps using JSON.stringify, so rebuild through its own recipe API.
export function nativeQueryRecipe(engine,value){
  const recipe=engine.recipe(value.delimiter,value.options);
  if(canonicalRecordJSON(recipe)!==canonicalRecordJSON(value))fail("Saved query recipe cannot be reproduced.");
  return recipe;
}
