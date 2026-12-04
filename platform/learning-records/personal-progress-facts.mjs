// Explicit reading and guided completion entry points for future controllers.
// An opened page, preview, reset or selected answer never creates credit.
import {canonicalRecordJSON,validateScope} from "./record-contracts.mjs";
import {sealTypedEvent} from "./typed-events.mjs";
import {personalStudySelection,SECTION1_READING,section1ReadingTarget,section1GuideTarget,SECTION1_GUIDES} from "./personal-progress.mjs";
const same=(a,b)=>canonicalRecordJSON(a)===canonicalRecordJSON(b);
const fail=m=>{throw Error(m);};
const ref=id=>({id,version:1});
function local(input){const scope=validateScope(input);if(scope.kind==="central")fail("Local personal or sample scope required.");return scope;}
function fact(scope,event_id,kind,target,payload){
  return sealTypedEvent({schema_version:1,canonicalization_version:1,adapter_version:1,section_id:"office.excel",scope,event_id,kind,source_type:"native-progress-fact",target,payload},scope);
}
export function createPersonalFactAdapter({scope:input,newId=()=>crypto.randomUUID(),now=()=>new Date().toISOString()}){
  const scope=local(input);
  function reading({lesson,scenario,marked,heads,resolve=false}){
    if(typeof marked!=="boolean"||typeof resolve!=="boolean"||!Array.isArray(heads)||heads.length>32)fail("Explicit reading decision and bounded parents required.");
    let target;
    if(SECTION1_READING.includes(lesson)){
      if(scenario!==null)fail("Section 1 reading topics do not have a context.");
      target=section1ReadingTarget(lesson);
    }else{
      const s=personalStudySelection(lesson,scenario,"guided","study");
      if(s.family==="section1")fail("Select an exact Section 1 reading topic.");
      target=s.target;
    }
    return fact(scope,newId(),resolve?"progress-resolution":"reading-change",target,
      {marked,parents:JSON.parse(canonicalRecordJSON(heads)),occurred_at:now()});
  }
  return Object.freeze({scope,reading});
}
// The released guide is an event-driven session. Pin the expected step
// contract and use its real acceptance engine, not a caller-provided
// completion flag. This remains self-assessed local evidence.
const totals=Object.freeze({"general-office":25,"jp-ph-trade":19,"ph-customer-quote":5950,"mechanical-engineering":42,"monthly-expenses":70000});
function expectedSteps(guide,scenario){
  const select=cell=>({type:"select",cell}),tab={type:"tab",tab:"Home"};
  if(guide==="sum-basics")return [select("B5"),tab,{type:"tool",tab:"Home",group:"Editing",tool:"AutoSum",cell:"B5",formula:"=SUM(B2:B4)",state:{address:"B5",value:String(totals[scenario])}}];
  return [select("A1"),tab,{type:"tool",tab:"Home",group:"Font",tool:"Bold",cell:"A1",state:{address:"A1",bold:true}},
    {type:"tool",tab:"Home",group:"Font",tool:"Fill Color",cell:"A1",state:{address:"A1",bold:true,fill:true}}];
}
export function createSection1GuideSession({scope:input,guide,scenario,scenarios,guidedLessons,guidedEngine,newId=()=>crypto.randomUUID(),now=()=>new Date().toISOString()}){
  const scope=local(input),target=section1GuideTarget(guide,scenario);
  if(!SECTION1_GUIDES.includes(guide)||!Object.hasOwn(totals,scenario)||typeof guidedEngine?.createSession!=="function")fail("Exact released guide required.");
  const s=scenarios.list().find(v=>v.id===scenario&&v.version===1);
  if(!s||s.values.reduce((a,b)=>a+b,0)!==totals[scenario])fail("Section 1 guide context changed.");
  const lessons=scenarios.guided(s,guidedLessons),l=lessons.find(x=>x.id===guide);
  if(!l||!same(l.steps.map(step=>step.expect),expectedSteps(guide,scenario)))fail("Released guide steps changed; review a new version.");
  const session=guidedEngine.createSession(l);let sealed=null;
  return Object.freeze({get index(){return session.index;},get done(){return session.done;},get step(){return session.step===null?null:JSON.parse(canonicalRecordJSON(session.step));},
    accept(action){return session.accept(action);},
    completion(){
      if(!session.done||session.index!==l.steps.length)fail("Guided sequence is not complete.");
      if(!sealed)sealed=fact(scope,newId(),"guided-completion",target,{guide_ref:ref(guide),occurred_at:now(),completion:"completed"});
      return sealed;
    }});
}
