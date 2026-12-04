// R4-2K: inert Section 1 editor state; restore never emits learning credit.
import {canonicalRecordJSON} from "./record-contracts.mjs";
import {SECTION1_ASSESSMENTS,SECTION1_GUIDES} from "./personal-progress.mjs";
import {createSection1GuideSession} from "./personal-progress-facts.mjs";
const fail=message=>{throw Error(message);};
const same=(a,b)=>canonicalRecordJSON(a)===canonicalRecordJSON(b);
const plain=x=>x!==null&&typeof x==="object"&&Object.getPrototypeOf(x)===Object.prototype;
const keys=(v,wanted)=>{if(!plain(v)||!same(Object.keys(v).sort(),[...wanted].sort()))fail("Unexpected Section 1 draft fields.");};
const text=(v,max=4096)=>{if(typeof v!=="string"||v.length>max)fail("Invalid Section 1 draft text.");};
const CELLS=Object.freeze(Array.from({length:5},(_,i)=>["A"+(i+1),"B"+(i+1)]).flat());
const FORMATS=Object.freeze(["excel-bold","excel-border","excel-fill","excel-wrap","excel-left","excel-center","excel-right"]);
const TABS=Object.freeze(["File","Home","Insert","Page Layout","Formulas","Data","Review","View"]);
const totals=Object.freeze({"general-office":25,"jp-ph-trade":19,"ph-customer-quote":5950,"mechanical-engineering":42,"monthly-expenses":70000});
export function section1DraftSteps(lesson,scenario){
  if(!Object.hasOwn(totals,scenario)||!SECTION1_GUIDES.includes(lesson))fail("Unsupported Section 1 guide draft.");
  const select=cell=>({type:"select",cell}),home={type:"tab",tab:"Home"};
  return lesson==="sum-basics"?[select("B5"),home,{type:"tool",tab:"Home",group:"Editing",tool:"AutoSum",cell:"B5",formula:"=SUM(B2:B4)",state:{address:"B5",value:String(totals[scenario])}}]:
    [select("A1"),home,{type:"tool",tab:"Home",group:"Font",tool:"Bold",cell:"A1",state:{address:"A1",bold:true}},
      {type:"tool",tab:"Home",group:"Font",tool:"Fill Color",cell:"A1",state:{address:"A1",bold:true,fill:true}}];
}
function formats(v){
  if(!Array.isArray(v)||!same(v,FORMATS.filter(f=>v.includes(f)))||v.filter(f=>["excel-left","excel-center","excel-right"].includes(f)).length>1)
    fail("Unsupported Section 1 cell format.");
}
export function validateSection1Draft(selection,state){
  if(selection.family!=="section1"||selection.lesson!=="section1-basics"||selection.mode!=="independent")fail("Unsupported Section 1 draft selection.");
  keys(state,["worksheet","guide","assessment","quizChoices"]);
  const w=state.worksheet;keys(w,["cells","formula","selected","ribbon","editValue","clipboard"]);keys(w.cells,CELLS);
  for(const [id,c] of Object.entries(w.cells)){
    keys(c,["value","formats"]);text(c.value);formats(c.formats);
    if(/^B[234]$/.test(id)&&c.value!==""&&(!/^-?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(c.value)||!Number.isFinite(Number(c.value))))
      fail("Saved numeric cell cannot be represented.");
  }
  text(w.formula);text(w.editValue);
  if(!CELLS.includes(w.selected)||!TABS.includes(w.ribbon))fail("Invalid Section 1 worksheet position.");
  if(w.clipboard!==null){
    keys(w.clipboard,["source","value","format","cut"]);text(w.clipboard.value);formats(w.clipboard.format);
    if(!CELLS.includes(w.clipboard.source)||w.clipboard.source==="B5"||typeof w.clipboard.cut!=="boolean")fail("Invalid Section 1 worksheet clipboard.");
  }
  keys(state.guide,["lesson","actions"]);
  const steps=section1DraftSteps(state.guide.lesson,selection.scenario),actions=state.guide.actions;
  if(actions!==null&&(!Array.isArray(actions)||actions.length>steps.length||!same(actions,steps.slice(0,actions.length))))fail("Saved guided steps do not match the released sequence.");
  keys(state.assessment,["lesson","attempt"]);
  if(!SECTION1_ASSESSMENTS.includes(state.assessment.lesson))fail("Unsupported Section 1 assessment draft.");
  const attempt=state.assessment.attempt;
  if(attempt!==null){
    keys(attempt,["attemptId","startedAt"]);
    if(typeof attempt.attemptId!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(attempt.attemptId))fail("Invalid Section 1 attempt identity.");
    if(typeof attempt.startedAt!=="string"||attempt.startedAt.length!==24||!Number.isFinite(Date.parse(attempt.startedAt))||new Date(attempt.startedAt).toISOString()!==attempt.startedAt)fail("Invalid Section 1 attempt start time.");
    if(actions!==null&&actions.length<steps.length)fail("A guide and independent assessment cannot both be active.");
  }
  if(!Array.isArray(state.quizChoices)||state.quizChoices.length!==2||state.quizChoices.some(v=>v!==null&&(!Number.isSafeInteger(v)||v<0||v>2)))fail("Invalid Section 1 quiz draft.");
  return state;
}
// Prepare without mutating the live bridge or sealing a completion event.
// A completed saved guide returns null so a later page action cannot repeat credit.
export function reconstructSection1Guide({scope,scenario,draft,scenarios,guidedLessons,guidedEngine}){
  keys(draft,["lesson","actions"]);
  const expected=section1DraftSteps(draft.lesson,scenario);
  if(draft.actions!==null&&(!Array.isArray(draft.actions)||draft.actions.length>expected.length||!same(draft.actions,expected.slice(0,draft.actions.length))))fail("Saved guided actions changed.");
  const session=createSection1GuideSession({scope,guide:draft.lesson,scenario,scenarios,guidedLessons,guidedEngine});
  if(draft.actions===null)return null;
  for(const action of draft.actions)if(!session.accept(action))fail("Saved guide could not be reconstructed by the released engine.");
  if(session.index!==draft.actions.length||session.done!==(session.index===expected.length))fail("Restored guide position changed.");
  return session.done?null:session;
}
