// Fictional R4-1B2 records. Never use a real learner account or source.
import { sealTypedEvent } from "../../learning-records/typed-events.mjs";
export const personal={kind:"personal",installation_id:"60000000-0000-4000-8000-000000000001"};
export const otherPersonal={kind:"personal",installation_id:"60000000-0000-4000-8000-000000000002"};
export const sample={kind:"sample",namespace:"lr-fixture",workspace_id:personal.installation_id};
export const eventId=n=>"70000000-0000-4000-8000-"+String(n).padStart(12,"0");
export const time="2026-12-04T11:00:00.000Z";
export const ref=(id,version=1)=>({id,version});
export const target=(lesson="sum",scenario="general-office")=>({
  lesson_ref:ref(lesson),scenario_ref:scenario===null?null:ref(scenario),dataset_ref:scenario===null?null:ref(scenario)
});
export const envelope=(scope,n,kind,source_type,t,payload)=>({
  schema_version:1,canonicalization_version:1,adapter_version:1,section_id:"office.excel",
  scope,event_id:eventId(n),kind,source_type,target:t,payload
});
export const parent=sealed=>({event_id:sealed.record.event_id,digest:sealed.digest});
export function quizRecord(n=1,scope=personal,t=target()){
  return envelope(scope,n,"attempt","native-quiz",t,{
    activity:"quiz",question_set_ref:ref("fixture-question-set"),started_at:null,submitted_at:time,
    responses:[{question_id:"q1",choice_count:3,selected_choice:1},{question_id:"q2",choice_count:3,selected_choice:null}],
    recorded_outcome:{grading:"client-self-assessment",score:1,max_score:2,passed:false,
      results:[{question_id:"q1",passed:true},{question_id:"q2",passed:false}]}
  });
}
export async function fact(n,kind,marked,parents=[],scope=personal,t=target()){
  return sealTypedEvent(envelope(scope,n,kind,"native-progress-fact",t,
    kind==="guided-completion"?{guide_ref:ref("fixture-guide"),occurred_at:time,completion:"completed"}:
    {marked,parents,occurred_at:time}),scope);
}
export function legacy(n=1,withScenario=true){
  const response=(cell,property,value)=>({cell,property,value});
  return {schema_version:1,section:"office.excel",assessment_id:"stock-revision",assessment_version:1,
    attempt_id:eventId(n),started_at:time,submitted_at:time,
    ...(withScenario?{scenario_id:"general-office",scenario_version:1,scenario_title:"General office"}:{}),
    grading:"client-self-assessment",score:3,max_score:4,passed:false,
    results:[
      {criterion_id:"quantity",skill_id:"cell-editing",label:"Updated quantity",passed:true,response:response("B3","value","10")},
      {criterion_id:"unchanged",skill_id:"data-accuracy",label:"Other values unchanged",passed:true,
        response:[response("B2","value","12"),response("B4","value","5")]},
      {criterion_id:"formula",skill_id:"sum-formula",label:"SUM formula",passed:true,response:response(null,"formula"," =sum( B2:B4 ) ")},
      {criterion_id:"total",skill_id:"calculation",label:"Calculated total",passed:false,response:response("B5","value","")}
    ]};
}
export const weakSummary=[{scenario:"一般事務・halaga ₱",lesson:"SUM",mode:"independent",score:2,maxScore:3}];
