// R4-2K: recovery of the native table worksheet, including stale sort/filter
// snapshots and controls that have not yet been applied. Never an attempt.
import {canonicalRecordJSON} from "./record-contracts.mjs";
import {validateAdvancedEvidence} from "./advanced-evidence.mjs";

const fail=message=>{throw Error(message);};
const same=(a,b)=>canonicalRecordJSON(a)===canonicalRecordJSON(b);
const columns=["id","item","status","quantity","unitPrice","discount","shipDate"];
const numeric=["quantity","unitPrice","discount","shipDate"];
const formats=["general","integer","decimal","jpy","php","percent","date"];
export const TABLE_DRAFT_PANELS=Object.freeze(["format","table","sort","filter","validation","edit"]);
export const TABLE_DRAFT_FLAGS=Object.freeze(["table-headers","table-banded","validation-quantity","validation-status"]);
export const TABLE_DRAFT_FIELDS=Object.freeze(["format-column","number-format","table-name","table-range","sort-column","sort-direction","filter-status","filter-minimum","edit-row","edit-column","edit-value"]);
export const TABLE_DRAFT_ACTION_LIMIT=256;
function keys(v,expected){
  if(!v||Object.getPrototypeOf(v)!==Object.prototype||Object.keys(v).length!==expected.length||!expected.every(k=>Object.hasOwn(v,k)))fail("Unexpected saved table fields.");
}
function text(v,max){if(typeof v!=="string"||v.length>max)fail("Saved table text exceeds its editor limit.");}
function one(v,values){if(!values.includes(v))fail("Unknown saved table option.");}
function bool(v){if(typeof v!=="boolean")fail("Invalid saved table flag.");}
function number(v){if(v!==null&&(typeof v!=="number"||!Number.isFinite(v)||Math.abs(v)>1e12))fail("Invalid saved table number.");}
function numericPath(path){
  return path.length===5&&path[0]==="worksheet"&&path[1]==="state"&&path[2]==="rows"&&/^(?:0|[1-9][0-9]*)$/.test(path[3])&&numeric.includes(path[4])||
    path.length===4&&path[0]==="worksheet"&&path[1]==="state"&&path[2]==="filters"&&path[3]==="minimumQuantity"||
    path.length===4&&path[0]==="worksheet"&&path[1]==="actions"&&/^(?:0|[1-9][0-9]*)$/.test(path[2])&&path[3]==="minimumQuantity";
}
function tableNumbers(input,encode){
  // Only native numeric positions may use the string sentinel. Ordinary
  // '-0' text in pending controls and edit actions remains exact text.
  // Preserve descriptors/prototypes until canonical validation can reject
  // unsupported objects; do not execute accessors or normalize other values.
  const seen=new Set();let nodes=0;
  function visit(value,path){
    if(++nodes>5000||path.length>20)fail("Saved table is too complex.");
    if(numericPath(path)){
      if(encode&&Object.is(value,-0))return "-0";
      if(!encode&&value==="-0")return -0;
    }
    if(value===null||typeof value!=="object")return value;
    if(seen.has(value))fail("Cyclic saved table data.");seen.add(value);
    const out=Array.isArray(value)?[]:Object.create(Object.getPrototypeOf(value));
    for(const key of Reflect.ownKeys(value)){
      const descriptor=Object.getOwnPropertyDescriptor(value,key);
      if(Object.hasOwn(descriptor,"value"))descriptor.value=visit(descriptor.value,[...path,key]);
      Object.defineProperty(out,key,descriptor);
    }
    seen.delete(value);return out;
  }
  return visit(input,[]);
}
function action(v,ids){
  switch(v?.type){
    case "set-format":keys(v,["type","column","format"]);one(v.column,numeric);one(v.format,formats);break;
    case "create-table":keys(v,["type","name","range","headers","banded"]);text(v.name,32);one(v.range,["A1:G7"]);one(v.headers,[true]);bool(v.banded);break;
    case "sort":keys(v,["type","column","direction"]);one(v.column,columns);one(v.direction,["asc","desc"]);break;
    case "filter":keys(v,["type","status","minimumQuantity"]);one(v.status,[null,"Ready","Reserved","Shipped"]);number(v.minimumQuantity);break;
    case "clear-filter":keys(v,["type"]);break;
    case "set-validation":keys(v,["type","column","enabled"]);one(v.column,["quantity","status"]);bool(v.enabled);break;
    case "edit-cell":keys(v,["type","rowId","column","value"]);one(v.rowId,ids);one(v.column,["quantity","status"]);text(v.value,40);break;
    default:fail("Unknown saved table operation.");
  }
}
export function validateTableDraft(input){
  // Canonical validation bounds the complete input and disallows executable or
  // non-JSON objects. Old generic worksheet envelopes stay readable elsewhere.
  const v=JSON.parse(canonicalRecordJSON(input));
  keys(v,["worksheet","quizChoice"]);
  if(v.quizChoice!==null&&![0,1,2].includes(v.quizChoice))fail("Invalid saved table quiz choice.");
  const w=v.worksheet;keys(w,["state","actions","controls","panels"]);
  const native=tableNumbers(v,false).worksheet;
  validateAdvancedEvidence("table",{state:native.state});
  const ids=w.state.rows.map(row=>row.id);
  if(!Array.isArray(w.actions)||w.actions.length>TABLE_DRAFT_ACTION_LIMIT)fail("Table recovery supports at most 256 applied operations in one worksheet. Current work is retained.");
  for(const a of native.actions)action(a,ids);
  const c=w.controls;keys(c,[...TABLE_DRAFT_FIELDS,...TABLE_DRAFT_FLAGS]);
  one(c["format-column"],numeric);one(c["number-format"],formats);
  text(c["table-name"],32);text(c["table-range"],12);
  one(c["sort-column"],columns);one(c["sort-direction"],["asc","desc"]);
  one(c["filter-status"],["","Ready","Reserved","Shipped"]);text(c["filter-minimum"],40);
  one(c["edit-row"],ids);one(c["edit-column"],["quantity","status"]);text(c["edit-value"],40);
  TABLE_DRAFT_FLAGS.forEach(k=>bool(c[k]));
  keys(w.panels,TABLE_DRAFT_PANELS);Object.values(w.panels).forEach(bool);
  return v;
}
export function encodeTableDraft(input){
  // The stored contract remains canonical JSON; the general record contract
  // still rejects native -0 everywhere. No historical evidence is rewritten.
  return validateTableDraft(tableNumbers(input,true));
}
export function reconstructTableDraft(engine,selection,input){
  const v=validateTableDraft(input),w=v.worksheet,native=tableNumbers(v,false).worksheet;
  const exercise=engine.exercise(selection.lesson,selection.scenario,1,selection.mode);
  let state=engine.initial(exercise);
  for(const a of native.actions)state=engine.apply(state,a);
  const encoded=tableNumbers({worksheet:{state}},true).worksheet.state;
  if(!same(encoded,w.state))fail("Saved table operations do not reproduce the worksheet.");
  engine.view(state);engine.inspect(state);
  return {exercise,state,actions:native.actions,draft:v};
}
