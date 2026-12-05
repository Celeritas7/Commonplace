// Disposable assigned-material evidence. No hosted credentials or account use.
import {fixture,scope as centralScope,state,attempt,id} from "./excel-learning-source.mjs";
import {adaptLegacyAssignedAttempt} from "../../learning-records/record-contracts.mjs";
import {createFormulaEvent} from "../../learning-records/typed-events.mjs";
import {prepareCentralComparisonToken} from "../../learning-records/central-comparison-token.mjs";
import {sumResult,practiceCriteria,emptyToolState} from "../../../Office_work/Excel_study/calculation-history.mjs";

export const bridgeTime="2026-12-05T09:30:00.000Z";
export async function centralSubmissionFixture({scope=centralScope,eventNumber=501,activity="free",
    values=["12","8","5"],formula="=SUM(B2:B4)",toolState=emptyToolState(),entry={}}={}){
  const source=await fixture(scope,{entry:{value:state([attempt(1)]),pending:null,base_value:null,
    conflicts:[],history:[],...entry}});
  const adapted=await adaptLegacyAssignedAttempt({...source.binding,scope,
    originalProgressIdentity:source.row.data.identity.id,attempt:attempt(1)});
  let calculation;
  try{calculation={accepted:true,result:sumResult(values,formula),error:null};}
  catch(e){calculation={accepted:false,result:null,error:e.message};}
  const tools=["independent-format-v1","independent-copy-v1"].includes(activity)?toolState:null;
  const event=await createFormulaEvent(scope,{eventId:id(eventNumber),target:adapted.record.target,activity,
    runtimeRef:{id:"assigned-sum",version:1},rubricRef:activity==="free"?null:{id:"assigned-practice",version:1},
    submittedAt:bridgeTime,evidence:{values,formula,tool_state:tools},calculation,
    grade:activity==="free"?undefined:practiceCriteria(activity,source.binding.bundle.dataset.rows,values,formula,tools??undefined)});
  const candidate=structuredClone(source.row.data.value);
  Object.assign(candidate.worksheet,{values:[...values],formula,applied:calculation.accepted});
  if(activity!=="free")candidate.worksheet.practice_mode=activity;
  else delete candidate.worksheet.practice_mode;
  if(tools!==null)candidate.worksheet.tool_state=structuredClone(tools);
  const bridge={version:1,source_key:source.row.key,
    expected:await prepareCentralComparisonToken(source.row),candidate};
  return {...source,scope,event,bridge};
}
